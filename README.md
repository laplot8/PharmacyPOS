# Pharmatech POS — Pharmacy POS & Management System

A full-stack pharmacy point-of-sale and management system: an Android React Native app (frontend) +
a Node.js/Express/MongoDB backend. Built over a 3-week plan — Week 1: complete UI (dummy data), Week 2:
backend APIs + database, Week 3: integration + testing — followed by a hardening pass: real barcode
scanning (camera + ML Kit + manual entry), TOTP two-factor auth, OS Keychain token storage, biometric
app-lock, and full CI/CD. AI Prescription assistance stays an honest "Coming Soon" screen — out of scope
by the original plan, not a bug.

- **Mobile app**: this root folder (`App.tsx`, `src/`) — React Native + TypeScript + React Navigation,
  custom Material-style component library (see `MEMORY.md` for why: New Architecture compatibility).
- **Backend**: [`backend/`](backend/README.md) — Node.js + Express + TypeScript + MongoDB/Mongoose REST
  API. See that folder's own README for setup, route map, and the auth/RBAC/FEFO/inventory-ledger logic.

## Documentation

- **[User Manual](docs/USER_MANUAL.md)** — step-by-step guide for pharmacy staff/admins actually using
  the app (login, POS checkout, inventory, purchases, returns, reports, security, troubleshooting).
  Written for non-technical users, no code or architecture references.
- **[Technical Documentation](docs/TECHNICAL_DOCUMENTATION.md)** — the reference for developers and
  whoever deploys/administers this system: architecture, full API route map, auth/RBAC/2FA/token
  security, rate limiting, inventory/FEFO/sales/purchases/returns business logic, idempotency,
  database models, security architecture, environment variables, build/release/CI-CD/deployment, and
  known limitations (including the dependency-security findings below).

## Progress Log

### Week 1 — UI (complete)
All 24 modules' screens built with dummy data, drawer navigation, custom components, flat design system.
Full detail in `MEMORY.md` under "WEEK 1 COMPLETE — DAYS 2–7".

### Week 2 — Backend (complete)
Real Node/Express/TypeScript/MongoDB REST API for every module except Barcode and AI Prescription (per
plan). Built and smoke-tested day by day:

- **Day 8** — Project setup (Express + TS + Mongoose, `controllers/services/models/routes` folder split),
  `User`/`RolePermission`/`OtpToken` models, Login (JWT access+refresh), Register (self-registration always
  creates a Cashier — see `backend/README.md`), Forgot Password + Email OTP (Brevo, with a dev-mode
  console-log fallback when no API key is set), Reset Password, Change Password, permission-based RBAC
  middleware (`requirePermission`, not just role checks).
- **Day 9** — User CRUD (create/edit/deactivate/reset-password, admin-only), `PharmacySettings` (currency,
  tax, invoice/PO numbering prefixes, low-stock/expiry defaults) + `UserPreferences` (per-user notification
  toggles + FCM token registration), `AuditLog` model + `writeAudit()` helper used by every mutating
  admin/POS action from here on.
- **Day 10** — Medicine CRUD (search/filter by category/brand/manufacturer/prescription-required,
  barcode uniqueness check), Category/Brand/Manufacturer CRUD sharing one generic controller factory
  (`buildNamedEntityController` — DRY, since all three are identical name+description+isActive shapes).
