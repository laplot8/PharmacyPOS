# PharmacyPOS — Technical Documentation

Reference documentation for developers and the deploying admin. Every claim below was checked
against the actual source in this repository (`backend/src/**`, `src/**`, root/backend config
files) as of branch `hardening-security-cicd-2026-08-31` — not inferred from convention. Where the
project's own `MEMORY.md` documents a deliberate, non-obvious design choice, that reasoning is
carried over here and cross-checked against the code that implements it.

## Table of Contents

1. [Project architecture](#1-project-architecture)
2. [SaaS Multi-Tenant Architecture & Billing](#2-saas-multi-tenant-architecture--billing)
3. [Mobile application structure](#3-mobile-application-structure)
4. [Backend architecture](#4-backend-architecture)
4. [API structure and endpoints](#4-api-structure-and-endpoints)
5. [Authentication/RBAC](#5-authenticationrbac)
6. [OTP/2FA](#6-otp2fa)
7. [Token and session security](#7-token-and-session-security)
8. [Rate limiting](#8-rate-limiting)
9. [Inventory/stock/FEFO business logic](#9-inventorystockfefo-business-logic)
10. [Sales, purchases and returns](#10-sales-purchases-and-returns)
11. [Idempotency/concurrency protection](#11-idempotencyconcurrency-protection)
12. [Barcode system](#12-barcode-system)
13. [Notifications/FCM](#13-notificationsfcm)
14. [File uploads/Cloudinary](#14-file-uploadscloudinary)
15. [Database models and relationships](#15-database-models-and-relationships)
16. [Validation and error handling](#16-validation-and-error-handling)
17. [Security architecture](#17-security-architecture)
18. [Environment variables/secrets](#18-environment-variablessecrets)
19. [Build and release process](#19-build-and-release-process)
20. [CI/CD](#20-cicd)
21. [Docker/Render deployment](#21-dockerrender-deployment)
22. [MongoDB setup](#22-mongodb-setup)
23. [Testing strategy](#23-testing-strategy)
24. [Troubleshooting](#24-troubleshooting)
25. [Production configuration](#25-production-configuration)
26. [Required API keys/credentials](#26-required-api-keyscredentials)
27. [Android release signing](#27-android-release-signing)
28. [Known limitations and dependency-security notes](#28-known-limitations-and-dependency-security-notes)

---

## 1. Project architecture

PharmacyPOS is a full-stack pharmacy point-of-sale and management system made of two independent
npm projects in one repository:

- **Mobile app** — repo root (`App.tsx`, `src/`): React Native 0.87 + React 19 + TypeScript, New
  Architecture enabled by default, React Navigation, a hand-built Material-style component library.
- **Backend** — `backend/`: Node.js + Express + TypeScript + MongoDB/Mongoose REST API, its own
  `package.json`/`tsconfig.json`/ESLint flat config.
- **Database** — MongoDB (local `mongod` or Docker Compose in dev, MongoDB Atlas in production;
  Render has no managed Mongo of its own).

The two projects only communicate over HTTP: the mobile app's `src/api/client.ts` calls the
backend's `/api/v1/*` REST routes and never touches MongoDB directly. There is no shared code
between them and no monorepo tooling (no Turborepo/Nx/workspaces) — they are simply two projects
that live in the same Git repository.

**Request flow**: mobile screen → `src/api/<module>.api.ts` function → `apiRequest()`
(`src/api/client.ts`, attaches the Bearer access token, retries once after a silent refresh on a
401) → Express router (`backend/src/routes/index.ts` mounted at `/api/v1`) → `requireAuth()` →
`requirePermission(...)` → `validateBody(zodSchema)` → controller (thin — the heavy lifting for
inventory lives in `services/inventory.service.ts`) → Mongoose model → MongoDB. The response is
always the `{ success, data, message, meta }` envelope (see [§3](#3-backend-architecture)), which
`apiRequest` unwraps before handing `data` back to the calling screen; `src/api/adapters.ts` then
reshapes that JSON onto the mobile app's pre-existing `src/types.ts` interfaces.

**History** (full blow-by-blow in `MEMORY.md`): the project was built on a documented 3-week plan,
then went through four further hardening/verification passes. Understanding this history matters
because several "why is it built this way" answers only make sense in that order:

1. **Week 1 — UI only.** All 24 planned modules' screens built against in-memory dummy arrays
   (`src/data/*.ts`) with no backend at all.
2. **Week 2 — Backend.** The real Express/Mongoose API built day-by-day for every module except
   Barcode and AI Prescription (explicitly out of scope for the 3-week plan).
3. **Week 3 — Integration.** The mobile app rewired from the Week-1 dummy store onto the real
   Week-2 API (`src/api/` built from scratch). Barcode Scanner and AI Analysis Review stayed
   UI-only, matching the plan.
4. **Hardening & Completion Pass** (2026-08-31, same day as several audit passes below) — the pass
   that added real security: refresh-token rotation, TOTP 2FA, OS Keychain storage, biometric
   app-lock, `FLAG_SECURE`, real Cloudinary uploads, real FCM push, idempotency keys, and all of
   CI/CD (GitHub Actions, Docker, Render, Dependabot, CodeQL). It also replaced the Week-1 UI-only
   Barcode Scanner with a real `react-native-vision-camera` implementation.
5. **Production Hardening & Final Audit Pass** — fixed several genuine money/stock-affecting bugs
   discovered by direct code review: a lost-update race in stock deduction, missing cumulative
   sale/purchase-return tracking (double-refund/double-restock risk), unbounded discounts, a
   prescription gate that checked "attached" instead of "verified", and a dead `tokenVersion` field.
6. **Final Verification Pass** — ran the backend smoke test against a *real* (auto-downloaded,
   ephemeral) MongoDB for the first time rather than skipping it, extended it from 38 to 57 checks,
   and fixed WCAG-AA color-contrast failures on the mobile side.
7. **Mobile Dependency Security Audit** — a focused investigation of all 9 `npm audit` high findings
   on the mobile app, concluding they collapse to one unpatched, dev-tooling-only, production-safe
   package (see [§28](#28-known-limitations-and-dependency-security-notes)).
8. **Documentation audit cleanup** — this User Manual's own research (writing it required reading
   every screen directly) surfaced three real gaps, since fixed: the Categories/Brands/Manufacturers
   screen had no drawer menu entry (added, Admin-only, under *Catalog*), the currency picker in
   Settings never actually changed the hardcoded "Rs" symbol shown everywhere (`src/utils/format.ts`'s
   `formatMoney` now reads a session-loaded, live-updatable symbol instead of a constant — loaded once
   per session in `AuthContext` and refreshed immediately on save), and customer loyalty points were
   tracked but never incremented by a sale (the original Week-1 mock rule was moved server-side, not
   replaced — see [§10](#10-sales-purchases-and-returns)). Also relaxed `GET /settings/pharmacy` from
   Admin-only to any-authenticated-user (see [§4](#4-api-structure-and-endpoints)), since the currency
   fix requires Cashier accounts to be able to read it too.

## 2. SaaS Multi-Tenant Architecture & Billing

PharmacyPOS operates as a commercial, production-grade **Multi-Tenant SaaS Platform**:

- **Multi-Tenancy & Workspace Isolation**: Every business entity (Medicine, Batch, Sale, Purchase, Supplier, Customer, Prescription, Settings, Audit Log) is scoped to an `organizationId`.
- **API Security & Tenant Identification**: Requests carry active tenant context via `X-Organization-Id` request header or JWT `orgId` claim. `requireAuth({ requireTenant: true })` middleware validates tenant membership and verifies organization active/suspension status on every call. Cross-tenant IDOR/BOLA attacks are mathematically impossible because every query enforces `{ _id, organizationId }`.
- **Role-Based Access Control (RBAC)**: Supports 5 distinct roles per organization: `owner`, `admin`, `manager`, `pharmacist`, and `cashier`. Super Admins (`isSuperAdmin: true`) possess cross-tenant platform administration rights.
- **Subscription Plans & Entitlement System**:
  - **Free Plan**: 2 users, 100 medicines, 150 monthly sales.
  - **Starter Plan**: 5 users, 1,500 medicines, 2,500 monthly sales.
  - **Professional Plan**: 15 users, 10,000 medicines, 15,000 monthly sales, Audit logs & Advanced reports.
  - **Business & Enterprise Plans**: Unlimited limits, multi-branch, dedicated SLA.
  - **Backend Source of Truth**: `entitlement.service.ts` enforces feature flags (`requireFeature`) and resource quotas (`requireQuota`) server-side with 402 Payment Required responses on limit breach.
- **SaaS Platform Operations (Super Admin)**:
  - Global MRR analytics, total tenant breakdown, account suspension/unsuspension (`/api/v1/admin/organizations/:id/suspend`), and global audit trail monitoring.
- **Automated Verification Coverage**: `backend/src/__smoke__/smoke.ts` contains 60+ integration/smoke checks covering multi-tenant isolation, subscription limits, TOTP 2FA, idempotency, cumulative refunds and other critical flows. Execution results for the latest agent pass are recorded separately in root `TEST_RESULTS.md`.

## 3. Mobile application structure

```
src/
  api/          fetch client, per-module *.api.ts files, adapters, token storage, hooks
  auth/         AuthContext, biometric app-lock (appLock.ts, AppLockGate.tsx)
  components/   shared UI library (Button, Input, Card, AppModal, charts/, Icon, ...)
  data/         Week-1 dummy arrays — now dead code except for 3 "Coming Soon" barcode screens
  hooks/        small shared hooks (useCooldown, etc.)
  navigation/   AuthNavigator, MainNavigator, RootNavigator, AppDrawer, DrawerContext, types.ts
  screens/      one folder per module (auth, dashboard, pos, medicines, inventory, barcode,
                purchases, suppliers, customers, prescriptions, sales, returns, users, settings,
                reports, notifications, misc)
  theme/        colors, ThemeContext (light mode only — dark mode code exists but is disabled)
  types.ts      domain types (Medicine, Batch, Sale, Purchase, ... — the Week-1 integration surface)
  utils/        format.ts, validators.ts
```

**Custom component library — why not react-native-paper**: the project runs RN 0.87 + React 19
with the **New Architecture enabled by default** (this is no longer optional as of RN 0.82+).
`react-native-vector-icons` is deprecated and does not support the New Architecture, and
`react-native-paper` depends on it — both would risk breaking the build. The team's decision
(`MEMORY.md` "Stack decision") was to build a custom Material-style component library on core RN +
`react-native-svg` (a New-Arch-safe library) instead: `Button`, `Input`, `Card`, `Checkbox`,
`AppModal`, `AppHeader`, `Toast`, `SearchInput`, `Chip`/`ChipRow`, `StatusPill`, `EmptyState`,
`FAB`, `SegmentedTabs`, `DataRow`, `Avatar`, `ProgressBar`, `ToggleRow`, `MenuItem`,
`SelectField`/`SelectModal`, `KeyboardAwareScreen`, `OtpInput`, `OtpVerifyModal`,
`ResetPasswordModal`, and SVG `charts/LineChart|BarChart|DonutChart`. The same reasoning excludes
`@react-navigation/drawer` (needs `react-native-reanimated`) — the drawer is hand-built with core
`Animated` (`src/navigation/AppDrawer.tsx`).

**Navigation structure**:

- `RootNavigator` (`src/navigation/RootNavigator.tsx`) wraps a `NavigationContainer` and switches
  between `AuthNavigator` and `MainNavigator` based on `useAuth().user`. The authenticated branch is
  additionally wrapped in `AppLockGate` (biometric/passcode re-lock — see [§17](#17-security-architecture));
  the Auth stack itself is not gated (nothing sensitive exists before login).
- `AuthNavigator` (`src/navigation/AuthNavigator.tsx`) — a plain native stack: `Splash → SignIn →
  SignUp → ForgotPassword`. OTP verification and password reset are **not** separate stack screens —
  they are in-place modals/step-swaps on `SignUpScreen`/`ForgotPasswordScreen` (see `MEMORY.md`'s
  "AUTH FLOW" notes); the old `OtpVerificationScreen`/`ResetPasswordScreen` routes were deleted.
- `MainNavigator` (`src/navigation/MainNavigator.tsx`) — **one flat native stack** registering all
  46 routes from `MainStackParamList` (`src/navigation/types.ts`) — drawer-root screens and
  pushed detail/form screens live in the same stack, not nested per-section stacks.
  `AppDrawer` (`src/navigation/AppDrawer.tsx`) is rendered as a sibling overlay `View` on top of
  the stack, not inside it, using `Animated.timing` for the slide (240ms `Easing.out(Easing.quad)`)
  — this works over `react-native-screens` without needing `@react-navigation/drawer`.
  `DrawerContext`/`useDrawer` track which route is highlighted (kept in sync via
  `NavigationContainer`'s `onStateChange`); drawer items are role-filtered (`roles: UserRole[]`) so
  a Cashier sees a subset (Dashboard, POS, Medicines, Customers, Prescriptions, Sales, Returns,
  Notifications, Settings) and an Admin sees everything (adds Purchases, Suppliers, Inventory
  tools, Barcode, Reports, Users, Audit Log).

## 3. Backend architecture

`backend/src/app.ts` builds the Express app (`createApp()`), `backend/src/server.ts` is the actual
entrypoint: it calls `connectDb()`, then `seedRbacAndBootstrapAdmin()` (creates the default
role→permission rows and a bootstrap Admin if none exists), then `app.listen(env.port)`.

Folder split, enforced consistently across every module:

```
backend/src/
  config/       env.ts (zod-validated env), db.ts, logger.ts (pino)
  models/       Mongoose schemas — one file per aggregate (see §15)
  controllers/  thin HTTP handlers — validation already done by validateBody() middleware
  routes/       one file per resource, mounted in routes/index.ts under /api/v1
  middleware/   auth, rbac, idempotency, upload, csvExport, errorHandler
  services/     reusable business logic (inventory.service.ts, jwt.service.ts, otp.service.ts,
                twoFactor.service.ts, notification.service.ts, firebase.service.ts,
                cloudinary.service.ts, email.service.ts)
  utils/        AppError, asyncHandler, validate.ts (validateBody), passwordPolicy.ts
  seed/         seedRbac.ts — runs on every boot
  __smoke__/    smoke.ts — the project's actual test suite (see §23)
```

**Response envelope** — every route responds `{ success: boolean, data?, message?, meta? }`.
`meta` carries pagination (`{ page, limit, total }`) or aggregate summaries (e.g. inventory
overview's `{ totalStockValue, totalSkus }`). The mobile `apiRequest()` unwraps `data` directly and
throws an `ApiError` carrying the server's own `message` on any non-2xx or `success:false` body.

**Error handling pattern**: every controller function is wrapped in `asyncHandler()`
(`backend/src/utils/asyncHandler.ts` — forwards a rejected promise to `next()`), so no controller
has a manual `try/catch`. Business errors are thrown as `AppError(message, statusCode)`
(`backend/src/utils/AppError.ts`), caught by the single `errorHandler` middleware
(`backend/src/middleware/errorHandler.ts`) mounted last in `app.ts`, which maps:

| Thrown error | Response |
|---|---|
| `AppError` | `err.statusCode` + `{ success:false, message: err.message }` |
| Mongoose `ValidationError` | `422` |
| Mongoose `CastError` (for example malformed ObjectId) | `400` with a controlled invalid-identifier message |
| Malformed JSON body (`SyntaxError` from the body parser) | `400` with a controlled malformed-JSON message |
| MongoDB duplicate key (`code === 11000`) | `409` with the offending field name |
| anything else | `500` + generic `"Internal server error"` (the real error is `console.error`'d server-side, never leaked to the client) |

`notFoundHandler` returns a `404` with `Route not found: <METHOD> <originalUrl>` for anything that
falls through every router.

## 4. API structure and endpoints

All routes are mounted under `/api/v1` (`backend/src/routes/index.ts`). `GET /api/v1/health` is
the only unauthenticated route (used by the Docker `HEALTHCHECK` and Render's `healthCheckPath`).
Every other route passes through `requireAuth()` first; most also require a specific permission via
`requirePermission(...)` (see [§5](#5-authenticationrbac) for the permission model). "Rate limiter"
below names the `express-rate-limit` instance from `auth.routes.ts`/`upload.routes.ts`/
`report.routes.ts`; routes with no limiter listed rely only on the global backstop in `app.ts`.

### Auth (`/auth`, `backend/src/routes/auth.routes.ts`)

| Method & path | Auth | Limiter |
|---|---|---|
| `POST /auth/register` | — (self-registration, always creates a `cashier`) | `registerLimiter` |
| `POST /auth/login` | — | `loginLimiter` (+ per-account lockout) |
| `POST /auth/refresh` | — (authenticates via the refresh token itself) | `refreshLimiter` |
| `POST /auth/logout` | `requireAuth()` | — |
| `GET /auth/me` | `requireAuth()` | — |
| `POST /auth/forgot-password` | — | `forgotPasswordLimiter` |
| `POST /auth/verify-otp` | — | `otpVerifyLimiter` |
| `POST /auth/reset-password` | — | `otpVerifyLimiter` |
| `POST /auth/change-password` | `requireAuth()` | — |
| `POST /auth/2fa/setup` | `requireAuth()` | `twoFactorLimiter` |
| `POST /auth/2fa/confirm` | `requireAuth()` | `twoFactorLimiter` |
| `POST /auth/2fa/disable` | `requireAuth()` | `twoFactorLimiter` |
| `GET /auth/sessions` | `requireAuth()` | — |
| `POST /auth/sessions/revoke-all` | `requireAuth()` | — |

### Users (`/users`, `backend/src/routes/user.routes.ts`)

`PATCH /users/me` is mounted on a separate `meRouter` **before** the permission-gated router at the
same `/users` prefix — Express matches in registration order, so the self-service route intercepts
before the `users.manage` gate below would reject it.

| Method & path | Permission |
|---|---|
| `PATCH /users/me` | `requireAuth()` only |
| `GET /users` | `users.manage` |
| `GET /users/:id` | `users.manage` |
| `POST /users` | `users.manage` |
| `PATCH /users/:id` | `users.manage` |
| `PATCH /users/:id/active` | `users.manage` |
| `POST /users/:id/reset-password` | `users.manage` |

### Settings (`/settings`, `backend/src/routes/settings.routes.ts`)

| Method & path | Permission |
|---|---|
| `GET /settings/pharmacy` | any authenticated user (read-open/write-gated, matching `medicine.routes.ts`'s pattern — POS/receipts/reports need the real currency/tax/receipt settings for every role, not just Admin) |
| `PATCH /settings/pharmacy` | `settings.manage` |
| `GET /settings/me/preferences` | any authenticated user |
| `PATCH /settings/me/preferences` | any authenticated user |
| `POST /settings/me/fcm-token` | any authenticated user |

### Medicines (`/medicines`, `backend/src/routes/medicine.routes.ts`)

| Method & path | Permission |
|---|---|
| `GET /medicines` | any authenticated user |
| `GET /medicines/barcode/:code` | any authenticated user — exact-match lookup for the scanner |
| `GET /medicines/:id` | any authenticated user |
| `POST /medicines` | `medicines.manage` |
| `PATCH /medicines/:id` | `medicines.manage` |
| `PATCH /medicines/:id/active` | `medicines.manage` |

### Catalog — Categories / Brands / Manufacturers (`/categories`, `/brands`, `/manufacturers`)

All three share one generic controller factory, `buildNamedEntityController()`
(`backend/src/controllers/namedEntity.controller.ts`), mounted three times in
`backend/src/routes/catalog.routes.ts`. Each exposes the identical shape:
`GET /`, `GET /:id` (any authenticated user), `POST /`, `PATCH /:id`, `PATCH /:id/active`
(`catalog.manage`).

### Batches (`/batches`, `backend/src/routes/batch.routes.ts`)

| Method & path | Permission |
|---|---|
| `GET /batches` | `inventory.view` |
| `GET /batches/:id` | `inventory.view` |
| `GET /batches/:id/transactions` | `inventory.view` |
| `POST /batches` (manual stock receipt) | `inventory.manage` |
| `POST /batches/:id/adjust` | `inventory.manage` |
| `POST /batches/:id/dispose` | `inventory.manage` |

### Inventory (`/inventory`, `backend/src/routes/inventory.routes.ts` — all require `inventory.view`)

`GET /inventory/overview`, `GET /inventory/transactions`, `GET /inventory/expiry/expired`,
`GET /inventory/expiry/expiring-soon`, `GET /inventory/low-stock`.

### Sales (`/sales`, `backend/src/routes/sale.routes.ts`)

| Method & path | Permission | Idempotency |
|---|---|---|
| `GET /sales` | `sales.view` | — |
| `GET /sales/:id` | `sales.view` | — |
| `GET /sales/:id/receipt` | `sales.view` | — |
| `POST /sales` | `pos.sell` | `idempotent('sales.create')` |
| `GET /sales/returns/list` | `sales.view` | — |
| `POST /sales/returns` | `sales.return` | `idempotent('sales.return')` |

### Purchases (`/purchases`, `backend/src/routes/purchase.routes.ts` — all require `purchases.manage`)

`GET /purchases`, `GET /purchases/:id`, `POST /purchases` (idempotent `purchases.create`),
`POST /purchases/:id/receive`, `POST /purchases/:id/cancel`, `GET /purchases/returns/list`,
`POST /purchases/returns` (idempotent `purchases.return`).

### Suppliers (`/suppliers`, `backend/src/routes/supplier.routes.ts` — all require `suppliers.manage`)

`GET /suppliers`, `GET /suppliers/:id`, `POST /suppliers`, `PATCH /suppliers/:id`,
`PATCH /suppliers/:id/active`, `GET /suppliers/:id/payments`,
`POST /suppliers/:id/payments` (idempotent `suppliers.payment`).

### Customers (`/customers`, `backend/src/routes/customer.routes.ts` — all require `customers.manage`)

`GET /customers`, `GET /customers/:id`, `GET /customers/:id/history`, `POST /customers`,
`PATCH /customers/:id`.

### Prescriptions (`/prescriptions`, `backend/src/routes/prescription.routes.ts`)

Create/list/view require `prescriptions.manage`; verify/reject require the separate
`prescriptions.verify` permission (so a Cashier who can attach a prescription at POS cannot
self-verify one — see [§5](#5-authenticationrbac)): `GET /prescriptions`, `GET /prescriptions/:id`,
`POST /prescriptions`, `POST /prescriptions/:id/verify`, `POST /prescriptions/:id/reject`.

### Notifications (`/notifications`, `backend/src/routes/notification.routes.ts` — any authenticated user)

`GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.

### Audit logs (`/audit-logs`, `backend/src/routes/audit.routes.ts` — requires `audit.view`)

`GET /audit-logs`.

### Reports (`/reports`, `backend/src/routes/report.routes.ts` — all require `reports.view` + `reportLimiter`)

`GET /reports/sales`, `/purchases`, `/profit`, `/inventory-valuation`, `/expiry`, `/low-stock`,
`/suppliers`, `/customers`, `/payments`, `/returns`, `/tax`, `/cashier-performance`,
`/top-selling`. Every route except `/profit`, `/inventory-valuation` and `/returns` also accepts
`?format=csv` (via `csvExportable()` middleware, see [§16](#16-validation-and-error-handling)) to
download the same data as a CSV attachment instead of JSON.

### Uploads (`/uploads`, `backend/src/routes/upload.routes.ts`)

`POST /uploads/images` — `requireAuth()` + `uploadLimiter` + `imageUpload.array('files', 5)`
(multer). Accepts up to 5 images in the `files` multipart field plus an optional `folder` field
(`medicines`/`prescriptions`/`avatars`), returns an array of hosted URLs.

## 5. Authentication/RBAC

**JWT design**: two token types, both HS256-signed with `jsonwebtoken`, both carrying `issuer`
(`JWT_ISSUER`) and `audience` (`JWT_AUDIENCE`) claims that are verified on every check:

- **Access token** (`signAccessToken`/`verifyAccessToken`, `backend/src/services/jwt.service.ts`) —
  payload `{ sub, role, tv }` (`tv` = the user's `tokenVersion` at issuance), default lifetime
  `JWT_ACCESS_EXPIRES_IN=15m`. Verified on every request by `requireAuth()`.
- **Refresh token** — payload `{ sub, jti, family }`, default lifetime
  `JWT_REFRESH_EXPIRES_IN=30d`. Only ever sent to `POST /auth/refresh`/`POST /auth/logout`. See
  [§7](#7-token-and-session-security) for rotation/reuse-detection.

**`requireAuth()`** (`backend/src/middleware/auth.middleware.ts`): reads the `Bearer` header,
verifies the access token, loads the `User` document, rejects if the account is deactivated, and
rejects if the token's `tv` claim no longer matches `user.tokenVersion` (see §7). On success it sets
`req.user = { id, role }`.

**Permission-based RBAC, not just role-based**: `requirePermission(...keys)`
(`backend/src/middleware/rbac.middleware.ts`) checks the caller's role against a `RolePermission`
collection (`role → PermissionKey[]`), cached in-process for 60 seconds, falling back to
`DEFAULT_ROLE_PERMISSIONS` if no row exists yet. The full permission key catalog
(`backend/src/models/Permission.ts`):

```
users.manage, settings.manage, medicines.manage, catalog.manage, inventory.manage,
inventory.view, pos.sell, sales.view, sales.return, purchases.manage, suppliers.manage,
customers.manage, prescriptions.manage, prescriptions.verify, reports.view,
notifications.manage, audit.view
```

Only two roles exist — `admin` (every permission) and `cashier` (`pos.sell`, `sales.view`,
`sales.return`, `inventory.view`, `customers.manage`, `prescriptions.manage`). The rationale
(from the code's own comment): an Admin should eventually be able to fine-tune a Cashier's
permissions from a future "Roles & Permissions" settings screen without a backend code change —
the data model supports it today even though no CRUD endpoint edits `RolePermission` yet
(`invalidatePermissionCache()` exists for that future use).

**Self-registration always creates a Cashier** — `POST /auth/register` hardcodes
`role: 'cashier'` in `auth.controller.ts`. An Admin account only comes from the bootstrap seed
(`seedRbacAndBootstrapAdmin()`, first boot, from `BOOTSTRAP_ADMIN_*` env vars) or by an existing
Admin promoting a user via `PATCH /users/:id`.

## 6. OTP/2FA

**Email OTP (password reset)** — `backend/src/services/otp.service.ts` + `OtpToken` model:

- `createOtp(userId, purpose)` generates a code via `crypto.randomInt` (length from `OTP_LENGTH`,
  default 6), bcrypt-hashes it (`codeHash`, never stored plaintext), invalidates any prior
  unconsumed OTP of the same purpose, and sets `expiresAt` from `OTP_EXPIRES_MIN` (default 10 min).
- `verifyOtp(userId, purpose, code)` rejects if no active token, if expired, or if
  `attempts >= OTP_MAX_ATTEMPTS` (default 5) — a wrong code increments `attempts` and throws before
  ever comparing again.
- Flow: `POST /auth/forgot-password` (always returns 200 regardless of whether the email exists, to
  avoid user enumeration) → `sendOtpEmail()` (Brevo, or a console-log dev fallback — see below) →
  `POST /auth/verify-otp` calls `verifyOtp`, then **re-issues a fresh OTP as a one-time "reset
  ticket"** (`resetTicket` in the response) so the original code can't be replayed → the client
  resubmits that ticket code to `POST /auth/reset-password`, which calls `verifyOtp` again and, on
  success, hashes the new password and calls `revokeAllUserTokens(user._id, 'password_changed')`.
- `OtpToken` has a Mongo TTL index (`expireAfterSeconds: 3600`) that garbage-collects rows an hour
  past their own `expiresAt`.
- `email.service.ts`'s `sendOtpEmail` uses `@getbrevo/brevo` v6's `BrevoClient` +
  `transactionalEmails.sendTransacEmail()` when `BREVO_API_KEY` is set; otherwise it
  `console.log`s `[email:dev] OTP for <email> (<purpose>) = <code>` so the whole flow is testable
  end-to-end without a live Brevo account.

**TOTP 2FA** — `backend/src/services/twoFactor.service.ts` (using `otplib` v13's **functional**
API — `generateSecret`/`generate`/`verify`/`generateURI` — the codebase notes the older
`authenticator` namespace export was removed in v13) + `security.controller.ts`:

1. `POST /auth/2fa/setup` (`beginTwoFactorSetup`) generates a secret, saves it on the user
   (`twoFactorSecret`, not yet "enabled"), and returns `{ secret, qrCodeDataUrl }` — a `data:` PNG
   built by `qrcode`'s `QRCode.toDataURL()` from an `otpauth://` URI, scannable by
   Google/Microsoft Authenticator.
2. `POST /auth/2fa/confirm` (`confirmTwoFactorSetup`) requires a valid live code before actually
   setting `twoFactorEnabled = true` — proves the user really scanned the code.
3. `POST /auth/2fa/disable` requires a valid code too.
4. **Login with 2FA**: `POST /auth/login` checks `user.twoFactorEnabled` *after* the password
   check; if enabled and no `twoFactorCode` was submitted, it responds
   `{ success: true, data: { requiresTwoFactor: true } }` **without issuing tokens**. The mobile
   `SignInScreen` swaps in place to a 6-digit `OtpInput` and re-submits `signIn(email, password,
   twoFactorCode)`.

Every OTP/2FA failure and lifecycle event is written to the `SecurityEvent` audit trail (see
[§17](#17-security-architecture)).

## 7. Token and session security

**Refresh-token rotation with reuse detection** — `backend/src/services/jwt.service.ts` +
`RefreshToken` model. Every refresh token is single-use: `rotateRefreshToken()` verifies the
presented JWT, looks up its `jti` in the `RefreshToken` collection, and:

- if the stored row is **already revoked** → this is a replay of an old (already-rotated) token,
  meaning either an attacker stole it or the legitimate client is presenting a stale copy after an
  attacker already rotated it — either way, **the entire `family`** is revoked
  (`revokedReason: 'reuse_detected'`) and both parties must log in again. This is the standard
  OAuth 2.0 BCP recommendation for public clients (a mobile app) that can't hold a secret.
- otherwise it issues a new refresh token sharing the same `family`, marks the old row
  `revokedReason: 'rotated'` with `replacedByJti` pointing at the new one, and returns the new pair.

Raw refresh tokens are never persisted — only `sha256(token)` (`tokenHash`), matching the same
principle as password hashing. `RefreshToken` documents auto-expire 7 days past their own
`expiresAt` via a TTL index (a short forensic window for reuse investigation, not indefinite
storage).

**`tokenVersion` — immediate access-token revocation**: refresh-token revocation alone only blocks
*future* `/auth/refresh` calls; an already-issued *access* token would otherwise stay valid for its
full ~15-minute natural lifetime even after a password change or admin deactivation. `User.tokenVersion`
closes that gap: every access token embeds the `tv` it was signed with (`issueTokenPair`/`/auth/refresh`
both pass `user.tokenVersion`), `revokeAllUserTokens()` does `$inc: { tokenVersion: 1 }` alongside
revoking every refresh token, and `requireAuth()` rejects any token whose `tv` no longer matches the
user's current value. `revokeAllUserTokens` is called from: password change, self/admin password
reset, and admin deactivation (`setUserActive`). One documented side effect: `POST
/auth/sessions/revoke-all` ("sign out other devices") has always revoked *every* session including
the caller's own current one (the endpoint has no way to know which refresh token is "current"),
and with the `tokenVersion` fix this is now immediately noticeable rather than a slow 15-minute drift.

**Session listing/revoke** (`security.controller.ts`): `GET /auth/sessions` lists the caller's
non-revoked, non-expired `RefreshToken` rows (`userAgent`, `ip`, `createdAt`, `expiresAt`) for a
"log out other devices" UI; `POST /auth/sessions/revoke-all` calls `revokeAllUserTokens(userId,
'admin_revoked')`.

## 8. Rate limiting

Every limiter below is a distinct `express-rate-limit` instance — a deliberate fix for a bug found
during the Production Hardening pass, where `auth.routes.ts` originally reused **one shared limiter
instance** across `/register`, `/forgot-password`, `/verify-otp`, and `/reset-password`; since
`express-rate-limit` keys its counter by IP regardless of route, hammering any one of those four
silently drained the shared budget for the other three.

| Limiter | Window | Max (env var, default) | Applied to |
|---|---|---|---|
| `registerLimiter` | 15 min | `AUTH_RATE_LIMIT_MAX` (20) | `POST /auth/register` |
| `loginLimiter` | 15 min | `min(AUTH_RATE_LIMIT_MAX, 10)` (10) | `POST /auth/login` |
| `forgotPasswordLimiter` | 15 min | `AUTH_RATE_LIMIT_MAX` (20) | `POST /auth/forgot-password` |
| `otpVerifyLimiter` | 15 min | `OTP_VERIFY_RATE_LIMIT_MAX` (10) | `POST /auth/verify-otp`, `POST /auth/reset-password` |
| `refreshLimiter` | 15 min | `REFRESH_RATE_LIMIT_MAX` (60) | `POST /auth/refresh` |
| `twoFactorLimiter` | 15 min | `TWO_FA_RATE_LIMIT_MAX` (15) | `POST /auth/2fa/setup\|confirm\|disable` |
| `uploadLimiter` | 15 min | `UPLOAD_RATE_LIMIT_MAX` (30) | `POST /uploads/images` |
| `reportLimiter` | 15 min | `REPORT_RATE_LIMIT_MAX` (120) | every `/reports/*` route |
| global backstop (`app.ts`) | 60 sec | `GLOBAL_RATE_LIMIT_MAX` (600) | every route, as a coarse ceiling above the per-route limiters |

**Login also has independent per-account lockout**, on top of `loginLimiter`'s IP-based defense:
`User.failedLoginAttempts`/`lockedUntil` — `LOGIN_MAX_ATTEMPTS` (default 5) consecutive failures
locks the account for `LOGIN_LOCK_MINUTES` (default 15), tracked on the user document itself (not
Redis — acceptable at this scale, and it survives a server restart). A successful login resets the
counter. This stops a distributed attack spread across many IPs against one account, which an
IP-keyed limiter alone cannot. `otp.service.ts` additionally enforces `OTP_MAX_ATTEMPTS`
per-token server-side, independent of any rate-limit window reset.

## 9. Inventory/stock/FEFO business logic

**`Batch`** (`backend/src/models/Batch.ts`) is one received lot of one medicine:
`medicineId`, `batchNumber`, `purchaseId`/`supplierId` (optional — manual receipts have neither),
`quantityReceived`, `quantityAvailable`, `purchasePrice`, `salePrice`, `manufactureDate`,
`expiryDate`, `status` (`active | expired | disposed | depleted`). Indexed on
`{ medicineId, expiryDate }` to power FEFO lookups.

**`InventoryTransaction`** is the append-only ledger: `medicineId`, `batchId`, `type`
(`purchase_in | sale_out | sale_return_in | purchase_return_out | adjustment_in | adjustment_out |
disposal_out`), a always-positive `quantity`, `balanceAfter` (the batch's `quantityAvailable`
*after* this row), optional `reference`/`reason`, `userId`.

**`moveStock()`** (`backend/src/services/inventory.service.ts`) is the single chokepoint every
stock-quantity change in the entire app must go through — sale, sale return, purchase receipt,
purchase return, manual adjustment, disposal. It is the only service path that writes
`batch.quantityAvailable`, and it immediately records the matching `InventoryTransaction` row. On a
standalone MongoDB deployment those are still two document writes, so the service now performs a
best-effort reverse batch mutation if ledger persistence fails instead of silently leaving an
unledgered stock change.

It is implemented as a **single atomic `Batch.findOneAndUpdate()` using an aggregation-pipeline
update**, not the more obvious "read the batch, compute the new quantity in JS, then save" pattern:

```ts
const filter = isOutbound ? { _id: batchId, quantityAvailable: { $gte: quantity } } : { _id: batchId };
const batch = await Batch.findOneAndUpdate(filter, pipeline, { new: true });
```

**Why atomic, not read-then-write**: the read-then-write version has a classic lost-update race —
two concurrent sales against the same batch can both read the same `quantityAvailable`, both pass
the in-JS stock check, and both write, oversubscribing the batch below zero. Folding the stock
guard (`quantityAvailable: { $gte: quantity }` for outbound moves) directly into the same atomic
`findOneAndUpdate` filter closes that race with zero risk window, and — because it only ever
touches **one** document — it works against a bare standalone `mongod`, with no need for a
multi-document session transaction (see [§11](#11-idempotencyconcurrency-protection) for the
broader no-transactions tradeoff this project accepts). If the update returns `null`, a cheap
follow-up `findById` distinguishes "no such batch" (404) from "insufficient stock" (400 naming the
batch and its actual `quantityAvailable`).

**FEFO** — `getSellableBatches(medicineId)` returns active, unexpired, in-stock batches sorted
`{ expiryDate: 1 }` (soonest-expiry-first). `allocateFefo(medicineId, qtyNeeded)` greedily consumes
those batches in order and throws if total stock is insufficient. In practice the POS `POST /sales`
API takes an **explicit `batchId` per cart line** (matching the mobile `BatchSelectModal` UX where
the cashier picks the batch by hand) rather than calling `allocateFefo` automatically — that helper
exists ready-made for a future one-tap "auto-pick FEFO batch" button.

**`createBatch()`** (same file) creates a new batch and its opening `purchase_in` ledger row and is shared between the direct "receive stock" endpoint (`POST /batches`) and Purchase receiving (`receivePurchaseInternal`, [§10](#10-sales-purchases-and-returns)). If the opening ledger row cannot be persisted, the newly-created batch is removed before the error is returned.

**Low-stock / expiry**: `inventory.controller.ts`'s `lowStockMedicines` aggregates active-batch
stock per medicine and filters `currentStock <= lowStockThreshold`; `expiredBatches` /
`expiringSoonBatches` filter on `expiryDate` against `now` / `now + days` (days from
`?days=` query param or `PharmacySettings.expiryWarningDays`, default 90). A sale that drops a
medicine's total stock to or below its threshold fires a `low_stock` push notification
(post-sale, in `sale.controller.ts`, scoped only to medicines actually sold in that transaction).

## 10. Sales, purchases and returns

**`POST /sales`** (`sale.controller.ts`) — for each cart line, loads the live `Medicine` and
`Batch`, and validates: batch belongs to that medicine, batch `status === 'active'`, batch not
expired, and `batch.quantityAvailable >= line.quantity`. **Server-side price computation — client
prices are never trusted**: `unitPrice` is always `batch.salePrice`, `taxPercent` is always
`medicine.taxPercent`; the client only sends `medicineId`, `batchId`, `quantity`, and `discount`.
Discount is **bounded**: `line.discount > batch.salePrice * line.quantity` is rejected (a discount
larger than the line's own value would drive `lineTotal` — and with `grandTotal` floored at 0
elsewhere, effectively the whole sale — negative, letting stock be given away for free while still
recording a "completed" sale). **Prescription gating requires `verified`, not just attached**: if
any line's medicine `isPrescriptionRequired`, the sale must carry a `prescriptionId` whose
`Prescription.status === 'verified'` — a merely-attached pending or even rejected prescription is
rejected. Once every line validates, stock is deducted via `moveStock({ type: 'sale_out' })` per
line, the `Sale` document is created with an atomically-issued `invoiceNo`
(`nextFormattedNumber('invoice', ...)`, see `Counter` in [§15](#15-database-models-and-relationships)),
and a `sale.create` row is written to `AuditLog`.

**Loyalty points**: if `body.customerId` is set (a walk-in sale has none), the linked `Customer`
earns `Math.floor(grandTotal / 1000) * 10` points via an atomic `Customer.updateOne({...}, {$inc:
{loyaltyPoints: pointsEarned}})` — 10 points per full currency-unit 1000 of that sale's total,
floored, applied only once per sale creation. This is the original Week-1 mock rule
(`src/data/store.ts`'s `recordSale`) moved server-side, not a new scheme; it was never carried over
when the real backend was built, so `Customer.loyaltyPoints` sat permanently at 0 until this fix.
Points are not reversed on a `SaleReturn` (matching the original mock, which never did either).

**`POST /sales/returns`** — cumulative-return guard: sums quantities already returned across
**every prior `SaleReturn`** for the same sale (keyed by `medicineId:batchId`) before allowing a
new return request. The complete request is validated and priced before any stock movement occurs.
Refunds are prorated from the original amount actually charged for each line — original discount is
preserved and tax is included — with the final remaining return taking the exact unrefunded
remainder. `sale.status` becomes `refunded` only when every original sale line has been fully
returned; otherwise it is `partially_returned`. If later persistence fails, any restock already made
is best-effort compensated through the inventory chokepoint.

**`POST /purchases`** (`purchase.controller.ts`) — same per-line discount bound as sales
(`item.discount > item.purchasePrice * item.quantity` rejected — an unbounded discount here could
otherwise *decrease* a supplier's outstanding balance on receipt instead of increasing it). Can be
created as `draft` or immediately `receiveNow: true`. **Receiving a purchase**
(`receivePurchaseInternal`, guarded to only run from `status === 'draft'`) calls the same
`createBatch()` Batch/Inventory uses for manual stock-in — one code path, not a duplicate — for
every line, then increments `Supplier.outstandingBalance` by the purchase's `grandTotal`. If an immediate create+receive request fails and compensation leaves no batch behind, the newly-created draft PO is removed as well so a user retry cannot silently create duplicate drafts; if residual stock exists, the PO is preserved for investigation instead of risking an orphan. The mobile form also allows the same medicine to appear in multiple distinct batches on one PO.
`POST /purchases/:id/cancel` is blocked once a purchase is already `received`.

**`POST /purchases/returns`** — uses the same cumulative-return guard pattern as sale returns:
prior `PurchaseReturn` quantities are summed per `medicineId:batchId` and every requested line is
validated before stock moves. Supplier credit is prorated from the purchase line's original
**discounted `lineTotal`**, with the final remaining return taking the exact uncredited remainder.
On success it calls `moveStock({ type: 'purchase_return_out' })` and decrements
`Supplier.outstandingBalance`; if the supplier-balance step fails, the new return row and stock
movements are best-effort compensated.

**Supplier payments** (`POST /suppliers/:id/payments`) — the balance guard and decrement happen in a
single `Supplier.findOneAndUpdate({ outstandingBalance: { $gte: amount } }, { $inc: ... })`, so two
concurrent requests cannot both pass a stale read and drive the account below zero. If creation of
the separate `SupplierPayment` record fails, the balance decrement is best-effort restored. The
route is also idempotency-key protected (see §11).

## 11. Idempotency/concurrency protection

**`IdempotencyKey`** model + **`idempotent(routeName)`** middleware
(`backend/src/middleware/idempotency.middleware.ts`) protects money/stock-affecting `POST` routes
when an `Idempotency-Key` header is supplied. The mobile client now supplies stable screen-level
keys for sale checkout, sale returns, purchase creation/receive, purchase returns and supplier
payments so a retry or repeated tap can safely reuse the same transport identity.

Key behavior:

- accepted keys are constrained to 8–160 characters from a conservative ASCII set;
- the persisted key is prefixed with the active `organizationId`, keeping the existing
  `{ key, userId, route }` unique index safe for users who belong to multiple organizations;
- a SHA-256 hash of the parsed request body is stored as `requestHash`; reusing a completed key with
  a different payload returns `409` instead of replaying unrelated financial data;
- while the first request is still processing, a duplicate returns `409`;
- only successful 2xx responses are cached/replayed; validation/business failures remove the
  temporary processing row so a corrected request can be submitted again;
- response replay state is persisted before the successful response is sent, closing the small
  immediate-retry race where a client could otherwise still observe `processing`;
- rows expire through the existing 24-hour TTL index.

Applied to: `POST /sales`, `POST /sales/returns`, `POST /purchases`, `POST /purchases/returns`, and
`POST /suppliers/:id/payments`.

**No MongoDB multi-document session transaction is claimed.** The application still supports
standalone MongoDB deployments, where true multi-document ACID sessions are unavailable. Critical
paths therefore combine validate-before-write, single-document atomic guards (stock and supplier
balance), and explicit best-effort compensation: failed sale persistence reverses completed stock
moves; failed inventory-ledger writes reverse the batch mutation; failed purchase receipt resets the
PO and removes untouched newly-created batches; return workflows validate all lines before stock
movement and compensate later failures where practical. These mechanisms materially reduce partial
state risk but are not equivalent to a replica-set transaction. If deployment moves to a MongoDB
replica set, these multi-document workflows remain candidates for session transactions.

## 12. Barcode system

**Mobile scanning** (`src/screens/pos/BarcodeScannerScreen.tsx`) uses
`react-native-vision-camera` **v4.7.3** (deliberately not v5 — v5 is a "Nitro Modules" rewrite with
extra peer dependencies and, as of this writing, no `useCodeScanner` hook in its public API, which
is the entire reason VisionCamera was chosen). `useCodeScanner` wraps Google ML Kit on Android
natively (no separate ML Kit package needed) and decodes, in one pass:

```
ean-13, ean-8, upc-a, upc-e, code-128, code-39, qr
```

A manual barcode-entry `TextInput` is **always** rendered below the camera viewfinder — not only as
a permission-denied fallback. Camera permission is requested via `useCameraPermission` on mount; if
denied or no camera device exists, the screen degrades to manual-entry-only with an inline message
and a "Grant Camera Access" retry button. The scanned/typed code is delivered back to the caller via
`route.params.onScanned?: (code: string) => void` — a runtime callback passed through navigation
params (safe here specifically because this app configures no navigation-state persistence).

**Backend lookup**: `GET /medicines/barcode/:code` (`medicine.controller.ts`) is a dedicated
exact-match, single-result lookup (`Medicine.findOne({ barcode, isActive: true })`), separate from
the fuzzy `?q=` search on `GET /medicines` — built specifically so the camera scanner can hit it
once per successful decode without paginated-list overhead. Wired from two places on the mobile
side: **POS** (checks the already-loaded catalog first for an instant match, falls back to this
endpoint, shows a "no product found" toast on a genuine miss) and **Medicine Form** (a "Scan" button
that assigns a real scanned code to a catalog entry, alongside the existing fake-barcode
"Generate" button).

**Barcode Management / Print / History are intentional "Coming Soon" placeholders — not a missing
backend, a frontend design choice.** `src/screens/barcode/{BarcodeManageScreen,BarcodePrintScreen,
BarcodeHistoryScreen}.tsx` each render a plain "Coming Soon" state. These screens originally browsed
the Week-1 mock `medicines` array; once every other screen moved onto the live `/medicines` API,
that mock array had already gone stale (a medicine added through the real `MedicineFormScreen`
simply wouldn't appear in Barcode Manage's list) — converting them to an honest "Coming Soon" was
judged better than leaving a screen that silently disagreed with the real catalog. Building real
assignment/label-printing/scan-history UI is unstarted frontend work, not a backend gap — the
lookup and uniqueness-check endpoints these screens would need already exist
(`GET /medicines/barcode/:code`, and `createMedicine`'s duplicate-barcode 409 check).

## 13. Notifications/FCM

**`Notification`** model: `type` (`low_stock | expiry | payment_due | security | general`), `title`,
`message`, optional `relatedId`, optional `userId` (unset = broadcast — every Admin sees it), and
`readAt`. Indexed on `{ userId: 1, readAt: 1, createdAt: -1 }` to match `listMyNotifications`'s
actual query. `markNotificationRead` scopes its `findOneAndUpdate` to `{ _id, $or: [{ userId:
caller }, { userId: unset }] }` — an earlier version was an unscoped `findByIdAndUpdate`, letting
any authenticated user mark another user's personally-addressed notification as read by guessing
its id.

**`UserPreferences`**: per-user toggles `notifyLowStock`/`notifyExpiry`/`notifyPaymentDue`/
`notifySecurity`, a master `pushEnabled` switch, and `fcmTokens: string[]` (device tokens registered
via `POST /settings/me/fcm-token`).

**`notification.service.ts`'s `pushNotification()`** is the single call site every notification
producer (low-stock alerts, etc.) uses. It **always** writes the `Notification` row first (the
Notifications-center source of truth, independent of whether push succeeds or is even configured).
It then resolves target users (the one addressed `userId`, or every active Admin for a broadcast),
filters by that category's preference flag and `pushEnabled`, collects their `fcmTokens`, and — only
if any tokens exist — calls `firebase.service.ts`'s `sendPushToTokens()`.

**`firebase.service.ts`** lazily initializes the Firebase Admin SDK (`initializeApp({ credential:
cert(serviceAccount) })`) from `FIREBASE_SERVICE_ACCOUNT`, accepted as either raw one-line JSON or
base64 of it (Render-friendly). `env.fcmEnabled = Boolean(FIREBASE_SERVICE_ACCOUNT)` — **when
absent, `getApp()` returns `null` and `sendPushToTokens` short-circuits to `{ sent: 0,
invalidTokens: [] }` with no error**: notifications still save to the DB and show in-app, they
simply never reach a device. `sendEachForMulticast` sends with Android `priority: 'high'` and an
APNs default sound; any token FCM reports as `messaging/registration-token-not-registered` or
`messaging/invalid-registration-token` is pruned from `UserPreferences.fcmTokens` automatically so
dead tokens (uninstalled app, reinstalled device) don't keep failing forever.

## 14. File uploads/Cloudinary

**`upload.middleware.ts`**: `multer.memoryStorage()` — files are held in memory and streamed
straight to Cloudinary, **never written to the server's disk**. `fileFilter` rejects anything
outside `{ image/jpeg, image/png, image/webp, image/heic, image/heif }` with a `415`, and limits
are `fileSize: 8MB`, `files: 5` — both enforced by multer before the body is even fully buffered,
not left to client-declared metadata.

**`cloudinary.service.ts`**'s `uploadImageBuffer(buffer, folder)` (`folder` is `'medicines' |
'prescriptions' | 'avatars'`) uploads to `pharmatech-pos/<folder>` with
`transformation: [{ quality: 'auto', fetch_format: 'auto' }]` and returns `{ url, publicId }`.
`env.cloudinaryEnabled = Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY &&
CLOUDINARY_API_SECRET)` — **if any of the three is missing, `uploadImageBuffer` throws
`AppError('...missing Cloudinary credentials...', 503)`** before ever calling the Cloudinary SDK,
so `POST /uploads/images` returns a clear, documented 503 rather than a confusing SDK error, and
every other part of the app is unaffected.

`POST /uploads/images` (`upload.controller.ts`'s `uploadImages`) uploads all files in parallel
(`Promise.all`) and returns `{ data: string[] }` (the hosted URLs) — the caller (a future
medicine-photo or prescription-image picker UI) is responsible for then setting `Medicine.imageUrl`
or `Prescription.imageUrls` via the normal update endpoints; this route only handles the upload
itself.

## 15. Database models and relationships

All models live in `backend/src/models/`. `ObjectId` reference targets are noted; `timestamps: true`
(both `createdAt`/`updatedAt`) applies to every model below unless noted otherwise.

| Model | Key fields | References | Notable indexes |
|---|---|---|---|
| `User` | `name`, `email` (unique, lowercased), `passwordHash` (`select:false`), `role`, `isActive`, `failedLoginAttempts`, `lockedUntil`, `tokenVersion`, `twoFactorSecret` (`select:false`), `twoFactorEnabled` | — | unique `email` |
| `RolePermission` | `role`, `permissions: PermissionKey[]` | — | unique `role` |
| `RefreshToken` | `userId`, `tokenHash` (sha256), `jti` (unique), `family`, `expiresAt`, `revokedAt`/`revokedReason`, `replacedByJti` | → `User` | `userId`, `tokenHash`, `family`; TTL 7 days past `expiresAt` |
| `OtpToken` | `userId`, `codeHash`, `purpose`, `expiresAt`, `consumedAt`, `attempts` | → `User` | TTL 1h past `expiresAt` |
| `SecurityEvent` | `type` (enum of auth/session events), `userId`, `email`, `ip`, `userAgent`, `detail` | → `User` (optional) | `type`; TTL 6 months |
| `PharmacySettings` | single document: `pharmacyName`, `currency`/`currencySymbol`, `taxPercent`/`taxInclusive`, `invoicePrefix`/`poPrefix`, `lowStockDefaultThreshold`, `expiryWarningDays`, `allowNegativeStock`, `fefoEnforced`, `receiptFooterNote` | — | — |
| `UserPreferences` | `userId` (unique), `notifyLowStock`/`notifyExpiry`/`notifyPaymentDue`/`notifySecurity`, `pushEnabled`, `fcmTokens[]` | → `User` | unique `userId` |
| `Medicine` | `name`, `genericName`, `strength`, `form`, `categoryId`/`brandId`/`manufacturerId`, `barcode` (unique, sparse), `unit`, `purchasePrice`/`salePrice`, `taxPercent`, `isPrescriptionRequired`, `lowStockThreshold`, `imageUrl`, `isActive` | → `Category`, `Brand`, `Manufacturer` | text index on `name`+`genericName` |
| `Category` / `Brand` / `Manufacturer` | `name` (unique), `description`, `isActive` | — | share one schema factory (`namedEntity()`) |
| `Batch` | `medicineId`, `batchNumber`, `purchaseId`/`supplierId`, `quantityReceived`/`quantityAvailable`, `purchasePrice`/`salePrice`, `manufactureDate`/`expiryDate`, `status` | → `Medicine`, `Purchase`, `Supplier` | `{medicineId, expiryDate}` (FEFO) |
| `InventoryTransaction` | `medicineId`, `batchId`, `type`, `quantity`, `balanceAfter`, `reference`, `reason`, `userId` | → `Medicine`, `Batch`, `User` | `medicineId`, `batchId` |
| `Sale` | `invoiceNo` (unique), `cashierId`, `customerId`, `prescriptionId`, `items[]` (embedded, `_id:false`), `subtotal`/`discountTotal`/`taxTotal`/`grandTotal`, `amountPaid`/`changeDue`, `payments[]`, `status` | → `User`, `Customer`, `Prescription`; items → `Medicine`, `Batch` | `createdAt: -1` |
| `SaleReturn` | `returnNo` (unique), `saleId`, `items[]` (`restock: boolean` per line), `totalRefund`, `reason`, `processedBy` | → `Sale`, `User` | `saleId` |
| `Purchase` | `poNumber` (unique), `supplierId`, `items[]` (embedded), `subtotal`/`discountTotal`/`grandTotal`, `status`, `supplierInvoiceNo`, `createdBy` | → `Supplier`, `User`; items → `Medicine`, `Batch` (set once received) | `createdAt: -1` |
| `PurchaseReturn` | `returnNo` (unique), `purchaseId`, `supplierId`, `items[]`, `totalRefund`, `reason`, `processedBy` | → `Purchase`, `Supplier`, `User` | `purchaseId` |
| `Supplier` | `name`, `contactPerson`, `phone`, `email`, `address`, `outstandingBalance`, `isActive` | — | — |
| `SupplierPayment` | `supplierId`, `amount`, `method`, `reference`, `notes`, `recordedBy` | → `Supplier`, `User` | `supplierId` |
| `Customer` | `name`, `phone`, `email`, `address`, `isWalkIn`, `loyaltyPoints` | — | `phone` |
| `Prescription` | `customerId`, `patientName`, `doctorName`, `imageUrls[]`, `notes`, `status` (`pending\|verified\|rejected`), `verifiedBy`/`verifiedAt`, `rejectionReason`, `linkedSaleId` (declared, never set anywhere — dead field), `createdBy` | → `Customer`, `User`, `Sale` (unused) | — |
| `Notification` | `type`, `title`, `message`, `relatedId`, `userId` (optional = broadcast), `readAt` | → `User` (optional) | `{userId, readAt, createdAt}` |
| `AuditLog` | `userId`, `userName`, `action`, `entityType`/`entityId`, `details` (Mixed), `ip` | → `User` (optional) | `action`; `createdAt: -1`; `{userId, createdAt}` |
| `Counter` | `_id` (sequence name), `seq` | — | atomic `$inc` via `findByIdAndUpdate` — race-safe under concurrent POS terminals, powers `INV-`/`PO-`/`SR-`/`PR-` numbering |
| `IdempotencyKey` | tenant-prefixed `key`, `userId`, `route`, `requestHash`, `status`, `responseStatus`, `responseBody` | → `User` | unique `{key, userId, route}`; TTL 24h |

## 16. Validation and error handling

**Zod schema pattern** — `validateBody(schema)` (`backend/src/utils/validate.ts`) runs
`schema.safeParse(req.body)`; on failure it throws `AppError(<joined "path: message" issues>,
422)`; on success it **replaces `req.body` with the parsed, typed result**, so controllers never
re-validate or re-parse. Every mutating route in the app is wired through this. Schemas are defined
and exported alongside their controller (e.g. `createSaleSchema` in `sale.controller.ts`), then
imported by the matching route file.

**`AppError`** (`backend/src/utils/AppError.ts`) — a plain `Error` subclass carrying `statusCode`
(default 400) and `isOperational = true`; every intentionally-thrown business error in the codebase
is one of these.

**`errorHandler`/`notFoundHandler`** (`backend/src/middleware/errorHandler.ts`) — see the mapping
table in [§3](#3-backend-architecture). Crucially, the fallback branch for an unrecognized error
type responds only `{ success: false, message: 'Internal server error' }` — **no stack trace,
message, or internal detail is ever sent to the client**, in development or production; the real
error is only `console.error`'d server-side (into the structured pino stream once `pino-http` is
attached — see §17). Duplicate-key (`11000`), Mongoose `ValidationError`, Mongoose `CastError`, and malformed JSON body errors are mapped to controlled client responses instead of falling through to a generic 500.

## 17. Security architecture

**`app.ts` middleware stack, in order**: `trust proxy` (Render sits behind a reverse proxy — needed
so `req.ip`/`X-Forwarded-For` reflect the real client for rate limiting/audit) → `x-powered-by`
disabled → `helmet()` (in production, CSP is locked to `default-src 'none'` +
`frameAncestors 'none'` — this is a pure JSON API serving no HTML at all; in development CSP is
disabled entirely for easier local debugging; `crossOriginResourcePolicy: 'same-site'` always) →
CORS (`origin` allowlisted via `CORS_ORIGINS`; a request with **no** `Origin` header — every native
mobile request — always passes, since only browser callers send that header; `credentials: true`)
→ `compression()` → JSON/urlencoded body parsing (2MB limit) → `express-mongo-sanitize({ replaceWith:
'_' })` (strips any key starting with `$` or containing `.` from body/query/params — blocks Mongo
operator injection such as `{"email":{"$ne":null}}` as a login payload) → `hpp()` (collapses
duplicate query-string keys to their last value — blocks HTTP Parameter Pollution against handlers
that assume `req.query.x` is a single string) → request-id assignment (`req.id`, propagated from an
incoming `X-Request-Id` header or freshly generated) → `pino-http` (skipped when `NODE_ENV ===
'test'`, so the smoke test's console stays quiet) → the global rate-limit backstop → `/api/v1`
routes → `notFoundHandler` → `errorHandler`.

**Structured logging** — `backend/src/config/logger.ts` (pino). Pretty-printed with colors in
development (`pino-pretty`), raw JSON in production (what Render's log aggregation expects). A
`redact` list censors, wherever they appear in a logged object: `Authorization`/`Cookie`/`x-api-key`
headers, `req.body.password`/`newPassword`/`currentPassword`/`confirmPassword`/`code`/`otp`/
`refreshToken`/`token`, `Set-Cookie` response headers, and wildcard paths `*.password`,
`*.passwordHash`, `*.refreshToken`, `*.accessToken`, `*.codeHash`, `*.apiKey`, `*.secret` — so a
leaked log file (or anyone with Render dashboard access) can never recover a credential from it.

**`SecurityEvent` vs `AuditLog` — two separate audit trails, deliberately not merged**:
`SecurityEvent` (6-month TTL) is authentication/session-layer telemetry — login success/failure,
account lockout, logout, refresh-token-reuse-detected, password changed/reset, OTP failures, 2FA
enabled/disabled/failed — written directly by `auth.controller.ts`/`security.controller.ts`.
`AuditLog` (no TTL) is the business-action trail the app's own Audit Log screen (`GET
/audit-logs`, `audit.view` permission) reads — "who edited this medicine", `sale.create`,
`purchase.return`, `user.deactivate`, etc., written via the shared `writeAudit()` helper from
controllers across every module. `SecurityEvent` is not yet exposed through its own admin-facing
endpoint — a natural follow-up if a "Security Events" admin view is ever wanted.

**Mobile-side security**:

- **Token storage** — `src/api/tokenStorage.ts` uses `react-native-keychain` v10
  (`Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY`): encrypted at rest, readable only while
  the device is unlocked, and excluded from iCloud/Google account backups or device-to-device
  migration. Deliberately **not** gated behind biometry at the storage layer — that would force a
  fingerprint/Face ID prompt on every silent background token read (including the automatic
  401-triggered refresh in `client.ts`), breaking API calls the instant the app isn't foregrounded.
- **Biometric app-lock** (`src/auth/appLock.ts` + `AppLockGate.tsx`) — a separate, throwaway
  Keychain secret behind `ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE` (falls back to device
  PIN/pattern if no biometric is enrolled — never locks out a user who can't satisfy biometry) acts
  purely as an unlock gate. `AppLockGate` wraps the authenticated app tree and re-prompts based on
  how long the app was backgrounded: **< 1 minute** — nothing (avoids nagging on trivial app
  switches); **1–30 minutes** — re-prompt before showing anything; **> 30 minutes** — skip the
  prompt and force a real sign-out. It also gates a **cold start** with a still-valid persisted
  session (`hasGatedThisProcess` ref), not just background→foreground transitions — a killed app
  relaunched later is exactly the "stolen/borrowed unlocked phone" scenario an app-lock exists for.
- **`FLAG_SECURE`** — set app-wide in `MainActivity.kt`'s `onCreate`
  (`android/app/src/main/java/com/pharmacypos/MainActivity.kt`), a two-line native edit chosen over
  a third JS/native screenshot-block dependency. Blocks screenshots and screen recording
  system-wide and blanks the app's thumbnail in Android's recent-apps switcher — justified because
  every screen in a pharmacy POS can show patient names, prescriptions, or admin credentials at some
  point. No iOS equivalent exists for `FLAG_SECURE` (only after-the-fact detection) — not
  implemented, since the project's only test device is Android.

## 18. Environment variables/secrets

Full annotated list, from `backend/.env.example` cross-checked against `backend/src/config/env.ts`
(the zod schema that actually parses and defaults every one of these — booting fails fast with a
listed error if any required value is missing or malformed):

| Variable | Default | Effect / safe-fallback when absent |
|---|---|---|
| `NODE_ENV` | `development` | `production` enables the stricter checks below |
| `PORT` | `5000` | HTTP listen port |
| `MONGO_URI` | — (required) | No fallback — boot fails without it |
| `JWT_ACCESS_SECRET` | — (required) | Min 8 chars in dev, **min 32 chars in production**; production also rejects a known placeholder list (`change_me_access_secret`, `secret`, `changeme`, etc.) |
| `JWT_REFRESH_SECRET` | — (required) | Same rules as above |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | `30d` | Refresh token lifetime |
| `JWT_ISSUER` | `pharmatech-pos` | JWT `iss` claim, also the TOTP QR code's issuer label |
| `JWT_AUDIENCE` | `pharmatech-pos-app` | JWT `aud` claim |
| `CORS_ORIGINS` | `` (empty) | Comma-separated browser origin allowlist; empty = any origin allowed (native app requests are unaffected either way — they send no `Origin` header) |
| `BREVO_API_KEY` | `` | Absent → OTP codes print to the server console instead of emailing |
| `BREVO_SENDER_EMAIL` | `no-reply@pharmatechpos.com` | From-address for OTP emails |
| `BREVO_SENDER_NAME` | `Pharmatech POS` | From-name for OTP emails |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | `` | Absent (any one missing) → `POST /uploads/images` returns `503`, rest of the app unaffected |
| `FIREBASE_SERVICE_ACCOUNT` | `` | Absent → notifications still save to DB and show in-app, no device push |
| `OTP_EXPIRES_MIN` | `10` | OTP validity window (minutes) |
| `OTP_LENGTH` | `6` | Digits per OTP code |
| `OTP_MAX_ATTEMPTS` | `5` | Wrong-code attempts allowed per token before it's invalidated |
| `BCRYPT_ROUNDS` | `12` | Password/OTP-code hashing cost factor (10–15 allowed) |
| `LOGIN_MAX_ATTEMPTS` | `5` | Failed logins before per-account lockout |
| `LOGIN_LOCK_MINUTES` | `15` | Lockout duration |
| `BOOTSTRAP_ADMIN_EMAIL` | `admin@pharmatech.pk` | Seeded Admin account (first boot only, if no Admin exists) |
| `BOOTSTRAP_ADMIN_PASSWORD` | `Admin@12345` | **Production boot fails if this is still the documented default** |
| `BOOTSTRAP_ADMIN_NAME` | `System Admin` | Seeded Admin's display name |
| `AUTH_RATE_LIMIT_MAX` | `20` | Base window for register/forgot-password limiters; login uses `min(this, 10)` |
| `GLOBAL_RATE_LIMIT_MAX` | `600` | Global backstop limiter (per 60s) in `app.ts` |
| `OTP_VERIFY_RATE_LIMIT_MAX` | `10` | `/auth/verify-otp` and `/auth/reset-password` |
| `REFRESH_RATE_LIMIT_MAX` | `60` | `/auth/refresh` |
| `TWO_FA_RATE_LIMIT_MAX` | `15` | `/auth/2fa/*` |
| `UPLOAD_RATE_LIMIT_MAX` | `30` | `/uploads/images` |
| `REPORT_RATE_LIMIT_MAX` | `120` | every `/reports/*` route |
| `LOG_LEVEL` | `info` | pino level (`fatal|error|warn|info|debug|trace|silent`) |

## 19. Build and release process

**Mobile**: standard Metro bundler + Hermes JS engine (`hermesEnabled=true` in
`android/gradle.properties`). Android release configuration
(`android/app/build.gradle`):

- `enableProguardInReleaseBuilds = true` → `minifyEnabled` **and** `shrinkResources` are both on
  for the `release` build type (the comment in the file notes every native module in use already
  ships its own consumer ProGuard/R8 rules in its AAR, so R8 needed no hand-written keep rules).
- `resConfigs "en"` — strips bundled dependencies' translated string resources for every locale but
  English, since the app itself ships no translations (Preferences' language picker is an explicit
  "coming soon").
- `reactNativeArchitectures=arm64-v8a` (`gradle.properties`) — builds only the single ABI matching
  the project's physical test device, both to speed up builds and as part of the Windows
  260-character-path workaround below.
- `debug`/`release` both currently reference Android Gradle Plugin's standard local `signingConfigs.debug`; no private debug or production keystore is stored in the repository. See [§27](#27-android-release-signing).
- `manifestPlaceholders` differ per build type: `debug` sets `usesCleartextTraffic: "true"` so a developer can temporarily target a plain-HTTP LAN backend on a physical device; `release` sets it `"false"` because the packaged/default Render endpoint is HTTPS-only.
- `android/gradle.properties`'s `org.gradle.configuration-cache=false` — **had to be disabled**:
  `react-native-keychain`'s `android/react-native-helpers.gradle` spawns an external process
  (`node --print require.resolve(...)`) during Gradle's configuration phase, which Gradle 9's
  configuration-cache feature explicitly rejects, failing `assembleDebug`/`assembleRelease`
  entirely at the very last "storing the configuration cache" step (every actual compile/package/sign
  task had already succeeded). Configuration-cache is a **pure build-speed optimization** — disabling
  it has zero effect on the app's functionality, security, or compiled output. Re-enable once
  `react-native-keychain` ships a config-cache-compatible gradle script upstream.
- `externalNativeBuild.cmake.buildStagingDirectory file("C:/tmp/cxx")` — part of the Windows
  260-character `MAX_PATH` workaround (see [§24](#24-troubleshooting)).

**Measured impact of the release-config changes above** (`assembleRelease`, same commit, before vs.
after): **29.28 MiB → 22.51 MiB (−23.1%, −6.8 MB)**. Content-level confirmation via `unzip -l`:
`classes*.dex` collapsed from 18+ unshrunk dex files down to a single 4.8MB `classes.dex`, direct
evidence R8's dead-code elimination and dex-merging actually ran. Every native `.so` (including
`libVisionCamera.so` for barcode scanning) confirmed still present in the final APK; `KeychainModule`,
`BiometricPrompt`, `AndroidKeyStore`, `CodeScanner`, `CameraView`, and `VisionCamera` class/API name
strings confirmed present (not stripped) in the minified `classes.dex` by direct byte-level search —
verification without a physical device, per this project's standing limitation (see [§24](#24-troubleshooting)).
Debug builds (`assembleDebug`, ~75 MB) were never the optimization target — they're always unminified
and unstripped by design; the release APK is what ships.

**Backend**: `npm run build` runs `tsc -p tsconfig.json` → `dist/`; `npm start` runs `node
dist/server.js`. `backend/Dockerfile` is a three-stage build: `deps` (installs once via `npm ci`,
reused by later stages) → `build` (copies `deps`' `node_modules`, `npm run build`) → `production`
(Alpine, non-root `app` user, `npm ci --omit=dev` so dev dependencies and TypeScript source never
ship, copies only `dist/` from the `build` stage, exposes `5000`, and declares a `HEALTHCHECK`
hitting `GET /api/v1/health`).

## 20. CI/CD

Three GitHub Actions workflows (`.github/workflows/`), plus Dependabot:

**`ci.yml`** — runs on every push/PR to `main` (and manual dispatch), three jobs:
- **`backend`** (`ubuntu-latest`, working directory `backend`): `npm ci` → `npm run typecheck` →
  `npm run lint` → `npm run build` → `npm audit --audit-level=high` (`continue-on-error: true` — a
  known-high advisory shouldn't redden CI before it's triaged, but still surfaces in the job
  summary) → `npx ts-node src/__smoke__/smoke.ts` (5-minute timeout) against an in-memory MongoDB.
- **`mobile`** (Node **22**, matching root `package.json`'s `engines: {"node": ">= 22.11.0"}`):
  `npm ci` → `npx tsc --noEmit` → `npm run lint` → `npm test -- --ci --watchAll=false` → `npm audit
  --audit-level=high` (`continue-on-error: true`, with an inline comment explaining the 9
  known/unfixable findings — see [§28](#28-known-limitations-and-dependency-security-notes)).
- **`docker-build`** (needs `backend` to pass first): builds the `production` Dockerfile stage with
  `push: false` — a build-only sanity check, not a real image publish.

**`codeql.yml`** — GitHub's CodeQL semantic scanner, `security-extended` query suite, over the
whole JS/TypeScript codebase (covers both `backend/` and the mobile app in a single pass) on every
push/PR to `main` plus a weekly Monday 03:17 UTC cron (offset off the hour to avoid GitHub's traffic
spike). Findings surface in the repo's Security tab.

**`android-build.yml`** — deliberately separate from `ci.yml` (a full Android build is slow and
shouldn't gate every push). Triggers on pushing a `v*` tag (auto-attaches the built APK to a GitHub
Release) or manual `workflow_dispatch` (choice of `release`/`debug`). JDK 21 Temurin (Gradle 9.x
needs 17+), a Gradle cache keyed on `*.gradle*`/wrapper-properties hashes, `./gradlew
assemble<Type> --no-daemon`, and the APK uploaded as a build artifact (30-day retention). Its own
inline comments flag that the produced APK is debug-keystore-signed and name the CI secrets a real
signing setup would need (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) —
see [§27](#27-android-release-signing).

**`.github/dependabot.yml`** — weekly PRs across four ecosystems: root npm (grouping all
`react-native*`/`@react-native*` bumps into one PR so a New-Arch-sensitive upgrade isn't split
across unreviewable diffs), `backend/` npm, GitHub Actions versions, and the backend's Docker base
image.

## 21. Docker/Render deployment

**`docker-compose.yml`** (root) — one-command local dev stack: `mongo:7` (healthchecked via
`mongosh --eval "db.adminCommand('ping')"`) plus the backend image built from
`backend/Dockerfile`'s `production` target, with `depends_on: mongo: condition: service_healthy` so
the backend never races Mongo's startup. Secrets are read from the shell environment with clearly-named
dev-only fallback defaults (e.g. `${JWT_ACCESS_SECRET:-dev_access_secret_change_me_dev_only}`) —
this is for local development only, not what Render deploys.

**`backend/Dockerfile`** — see [§19](#19-build-and-release-process) for the three-stage layout.
`backend/.dockerignore` keeps `node_modules`, `dist`, and `.env*` (except `.env.example`) out of the
build context.

**`render.yaml`** (root, a Render Blueprint) — one `web` service, `runtime: docker` pointed at
`./backend/Dockerfile` with `dockerContext: ./backend`, `plan: starter`, `region: singapore`,
`healthCheckPath: /api/v1/health`, `autoDeployTrigger: commit`. Every secret-shaped env var
(`MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`,
`CLOUDINARY_*`, `FIREBASE_SERVICE_ACCOUNT`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`) is
declared with `sync: false` — Render creates the env var slot in its dashboard but will never accept
a value for it from this committed file, so nothing secret ever touches the repository. **Render has
no managed Mongo of its own** — `MONGO_URI` must point at MongoDB Atlas or any other reachable
MongoDB instance.

**Health check endpoint**: `GET /api/v1/health` (`routes/index.ts`) — unauthenticated, returns
`{ success: true, message: 'ok', time: <ISO timestamp> }`. Used by both the Dockerfile's
`HEALTHCHECK` and Render's `healthCheckPath`.

## 22. MongoDB setup

- **Local dev, option A**: `docker compose up` (root `docker-compose.yml`) — starts `mongo:7` and
  the backend together, no local MongoDB install needed.
- **Local dev, option B**: a locally installed `mongod`, with `backend/.env`'s `MONGO_URI` pointed
  at it (default `mongodb://127.0.0.1:27017/pharmacy_pos`).
- **Automated verification**: the backend's smoke test (`backend/src/__smoke__/smoke.ts`) uses
  `mongodb-memory-server` to download and run a **real, ephemeral MongoDB server binary** — not a
  mock or stub — for the duration of the script, then discards it. This was confirmed to actually
  complete in a prior Final Verification Pass (an earlier session had a partial/interrupted ~780MB binary download and skipped running it; a later session let the download finish and ran the then-64-check suite successfully). The current source has 86 `check(...)` assertions; the 2026-09-26 agent environment could not re-run them because npm dependencies/registry access were unavailable, so see root `TEST_RESULTS.md` for the latest execution status.
- **Production**: MongoDB Atlas (or any other reachable MongoDB), via the `MONGO_URI` secret set in
  the Render dashboard — Render itself offers no managed MongoDB, so this is a manual external
  dependency, not something `render.yaml` provisions.

## 23. Testing strategy

**Backend — `backend/src/__smoke__/smoke.ts` is the actual test suite**, not a placeholder. It
boots the real `createApp()` Express app against an in-memory MongoDB and drives the full stack
through `supertest`, checking (per its own header comment and the extensions logged in
`MEMORY.md`): auth/register/login/RBAC, the OTP password-reset flow, the full TOTP 2FA lifecycle
(setup → confirm → login-requires-code → wrong-code-rejected → correct-code-accepted → disable),
refresh-token rotation and reuse detection (confirming a reused old token is rejected **and** that
this revokes the already-rotated replacement too, since reuse detection kills the whole family),
per-IP login rate limiting, catalog/medicine CRUD, a POS sale (FEFO stock deduction) and its return,
a purchase receipt (supplier balance update) and its return, the cumulative-return guards, the
discount-cannot-exceed-line-total bound, the prescription-must-be-verified gate, idempotency-key
replay protection, reports, the audit log, loyalty-points awarding (a customer-linked sale earns the
exact expected points, a walk-in sale earns none), and that `GET /settings/pharmacy` is readable by
a Cashier while `PATCH` stays Admin-only. The source currently contains **86 checks**. A prior 64-check version was executed successfully against a real ephemeral MongoDB; the latest 86-check version was syntax-reviewed but could not be executed in the 2026-09-26 agent environment because npm dependencies could not be materialized. `npx ts-node src/__smoke__/smoke.ts` remains the exact command `ci.yml`'s `backend` job runs; see root `TEST_RESULTS.md` for current-pass results.

**No separate backend Jest suite — deliberate, not an oversight.** `supertest` and
`mongodb-memory-server` are `devDependencies` used **only** by `smoke.ts`; there is no
`backend/**/*.test.ts` file and no Jest config in `backend/`. The smoke script is what stands in for
the original 3-week plan's "test with Postman" step, chosen because this dev environment has no
local `mongod`.

**Mobile — `__tests__/App.test.tsx`** is one render-smoke test (`ReactTestRenderer.create(<App />)`
inside an `act()`). Getting it to pass required two fixes, both documented as previously-unfixed
gaps:
- `jest.config.js`'s `transformIgnorePatterns` had to be extended past the `@react-native/jest-preset`
  default (which only allow-lists `react-native`/`@react-native(-community)` itself) to also cover
  `@react-navigation`, `@react-native-async-storage/async-storage`, `react-native-gesture-handler`,
  `react-native-screens`, `react-native-safe-area-context`, `react-native-svg`,
  `react-native-vision-camera`, and `react-native-keychain` — all of these ship untranspiled ESM and
  were hitting a raw `SyntaxError: Unexpected token 'export'` under Jest's default transform rules.
- `__mocks__/react-native-vision-camera.js` — a manual Jest mock, because
  `react-native-vision-camera` touches a native module (`NativeModules.CameraView`) at import time,
  which doesn't exist under Jest/Node (no device, no autolinking). It mirrors only the four exports
  `BarcodeScannerScreen.tsx` actually imports: `Camera`, `useCameraDevice`, `useCameraPermission`,
  `useCodeScanner`.

With both fixes the test suite runs and passes in CI as a real gate (the earlier
`continue-on-error: true` tolerance for this step was removed once it started passing for real).

## 24. Troubleshooting

- **"Every screen shows an error" / nothing loads on a real device**: `src/api/config.ts` currently
  points to the deployed HTTPS Render API (`https://pharmacy-pos-backend-xty9.onrender.com/api/v1`). If
  you intentionally switch to a locally-running backend for development, use the development computer's
  LAN address (for example `http://192.168.x.x:5000/api/v1`) and keep the phone on the same network. A
  physical Android device cannot reach the computer through `localhost` or the emulator-only `10.0.2.2`
  alias. Debug builds permit cleartext HTTP for this LAN-development case; release builds do not.
- **Start order matters**: the backend (`cd backend && npm run dev`) must already be running before
  the mobile app is opened, or every screen falls through to its error/empty state on first load.
- **MongoDB must be reachable** at whatever `MONGO_URI` the backend was started with (local
  `mongod`, `docker compose up`'s `mongo` service, or Atlas) — the backend fails to boot at all if
  it can't connect.
- **Windows build fragility** (from `MEMORY.md`, confirmed against current config): a Ninja/CMake
  260-character `MAX_PATH` limit on the native codegen path is worked around without moving the
  project directory by (1) `externalNativeBuild.cmake.buildStagingDirectory file("C:/tmp/cxx")` in
  `android/app/build.gradle` (moves `.cxx` build outputs to a much shorter path) and (2)
  `reactNativeArchitectures=arm64-v8a` in `android/gradle.properties` (builds only the one ABI the
  physical test device needs). `android.builtInKotlin=false` and `android.newDsl=false` in the same
  file are **required**, not deprecated cruft — removing them breaks the Gradle build with "Cannot
  add extension with name 'kotlin'" because the app module's explicit
  `org.jetbrains.kotlin.android` plugin needs to register that extension itself.
- **A local `./gradlew assembleDebug`/`assembleRelease` fails at the very last step** ("storing the
  configuration cache", after every real compile/package/sign task already succeeded): this is the
  `react-native-keychain` + Gradle configuration-cache incompatibility documented in
  [§19](#19-build-and-release-process) — confirm `android/gradle.properties` has
  `org.gradle.configuration-cache=false`.

## 25. Production configuration

What changes when `NODE_ENV=production` (all enforced in `backend/src/config/env.ts`, which parses
the whole environment through one zod schema before the app is even constructed):

- **JWT secret strength** — `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` must be **at least 32
  characters** (only 8 in development) and must not match a known placeholder value
  (`change_me_access_secret`, `change_me_refresh_secret`, `dev_access_secret`, `dev_refresh_secret`,
  `secret`, `changeme` — case-insensitive). Boot fails immediately with a listed error if either
  check fails.
- **Bootstrap admin password** — if `BOOTSTRAP_ADMIN_PASSWORD` is still the documented default
  (`Admin@12345`), production boot fails outright with an explicit console error, separate from the
  zod schema check above.
- **Content-Security-Policy** — locked to `default-src 'none'; frame-ancestors 'none'` in
  production (this is a pure JSON API with no HTML to serve); disabled entirely in development for
  easier local debugging.
- **`CORS_ORIGINS`** — should be set to the real allowed browser origins in production (an empty
  value allows any origin, which is the intentional dev-time default); native mobile app requests
  are unaffected by this setting either way since they carry no `Origin` header.
- **Structured logging** — pino emits raw JSON in production (what Render's log aggregation
  expects) versus colorized `pino-pretty` output in development.
- Nothing about the RBAC/permission model, rate limits, or idempotency behavior changes between
  environments — those are the same code path regardless of `NODE_ENV`.

## 26. Required API keys/credentials

Reproduced from root `README.md`'s "what I need from you" table (kept in sync with
`backend/.env.example` and `MEMORY.md`'s own copy of the same list) — every item is optional in the
sense that the app runs and degrades gracefully without it; supplying it just turns on the real
integration:

| # | What | Env var(s) | Without it | Get it from |
|---|------|------------|------------|--------------|
| 1 | **Brevo** (transactional email — OTP codes) | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | OTP delivery is skipped with a non-secret diagnostic log; the OTP value is never printed | app.brevo.com → SMTP & API → API Keys |
| 2 | **Cloudinary** (medicine/prescription image uploads) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | `POST /uploads/images` returns a clear `503` | cloudinary.com → Dashboard (all three values on one page) |
| 3 | **Firebase Cloud Messaging** (real push notifications) | `FIREBASE_SERVICE_ACCOUNT` (paste the whole downloaded JSON, or base64 of it) | Notifications still save to DB and show in-app; no device push | Firebase Console → Project Settings → Service Accounts → *Generate new private key* |
| 4 | **Render** (hosting) | — (account-level) | `render.yaml` can't be deployed | render.com — connect the GitHub repo, Render auto-detects `render.yaml` |
| 5 | **MongoDB Atlas** (or any reachable MongoDB) | `MONGO_URI` | Backend has nothing to connect to outside local dev | mongodb.com/atlas — free tier is enough to start |
| 6 | **JWT secrets** (production only) | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Backend refuses to boot in production without them | Generate locally: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` (run twice) |
| 7 | **Bootstrap admin account** | `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | Falls back to a documented default — **must** be changed before real deployment | Chosen by the deploying admin |
| 8 | *(Optional, Play Store only)* **Android release keystore** | not an env var — a `.jks`/`.keystore` file + `android/gradle.properties` signing entries | CI ships a debug-signed "release" APK (fine for sideloading) | `keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias pharmatech -keyalg RSA -keysize 2048 -validity 10000` |

## 27. Android release signing

**Current state — no private signing keystore is stored in the repository.** The supplied archive
referenced `android/app/debug.keystore`, but that file was not present. Rather than generate or
commit a signing key, `android/app/build.gradle` now uses Android Gradle Plugin's standard local
`signingConfigs.debug` for debug builds and for the internal/sideload release configuration. The
developer machine/CI environment is responsible for its normal debug signing identity.

This keeps the project source clean and usable for internal testing without inventing production
credentials. A Play Store build still requires the owner's private upload/release keystore and must
replace the release build type's `signingConfig` with a real external signing configuration.

**What's needed for real production signing**:
1. Generate or use the owner's existing `.jks`/`.keystore` outside the repository and keep it
   private.
2. Define a production `signingConfigs.release` using local Gradle properties or CI environment
   secrets; do not hardcode store/key passwords in source.
3. Point the `release` build type at `signingConfigs.release` for Play Store artifacts.
4. In CI, inject the keystore and passwords through the CI secret store rather than committing the
   key file.

The latest agent environment could not execute Gradle because npm/JS dependencies could not be
materialized, so this signing-configuration change is source-reviewed and syntax/config-reviewed,
not claimed as an executed APK build. See root `TEST_RESULTS.md`.

## 28. Known limitations and dependency-security notes

- **No MongoDB multi-document transactions** — see [§11](#11-idempotencyconcurrency-protection) for the full reasoning. The substitute is validate-before-write plus single-document atomic guards and best-effort compensation for selected multi-document failure paths; this reduces risk but is not equivalent to ACID transactions.
- **AI Prescription Assistant** (`AiReviewScreen.tsx`) and **Barcode Management / Print / History**
  (`src/screens/barcode/*`) are intentional "Coming Soon" placeholders per the original 3-week
  plan's explicit scope, not undone backend work — see [§12](#12-barcode-system) for exactly what
  backend support already exists (the barcode lookup/uniqueness endpoints) versus what frontend UI
  was never built (assignment/label-printing/scan-history screens, and any AI/OCR integration at
  all).
- **Mobile `npm audit --audit-level=high` reports 9 findings — verified to be one real issue, not
  nine.** All 9 trace to a single leaf package, **`image-size`** (used internally by Metro's
  `Assets.js` to read image dimensions while bundling), flagged by two advisories:
  **GHSA-w3rx-r6r6-pgpr** and **GHSA-5p2g-fcmc-qvqq** (infinite-loop DoS parsing a malformed
  ICNS or JXL/HEIF file respectively). The other 8 findings are npm's transitive fan-out — everything
  that depends on `image-size` (`metro`, `metro-config`, `metro-transform-worker`,
  `@react-native/metro-config`, up through `@react-native/community-cli-plugin` and `react-native`
  itself via its bundled CLI) also gets flagged, even though none of that code is what ships to a
  device.
  - **No patched version exists anywhere upstream.** Both GHSA advisories explicitly state
    *"Patched versions: None."* The affected range is `<= 2.0.2`, and `2.0.2` is `image-size`'s
    current latest published release — every version ever published, including the newest, is
    within the vulnerable range.
  - **Confirmed zero production/runtime exposure — traced architecturally, not assumed.**
    `image-size` is only ever invoked from Metro's `Assets.js`, gated behind an extension allowlist
    hardcoded to exactly `png, jpg, jpeg, bmp, gif, webp, psd, svg, tiff, ktx` — `icns`, `jxl`, and
    `heif`/`heic` (the two vulnerable parsers' file types) are **not on that list at all**, so Metro
    can never route a file to the vulnerable code regardless of what assets a project actually ships.
    Additionally, `image-size`/`metro`/`metro-config` are Node.js-only build/CLI tooling that
    *produces* the JS bundle — none of it is included in the compiled bundle or the packaged APK.
  - **Nothing was changed as a result** — `npm audit fix --force`'s only suggested remediation
    (downgrading `@react-native/metro-config` to `0.86.3`) would still resolve to a vulnerable
    `image-size` anyway (there is no fixed version at any point in its history), while breaking the
    RN/Metro version match this project depends on — so it was correctly not applied. No `overrides`
    entry either, since there is no safe version to pin to. The mobile CI job's `npm audit` step was
    instead given a `continue-on-error: true` with an inline comment recording this reasoning, so the
    finding stays visible without blocking merges; Dependabot will open a PR automatically the moment
    a real fix ships anywhere upstream.
- **Backend `npm audit --audit-level=high` reports 6 moderate-severity findings** (below the CI
  gate's `high` threshold, so CI still passes green) — all transitively from `uuid` via
  `firebase-admin`'s `@google-cloud/storage` dependency chain (a missing-buffer-bounds-check issue
  in `uuid`'s v3/v5/v6 generation). Nothing in this codebase's own code calls that vulnerable path
  directly — Firebase Admin's internal use is the only exposure, and FCM push is itself an optional,
  `env.fcmEnabled`-gated feature that many deployments will never turn on. The available fix
  (`npm audit fix --force`) would downgrade `firebase-admin` to a `7.0.0`-era release — a breaking
  change to an already-optional integration — and was left unfixed as an accepted, low-priority
  advisory, consistent with how the mobile `image-size` finding above was handled.
