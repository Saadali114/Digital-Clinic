# MediConnect — Express Backend API Contract Specification

> **Document Status**: Finalized API Contract (`/api/v1` Express Backend)  
> **Last Updated**: 2026-12-07  
> **Base URL**: `http://localhost:5000/api/v1`

---

## 1. System & Health Endpoints

### `GET /api/v1/health`
Checks API server and database availability.

- **Access**: Public
- **Response Format** (Database Online):
  ```json
  {
    "status": "ok",
    "timestamp": "2026-10-12T19:00:00.000Z",
    "services": {
      "api": "healthy",
      "database": "connected"
    }
  }
  ```
- **Response Format** (Database Offline / P1001):
  ```json
  {
    "status": "degraded",
    "timestamp": "2026-10-12T19:00:00.000Z",
    "services": {
      "api": "healthy",
      "database": "disconnected"
    },
    "message": "Database is unreachable. API process is functioning."
  }
  ```

---

## 2. Authentication & Session Module (`/api/v1/auth`)

### `POST /api/v1/auth/register`
Creates a new patient or doctor account with linked profile.

- **Access**: Public (Rate-limited)
- **Security Guardrail**: Role input is strictly restricted to `PATIENT` or `DOCTOR`. Any payload specifying `ADMIN` or `SUPER_ADMIN` is rejected with `400 Bad Request`.
- **Request Body**:
  ```json
  {
    "name": "Dr. Sarah Connor",
    "email": "sarah@clinic.com",
    "password": "SecurePassword123!",
    "role": "DOCTOR",
    "specialization": "Cardiology"
  }
  ```
- **Response (201 Created)**:
  - Sets HTTP-only cookie: `mediconnect_session`
  ```json
  {
    "success": true,
    "user": {
      "id": "uuid",
      "name": "Dr. Sarah Connor",
      "email": "sarah@clinic.com",
      "role": "DOCTOR",
      "status": "ACTIVE"
    }
  }
  ```

### `POST /api/v1/auth/login`
Authenticates user and issues HTTP-only session cookie.

- **Access**: Public (Rate-limited)
- **Security Guardrail**: Anti-enumeration error messages. Suspended accounts receive `403 Forbidden`.
- **Request Body**:
  ```json
  {
    "email": "sarah@clinic.com",
    "password": "SecurePassword123!"
  }
  ```
- **Response (200 OK)**:
  - Sets HTTP-only cookie: `mediconnect_session`
  ```json
  {
    "success": true,
    "user": {
      "id": "uuid",
      "name": "Dr. Sarah Connor",
      "email": "sarah@clinic.com",
      "role": "DOCTOR",
      "status": "ACTIVE"
    }
  }
  ```

### `POST /api/v1/auth/logout`
Terminates current session and clears session cookie.

- **Access**: Authenticated
- **Response (200 OK)**: Clears cookie and returns `{ "success": true, "message": "Successfully logged out" }`

### `GET /api/v1/auth/me`
Retrieves current authenticated user and linked profile information.

- **Access**: Authenticated (Patient, Doctor, Admin, Super Admin)
- **Security Guardrail**: Users can only retrieve their own profile information (`assertPatientOwnership` / `assertDoctorOwnership`).
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "user": {
      "id": "uuid",
      "name": "Dr. Sarah Connor",
      "email": "sarah@clinic.com",
      "role": "DOCTOR",
      "status": "ACTIVE",
      "doctorProfile": {
        "id": "uuid",
        "specialization": "Cardiology",
        "verificationStatus": "PENDING"
      }
    }
  }
  ```

---

## 3. Doctor Discovery & Public Profiles (`/api/v1/doctors`)

### `GET /api/v1`
API operational index and service discovery endpoint.

- **Access**: Public
- **Response (200 OK)**:
  ```json
  {
    "name": "MediConnect API",
    "version": "v1",
    "status": "operational",
    "endpoints": {
      "health": "/api/v1/health",
      "auth": { ... },
      "doctors": {
        "list": "/api/v1/doctors",
        "specialties": "/api/v1/specialties",
        "profile": "/api/v1/doctors/:id"
      },
      "users": "/api/v1/users/:id"
    }
  }
  ```

### `GET /api/v1/doctors`
Returns paginated list of verified active healthcare practitioners.

- **Access**: Public
- **Query Parameters**:
  - `search` (optional, string): Case-insensitive match on doctor name or specialization.
  - `specialty` (optional, string): Case-insensitive filter on medical specialization.
  - `minFee` (optional, number >= 0): Minimum consultation fee.
  - `maxFee` (optional, number >= 0): Maximum consultation fee.
  - `sort` (optional, enum): `experience_desc` (default), `fee_asc`, `fee_desc`, `name_asc`.
  - `page` (optional, integer >= 1, default: 1).
  - `limit` (optional, integer 1–50, default: 12).
- **Public Visibility Enforcement**: Only accounts with `user.status === 'ACTIVE'` and `doctorProfile.verificationStatus === 'VERIFIED'` are returned. Unverified, pending, or suspended accounts are strictly omitted.
- **Data Protection**: Excludes passwords, tokens, private emails, and raw medical credential URLs.
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "uuid",
        "userId": "uuid",
        "name": "Dr. Sarah Connor",
        "specialization": "Cardiology",
        "qualifications": ["MD", "FACC"],
        "yearsOfExperience": 12,
        "consultationFee": 120.00,
        "verificationStatus": "VERIFIED",
        "createdAt": "2026-10-12T00:00:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 12,
      "totalPages": 1
    }
  }
  ```

