# MediConnect — Database Specification & Schema

> **Document Status**: Finalized Architecture (PostgreSQL via Prisma ORM on Express Backend)  
> **Last Updated**: 2026-12-07  
> **Location**: `backend/prisma/schema.prisma`

---

## 1. Persistence Tier Responsibilities

In MediConnect's monorepo architecture, the database and ORM reside exclusively in the **Express backend**:
- **Location**: `backend/prisma/schema.prisma`
- **Database Client**: `backend/src/config/db.ts`
- **Migrations**: Generated and executed inside `backend/` using `npx prisma migrate dev`
- **Frontend Access**: The Next.js frontend has **zero** direct database connection or database credentials. All database interactions occur via Express REST endpoints.

---

## 2. Entity-Relationship Model (Phase 1 Baseline)

```
                  +-------------------+
                  |       User        |
                  +---------+---------+
                            |
           +----------------+----------------+
           | 1:1                             | 1:1
+----------v----------+           +----------v----------+
|   PatientProfile    |           |    DoctorProfile    |
+---------------------+           +----------+----------+
                                             | 1:N
                                  +----------v----------+
                                  |  DoctorCredential   |
                                  +---------------------+
```

### Models & Constraints
1. **User**:
   - `id`: UUID (Primary Key)
   - `name`: String
   - `email`: String (Unique, Indexed, Lowercase Normalized)
   - `passwordHash`: String (Bcrypt Salted Hash)
   - `role`: Enum (`PATIENT`, `DOCTOR`, `ADMIN`, `SUPER_ADMIN`, Default: `PATIENT`)
   - `status`: Enum (`ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`, Default: `ACTIVE`)
   - `createdAt`, `updatedAt`: DateTime
   - Relations: `patientProfile` (1:1), `doctorProfile` (1:1)

2. **PatientProfile**:
   - `id`: UUID (Primary Key)
   - `userId`: UUID (Unique, Foreign Key -> `User.id`, Cascade Delete)
   - `dateOfBirth`: DateTime (Nullable)
   - `gender`: Enum (`MALE`, `FEMALE`, `OTHER`, `PREFER_NOT_TO_SAY`)
   - `bloodGroup`: String (Nullable)
   - `emergencyContact`: String (Nullable)
   - `allergies`: String[]
   - `createdAt`, `updatedAt`: DateTime

3. **DoctorProfile**:
   - `id`: UUID (Primary Key)
   - `userId`: UUID (Unique, Foreign Key -> `User.id`, Cascade Delete)
   - `specialization`: String (Indexed)
   - `qualifications`: String[]
   - `yearsOfExperience`: Integer (Default: 0)
   - `consultationFee`: Decimal(10, 2) (Default: 0.0)
   - `verificationStatus`: Enum (`PENDING`, `VERIFIED`, `REJECTED`, Default: `PENDING`)
   - `verificationNotes`: String (Nullable)
   - `createdAt`, `updatedAt`: DateTime
   - Relations: `credentials` (1:N DoctorCredential)

4. **DoctorCredential**:
   - `id`: UUID (Primary Key)
   - `doctorProfileId`: UUID (Foreign Key -> `DoctorProfile.id`, Cascade Delete)
   - `credentialType`: Enum (`MEDICAL_LICENSE`, `BOARD_CERTIFICATION`, `DEGREE`, `GOVERNMENT_ID`)
   - `documentUrl`: String (Nullable)
   - `verificationStatus`: Enum (`PENDING`, `VERIFIED`, `REJECTED`, Default: `PENDING`)
   - `verifiedAt`: DateTime (Nullable)
   - `createdAt`, `updatedAt`: DateTime

5. **AvailabilityRule** (Phase 3):
   - `id`: UUID (Primary Key)
   - `doctorProfileId`: UUID (Foreign Key -> `DoctorProfile.id`, Cascade Delete)
   - `dayOfWeek`: Integer (`0`–`6`), `startTime` (`HH:MM`), `endTime` (`HH:MM`), `slotDurationMinutes` (Default: `30`), `isActive` (Default: `true`)

