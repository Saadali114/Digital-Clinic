'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConsultationSessionData } from '@/types';

interface DeviceCheckWaitingRoomProps {
  consultation: ConsultationSessionData;
  peerPresent: boolean;
  isStarting: boolean;
  onEnterRoom: (
    stream: MediaStream | null,
    audioEnabled: boolean,
    videoEnabled: boolean
  ) => void;
}

export function DeviceCheckWaitingRoom({
  consultation,
  peerPresent,
  isStarting,
  onEnterRoom,
}: DeviceCheckWaitingRoomProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handedOffRef = useRef(false);

  const [permissionState, setPermissionState] = useState<'checking' | 'granted' | 'denied' | 'unavailable'>('checking');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioLevel, setAudioLevel] = useState(0);
  const [devices, setDevices] = useState<{ cameras: MediaDeviceInfo[]; mics: MediaDeviceInfo[] }>({
    cameras: [],
    mics: [],
  });
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [selectedMicId, setSelectedMicId] = useState('');

  const stopCurrentStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const initDevices = useCallback(
    async (camId?: string, micId?: string) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setPermissionState('unavailable');
        setErrorDetail('Browser media APIs are unavailable in this environment.');
        return;
      }

      setPermissionState('checking');
      setErrorDetail(null);
      stopCurrentStream();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: camId ? { deviceId: { exact: camId } } : true,
          audio: micId ? { deviceId: { exact: micId } } : true,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const cameras = allDevices.filter((d) => d.kind === 'videoinput');
        const mics = allDevices.filter((d) => d.kind === 'audioinput');
        setDevices({ cameras, mics });

        if (!camId && cameras[0]) setSelectedCameraId(cameras[0].deviceId);
        if (!micId && mics[0]) setSelectedMicId(mics[0].deviceId);

        setPermissionState('granted');
      } catch (err) {
        // Fallback: try audio-only if camera is missing
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          streamRef.current = audioStream;
          setVideoEnabled(false);
          setPermissionState('granted');
          setErrorDetail('Camera unavailable; audio-only mode ready.');
        } catch {
          setPermissionState('denied');
          setAudioEnabled(false);
          setVideoEnabled(false);
          setErrorDetail(
            err instanceof Error
              ? err.message
              : 'Camera and microphone access denied or no hardware detected.'
          );
        }
      }
    },
    [stopCurrentStream]
  );

  useEffect(() => {
    initDevices();
    return () => {
      if (!handedOffRef.current) {
        stopCurrentStream();
      }
    };
  }, [initDevices, stopCurrentStream]);

  // Live microphone level meter
  useEffect(() => {
    if (permissionState !== 'granted' || !streamRef.current) return;
    const audioTracks = streamRef.current.getAudioTracks();
    if (audioTracks.length === 0) return;

    let rafId = 0;
    let audioCtx: AudioContext | null = null;

    try {
      audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(streamRef.current);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;
        setAudioLevel(audioEnabled ? Math.min(100, Math.round((avg / 128) * 100)) : 0);
        rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // AudioContext unavailable
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
    };
  }, [permissionState, audioEnabled]);

  const toggleMicPreview = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleCamPreview = () => {
    const next = !videoEnabled;
    setVideoEnabled(next);
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleJoinClick = () => {
    handedOffRef.current = true;
    onEnterRoom(streamRef.current, audioEnabled, videoEnabled);
  };

  const isDoctor = consultation.viewerRole === 'DOCTOR';
  const isLive = consultation.status === 'IN_PROGRESS';
  const counterpartyLabel = isDoctor
    ? consultation.appointment.patient.name
    : `Dr. ${consultation.appointment.doctor.name}`;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--space-6)', alignItems: 'start' }}>
      {/* Device Check Preview Card */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)' }}>
            Pre-Consultation Device Check
          </h2>
          <span className={`badge ${permissionState === 'granted' ? 'badge-patient' : 'badge-admin'}`}>
            {permissionState === 'checking'
              ? 'Checking Devices...'
              : permissionState === 'granted'
              ? 'Devices Ready'
              : 'Chat-Only Fallback'}
          </span>
        </div>

        <div
          style={{
            position: 'relative',
            backgroundColor: '#0f172a',
            borderRadius: 'var(--radius-xl)',
            overflow: 'hidden',
            aspectRatio: '16 / 9',
            marginBottom: 'var(--space-4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#94a3b8',
          }}
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: permissionState === 'granted' && videoEnabled ? 'block' : 'none',
            }}
          />
          {(!videoEnabled || permissionState !== 'granted') && (
            <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
              <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, color: '#e2e8f0', marginBottom: '4px' }}>
                Camera Off
              </div>
              <div style={{ fontSize: 'var(--font-size-xs)' }}>
                {errorDetail || 'Toggle camera on or join with audio/text chat.'}
              </div>
            </div>
          )}
        </div>

        {/* Audio Meter */}
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '4px' }}>
            <span>Microphone Input Level</span>
            <span>{audioEnabled ? `${audioLevel}%` : 'Muted'}</span>
          </div>
          <div style={{ height: '6px', backgroundColor: 'var(--color-border)', borderRadius: 'var(--radius-full)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${audioLevel}%`,
                height: '100%',
                backgroundColor: 'var(--color-emerald)',
                transition: 'width 80ms linear',
              }}
            />
          </div>
        </div>

        {/* Device Selectors & Toggles */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: 'var(--space-4)' }}>
          <button
            type="button"
            onClick={toggleMicPreview}
            className={`btn btn-sm ${audioEnabled ? 'btn-secondary' : 'btn-danger'}`}
          >
            {audioEnabled ? 'Mic: On' : 'Mic: Muted'}
          </button>
          <button
            type="button"
            onClick={toggleCamPreview}
            className={`btn btn-sm ${videoEnabled ? 'btn-secondary' : 'btn-danger'}`}
          >
            {videoEnabled ? 'Camera: On' : 'Camera: Off'}
          </button>
          <button
            type="button"
            onClick={() => initDevices(selectedCameraId || undefined, selectedMicId || undefined)}
            className="btn btn-outline btn-sm"
          >
            Re-test Devices
          </button>
        </div>

        {devices.cameras.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="cam-select" className="form-label" style={{ fontSize: 'var(--font-size-xs)' }}>Camera</label>
              <select
                id="cam-select"
                className="form-select"
                value={selectedCameraId}
                onChange={(e) => {
                  setSelectedCameraId(e.target.value);
                  initDevices(e.target.value, selectedMicId || undefined);
                }}
              >
                {devices.cameras.map((cam, idx) => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mic-select" className="form-label" style={{ fontSize: 'var(--font-size-xs)' }}>Microphone</label>
              <select
                id="mic-select"
                className="form-select"
                value={selectedMicId}
                onChange={(e) => {
                  setSelectedMicId(e.target.value);
                  initDevices(selectedCameraId || undefined, e.target.value);
                }}
              >
                {devices.mics.map((mic, idx) => (
                  <option key={mic.deviceId} value={mic.deviceId}>
                    {mic.label || `Microphone ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Waiting Room Status & Join Card */}
      <div className="card">
        <span className="section-eyebrow" style={{ marginBottom: 'var(--space-3)' }}>
          Encrypted Waiting Room
        </span>
        <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-2)' }}>
          Consultation with {counterpartyLabel}
        </h2>
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-5)' }}>
          {consultation.appointment.doctor.specialization} • Room ID:{' '}
          <code style={{ fontSize: 'var(--font-size-xs)' }}>{consultation.roomId}</code>
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-6)', fontSize: 'var(--font-size-sm)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: 'var(--space-3)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Session State</span>
            <strong style={{ color: isLive ? 'var(--color-success-text)' : 'var(--color-primary-dark)' }}>
              {isLive ? 'In Progress (Live)' : 'Waiting Room'}
            </strong>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: 'var(--space-3)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>{counterpartyLabel}</span>
            <span className={`badge ${peerPresent ? 'badge-patient' : 'badge-admin'}`}>
              {peerPresent ? 'Connected in Room' : 'Not Yet Joined'}
            </span>
          </div>

          {consultation.appointment.reason && (
            <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)' }}>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '4px' }}>
                Intake Reason
              </div>
              <div>{consultation.appointment.reason}</div>
            </div>
          )}
        </div>

        {!isDoctor && !isLive && (
          <div className="alert alert-info" style={{ marginBottom: 'var(--space-4)' }}>
            <span>
              You can enter the room now to wait; live video will connect automatically as soon as Dr. {consultation.appointment.doctor.name} starts the consultation.
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={isStarting}
          onClick={handleJoinClick}
          className="btn btn-primary"
          style={{ width: '100%' }}
        >
          {isStarting
            ? 'Starting Session...'
            : isDoctor && !isLive
            ? 'Start & Enter Video Consultation'
            : 'Enter Video Consultation Room'}
        </button>
      </div>
    </div>
  );
}
