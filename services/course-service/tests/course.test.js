const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const Course = require('../src/models/Course');
require('./setup');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Course Microservice - CRUD, Faculty Assignment, Enrollments & Internal APIs', () => {
  let adminToken;
  let facultyToken;
  let studentToken;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adminToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'admin@campus.edu', role: 'admin', name: 'Admin' });
    facultyToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'fac@campus.edu', role: 'faculty', name: 'Faculty' });
    studentToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'stu@campus.edu', role: 'student', name: 'Student' });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('GET /health returns ok for course-service', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('course-service');
  });

  it('creates, enriches faculty, updates, enrolls students, and deletes courses', async () => {
    const facultyId = new mongoose.Types.ObjectId().toString();
    const studentId = new mongoose.Types.ObjectId().toString();

    global.fetch = jest.fn(async (url) => {
      if (url.includes(`/internal/faculty/${facultyId}`)) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: { id: facultyId, name: 'Dr. Turing', employeeId: 'FAC001', email: 'turing@campus.edu', department: 'CS' } }) };
      }
      if (url.includes('/internal/faculty/batch')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: [{ id: facultyId, name: 'Dr. Turing', employeeId: 'FAC001', email: 'turing@campus.edu', department: 'CS' }] }) };
      }
      if (url.includes(`/internal/students/${studentId}`)) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: { id: studentId, name: 'Ada' } }) };
      }
      if (url.includes('/internal/students/batch')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: [{ id: studentId, name: 'Ada', studentId: 'STU101' }] }) };
      }
      return { ok: true, status: 200, text: async () => JSON.stringify({ success: true }) };
    });

    const createRes = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'CS101',
        name: 'Intro to CS',
        department: 'Computer Science',
        credits: 4,
        facultyId,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.code).toBe('CS101');
    expect(createRes.body.data.assignedFaculty.name).toBe('Dr. Turing');
    const courseId = createRes.body.data.id;

    // Enroll student
    const enrollRes = await request(app)
      .post(`/api/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ studentId });
    expect(enrollRes.status).toBe(200);
    expect(enrollRes.body.data.enrolledCount).toBe(1);

    const enrollments = await request(app)
      .get(`/api/courses/${courseId}/enrollments`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(enrollments.status).toBe(200);
    expect(enrollments.body.data.students[0].name).toBe('Ada');

    // Unenroll
    const unenrollRes = await request(app)
      .delete(`/api/courses/${courseId}/enroll/${studentId}`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(unenrollRes.status).toBe(200);
    expect(unenrollRes.body.data.enrolledCount).toBe(0);

    // Delete notifies attendance-service
    const delRes = await request(app)
      .delete(`/api/courses/${courseId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });

  it('prevents non-admins from creating courses and rejects duplicate courseCode with 409', async () => {
    const stuCreate = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ code: 'CS999', name: 'Test', department: 'CS', credits: 3 });
    expect(stuCreate.status).toBe(403);

    await Course.create({ courseCode: 'CS101', courseName: 'Intro', department: 'CS', credits: 3 });
    const dup = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'CS101', name: 'Dup', department: 'CS', credits: 3 });
    expect(dup.status).toBe(409);
  });
});
