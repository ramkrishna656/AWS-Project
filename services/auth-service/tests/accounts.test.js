const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const { generateToken } = require('../src/utils/jwt');
require('./setup');

describe('Auth Service - Accounts, RBAC & Internal APIs', () => {
  let adminToken;
  let studentToken;
  let adminUser;
  const originalFetch = global.fetch;

  beforeEach(async () => {
    const passwordHash = await User.hashPassword('Pass123!');
    adminUser = await User.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash, role: 'admin' });
    const student = await User.create({ name: 'Stu', email: 'stu@campus.edu', passwordHash, role: 'student' });
    adminToken = generateToken({ id: adminUser.id, email: adminUser.email, role: 'admin', name: adminUser.name });
    studentToken = generateToken({ id: student.id, email: student.email, role: 'student', name: student.name });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('Admin can create another admin account and list/delete accounts; student is forbidden', async () => {
    const forbidden = await request(app)
      .get('/api/accounts')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fullName: 'Second Admin', email: 'admin2@campus.edu', password: 'Password123', role: 'admin' });
    expect(created.status).toBe(201);
    const newId = created.body.data.id;

    const list = await request(app)
      .get('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(3);

    const selfDel = await request(app)
      .delete(`/api/accounts/${adminUser.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(selfDel.status).toBe(400);

    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => '{"success":true}' });
    const del = await request(app)
      .delete(`/api/accounts/${newId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
  });

  it('Admin creating a student login validates and links via Student Service API', async () => {
    const studentRecordId = new mongoose.Types.ObjectId().toString();
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ success: true, data: { id: studentRecordId, name: 'Ada' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ success: true }),
      });
    global.fetch = fetchMock;

    const res = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Ada Lovelace',
        email: 'ada@campus.edu',
        password: 'Password123',
        role: 'student',
        recordId: studentRecordId,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.studentProfile).toBe(studentRecordId);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain(`/internal/students/${studentRecordId}`);
    expect(fetchMock.mock.calls[1][0]).toContain(`/internal/students/${studentRecordId}/link-user`);
  });

  it('PUT /api/accounts/profile updates own profile', async () => {
    const res = await request(app)
      .put('/api/accounts/profile')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ name: 'Updated Stu', phone: '555-9999' });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Updated Stu');
    expect(res.body.data.phone).toBe('555-9999');
  });

  it('Internal endpoints require valid X-Internal-Secret', async () => {
    const noSecret = await request(app).get(`/internal/users/${adminUser.id}`);
    expect(noSecret.status).toBe(401);

    const badSecret = await request(app)
      .get(`/internal/users/${adminUser.id}`)
      .set('X-Internal-Secret', 'wrong');
    expect(badSecret.status).toBe(403);

    const ok = await request(app)
      .get(`/internal/users/${adminUser.id}`)
      .set('X-Internal-Secret', process.env.INTERNAL_SERVICE_SECRET);
    expect(ok.status).toBe(200);
    expect(ok.body.data.email).toBe('admin@campus.edu');
  });
});
