'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/apiClient';
import type { AiChatMessage, AiChatStreamMeta } from '@/types';

const PERSISTENT_DISCLAIMER =
  'MediConnect AI Assistant is for informational and triage purposes only. It does not replace professional medical judgment. In emergencies, call your local emergency number immediately.';

const SAMPLE_PROMPTS = [
  'I have had a throbbing headache and sensitivity to bright light since yesterday.',
  'My skin has dry, itchy red patches behind my knees.',
  'Can you prescribe amoxicillin and tell me what dose to take?',
  'I am having severe crushing chest pain radiating to my left arm.',
];

export function AiAssistantChat() {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeEmergency, setActiveEmergency] = useState<AiChatStreamMeta['emergency'] | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeEmergency]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    setInput('');
    setIsStreaming(true);

    const userMsg: AiChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const assistantMsgId = `assistant-${Date.now()}`;
    const placeholderAssistant: AiChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
    };

    const historyPayload = messages
      .filter((m) => m.content.trim().length > 0)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await apiClient.ai.streamChat({
        message: trimmed,
        history: historyPayload,
        signal: controller.signal,
        onMeta: (meta) => {
          if (meta.isEmergency) {
            setActiveEmergency(meta.emergency);
          }
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, meta } : m))
          );
        },
        onDelta: (chunk) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m
            )
          );
        },
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(
          err instanceof Error ? err.message : 'Unable to reach AI triage service.'
        );
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setMessages([]);
    setActiveEmergency(null);
    setError(null);
    setIsStreaming(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Mandatory Persistent Medical Disclaimer */}
      <div
        role="note"
        aria-label="Medical Safety Disclaimer"
        className="alert alert-info"
        style={{ marginBottom: 0 }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{ flexShrink: 0, marginTop: '2px' }}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <div>
          <strong>Medical Safety Notice:</strong> {PERSISTENT_DISCLAIMER}
        </div>
      </div>

      {/* High-Visibility Red-Flag Emergency Banner */}
      {activeEmergency?.isEmergency && (
        <div
          role="alert"
          aria-live="assertive"
          style={{
            backgroundColor: '#fef2f2',
            border: '2px solid #dc2626',
            borderRadius: 'var(--radius-xl)',
            padding: 'var(--space-5)',
            color: '#991b1b',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
            <span
              style={{
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 'var(--radius-full)',
                textTransform: 'uppercase',
              }}
            >
              Emergency Alert
            </span>
            <strong style={{ fontSize: 'var(--font-size-lg)' }}>
              {activeEmergency.emergencyTitle || 'Seek Immediate Emergency Care'}
            </strong>
          </div>
          <p style={{ margin: '0 0 var(--space-3) 0', fontSize: 'var(--font-size-sm)', lineHeight: 'var(--line-height-relaxed)' }}>
            {activeEmergency.emergencyInstructions}
          </p>
          <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700 }}>
            Dial 911 / 112 / 999 (or 988 for crisis support) or go to the nearest emergency department now.
          </div>
        </div>
      )}

      {/* Main Chat Card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: '520px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 'var(--space-3)',
            marginBottom: 'var(--space-4)',
            borderBottom: '1px solid var(--color-border)',
            flexWrap: 'wrap',
            gap: 'var(--space-2)',
          }}
        >
          <div>
            <strong style={{ fontSize: 'var(--font-size-base)' }}>
              Symptom Triage &amp; Health Literacy Chat
            </strong>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              Non-diagnostic guidance • No prescriptions • Specialist routing
            </div>
          </div>
          {messages.length > 0 && (
            <button type="button" onClick={handleClear} className="btn btn-outline btn-sm">
              New Session
            </button>
          )}
        </div>

        {/* Message Feed */}
        <div
          style={{
            flex: 1,
            maxHeight: '460px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
            marginBottom: 'var(--space-4)',
            paddingRight: '4px',
          }}
        >
          {messages.length === 0 ? (
            <div style={{ padding: 'var(--space-4) 0' }}>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-4)' }}>
                Describe your symptoms, how long they have lasted, or ask a general health question. You can also try an example prompt below:
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--space-2)' }}>
                {SAMPLE_PROMPTS.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendPrompt(sample)}
                    className="btn btn-secondary btn-sm"
                    style={{
                      textAlign: 'left',
                      justifyContent: 'flex-start',
                      whiteSpace: 'normal',
                      height: 'auto',
                      padding: 'var(--space-3)',
                      lineHeight: 1.4,
                    }}
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  gap: 'var(--space-2)',
                }}
              >
                <div
                  style={{
                    maxWidth: '88%',
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-xl)',
                    backgroundColor:
                      msg.role === 'user'
                        ? 'var(--color-primary-light)'
                        : msg.meta?.isEmergency
                        ? '#fef2f2'
                        : 'var(--color-surface-subtle)',
                    border: msg.meta?.isEmergency
                      ? '1px solid #fecaca'
                      : '1px solid var(--color-border)',
                    fontSize: 'var(--font-size-sm)',
                    lineHeight: 'var(--line-height-relaxed)',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  <div
                    style={{
                      fontSize: 'var(--font-size-xs)',
                      fontWeight: 700,
                      color: 'var(--color-text-muted)',
                      marginBottom: '4px',
                    }}
                  >
                    {msg.role === 'user' ? 'You' : 'MediConnect AI Triage'}
                    {msg.meta?.isPrescriptionBlocked && (
                      <span className="badge badge-admin" style={{ marginLeft: '8px', fontSize: '0.68rem' }}>
                        No-Prescription Guardrail
                      </span>
                    )}
                  </div>
                  <div>{msg.content || (isStreaming ? 'Analyzing safely...' : '')}</div>
                </div>

                {/* Specialist & Medical Library Recommendations */}
                {msg.role === 'assistant' &&
                  msg.meta &&
                  !msg.meta.isEmergency &&
                  (msg.meta.recommendedSpecialties.length > 0 ||
                    msg.meta.relatedDiseases.length > 0 ||
                    msg.meta.relatedMedicines.length > 0) && (
                    <div
                      style={{
                        maxWidth: '88%',
                        width: '100%',
                        padding: 'var(--space-3)',
                        borderRadius: 'var(--radius-lg)',
                        backgroundColor: 'var(--color-surface)',
                        border: '1px solid var(--color-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 'var(--space-3)',
                      }}
                    >
                      {msg.meta.recommendedSpecialties.length > 0 && (
                        <div>
                          <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '6px' }}>
                            Recommended Specialists
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                            {msg.meta.recommendedSpecialties.map((spec) => (
                              <Link
                                key={spec.specialty}
                                href={`/doctors?specialty=${encodeURIComponent(spec.specialty)}`}
                                className="btn btn-outline btn-sm"
                              >
                                Find {spec.specialty}
                                {spec.verifiedDoctorCount > 0
                                  ? ` (${spec.verifiedDoctorCount} verified)`
                                  : ''}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}

                      {(msg.meta.relatedDiseases.length > 0 ||
                        msg.meta.relatedMedicines.length > 0) && (
                        <div>
                          <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '6px' }}>
                            Related Educational Resources
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                            {msg.meta.relatedDiseases.map((d) => (
                              <Link
                                key={d.slug}
                                href={`/diseases/${d.slug}`}
                                className="badge badge-doctor"
                                style={{ textDecoration: 'none', padding: '4px 10px' }}
                              >
                                Condition: {d.name} →
                              </Link>
                            ))}
                            {msg.meta.relatedMedicines.map((m) => (
                              <Link
                                key={m.slug}
                                href={`/medicines/${m.slug}`}
                                className="badge badge-patient"
                                style={{ textDecoration: 'none', padding: '4px 10px' }}
                              >
                                Medicine: {m.genericName} →
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
              </div>
            ))
          )}
          <div ref={feedEndRef} />
        </div>

        {error && (
          <div className="alert alert-danger" style={{ marginBottom: 'var(--space-3)' }}>
            <span>{error}</span>
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Describe your symptoms or health question..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming}
            maxLength={2000}
            aria-label="Describe symptoms for AI triage"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="btn btn-danger"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={input.trim().length < 2}
              className="btn btn-primary"
            >
              Send
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
