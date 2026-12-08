const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
require('./setup');

describe('Auth Service - Health & Authentication', () => {
  it('GET /health returns 200 with service name and connected database', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('service', 'auth-service');
    expect(res.body).toHaveProperty('database', 'connected');
  });

  it('GET /api/auth/setup-status returns needsSetup=true initially', async () => {
    const res = await request(app).get('/api/auth/setup-status');
    expect(res.status).toBe(200);
    expect(res.body.data.needsSetup).toBe(true);
  });

  it('POST /api/auth/setup creates initial admin and prevents duplicate setup', async () => {
    const first = await request(app)
      .post('/api/auth/setup')
      .send({ fullName: 'Super Admin', email: 'admin@campus.edu', password: 'Password123!' });
    expect(first.status).toBe(201);
    expect(first.body.data.user.role).toBe('admin');
    expect(first.body.data).toHaveProperty('token');

    const second = await request(app)
      .post('/api/auth/setup')
      .send({ fullName: 'Admin 2', email: 'admin2@campus.edu', password: 'Password123!' });
    expect(second.status).toBe(400);
    expect(second.body.message).toMatch(/already completed/i);
  });

  it('POST /api/auth/login validates credentials and returns JWT', async () => {
    const passwordHash = await User.hashPassword('Secret123');
    await User.create({ name: 'Faculty', email: 'fac@campus.edu', passwordHash, role: 'faculty' });

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'fac@campus.edu', password: 'Secret123' });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toHaveProperty('token');
    expect(ok.body.data.user.role).toBe('faculty');

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'fac@campus.edu', password: 'Wrong' });
    expect(bad.status).toBe(401);
  });

  it('GET /api/auth/me and POST /api/auth/verify validate Bearer tokens', async () => {
    const passwordHash = await User.hashPassword('Secret123');
    const user = await User.create({ name: 'Me', email: 'me@campus.edu', passwordHash, role: 'student' });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'me@campus.edu', password: 'Secret123' });
    const token = loginRes.body.data.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.id).toBe(user.id);

    const verifyRes = await request(app)
      .post('/api/auth/verify')
      .send({ token });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.valid).toBe(true);
    expect(verifyRes.body.data.user.role).toBe('student');

    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);
  });
});
