import type { UserSummary } from '../types/index.js';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export function getConsultationWebSocketUrl(appointmentId: string): string {
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const wsOrigin = origin.replace(/^http/i, 'ws');
  return `${wsOrigin}/ws/consultations?appointmentId=${encodeURIComponent(appointmentId)}`;
}

export class ApiError extends Error {
  constructor(
    public override message: string,
    public statusCode: number,
    public details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const response = await fetch(url, {
    ...options,
    headers: {
      ...defaultHeaders,
      ...(options.headers as Record<string, string>),
    },
    // Credentials must be included for cookie-based session authentication across origins
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.error || data.message || `Request failed with status ${response.status}`,
      response.status,
      data.details
    );
  }

  return data as T;
}

export const apiClient = {
  health: async () => {
    return request<{
      status: string;
      timestamp: string;
      services: { api: string; database: string };
      message?: string;
    }>('/health');
  },

  auth: {
    register: async (payload: {
      name: string;
      email: string;
      password: string;
      role: 'PATIENT' | 'DOCTOR';
      specialization?: string;
    }) => {
      return request<{ success: boolean; user: UserSummary }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    login: async (payload: { email: string; password: string }) => {
      return request<{ success: boolean; user: UserSummary }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    logout: async () => {
      return request<{ success: boolean; message: string }>('/auth/logout', {
        method: 'POST',
      });
    },

    me: async () => {
      return request<{ success: boolean; user: UserSummary }>('/auth/me');
    },
  },

  doctors: {
    list: async (params: {
      search?: string;
      specialty?: string;
      minFee?: number;
      maxFee?: number;
      sort?: string;
      page?: number;
      limit?: number;
    } = {}) => {
      const searchParams = new URLSearchParams();
      if (params.search) searchParams.set('search', params.search);
      if (params.specialty) searchParams.set('specialty', params.specialty);
      if (params.minFee !== undefined) searchParams.set('minFee', String(params.minFee));
      if (params.maxFee !== undefined) searchParams.set('maxFee', String(params.maxFee));
      if (params.sort) searchParams.set('sort', params.sort);
      if (params.page !== undefined) searchParams.set('page', String(params.page));
      if (params.limit !== undefined) searchParams.set('limit', String(params.limit));

      const queryStr = searchParams.toString();
      return request<{
        success: boolean;
        data: import('../types').PublicDoctor[];
        pagination: import('../types').PaginationMeta;
      }>(`/doctors${queryStr ? `?${queryStr}` : ''}`);
    },

    getById: async (id: string) => {
      return request<{
        success: boolean;
        doctor: import('../types').PublicDoctorDetail;
      }>(`/doctors/${id}`);
    },

    specialties: async () => {
      return request<{
        success: boolean;
        specialties: string[];
      }>('/specialties');
    },

    slots: async (
      id: string,
      params: { from?: string; days?: number } = {}
    ) => {
      const searchParams = new URLSearchParams();
      if (params.from) searchParams.set('from', params.from);
      if (params.days !== undefined) searchParams.set('days', String(params.days));
      const queryStr = searchParams.toString();
      return request<{
        success: boolean;
        timezone: string;
        slots: import('../types').TimeSlot[];
      }>(`/doctors/${id}/slots${queryStr ? `?${queryStr}` : ''}`);
    },
  },

  schedule: {
    get: async () => {
      return request<{
        success: boolean;
        doctorProfileId: string;
        rules: import('../types').AvailabilityRule[];
        overrides: import('../types').AvailabilityOverride[];
      }>('/schedule');
    },

    updateRules: async (rules: import('../types').AvailabilityRule[]) => {
      return request<{
        success: boolean;
        rules: import('../types').AvailabilityRule[];
      }>('/schedule/rules', {
        method: 'PUT',
        body: JSON.stringify({ rules }),
      });
    },

    upsertOverride: async (payload: {
      date: string;
      isAvailable: boolean;
      startTime?: string | null;
      endTime?: string | null;
      reason?: string | null;
    }) => {
      return request<{
        success: boolean;
        override: import('../types').AvailabilityOverride;
      }>('/schedule/overrides', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    },

    deleteOverride: async (id: string) => {
      return request<{ success: boolean; message: string }>(
        `/schedule/overrides/${id}`,
        { method: 'DELETE' }
      );
    },
  },

  appointments: {
    create: async (payload: {
      doctorProfileId: string;
      startTime: string;
      consultationType: import('../types').ConsultationType;
      reason: string;
    }) => {
      return request<{
        success: boolean;
        appointment: import('../types').AppointmentRecord;
      }>('/appointments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    list: async (
      params: {
        scope?: 'upcoming' | 'past' | 'all';
        status?: import('../types').AppointmentStatus;
        page?: number;
        limit?: number;
      } = {}
    ) => {
      const searchParams = new URLSearchParams();
      if (params.scope) searchParams.set('scope', params.scope);
      if (params.status) searchParams.set('status', params.status);
      if (params.page !== undefined) searchParams.set('page', String(params.page));
      if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
      const queryStr = searchParams.toString();
      return request<{
        success: boolean;
        data: import('../types').AppointmentRecord[];
        pagination: import('../types').PaginationMeta;
      }>(`/appointments${queryStr ? `?${queryStr}` : ''}`);
    },

    getById: async (id: string) => {
      return request<{
        success: boolean;
        appointment: import('../types').AppointmentRecord;
      }>(`/appointments/${id}`);
    },

    updateStatus: async (
      id: string,
      payload: {
        status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
        cancelReason?: string;
      }
    ) => {
      return request<{
        success: boolean;
        appointment: import('../types').AppointmentRecord;
      }>(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    reschedule: async (id: string, startTime: string) => {
      return request<{
        success: boolean;
        appointment: import('../types').AppointmentRecord;
      }>(`/appointments/${id}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify({ startTime }),
      });
    },
  },

  notifications: {
    list: async (params: { unreadOnly?: boolean; limit?: number } = {}) => {
      const searchParams = new URLSearchParams();
      if (params.unreadOnly !== undefined) {
        searchParams.set('unreadOnly', String(params.unreadOnly));
      }
      if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
      const queryStr = searchParams.toString();
      return request<{
        success: boolean;
        unreadCount: number;
        notifications: import('../types').NotificationItem[];
      }>(`/notifications${queryStr ? `?${queryStr}` : ''}`);
    },

    markRead: async (id: string) => {
      return request<{
        success: boolean;
        notification: import('../types').NotificationItem;
      }>(`/notifications/${id}/read`, { method: 'PATCH' });
    },

    markAllRead: async () => {
      return request<{ success: boolean; updatedCount: number }>(
        '/notifications/read-all',
        { method: 'PATCH' }
      );
    },
  },

  consultations: {
    getRoom: async (appointmentId: string) => {
      return request<{
        success: boolean;
        consultation: import('../types').ConsultationSessionData;
      }>(`/consultations/${appointmentId}`);
    },

    start: async (appointmentId: string) => {
      return request<{
        success: boolean;
        consultation: import('../types').ConsultationSessionData;
      }>(`/consultations/${appointmentId}/start`, {
        method: 'POST',
      });
    },

    saveNotes: async (
      appointmentId: string,
      payload: {
        chiefComplaint?: string | null;
        doctorNotes?: string | null;
        diagnosisSummary?: string | null;
        recommendations?: string | null;
        followUpDate?: string | null;
      }
    ) => {
      return request<{
        success: boolean;
        consultation: import('../types').ConsultationSessionData;
      }>(`/consultations/${appointmentId}/notes`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    end: async (
      appointmentId: string,
      payload: {
        chiefComplaint?: string | null;
        doctorNotes?: string | null;
        diagnosisSummary?: string | null;
        recommendations?: string | null;
        followUpDate?: string | null;
      } = {}
    ) => {
      return request<{
        success: boolean;
        consultation: import('../types').ConsultationSessionData;
      }>(`/consultations/${appointmentId}/end`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    sendMessage: async (appointmentId: string, content: string) => {
      return request<{
        success: boolean;
        message: import('../types').ConsultationMessageItem;
      }>(`/consultations/${appointmentId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
    },

    history: async () => {
      return request<{
        success: boolean;
        records: import('../types').MedicalRecordSummary[];
      }>('/consultations/history');
    },
  },

  library: {
    diseases: async (
      params: {
        search?: string;
        category?: string;
        letter?: string;
        page?: number;
        limit?: number;
      } = {}
    ) => {
      const searchParams = new URLSearchParams();
      if (params.search) searchParams.set('search', params.search);
      if (params.category) searchParams.set('category', params.category);
      if (params.letter) searchParams.set('letter', params.letter);
      if (params.page !== undefined) searchParams.set('page', String(params.page));
      if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
      const qs = searchParams.toString();
      return request<{
        success: boolean;
        data: import('../types').DiseaseSummary[];
        categories: string[];
        pagination: import('../types').PaginationMeta;
      }>(`/library/diseases${qs ? `?${qs}` : ''}`);
    },

    getDisease: async (slugOrId: string) => {
      return request<{
        success: boolean;
        disease: import('../types').DiseaseArticleDetail;
      }>(`/library/diseases/${encodeURIComponent(slugOrId)}`);
    },

    medicines: async (
      params: {
        search?: string;
        drugClass?: string;
        letter?: string;
        prescription?: 'all' | 'rx' | 'otc';
        page?: number;
        limit?: number;
      } = {}
    ) => {
      const searchParams = new URLSearchParams();
      if (params.search) searchParams.set('search', params.search);
      if (params.drugClass) searchParams.set('drugClass', params.drugClass);
      if (params.letter) searchParams.set('letter', params.letter);
      if (params.prescription) searchParams.set('prescription', params.prescription);
      if (params.page !== undefined) searchParams.set('page', String(params.page));
      if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
      const qs = searchParams.toString();
      return request<{
        success: boolean;
        data: import('../types').MedicineSummary[];
        drugClasses: string[];
        pagination: import('../types').PaginationMeta;
      }>(`/library/medicines${qs ? `?${qs}` : ''}`);
    },

    getMedicine: async (slugOrId: string) => {
      return request<{
        success: boolean;
        medicine: import('../types').MedicineArticleDetail;
      }>(`/library/medicines/${encodeURIComponent(slugOrId)}`);
    },
  },

  ai: {
    triage: async (payload: {
      message: string;
      history: Array<{ role: 'user' | 'assistant'; content: string }>;
    }) => {
      return request<{
        success: boolean;
        triage: import('../types').AiChatStreamMeta & {
          reply: string;
          provider: string;
        };
      }>('/ai/triage', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    streamChat: async (params: {
      message: string;
      history: Array<{ role: 'user' | 'assistant'; content: string }>;
      onMeta: (meta: import('../types').AiChatStreamMeta) => void;
      onDelta: (text: string) => void;
      signal?: AbortSignal;
    }) => {
      const response = await fetch(`${API_BASE_URL}/ai/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        signal: params.signal,
        body: JSON.stringify({
          message: params.message,
          history: params.history,
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new ApiError(
          errBody.error || errBody.message || `Request failed with status ${response.status}`,
          response.status,
          errBody.details
        );
      }

      if (!response.body) {
        throw new ApiError('Streaming response body unavailable.', 500);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventType = 'message';
          let dataLine = '';

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLine += line.slice(5).trim();
            }
          }

          if (!dataLine) continue;
          const parsed = JSON.parse(dataLine);

          if (eventType === 'meta') {
            params.onMeta(parsed as import('../types').AiChatStreamMeta);
          } else if (eventType === 'delta' && typeof parsed.text === 'string') {
            params.onDelta(parsed.text);
          } else if (eventType === 'error') {
            throw new ApiError(parsed.error || 'AI stream error', 500);
          }
        }
      }
    },
  },

  admin: {
    overview: async () => {
      return request<{
        success: boolean;
        overview: import('../types').AdminOverviewMetrics;
      }>('/admin/overview');
    },

    doctors: async (
      params: {
        status?: 'ALL' | 'PENDING' | 'VERIFIED' | 'REJECTED';
        search?: string;
        page?: number;
        limit?: number;
      } = {}
    ) => {
      const sp = new URLSearchParams();
      if (params.status) sp.set('status', params.status);
      if (params.search) sp.set('search', params.search);
      if (params.page) sp.set('page', String(params.page));
      if (params.limit) sp.set('limit', String(params.limit));
      const qs = sp.toString();
      return request<{
        success: boolean;
        data: import('../types').AdminDoctorRecord[];
        pagination: import('../types').PaginationMeta;
      }>(`/admin/doctors${qs ? `?${qs}` : ''}`);
    },

    verifyDoctor: async (
      doctorProfileId: string,
      payload: {
        verificationStatus: 'VERIFIED' | 'REJECTED' | 'PENDING';
        verificationNotes?: string | null;
      }
    ) => {
      return request<{
        success: boolean;
        doctor: import('../types').AdminDoctorRecord;
      }>(`/admin/doctors/${doctorProfileId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    listDiseases: async () => {
      return request<{
        success: boolean;
        data: import('../types').DiseaseArticleDetail[];
      }>('/admin/library/diseases');
    },

    createDisease: async (payload: Record<string, unknown>) => {
      return request<{
        success: boolean;
        disease: import('../types').DiseaseArticleDetail;
      }>('/admin/library/diseases', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    updateDisease: async (id: string, payload: Record<string, unknown>) => {
      return request<{
        success: boolean;
        disease: import('../types').DiseaseArticleDetail;
      }>(`/admin/library/diseases/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    deleteDisease: async (id: string) => {
      return request<{ success: boolean; message: string }>(
        `/admin/library/diseases/${id}`,
        { method: 'DELETE' }
      );
    },

    listMedicines: async () => {
      return request<{
        success: boolean;
        data: import('../types').MedicineArticleDetail[];
      }>('/admin/library/medicines');
    },

    createMedicine: async (payload: Record<string, unknown>) => {
      return request<{
        success: boolean;
        medicine: import('../types').MedicineArticleDetail;
      }>('/admin/library/medicines', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    updateMedicine: async (id: string, payload: Record<string, unknown>) => {
      return request<{
        success: boolean;
        medicine: import('../types').MedicineArticleDetail;
      }>(`/admin/library/medicines/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    deleteMedicine: async (id: string) => {
      return request<{ success: boolean; message: string }>(
        `/admin/library/medicines/${id}`,
        { method: 'DELETE' }
      );
    },

    auditLogs: async (
      params: {
        action?: string;
        resourceType?: string;
        page?: number;
        limit?: number;
      } = {}
    ) => {
      const sp = new URLSearchParams();
      if (params.action) sp.set('action', params.action);
      if (params.resourceType) sp.set('resourceType', params.resourceType);
      if (params.page) sp.set('page', String(params.page));
      if (params.limit) sp.set('limit', String(params.limit));
      const qs = sp.toString();
      return request<{
        success: boolean;
        data: import('../types').AuditLogEntry[];
        pagination: import('../types').PaginationMeta;
      }>(`/admin/audit-logs${qs ? `?${qs}` : ''}`);
    },
  },

  users: {
    getById: async (id: string) => {
      return request<{ success: boolean; user: UserSummary }>(`/users/${id}`);
    },
  },
};

