# Pharmatech POS — Backend

Node.js + Express + TypeScript + MongoDB (Mongoose) REST API for the Pharmacy POS & Management System.
Every module has a real, working API and database, hardened for production use — see "Security" below.

## Stack

- **Runtime**: Node.js, Express 4, TypeScript (strict mode)
- **Database**: MongoDB via Mongoose 8
- **Auth**: JWT access tokens + rotating/revocable refresh tokens, bcrypt password hashing, optional
  TOTP 2FA, per-account lockout
- **Validation**: Zod schemas on every mutating route, plus a shared password-strength policy
- **Email (OTP)**: Brevo transactional email (`@getbrevo/brevo`) — when `BREVO_API_KEY` is unset, delivery is skipped with a non-secret diagnostic log; the OTP value itself is never printed
- **Images**: Cloudinary (medicine photos, prescription uploads) — `POST /uploads/images`
- **Push**: Firebase Cloud Messaging — real push, not just the DB-backed in-app notification list
- **Logging**: pino, structured JSON in production, credential-redacted
- **Rate limiting**: layered — global backstop, per-auth-route, per-account lockout

## Getting started

```bash
cd backend
npm install
cp .env.example .env      # fill in MONGO_URI + generate real JWT secrets, see below
npm run dev                # ts-node + nodemon, http://localhost:5000
```

Generate real JWT secrets (don't ship the `.env.example` placeholders — production refuses to boot with
them, see `src/config/env.ts`):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

On first boot the server auto-seeds:
- Default RBAC permission sets for the `admin` and `cashier` roles (`RolePermission` collection).
- A bootstrap **Admin** account (`BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` from `.env`) if no
  Admin exists yet — needed because self-registration always creates a Cashier (see Auth notes below).
  **Change this password immediately after first login in a real deployment.**

## Smoke test (no local `mongod` required)

`src/__smoke__/smoke.ts` boots the real app against an **in-memory MongoDB** (`mongodb-memory-server`) and
exercises the critical path across every module in one run.

```bash
npx ts-node src/__smoke__/smoke.ts
```

For real Postman testing against a live server, import the routes below into a collection with a
`{{baseUrl}} = http://localhost:5000/api/v1` variable, log in once to get `accessToken`, and set it as a
Bearer token at the collection level.

## Project structure

```
src/
  config/       env loading (fail-fast validation), MongoDB connection, pino logger
  models/       Mongoose schemas (one file per domain area)
  controllers/  request handlers — validation already done by middleware, business logic here
  routes/       Express routers, wire middleware + controller per endpoint
  middleware/   auth (JWT), RBAC, upload (multer), idempotency, CSV export, error handler
  services/     cross-cutting logic: jwt/refresh-rotation, email/OTP, 2FA, cloudinary, firebase, inventory (FEFO + ledger)
  utils/        AppError, asyncHandler, zod validateBody helper, password policy
  seed/         RBAC + bootstrap-admin seeding, runs on every boot (idempotent)
```

## 🔐 Security

This is the section to read before touching auth code. The controls below are implemented in source, not aspirational. Historical verification is documented in `MEMORY.md`; the latest agent-pass execution status is recorded in root `TEST_RESULTS.md` (that environment could not re-run dependency-dependent gates).

- **Fail-fast config** (`src/config/env.ts`): the whole `.env` is validated with zod at boot. Production
  refuses to start with a JWT secret under 32 characters, a known placeholder secret, or the documented
  default bootstrap-admin password. Every tunable (bcrypt cost, OTP limits, lockout thresholds, rate
  limits, token lifetimes) lives in this one typed object.
- **Refresh-token rotation with reuse detection** (`src/services/jwt.service.ts`,
  `src/models/RefreshToken.ts`): every refresh token is single-use. `POST /auth/refresh` atomically
  issues a new token and revokes the old one; both share a `family` id back to the original login. If a
  **revoked** token is ever presented again — meaning it was stolen and replayed, or an attacker's copy
  raced the real client — the entire family is revoked and everyone holding a token from that lineage is
  forced to log in again. Only a SHA-256 hash of each token is stored, never the raw value. This is the
  OAuth 2.0 Security BCP recommendation for public clients (a mobile app can't hold a client secret).
- **Account lockout**: `env.loginMaxAttempts` consecutive failed logins locks the account for
  `env.loginLockMinutes` (`User.failedLoginAttempts`/`lockedUntil`), independent of and in addition to
  IP-based rate limiting — stops a distributed attack spread across many IPs against one account.
- **Password policy** (`src/utils/passwordPolicy.ts`): 8+ chars, upper+lower+digit, rejects a common-
  password list. One schema (`strongPasswordSchema`), used everywhere a password is set. Change-password
  also rejects reusing the current password.
- **Session revocation on password change**: changing a password (self-service or admin reset) or
  deactivating a user calls `revokeAllUserTokens()` — every refresh token for that user dies immediately,
  so a compromised-password scenario doesn't leave old sessions alive for their full 30-day window.
- **Optional TOTP 2FA** (`src/services/twoFactor.service.ts`, `POST /auth/2fa/setup|confirm|disable`) —
  Google/Microsoft Authenticator-compatible via QR code. When enabled, `POST /auth/login` responds
  `{requiresTwoFactor: true}` (no tokens) until the client resubmits with `twoFactorCode`.
- **Session management**: `GET /auth/sessions` lists a user's active refresh-token sessions (device/IP/
  created/expires); `POST /auth/sessions/revoke-all` signs out everywhere else.
