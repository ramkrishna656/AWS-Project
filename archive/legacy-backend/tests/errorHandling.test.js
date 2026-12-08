const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { generateToken } = require('../src/utils/jwt');
require('./setup');

describe('Error Handling Middleware', () => {
  let adminToken;

  beforeEach(async () => {
    const passwordHash = await User.hashPassword('Pass123!');
    const admin = await User.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash, role: 'admin' });
    adminToken = generateToken({ id: admin.id, email: admin.email, role: 'admin', name: admin.name });
  });

  it('should return 400 for malformed MongoDB ObjectId', async () => {
    const res = await request(app)
      .get('/api/students/invalid-object-id-123')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/invalid ID format/i);
  });

  it('should return 404 for undefined endpoints', async () => {
    const res = await request(app).get('/api/non-existent-resource-endpoint');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Route not found/i);
  });

  it('should return 400 with validation details when request body is invalid', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        // Missing name, studentId, email, department
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });
});
