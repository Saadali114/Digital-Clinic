'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { apiClient, getConsultationWebSocketUrl } from '@/lib/apiClient';
import type { ConsultationMessageItem, ConsultationSessionData } from '@/types';
import { DeviceCheckWaitingRoom } from './DeviceCheckWaitingRoom';

interface ConsultationRoomViewProps {
  initialConsultation: ConsultationSessionData;
}

const RTC_ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function ConsultationRoomView({ initialConsultation }: ConsultationRoomViewProps) {
  const [consultation, setConsultation] = useState<ConsultationSessionData>(initialConsultation);
  const [hasEnteredRoom, setHasEnteredRoom] = useState(
    initialConsultation.status === 'COMPLETED'
  );
  const [isStarting, setIsStarting] = useState(false);

  // Presence & WebRTC state
  const [wsConnected, setWsConnected] = useState(false);
  const [peerPresent, setPeerPresent] = useState(false);
  const [rtcState, setRtcState] = useState<string>('idle');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [remoteMedia, setRemoteMedia] = useState({ audioEnabled: true, videoEnabled: true });

  // Media & Socket refs
  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  // Chat state
  const [messages, setMessages] = useState<ConsultationMessageItem[]>(
    initialConsultation.messages || []
  );
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Clinical notes state (Doctor)
  const [chiefComplaint, setChiefComplaint] = useState(initialConsultation.chiefComplaint || '');
  const [doctorNotes, setDoctorNotes] = useState(initialConsultation.doctorNotes || '');
  const [diagnosisSummary, setDiagnosisSummary] = useState(initialConsultation.diagnosisSummary || '');
  const [recommendations, setRecommendations] = useState(initialConsultation.recommendations || '');
  const [followUpDate, setFollowUpDate] = useState(
    initialConsultation.followUpDate ? initialConsultation.followUpDate.slice(0, 10) : ''
  );
  const [notesStatus, setNotesStatus] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [isEndingCall, setIsEndingCall] = useState(false);

  const isDoctor = consultation.viewerRole === 'DOCTOR';
  const counterpartyName = isDoctor
    ? consultation.appointment.patient.name
    : `Dr. ${consultation.appointment.doctor.name}`;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const cleanupPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setRtcState('idle');
  }, []);

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) {
      return pcRef.current;
    }

    const pc = new RTCPeerConnection(RTC_ICE_SERVERS);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'webrtc-ice-candidate',
            payload: event.candidate,
          })
        );
      }
    };

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteVideoRef.current && remoteStream) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
    };

    pc.onconnectionstatechange = () => {
      setRtcState(pc.connectionState);
    };

    pcRef.current = pc;
    return pc;
  }, []);

  const initiateOffer = useCallback(async () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    const pc = createPeerConnection();
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
    });
    await pc.setLocalDescription(offer);
    wsRef.current.send(
      JSON.stringify({
        type: 'webrtc-offer',
        payload: offer,
      })
    );
    setRtcState('connecting');
  }, [createPeerConnection]);

  // Connect WebSocket signaling for the consultation room
  useEffect(() => {
    if (consultation.status === 'COMPLETED') return;

    const wsUrl = getConsultationWebSocketUrl(consultation.appointmentId);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    ws.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data) as Record<string, unknown>;

        if (data.type === 'room-presence') {
          const peers = (data.peers as Array<{ userId: string }>) || [];
          const hasPeer = peers.length > 0;
          setPeerPresent(hasPeer);
          if (hasPeer && isDoctor && hasEnteredRoom) {
            await initiateOffer();
          }
          return;
        }

        if (data.type === 'peer-joined') {
          setPeerPresent(true);
          if (isDoctor && hasEnteredRoom) {
            await initiateOffer();
          }
          return;
        }

        if (data.type === 'peer-left') {
          setPeerPresent(false);
          cleanupPeerConnection();
          return;
        }

        if (data.type === 'media-state') {
          setRemoteMedia({
            audioEnabled: Boolean(data.audioEnabled),
            videoEnabled: Boolean(data.videoEnabled),
          });
          return;
        }

        if (data.type === 'webrtc-offer' && hasEnteredRoom) {
          const pc = createPeerConnection();
          await pc.setRemoteDescription(new RTCSessionDescription(data.payload as RTCSessionDescriptionInit));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ws.send(
            JSON.stringify({
              type: 'webrtc-answer',
              payload: answer,
            })
          );
          setRtcState('connecting');
          return;
        }

        if (data.type === 'webrtc-answer' && pcRef.current) {
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription(data.payload as RTCSessionDescriptionInit)
          );
          return;
        }

        if (data.type === 'webrtc-ice-candidate' && pcRef.current && data.payload) {
          await pcRef.current.addIceCandidate(
            new RTCIceCandidate(data.payload as RTCIceCandidateInit)
          );
          return;
        }

        if (data.type === 'chat-message' && data.message) {
          const incoming = data.message as ConsultationMessageItem;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
          return;
        }

        if (data.type === 'session-status') {
          const nextStatus = data.status as ConsultationSessionData['status'];
          if (nextStatus === 'COMPLETED') {
            cleanupPeerConnection();
            localStreamRef.current?.getTracks().forEach((t) => t.stop());
            const refreshed = await apiClient.consultations.getRoom(consultation.appointmentId);
            setConsultation(refreshed.consultation);
          } else {
            setConsultation((prev) => ({ ...prev, status: nextStatus }));
          }
        }
      } catch (err) {
        console.error('WebSocket message handling error:', err);
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [
    consultation.appointmentId,
    consultation.status,
    isDoctor,
    hasEnteredRoom,
    cleanupPeerConnection,
    createPeerConnection,
    initiateOffer,
  ]);

  // Attach local media stream to <video> element once inside room
  useEffect(() => {
    if (hasEnteredRoom && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [hasEnteredRoom]);

  // Cleanup media tracks on unmount
  useEffect(() => {
    return () => {
      cleanupPeerConnection();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [cleanupPeerConnection]);

  const handleEnterRoom = async (
    stream: MediaStream | null,
    initAudio: boolean,
    initVideo: boolean
  ) => {
    localStreamRef.current = stream;
    setAudioEnabled(initAudio);
    setVideoEnabled(initVideo);

    if (isDoctor && consultation.status === 'WAITING') {
      setIsStarting(true);
      try {
        const res = await apiClient.consultations.start(consultation.appointmentId);
        setConsultation(res.consultation);
      } catch (err) {
        setNotesStatus({
          type: 'danger',
          text: err instanceof Error ? err.message : 'Unable to start consultation session.',
        });
        setIsStarting(false);
        return;
      } finally {
        setIsStarting(false);
      }
    }

    setHasEnteredRoom(true);
  };

  const toggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'media-state', audioEnabled: next, videoEnabled })
      );
    }
  };

  const toggleVideo = () => {
    const next = !videoEnabled;
    setVideoEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'media-state', audioEnabled, videoEnabled: next })
      );
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = chatInput.trim();
    if (!content) return;

    setChatInput('');
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat-message', content }));
      return;
    }

    setIsSendingChat(true);
    try {
      const res = await apiClient.consultations.sendMessage(
        consultation.appointmentId,
        content
      );
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setIsSendingChat(false);
    }
  };

  const buildNotesPayload = () => ({
    chiefComplaint: chiefComplaint.trim() || null,
    doctorNotes: doctorNotes.trim() || null,
    diagnosisSummary: diagnosisSummary.trim() || null,
    recommendations: recommendations.trim() || null,
    followUpDate: followUpDate || null,
  });

  const handleSaveDraftNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingNotes(true);
    setNotesStatus(null);
    try {
      const res = await apiClient.consultations.saveNotes(
        consultation.appointmentId,
        buildNotesPayload()
      );
      setConsultation(res.consultation);
      setNotesStatus({ type: 'success', text: 'Clinical draft notes saved.' });
    } catch (err) {
      setNotesStatus({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to save clinical notes.',
      });
    } finally {
      setIsSavingNotes(false);
    }
  };

  const handleEndAndComplete = async () => {
    setIsEndingCall(true);
    setNotesStatus(null);
    try {
      const res = await apiClient.consultations.end(
        consultation.appointmentId,
        buildNotesPayload()
      );
      cleanupPeerConnection();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      setConsultation(res.consultation);
      setNotesStatus({
        type: 'success',
        text: 'Consultation completed and summary saved to patient record history.',
      });
    } catch (err) {
      setNotesStatus({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to complete consultation.',
      });
    } finally {
      setIsEndingCall(false);
    }
  };

  // Stage 3: Completed Consultation Summary View
  if (consultation.status === 'COMPLETED') {
    return (
      <div className="container" style={{ padding: 'var(--space-8) var(--space-4)', maxWidth: '880px' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-5)', paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
            <div>
              <span className="badge badge-doctor" style={{ marginBottom: 'var(--space-2)' }}>
                Consultation Completed
              </span>
              <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 'var(--font-weight-bold)' }}>
                Post-Consultation Clinical Summary
              </h1>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                Dr. {consultation.appointment.doctor.name} ({consultation.appointment.doctor.specialization}) • Patient: {consultation.appointment.patient.name}
              </p>
            </div>
            <Link href={isDoctor ? '/doctor' : '/patient'} className="btn btn-primary btn-sm">
              Back to Portal
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', fontSize: 'var(--font-size-sm)' }}>
            <div style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
              <strong style={{ display: 'block', marginBottom: '4px', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)' }}>
                Chief Complaint / Reason
              </strong>
              <div>{consultation.chiefComplaint || consultation.appointment.reason || 'Not recorded'}</div>
            </div>

            <div style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
              <strong style={{ display: 'block', marginBottom: '4px', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)' }}>
                Diagnosis & Clinical Summary
              </strong>
              <div>{consultation.diagnosisSummary || 'Summary pending practitioner entry.'}</div>
            </div>

            <div style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
              <strong style={{ display: 'block', marginBottom: '4px', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)' }}>
                Care Plan & Recommendations
              </strong>
              <div>{consultation.recommendations || 'No additional recommendations noted.'}</div>
            </div>

            {isDoctor && (
              <div style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
                <strong style={{ display: 'block', marginBottom: '4px', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)' }}>
                  Internal Clinical Notes (Doctor Only)
                </strong>
                <div>{consultation.doctorNotes || 'None recorded.'}</div>
              </div>
            )}

            {consultation.followUpDate && (
              <div style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
                <strong style={{ display: 'block', marginBottom: '4px', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)' }}>
                  Recommended Follow-Up Date
                </strong>
                <div>{new Date(consultation.followUpDate).toLocaleDateString()}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Stage 1: Waiting Room & Device Permissions Check
  if (!hasEnteredRoom) {
    return (
      <div className="container" style={{ padding: 'var(--space-8) var(--space-4)' }}>
        <div style={{ marginBottom: 'var(--space-6)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <div>
            <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 'var(--font-weight-bold)' }}>
              Consultation Waiting Room
            </h1>
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
              Verify your audio and video hardware before entering the encrypted consultation room.
            </p>
          </div>
          <Link href={isDoctor ? '/doctor' : '/patient'} className="btn btn-secondary btn-sm">
            ← Return to Portal
          </Link>
        </div>

        <DeviceCheckWaitingRoom
          consultation={consultation}
          peerPresent={peerPresent}
          isStarting={isStarting}
          onEnterRoom={handleEnterRoom}
        />
      </div>
    );
  }

  // Stage 2: Live Video Consultation Room
  return (
    <div className="container" style={{ padding: 'var(--space-6) var(--space-4)' }}>
      {/* Top Status Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-5)' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)' }}>
              Online Consultation — {counterpartyName}
            </h1>
            <span className={`badge ${consultation.status === 'IN_PROGRESS' ? 'badge-patient' : 'badge-admin'}`}>
              {consultation.status === 'IN_PROGRESS' ? 'Live Session' : 'Waiting for Doctor to Start'}
            </span>
          </div>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Signaling: {wsConnected ? 'Connected' : 'Reconnecting'} • Peer WebRTC: {rtcState} • Room {consultation.roomId}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          {isDoctor && consultation.status === 'WAITING' && (
            <button
              type="button"
              onClick={async () => {
                const res = await apiClient.consultations.start(consultation.appointmentId);
                setConsultation(res.consultation);
              }}
              className="btn btn-primary btn-sm"
            >
              Start Session Now
            </button>
          )}
          <Link href={isDoctor ? '/doctor' : '/patient'} className="btn btn-secondary btn-sm">
            Exit Room
          </Link>
        </div>
      </div>

      {/* Main Split: Video Grid + Chat Sidebar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(300px, 1fr)', gap: 'var(--space-6)', alignItems: 'start' }}>
        {/* Left Column: Video Feeds + Controls + Doctor Notes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="card" style={{ padding: 'var(--space-4)' }}>
            {/* Dual Video Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              {/* Remote Peer Video */}
              <div
                style={{
                  position: 'relative',
                  backgroundColor: '#0f172a',
                  borderRadius: 'var(--radius-xl)',
                  aspectRatio: '16 / 9',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#e2e8f0',
                }}
              >
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: peerPresent && remoteMedia.videoEnabled ? 'block' : 'none',
                  }}
                />
                {(!peerPresent || !remoteMedia.videoEnabled) && (
                  <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                    <div style={{ fontWeight: 700, marginBottom: '4px' }}>{counterpartyName}</div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: '#94a3b8' }}>
                      {peerPresent ? 'Peer camera is off' : `Waiting for ${counterpartyName} to join...`}
                    </div>
                  </div>
                )}
                <span
                  style={{
                    position: 'absolute',
                    bottom: '10px',
                    left: '10px',
                    backgroundColor: 'rgba(15, 23, 42, 0.75)',
                    color: '#fff',
                    fontSize: '0.72rem',
                    padding: '3px 8px',
                    borderRadius: '6px',
                  }}
                >
                  {counterpartyName} {!remoteMedia.audioEnabled ? '(Muted)' : ''}
                </span>
              </div>

              {/* Local Self Video */}
              <div
                style={{
                  position: 'relative',
                  backgroundColor: '#1e293b',
                  borderRadius: 'var(--radius-xl)',
                  aspectRatio: '16 / 9',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#e2e8f0',
                }}
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: localStreamRef.current && videoEnabled ? 'block' : 'none',
                  }}
                />
                {(!localStreamRef.current || !videoEnabled) && (
                  <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                    <div style={{ fontWeight: 700, marginBottom: '4px' }}>You</div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: '#94a3b8' }}>
                      Camera Off
                    </div>
                  </div>
                )}
                <span
                  style={{
                    position: 'absolute',
                    bottom: '10px',
                    left: '10px',
                    backgroundColor: 'rgba(15, 23, 42, 0.75)',
                    color: '#fff',
                    fontSize: '0.72rem',
                    padding: '3px 8px',
                    borderRadius: '6px',
                  }}
                >
                  You {!audioEnabled ? '(Muted)' : ''}
                </span>
              </div>
            </div>

            {/* Call Controls Toolbar */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={toggleAudio}
                className={`btn btn-sm ${audioEnabled ? 'btn-secondary' : 'btn-danger'}`}
              >
                {audioEnabled ? 'Mute Microphone' : 'Unmute Microphone'}
              </button>
              <button
                type="button"
                onClick={toggleVideo}
                className={`btn btn-sm ${videoEnabled ? 'btn-secondary' : 'btn-danger'}`}
              >
                {videoEnabled ? 'Turn Camera Off' : 'Turn Camera On'}
              </button>
              {isDoctor && (
                <button
                  type="button"
                  disabled={isEndingCall}
                  onClick={handleEndAndComplete}
                  className="btn btn-danger btn-sm"
                >
                  {isEndingCall ? 'Completing...' : 'End Call & Save Summary'}
                </button>
              )}
            </div>
          </div>

          {/* Doctor Clinical Notes Recorder */}
          {isDoctor && (
            <form onSubmit={handleSaveDraftNotes} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
                <div>
                  <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)' }}>
                    Clinical Consultation Notes & Patient Summary
                  </h2>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                    Patient Diagnosis Summary and Recommendations are saved directly to the patient&apos;s medical record history.
                  </p>
                </div>
                <button type="submit" disabled={isSavingNotes} className="btn btn-outline btn-sm">
                  {isSavingNotes ? 'Saving...' : 'Save Draft'}
                </button>
              </div>

              {notesStatus && (
                <div className={`alert alert-${notesStatus.type}`}>
                  <span>{notesStatus.text}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="chief-complaint" className="form-label">Chief Complaint</label>
                <input
                  id="chief-complaint"
                  type="text"
                  className="form-input"
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="Primary symptom or consultation reason..."
                />
              </div>

              <div className="form-group">
                <label htmlFor="doctor-notes" className="form-label">
                  Clinical Observations (Internal Doctor Notes)
                </label>
                <textarea
                  id="doctor-notes"
                  className="form-textarea"
                  rows={3}
                  value={doctorNotes}
                  onChange={(e) => setDoctorNotes(e.target.value)}
                  placeholder="Clinical observations, vitals discussed, differential notes..."
                />
              </div>

              <div className="form-group">
                <label htmlFor="diagnosis-summary" className="form-label">
                  Patient Diagnosis & Consultation Summary
                </label>
                <textarea
                  id="diagnosis-summary"
                  className="form-textarea"
                  rows={3}
                  value={diagnosisSummary}
                  onChange={(e) => setDiagnosisSummary(e.target.value)}
                  placeholder="Clear patient-facing summary of assessment..."
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-4)' }}>
                <div className="form-group">
                  <label htmlFor="recommendations" className="form-label">
                    Care Plan & Recommendations
                  </label>
                  <textarea
                    id="recommendations"
                    className="form-textarea"
                    rows={2}
                    value={recommendations}
                    onChange={(e) => setRecommendations(e.target.value)}
                    placeholder="Rest, hydration, warning signs to watch for..."
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="followup-date" className="form-label">
                    Follow-Up Date (Optional)
                  </label>
                  <input
                    id="followup-date"
                    type="date"
                    className="form-input"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                  />
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Right Column: Real-Time In-Call Text Chat */}
        <aside className="card" style={{ display: 'flex', flexDirection: 'column', height: '540px' }} aria-label="In-Call Text Messaging">
          <div style={{ paddingBottom: 'var(--space-3)', marginBottom: 'var(--space-3)', borderBottom: '1px solid var(--color-border)' }}>
            <h2 style={{ fontSize: 'var(--font-size-base)', fontWeight: 'var(--font-weight-bold)' }}>
              In-Call Messaging
            </h2>
            <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              Messages are encrypted in transit and saved to this session.
            </span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', paddingRight: '4px', marginBottom: 'var(--space-3)' }}>
            {messages.length === 0 ? (
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', textAlign: 'center', marginTop: 'var(--space-8)' }}>
                No messages yet. Say hello to start chatting.
              </p>
            ) : (
              messages.map((msg) => {
                const isSelf =
                  (isDoctor && msg.senderRole === 'DOCTOR') ||
                  (!isDoctor && msg.senderRole === 'PATIENT');
                return (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: isSelf ? 'flex-end' : 'flex-start',
                      maxWidth: '85%',
                      padding: 'var(--space-2) var(--space-3)',
                      borderRadius: 'var(--radius-lg)',
                      backgroundColor: isSelf
                        ? 'var(--color-primary-light)'
                        : 'var(--color-surface-subtle)',
                      border: '1px solid var(--color-border)',
                      fontSize: 'var(--font-size-xs)',
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: '2px', color: 'var(--color-text-primary)' }}>
                      {msg.senderName}
                    </div>
                    <div style={{ color: 'var(--color-text-secondary)', wordBreak: 'break-word' }}>
                      {msg.content}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <input
              type="text"
              className="form-input"
              placeholder="Type a message..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={2000}
              aria-label="In-call message input"
            />
            <button type="submit" disabled={isSendingChat || !chatInput.trim()} className="btn btn-primary btn-sm">
              Send
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
