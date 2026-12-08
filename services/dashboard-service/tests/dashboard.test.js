const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const DashboardSnapshot = require('../src/models/DashboardSnapshot');
require('./setup');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Dashboard Microservice - API Aggregation & Snapshot Caching', () => {
  let adminToken;
  let studentToken;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adminToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'admin@campus.edu', role: 'admin', name: 'Admin' });
    studentToken = makeToken({
      id: new mongoose.Types.ObjectId().toString(),
      email: 'ada@campus.edu',
      role: 'student',
      name: 'Ada',
      studentProfile: new mongoose.Types.ObjectId().toString(),
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('GET /health returns ok for dashboard-service', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('dashboard-service');
  });

  it('aggregates statistics from all 5 domain microservices and caches snapshot', async () => {
    global.fetch = jest.fn(async (url) => {
      if (url.includes('/internal/students/stats')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              data: {
                totalStudents: 6,
                enrollmentByDepartment: [{ dept: 'Computer Science', students: 4 }],
                recentRegistrations: [{ id: 's1', name: 'Ada', department: 'Computer Science', createdAt: '2026-03-01' }],
              },
            }),
        };
      }
      if (url.includes('/internal/faculty/stats')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: { totalFaculty: 3 } }) };
      }
      if (url.includes('/internal/courses/stats')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, data: { totalCourses: 4, totalEnrollments: 12 } }) };
      }
      if (url.includes('/internal/attendance/stats')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              data: {
                overallAttendanceRate: 88,
                userAttendanceRate: 92,
                userCoursesCount: 2,
                attendanceTrend: [{ date: '03-01', fullDate: '2026-03-01', rate: 88, total: 6 }],
              },
            }),
        };
      }
      if (url.includes('/internal/announcements/recent')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              data: {
                totalAnnouncements: 1,
                recentAnnouncements: [{ id: 'a1', title: 'Welcome', content: 'Hello', category: 'General', date: '2026-03-01', author: 'Admin' }],
              },
            }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toEqual({
      totalStudents: 6,
      totalFaculty: 3,
      totalCourses: 4,
      totalEnrollments: 12,
      attendanceRate: 88,
    });
    expect(res.body.data.recentAnnouncements).toHaveLength(1);
    expect(res.body.data.recentRegistrations).toHaveLength(1);

    const snapshot = await DashboardSnapshot.findOne({ scopeKey: 'role:admin' });
    expect(snapshot).not.toBeNull();
    expect(snapshot.payload.summary.totalStudents).toBe(6);

    // Student scope check
    const stuRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(stuRes.status).toBe(200);
    expect(stuRes.body.data.summary.totalCourses).toBe(2);
    expect(stuRes.body.data.summary.attendanceRate).toBe(92);
  });

  it('gracefully falls back to cached snapshot when downstream services fail', async () => {
    await DashboardSnapshot.create({
      scopeKey: 'role:admin',
      payload: {
        summary: { totalStudents: 10, totalFaculty: 5, totalCourses: 8, totalEnrollments: 20, attendanceRate: 90 },
        attendanceTrend: [],
        enrollmentByDepartment: [],
        recentAnnouncements: [],
        recentRegistrations: [],
      },
    });

    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary.totalStudents).toBe(10);
    expect(res.body.data.serviceStatus.studentService).toBe('degraded');
  });
});
