const request = require('supertest');
const app = require('../src/app');
require('./setup');

describe('Health Check API', () => {
  it('GET /api/health should return 200 with status ok and connected database', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('database', 'connected');
    expect(res.body).toHaveProperty('uptime');
    expect(res.body).toHaveProperty('timestamp');
  });

  it('GET / should return 200 with server status', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('name', 'Smart Campus Management API');
    expect(res.body).toHaveProperty('status', 'running');
  });
});
