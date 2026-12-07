import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { SESSION_COOKIE_NAME } from '../../middleware/auth.js';
import { verifySessionToken } from '../../utils/token.js';
import { sendConsultationMessageSchema } from './consultations.validation.js';
import {
  getAuthorizedConsultationAppointment,
  postConsultationMessage,
} from './consultations.service.js';

interface RoomClient {
  ws: WebSocket;
  appointmentId: string;
  userId: string;
  name: string;
  role: 'PATIENT' | 'DOCTOR';
}

const rooms = new Map<string, Set<RoomClient>>();

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function broadcastConsultationEvent(
  appointmentId: string,
  payload: unknown,
  excludeClient?: RoomClient
): void {
  const clients = rooms.get(appointmentId);
  if (!clients) return;

  for (const client of clients) {
    if (excludeClient && client === excludeClient) continue;
    sendJson(client.ws, payload);
  }
}

function rejectUpgrade(socket: Duplex, statusCode: number, reason: string): void {
  socket.write(`HTTP/1.1 ${statusCode} ${reason}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

export function attachConsultationWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (url.pathname !== '/ws/consultations') {
        return;
      }

      const appointmentId = url.searchParams.get('appointmentId');
      if (!appointmentId) {
        rejectUpgrade(socket, 400, 'Bad Request');
        return;
      }

      const cookies = parseCookies(req.headers.cookie);
      const authHeader = req.headers.authorization;
      const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
      const token = cookies[SESSION_COOKIE_NAME] || bearerToken;

      if (!token) {
        rejectUpgrade(socket, 401, 'Unauthorized');
        return;
      }

      const session = await verifySessionToken(token);
      if (!session) {
        rejectUpgrade(socket, 401, 'Unauthorized');
        return;
      }

      const context = await getAuthorizedConsultationAppointment(
        appointmentId,
        session.userId
      );

      wss.handleUpgrade(req, socket, head, (ws) => {
        const client: RoomClient = {
          ws,
          appointmentId,
          userId: session.userId,
          name: session.name,
          role: context.viewerRole,
        };

        let room = rooms.get(appointmentId);
        if (!room) {
          room = new Set<RoomClient>();
          rooms.set(appointmentId, room);
        }
        room.add(client);

        // Send current peer list to joining client
        const existingPeers = Array.from(room)
          .filter((c) => c !== client)
          .map((c) => ({ userId: c.userId, name: c.name, role: c.role }));

        sendJson(ws, {
          type: 'room-presence',
          appointmentId,
          selfRole: client.role,
          peers: existingPeers,
        });

        // Notify existing peers
        broadcastConsultationEvent(
          appointmentId,
          {
            type: 'peer-joined',
            peer: { userId: client.userId, name: client.name, role: client.role },
          },
          client
        );

        ws.on('message', async (rawData) => {
          try {
            const text = rawData.toString();
            const data = JSON.parse(text) as Record<string, unknown>;
            const msgType = data.type;

            if (
              msgType === 'webrtc-offer' ||
              msgType === 'webrtc-answer' ||
              msgType === 'webrtc-ice-candidate'
            ) {
              broadcastConsultationEvent(
                appointmentId,
                {
                  type: msgType,
                  fromUserId: client.userId,
                  fromRole: client.role,
                  payload: data.payload,
                },
                client
              );
              return;
            }

            if (msgType === 'media-state') {
              broadcastConsultationEvent(
                appointmentId,
                {
                  type: 'media-state',
                  userId: client.userId,
                  role: client.role,
                  audioEnabled: Boolean(data.audioEnabled),
                  videoEnabled: Boolean(data.videoEnabled),
                },
                client
              );
              return;
            }

            if (msgType === 'chat-message') {
              const parsed = sendConsultationMessageSchema.safeParse({
                content: data.content,
              });
              if (!parsed.success) {
                sendJson(ws, {
                  type: 'error',
                  message: 'Invalid chat message.',
                });
                return;
              }

              const saved = await postConsultationMessage(
                appointmentId,
                client.userId,
                parsed.data.content
              );
              broadcastConsultationEvent(appointmentId, {
                type: 'chat-message',
                message: saved,
              });
            }
          } catch (err) {
            sendJson(ws, {
              type: 'error',
              message: err instanceof Error ? err.message : 'Signaling error.',
            });
          }
        });

        ws.on('close', () => {
          const currentRoom = rooms.get(appointmentId);
          if (!currentRoom) return;
          currentRoom.delete(client);
          if (currentRoom.size === 0) {
            rooms.delete(appointmentId);
          } else {
            broadcastConsultationEvent(appointmentId, {
              type: 'peer-left',
              userId: client.userId,
              role: client.role,
            });
          }
        });
      });
    } catch {
      rejectUpgrade(socket, 403, 'Forbidden');
    }
  });

  return wss;
}
