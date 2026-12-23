const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);
process.env.NODE_ENV = 'test';

jest.mock('express-rate-limit', () => {
  return () => (req, res, next) => next();
});

jest.mock('../services/overpassService', () => ({
  queryPharmacies: jest.fn().mockResolvedValue([]),
  queryNearbyCached: jest.fn().mockResolvedValue([]),
  getElementById: jest.fn().mockResolvedValue(null)
}));

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    verify: jest.fn((cb) => cb(null, true)),
    sendMail: jest.fn().mockResolvedValue({ messageId: 'mock-id' })
  }))
}));

const app = require('../server');
const User = require('../models/User');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const Stock = require('../models/Stock');
const Reservation = require('../models/Reservation');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([
    User.createIndexes(),
    Pharmacy.createIndexes(),
    Medicine.createIndexes(),
    Stock.createIndexes(),
    Reservation.createIndexes()
  ]);
});

afterEach(async () => {
  await Promise.all([
    Reservation.deleteMany({}),
    Stock.deleteMany({}),
    Medicine.deleteMany({}),
    Pharmacy.deleteMany({}),
    User.deleteMany({})
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Security & Correctness Regression Suite (P0/P1)', () => {
  test('blocks self-registration as admin via role or userType', async () => {
    const resRole = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Attacker',
        email: 'attacker1@example.com',
        password: 'Password@123',
        phone: '9000000001',
        role: 'admin'
      });
    expect(resRole.statusCode).toBe(400);
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);

    const resUserType = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Attacker Two',
        email: 'attacker2@example.com',
        password: 'Password@123',
        phone: '9000000002',
        userType: 'admin'
      });
    expect(resUserType.statusCode).toBe(400);
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);

    const resQuick = await request(app)
      .post('/api/auth/quick-register')
      .send({
        fullName: 'Attacker Three',
        email: 'attacker3@example.com',
        password: 'Password@123',
        phone: '9000000003',
        userType: 'admin'
      });
    expect(resQuick.statusCode).toBe(400);
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);
  });

  test('guards /api/auth/test-email behind authentication and admin role', async () => {
    const unauth = await request(app)
      .post('/api/auth/test-email')
      .send({ to: 'test@example.com' });
    expect(unauth.statusCode).toBe(401);

    const reg = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Regular User',
        email: 'regular@example.com',
        password: 'Password@123',
        phone: '9000000010',
        role: 'customer'
      });
    const token = reg.body.token;
    const forbidden = await request(app)
      .post('/api/auth/test-email')
      .set('Authorization', `Bearer ${token}`)
      .send({ to: 'test@example.com' });
    expect(forbidden.statusCode).toBe(403);
  });

  test('locks account after 5 failed login attempts and returns 423 even for correct password', async () => {
    await User.create({
      fullName: 'Lockout User',
      email: 'lockout@example.com',
      password: 'Password@123',
      phone: '9000000020',
      role: 'customer'
    });

    for (let i = 0; i < 5; i++) {
      const fail = await request(app)
        .post('/api/auth/login')
        .send({ email: 'lockout@example.com', password: 'WrongPassword@1' });
      expect(fail.statusCode).toBe(401);
    }

    const locked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'lockout@example.com', password: 'Password@123' });
    expect(locked.statusCode).toBe(423);
  });

  test('returns 400 for invalid ObjectIds on :id routes', async () => {
    const userReg = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Id Tester',
        email: 'idtester@example.com',
        password: 'Password@123',
        phone: '9000000030',
        role: 'pharmacy'
      });
    const token = userReg.body.token;

    const detail = await request(app).get('/api/pharmacies/not-an-objectid/detail');
    expect(detail.statusCode).toBe(400);

    const cancel = await request(app)
      .patch('/api/reservations/not-an-objectid/cancel')
      .set('Authorization', `Bearer ${token}`);
    expect(cancel.statusCode).toBe(400);

    const stock = await request(app)
      .get('/api/pharmacies/not-an-objectid/stock')
      .set('Authorization', `Bearer ${token}`);
    expect(stock.statusCode).toBe(400);

    const reservation = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pharmacyId: new mongoose.Types.ObjectId().toString(),
        medicineId: 'not-an-objectid',
        quantity: 1
      });
    expect(reservation.statusCode).toBe(400);
  });

  test('escapes regex metacharacters safely in pharmacy medicine search', async () => {
    const res = await request(app)
      .get('/api/pharmacies/search-unified')
      .query({ lat: 12.9716, lon: 77.5946, medicine: '[unclosed(regex+*' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.results).toEqual([]);
  });

  test('/api/stats counts verified Pharmacy documents rather than User flags', async () => {
    const owner = await User.create({
      fullName: 'Stats Owner',
      email: 'stats.owner@example.health',
      password: 'Password@123',
      phone: '9000000040',
      role: 'pharmacy'
    });
    await Pharmacy.create({
      name: 'Verified Stats Pharmacy',
      owner: owner._id,
      verified: 'manual',
      location: { type: 'Point', coordinates: [77.59, 12.97] }
    });
    await Pharmacy.create({
      name: 'Pending Stats Pharmacy',
      verified: 'unverified',
      location: { type: 'Point', coordinates: [77.6, 12.98] }
    });

    const res = await request(app).get('/api/stats');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.pharmacies).toBe(1);
  });

  test('ownerDashboard reports true lowStockCount (>5) and reserved quantity instead of stock quantity', async () => {
    const owner = await User.create({
      fullName: 'Dash Owner',
      email: 'dash.owner@example.com',
      password: 'Password@123',
      phone: '9000000050',
      role: 'pharmacy'
    });
    const customer = await User.create({
      fullName: 'Dash Customer',
      email: 'dash.customer@example.com',
      password: 'Password@123',
      phone: '9000000051',
      role: 'customer'
    });
    const pharmacy = await Pharmacy.create({
      name: 'Dash Pharmacy',
      owner: owner._id,
      verified: 'manual',
      location: { type: 'Point', coordinates: [77.59, 12.97] }
    });

    const stocks = [];
    for (let i = 1; i <= 7; i++) {
      stocks.push(await Stock.create({
        pharmacy: pharmacy._id,
        medicineName: `LowMed ${i}`,
        quantity: 3,
        unit: 'pack',
        unitPrice: 10
      }));
    }
    const bigStock = await Stock.create({
      pharmacy: pharmacy._id,
      medicineName: 'BigMed',
      quantity: 42,
      unit: 'tabs',
      unitPrice: 15
    });

    await Reservation.create({
      user: customer._id,
      stock: bigStock._id,
      quantity: 2,
      status: 'pending',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: owner.email, password: 'Password@123' });
    const dash = await request(app)
      .get('/api/pharmacies/mine/dashboard')
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(dash.statusCode).toBe(200);
    expect(dash.body.data.analytics.lowStockCount).toBe(7);
    expect(dash.body.data.reservations.recent[0].item.quantity).toBe(2);
    expect(dash.body.data.reservations.recent[0].item.remainingStock).toBe(42);
  });

  test('upsertStock rejects negative unitPrice', async () => {
    const owner = await User.create({
      fullName: 'Price Owner',
      email: 'price.owner@example.com',
      password: 'Password@123',
      phone: '9000000060',
      role: 'pharmacy'
    });
    const pharmacy = await Pharmacy.create({
      name: 'Price Pharmacy',
      owner: owner._id,
      verified: 'manual',
      location: { type: 'Point', coordinates: [77.59, 12.97] }
    });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: owner.email, password: 'Password@123' });

    const res = await request(app)
      .post(`/api/pharmacies/${pharmacy._id}/stock`)
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({ medicineName: 'TestMed', quantity: 10, unitPrice: -5 });
    expect(res.statusCode).toBe(400);
  });

  test('forgotPassword returns identical response for missing and inactive accounts', async () => {
    await User.create({
      fullName: 'Inactive User',
      email: 'inactive@example.com',
      password: 'Password@123',
      phone: '9000000070',
      role: 'customer',
      isActive: false
    });

    const missing = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'doesnotexist@example.com' });
    const inactive = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'inactive@example.com' });

    expect(missing.statusCode).toBe(200);
    expect(inactive.statusCode).toBe(200);
    expect(missing.body.message).toBe(inactive.body.message);
  });

  test('authenticated request does not overwrite user.lastLogin', async () => {
    const user = await User.create({
      fullName: 'Read Only Auth',
      email: 'readonly.auth@example.com',
      password: 'Password@123',
      phone: '9000000080',
      role: 'customer'
    });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Password@123' });
    const afterLogin = await User.findById(user._id).lean();
    expect(afterLogin.lastLogin).toBeTruthy();

    await new Promise(resolve => setTimeout(resolve, 25));
    const profile = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(profile.statusCode).toBe(200);

    const afterProfile = await User.findById(user._id).lean();
    expect(new Date(afterProfile.lastLogin).getTime()).toBe(new Date(afterLogin.lastLogin).getTime());
  });
});
