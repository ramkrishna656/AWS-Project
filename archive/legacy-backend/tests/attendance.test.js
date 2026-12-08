const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Student = require('../src/models/Student');
const Course = require('../src/models/Course');
const Attendance = require('../src/models/Attendance');
const { generateToken } = require('../src/utils/jwt');
require('./setup');

describe('Attendance Module and Duplicate Prevention', () => {
  let adminToken;
  let studentToken;
  let student1;
  let student2;
  let course1;

  beforeEach(async () => {
    const passwordHash = await User.hashPassword('Pass123!');
    const admin = await User.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash, role: 'admin' });
    adminToken = generateToken({ id: admin.id, email: admin.email, role: 'admin', name: admin.name });

    student1 = await Student.create({
      name: 'Student One',
      studentId: 'STU001',
      email: 'student1@campus.edu',
      department: 'Computer Science',
    });

    student2 = await Student.create({
      name: 'Student Two',
      studentId: 'STU002',
      email: 'student2@campus.edu',
      department: 'Computer Science',
    });

    const studentUser = await User.create({
      name: 'Student One User',
      email: student1.email,
      passwordHash,
      role: 'student',
      studentProfile: student1._id,
    });
    studentToken = generateToken({ id: studentUser.id, email: studentUser.email, role: 'student', name: studentUser.name });

    course1 = await Course.create({
      courseCode: 'CS101',
      courseName: 'Intro to CS',
      department: 'Computer Science',
      credits: 4,
    });
  });

  it('should mark attendance successfully', async () => {
    const res = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student: student1.id,
        course: course1.id,
        date: '2026-03-10',
        status: 'Present',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('Present');
  });

  it('should reject duplicate attendance for the same student, course, and date with 409 Conflict', async () => {
    // First record
    await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student: student1.id,
        course: course1.id,
        date: '2026-03-10',
        status: 'Present',
      });

    // Duplicate attempt
    const res = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student: student1.id,
        course: course1.id,
        date: '2026-03-10',
        status: 'Late',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/already been marked/i);
  });

  it('student should only see their own attendance records', async () => {
    // Record for student1
    await Attendance.create({
      student: student1.id,
      course: course1.id,
      date: '2026-03-10',
      status: 'Present',
    });

    // Record for student2
    await Attendance.create({
      student: student2.id,
      course: course1.id,
      date: '2026-03-10',
      status: 'Absent',
    });

    // Query as student1
    const res = await request(app)
      .get('/api/attendance')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].studentId).toBe(student1.id);
  });
});
