const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Student = require('../src/models/Student');
const { generateToken } = require('../src/utils/jwt');
require('./setup');

describe('Student Module CRUD and Filtering', () => {
  let adminToken;

  beforeEach(async () => {
    const passwordHash = await User.hashPassword('AdminPass123!');
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@campus.edu',
      passwordHash,
      role: 'admin',
    });
    adminToken = generateToken({ id: admin.id, email: admin.email, role: 'admin', name: admin.name });
  });

  it('should create and retrieve a student record with rollNo alias', async () => {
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
    expect(createRes.body.data).toHaveProperty('id');
    expect(createRes.body.data.rollNo).toBe('STU555');
    expect(createRes.body.data.studentId).toBe('STU555');

    const studentId = createRes.body.data.id;

    const getRes = await request(app)
      .get(`/api/students/${studentId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data.name).toBe('Grace Hopper');
  });

  it('should reject duplicate student ID with 409 Conflict', async () => {
    await Student.create({
      name: 'Existing Student',
      studentId: 'STU100',
      email: 'existing@campus.edu',
      department: 'Computer Science',
    });

    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Another Student',
        studentId: 'STU100',
        email: 'another@campus.edu',
        department: 'Electronics',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('should filter students by department and search text', async () => {
    await Student.insertMany([
      { name: 'Alice Bob', studentId: 'S1', email: 'alice@campus.edu', department: 'Computer Science' },
      { name: 'Charlie Dave', studentId: 'S2', email: 'charlie@campus.edu', department: 'Electronics' },
      { name: 'Alice Eve', studentId: 'S3', email: 'eve@campus.edu', department: 'Electronics' },
    ]);

    const res = await request(app)
      .get('/api/students?department=Electronics&search=Alice')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].name).toBe('Alice Eve');
  });

  it('should update and delete student record', async () => {
    const student = await Student.create({
      name: 'To Update',
      studentId: 'S99',
      email: 'update@campus.edu',
      department: 'Mechanical',
    });

    // Update
    const updateRes = await request(app)
      .put(`/api/students/${student.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Name', semester: 5 });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Updated Name');

    // Delete
    const deleteRes = await request(app)
      .delete(`/api/students/${student.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);

    // Verify deleted
    const checkRes = await request(app)
      .get(`/api/students/${student.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(checkRes.status).toBe(404);
  });
});