### `GET /api/v1/specialties`
Returns a deduplicated list of clinical disciplines represented by verified public practitioners.

- **Access**: Public
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "specialties": ["Cardiology", "Dermatology", "General Medicine", "Pediatrics"]
  }
  ```

### `GET /api/v1/doctors/:id`
Retrieves a single verified doctor's public profile and verified credential records.

- **Access**: Public
- **Security Guardrail**: If doctor profile is nonexistent, unverified (`PENDING`, `REJECTED`), or inactive, the server returns `404 Not Found` without disclosing internal verification state.
- **Privacy Guardrail**: Verified credential records omit `documentUrl` to preserve medical document privacy.
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "doctor": {
      "id": "uuid",
      "userId": "uuid",
      "name": "Dr. Sarah Connor",
      "specialization": "Cardiology",
      "qualifications": ["MD", "FACC"],
      "yearsOfExperience": 12,
      "consultationFee": 120.00,
      "verificationStatus": "VERIFIED",
      "createdAt": "2026-10-12T00:00:00.000Z",
      "verifiedCredentials": [
        {
          "id": "uuid",
          "credentialType": "MEDICAL_LICENSE",
          "verificationStatus": "VERIFIED",
          "verifiedAt": "2026-10-12T00:00:00.000Z"
        }
      ]
    }
  }
  ```

---

## 4. Availability Schedule & Slot Discovery (`/api/v1/schedule`, `/api/v1/doctors/:id/slots`)

### `GET /api/v1/doctors/:id/slots`
Returns generated open/taken UTC time slots for a verified active doctor across a date window (`from` YYYY-MM-DD, `days` 1–14, default 7).

- **Access**: Public (returns `404` if doctor is unverified or inactive)

### `GET /api/v1/schedule`
Returns the authenticated doctor's recurring weekly `AvailabilityRule`s and upcoming `AvailabilityOverride`s.

- **Access**: Authenticated (`DOCTOR`)

### `PUT /api/v1/schedule/rules`
Replaces the doctor's weekly availability rules (`dayOfWeek` 0–6, `startTime`, `endTime`, `slotDurationMinutes`, `isActive`). Rejects overlapping active rules on the same day.

- **Access**: Authenticated (`DOCTOR`)

### `PUT /api/v1/schedule/overrides` & `DELETE /api/v1/schedule/overrides/:id`
Creates/updates a date-specific day off or custom hours override, or removes an owned override.

- **Access**: Authenticated (`DOCTOR`)

---

## 5. Appointments & Concurrency-Safe Booking (`/api/v1/appointments`)

### `POST /api/v1/appointments`
Books a consultation slot for a patient using a `FOR UPDATE` row lock on `DoctorProfile`, schedule slot verification, overlap checks, and partial unique index enforcement. Returns `409 Conflict` on double-booking attempts.

- **Access**: Authenticated (`PATIENT`)
- **Request Body**: `{ "doctorProfileId": "uuid", "startTime": "ISO-8601", "consultationType": "VIDEO" | "IN_PERSON", "reason": "string" }`

### `GET /api/v1/appointments` & `GET /api/v1/appointments/:id`
Lists appointments scoped to the authenticated patient or doctor (`scope=upcoming|past|all`, `status`, `page`, `limit`), or retrieves a single appointment with strict ownership protection (`403` for unrelated users).

### `PATCH /api/v1/appointments/:id/status`
Transitions appointment lifecycle status (`CONFIRMED`, `COMPLETED`, `NO_SHOW` by assigned doctor; `CANCELLED` by patient or doctor) and triggers participant notifications.

### `PATCH /api/v1/appointments/:id/reschedule`
Moves a `REQUESTED` or `CONFIRMED` appointment to a new available slot under transactional lock, clears `reminderSentAt`, and notifies both parties.

---

## 6. Notifications (`/api/v1/notifications`)

### `GET /api/v1/notifications`
Returns the authenticated user's notifications (`unreadOnly`, `limit`) and `unreadCount`.

### `PATCH /api/v1/notifications/:id/read` & `PATCH /api/v1/notifications/read-all`
Marks owned notification(s) as read.

---

