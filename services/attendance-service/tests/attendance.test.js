const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const Attendance = require('../src/models/Attendance');
require('./setup');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Attendance Microservice - Marking, Duplicate Prevention, Scoping, Percentages & Reports', () => {
  let adminToken;
  let facultyToken;
  let studentToken;
  let student1Id;
  let student2Id;
  let course1Id;
  const originalFetch = global.fetch;

  beforeEach(() => {
    student1Id = new mongoose.Types.ObjectId().toString();
    student2Id = new mongoose.Types.ObjectId().toString();
    course1Id = new mongoose.Types.ObjectId().toString();

    adminToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'admin@campus.edu', role: 'admin', name: 'Admin' });
    facultyToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'fac@campus.edu', role: 'faculty', name: 'Faculty' });
    studentToken = makeToken({
      id: new mongoose.Types.ObjectId().toString(),
      email: 's1@campus.edu',
      role: 'student',
      name: 'Student One',
      studentProfile: student1Id,
    });

    global.fetch = jest.fn(async (url) => {
      if (url.includes(`/internal/students/${student1Id}`)) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: { id: student1Id, name: 'Student One' } }) };
      }
      if (url.includes(`/internal/courses/${course1Id}`)) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: { id: course1Id, code: 'CS101', name: 'Intro CS' } }) };
      }
      if (url.includes('/internal/students/batch')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: [{ id: student1Id, name: 'Student One' }] }) };
      }
      if (url.includes('/internal/courses/batch')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: [{ id: course1Id, code: 'CS101', name: 'Intro CS' }] }) };
      }
      return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: null }) };
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('GET /health returns ok for attendance-service', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('attendance-service');
  });

  it('marks attendance and prevents duplicate student+course+date with 409', async () => {
    const first = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ studentId: student1Id, courseId: course1Id, date: '2026-03-10', status: 'Present' });
    expect(first.status).toBe(201);
    expect(first.body.data.studentId).toBe(student1Id);
    expect(first.body.data.courseId).toBe(course1Id);

    const dup = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ student: student1Id, course: course1Id, date: '2026-03-10', status: 'Late' });
    expect(dup.status).toBe(409);
  });

  it('scopes student read access to their own records and blocks student writes', async () => {
    await Attendance.create({ student: student1Id, course: course1Id, date: '2026-03-10', status: 'Present' });
    await Attendance.create({ student: student2Id, course: course1Id, date: '2026-03-10', status: 'Absent' });

    const stuGet = await request(app).get('/api/attendance').set('Authorization', `Bearer ${studentToken}`);
    expect(stuGet.status).toBe(200);
    expect(stuGet.body.data).toHaveLength(1);
    expect(stuGet.body.data[0].studentId).toBe(student1Id);

    const stuPost = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ studentId: student1Id, courseId: course1Id, date: '2026-03-11', status: 'Present' });
    expect(stuPost.status).toBe(403);
  });

  it('calculates attendance percentages and generates course reports', async () => {
    await Attendance.insertMany([
      { student: student1Id, course: course1Id, date: '2026-03-01', status: 'Present' },
      { student: student1Id, course: course1Id, date: '2026-03-02', status: 'Late' },
      { student: student1Id, course: course1Id, date: '2026-03-03', status: 'Absent' },
      { student: student1Id, course: course1Id, date: '2026-03-04', status: 'Present' },
    ]);

    const pct = await request(app).get('/api/attendance/percentage').set('Authorization', `Bearer ${studentToken}`);
    expect(pct.status).toBe(200);
    expect(pct.body.data.percentage).toBe(63);

    const report = await request(app).get('/api/attendance/reports').set('Authorization', `Bearer ${facultyToken}`);
    expect(report.status).toBe(200);
    expect(report.body.data.totalRecords).toBe(4);
    expect(report.body.data.byCourse[0].courseCode).toBe('CS101');
  });
});
