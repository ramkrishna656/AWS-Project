const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const OutboxEvent = require('../src/models/OutboxEvent');
const { generateToken } = require('../src/utils/jwt');
const { processPendingEvents } = require('../src/services/outboxProcessor');
require('./setup');

describe('Auth Service - Durable Outbox Cleanup & Retries', () => {
  let adminToken;
  let adminUser;
  const originalFetch = global.fetch;

  beforeEach(async () => {
    const passwordHash = await User.hashPassword('Pass123!');
    adminUser = await User.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash, role: 'admin' });
    adminToken = generateToken({ id: adminUser.id, email: adminUser.email, role: 'admin', name: adminUser.name });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('persists pending OutboxEvents when downstream services are unreachable and completes on retry', async () => {
    const passwordHash = await User.hashPassword('Pass123!');
    const targetUser = await User.create({
      name: 'Target Stu',
      email: 'target@campus.edu',
      passwordHash,
      role: 'student',
      studentProfile: new mongoose.Types.ObjectId(),
    });

    // Simulate downstream services being unavailable
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    const delRes = await request(app)
      .delete(`/api/accounts/${targetUser.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    // Events must be durably stored as pending with attempts=2 (initial + 1 client retry)
    const pending = await OutboxEvent.find({ status: 'pending' }).sort({ targetService: 1 });
    expect(pending).toHaveLength(2);
    expect(pending[0].lastError).toMatch(/ECONNREFUSED/);

    // Simulate downstream services recovering
    const recoveredFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true }),
    });
    global.fetch = recoveredFetch;

    const retryRes = await request(app)
      .post('/internal/outbox/process?force=true')
      .set('X-Internal-Secret', process.env.INTERNAL_SERVICE_SECRET);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.processed).toBe(2);
    expect(retryRes.body.data.succeeded).toBe(2);

    const remainingPending = await OutboxEvent.countDocuments({ status: 'pending' });
    const completed = await OutboxEvent.countDocuments({ status: 'completed' });
    expect(remainingPending).toBe(0);
    expect(completed).toBe(2);
  });

  it('marks event as failed (dead-letter) after maxAttempts are exhausted', async () => {
    await OutboxEvent.create({
      eventId: 'evt-max-attempts',
      eventType: 'user.deleted',
      targetService: 'student-service',
      method: 'PATCH',
      path: '/internal/students/unlink-user/123',
      status: 'pending',
      attempts: 9,
      maxAttempts: 10,
      nextRetryAt: new Date(Date.now() - 1000),
    });

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => JSON.stringify({ message: 'Service Unavailable' }),
    });

    const result = await processPendingEvents();
    expect(result.processed).toBe(1);
    expect(result.succeeded).toBe(0);

    const updated = await OutboxEvent.findOne({ eventId: 'evt-max-attempts' });
    expect(updated.status).toBe('failed');
    expect(updated.attempts).toBe(10);
  });
});
