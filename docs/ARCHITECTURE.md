# MediConnect — System Architecture Blueprint

> **Document Status**: Finalized Production Architecture (Phases 0–8 Complete)  
> **Last Updated**: 2026-12-09  
> **Phase**: Phase 8 — Full Platform Verification, Deployment & Documentation

---

## 1. Architectural Overview & Monorepo Strategy

MediConnect uses a clean monorepo architecture dividing responsibilities strictly between a Next.js App Router presentation tier (`frontend/`) and a dedicated Node.js Express + WebSocket application server (`backend/`).

```
+-----------------------------------------------------------------------------------+
|                           CLIENT TIER (Next.js App Router)                         |
|                               Port: 3000 (Default)                                |
|  - SSR & Client Pages (/, /doctors, /diseases, /medicines, /ai-assistant,         |
|    /patient, /doctor, /admin, /consultations/[appointmentId])                     |
|  - SEO: Schema.org JSON-LD (MedicalCondition, Drug), robots.txt, sitemap.xml      |
|  - Centralized API Client (apiClient.ts) & SSR Helper (serverApi.ts)              |
|  * Strictly NO direct database connection; NO backend business logic in Next.js * |
+------------------------------------+------------------------+---------------------+
                                     | REST + SSE (/api/v1/*) | WebSocket (/ws/consultations)
+------------------------------------v------------------------v---------------------+
|                        APPLICATION SERVER (Node.js + Express + ws)                |
|                               Port: 5000 (Default)                                |
|  +-----------------------------------------------------------------------------+  |
|  | Global Security: Helmet, CORS Allowlist (credentials: true), Rate Limiting  |  |
|  | Auth & RBAC: Jose HS256 HTTP-Only Cookie, Role & Ownership Assertions       |  |
|  | Audit Trail: Append-Only PHI & Security AuditLog (audit.service.ts)         |  |
|  +-----------------------------------------------------------------------------+  |
|  | Feature Modules (/api/v1/*):                                                |  |
|  | - /health        API & DB connectivity check                                |  |
|  | - /auth, /users  Registration, login, session & patient ownership           |  |
|  | - /doctors       Verified directory, public profiles & slot discovery       |  |
|  | - /schedule      Doctor weekly rules & date-specific overrides              |  |
|  | - /appointments  FOR UPDATE concurrency locks & lifecycle workflow            |  |
|  | - /notifications In-app alerts & 15-minute pre-call reminder poller         |  |
|  | - /consultations WebRTC room API, clinical notes & patient record history   |  |
|  | - /library       Disease Encyclopedia & Medicine Reference APIs             |  |
|  | - /ai            SSE triage streaming, red-flag detection & PHI scrubber    |  |
|  | - /admin         Doctor verification, CMS CRUD, overview & audit log viewer |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------+-----------------------------------------+
                                          | Prisma ORM (TCP Pool)
+-----------------------------------------v-----------------------------------------+
|                             PERSISTENCE TIER (PostgreSQL)                         |
|  - Managed exclusively by backend/prisma/schema.prisma & migrations/              |
|  - Partial Unique Index preventing concurrent double-booking                      |
|  - Models: User, PatientProfile, DoctorProfile, DoctorCredential,                 |
|    AvailabilityRule, AvailabilityOverride, Appointment, Notification,             |
|    ConsultationSession, ConsultationMessage, DiseaseArticle, MedicineArticle,     |
|    AuditLog                                                                       |
+-----------------------------------------------------------------------------------+
```

---

## 2. Key Cross-Cutting Security Guarantees

1. **Cookie-Based Authentication**: Express sets `mediconnect_session` as an HTTP-only, SameSite=Lax JWT cookie (`Secure` in production), shared across REST fetches (`credentials: 'include'`) and `/ws/consultations` WebSocket upgrades.
2. **Double-Booking Concurrency Lock**: Reservations execute inside `prisma.$transaction` with a PostgreSQL `SELECT ... FOR UPDATE` row lock on `DoctorProfile`, overlap checks, and a partial unique index `Appointment_active_slot_unique_idx`.
3. **Horizontal Privilege & PHI Protection**: Unrelated users attempting cross-patient or cross-doctor access receive `403 Forbidden`, logged as `ACCESS_DENIED` in `AuditLog`. Internal `doctorNotes` are strictly withheld from patient responses and admin overviews.
4. **AI Safety & PHI Scrubbing**: Emergency red-flag rules execute deterministically before any LLM call; prescription/dosage requests are refused; emails, phones, IDs, and names are scrubbed prior to external LLM transmission.
