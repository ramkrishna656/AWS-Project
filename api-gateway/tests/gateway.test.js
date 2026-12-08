const http = require('http');
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_32_characters_long_min';

const app = require('../src/app');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

function startMockServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        handler(req, res, body);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

describe('API Gateway - Routing, Auth, CORS, Error Handling & Health Aggregation', () => {
  let mockServers = [];

  afterEach(async () => {
    await Promise.all(
      mockServers.map(
        (s) => new Promise((resolve) => s.close(() => resolve()))
      )
    );
    mockServers = [];
  });

  it('GET /health and GET /api/health return 200 ok', async () => {
    const r1 = await request(app).get('/health');
    expect(r1.status).toBe(200);
    expect(r1.body.service).toBe('api-gateway');

    const r2 = await request(app).get('/api/health');
    expect(r2.status).toBe(200);
    expect(r2.body.status).toBe('ok');
  });

  it('enforces CORS whitelist', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.status).toBe(200);
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const bad = await request(app)
      .get('/api/health')
      .set('Origin', 'http://evil.example.com');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('blocks /internal/* routes with 403 and rejects unauthenticated protected requests with 401', async () => {
    const internalRes = await request(app).get('/internal/students/123');
    expect(internalRes.status).toBe(403);

    const noToken = await request(app).get('/api/students');
    expect(noToken.status).toBe(401);
  });

  it('routes public auth & protected service requests, strips spoofed headers, and forwards user context', async () => {
    const received = [];
    const mockAuth = await startMockServer((req, res, body) => {
      received.push({ service: 'auth', url: req.url, headers: req.headers, body });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: { route: req.url, ok: true } }));
    });
    const mockStudent = await startMockServer((req, res) => {
      received.push({ service: 'student', url: req.url, headers: req.headers });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: [{ id: 's1' }] }));
    });
    mockServers.push(mockAuth.server, mockStudent.server);

    process.env.AUTH_SERVICE_URL = mockAuth.url;
    process.env.STUDENT_SERVICE_URL = mockStudent.url;

    // Public login bypasses gateway JWT gate
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@campus.edu', password: 'secret' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers['x-upstream-service']).toBe('auth-service');

    // Protected student request validates JWT and forwards trusted x-user-* headers
    const token = makeToken({ id: 'u1', email: 'admin@campus.edu', role: 'admin', name: 'Admin' });
    const stuRes = await request(app)
      .get('/api/students?department=CS')
      .set('Authorization', `Bearer ${token}`)
      .set('x-internal-secret', 'spoofed-secret')
      .set('x-user-role', 'spoofed-role');

    expect(stuRes.status).toBe(200);
    expect(stuRes.headers['x-upstream-service']).toBe('student-service');
    const lastCall = received.find((r) => r.service === 'student');
    expect(lastCall.url).toBe('/api/students?department=CS');
    expect(lastCall.headers['x-user-id']).toBe('u1');
    expect(lastCall.headers['x-user-role']).toBe('admin');
    expect(lastCall.headers['x-gateway-verified']).toBe('true');
    expect(lastCall.headers['x-internal-secret']).toBeUndefined();

    const accountCreate = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Campus User', email: 'campus@example.edu', password: 'Temporary123!' });
    expect(accountCreate.status).toBe(200);
    const profileUpdate = await request(app)
      .put('/api/accounts/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Admin' });
    expect(profileUpdate.status).toBe(200);
    expect(received.some((call) => call.service === 'auth' && call.url === '/api/accounts')).toBe(true);
    expect(received.some((call) => call.service === 'auth' && call.url === '/api/accounts/profile')).toBe(true);
  });

  it('returns 502 when a downstream microservice is unavailable', async () => {
    process.env.COURSE_SERVICE_URL = 'http://127.0.0.1:59999';
    const token = makeToken({ id: 'u1', email: 'admin@campus.edu', role: 'admin', name: 'Admin' });

    const res = await request(app)
      .get('/api/courses')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(502);
    expect(res.body.success).toBe(false);
    expect(res.body.service).toBe('course-service');
  });

  it('GET /api/health/services aggregates health from all 7 microservices', async () => {
    const healthyMock = await startMockServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
    });
    mockServers.push(healthyMock.server);

    process.env.AUTH_SERVICE_URL = healthyMock.url;
    process.env.STUDENT_SERVICE_URL = healthyMock.url;
    process.env.FACULTY_SERVICE_URL = healthyMock.url;
    process.env.COURSE_SERVICE_URL = healthyMock.url;
    process.env.ATTENDANCE_SERVICE_URL = healthyMock.url;
    process.env.ANNOUNCEMENT_SERVICE_URL = healthyMock.url;
    process.env.DASHBOARD_SERVICE_URL = healthyMock.url;

    const res = await request(app).get('/api/health/services');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.services).toHaveLength(7);
  });

  it('GET /readyz fails when any required downstream service is not ready', async () => {
    const unhealthyMock = await startMockServer((req, res) => {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'not_ready' }));
    });
    mockServers.push(unhealthyMock.server);

    for (const name of ['AUTH', 'STUDENT', 'FACULTY', 'COURSE', 'ATTENDANCE', 'ANNOUNCEMENT', 'DASHBOARD']) {
      process.env[`${name}_SERVICE_URL`] = unhealthyMock.url;
    }

    const res = await request(app).get('/readyz');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.services).toHaveLength(7);
    expect(res.body.services.every((service) => service.status === 'degraded')).toBe(true);
  });
});
