# Sıla Yolu — Trans-European Highway Corridor Spatial Information System

**AYBU SENG401 Graduation Project I & TÜBİTAK 2209-A (1919B012611098)**  
**Author:** Elnur ALIYEV (`23050941010`) • **Advisor:** Assoc. Prof. Dr. Yenal ARSLAN

Sıla Yolu is a zero-mock, mobile-first Spatial Information System for diaspora motorists traveling along the 1,920 km Munich–Kapıkule (E75/E80) highway corridor across Germany, Austria, Hungary, Serbia, Bulgaria, and Turkey.

## Stack
- **Client (`client/`):** Vite 8, React 18, TypeScript, Tailwind CSS, Leaflet, `@turf/turf`, Esri World Dark Gray Canvas (`TR / DE / EN` i18n, 50 km offline `localStorage` + Haversine engine).
- **Backend (`backend/`):** Node.js 24, Express, TypeScript, PostgreSQL (`pg`), Redis (`ioredis`), Argon2id, JWT (`jti` revocation), Zod, Helmet (22 REST endpoints + `/health`).
- **Spatial DB & Cache (`docker/` & `data/migrations/`):** PostgreSQL 16 + PostGIS 3.4.3 (10 tables incl. `route_segments`, `consulates`, `audit_logs`) & password-protected Redis 7.

## Quick Start (Local)
```bash
# 1. Start PostGIS 16-3.4 & Redis 7 (127.0.0.1 isolated)
docker compose --env-file backend/.env -f docker/docker-compose.yml up -d

# 2. Build & start Backend API (Port 4000)
cd backend && npm install && npm run build && npm start

# 3. Start Frontend (Port 5173)
cd client && npm install && npm run dev

# 4. Run 14/14 E2E & Security Verification Suite
node tests/e2e_api_verification.mjs
```

## Cloud Deployment Notes
- **Frontend (Netlify):** Pre-configured via `netlify.toml` (`base = "client"`, `publish = "dist"`). Set `VITE_API_URL=https://<your-backend-domain>/api/v1` in Netlify Environment Variables.
- **Backend + PostGIS + Redis:** Deploy `backend/` on Railway or Render with PostGIS 16-3.4 (`data/migrations/01_init_schema.sql` + `02_seed_transit_corridor.sql`) and Redis 7.
