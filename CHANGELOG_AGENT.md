# CHANGELOG_AGENT.md

# PharmacyPOS — Agent Changes (2026-09-26)

## Authentication and secrets

- Persist rotated access **and refresh** tokens after `/auth/refresh`.
- Add timeout handling to the refresh request.
- Remove OTP values from development fallback logs when Brevo is not configured.

## API client / retry safety

- Add `idempotencyKey` support to the shared mobile API client.
- Add `createIdempotencyKey(scope)` helper.
- Bring `apiRequestWithMeta()` to parity with the main client for timeout, auth refresh/retry, organization context, idempotency headers and error mapping.
- Preserve list/report metadata across a refreshed-token retry.

## Financial idempotency

- Validate `Idempotency-Key` format.
- Tenant-scope persisted idempotency keys using the active organization ID while retaining the existing database index shape.
- Store a SHA-256 `requestHash` and reject same-key/different-payload reuse with `409`.
- Replay only completed successful responses.
- Delete temporary idempotency records on non-2xx responses so corrected requests can be resubmitted.
- Persist replay state before sending the successful response to reduce an immediate-retry race.
- Add `requestHash` to the `IdempotencyKey` model.
- Run Zod validation before idempotency hashing on protected routes so defaults/normalization are stable and invalid bodies do not allocate idempotency rows.
- Send stable keys from sale checkout, sale return, purchase creation, purchase return and supplier payment mobile flows.

## Supplier accounting

- Replace read/check/decrement supplier-payment logic with an atomic `findOneAndUpdate` balance guard.
- Add best-effort balance restoration if `SupplierPayment` persistence fails.
- Make the post-commit supplier-payment audit write non-blocking.

## Sale / refund correctness

- Put `Sale.create()` inside the stock-compensation boundary so failed sale persistence reverses completed stock movements.
- Make sale audit/loyalty/notification side effects non-blocking after the core sale commits.
- Validate and price the complete sale-return request before changing stock.
- Refund the original charged value, preserving original line discount and tax.
- Track cumulative prior quantities/refunds and give the final remaining return the exact unrefunded remainder.
- Determine fully-refunded sale status from returned quantities rather than tender/grand-total comparison.
- Best-effort roll back restock movements if later sale-return persistence/status work fails.

## Purchases and purchase returns

- Add compensation to purchase receiving: reset the PO to draft and remove untouched newly-created batches/opening ledger rows if later receiving steps fail.
- If a new create+receive request fails and leaves no residual batch after compensation, remove the newly-created draft PO so a retry cannot create duplicate draft orders.
- Allow multiple distinct batches of the same medicine on one mobile purchase order; reject only an exact medicine+batch duplicate in the form.
- Make purchase receive notification/audit side effects non-blocking after the core state commits.
- Validate complete purchase-return requests before stock mutation.
- Base supplier return credit on the original discounted purchase `lineTotal`.
- Respect cumulative prior purchase returns and exact remaining credit.
- Add best-effort stock/return rollback if the supplier-balance step fails.
- Mobile Purchase Return now uses the received PO item's stored `batchId` rather than a default-limited batch-list lookup.
- Mobile sale/purchase return screens show only remaining returnable quantity after prior returns.
- New Purchase screen removes the phantom medicine sales-tax amount from purchase totals.
- Overall purchase discount is prorated into backend line discounts so UI and persisted purchase/supplier balance agree.

## Inventory integrity

- If `InventoryTransaction` persistence fails after an atomic batch quantity change, best-effort reverse the batch mutation.
- If an opening `purchase_in` ledger row fails during new-batch creation, remove the just-created batch.

## Error handling

- Map Mongoose `CastError` to controlled HTTP 400.
- Map malformed JSON body parser errors to controlled HTTP 400.

## Shared UI/UX/accessibility

- Make Button `small` / `medium` / `large` sizes functional.
- Use the displayed Button label for accessibility labeling.
- Add 44dp chip touch targets plus accessibility label/state.
- Add pressable Card semantics.
- Add meaningful pressable DataRow accessibility labels.
- Expose disabled accessibility state on SelectField and use theme error color for required marker.
- Improve dismissible modal backdrop accessibility semantics.

## Android/configuration

- Update `src/api/config.ts` comments to reflect the real HTTPS default and physical-device LAN override.
- Remove the missing repository-local `debug.keystore` configuration from Gradle.
- Use Android Gradle Plugin's standard local debug signing configuration for debug/internal release builds.
- Keep production signing external; no private/production keystore was generated or committed.

## Tests and documentation

- Extend backend smoke source to 86 `check(...)` assertions, including financial/idempotency/concurrency/error cases.
- Update `README.md`, `docs/USER_MANUAL.md` and `docs/TECHNICAL_DOCUMENTATION.md` to match final behavior.
- Create/update `FINAL_AUDIT_REPORT.md`, `CHANGELOG_AGENT.md` and `TEST_RESULTS.md`.

## Packaging hygiene

- Keep complete source/config/docs/native projects.
- Exclude `node_modules`, build/cache directories, production `.env`, private keys/keystores and temporary artifacts from the final ZIP.

---

# Local Windows Final Verification Pass (2026-09-26)

## Mobile Repairs & Hardening
- Fixed React Hook ordering violation in `src/screens/returns/PurchaseReturnScreen.tsx` (lifted `useMemo` above early returns).
- Fixed missing hook dependencies in `src/screens/medicines/MedicineFormScreen.tsx` (added `navigation` dependency).
- Stabilized references and callbacks in `src/screens/pos/PosHomeScreen.tsx` via `useMemo` and `useCallback` to prevent spurious re-renders.
- Added `VisionCamera_enableCodeScanner=true` in `android/gradle.properties` so the standalone ML Kit offline barcode scanner model is bundled into the app.

## Tests & Regression Coverage
- Added unit test suite `__tests__/cart.test.ts` covering cart line totals, unit count aggregation, discount limits, tax aggregation, and RFC-compliant idempotency key formatting.
- Expanded backend smoke test suite (`backend/src/__smoke__/smoke.ts`) from 85 to 106 assertions, validating:
  - Malformed idempotency key rejection (< 8 characters -> 400).
  - Out-of-stock sale attempt rejection (400).
  - Rejection of past expiry dates upon batch creation (400).
  - Simulation and blocking of sales against expired batches (400).
  - Multi-batch FEFO allocation prioritizing earliest expiry date.
  - Complete multi-stage sale return and transition of sale status to `refunded`.
  - Draft purchase order creation (`status: draft`) followed by later receiving (`status: received`).
  - Strict supplier payment balance bounds (rejection of payments exceeding balance with 400, idempotency replay, payload mismatch rejection 409, payment to exact 0 balance, rejection when balance is 0).

## Android Native Builds
- Cleaned and successfully compiled `app-debug.apk` (61.9 MB).
- Successfully compiled optimized `app-release.apk` (28.1 MB) with Hermes bytecode, R8 minification, and resource shrinking enabled.
- Delivered release APK copy directly to `C:\Users\IT\Desktop\PharmacyPOS-Verified-Release.apk`.

## Documentation Updates
- Updated `FINAL_AUDIT_REPORT.md`, `CHANGELOG_AGENT.md`, and `TEST_RESULTS.md` with complete local Windows verification evidence.
