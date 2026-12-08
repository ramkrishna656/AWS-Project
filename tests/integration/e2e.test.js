const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { MongoMemoryServer } = require('mongodb-memory-server');

const LOCAL_MONGOD = 'C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe';
const ROOT = path.resolve(__dirname, '../..');

const PORTS = {
  gateway: 5100,
  auth: 5101,
  student: 5102,
  faculty: 5103,
  course: 5104,
  attendance: 5105,
  announcement: 5106,
  dashboard: 5107,
};

async function waitForHealth(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}/health`);
}

function spawnService(relDir, envOverrides) {
  const cwd = path.join(ROOT, relDir);
  const preload = path.join(__dirname, 'module-preload.js');
  const safeEnv = { ...process.env };
  [
    'MONGODB_URI', 'MONGO_URI', 'TEST_MONGODB_URI', 'AUTH_MONGODB_URI', 'STUDENT_MONGODB_URI',
    'FACULTY_MONGODB_URI', 'COURSE_MONGODB_URI', 'ATTENDANCE_MONGODB_URI',
    'ANNOUNCEMENT_MONGODB_URI', 'DASHBOARD_MONGODB_URI', 'JWT_SECRET', 'INTERNAL_SERVICE_SECRET',
  ].forEach((name) => delete safeEnv[name]);
  const child = spawn(process.execPath, ['-r', preload, 'src/server.js'], {
    cwd,
    env: {
      ...safeEnv,
      ...envOverrides,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr.on('data', (d) => {
    console.error(`[${relDir} stderr] ${d.toString()}`);
  });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${relDir}] exited with code ${code}`);
    }
  });
  return child;
}

