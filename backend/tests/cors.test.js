const request = require('supertest');
const app = require('../src/app');
require('./setup');

describe('CORS Whitelist Policy', () => {
  it('should accept requests from configured FRONTEND_URL origin', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('should reject requests from unauthorized origins', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://unauthorized-site.example.com');

    // CORS middleware either errors or does not set access-control-allow-origin
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