6. **AvailabilityOverride** (Phase 3):
   - `id`: UUID (Primary Key)
   - `doctorProfileId`: UUID (Foreign Key -> `DoctorProfile.id`, Cascade Delete)
   - `date`: Date (`@@unique([doctorProfileId, date])`), `isAvailable`, `startTime`, `endTime`, `reason`

7. **Appointment** (Phase 3):
   - `id`: UUID (Primary Key)
   - `patientProfileId` -> `PatientProfile.id`, `doctorProfileId` -> `DoctorProfile.id`
   - `startTime`, `endTime`, `consultationType` (`VIDEO` | `IN_PERSON`), `status` (`REQUESTED`, `CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), `reason`, `cancelReason`, `cancelledByUserId`, `reminderSentAt`
   - Partial Unique Index: `Appointment_active_slot_unique_idx` on `(doctorProfileId, startTime)` where `status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS')`

8. **Notification** (Phase 3):
   - `id`: UUID (Primary Key)
   - `userId` -> `User.id`, `appointmentId` -> `Appointment.id` (Nullable, SetNull)
   - `type`: Enum (`APPOINTMENT_REQUESTED`, `APPOINTMENT_CONFIRMED`, `APPOINTMENT_CANCELLED`, `APPOINTMENT_RESCHEDULED`, `APPOINTMENT_REMINDER`, `SYSTEM`)
   - `title`, `message`, `isRead`, `readAt`, `emailSent`, `createdAt`

9. **ConsultationSession** (Phase 4):
   - `id`: UUID (Primary Key)
   - `appointmentId`: UUID (Unique, Foreign Key -> `Appointment.id`, Cascade Delete)
   - `roomId`: String (Unique room identifier `mc-*`)
   - `status`: Enum (`WAITING`, `IN_PROGRESS`, `COMPLETED`)
   - `patientJoinedAt`, `doctorJoinedAt`, `startedAt`, `endedAt`: DateTime (Nullable)
   - `chiefComplaint`, `doctorNotes`, `diagnosisSummary`, `recommendations`, `followUpDate`

10. **ConsultationMessage** (Phase 4):
    - `id`: UUID (Primary Key)
    - `consultationSessionId`: UUID (Foreign Key -> `ConsultationSession.id`, Cascade Delete)
    - `senderUserId`: UUID (Foreign Key -> `User.id`, Cascade Delete)
    - `senderName`, `senderRole` (`Role`), `content`, `createdAt`

11. **DiseaseArticle** (Phase 5):
    - `id`: UUID (Primary Key), `slug` (Unique), `name`, `scientificName`, `category`, `summary`
    - `symptoms` (`String[]`), `causes` (`String[]`), `riskFactors` (`String[]`), `prevention` (`String[]`), `whenToSeeDoctor`, `recommendedSpecialty`
    - `reviewStatus`: Enum (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `reviewedBy`, `lastReviewedAt`

12. **MedicineArticle** (Phase 5):
    - `id`: UUID (Primary Key), `slug` (Unique), `genericName`, `brandNames` (`String[]`), `drugClass`, `summary`
    - `indications` (`String[]`), `dosageGuidance`, `contraindications` (`String[]`), `sideEffects` (`String[]`), `interactions` (`String[]`), `warnings` (`String[]`), `requiresPrescription` (`Boolean`)
    - `reviewStatus`: Enum (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `reviewedBy`, `lastReviewedAt`

13. **AuditLog** (Phase 7):
    - `id`: UUID (Primary Key)
    - `userId`: UUID (Nullable, Foreign Key -> `User.id`, `onDelete: SetNull`)
    - `userRole`: `Role` (Nullable)
    - `action`, `resourceType`, `resourceId`, `ipAddress`, `userAgent`, `metadata` (`Json`), `createdAt`

---

## 3. Migration and Connection Rules

- Migrations are tracked in `backend/prisma/migrations/`.
- `db push` is forbidden as a substitute for production migrations.
- Applied migrations: `20261012142151_init`, `20261207084716_phase3_appointments_notifications`, `20261207091555_phase4_online_consultations`, and `phase5_medical_libraries`. (Phase 7 adds `AuditLog`: run `npx prisma migrate dev --name phase7_admin_audit_logs` in `backend/`.)
- Database connectivity verified with IPv4 Session Pooler (`aws-0-ap-south-1.pooler.supabase.com:5432`).
