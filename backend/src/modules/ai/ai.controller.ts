import type { Request, Response, NextFunction } from 'express';
import { aiChatRequestSchema } from './ai.validation.js';
import { runTriageNonStreaming, streamTriageTokens } from './ai.service.js';

function getUserIdentifiers(req: Request): string[] {
  if (!req.user) return [];
  return [req.user.name, req.user.email].filter(Boolean);
}

export async function postAiTriage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = aiChatRequestSchema.parse(req.body);
    const triage = await runTriageNonStreaming(input, getUserIdentifiers(req));

    res.status(200).json({
      success: true,
      triage,
    });
  } catch (error) {
    next(error);
  }
}

export async function streamAiChat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = aiChatRequestSchema.parse(req.body);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (event: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    await streamTriageTokens({
      input,
      userIdentifiers: getUserIdentifiers(req),
      onMeta: (meta) => writeEvent('meta', meta),
      onDelta: (text) => writeEvent('delta', { text }),
    });

    writeEvent('done', { completed: true });
    res.end();
  } catch (error) {
    if (!res.headersSent) {
      next(error);
      return;
    }
    res.write(
      `event: error\ndata: ${JSON.stringify({
        error: error instanceof Error ? error.message : 'Streaming failed.',
      })}\n\n`
    );
    res.end();
  }
}
