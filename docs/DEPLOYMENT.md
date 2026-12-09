# MediConnect — Production Deployment & Environment Guide

## 1. Production Environment Secrets Matrix

Never commit `.env` or `.env.local` files. Configure these secrets in your hosting provider (or secret manager):

### Backend (`backend/.env`)
| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | Set to `production` (enables `Secure` flag on HTTP-only session cookies and hides stack traces) |
| `PORT` | Yes | HTTP & WebSocket server port (default `5000`) |
| `CORS_ORIGIN` | Yes | Exact frontend origin (e.g., `https://clinic.yourdomain.com`) — never `*` |
| `DATABASE_URL` | Yes | PostgreSQL connection URI (Supabase / Neon / RDS with TLS) |
| `AUTH_SECRET` | Yes | Cryptographically random string (>= 32 chars, e.g. `openssl rand -base64 48`) |
| `AI_PROVIDER_API_KEY` | Optional | OpenAI-compatible LLM API key; built-in clinical triage engine runs if omitted |
| `AI_PROVIDER_BASE_URL` | Optional | Base URL for OpenAI-compatible API (`https://api.openai.com/v1`) |
| `AI_MODEL` | Optional | Model identifier (default `gpt-4o-mini`) |
| `EMAIL_SERVER_HOST` | Optional | SMTP host for appointment confirmation & 15-min reminder emails |

### Frontend (`frontend/.env.local`)
| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Public Express API base URL (e.g., `https://api.yourdomain.com/api/v1`) |
| `INTERNAL_API_URL` | Optional | Server-side SSR fetch URL (e.g., `http://backend:5000/api/v1` inside Docker) |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical frontend origin for `sitemap.xml`, `robots.txt`, and OpenGraph tags |

---

## 2. Database Migration & Initial Seeding

Run against your production PostgreSQL instance before starting traffic:

```bash
cd backend
npx prisma migrate deploy
npm run prisma:seed
```

> **Note:** Create your initial `ADMIN` or `SUPER_ADMIN` user by registering normally and promoting their `role` in the database (`UPDATE "User" SET role = 'SUPER_ADMIN' WHERE email = 'admin@yourdomain.com';`). Public registration strictly prohibits privileged role assignment.

---

## 3. Deployment Options

### Option A: Docker Compose (Self-Hosted / VPS)
```bash
export AUTH_SECRET=$(openssl rand -base64 48)
docker compose up -d --build
```

### Option B: Split PaaS (Vercel Frontend + Render/Railway Backend + Supabase PostgreSQL)
1. **Database**: Provision PostgreSQL on Supabase and apply `npx prisma migrate deploy` + `npm run prisma:seed`.
2. **Backend**: Deploy `backend/` as a Node web service (supports persistent WebSocket upgrades on `/ws/consultations` and the 15-minute reminder poller). Build command: `npm ci && npx prisma generate && npm run build`. Start command: `npm run start`.
3. **Frontend**: Deploy `frontend/` to Vercel with `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL` configured.
4. **Cross-Domain Cookies**: Ensure backend and frontend share the same root site (e.g., `app.yourdomain.com` and `api.yourdomain.com`) over HTTPS so HTTP-only `mediconnect_session` cookies work reliably across requests and WebSocket upgrades.

---

## 4. WebRTC & Clinical Operations Notes

- **HTTPS Required**: Browsers restrict `navigator.mediaDevices.getUserMedia()` (camera/microphone) to `localhost` or `https://` origins.
- **TURN Relay**: Built-in WebRTC uses Google STUN servers for P2P NAT traversal. For strict corporate/hospital firewalls, configure a TURN relay server (`coturn` or managed TURN) in `ConsultationRoomView.tsx`.
- **CI Pipeline**: [.github/workflows/ci.yml](file:///c:/Users/SaadAli/Desktop/Web%20Development/Projects/Digital%20Clinic/.github/workflows/ci.yml) runs Prisma validation, migrations, seeding, TypeScript checks, all Vitest suites, and both production builds on every push/PR to `main`.