- **Security event audit** (`src/models/SecurityEvent.ts`) — separate from the business-action `AuditLog`
  — records login success/failure, lockout, logout, token-reuse-detected, password changes, OTP failures,
  2FA changes, each with IP + user-agent. 6-month TTL.
- **Structured, redacted logging** (`src/config/logger.ts`, pino + pino-http): passwords, OTP codes,
  tokens and secrets are stripped from every log line by path pattern before it's ever written, so a
  leaked log can't leak credentials. Every request gets a UUID (`req.id`) for tracing.
- **Input/transport hardening** (`app.ts`): `express-mongo-sanitize` (blocks Mongo operator injection —
  `{"email":{"$ne":null}}` as a payload), `hpp()` (blocks HTTP parameter pollution), strict CORS
  allowlist via `CORS_ORIGINS` (native app requests are unaffected — no Origin header), Helmet CSP
  locked down in production, `trust proxy` for correct client IPs behind Render's proxy, layered rate
  limiting (global backstop + tighter per-auth-route + tightest on `/auth/login`).
- **Idempotency-Key support** (`src/middleware/idempotency.middleware.ts`) on `POST /sales`, `POST /sales/returns`, `POST /purchases`, `POST /purchases/returns`, and `POST /suppliers/:id/payments`. The mobile app supplies stable keys for these financial mutations. Stored keys are organization-scoped, tied to a SHA-256 request-body hash, replay only successful completed responses, and reject same-key/different-payload reuse with `409`. Omitting the header remains backward-compatible.
- **RBAC is permission-based, not just role-based**: see below.

## Auth & RBAC model

