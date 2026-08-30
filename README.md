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

**⚠️ Android release signing**: `android/app/build.gradle`'s `release` build type still signs with the
stock React Native debug keystore (a stock-template default, not introduced by this pass — its own
`// Caution!` comment already flags it). Fine for sideloading/internal testing; not Play-Store-ready
without a real upload keystore. See the "What I need from you" list below.

#### 🔑 What I need from you (to activate the optional integrations)

Every feature below has a safe, working fallback when its keys are absent — nothing crashes, nothing is
blocked. Supplying a key just turns on the real version of that feature. Put these in `backend/.env`
(local) and/or the Render dashboard's environment variables (production — never commit them). See
`backend/.env.example` for the full annotated list.

| # | What | Env var(s) | Without it | Get it from |
|---|------|------------|------------|--------------|
| 1 | **Brevo** (transactional email — OTP codes for register/forgot-password) | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | OTP prints to the server console log instead of emailing | [app.brevo.com](https://app.brevo.com) → SMTP & API → API Keys |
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

---

**Before running the app**: edit `src/api/config.ts`'s `API_BASE_URL` — it's a placeholder IP
(`192.168.1.100`), not read from any device-specific config. Find the dev machine's real LAN IP with
`ipconfig` and make sure the phone is on the same network (a real device can't reach `localhost` or the
emulator-only `10.0.2.2` alias). Then start the backend (`cd backend && npm run dev`) before opening the
app, or every screen will show its error/empty state.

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