## 7. Online Consultations & WebRTC Signaling (`/api/v1/consultations`, `/ws/consultations`)

### `GET /api/v1/consultations/:appointmentId`
Initializes or retrieves the `ConsultationSession` room and persisted `ConsultationMessage` history for a `VIDEO` appointment (`CONFIRMED`, `IN_PROGRESS`, or `COMPLETED`). Only the assigned patient or doctor is authorized (`403` otherwise); `doctorNotes` is omitted for patients.

### `POST /api/v1/consultations/:appointmentId/start`
Transitions the session and appointment to `IN_PROGRESS` and broadcasts `session-status` to the room. (`DOCTOR` only)

### `PATCH /api/v1/consultations/:appointmentId/notes`
Saves clinical draft fields (`chiefComplaint`, `doctorNotes`, `diagnosisSummary`, `recommendations`, `followUpDate`). (`DOCTOR` only)

### `POST /api/v1/consultations/:appointmentId/end`
Saves final summary fields, marks both `ConsultationSession` and `Appointment` as `COMPLETED`, notifies the patient, and broadcasts completion to the room. (`DOCTOR` only)

### `POST /api/v1/consultations/:appointmentId/messages`
Persists an in-call chat message and broadcasts `chat-message` via WebSocket. (`PATIENT` or `DOCTOR` of the appointment)

### `GET /api/v1/consultations/history`
Returns completed consultation summaries (`diagnosisSummary`, `recommendations`, `followUpDate`) for the authenticated patient's medical record history. (`PATIENT` only, omits internal `doctorNotes`)

### `WS /ws/consultations?appointmentId=<uuid>`
Authenticated WebSocket signaling channel (`mediconnect_session` cookie or Bearer token) relaying `webrtc-offer`, `webrtc-answer`, `webrtc-ice-candidate`, `media-state`, `room-presence`, and persisted `chat-message` events between the two participants.

---

## 8. Medical Information Libraries (`/api/v1/library`)

### `GET /api/v1/library/diseases`
Returns paginated `PUBLISHED` disease articles with category list and filtering by `search`, `category`, A–Z `letter`, `page`, and `limit`.

### `GET /api/v1/library/diseases/:slugOrId`
Retrieves a single `PUBLISHED` disease article by `slug` or `id` (`404` for `DRAFT`, `ARCHIVED`, or nonexistent entries).

### `GET /api/v1/library/medicines`
Returns paginated `PUBLISHED` medicine monographs with `drugClasses` list and filtering by `search` (generic, brand name, drug class), `drugClass`, A–Z `letter`, `prescription` (`all` | `rx` | `otc`), `page`, and `limit`.

### `GET /api/v1/library/medicines/:slugOrId`
Retrieves a single `PUBLISHED` medicine monograph by `slug` or `id` (`404` for `DRAFT`, `ARCHIVED`, or nonexistent entries).

---

## 9. AI Health Assistant & Safety Guardrails (`/api/v1/ai`)

### `POST /api/v1/ai/triage`
Rate-limited JSON triage endpoint (`message`, `history[]`). Runs deterministic emergency red-flag detection (`detectEmergencyRedFlags`), prescription/dosage refusal guardrails, PHI scrubbing (`scrubPhiFromText`), specialist routing, and published medical library matching.

### `POST /api/v1/ai/chat/stream`
Rate-limited Server-Sent Events (`text/event-stream`) endpoint emitting `meta` (emergency status, prescription guardrail flag, recommended specialists, related articles, persistent disclaimer), `delta` text chunks, and `done`. Streams from an external OpenAI-compatible LLM when `AI_PROVIDER_API_KEY` is set, or from the built-in structured clinical triage engine.

---

## 10. Admin Tools, Security & Audit Logs (`/api/v1/admin`)

All endpoints require authentication (`ADMIN` or `SUPER_ADMIN` role).

### `GET /api/v1/admin/overview`
Returns anonymized platform counts (patients, verified/pending doctors, appointments, completed consultations, published articles, audit log count) with zero PHI leakage.

### `GET /api/v1/admin/doctors` & `PATCH /api/v1/admin/doctors/:doctorProfileId/verify`
Lists doctor profiles and credentials for license review, and updates `verificationStatus` (`VERIFIED`, `REJECTED`, `PENDING`) + `verificationNotes`, notifies the practitioner, and logs `ADMIN_DOCTOR_VERIFY`.

### `GET / POST / PATCH / DELETE /api/v1/admin/library/diseases` & `/medicines`
Full Admin CMS CRUD for `DiseaseArticle` and `MedicineArticle` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), logging `ADMIN_LIBRARY_CREATE`, `ADMIN_LIBRARY_UPDATE`, and `ADMIN_LIBRARY_DELETE`.

### `GET /api/v1/admin/audit-logs`
Paginated immutable `AuditLog` viewer supporting `action`, `resourceType`, and `userId` filters.

