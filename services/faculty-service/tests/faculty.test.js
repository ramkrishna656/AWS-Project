const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const Faculty = require('../src/models/Faculty');
require('./setup');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Faculty Microservice - CRUD, Assignments, RBAC & Internal APIs', () => {
  let adminToken;
  let facultyToken;
  let studentToken;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adminToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'admin@campus.edu', role: 'admin', name: 'Admin' });
    facultyToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'alan@campus.edu', role: 'faculty', name: 'Alan' });
    studentToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'stu@campus.edu', role: 'student', name: 'Student' });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('GET /health returns ok for faculty-service', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('faculty-service');
    expect(res.body.database).toBe('connected');
  });

  it('performs full faculty CRUD and notifies Course/Auth services on deletion', async () => {
    const createRes = await request(app)
      .post('/api/faculty')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Alan Turing',
        employeeId: 'FAC001',
        email: 'alan@campus.edu',
        department: 'Computer Science',
        designation: 'Professor',
      });
    expect(createRes.status).toBe(201);
    const id = createRes.body.data.id;

    const listRes = await request(app)
      .get('/api/faculty?department=Computer+Science&search=Turing')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const updateRes = await request(app)
      .put(`/api/faculty/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ designation: 'Distinguished Professor' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.designation).toBe('Distinguished Professor');

    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => '{"success":true}' });
    global.fetch = fetchMock;

    const delRes = await request(app)
      .delete(`/api/faculty/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retrieves faculty course assignments via Course Service internal API', async () => {
    const fac = await Faculty.create({
      name: 'Dr. Hopper',
      employeeId: 'FAC002',
      email: 'hopper@campus.edu',
      department: 'Computer Science',
    });

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true, data: [{ id: 'c1', courseCode: 'CS201', courseName: 'DSA' }] }),
    });

    const res = await request(app)
      .get(`/api/faculty/${fac.id}/assignments`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.assignedCourses).toHaveLength(1);
    expect(res.body.data.assignedCourses[0].courseCode).toBe('CS201');
  });

  it('enforces RBAC: students cannot view faculty list; faculty cannot create faculty', async () => {
    const stuGet = await request(app).get('/api/faculty').set('Authorization', `Bearer ${studentToken}`);
    expect(stuGet.status).toBe(403);

    const facCreate = await request(app)
      .post('/api/faculty')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ name: 'X', employeeId: 'F9', email: 'f9@campus.edu', department: 'CS' });
    expect(facCreate.status).toBe(403);
  });
});
