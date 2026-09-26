/* eslint-disable no-console */
/**
 * End-to-end smoke test — boots the real Express app against an in-memory
 * MongoDB and exercises the critical path across every Week-2 module:
 * auth (register/login/RBAC), catalog, medicines, batches, a POS sale
 * (stock deduction + FEFO), inventory/low-stock, OTP reset flow, purchases,
 * suppliers, customers, prescriptions, notifications, reports, audit log.
 *
 * Not a permanent test suite (no Jest wired up per the plan's "Postman"
 * scope) — a one-off script proving the whole stack actually runs, since
 * this dev environment has no local `mongod`. Run: `npx ts-node src/__smoke__/smoke.ts`.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';

async function main() {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri();
  process.env.JWT_ACCESS_SECRET = 'smoke_access';
  process.env.JWT_REFRESH_SECRET = 'smoke_refresh';
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@pharmatech.pk';
  process.env.BOOTSTRAP_ADMIN_PASSWORD = 'Admin@12345';
  process.env.NODE_ENV = 'test';

  const { connectDb } = await import('../config/db');
  const { createApp } = await import('../app');
  const { seedRbacAndBootstrapAdmin } = await import('../seed/seedRbac');
  const request = (await import('supertest')).default;

  await connectDb();
  await seedRbacAndBootstrapAdmin();
  const app = createApp();
  const api = request(app);

  let _passed = 0;
  let failed = 0;
  function check(label: string, cond: boolean, extra?: unknown) {
    if (cond) {
      _passed++;
      console.log(`  ok   ${label}`);
    } else {
      failed++;
      console.log(`  FAIL ${label}`, extra ?? '');
    }
  }

  console.log('\n== Day 8: Auth ==');
  const loginRes = await api.post('/api/v1/auth/login').send({ email: 'admin@pharmatech.pk', password: 'Admin@12345' });
  check('admin login -> 200', loginRes.status === 200, loginRes.body);
  const adminToken = loginRes.body?.data?.accessToken as string;
  check('admin login returns accessToken', typeof adminToken === 'string' && adminToken.length > 0);

  const meRes = await api.get('/api/v1/auth/me').set('Authorization', `Bearer ${adminToken}`);
  check('GET /auth/me -> 200', meRes.status === 200);
  check('me.role === admin', meRes.body?.data?.role === 'admin');

  const regRes = await api.post('/api/v1/auth/register').send({ name: 'Sara Cashier', email: 'sara@pharmatech.pk', password: 'Cashier@123' });
  check('register cashier -> 201', regRes.status === 201, regRes.body);
  check('self-register role forced to cashier', regRes.body?.data?.user?.role === 'cashier');
  const cashierUserId = regRes.body?.data?.user?.id as string;

  // Add Sara as member to default org
  const { Organization: OrgModel } = await import('../models/Organization');
  const { OrganizationMember: MemberModel } = await import('../models/OrganizationMember');
  const defaultOrgDoc = await OrgModel.findOne({ slug: 'default-pharmacy' });
  const defaultOrgId = defaultOrgDoc!._id.toString();

  await MemberModel.create({
    organizationId: defaultOrgDoc!._id,
    userId: cashierUserId,
    role: 'cashier',
    status: 'active',
  });

  // Switch cashier to default org
  const switchRes = await api.post('/api/v1/organizations/switch').set('Authorization', `Bearer ${regRes.body?.data?.accessToken}`).send({ organizationId: defaultOrgId });
  const cashierToken = switchRes.body.data.accessToken as string;

  const forbidden = await api.get('/api/v1/users').set('Authorization', `Bearer ${cashierToken}`);
  check('cashier blocked from /users (RBAC) -> 403', forbidden.status === 403);

  console.log('\n== OTP flow (service-level) ==');
  const { User } = await import('../models/User');
  const { createOtp, verifyOtp } = await import('../services/otp.service');
  const adminUser = await User.findOne({ email: 'admin@pharmatech.pk' });
  const code = await createOtp(adminUser!._id, 'password_reset');
  check('OTP generated with configured length', code.length === 6);
  await verifyOtp(adminUser!._id, 'password_reset', code);
  check('OTP verify accepts correct code', true);
  let otpRejected = false;
  try {
    await verifyOtp(adminUser!._id, 'password_reset', '000000');
  } catch {
    otpRejected = true;
  }
  check('OTP verify rejects reused/consumed code', otpRejected);

  console.log('\n== Day 9: Users & Settings ==');
  const settingsRes = await api.get('/api/v1/settings/pharmacy').set('Authorization', `Bearer ${adminToken}`);
  check('GET pharmacy settings -> 200', settingsRes.status === 200);
  const updSettings = await api.patch('/api/v1/settings/pharmacy').set('Authorization', `Bearer ${adminToken}`).send({ taxPercent: 5, currency: 'PKR' });
  check('PATCH pharmacy settings -> 200', updSettings.status === 200 && updSettings.body.data.taxPercent === 5);

  console.log('\n== Day 10: Catalog & Medicines ==');
  const catRes = await api.post('/api/v1/categories').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Painkillers' });
  check('create category -> 201', catRes.status === 201);
  const categoryId = catRes.body.data._id as string;

  const medRes = await api
    .post('/api/v1/medicines')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Panadol 500mg', categoryId, unit: 'pcs', purchasePrice: 5, salePrice: 10, taxPercent: 5, lowStockThreshold: 5 });
  check('create medicine -> 201', medRes.status === 201, medRes.body);
  const medicineId = medRes.body.data._id as string;

  console.log('\n== Day 11: Batches & Inventory ==');
  const batchRes = await api
    .post('/api/v1/batches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ medicineId, batchNumber: 'B-001', quantity: 20, purchasePrice: 5, salePrice: 10, expiryDate: new Date(Date.now() + 90 * 86400000).toISOString() });
  check('receive batch -> 201', batchRes.status === 201, batchRes.body);
  const batchId = batchRes.body.data._id as string;
  check('batch quantityAvailable === 20', batchRes.body.data.quantityAvailable === 20);

  const overviewRes = await api.get('/api/v1/inventory/overview').set('Authorization', `Bearer ${adminToken}`);
  check('inventory overview -> 200', overviewRes.status === 200 && overviewRes.body.data.length === 1);

  console.log('\n== Day 12: POS Sale (FEFO stock deduction) ==');
  const saleRes = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ items: [{ medicineId, batchId, quantity: 3, discount: 0 }], payments: [{ method: 'cash', amount: 100 }] });
  check('create sale -> 201', saleRes.status === 201, saleRes.body);
  check('sale grandTotal = 3*10*1.05 = 31.5', Math.abs(saleRes.body.data.grandTotal - 31.5) < 0.01, saleRes.body.data.grandTotal);
  check('sale changeDue = 100 - 31.5', Math.abs(saleRes.body.data.changeDue - 68.5) < 0.01);

  const batchAfter = await api.get(`/api/v1/batches/${batchId}`).set('Authorization', `Bearer ${adminToken}`);
  check('batch stock deducted to 17', batchAfter.body.data.quantityAvailable === 17);

  const receiptRes = await api.get(`/api/v1/sales/${saleRes.body.data._id}/receipt`).set('Authorization', `Bearer ${cashierToken}`);
  check('sale receipt -> 200', receiptRes.status === 200 && receiptRes.body.data.invoiceNo === saleRes.body.data.invoiceNo);

  const returnRes = await api
    .post('/api/v1/sales/returns')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ saleId: saleRes.body.data._id, items: [{ medicineId, batchId, quantity: 1, restock: true }], reason: 'Customer changed mind' });
  check('sale return -> 201', returnRes.status === 201, returnRes.body);
  check('sale return refund includes original 5% tax (1 unit = 10.50)', Math.abs(returnRes.body.data.totalRefund - 10.5) < 0.01, returnRes.body.data.totalRefund);

  const batchAfterReturn = await api.get(`/api/v1/batches/${batchId}`).set('Authorization', `Bearer ${adminToken}`);
  check('batch stock restored to 18 after return', batchAfterReturn.body.data.quantityAvailable === 18);

  console.log('\n== Day 13: Purchases & Suppliers ==');
  const supRes = await api.post('/api/v1/suppliers').set('Authorization', `Bearer ${adminToken}`).send({ name: 'MediCorp Distributors' });
  check('create supplier -> 201', supRes.status === 201);
  const supplierId = supRes.body.data._id as string;

  const poRes = await api
    .post('/api/v1/purchases')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      supplierId,
      receiveNow: true,
      items: [{ medicineId, batchNumber: 'B-002', quantity: 50, purchasePrice: 5, salePrice: 10, expiryDate: new Date(Date.now() + 120 * 86400000).toISOString() }],
    });
  check('create+receive purchase -> 201', poRes.status === 201, poRes.body);
  check('purchase status === received', poRes.body.data.status === 'received');

  const supAfter = await api.get(`/api/v1/suppliers/${supplierId}`).set('Authorization', `Bearer ${adminToken}`);
  check('supplier outstanding balance = 250', supAfter.body.data.outstandingBalance === 250);

  const payRes = await api.post(`/api/v1/suppliers/${supplierId}/payments`).set('Authorization', `Bearer ${adminToken}`).send({ amount: 100, method: 'bank' });
  check('supplier payment -> 201', payRes.status === 201);
  check('outstanding balance reduced to 150', payRes.body.data.outstandingBalance === 150);

  const concurrentPayments = await Promise.all([
    api.post(`/api/v1/suppliers/${supplierId}/payments`).set('Authorization', `Bearer ${adminToken}`).send({ amount: 100, method: 'bank' }),
    api.post(`/api/v1/suppliers/${supplierId}/payments`).set('Authorization', `Bearer ${adminToken}`).send({ amount: 100, method: 'bank' }),
  ]);
  const concurrentStatuses = concurrentPayments.map((r) => r.status).sort();
  check('concurrent supplier payments cannot both spend the same outstanding balance', concurrentStatuses[0] === 201 && concurrentStatuses[1] === 400, concurrentStatuses);
  const supAfterConcurrent = await api.get(`/api/v1/suppliers/${supplierId}`).set('Authorization', `Bearer ${adminToken}`);
  check('supplier balance remains non-negative after concurrent payment race', supAfterConcurrent.body.data.outstandingBalance === 50, supAfterConcurrent.body.data.outstandingBalance);

  const invalidSupplierId = await api.get('/api/v1/suppliers/not-an-object-id').set('Authorization', `Bearer ${adminToken}`);
  check('invalid Mongo identifier is a controlled 400 (not a 500)', invalidSupplierId.status === 400, invalidSupplierId.body);

  console.log('\n== Day 14: Customers, Prescriptions, Notifications, Reports, Audit ==');
  const custRes = await api.post('/api/v1/customers').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Ahmed Ali', phone: '03001234567' });
  check('create customer -> 201', custRes.status === 201);

  const rxRes = await api.post('/api/v1/prescriptions').set('Authorization', `Bearer ${adminToken}`).send({ patientName: 'Ahmed Ali', imageUrls: [] });
  check('create prescription -> 201', rxRes.status === 201);
  const verifyRxRes = await api.post(`/api/v1/prescriptions/${rxRes.body.data._id}/verify`).set('Authorization', `Bearer ${adminToken}`);
  check('verify prescription -> 200', verifyRxRes.status === 200 && verifyRxRes.body.data.status === 'verified');

  const notifRes = await api.get('/api/v1/notifications').set('Authorization', `Bearer ${adminToken}`);
  check('list notifications -> 200', notifRes.status === 200);

  const salesReportRes = await api.get('/api/v1/reports/sales').set('Authorization', `Bearer ${adminToken}`);
  check('sales report -> 200', salesReportRes.status === 200);
  const profitReportRes = await api.get('/api/v1/reports/profit').set('Authorization', `Bearer ${adminToken}`);
  check('profit report -> 200 with grossProfit', profitReportRes.status === 200 && typeof profitReportRes.body.data.grossProfit === 'number');
  const topSellingRes = await api.get('/api/v1/reports/top-selling').set('Authorization', `Bearer ${adminToken}`);
  check('top-selling report -> 200', topSellingRes.status === 200 && topSellingRes.body.data.length > 0);

  const auditRes = await api.get('/api/v1/audit-logs').set('Authorization', `Bearer ${adminToken}`);
  check('audit log -> 200 and non-empty', auditRes.status === 200 && auditRes.body.data.length > 0);

  console.log('\n== Hardening pass: idempotency (double-submit protection) ==');
  const idemKey = `smoke-idem-${Date.now()}`;
  const batchBeforeIdem = await api.get(`/api/v1/batches/${batchId}`).set('Authorization', `Bearer ${adminToken}`);
  const stockBeforeIdem = batchBeforeIdem.body.data.quantityAvailable as number;
  const idemBody = { items: [{ medicineId, batchId, quantity: 1, discount: 0 }], payments: [{ method: 'cash', amount: 20 }] };
  const idem1 = await api.post('/api/v1/sales').set('Authorization', `Bearer ${cashierToken}`).set('Idempotency-Key', idemKey).send(idemBody);
  const idem2 = await api.post('/api/v1/sales').set('Authorization', `Bearer ${cashierToken}`).set('Idempotency-Key', idemKey).send(idemBody);
  check('first idempotent sale -> 201', idem1.status === 201, idem1.body);
  check('replayed idempotent sale returns identical sale id', idem2.body?.data?._id === idem1.body?.data?._id, { first: idem1.body?.data?._id, second: idem2.body?.data?._id });
  const idemMismatch = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .set('Idempotency-Key', idemKey)
    .send({ items: [{ medicineId, batchId, quantity: 2, discount: 0 }], payments: [{ method: 'cash', amount: 40 }] });
  check('reusing a completed idempotency key with a different payload -> 409', idemMismatch.status === 409, idemMismatch.body);
  const batchAfterIdem = await api.get(`/api/v1/batches/${batchId}`).set('Authorization', `Bearer ${adminToken}`);
  check('stock deducted exactly once despite duplicate request', batchAfterIdem.body.data.quantityAvailable === stockBeforeIdem - 1, { before: stockBeforeIdem, after: batchAfterIdem.body.data.quantityAvailable });

  console.log('\n== Hardening pass: sale return cannot exceed remaining (cumulative-return guard) ==');
  const overReturn = await api
    .post('/api/v1/sales/returns')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ saleId: saleRes.body.data._id, items: [{ medicineId, batchId, quantity: 3, restock: true }], reason: 'Testing over-return' });
  check('returning more than remaining (2 left of 3, already returned 1) -> 400', overReturn.status === 400, overReturn.body);

  console.log('\n== Hardening pass: purchase return cannot exceed what this PO delivered ==');
  const firstPoReturn = await api
    .post('/api/v1/purchases/returns')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ purchaseId: poRes.body.data._id, items: [{ medicineId, batchId: poRes.body.data.items[0].batchId, quantity: 40 }], reason: 'Testing partial return' });
  check('first purchase return (40 of 50) -> 201', firstPoReturn.status === 201, firstPoReturn.body);
  const secondPoReturn = await api
    .post('/api/v1/purchases/returns')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ purchaseId: poRes.body.data._id, items: [{ medicineId, batchId: poRes.body.data.items[0].batchId, quantity: 20 }], reason: 'Testing cumulative over-return' });
  check('second purchase return (20 more, only 10 left) -> 400', secondPoReturn.status === 400, secondPoReturn.body);

  console.log('\n== Financial correctness: discounted sale return uses original paid amount ==');
  const discountedSale = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ items: [{ medicineId, batchId, quantity: 2, discount: 10 }], payments: [{ method: 'cash', amount: 20 }] });
  check('discounted sale -> 201', discountedSale.status === 201, discountedSale.body);
  check('discounted sale total = (20 - 10) * 1.05 = 10.50', Math.abs(discountedSale.body.data.grandTotal - 10.5) < 0.01, discountedSale.body.data.grandTotal);
  const discountedReturn = await api
    .post('/api/v1/sales/returns')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ saleId: discountedSale.body.data._id, items: [{ medicineId, batchId, quantity: 1, restock: true }], reason: 'Discount refund test' });
  check('half of discounted/taxed line refunds 5.25, not sticker-price 10.00', Math.abs(discountedReturn.body.data.totalRefund - 5.25) < 0.01, discountedReturn.body.data.totalRefund);

  console.log('\n== Hardening pass: line discount cannot exceed line total ==');
  const badDiscountSale = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ items: [{ medicineId, batchId, quantity: 1, discount: 999 }], payments: [{ method: 'cash', amount: 20 }] });
  check('discount exceeding line total -> 400', badDiscountSale.status === 400, badDiscountSale.body);

  console.log('\n== Hardening pass: prescription must be verified, not just attached ==');
  const rxMedRes = await api
    .post('/api/v1/medicines')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Amoxicillin 500mg', categoryId, unit: 'pcs', purchasePrice: 8, salePrice: 15, taxPercent: 5, lowStockThreshold: 5, isPrescriptionRequired: true });
  check('create rx medicine -> 201', rxMedRes.status === 201, rxMedRes.body);
  const rxMedicineId = rxMedRes.body.data._id as string;
  const rxBatchRes = await api
    .post('/api/v1/batches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ medicineId: rxMedicineId, batchNumber: 'B-RX-1', quantity: 10, purchasePrice: 8, salePrice: 15, expiryDate: new Date(Date.now() + 90 * 86400000).toISOString() });
  const rxBatchId = rxBatchRes.body.data._id as string;
  const unverifiedRx = await api.post('/api/v1/prescriptions').set('Authorization', `Bearer ${adminToken}`).send({ patientName: 'Bilal Khan', imageUrls: [] });
  const unverifiedRxId = unverifiedRx.body.data._id as string;
  const saleWithUnverifiedRx = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ items: [{ medicineId: rxMedicineId, batchId: rxBatchId, quantity: 1, discount: 0 }], payments: [{ method: 'cash', amount: 20 }], prescriptionId: unverifiedRxId });
  check('sale with unverified prescription -> 400', saleWithUnverifiedRx.status === 400, saleWithUnverifiedRx.body);
  await api.post(`/api/v1/prescriptions/${unverifiedRxId}/verify`).set('Authorization', `Bearer ${adminToken}`);
  const saleWithVerifiedRx = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ items: [{ medicineId: rxMedicineId, batchId: rxBatchId, quantity: 1, discount: 0 }], payments: [{ method: 'cash', amount: 20 }], prescriptionId: unverifiedRxId });
  check('sale with verified prescription -> 201', saleWithVerifiedRx.status === 201, saleWithVerifiedRx.body);

  console.log('\n== Hardening pass: two-factor authentication (TOTP) end to end ==');
  const { generateTotp } = await import('../services/twoFactor.service');
  const twoFaReg = await api.post('/api/v1/auth/register').send({ name: 'TwoFa Tester', email: 'twofa@pharmatech.pk', password: 'TwoFa@1234' });
  const twoFaUserToken = twoFaReg.body?.data?.accessToken as string;
  const setupRes = await api.post('/api/v1/auth/2fa/setup').set('Authorization', `Bearer ${twoFaUserToken}`);
  check('2fa setup -> 200 with secret', setupRes.status === 200 && typeof setupRes.body?.data?.secret === 'string', setupRes.body);
  const totpSecret = setupRes.body.data.secret as string;
  const totpCode = await generateTotp(totpSecret);
  const confirmRes = await api.post('/api/v1/auth/2fa/confirm').set('Authorization', `Bearer ${twoFaUserToken}`).send({ code: totpCode });
  check('2fa confirm with valid code -> 200', confirmRes.status === 200, confirmRes.body);

  const loginNoCode = await api.post('/api/v1/auth/login').send({ email: 'twofa@pharmatech.pk', password: 'TwoFa@1234' });
  check('login without 2fa code -> requiresTwoFactor, no tokens', loginNoCode.status === 200 && loginNoCode.body?.data?.requiresTwoFactor === true && !loginNoCode.body?.data?.accessToken, loginNoCode.body);
  const badCodeLogin = await api.post('/api/v1/auth/login').send({ email: 'twofa@pharmatech.pk', password: 'TwoFa@1234', twoFactorCode: '000000' });
  check('login with wrong 2fa code -> 401', badCodeLogin.status === 401, badCodeLogin.body);
  const freshCode = await generateTotp(totpSecret);
  const goodCodeLogin = await api.post('/api/v1/auth/login').send({ email: 'twofa@pharmatech.pk', password: 'TwoFa@1234', twoFactorCode: freshCode });
  check('login with correct 2fa code -> 200 with tokens', goodCodeLogin.status === 200 && typeof goodCodeLogin.body?.data?.accessToken === 'string', goodCodeLogin.body);

  const disableCode = await generateTotp(totpSecret);
  const disableRes = await api.post('/api/v1/auth/2fa/disable').set('Authorization', `Bearer ${twoFaUserToken}`).send({ code: disableCode });
  check('2fa disable with valid code -> 200', disableRes.status === 200, disableRes.body);

  console.log('\n== Hardening pass: refresh-token rotation + reuse detection ==');
  const refreshToken1 = twoFaReg.body?.data?.refreshToken as string;
  const rotate1 = await api.post('/api/v1/auth/refresh').send({ refreshToken: refreshToken1 });
  check('first refresh -> 200 with new token pair', rotate1.status === 200 && typeof rotate1.body?.data?.refreshToken === 'string', rotate1.body);
  const refreshToken2 = rotate1.body?.data?.refreshToken as string;
  const reuseOld = await api.post('/api/v1/auth/refresh').send({ refreshToken: refreshToken1 });
  check('reusing the already-rotated refresh token -> 401 (reuse detected)', reuseOld.status === 401, reuseOld.body);
  const useNewAfterReuse = await api.post('/api/v1/auth/refresh').send({ refreshToken: refreshToken2 });
  check('rotated-but-family-revoked token is also rejected after reuse was detected', useNewAfterReuse.status === 401, useNewAfterReuse.body);

  console.log('\n== Hardening pass: per-IP rate limiting on login ==');
  let sawRateLimit = false;
  let lastStatus = 0;
  for (let i = 0; i < 12; i++) {
    const attempt = await api.post('/api/v1/auth/login').send({ email: 'no-such-account@pharmatech.pk', password: 'wrong-password' });
    lastStatus = attempt.status;
    if (attempt.status === 429) {
      sawRateLimit = true;
      break;
    }
  }
  check('repeated login attempts from one IP eventually hit 429', sawRateLimit, { lastStatus });

  console.log('\n== Cleanup pass: customer loyalty points awarded on a customer-linked sale ==');
  const { Customer } = await import('../models/Customer');
  const loyaltyCustomerId = custRes.body.data._id as string;
  const loyaltyMedRes = await api
    .post('/api/v1/medicines')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Loyalty Test Vitamin', categoryId, unit: 'pcs', purchasePrice: 500, salePrice: 1000, taxPercent: 5, lowStockThreshold: 1 });
  const loyaltyMedicineId = loyaltyMedRes.body.data._id as string;
  const loyaltyBatchRes = await api
    .post('/api/v1/batches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ medicineId: loyaltyMedicineId, batchNumber: 'B-LOYALTY-1', quantity: 5, purchasePrice: 500, salePrice: 1000, expiryDate: new Date(Date.now() + 90 * 86400000).toISOString() });
  const loyaltyBatchId = loyaltyBatchRes.body.data._id as string;
  const beforePoints = (await Customer.findById(loyaltyCustomerId))?.loyaltyPoints ?? 0;
  // 2 * 1000 * 1.05 tax = 2100 grandTotal -> floor(2100/1000)*10 = 20 points (the exact Week-1
  // `store.ts` rule: 10 points per full currency-unit 1000 spent, moved server-side).
  const loyaltySale = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ customerId: loyaltyCustomerId, items: [{ medicineId: loyaltyMedicineId, batchId: loyaltyBatchId, quantity: 2, discount: 0 }], payments: [{ method: 'cash', amount: 2100 }] });
  check('customer-linked sale -> 201', loyaltySale.status === 201, loyaltySale.body);
  const afterPoints = (await Customer.findById(loyaltyCustomerId))?.loyaltyPoints ?? 0;
  check('loyalty points incremented by exactly 20 (10 per Rs 1000 of a 2100 sale)', afterPoints === beforePoints + 20, { beforePoints, afterPoints });

  const walkInSale = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({ items: [{ medicineId: loyaltyMedicineId, batchId: loyaltyBatchId, quantity: 1, discount: 0 }], payments: [{ method: 'cash', amount: 1050 }] });
  check('walk-in (no customerId) sale -> 201', walkInSale.status === 201, walkInSale.body);
  const afterWalkIn = (await Customer.findById(loyaltyCustomerId))?.loyaltyPoints ?? 0;
  check('walk-in sale (no customerId) does not award loyalty points to anyone', afterWalkIn === afterPoints, { afterPoints, afterWalkIn });

  console.log('\n== Cleanup pass: pharmacy settings (currency) readable by a non-admin (Cashier) ==');
  const cashierSettingsRes = await api.get('/api/v1/settings/pharmacy').set('Authorization', `Bearer ${cashierToken}`);
  check('GET /settings/pharmacy as Cashier -> 200 (was previously settings.manage-gated, admin-only)', cashierSettingsRes.status === 200, cashierSettingsRes.body);
  check('response includes currencySymbol', typeof cashierSettingsRes.body?.data?.currencySymbol === 'string', cashierSettingsRes.body);
  const cashierSettingsPatch = await api.patch('/api/v1/settings/pharmacy').set('Authorization', `Bearer ${cashierToken}`).send({ currency: 'USD' });
  check('PATCH /settings/pharmacy as Cashier still blocked (write stays Admin-only) -> 403', cashierSettingsPatch.status === 403, cashierSettingsPatch.body);

  console.log('\n== SaaS Multi-Tenancy & Onboarding ==');
  const org1Res = await api.post('/api/v1/onboarding/create-org').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Alpha Pharmacy', currency: 'USD', plan: 'free' });
  check('create org 1 -> 201', org1Res.status === 201, org1Res.body);
  const org1Id = org1Res.body.data.organization._id as string;
  const org1Token = org1Res.body.data.accessToken as string;

  const org2Res = await api.post('/api/v1/onboarding/create-org').set('Authorization', `Bearer ${cashierToken}`).send({ name: 'Beta Pharmacy', currency: 'PKR', plan: 'free' });
  check('create org 2 -> 201', org2Res.status === 201, org2Res.body);
  const org2Id = org2Res.body.data.organization._id as string;
  const org2Token = org2Res.body.data.accessToken as string;

  console.log('\n== Tenant Isolation Checks ==');
  const med1Res = await api.post('/api/v1/medicines')
    .set('Authorization', `Bearer ${org1Token}`)
    .set('X-Organization-Id', org1Id)
    .send({ name: 'Org1 Aspirin 100mg', unit: 'pcs', purchasePrice: 2, salePrice: 5 });
  check('Org 1 create medicine -> 201', med1Res.status === 201, med1Res.body);
  const med1Id = med1Res.body.data._id as string;

  const med2ListRes = await api.get('/api/v1/medicines')
    .set('Authorization', `Bearer ${org2Token}`)
    .set('X-Organization-Id', org2Id);
  check('Org 2 list medicines does not leak Org 1 data', med2ListRes.body.data.length === 0);

  const crossAccessRes = await api.get(`/api/v1/medicines/${med1Id}`)
    .set('Authorization', `Bearer ${org2Token}`)
    .set('X-Organization-Id', org2Id);
  check('Org 2 direct access to Org 1 medicine -> 404 (isolated)', crossAccessRes.status === 404);

  console.log('\n== Subscription Plan Entitlements & Quotas ==');
  const subRes = await api.get('/api/v1/billing/subscription')
    .set('Authorization', `Bearer ${org1Token}`)
    .set('X-Organization-Id', org1Id);
  check('GET subscription & entitlements -> 200', subRes.status === 200 && subRes.body.data.plan === 'free');

  console.log('\n== Super Admin Operations ==');
  const { User: UserModel } = await import('../models/User');
  await UserModel.updateOne({ email: 'admin@pharmatech.pk' }, { isSuperAdmin: true });

  const adminStatsRes = await api.get('/api/v1/admin/stats').set('Authorization', `Bearer ${adminToken}`);
  check('Super Admin GET /admin/stats -> 200', adminStatsRes.status === 200 && adminStatsRes.body.data.totalOrganizations >= 2);

  const suspendRes = await api.post(`/api/v1/admin/organizations/${org1Id}/suspend`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isSuspended: true, reason: 'Non-payment' });
  check('Super Admin suspend org -> 200', suspendRes.status === 200 && suspendRes.body.data.isSuspended === true);

  const suspendedAccessRes = await api.get('/api/v1/medicines')
    .set('Authorization', `Bearer ${org2Token}`)
    .set('X-Organization-Id', org1Id);
  check('Suspended org access blocked for non-super-admin -> 403', suspendedAccessRes.status === 403);

  // Unsuspend for remaining cleanup
  await api.post(`/api/v1/admin/organizations/${org1Id}/suspend`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isSuspended: false });

  console.log('\n== Final Hardening Checks: ReDoS & Invitation Isolation ==');
  const redosSearch = await api.get('/api/v1/medicines?q=' + encodeURIComponent('(((a+)+)+)'))
    .set('Authorization', `Bearer ${org1Token}`)
    .set('X-Organization-Id', org1Id);
  check('ReDoS search string handled safely -> 200', redosSearch.status === 200);

  const inviteRes = await api.post('/api/v1/organizations/invitations')
    .set('Authorization', `Bearer ${org1Token}`)
    .set('X-Organization-Id', org1Id)
    .send({ email: 'target@example.com', role: 'admin' });
  check('Create invitation -> 201', inviteRes.status === 201);
  const inviteToken = inviteRes.body.data.token as string;

  const wrongUserAccept = await api.post('/api/v1/onboarding/accept-invite')
    .set('Authorization', `Bearer ${org2Token}`)
    .send({ token: inviteToken });
  check('User with wrong email attempting to accept invite -> 403 (blocked)', wrongUserAccept.status === 403);

  console.log('\n== Local Windows Pass: In-Depth Regression (FEFO, Concurrency, Draft PO, Idempotency, Limits) ==');

  // 1. Malformed idempotency key (< 8 characters)
  const malformedIdem = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .set('Idempotency-Key', 'short')
    .send(idemBody);
  check('malformed Idempotency-Key (< 8 chars) -> 400', malformedIdem.status === 400);

  // 2. Insufficient stock sale attempt
  const insufficientStockSale = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({
      items: [{ medicineId, batchId, quantity: 99999, discount: 0 }],
      payments: [{ method: 'cash', amount: 999990 }],
    });
  check('sale with quantity > available stock -> 400', insufficientStockSale.status === 400);

  // 3. Expired batch validation
  const expBatchRes = await api
    .post('/api/v1/batches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      medicineId,
      batchNumber: 'EXP-PAST-01',
      quantity: 10,
      purchasePrice: 5,
      salePrice: 10,
      expiryDate: new Date(Date.now() - 86400000).toISOString(),
    });
  check('batch creation rejects past expiry date -> 400', expBatchRes.status === 400);

  const { Batch: BatchModel } = await import('../models/Batch');
  const tempExpBatch = await api
    .post('/api/v1/batches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      medicineId,
      batchNumber: 'EXP-SIM-01',
      quantity: 5,
      purchasePrice: 5,
      salePrice: 10,
      expiryDate: new Date(Date.now() + 86400000).toISOString(),
    });
  check('create batch with future expiry -> 201', tempExpBatch.status === 201);
  await BatchModel.updateOne({ _id: tempExpBatch.body.data._id }, { $set: { expiryDate: new Date(Date.now() - 1000) } });
  const expiredSale = await api
    .post('/api/v1/sales')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({
      items: [{ medicineId, batchId: tempExpBatch.body.data._id, quantity: 1, discount: 0 }],
      payments: [{ method: 'cash', amount: 20 }],
    });
  check('sale attempt from expired batch -> 400', expiredSale.status === 400);

  // 4. Multi-batch FEFO allocation service verification
  const { allocateFefo } = await import('../services/inventory.service');
  const fefoBatch1 = await api
    .post('/api/v1/batches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      medicineId,
      batchNumber: 'FEFO-SOON-01',
      quantity: 5,
      purchasePrice: 5,
      salePrice: 10,
      expiryDate: new Date(Date.now() + 20 * 86400000).toISOString(),
    });
  const fefoBatch2 = await api
    .post('/api/v1/batches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      medicineId,
      batchNumber: 'FEFO-LATER-01',
      quantity: 10,
      purchasePrice: 5,
      salePrice: 10,
      expiryDate: new Date(Date.now() + 100 * 86400000).toISOString(),
    });
  check('create first FEFO batch -> 201', fefoBatch1.status === 201);
  check('create second FEFO batch -> 201', fefoBatch2.status === 201);
  const allocations = await allocateFefo(medicineId, defaultOrgId, 7);
  check(
    'allocateFefo allocates soonest-expiry batch first',
    allocations.length >= 2 &&
      allocations.some((a) => String(a.batchId) === fefoBatch1.body.data._id && a.qty === 5),
  );

  // 5. Full sale return marking sale status as 'refunded'
  const fullReturnRes = await api
    .post('/api/v1/sales/returns')
    .set('Authorization', `Bearer ${cashierToken}`)
    .send({
      saleId: saleRes.body.data._id,
      items: [{ medicineId, batchId, quantity: 2, restock: true }],
      reason: 'Returning all remaining items',
    });
  check('second return completes remaining sale items -> 201', fullReturnRes.status === 201);
  const saleAfterFullReturn = await api.get(`/api/v1/sales/${saleRes.body.data._id}`).set('Authorization', `Bearer ${cashierToken}`);
  check('sale status updated to refunded when fully returned', saleAfterFullReturn.body.data.status === 'refunded');

  // 6. Draft purchase creation and receive later
  const draftPoRes = await api
    .post('/api/v1/purchases')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      supplierId,
      receiveNow: false,
      items: [
        {
          medicineId,
          batchNumber: 'PO-DRAFT-01',
          quantity: 10,
          purchasePrice: 4,
          salePrice: 8,
          expiryDate: new Date(Date.now() + 90 * 86400000).toISOString(),
        },
      ],
    });
  check('create draft purchase -> 201 with status draft', draftPoRes.status === 201 && draftPoRes.body.data.status === 'draft');
  const receiveDraftRes = await api
    .post(`/api/v1/purchases/${draftPoRes.body.data._id}/receive`)
    .set('Authorization', `Bearer ${adminToken}`);
  check('receive draft purchase later -> 200 with status received', receiveDraftRes.status === 200 && receiveDraftRes.body.data.status === 'received');

  // 7. Supplier payment edge cases & idempotency using a dedicated supplier
  const freshSupRes = await api
    .post('/api/v1/suppliers')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Payment Dedicated Supplier', phone: '03001112233', email: 'dedicated@sup.com' });
  check('create dedicated supplier for payment tests -> 201', freshSupRes.status === 201);
  const freshSupId = freshSupRes.body.data._id as string;

  // Receive a PO of 100 for this supplier (20 units * Rs 5 = 100)
  const freshPoRes = await api
    .post('/api/v1/purchases')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      supplierId: freshSupId,
      receiveNow: true,
      items: [
        {
          medicineId,
          batchNumber: 'PO-PAY-01',
          quantity: 20,
          purchasePrice: 5,
          salePrice: 10,
          expiryDate: new Date(Date.now() + 100 * 86400000).toISOString(),
        },
      ],
    });
  check('create and receive PO for dedicated supplier -> 201', freshPoRes.status === 201);

  const supBeforePay = await api.get(`/api/v1/suppliers/${freshSupId}`).set('Authorization', `Bearer ${adminToken}`);
  const supBal = supBeforePay.body.data.outstandingBalance as number;
  check('supplier outstanding balance is exactly 100', supBal === 100, supBal);

  const overPayRes = await api
    .post(`/api/v1/suppliers/${freshSupId}/payments`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amount: 150, method: 'cash' });
  check('payment larger than outstanding balance -> 400', overPayRes.status === 400);

  const supPayIdemKey = `sup-pay-idem-${Date.now()}`;
  const supPay1 = await api
    .post(`/api/v1/suppliers/${freshSupId}/payments`)
    .set('Authorization', `Bearer ${adminToken}`)
    .set('Idempotency-Key', supPayIdemKey)
    .send({ amount: 40, method: 'bank' });
  check('supplier payment with Idempotency-Key -> 201', supPay1.status === 201);
  const supPay2 = await api
    .post(`/api/v1/suppliers/${freshSupId}/payments`)
    .set('Authorization', `Bearer ${adminToken}`)
    .set('Idempotency-Key', supPayIdemKey)
    .send({ amount: 40, method: 'bank' });
  check('replayed supplier payment returns identical payment id', supPay2.body.data.payment._id === supPay1.body.data.payment._id);

  const supPayMismatch = await api
    .post(`/api/v1/suppliers/${freshSupId}/payments`)
    .set('Authorization', `Bearer ${adminToken}`)
    .set('Idempotency-Key', supPayIdemKey)
    .send({ amount: 30, method: 'bank' });
  check('supplier payment idempotency key reused with different payload -> 409', supPayMismatch.status === 409);

  // Exact remaining payment (balance is now 100 - 40 = 60)
  const exactPayRes = await api
    .post(`/api/v1/suppliers/${freshSupId}/payments`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amount: 60, method: 'bank' });
  check('supplier payment of exact remaining balance -> 201 with balance 0', exactPayRes.status === 201 && exactPayRes.body.data.outstandingBalance === 0);

  const zeroBalPayRes = await api
    .post(`/api/v1/suppliers/${freshSupId}/payments`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amount: 10, method: 'bank' });
  check('payment attempt when outstanding balance is 0 -> 400', zeroBalPayRes.status === 400);

  console.log(`\nSmoke suite summary: ${_passed} passed, ${failed} failed (total: ${_passed + failed})`);

  const mongoose = (await import('mongoose')).default;
  await mongoose.disconnect();
  await mongod.stop();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('SMOKE TEST CRASHED:', err);
  process.exit(1);
});
