# MediFast — Full-Stack Pharmacy & Medicine Availability Platform

MediFast is a MERN-stack (MongoDB, Express.js, React.js, Node.js) web application for searching medicine availability across nearby pharmacies, discovering verified and OpenStreetMap pharmacies, and managing controlled pickup reservations with role-based workflows for **Patients (`customer`)**, **Pharmacy Owners (`pharmacy`)**, and **Administrators (`admin`)**.

> **Project History:** This assessment repository was branched from `medifast-college-demo` and hardened with security fixes, input/ObjectId validation, backend helper deduplication, frontend API contract alignment, inline UX confirmations, and regression tests.

---

## Architecture Overview

```mermaid
flowchart LR
  User["Browser (React 19 / Router 6)"] -->|Axios + Bearer JWT + Refresh Cookie| API["Express 5 API (server.js)"]
  API --> Auth["Auth & Role Middleware"]
  API --> Controllers["Controllers (Auth, Pharmacy, Owner, Admin, Reservations)"]
  Controllers --> Mongo["MongoDB / Mongoose 8 (2dsphere + Partial Unique Indexes)"]
  Controllers --> Overpass["OpenStreetMap Overpass / Ola Maps Proxy"]
  Jobs["Reservation Expiry Sweep"] --> Mongo
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, React Router 6, Axios, Leaflet / React-Leaflet, Framer Motion, Lucide Icons |
| Backend | Node.js 24.x, Express 5, Helmet, CORS, Compression, Morgan, Rate Limiting |
| Database | MongoDB, Mongoose 8 (GeoJSON `2dsphere` index, transactional admin approvals) |
| Auth & Security | JWT access tokens, HTTP-only refresh cookies, bcrypt (12 rounds), account lockout |
| Testing | Jest 30, Supertest, `mongodb-memory-server` |

---

## Getting Started

### Prerequisites
- Node.js `24.x` and npm `11.x`
- MongoDB connection string (`MONGODB_URI`)

### Environment Configuration
Copy the example templates and fill in your secrets:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

See [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) for all supported variables.

### Install & Run

```bash
npm run install:all
npm run start:backend
npm run start:frontend
```

### Run Tests & Build

```bash
# Backend Jest + Supertest suite (7 suites, 92 tests)
npm run test:backend

# Frontend production build
npm run build:frontend
```

---

## Core API Endpoints

| Area | Method & Path | Access | Notes |
|---|---|---|---|
| Health & Stats | `GET /api/health`, `GET /api/status`, `GET /api/stats` | Public | Live DB status & verified pharmacy/user/medicine counts |
| Auth | `POST /api/auth/register`, `POST /api/auth/quick-register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout` | Public / Auth | Public signup restricted to `customer` & `pharmacy`; 5-attempt lockout |
| Profile & Prefs | `GET /api/auth/profile`, `PUT /api/auth/profile`, `PUT /api/auth/preferences` | Authenticated | Allowlisted profile & preference updates |
| Pharmacies | `GET /api/pharmacies/search`, `GET /api/pharmacies/search-unified`, `GET /api/pharmacies/:id/detail`, `GET /api/pharmacies/nearby` | Public | GeoJSON `$geoNear` + Overpass deduplication |
| Owner Stock | `GET /api/pharmacies/mine`, `GET /api/pharmacies/mine/dashboard`, `POST /api/pharmacies/:id/stock`, `POST /api/pharmacies/:id/stock/bulk`, `DELETE /api/pharmacies/:id/stock/:stockId` | `pharmacy` / `admin` | CSV/TSV bulk upsert & inventory management |
| Reservations | `POST /api/reservations`, `GET /api/reservations`, `PATCH /api/reservations/:id/confirm`, `PATCH /api/reservations/:id/cancel`, `PATCH /api/reservations/:id/pickup` | Role-scoped | Atomic stock decrement/restoration & expiry job |
| Admin | `GET /api/admin/pharmacies/pending`, `GET /api/admin/pharmacies/:id`, `GET /api/admin/pharmacies/:id/audit`, `PATCH /api/admin/pharmacies/:id/approve`, `PATCH /api/admin/pharmacies/:id/reject` | `admin` | Transactional verification & audit trail |

---

## Documentation & Verification

- **Testing & Build Report:** [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) (7 suites, 92/92 backend tests passing; frontend production build compiled cleanly)
- **Code0 Usage Log:** [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md)
