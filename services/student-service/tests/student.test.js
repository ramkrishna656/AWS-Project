const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const Student = require('../src/models/Student');
require('./setup');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Student Microservice - CRUD, RBAC, Filtering & Internal APIs', () => {
  let adminToken;
  let facultyToken;
  let studentToken;
  let studentUserId;
  const originalFetch = global.fetch;

  beforeEach(() => {
    studentUserId = new mongoose.Types.ObjectId().toString();
    adminToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'admin@campus.edu', role: 'admin', name: 'Admin' });
    facultyToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'fac@campus.edu', role: 'faculty', name: 'Faculty' });
    studentToken = makeToken({ id: studentUserId, email: 'ada@campus.edu', role: 'student', name: 'Ada' });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('GET /health returns ok for student-service', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('student-service');
    expect(res.body.database).toBe('connected');
  });

  it('creates, retrieves, updates, and deletes a student with rollNo alias and notifies sibling services', async () => {
    const createRes = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Grace Hopper',
        rollNo: 'STU555',
        email: 'grace@campus.edu',
        department: 'Computer Science',
        year: '2',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.rollNo).toBe('STU555');
    const id = createRes.body.data.id;

    const getRes = await request(app)
      .get(`/api/students/${id}`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.name).toBe('Grace Hopper');

    const updateRes = await request(app)
      .put(`/api/students/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Admiral Grace', semester: 5 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Admiral Grace');

    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => '{"success":true}' });
    global.fetch = fetchMock;

    const delRes = await request(app)
      .delete(`/api/students/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('enforces RBAC: student and faculty cannot create students; student cannot list all students', async () => {
    const stuList = await request(app).get('/api/students').set('Authorization', `Bearer ${studentToken}`);
    expect(stuList.status).toBe(403);

    const facCreate = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ name: 'X', studentId: 'S1', email: 'x@campus.edu', department: 'CS' });
    expect(facCreate.status).toBe(403);
  });

  it('rejects duplicate studentId with 409 and filters by department/search', async () => {
    await Student.insertMany([
      { name: 'Alice Bob', studentId: 'S1', email: 'alice@campus.edu', department: 'Computer Science' },
      { name: 'Alice Eve', studentId: 'S2', email: 'eve@campus.edu', department: 'Electronics' },
    ]);

    const dup = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Dup', studentId: 'S1', email: 'dup@campus.edu', department: 'Electronics' });
    expect(dup.status).toBe(409);

    const filtered = await request(app)
      .get('/api/students?department=Electronics&search=Alice')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.length).toBe(1);
    expect(filtered.body.data[0].name).toBe('Alice Eve');
  });

  it('supports student self-profile lookup/update and internal stats summary', async () => {
    const stu = await Student.create({
      name: 'Ada Lovelace',
      studentId: 'STU101',
      email: 'ada@campus.edu',
      department: 'Computer Science',
      user: studentUserId,
    });

    const myRes = await request(app)
      .get('/api/students/profile/me')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.data.id).toBe(stu.id);

    const patchRes = await request(app)
      .put('/api/students/profile/me')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ phone: '+1 555-8888' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.phone).toBe('+1 555-8888');

    const statsRes = await request(app)
      .get('/internal/students/stats')
      .set('X-Internal-Secret', process.env.INTERNAL_SERVICE_SECRET);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalStudents).toBe(1);
    expect(statsRes.body.data.enrollmentByDepartment[0]).toEqual({ dept: 'Computer Science', students: 1 });
  });
});
