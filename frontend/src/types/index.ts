export type Role = 'PATIENT' | 'DOCTOR' | 'ADMIN' | 'SUPER_ADMIN';

export type AccountStatus = 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export type CredentialType =
  | 'MEDICAL_LICENSE'
  | 'BOARD_CERTIFICATION'
  | 'DEGREE'
  | 'GOVERNMENT_ID';

export type AppointmentStatus =
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type ConsultationType = 'VIDEO' | 'IN_PERSON';

export type NotificationType =
  | 'APPOINTMENT_REQUESTED'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_CANCELLED'
  | 'APPOINTMENT_RESCHEDULED'
  | 'APPOINTMENT_REMINDER'
  | 'SYSTEM';

export interface TimeSlot {
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  available: boolean;
}

export interface AvailabilityRule {
  id?: string;
  doctorProfileId?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  isActive: boolean;
}

export interface AvailabilityOverride {
  id: string;
  doctorProfileId: string;
  date: string;
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
}

export interface AppointmentRecord {
  id: string;
  patientProfileId: string;
  doctorProfileId: string;
  startTime: string;
  endTime: string;
  consultationType: ConsultationType;
  status: AppointmentStatus;
  reason: string | null;
  cancelReason: string | null;
  cancelledByUserId: string | null;
  createdAt: string;
  updatedAt: string;
  patient: {
    profileId: string;
    userId: string;
    name: string;
  };
  doctor: {
    profileId: string;
    userId: string;
    name: string;
    specialization: string;
    consultationFee: number;
  };
}

export interface NotificationItem {
  id: string;
  userId: string;
  appointmentId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  emailSent: boolean;
  createdAt: string;
}

export type ConsultationStatus = 'WAITING' | 'IN_PROGRESS' | 'COMPLETED';

export interface ConsultationMessageItem {
  id: string;
  consultationSessionId: string;
  senderUserId: string;
  senderName: string;
  senderRole: Role;
  content: string;
  createdAt: string;
}

export interface ConsultationSessionData {
  id: string;
  appointmentId: string;
  roomId: string;
  status: ConsultationStatus;
  patientJoinedAt: string | null;
  doctorJoinedAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  chiefComplaint: string | null;
  doctorNotes?: string | null;
  diagnosisSummary: string | null;
  recommendations: string | null;
  followUpDate: string | null;
  viewerRole: 'PATIENT' | 'DOCTOR';
  appointment: {
    id: string;
    startTime: string;
    endTime: string;
    status: AppointmentStatus;
    reason: string | null;
    patient: {
      userId: string;
      name: string;
      bloodGroup?: string | null;
      allergies: string[];
    };
    doctor: {
      profileId: string;
      userId: string;
      name: string;
      specialization: string;
    };
  };
  messages: ConsultationMessageItem[];
}

export interface MedicalRecordSummary {
  id: string;
  appointmentId: string;
  roomId: string;
  consultationDate: string;
  doctorName: string;
  doctorProfileId: string;
  specialization: string;
  chiefComplaint: string | null;
  diagnosisSummary: string | null;
  recommendations: string | null;
  followUpDate: string | null;
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  patientProfile?: {
    id: string;
    bloodGroup?: string | null;
    emergencyContact?: string | null;
    allergies: string[];
  } | null;
  doctorProfile?: {
    id: string;
    specialization: string;
    verificationStatus: VerificationStatus;
    consultationFee?: number;
    yearsOfExperience?: number;
    qualifications?: string[];
  } | null;
}

export interface PublicDoctor {
  id: string;
  userId: string;
  name: string;
  specialization: string;
  qualifications: string[];
  yearsOfExperience: number;
  consultationFee: number;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

export interface DoctorCredentialPublic {
  id: string;
  credentialType: CredentialType;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
}

export interface PublicDoctorDetail extends PublicDoctor {
  verifiedCredentials?: DoctorCredentialPublic[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DoctorListResponse {
  success: boolean;
  data: PublicDoctor[];
  pagination: PaginationMeta;
}

export interface ApiResponse<T = unknown> {
  success?: boolean;
  user?: T;
  message?: string;
  error?: string;
  details?: Record<string, string[]>;
}
