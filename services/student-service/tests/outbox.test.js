const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const Student = require('../src/models/Student');
const OutboxEvent = require('../src/models/OutboxEvent');
require('./setup');

const makeToken = (payload) => jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Student Service - Durable Cross-Service Cleanup Outbox', () => {
  let adminToken;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adminToken = makeToken({
      id: new mongoose.Types.ObjectId().toString(),
      email: 'admin@campus.edu',
      role: 'admin',
      name: 'Admin',
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('enqueues 3 durable cleanup events (auth, attendance, course) on student delete and recovers after outage', async () => {
    const stu = await Student.create({
      name: 'Ada',
      studentId: 'STU777',
      email: 'ada777@campus.edu',
      department: 'Computer Science',
    });

    // Attendance fails with 503 while Auth and Course succeed
    global.fetch = jest.fn(async (url) => {
      if (url.includes('/internal/attendance/by-student/')) {
        return { ok: false, status: 503, text: async () => JSON.stringify({ message: 'Down' }) };
      }
      return { ok: true, status: 200, text: async () => JSON.stringify({ success: true }) };
    });

    const delRes = await request(app)
      .delete(`/api/students/${stu.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    const outboxStats = await request(app)
      .get('/internal/outbox')
      .set('X-Internal-Secret', process.env.INTERNAL_SERVICE_SECRET);
    expect(outboxStats.status).toBe(200);
    expect(outboxStats.body.data.summary.completed).toBe(2);
    expect(outboxStats.body.data.summary.pending).toBe(1);

    // Attendance recovers -> force retry succeeds
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true }),
    });

    const retryRes = await request(app)
      .post('/internal/outbox/process?force=true')
      .set('X-Internal-Secret', process.env.INTERNAL_SERVICE_SECRET);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.succeeded).toBe(1);

    const pendingCount = await OutboxEvent.countDocuments({ status: 'pending' });
    expect(pendingCount).toBe(0);
  });
});