describe('End-to-End Microservices Integration (All 7 Services + API Gateway)', () => {
  let mongoServer;
  let commonEnv;
  let dbUriFor;
  const children = [];
  const gwUrl = `http://127.0.0.1:${PORTS.gateway}`;

  beforeAll(async () => {
    const opts = fs.existsSync(LOCAL_MONGOD)
      ? { binary: { systemBinary: LOCAL_MONGOD }, instance: { launchTimeout: 30000 } }
      : { instance: { launchTimeout: 30000 } };
    mongoServer = await MongoMemoryServer.create(opts);
    const baseUri = mongoServer.getUri();

    dbUriFor = (dbName) => {
      const u = new URL(baseUri);
      u.pathname = `/${dbName}`;
      return u.toString();
    };

    commonEnv = {
      NODE_ENV: 'production',
      JWT_SECRET: 'e2e_jwt_secret_key_at_least_32_characters_long',
      JWT_EXPIRES_IN: '1h',
      INTERNAL_SERVICE_SECRET: 'e2e_internal_secret_0123456789_abcdefghijklmnopqrstuvwxyz',
      OUTBOX_POLL_INTERVAL_MS: '400',
      OUTBOX_BACKOFF_BASE_MS: '500',
      OUTBOX_BACKOFF_MAX_MS: '2000',
      OUTBOX_MAX_ATTEMPTS: '20',
      FRONTEND_URL: 'http://localhost:5173',
      AUTH_SERVICE_URL: `http://127.0.0.1:${PORTS.auth}`,
      STUDENT_SERVICE_URL: `http://127.0.0.1:${PORTS.student}`,
      FACULTY_SERVICE_URL: `http://127.0.0.1:${PORTS.faculty}`,
      COURSE_SERVICE_URL: `http://127.0.0.1:${PORTS.course}`,
      ATTENDANCE_SERVICE_URL: `http://127.0.0.1:${PORTS.attendance}`,
      ANNOUNCEMENT_SERVICE_URL: `http://127.0.0.1:${PORTS.announcement}`,
      DASHBOARD_SERVICE_URL: `http://127.0.0.1:${PORTS.dashboard}`,
    };

    const specs = [
      ['services/auth-service', { PORT: String(PORTS.auth), AUTH_PORT: String(PORTS.auth), MONGODB_URI: dbUriFor('smart_campus_auth_e2e') }],
      ['services/student-service', { PORT: String(PORTS.student), STUDENT_PORT: String(PORTS.student), MONGODB_URI: dbUriFor('smart_campus_students_e2e') }],
      ['services/faculty-service', { PORT: String(PORTS.faculty), FACULTY_PORT: String(PORTS.faculty), MONGODB_URI: dbUriFor('smart_campus_faculty_e2e') }],
      ['services/course-service', { PORT: String(PORTS.course), COURSE_PORT: String(PORTS.course), MONGODB_URI: dbUriFor('smart_campus_courses_e2e') }],
      ['services/attendance-service', { PORT: String(PORTS.attendance), ATTENDANCE_PORT: String(PORTS.attendance), MONGODB_URI: dbUriFor('smart_campus_attendance_e2e') }],
      ['services/announcement-service', { PORT: String(PORTS.announcement), ANNOUNCEMENT_PORT: String(PORTS.announcement), MONGODB_URI: dbUriFor('smart_campus_announcements_e2e') }],
      ['services/dashboard-service', { PORT: String(PORTS.dashboard), DASHBOARD_PORT: String(PORTS.dashboard), MONGODB_URI: dbUriFor('smart_campus_dashboard_e2e') }],
      ['api-gateway', { PORT: String(PORTS.gateway), GATEWAY_PORT: String(PORTS.gateway) }],
    ];

    for (const [dir, extra] of specs) {
      children.push(spawnService(dir, { ...commonEnv, ...extra }));
    }

    await Promise.all([
      waitForHealth(`http://127.0.0.1:${PORTS.auth}`),
      waitForHealth(`http://127.0.0.1:${PORTS.student}`),
      waitForHealth(`http://127.0.0.1:${PORTS.faculty}`),
      waitForHealth(`http://127.0.0.1:${PORTS.course}`),
      waitForHealth(`http://127.0.0.1:${PORTS.attendance}`),
      waitForHealth(`http://127.0.0.1:${PORTS.announcement}`),
      waitForHealth(`http://127.0.0.1:${PORTS.dashboard}`),
      waitForHealth(gwUrl),
    ]);
  }, 60000);

  afterAll(async () => {
    for (const child of children) {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
    await new Promise((r) => setTimeout(r, 400));
    if (mongoServer) {
      await mongoServer.stop();
    }
  }, 30000);

  it('orchestrates full campus workflow across all 7 independent microservices through the API Gateway', async () => {
    const runtimes = Object.values(PORTS).map((port) => `http://127.0.0.1:${port}`);
    const probeResults = await Promise.all(runtimes.flatMap((url) => [
      fetch(`${url}/livez`),
      fetch(`${url}/readyz`),
    ]));
    expect(probeResults.every((response) => response.status === 200)).toBe(true);

    const gatewayReady = await fetch(`${gwUrl}/readyz`);
    const gatewayReadyJson = await gatewayReady.json();
    expect(gatewayReady.status).toBe(200);
    expect(gatewayReadyJson.services).toHaveLength(7);

    // 1. Verify aggregated health across all 7 services
    const healthRes = await fetch(`${gwUrl}/api/health/services`);
    const healthJson = await healthRes.json();
    expect(healthRes.status).toBe(200);
    expect(healthJson.status).toBe('ok');
    expect(healthJson.services).toHaveLength(7);

    // 2. Setup first Admin via Gateway -> Auth Service
    const setupRes = await fetch(`${gwUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Campus Admin', email: 'admin@campus.edu', password: 'Password123' }),
    });
    const setupJson = await setupRes.json();
    expect(setupRes.status).toBe(201);
    const adminToken = setupJson.data.token;

    // 3. Create Faculty via Gateway -> Faculty Service
    const facRes = await fetch(`${gwUrl}/api/faculty`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Dr. Alan Turing',
        employeeId: 'FAC001',
        email: 'alan@campus.edu',
        department: 'Computer Science',
        designation: 'Professor',
      }),
    });
    const facJson = await facRes.json();
    expect(facRes.status).toBe(201);
    const facultyId = facJson.data.id;

    // 4. Create Student via Gateway -> Student Service
    const stuRes = await fetch(`${gwUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Ada Lovelace',
        rollNo: 'STU101',
        email: 'ada@campus.edu',
        department: 'Computer Science',
        year: '2',
      }),
    });
    const stuJson = await stuRes.json();
    expect(stuRes.status).toBe(201);
    const studentId = stuJson.data.id;

    // 5. Link Student login account via Gateway -> Auth Service -> Student Service S2S
    const accRes = await fetch(`${gwUrl}/api/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        fullName: 'Ada Lovelace',
        email: 'ada@campus.edu',
        password: 'StudentPassword123',
        role: 'student',
        recordId: studentId,
      }),
    });
    expect(accRes.status).toBe(201);

    // Verify Student Service now reflects linked userId
    const stuCheck = await fetch(`${gwUrl}/api/students/${studentId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const stuCheckJson = await stuCheck.json();
    expect(stuCheckJson.data.userId).toBeTruthy();

    // 6. Create Course assigned to Faculty via Gateway -> Course Service -> Faculty Service S2S
    const courseRes = await fetch(`${gwUrl}/api/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: 'CS101',
        name: 'Theory of Computation',
        department: 'Computer Science',
        credits: 4,
        facultyId,
      }),
    });
    const courseJson = await courseRes.json();
    expect(courseRes.status).toBe(201);
    expect(courseJson.data.assignedFaculty.name).toBe('Dr. Alan Turing');
    const courseId = courseJson.data.id;

    // 7. Enroll Student in Course (Course -> Student S2S)
    const enrollRes = await fetch(`${gwUrl}/api/courses/${courseId}/enroll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ studentId }),
    });
    expect(enrollRes.status).toBe(200);
    expect(enrollRes.bodyUsed).toBe(false);
    const enrollJson = await enrollRes.json();
    expect(enrollJson.data.enrolledCount).toBe(1);

    // 8. Mark Attendance (Attendance -> Student & Course S2S)
    const attRes = await fetch(`${gwUrl}/api/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ studentId, courseId, date: '2026-04-01', status: 'Present' }),
    });
    const attJson = await attRes.json();
    expect(attRes.status).toBe(201);
    expect(attJson.data.student.name).toBe('Ada Lovelace');
    expect(attJson.data.course.code).toBe('CS101');

    // 9. Publish Announcement
    const annRes = await fetch(`${gwUrl}/api/announcements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Spring Semester Started',
        content: 'Welcome everyone!',
        category: 'Academic',
      }),
    });
    expect(annRes.status).toBe(201);

    // 10. Dashboard Aggregation across all 5 domain services
    const dashRes = await fetch(`${gwUrl}/api/dashboard/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const dashJson = await dashRes.json();
    expect(dashRes.status).toBe(200);
    expect(dashJson.data.summary).toEqual({
      totalStudents: 1,
      totalFaculty: 1,
      totalCourses: 1,
      totalEnrollments: 1,
      attendanceRate: 100,
    });
    expect(dashJson.data.recentAnnouncements).toHaveLength(1);
    expect(dashJson.data.recentRegistrations).toHaveLength(1);

    // 11. Student login & scoped Dashboard/Attendance check
    const stuLogin = await fetch(`${gwUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ada@campus.edu', password: 'StudentPassword123' }),
    });
    const stuLoginJson = await stuLogin.json();
    expect(stuLogin.status).toBe(200);
    const studentToken = stuLoginJson.data.token;

    const stuAtt = await fetch(`${gwUrl}/api/attendance`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const stuAttJson = await stuAtt.json();
    expect(stuAtt.status).toBe(200);
    expect(stuAttJson.data).toHaveLength(1);

    const stuDash = await fetch(`${gwUrl}/api/dashboard/stats`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const stuDashJson = await stuDash.json();
    expect(stuDash.status).toBe(200);
    expect(stuDashJson.data.summary.attendanceRate).toBe(100);
    expect(stuDashJson.data.summary.totalCourses).toBe(1);

    // 12. Durable Cross-Service Cleanup & Outage Recovery:
    // Stop attendance-service temporarily, then delete student.
    const attendanceChild = children[4];
    await new Promise((resolve) => {
      attendanceChild.once('exit', () => resolve());
      attendanceChild.kill('SIGTERM');
    });

    const delStuRes = await fetch(`${gwUrl}/api/students/${studentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delStuRes.status).toBe(200);

    // Course enrollment must already be cleaned up immediately
    const postDelEnroll = await fetch(`${gwUrl}/api/courses/${courseId}/enrollments`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const postDelEnrollJson = await postDelEnroll.json();
    expect(postDelEnrollJson.data.enrolledCount).toBe(0);

    // Auth user must be unlinked from deleted student
    const accList = await fetch(`${gwUrl}/api/accounts`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const accListJson = await accList.json();
    const adaAccount = accListJson.data.find((u) => u.email === 'ada@campus.edu');
    expect(adaAccount.studentProfile).toBeNull();

    // Student-service outbox must hold 1 pending event for attendance-service
    const outboxBefore = await fetch(`http://127.0.0.1:${PORTS.student}/internal/outbox`, {
      headers: { 'X-Internal-Secret': commonEnv.INTERNAL_SERVICE_SECRET },
    });
    const outboxBeforeJson = await outboxBefore.json();
    expect(outboxBeforeJson.data.summary.pending).toBe(1);

    // Restart attendance-service and verify background outbox worker drains and cleans up attendance
    const restartedAttendance = spawnService('services/attendance-service', {
      ...commonEnv,
      PORT: String(PORTS.attendance),
      ATTENDANCE_PORT: String(PORTS.attendance),
      MONGODB_URI: dbUriFor('smart_campus_attendance_e2e'),
    });
    children[4] = restartedAttendance;
    await waitForHealth(`http://127.0.0.1:${PORTS.attendance}`);

    // Wait for background outbox worker to drain pending event and complete it
    let drained = false;
    for (let i = 0; i < 40; i++) {
      const checkOutbox = await fetch(`http://127.0.0.1:${PORTS.student}/internal/outbox`, {
        headers: { 'X-Internal-Secret': commonEnv.INTERNAL_SERVICE_SECRET },
      });
      const checkOutboxJson = await checkOutbox.json();
      if (checkOutboxJson.data.summary.pending === 0 && checkOutboxJson.data.summary.failed === 0) {
        drained = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    expect(drained).toBe(true);

    const remainingAttendance = await fetch(`${gwUrl}/api/attendance`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const remainingAttendanceJson = await remainingAttendance.json();
    expect(remainingAttendanceJson.data).toHaveLength(0);
  }, 60000);
});
