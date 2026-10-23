const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
require('./setup');

describe('Authentication API', () => {
  it('GET /api/auth/setup-status should return needsSetup=true initially', async () => {
    const res = await request(app).get('/api/auth/setup-status');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.needsSetup).toBe(true);
  });

  it('POST /api/auth/setup should successfully create initial administrator', async () => {
    const res = await request(app)
      .post('/api/auth/setup')
      .send({
        fullName: 'Super Admin',
        email: 'admin@campus.edu',
        password: 'Password123!',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toHaveProperty('email', 'admin@campus.edu');
    expect(res.body.data.user).toHaveProperty('role', 'admin');
    expect(res.body.data).toHaveProperty('token');
  });

  it('POST /api/auth/setup should prevent second administrator creation', async () => {
    // First admin
    await request(app)
      .post('/api/auth/setup')
      .send({
        fullName: 'Admin 1',
        email: 'admin1@campus.edu',
        password: 'Password123!',
      });

    // Attempt second setup
    const res = await request(app)
      .post('/api/auth/setup')
      .send({
        fullName: 'Admin 2',
        email: 'admin2@campus.edu',
        password: 'Password123!',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/already completed/i);
  });

  it('POST /api/auth/login should authenticate valid credentials', async () => {
    const passwordHash = await User.hashPassword('Secret123');
    await User.create({
      name: 'Test Faculty',
      email: 'faculty@campus.edu',
      passwordHash,
      role: 'faculty',
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'faculty@campus.edu',
        password: 'Secret123',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data.user).toHaveProperty('role', 'faculty');
  });

  it('POST /api/auth/login should reject incorrect password with 401', async () => {
    const passwordHash = await User.hashPassword('Secret123');
    await User.create({
      name: 'Test Student',
      email: 'student@campus.edu',
      passwordHash,
      role: 'student',
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'student@campus.edu',
        password: 'WrongPassword',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/auth/me should return current user profile with valid token', async () => {
    const passwordHash = await User.hashPassword('Secret123');
    const user = await User.create({
      name: 'Current User',
      email: 'me@campus.edu',
      passwordHash,
      role: 'faculty',
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'me@campus.edu',
        password: 'Secret123',
      });

    const token = loginRes.body.data.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data).toHaveProperty('id', user.id);
    expect(meRes.body.data).toHaveProperty('email', 'me@campus.edu');
  });

  it('GET /api/auth/me should return 401 if token is missing', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});
