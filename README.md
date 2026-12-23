# MediFast — Full-Stack Pharmacy & Medicine Availability Platform

MediFast is a MERN-stack (MongoDB, Express.js, React.js, Node.js) web application for searching medicine availability across nearby pharmacies, discovering verified and OpenStreetMap pharmacies, and managing controlled pickup reservations with role-based workflows for **Patients (`customer`)**, **Pharmacy Owners (`pharmacy`)**, and **Administrators (`admin`)**.

> **Project History:** This assessment repository was branched from `medifast-college-demo` and hardened with security fixes, input/ObjectId validation, backend helper deduplication, frontend API contract alignment, inline UX confirmations, and regression tests.

---

## Features & Functionality

- **Patients (`customer`):** Register/login, set GPS or area location, search medicines with autocomplete and radius filtering (1–20 km), view verified vs. OpenStreetMap pharmacies, reserve in-stock medicine for pickup with live expiry countdown, and manage/cancel reservations.
- **Pharmacy Owners (`pharmacy`):** Register pharmacy with map pin & license validation, manage pharmacy profile/hours/location, add/edit/delete inventory, bulk-upload CSV/TSV stock files, and confirm, cancel, or mark reservations as picked up.
- **Administrators (`admin`):** Review pending pharmacies with OpenStreetMap candidate comparison, approve/reject with mandatory verification notes, and inspect each pharmacy's audit trail.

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

## Screenshots

| Homepage (`API Connected`) | Patient Dashboard |
|---|---|
| ![Homepage](docs/screenshots/homepage.jpg) | ![Patient Dashboard](docs/screenshots/patient-dashboard.jpg) |

| Pharmacy Owner Dashboard | Admin Pending Pharmacies |
|---|---|
| ![Pharmacy Owner Dashboard](docs/screenshots/pharmacy-dashboard.png) | ![Admin Pending Pharmacies](docs/screenshots/admin-pharmacies.png) |

---

## Documentation & Verification

- **Testing & Build Report:** [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) (`7/7` Jest suites, `92/92` backend tests passing; frontend production build compiled cleanly)
- **Code0 Usage Log:** [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md)

### AI Development Experience (Code0)
Used the **Code0 VS Code Extension (`frigga.code0`)** across 5 targeted activities (full prompts, outputs, and independent verification are recorded in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md)):
1. **Security & Auth Review (`backend/controllers/authController.js`):** Identified refresh token replay/claim gaps, HTTP `FRONTEND_URL` risk in production, `quickRegister` password strength bypass, `forgotPassword` SMTP timing/status leak, and unescaped welcome-email URL; fixed and verified with `28/28` auth & security regression tests.
2. **Geospatial & Regex Deduplication (`backend/routes/pharmacies.routes.js`):** Analyzed duplicated Haversine/opening-hours logic and unescaped `RegExp` inputs and produced a 3-task extraction plan into `backend/utils/geo.js` and `backend/utils/security.js`.
3. **Frontend API & Storage Audit (`frontend/src/services/api.js`):** Traced Axios interceptor error shapes against React callers (`LoginModal.jsx` and auth pages), aligned `sessionStorage` and `withCredentials: true`, and verified `npm run build`.
4. **Reservation & Dashboard Accuracy (`pharmacyOwnerController.js`, `reservationsController.js`):** Caught invalid `medicineId` casting in `createReservation` (`400` validation) and missing name-only stock items in `totalMedicines`; verified `20/20` tests across `reservations.test.js` and `security.regressions.test.js`.
5. **Account Lockout Regression Verification (`backend/tests/security.regressions.test.js`):** Verified the 5-failed-attempts -> HTTP `423` integration test and confirmed `10/10` security regression tests pass.

### Known Limitations
- Digital prescription file storage is intentionally disabled in this release (patients are instructed to bring physical prescriptions at pickup).
- Automated backend tests mock external Overpass API calls and Nodemailer SMTP transport so tests run deterministically offline.
- Email verification (`POST /api/auth/verify-email` and `POST /api/auth/resend-verification`) returns `501 Not Implemented`.