- **Day 11** — `Batch` + `InventoryTransaction` (ledger) models, FEFO allocation (`allocateFefo`,
  soonest-expiry-first), the single `moveStock()` chokepoint every stock change in the whole app must go
  through (sale, purchase receipt, adjustment, disposal, return — see `backend/README.md` "Inventory &
  FEFO logic"), Inventory Overview (stock value/valuation per medicine), Expired/Expiring-soon lists,
  Low Stock list.
- **Day 12** — POS Sale creation (validates FEFO batch stock/expiry per line, deducts stock, computes
  totals server-side from live batch/medicine prices — never trusts client-sent prices, blocks
  prescription-required items without an attached prescription, fires a low-stock notification
  post-sale), Cash/Card/Bank/Wallet/**Mixed** payment lines, Sales history + detail + structured
  receipt/invoice endpoint, Sale Return (restocks + partial/full refund, flips sale status).
- **Day 13** — Purchase creation (draft or immediate "receive now"), receiving a purchase creates real
  batches through the same `createBatch()` the Day-11 manual stock-in uses (no duplicate batch-creation
  logic) and increments the supplier's outstanding balance, Purchase cancel (blocked once received),
  Purchase Return (restocks out + reduces supplier balance), Supplier CRUD, Supplier Payment
  (capped at outstanding balance) with running balance calculation.
- **Day 14** — Customer CRUD + purchase history (orders/spend/loyalty points from the Sale collection,
  not a duplicated total), Prescription CRUD (manual entry — verify/reject with reason, links to a sale),
  13 Reports endpoints (Sales, Purchase, Profit — computed from batch purchase cost vs. sale line revenue,
  Inventory Valuation, Expiry, Low Stock, Supplier, Customer, Payment-method breakdown, Returns, Tax,
  Cashier Performance, Top-Selling), Notifications (list/mark-read/mark-all-read + preferences from Day 9),
  Audit Logs (admin-only, filterable by user/action/date).

**Known, deliberate gaps** (documented in `backend/README.md`, not oversights): no Mongo session
transactions on multi-document writes (needs a replica set; validate-then-write-sequentially instead —
see that README for the exact tradeoff and when to revisit it), no real FCM push delivery yet (token
storage + DB notification exist, the Firebase Admin SDK call doesn't), no image upload endpoint
(Cloudinary — routes accept an already-hosted URL), Roles & Permissions has no CRUD route yet (data model
is ready, RBAC middleware reads it, just no admin UI/endpoint to edit it).

An end-to-end smoke test (`backend/src/__smoke__/smoke.ts`) exists to exercise the full stack against an
in-memory MongoDB in one run, since this dev environment has no local `mongod` installed — see that
file's header comment for what it covers. Every route above was written and TypeScript-checked
(`npx tsc --noEmit` passes clean across all 7 days), but the smoke run itself needs `mongodb-memory-server`'s
MongoDB binary (~780MB, one-time download) — verify by running it yourself (`cd backend && npx ts-node
src/__smoke__/smoke.ts`) or by testing against a real MongoDB + Postman before treating any endpoint as
production-verified.

### Week 3 — Integration (complete)

The mobile app now talks to the real backend end to end. Built and typechecked day by day:

- **Day 15 — Auth + Dashboard**: `src/api/` client layer built from scratch (`client.ts` — fetch wrapper
  with Bearer-token attachment, single silent-refresh-and-retry on 401, request timeout; `tokenStorage.ts`
  — AsyncStorage-backed, see "Token storage" below for why not Keychain; `adapters.ts` — maps every backend
  JSON shape onto the *existing* Week-1 `src/types.ts` interfaces, so screens keep their original field
  names and only the data-loading code changes). `AuthContext` rewritten: real login/register/auto-login
  (validates a persisted token against `/auth/me` on app start, not trusted blindly), real forgot/reset
  password (two-OTP-leg flow matching the backend), real change-password. Removed the Week-1 "Demo Mode"
  role switcher from the drawer (`switchRole` is gone — role now comes from the server). Dashboard KPIs,
  7-day trend, alerts and recent sales all live.
- **Day 16 — Medicine/Catalog/Batch/Inventory**: Medicine list/detail/form, Category/Brand/Manufacturer
  (shared tabs), Batch list/detail (adjust/dispose), Inventory overview, Expiry, Low Stock — all live.
  "Delete Medicine" became "Deactivate" (the API only supports soft-deactivate, matching the DB design).
- **Day 17 — POS**: full manual-search checkout wired to real data — FEFO batch picker fetches real
  sellable batches, customer picker/inline-add, prescription attach, Cash/Card/Bank/Wallet/Mixed payment →
  real `POST /sales` → confirmation/receipt read back the server's authoritative totals. Barcode Scanner
  stays UI-only per the plan (manual search is POS's real path). The cart's one flat discount is prorated
  across line items to match the backend's per-line discount schema — see `PaymentScreen.tsx` for the
  exact rounding-remainder handling.
- **Day 18 — Purchases & Suppliers**: New Purchase (draft or receive-now), Purchase detail
  (receive/cancel/return), Supplier list/profile (purchases/payments/returns tabs + record-payment),
  Purchase Return (now keyed by `batchId`, not `medicineId` — a purchase can receive two batches of the
  same medicine).
- **Day 19 — Customers, Prescriptions, Sales History, Returns**: Customer list/profile (purchase history
  from the backend's own aggregated endpoint, not recomputed client-side), Prescription list/add
  (manual-entry only, image capture stays a visual placeholder — no upload host is wired up) /detail
  (Admin verify/reject), Sales History + Sale Detail, Sale Return (also keyed by `batchId` for the same
  reason as Purchase Return). **AI Analysis Review was rebuilt as a real "Coming Soon" screen** (was a
  fake staged-analysis demo against mock data in Week 1/2 — kept reachable, per the plan's "exists but
  disabled" requirement, rather than deleted).
- **Day 20 — Reports, Notifications, Users, Settings**: all 11 report types in the Week-1 catalog wired to
  their live backend endpoint (`src/api/reportAdapters.ts` — one adapter per report shaping the raw
  aggregation into the shared chart/KPI/table view model), Notifications (list/mark-read/mark-all),
  User Management (create/edit/deactivate/reset-password), and every Settings screen. Several Settings
  screens lost fields that the backend has no column for (POS Settings' auto-print/ask-customer/max-discount,
  Security's whole policy-config form, Preferences' language/date-format) — dropped rather than kept as
  UI that silently doesn't save; Security became an honest "current policy" summary instead of a dead form.
  Added a **`PATCH /users/me`** self-service profile-update endpoint to the backend (Day 9's `/users/:id`
  route is `users.manage`-gated, i.e. Admin-only, so a Cashier had no way to edit their own name/phone —
  small backend addition made this session, documented in `backend/README.md`'s route map too).
- **Day 21 — Final pass**: full-repo `npx tsc --noEmit` and `npm run lint` both clean (0 errors). Barcode
  Management/Print/History converted from Week-1 mock-data screens to real "Coming Soon" placeholders —
  they'd gone stale next to the live Medicines catalog once every other screen moved onto the real API,
  which read as broken, not "not built yet"; this fixes that. `__tests__/App.test.tsx` fails on a
  **pre-existing** Jest/Babel config gap (`@react-navigation/native`'s ESM build isn't in
  `transformIgnorePatterns`) — confirmed unrelated to this session's changes, not fixed (out of scope,
  and Metro/Babel config changes carry real risk on this project's already-fragile Windows build — see
  MEMORY.md).

### Hardening & Completion Pass (complete)

A full security-hardening and completion pass on top of Weeks 1–3. Full blow-by-blow in `MEMORY.md`
under "Phase 1/2/3" — summary:

- **Backend security**: fail-fast env validation (won't boot in production on a weak/placeholder JWT
  secret), refresh-token rotation with reuse detection (steals-a-token → whole session family revoked),
  per-account lockout on top of IP rate limiting, NoSQL-injection/HTTP-param-pollution middleware,
  strict CORS allowlist + locked-down CSP, structured logging with credential redaction, a dedicated
  security-event audit trail (separate from the business `AuditLog`), TOTP two-factor auth, real
  Cloudinary image uploads, real Firebase push delivery, idempotency-key protection on Sale/Purchase
  creation, CSV export on every report.
- **Mobile security**: tokens moved off AsyncStorage onto OS Keychain/Keystore, biometric (or device
  passcode) app-lock with background-timeout re-lock, `FLAG_SECURE` screenshot/recording blocking on
  Android, 2FA wired into the sign-in flow.
- **Real barcode scanning**: `react-native-vision-camera` (v4.7.3) + its built-in `useCodeScanner` hook
  (Google ML Kit under the hood) decode EAN-13/EAN-8/UPC-A/UPC-E/Code-128/Code-39/QR live from the
  camera — wired into POS checkout and the Medicine form. A manual barcode-entry field is **always**
  available alongside the camera, not just as a fallback.
- **CI/CD**: GitHub Actions (`backend`/`mobile`/`docker-build` on every push+PR, a separate
  `android-build` workflow for tagged/manual APK builds), Dependabot, CodeQL security scanning, a
  production `Dockerfile` + `docker-compose.yml` for local dev, and a `render.yaml` Blueprint for
  one-click Render deployment. See `.github/workflows/` and root `render.yaml`/`docker-compose.yml`.

**⚠️ Android release signing**: no private signing keystore is stored in this repository. Debug and internal/sideload release builds reference Android Gradle Plugin's standard local debug signing configuration. A Play Store build still requires the owner's external private upload/release keystore and CI/local signing secrets. See the "What I need from you" list below.

#### 🔑 What I need from you (to activate the optional integrations)

Every feature below has a safe, working fallback when its keys are absent — nothing crashes, nothing is
blocked. Supplying a key just turns on the real version of that feature. Put these in `backend/.env`
(local) and/or the Render dashboard's environment variables (production — never commit them). See
`backend/.env.example` for the full annotated list.

| # | What | Env var(s) | Without it | Get it from |
|---|------|------------|------------|--------------|
| 1 | **Brevo** (transactional email — OTP codes for register/forgot-password) | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | OTP delivery is skipped with a non-secret diagnostic log; the OTP value is never printed | [app.brevo.com](https://app.brevo.com) → SMTP & API → API Keys |
| 2 | **Cloudinary** (medicine/prescription image uploads) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | `POST /uploads/images` returns a clear 503 | [cloudinary.com](https://cloudinary.com) → Dashboard (all three values shown on one page) |
| 3 | **Firebase Cloud Messaging** (real push notifications) | `FIREBASE_SERVICE_ACCOUNT` (paste the whole downloaded JSON, or base64 of it — either works) | Notifications still save to the DB and show in-app; no push to the device | Firebase Console → Project Settings → Service Accounts → *Generate new private key* |
| 4 | **Render** (hosting the backend) | — (account-level, not an env var) | `render.yaml` can't be deployed | [render.com](https://render.com) — connect this GitHub repo, Render auto-detects `render.yaml` |
| 5 | **MongoDB Atlas** (or any reachable MongoDB) for production | `MONGO_URI` | Backend has nothing to connect to outside local dev | [mongodb.com/atlas](https://mongodb.com/atlas) — free tier is enough to start |
| 6 | **JWT secrets** (production only — dev has safe auto-fallbacks) | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Backend refuses to boot in production without them (by design — see Phase 1) | Generate locally, don't ask a third party: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` (run twice, once per secret) |
| 7 | **Bootstrap admin account** (first Admin login, seeded on first boot) | `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | Falls back to a documented default — **must** be changed before any real deployment | You choose these yourself |
| 8 | *(Optional, Play Store only)* **Android release keystore** | not an env var — a `.jks`/`.keystore` file + `android/gradle.properties` signing entries | CI ships a debug-signed "release" APK (works fine for sideloading) | Generate yourself, keep it private, never send it through chat/email: `keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias pharmatech -keyalg RSA -keysize 2048 -validity 10000` |

Send me whichever of #1–3 and #5–7 you want turned on (skip any you don't need yet) and I'll wire them
into `.env`/Render for you. #8 you generate and keep yourself — I'll only need to know it exists so I can
point Gradle's signing config at it.

### Production Hardening & Final Audit Pass (complete)

A full end-to-end audit-and-fix pass across the whole repo. Full detail in `MEMORY.md` under
"✅ PRODUCTION HARDENING & FINAL AUDIT PASS" — summary:

- **Backend**: closed several genuine money/stock-affecting bugs — a lost-update race in stock
  deduction (`moveStock`) that could oversubscribe a batch under concurrent sales, Sale/Purchase Return
  missing cumulative-return tracking (the same units could be returned and refunded/restocked more than
  once), unbounded line discounts that could drive totals negative, prescription-gated sales only
  checking a prescription was *attached* rather than *verified*, and a dead `tokenVersion` mechanism
  that's now actually wired up so password-change/admin-revoke kills already-issued access tokens
  immediately instead of after their natural ~15-minute expiry. Rate limiting: found and fixed a shared-
  budget bug (one limiter instance was reused across four unrelated auth endpoints), and added
  previously-missing limiters on `/auth/refresh`, all three `/2fa/*` endpoints, image uploads, and every
  report endpoint. Extended idempotency-key protection to Sale Return, Purchase Return, and Supplier
  Payment. Added missing DB indexes on `Sale`/`Purchase`/`Notification`/`AuditLog` matching their actual
  query patterns.
- **Mobile UI/UX**: standardized loading/error/empty states across every list, detail, and form
  screen — a fetch failure now shows a real error message with a Retry action instead of silently
  reading as "no results." Fixed real bugs along the way: the drawer's unread-notification badge was
  reading stale Week-1 mock data instead of the live count, the biometric app-lock didn't actually gate
  a cold app start (only background/foreground transitions), and the Preferences screen's "Save" button
  showed a fake success toast without persisting anything. Added accessibility metadata
  (`accessibilityRole`/`Label`/`State`) to the shared `Button` component, used on nearly every screen.
- **Tooling/CI**: fixed the long-standing `__tests__/App.test.tsx` Jest failure (a `transformIgnorePatterns`
  gap plus a missing native-module mock for `react-native-vision-camera`) — the mobile test suite now
  actually runs and passes in CI instead of being tolerated as a known failure. Fixed root
  `tsconfig.json` silently type-checking all of `backend/` on every mobile typecheck run. Fixed a
  genuine Android build-breaker: an undefined `${usesCleartextTraffic}` manifest placeholder that would
  fail any Android build's manifest merge step.
- Full backend re-verification: `npm run typecheck` / `npm run lint` / `npm run build` all clean.
  Full mobile re-verification: `npx tsc --noEmit` / `npm run lint` / `npm test` all clean.
- **Nothing new required from you** — no new external service, no new required env var (five new
  rate-limit env vars were added, all with safe defaults). The "what I need from you" table above is
  still complete and current.

### Final Verification Pass (complete)

Direct follow-up covering the two things the prior pass flagged as unverified. Full detail in
`MEMORY.md` under "✅ FINAL VERIFICATION PASS" — summary:

- **Mobile accessibility & responsiveness**: fixed three theme color tokens (`textDisabled`, `error`,
  `success` in `src/theme/colors.ts`) that failed WCAG AA contrast (as low as 2.15:1 in one call-site
  case) — verified with the actual WCAG relative-luminance formula, not just visually. Added missing
  `hitSlop` to ~10 icon-only controls under the 44×44 touch-target minimum. Fixed two full-screen forms
  (Payment, New Purchase) where the keyboard could cover the active input, and added return-key
  chaining to four forms that had none. Replaced two hand-rolled "reason" selectors with the shared
  `Chip` component for consistency.
- **Backend real-database verification**: the backend smoke test was actually run this time against a
  real (auto-downloaded, locally-run) MongoDB server, not skipped. Extended it with 20 new checks
  covering everything the hardening pass added that the original script predated: idempotency replay
  protection, cumulative sale/purchase-return limits, the discount bound, the prescription-verified
  gate, the full 2FA lifecycle, refresh-token rotation + reuse detection, and per-IP rate limiting on
  login. **Result: 57/57 passed.**
- Full gate re-run: mobile `tsc`/`lint`/`test` and backend `typecheck`/`lint`/`build` all clean;
  `npm audit --audit-level=high` passes (backend has 6 moderate-only advisories from an optional
  Firebase dependency, below the CI gate's threshold — not fixed, would need a breaking downgrade of an
  already-optional integration).
- **Nothing new required from you.**

### Mobile Dependency Security Audit (complete)

A focused investigation of all 9 mobile `npm audit --audit-level=high` findings, flagged as open in
the prior pass. Full detail in `MEMORY.md` under "🔒 MOBILE DEPENDENCY SECURITY AUDIT" — summary:

- **All 9 findings trace to one leaf package**: `image-size` (used by Metro's asset-bundling pipeline
  to read image dimensions), flagged by two advisories (GHSA-w3rx-r6r6-pgpr, GHSA-5p2g-fcmc-qvqq — DoS
  via an infinite loop parsing a malformed ICNS or JXL/HEIF file). The other 8 findings are just
  everything that transitively depends on it (`metro`, `metro-config`, `@react-native/metro-config`,
  and up the chain to `react-native` itself via its own bundled CLI dependency).
- **No fix exists anywhere upstream.** Confirmed directly against both GHSA advisories: "Patched
  versions: None." The affected range (`<= 2.0.2`) covers every version of `image-size` ever
  published, including the current latest (`2.0.2`) — there is no newer safe version to move to, and
  `react-native@0.87.0` is already the latest stable release (only `0.88.0-nightly-*` prereleases
  exist beyond it).
- **Verified zero production exposure, not just assumed** — traced Metro's own source: it gates every
  call to `image-size` behind an extension allowlist (`png/jpg/jpeg/bmp/gif/webp/psd/svg/tiff/ktx`)
  that does not include `icns`/`jxl`/`heif` at all, so the two vulnerable parsers are structurally
  unreachable through React Native's normal asset pipeline regardless of a project's actual asset
  files. `image-size`/`metro`/`metro-config` are Node.js build-tooling that produces the JS bundle —
  none of it ships inside the compiled bundle or the packaged APK.
- **No dependency version changed** — `npm audit fix --force`'s only suggestion (downgrading
  `@react-native/metro-config` to an older `0.86.3`) would still resolve to a vulnerable `image-size`
  anyway (there's no fixed version at any point in its history) while breaking the RN/Metro version
  match, so it was correctly not run. No `overrides` entry added either — there's no safe version to
  pin to, so it would be a no-op change.
- **Added an `npm audit` visibility step to the mobile CI job** (previously had none, unlike backend),
  with `continue-on-error: true` and a comment explaining exactly why — stays visible without blocking
  merges, and Dependabot (already configured, weekly) will open a PR automatically the moment a real
  fix ships upstream.
- Verification: `npm audit` still reports 9 (expected — no fix exists, now documented instead of
  silent), `npx tsc --noEmit` / `npm run lint` / `npx jest` all clean, `git diff` on `package.json`/
  `package-lock.json` is empty (zero dependency changes made).
- **Bonus find**: running the Android build as part of this verification surfaced a real, pre-existing
  build-breaker unrelated to the dependency audit itself — `react-native-keychain`'s gradle script is
  incompatible with Gradle's configuration-cache feature (enabled in `android/gradle.properties` when
  keychain was added, but never actually build-tested against a real Gradle run before now). Fixed by
  turning configuration-cache off (a build-speed optimization only, no functional/security effect) —
  `./gradlew assembleDebug` now succeeds and produces a real APK. See `MEMORY.md` for full detail.

### APK Size Optimization & Documentation Package (complete)

Full detail in `MEMORY.md` under "📦 ANDROID APK SIZE OPTIMIZATION" — summary:

- **Release APK: 29.28 MiB → 22.51 MiB (−23.1%, −6.8 MB)**, from build configuration only — zero
  dependency changes, zero application code changes. `android/app/build.gradle`: flipped
  `enableProguardInReleaseBuilds` to `true` (R8 minification + `shrinkResources`, verified safe first
  by confirming every native module in use — vision-camera, keychain, gesture-handler, screens, svg,
  async-storage, and React Native core itself — already ships its own consumer ProGuard/R8 keep rules
  in its AAR, so no hand-written keep rules were needed), added `resConfigs "en"` (the app ships no
  translations of its own — Urdu is an explicit "coming soon," not shipped). ABI splits were
  investigated and found already optimal — the project already builds only `arm64-v8a`, not a
  multi-ABI universal APK.
- **Functionality preserved, verified concretely, not just assumed**: R8 produced zero missing-class
  warnings; the final APK's manifest/permissions (`aapt2 dump badging`) are intact; every native `.so`
  (including `libVisionCamera.so`) is still present; a direct byte-level search of the final minified
  `classes.dex` confirmed the exact class/API names barcode scanning, biometric auth, and Keychain/
  Keystore depend on (`KeychainModule`, `BiometricPrompt`, `AndroidKeyStore`, `CodeScanner`,
  `CameraView`, `VisionCamera`) all survived intact. No physical device install was performed (this
  project's standing limitation — no device/emulator access in this environment).
- **Two new documentation files**: [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md) (a 20-section,
  non-technical step-by-step guide for pharmacy staff, written directly from the real screen code —
  it also caught and honestly flagged three real inconsistencies: the Category/Brand/Manufacturer
  screen has no menu entry point anywhere in the app, the currency picker in Settings doesn't actually
  change the hardcoded "Rs" symbol shown everywhere, and customer loyalty points are tracked on the
  model but never actually incremented by a sale) and
  [`docs/TECHNICAL_DOCUMENTATION.md`](docs/TECHNICAL_DOCUMENTATION.md) (a 28-section developer/admin
  reference — architecture, full API route map, auth/2FA/token-security/rate-limiting internals,
  business logic, deployment, and an unflinching "known limitations" section) — both written by
  directly reading the current source, not by paraphrasing prior docs.
- Full verification re-run: mobile `tsc`/`lint`/`jest`/`npm audit` and backend `typecheck`/`lint`/
  `build` all clean; `assembleRelease` succeeds and produces the measured APK above.
- **Nothing new required from you.** The three inconsistencies the User Manual surfaced (Catalog
  screen unreachable from any menu, currency picker cosmetic-only, loyalty points inert) were left
  unfixed — out of scope for a docs/APK-size task per its own instructions not to touch unrelated
  application logic — but are worth a look in a future session.

### Targeted Cleanup Pass (complete)

The three inconsistencies flagged above are now fixed. Full detail in `MEMORY.md` under
"🧹 TARGETED CLEANUP PASS" — summary:

- **Categories/Brands/Manufacturers screen**: added a drawer menu entry ("Categories & Brands" under
  *Catalog*, Admin-only) — the screen itself was already fully built, it just had no way in.
- **Currency picker**: `formatMoney()` now reads a live currency symbol instead of a hardcoded "Rs"
  constant, loaded once per session and refreshed immediately on save. Also fixed a related backend
  inconsistency found while tracing this: `GET /settings/pharmacy` was Admin-only, which would have
  kept Cashiers from ever seeing the real symbol on POS/receipts even after the mobile fix — relaxed
  to any-authenticated-user (matching this codebase's own read-open/write-gated pattern used
  elsewhere), while `PATCH` stays Admin-only exactly as before.
- **Loyalty points**: sales linked to a registered customer now actually earn points — 10 per full
  1,000 spent, floored, no points for walk-in sales — the exact original Week-1 rule, moved
  server-side rather than replaced with something new.
- **Verified against a real MongoDB, not just reviewed**: extended the backend smoke test with 7 new
  checks (57 → 64, all passing) — an exact-value assertion on the loyalty-points math, confirmation a
  walk-in sale earns nothing, and confirmation the Cashier can read but not write pharmacy settings.
- Full verification re-run: mobile `tsc`/`lint`/`jest` and backend `typecheck`/`lint`/`build`/smoke
  test all clean; `assembleRelease` succeeds (23,607,076 bytes — unchanged from the optimized build
  above within rounding, confirming the size-optimization work wasn't disturbed).
- Both new docs (`docs/USER_MANUAL.md`, `docs/TECHNICAL_DOCUMENTATION.md`) updated to describe the
  now-working behavior instead of the previously-flagged gaps.
- **Nothing new required from you.**

---


## Agent hardening follow-up — 2026-09-26

This follow-up preserved the existing architecture and added targeted reliability/security fixes across financial and inventory workflows: tenant/payload-safe idempotency with stable mobile keys, atomic supplier-payment balance guards, compensation for selected multi-document failure paths, discount/tax-aware sale refunds, discounted purchase-return credits, remaining-quantity return UX, purchase-total/backend alignment, rotated refresh-token persistence, OTP-log secret removal, and shared accessibility/touch-target polish.

The current execution environment could not reach the npm registry, so dependencies could not be materialized and the updated source could **not** honestly be re-certified with Jest/ESLint/full TypeScript/Gradle/smoke execution here. A repository-wide TypeScript/TSX syntax parse and static regression review were completed; new smoke assertions were added but are explicitly recorded as **not executed** in this environment. See root `FINAL_AUDIT_REPORT.md`, `CHANGELOG_AGENT.md`, and `TEST_RESULTS.md` for the exact status.

---

**Before running the app**: `src/api/config.ts` currently points to the HTTPS Render backend
(`https://pharmacy-pos-backend-xty9.onrender.com/api/v1`). To test against a backend running on your own
computer from a physical Android device, temporarily change `API_BASE_URL` to that computer's LAN address
(for example `http://192.168.x.x:5000/api/v1`), keep the phone on the same network, and start the backend
with `cd backend && npm run dev`. A physical device cannot reach your computer through `localhost` or the
emulator-only `10.0.2.2` alias.

---

This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using [`@react-native-community/cli`](https://github.com/react-native-community/cli).

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 3: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.