- **Two roles only**: `admin`, `cashier` (matches the mobile app's UI decision — see root `MEMORY.md`).
- **Self-registration (`POST /auth/register`) always creates a Cashier.** An Admin promotes a user to
  Admin via `PATCH /users/:id` (`role: "admin"`) — this and the bootstrap seed are the only ways to get
  an Admin account.
- **RBAC is permission-based**: `RolePermission` documents map each role to an array of permission keys
  (`users.manage`, `pos.sell`, `reports.view`, ...). Route middleware calls `requirePermission('key')`,
  not `requireRole('admin')`, almost everywhere. Cached 60s in `rbac.middleware.ts`. A future
  "Roles & Permissions" settings screen could edit `RolePermission` directly without a code change — the
  model's ready, just no CRUD route exposed for it yet.
- **OTP flow**: `forgot-password` → emails a 6-digit code → `verify-otp` consumes it and issues a fresh
  one-time "reset ticket" OTP → `reset-password` consumes that ticket + sets the new password. Two OTP
  legs so the verify step's code can't be replayed straight into reset-password.
- **JWT**: access token 15 min, refresh token 30 days (both configurable). Refresh tokens are now
  stateful (rotated + revocable — see Security above), so "stateless refresh" no longer applies; a
  revoked token is rejected even if it hasn't expired yet.

## Inventory & FEFO logic (the part worth reading before touching Sales/Purchases)

Every stock-quantity change in the whole app goes through **one function**:
`services/inventory.service.ts#moveStock`. It:
1. Loads the batch, computes the new `quantityAvailable` for the given direction (`sale_out`,
   `purchase_return_out`, `adjustment_out`, `disposal_out` subtract; `purchase_in`, `sale_return_in`,
   `adjustment_in` add).
2. Rejects the change with a 400 if it would go negative (no negative stock, matches
   `PharmacySettings.allowNegativeStock` intent — that flag is stored but not yet wired to bypass this;
   wire it there if "allow negative stock" needs to become a real toggle later).
3. Flips `batch.status` between `active`/`depleted` as quantity crosses zero.
4. Writes one `InventoryTransaction` ledger row with the resulting balance.

**Never edit `batch.quantityAvailable` directly anywhere else** — the ledger is the audit trail for "why
did this batch's stock change", and bypassing `moveStock` breaks that trail silently.

**FEFO** (`allocateFefo` in the same file): batches for a medicine are sorted soonest-expiry-first among
`status: 'active'`, unexpired, `quantityAvailable > 0` batches. The POS sale endpoint takes an explicit
`batchId` per cart line (matches the app's `BatchSelectModal` UX where the cashier picks the batch);
`allocateFefo`/`getSellableBatches` exist as ready-made helpers for an "auto-pick oldest batch" flow.

## Transactions: no Mongo session transactions (documented tradeoff)

`Sale`/`Purchase` creation touch multiple collections. Real ACID multi-document transactions need
`mongoose.startSession()` + a MongoDB **replica set** — a bare local `mongod` isn't one. The write path
instead validates everything up front (stock availability, prescription requirement, payment coverage)
before any write happens, then writes sequentially — covers the realistic failure mode without replica-set
infra. **If this runs against MongoDB Atlas or another replica set in production, revisit this** and wrap
`createSale`/`receivePurchaseInternal` in a real session transaction.

## Route map (base path `/api/v1`)

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `/login`, `/refresh`, `/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `/verify-otp`, `/reset-password`, `POST /auth/change-password` (auth'd) |
| 2FA | `POST /auth/2fa/setup`, `/2fa/confirm`, `/2fa/disable` (auth'd) |
| Sessions | `GET /auth/sessions`, `POST /auth/sessions/revoke-all` (auth'd) |
| Users (admin) | `GET/POST /users`, `GET/PATCH /users/:id`, `PATCH /users/:id/active`, `POST /users/:id/reset-password`, `PATCH /users/me` (self-service) |
| Settings | `GET/PATCH /settings/pharmacy` (admin), `GET/PATCH /settings/me/preferences`, `POST /settings/me/fcm-token` |
| Medicines | `GET/POST /medicines`, `GET /medicines/barcode/:code`, `GET/PATCH /medicines/:id`, `PATCH /medicines/:id/active` |
| Catalog | `GET/POST /categories`, `/brands`, `/manufacturers` (+ `:id`, `:id/active` each) |
| Batches | `GET/POST /batches`, `GET /batches/:id`, `/batches/:id/transactions`, `POST /batches/:id/adjust`, `/batches/:id/dispose` |
| Inventory | `GET /inventory/overview`, `/inventory/transactions`, `/inventory/expiry/expired`, `/inventory/expiry/expiring-soon`, `/inventory/low-stock` |
| Sales/POS | `GET/POST /sales` (idempotency-key aware), `GET /sales/:id`, `/sales/:id/receipt`, `GET/POST /sales/returns` |
| Purchases | `GET/POST /purchases` (idempotency-key aware), `GET /purchases/:id`, `POST /purchases/:id/receive`, `/:id/cancel`, `GET/POST /purchases/returns` |
| Suppliers | `GET/POST /suppliers`, `GET/PATCH /suppliers/:id`, `/:id/active`, `GET/POST /suppliers/:id/payments` |
| Customers | `GET/POST /customers`, `GET/PATCH /customers/:id`, `GET /customers/:id/history` |
| Prescriptions | `GET/POST /prescriptions`, `GET /prescriptions/:id`, `POST /:id/verify`, `/:id/reject` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `/notifications/read-all` |
| Reports | `GET /reports/{sales,purchases,profit,inventory-valuation,expiry,low-stock,suppliers,customers,payments,returns,tax,cashier-performance,top-selling}` — most support `?format=csv` |
| Audit | `GET /audit-logs` (admin) |
| Uploads | `POST /uploads/images` (multipart `files`, up to 5, `folder=medicines\|prescriptions\|avatars`) |

All routes except `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/forgot-password`,
`/auth/verify-otp`, `/auth/reset-password`, and `/health` require `Authorization: Bearer <accessToken>`.

## What's deliberately NOT here yet

- **Real barcode/AI OCR intelligence** — `GET /medicines/barcode/:code` (exact lookup) exists and is what
  the mobile scanner calls; there's no computer-vision/OCR service here (the scanning itself happens on
  the client, via VisionCamera + ML Kit — see root README). AI-assisted prescription reading is still not
  built (out of the original 3-week scope; stays a "Coming Soon" screen client-side).
- **Roles & Permissions CRUD route** — see RBAC note above; the data model is ready, the endpoint isn't.
- **Redis for rate limiting / lockout state** — both currently live in MongoDB (rate-limit counters in
  memory per-process via `express-rate-limit`'s default store, lockout on the `User` document). Fine at
  this scale and for a single-instance Render deployment; if this ever runs multiple instances behind a
  load balancer, the in-memory rate-limit store needs to move to a shared store (e.g.
  `rate-limit-redis`) or each instance enforces its own independent limit.
