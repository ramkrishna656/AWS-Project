const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Student = require('../src/models/Student');
const Course = require('../src/models/Course');
const { generateToken } = require('../src/utils/jwt');
require('./setup');

describe('Role-Based Access Control (RBAC)', () => {
  let adminToken;
  let facultyToken;
  let studentToken;

  beforeEach(async () => {
    const passwordHash = await User.hashPassword('Pass123!');

    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@campus.edu',
      passwordHash,
      role: 'admin',
    });

    const faculty = await User.create({
      name: 'Faculty User',
      email: 'faculty@campus.edu',
      passwordHash,
      role: 'faculty',
    });

    const student = await User.create({
      name: 'Student User',
      email: 'student@campus.edu',
      passwordHash,
      role: 'student',
    });

    adminToken = generateToken({ id: admin.id, email: admin.email, role: 'admin', name: admin.name });
    facultyToken = generateToken({ id: faculty.id, email: faculty.email, role: 'faculty', name: faculty.name });
    studentToken = generateToken({ id: student.id, email: student.email, role: 'student', name: student.name });
  });

  it('Student role should receive 403 Forbidden when creating a student', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        name: 'New Student',
        studentId: 'STU999',
        email: 'newstudent@campus.edu',
        department: 'Computer Science',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/forbidden/i);
  });

  it('Faculty role should receive 403 Forbidden when creating a student', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        name: 'New Student',
        studentId: 'STU999',
        email: 'newstudent@campus.edu',
        department: 'Computer Science',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('Admin role should successfully create a student', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'New Student',
        studentId: 'STU999',
        email: 'newstudent@campus.edu',
        department: 'Computer Science',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('studentId', 'STU999');
  });

  it('Student role should receive 403 Forbidden when marking attendance', async () => {
    const studentDoc = await Student.create({
      name: 'S1',
      studentId: 'S001',
      email: 's1@campus.edu',
      department: 'CS',
    });
    const courseDoc = await Course.create({
      courseCode: 'CS100',
      courseName: 'Intro',
      department: 'CS',
      credits: 3,
    });

    const res = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        student: studentDoc.id,
        course: courseDoc.id,
        date: '2026-03-01',
        status: 'Present',
      });

    expect(res.status).toBe(403);
  });

  it('Faculty role should be permitted to mark attendance', async () => {
    const studentDoc = await Student.create({
      name: 'S2',
      studentId: 'S002',
      email: 's2@campus.edu',
      department: 'CS',
    });
    const courseDoc = await Course.create({
      courseCode: 'CS200',
      courseName: 'Advanced',
      department: 'CS',
      credits: 3,
    });

    const res = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        student: studentDoc.id,
        course: courseDoc.id,
        date: '2026-03-01',
        status: 'Present',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });
});
