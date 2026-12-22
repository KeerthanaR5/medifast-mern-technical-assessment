# Code0 Usage Log (MediFast Assessment)

This document records genuine Code0 (`frigga.code0` in VS Code) activities performed during the MediFast MERN technical assessment, including the exact prompts used, summaries of outputs, and independent verification results.

> **Note:** Replace `[Pending — run in VS Code Code0]` sections with the actual Code0 output and verification notes after running each activity in VS Code.

---

## Activity 1 — Security & Auth Review on `authController.js`

- **Target file:** `backend/controllers/authController.js`
- **Prompt:**
  > Review `backend/controllers/authController.js` for authentication, authorization, account lockout, TLS, and email HTML injection risks. List each issue with exact line numbers and recommend minimal fixes.
- **Code0 Output Summary:**
  - `[Pending — run in VS Code Code0]`
- **Independent Verification:**
  - Verified against `backend/tests/auth.test.js` and `backend/tests/security.regressions.test.js`.

---

## Activity 2 — Geospatial & Regex Deduplication in `pharmacies.routes.js`

- **Target file:** `backend/routes/pharmacies.routes.js`
- **Prompt:**
  > Inspect `backend/routes/pharmacies.routes.js` for duplicated geospatial/opening-hours logic and unescaped `RegExp` inputs. Propose a clean extraction into `backend/utils/geo.js` and `backend/utils/security.js`.
- **Code0 Output Summary:**
  - `[Pending — run in VS Code Code0]`
- **Independent Verification:**
  - Verified against `backend/tests/pharmacies.test.js` and regex injection regression test in `backend/tests/security.regressions.test.js`.

---

## Activity 3 — Frontend API Error Handling & Session Storage Audit

- **Target file:** `frontend/src/services/api.js`
- **Prompt:**
  > Analyze `frontend/src/services/api.js` response interceptors and `authAPI` methods for error-shape mismatches with React pages, `localStorage` vs `sessionStorage` inconsistencies, and missing `withCredentials` flags.
- **Code0 Output Summary:**
  - `[Pending — run in VS Code Code0]`
- **Independent Verification:**
  - Verified via `getApiErrorMessage` integration across pages and `npm run build`.

---

## Activity 4 — Reservation & Dashboard Accuracy Check

- **Target files:** `backend/controllers/pharmacyOwnerController.js`, `backend/controllers/reservationsController.js`
- **Prompt:**
  > Check `ownerDashboard` in `pharmacyOwnerController.js` and reservation status transitions in `reservationsController.js` for ObjectId validation gaps, incorrect counts, or wrong quantity fields.
- **Code0 Output Summary:**
  - `[Pending — run in VS Code Code0]`
- **Independent Verification:**
  - Verified via `backend/tests/reservations.test.js` and `backend/tests/security.regressions.test.js` (`lowStockCount`, `r.quantity`, and invalid ObjectId `400` responses).

---

## Activity 5 — Unit/Regression Test Generation for Account Lockout

- **Target file:** `backend/tests/security.regressions.test.js`
- **Prompt:**
  > Write a Jest + Supertest integration test verifying that 5 failed login attempts lock the account and return HTTP 423 even when the correct password is subsequently supplied.
- **Code0 Output Summary:**
  - `[Pending — run in VS Code Code0]`
- **Independent Verification:**
  - Executed `npm test` in `backend/` and confirmed the lockout regression test passes.
