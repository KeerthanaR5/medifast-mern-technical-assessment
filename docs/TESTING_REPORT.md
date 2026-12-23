# MediFast — Testing & Build Verification Report

## Environment
- **OS:** Windows
- **Node.js:** `v24.21.0`
- **npm:** `11.19.0`
- **Backend Test Stack:** Jest `30.5.2`, Supertest `6.3.4`, `mongodb-memory-server` `10.4.3` (in-memory MongoDB & replica set)

---

## 1. Backend Test Suite (`npm --prefix backend test`)

Command: `npm --prefix c:\PROJECTS\medifast-mern-technical-assessment\backend test` (`jest --runInBand`)

| Metric | Result |
|---|---|
| Test Suites | **7 passed, 7 total** |
| Tests | **92 passed, 92 total** |
| Snapshots | 0 total |
| Execution Time | 28.872 s |
| Exit Code | `0` |

### Suites Executed
1. `tests/auth.test.js` — Registration, login, validation, token refresh, profile, password reset
2. `tests/pharmacies.test.js` — Pharmacy detail, nearby Overpass search, external search (with demo stock injection disabled outside `medifast_demo`), unified search, pharmacy registration
3. `tests/admin.test.js` — Admin pending pharmacy listing, detail lookup, transactional approval/rejection, audit trail
4. `tests/reservations.test.js` — Reservation creation, stock decrement, confirmation, cancellation/stock restoration, pickup enforcement, expiry sweep
5. `tests/overpass.test.js` — Overpass API fallback/retry and element lookup
6. `tests/server.test.js` — Health/status endpoints and 404 handling
7. `tests/security.regressions.test.js` — New regression suite covering P0/P1 fixes:
   - Blocks self-registration as `admin` via `role` or `userType` on `/api/auth/register` and `/api/auth/quick-register`
   - Guards `/api/auth/test-email` behind authentication and `admin` role
   - Enforces 5-attempt account lockout (`423` status even with valid password)
   - Validates ObjectIds across `:id` routes (`400` on malformed IDs)
   - Escapes regex metacharacters in medicine search
   - Verifies `/api/stats` counts verified `Pharmacy` documents
   - Verifies `ownerDashboard` reports accurate `lowStockCount` (> 5 items) and reserved `r.quantity`
   - Rejects negative `unitPrice` in `upsertStock`
   - Verifies identical `forgotPassword` responses for missing and inactive accounts
   - Verifies authenticated requests do not write `user.lastLogin` on every request

---

## 2. Frontend Production Build (`npm --prefix frontend run build`)

Command: `npm --prefix c:\PROJECTS\medifast-mern-technical-assessment\frontend run build` (`react-scripts build`)

| Metric | Result |
|---|---|
| Status | **Compiled successfully** |
| Exit Code | `0` |
| `build\static\js\main.4fa9d936.js` | 216.25 kB (gzip) |
| `build\static\css\main.5e0c7dd8.css` | 13.54 kB (gzip) |
| `build\static\js\317.832bc827.chunk.js` | 1.76 kB (gzip) |

---

## 3. Scope Notes
- Overpass external network calls and Nodemailer SMTP transport are mocked in Jest unit/integration tests so tests run deterministically offline.
- Interactive browser E2E flows and live MongoDB Atlas / local `mongod` manual smoke checks should be run after configuring `backend/.env` and `frontend/.env` from their `.env.example` templates.
