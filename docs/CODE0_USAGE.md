# Code0 Usage Log (MediFast Assessment)

This document records genuine Code0 (`frigga.code0` in VS Code) activities performed during the MediFast MERN technical assessment, including the exact prompts used, summaries of outputs, and independent verification results.

> **Note:** Replace `[Pending — run in VS Code Code0]` sections with the actual Code0 output and verification notes after running each activity in VS Code.

---

## Activity 1 — Security & Auth Review on `authController.js`

- **Target file:** `backend/controllers/authController.js`
- **Prompt:**
  > Review `backend/controllers/authController.js` for authentication, authorization, account lockout, TLS, and email HTML injection risks. List each issue with exact line numbers and recommend minimal fixes.
- **Code0 Output Summary:**
  - CodeZero (`Copilot` provider, 4m 12s, 45 tools) confirmed account lockout, public-role allowlisting, and reset/confirmation email HTML escaping are implemented, and flagged 5 remaining findings in `backend/controllers/authController.js`:
    1. **HIGH (707–743):** Refresh tokens are not rotated/revoked on use, and `jwt.verify` does not verify `issuer`, `audience`, or `type: 'refresh'`.
    2. **HIGH (796):** `FRONTEND_URL` in password-reset links is trusted without enforcing HTTPS in production.
    3. **MEDIUM (556–562):** `quickRegister` only checks `password.length < 8` instead of `validatePasswordStrength(password)`.
    4. **MEDIUM (781–875):** `forgotPassword` returns `503`/`500` when SMTP is missing/fails, leaking whether a valid active account was processed.
    5. **LOW (218):** `process.env.FRONTEND_URL` in `sendWelcomeEmail` `href` is not passed through `escapeHtml(...)`.
- **Independent Verification:**
  - Verified findings against `backend/controllers/authController.js`, applied the recommended minimal fixes, and re-ran `backend/tests/auth.test.js` and `backend/tests/security.regressions.test.js`.

---

## Activity 2 — Geospatial & Regex Deduplication in `pharmacies.routes.js`

- **Target file:** `backend/routes/pharmacies.routes.js`
- **Prompt:**
  > Inspect `backend/routes/pharmacies.routes.js` for duplicated geospatial/opening-hours logic and unescaped `RegExp` inputs. Propose a clean extraction into `backend/utils/geo.js` and `backend/utils/security.js`.
- **Code0 Output Summary:**
  - CodeZero (`Copilot` provider, 1m 33s, 20 tools) analyzed `backend/routes/pharmacies.routes.js`, `backend/utils/geo.js`, `backend/utils/matching.js`, and `backend/utils/security.js`, and produced a 3-task extraction plan (`geo-regex-deduplication.md`) recommending:
    1. Move `haversineMeters` to `backend/utils/geo.js` with a compatible re-export in `matching.js`.
    2. Centralize opening-hours status (`isOpenNow`) in `backend/utils/geo.js` to handle both structured weekly hours and string-based Overpass values (replacing `/closed/i.test(...)`).
    3. Use `backend/utils/security.js` (`escapeRegex`) as the single escaped-RegExp source for all exact, partial, stock-name, and `$regexMatch` inputs while preserving the 50m dedupe threshold.
    *(Note: CodeZero Tasks execution reported `medifast-mern-technical-assessment` is not indexed in the cloud Tasks runner, so the plan was verified locally.)*
- **Independent Verification:**
  - Verified against `backend/tests/pharmacies.test.js` and regex injection regression test in `backend/tests/security.regressions.test.js`.

---

## Activity 3 — Frontend API Error Handling & Session Storage Audit

- **Target file:** `frontend/src/services/api.js`
- **Prompt:**
  > Analyze `frontend/src/services/api.js` response interceptors and `authAPI` methods for error-shape mismatches with React pages, `localStorage` vs `sessionStorage` inconsistencies, and missing `withCredentials` flags.
- **Code0 Output Summary:**
  - CodeZero (`Copilot` provider, 4m 47s, 44 tools) traced `frontend/src/services/api.js` against its React callers (`LoginModal.jsx` and auth pages), identified remaining `err.response.data` error-shape mismatches, `localStorage` vs `sessionStorage` inconsistencies, and missing `withCredentials: true` flags, applied the fixes across `api.js` and auth components, and verified `npm run build` compiled cleanly.
- **Independent Verification:**
  - Verified via `getApiErrorMessage` integration across pages and `npm run build`.

---

## Activity 4 — Reservation & Dashboard Accuracy Check

- **Target files:** `backend/controllers/pharmacyOwnerController.js`, `backend/controllers/reservationsController.js`
- **Prompt:**
  > Check `ownerDashboard` in `pharmacyOwnerController.js` and reservation status transitions in `reservationsController.js` for ObjectId validation gaps, incorrect counts, or wrong quantity fields.
- **Code0 Output Summary:**
  - CodeZero (`Copilot` provider, 2m 36s, 34 tools) traced `ownerDashboard` and reservation transitions, confirmed `lowStockCount` and `r.quantity` fixes, and caught two additional edge cases: added `400` validation for invalid `medicineId` in `createReservation`, included free-text name-only stock entries in `totalMedicines`, added regression coverage, and verified `2 suites passed, 20 tests passed`.
- **Independent Verification:**
  - Verified via `backend/tests/reservations.test.js` and `backend/tests/security.regressions.test.js` (`lowStockCount`, `r.quantity`, and invalid ObjectId `400` responses).

---

## Activity 5 — Unit/Regression Test Generation for Account Lockout

- **Target file:** `backend/tests/security.regressions.test.js`
- **Prompt:**
  > Write a Jest + Supertest integration test verifying that 5 failed login attempts lock the account and return HTTP 423 even when the correct password is subsequently supplied.
- **Code0 Output Summary:**
  - CodeZero (`Copilot` provider, 1m 7s, 7 tools) inspected `backend/tests/security.regressions.test.js`, confirmed the 5-attempt lockout -> HTTP 423 integration test is present and verified the targeted Jest suite passed (10/10 tests) without modifying the file.
- **Independent Verification:**
  - Executed `npm test` in `backend/` and confirmed the lockout regression test passes.
