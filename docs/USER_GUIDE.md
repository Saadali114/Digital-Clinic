# MediConnect — End-User & Clinical Operations Guide

## 1. Platform Overview & Safety Principles

MediConnect connects patients, verified medical practitioners, and clinic administrators in an authenticated digital clinic platform.

> **Important Medical Disclaimer:** MediConnect's Disease Encyclopedia, Medicine Reference, and AI Health Assistant are provided strictly for **educational and pre-consultation triage purposes**. They do not constitute a medical diagnosis or prescription. In any life-threatening emergency, call local emergency services (**911 / 112 / 999**) or proceed to the nearest emergency department immediately.

---

## 2. Patient Guide

1. **Create an Account (`/register`):** Sign up as a `PATIENT`. Your profile isolates your personal health data (`bloodGroup`, `allergies`, `emergencyContact`) from other users.
2. **Explore Medical Libraries (`/diseases`, `/medicines`):** Search conditions by A–Z letter or category, review symptoms and "When to See a Doctor" alerts, and check medication indications, warnings, and interactions.
3. **Use the AI Triage Assistant (`/ai-assistant`):**
   - Describe symptoms to receive non-diagnostic questions to prepare for your appointment and specialist recommendations.
   - Emergency red-flag symptoms immediately trigger an emergency alert banner directing you to urgent emergency care.
   - The AI will never prescribe medications or advise altering prescribed doses.
4. **Find a Verified Doctor & Book (`/doctors`, `/doctors/[id]`):** Filter verified active doctors by specialty, search term, or consultation fee. Choose an open UTC slot, select **Online Video** or **In-Person**, and submit your consultation reason.
5. **Manage Appointments & Attend Video Calls (`/patient`, `/consultations/[appointmentId]`):**
   - Reschedule or cancel `REQUESTED` / `CONFIRMED` bookings from the Patient Portal.
   - For `CONFIRMED` or `IN_PROGRESS` video visits, click **Join Video Room**, test your camera and microphone in the waiting room, chat in real time, and review your doctor's completed summary in **Medical Record History** afterward.

---

## 3. Doctor Clinical Operations Guide

1. **Onboarding & Verification (`/register?role=DOCTOR`, `/doctor`):** New doctor registrations start in `PENDING` verification status. Once an administrator verifies your credentials, your profile and booking slots become publicly discoverable.
2. **Configure Availability (`/doctor`):**
   - Set weekly recurring hours (`Sunday`–`Saturday`, UTC) and slot duration (`15`–`60` minutes).
   - Add date-specific overrides for days off or custom clinic hours.
3. **Manage Patient Agenda (`/doctor`):** Confirm or decline `REQUESTED` bookings; mark completed or no-show visits.
4. **Conduct Video Consultations (`/consultations/[appointmentId]`):**
   - Click **Open Video Room**, check hardware in the waiting room, and click **Start & Enter Video Consultation** to admit the patient (`IN_PROGRESS`).
   - Use in-call messaging for sharing instructions during the call.
   - Record internal **Clinical Observations** (kept strictly private to the practitioner) and patient-facing **Diagnosis Summary**, **Recommendations**, and optional **Follow-Up Date**.
   - Click **End Call & Save Summary** to complete the appointment and publish the summary to the patient's medical record history.

---

## 4. Administrator & Compliance Guide (`/admin`)

1. **Doctor License Verification:** Review `PENDING` doctors and uploaded credentials, add review notes, and approve (`VERIFIED`) or reject (`REJECTED`) profiles.
2. **Medical Library CMS:** Create, edit, publish (`PUBLISHED`), archive (`ARCHIVED`), or remove Disease Encyclopedia and Medicine Reference monographs.
3. **Security & PHI Audit Log Monitoring:** Inspect the append-only `AuditLog` feed for authentication outcomes, PHI record views (`PATIENT_PROFILE_VIEW`, `CONSULTATION_ROOM_VIEW`, `MEDICAL_HISTORY_VIEW`), administrative mutations, and `ACCESS_DENIED` (`403`) attempts.
4. **Privacy Boundary:** Administrators view only anonymized platform counts on `/admin` and do not inspect private doctor-patient consultation notes.
