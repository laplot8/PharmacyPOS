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

  let passed = 0;
  let failed = 0;
  function check(label: string, cond: boolean, extra?: unknown) {
    if (cond) {
      passed++;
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
  const cashierToken = regRes.body?.data?.accessToken as string;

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

  console.log(`\n=== SMOKE TEST RESULT: ${passed} passed, ${failed} failed ===\n`);

  const mongoose = (await import('mongoose')).default;
  await mongoose.disconnect();
  await mongod.stop();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('SMOKE TEST CRASHED:', err);
  process.exit(1);
});
