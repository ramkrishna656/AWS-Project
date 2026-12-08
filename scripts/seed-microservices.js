const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Support loading root .env when run directly
const rootEnv = path.join(__dirname, '../.env');
if (fs.existsSync(rootEnv)) {
  try {
    require('dotenv').config({ path: rootEnv });
  } catch {
    // ignore if dotenv not at root
  }
}

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const resolveSeedPassword = (envName) => {
  const configured = typeof process.env[envName] === 'string' ? process.env[envName].trim() : '';
  if (configured.length >= 8) {
    return { value: configured, source: `env:${envName}` };
  }
  if (configured.length > 0) {
    throw new Error(`[Seed] ${envName} must be at least 8 characters long.`);
  }
  return { value: crypto.randomBytes(12).toString('base64url'), source: 'generated' };
};

const getUri = (envKey, defaultDb) => {
  const raw = process.env[envKey] || process.env.MONGODB_URI || `mongodb://localhost:27017/${defaultDb}`;
  const clean = raw.trim().replace(/^["']|["']$/g, '');
  if (clean.startsWith('mongodb+srv:') && process.env.ALLOW_REMOTE_SEED !== 'true') {
    throw new Error(`[Seed] Refusing to wipe remote SRV database (${envKey}) without ALLOW_REMOTE_SEED=true.`);
  }
  try {
    const u = new URL(clean);
    if (!process.env[envKey] && (u.pathname === '/' || !u.pathname)) {
      u.pathname = `/${defaultDb}`;
    } else if (!process.env[envKey]) {
      u.pathname = `/${defaultDb}`;
    }
    return u.toString();
  } catch {
    return clean;
  }
};

async function seedAll() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('[Seed] Refusing to execute destructive development seed script when NODE_ENV=production.');
  }
  const conns = [];
  try {
    console.log('[Seed] Connecting to per-microservice databases...');
    const authConn = await mongoose.createConnection(getUri('AUTH_MONGODB_URI', 'smart_campus_auth')).asPromise();
    const studentConn = await mongoose.createConnection(getUri('STUDENT_MONGODB_URI', 'smart_campus_students')).asPromise();
    const facultyConn = await mongoose.createConnection(getUri('FACULTY_MONGODB_URI', 'smart_campus_faculty')).asPromise();
    const courseConn = await mongoose.createConnection(getUri('COURSE_MONGODB_URI', 'smart_campus_courses')).asPromise();
    const attendanceConn = await mongoose.createConnection(getUri('ATTENDANCE_MONGODB_URI', 'smart_campus_attendance')).asPromise();
    const announcementConn = await mongoose.createConnection(getUri('ANNOUNCEMENT_MONGODB_URI', 'smart_campus_announcements')).asPromise();
    const dashboardConn = await mongoose.createConnection(getUri('DASHBOARD_MONGODB_URI', 'smart_campus_dashboard')).asPromise();

    conns.push(authConn, studentConn, facultyConn, courseConn, attendanceConn, announcementConn, dashboardConn);

    const User = authConn.model('User', new mongoose.Schema({}, { strict: false, timestamps: true }), 'users');
    const Student = studentConn.model('Student', new mongoose.Schema({}, { strict: false, timestamps: true }), 'students');
    const Faculty = facultyConn.model('Faculty', new mongoose.Schema({}, { strict: false, timestamps: true }), 'faculties');
    const Course = courseConn.model('Course', new mongoose.Schema({}, { strict: false, timestamps: true }), 'courses');
    const Attendance = attendanceConn.model('Attendance', new mongoose.Schema({}, { strict: false, timestamps: true }), 'attendances');
    const Announcement = announcementConn.model('Announcement', new mongoose.Schema({}, { strict: false, timestamps: true }), 'announcements');
    const Snapshot = dashboardConn.model('DashboardSnapshot', new mongoose.Schema({}, { strict: false, timestamps: true }), 'dashboardsnapshots');

    console.log('[Seed] Clearing existing collections across all 7 microservice databases...');
    await Promise.all([
      User.deleteMany({}),
      Student.deleteMany({}),
      Faculty.deleteMany({}),
      Course.deleteMany({}),
      Attendance.deleteMany({}),
      Announcement.deleteMany({}),
      Snapshot.deleteMany({}),
    ]);

    const salt = await bcrypt.genSalt(10);
    const adminPassword = resolveSeedPassword('SEED_ADMIN_PASSWORD');
    const facultyPassword = resolveSeedPassword('SEED_FACULTY_PASSWORD');
    const studentPassword = resolveSeedPassword('SEED_STUDENT_PASSWORD');
    const adminHash = await bcrypt.hash(adminPassword.value, salt);
    const facultyHash = await bcrypt.hash(facultyPassword.value, salt);
    const studentHash = await bcrypt.hash(studentPassword.value, salt);

    await User.create({
      name: 'Campus Administrator',
      email: 'admin@campus.edu',
      passwordHash: adminHash,
      role: 'admin',
      phone: '+1 555-0100',
      studentProfile: null,
      facultyProfile: null,
    });

    const facultyDocs = await Faculty.insertMany([
      { name: 'Dr. Alan Turing', employeeId: 'FAC001', email: 'alan.turing@campus.edu', department: 'Computer Science', designation: 'Professor', status: 'Active' },
      { name: 'Dr. Grace Hopper', employeeId: 'FAC002', email: 'grace.hopper@campus.edu', department: 'Computer Science', designation: 'Associate Professor', status: 'Active' },
      { name: 'Dr. Katherine Johnson', employeeId: 'FAC003', email: 'katherine.j@campus.edu', department: 'Electronics', designation: 'Professor', status: 'Active' },
    ]);

    for (const f of facultyDocs) {
      const fUser = await User.create({
        name: f.name,
        email: f.email,
        passwordHash: facultyHash,
        role: 'faculty',
        phone: '',
        facultyProfile: f._id,
        studentProfile: null,
      });
      await Faculty.findByIdAndUpdate(f._id, { user: fUser._id });
    }

    const studentDocs = await Student.insertMany([
      { name: 'Ada Lovelace', studentId: 'STU101', email: 'ada.lovelace@campus.edu', department: 'Computer Science', semester: 4, year: '2', phone: '+1 555-0201', status: 'Active' },
      { name: 'John von Neumann', studentId: 'STU102', email: 'john.von@campus.edu', department: 'Computer Science', semester: 6, year: '3', phone: '+1 555-0202', status: 'Active' },
      { name: 'Claude Shannon', studentId: 'STU103', email: 'claude.shannon@campus.edu', department: 'Electronics', semester: 2, year: '1', phone: '+1 555-0203', status: 'Active' },
      { name: 'Margaret Hamilton', studentId: 'STU104', email: 'margaret.h@campus.edu', department: 'Computer Science', semester: 4, year: '2', phone: '+1 555-0204', status: 'Active' },
      { name: 'Linus Torvalds', studentId: 'STU105', email: 'linus.t@campus.edu', department: 'Computer Science', semester: 8, year: '4', phone: '+1 555-0205', status: 'Active' },
      { name: 'Hedy Lamarr', studentId: 'STU106', email: 'hedy.lamarr@campus.edu', department: 'Electronics', semester: 4, year: '2', phone: '+1 555-0206', status: 'Active' },
    ]);

    for (const s of studentDocs) {
      const sUser = await User.create({
        name: s.name,
        email: s.email,
        passwordHash: studentHash,
        role: 'student',
        phone: '',
        studentProfile: s._id,
        facultyProfile: null,
      });
      await Student.findByIdAndUpdate(s._id, { user: sUser._id });
    }

    const csStudents = studentDocs.filter((s) => s.department === 'Computer Science').map((s) => s._id);
    const ecStudents = studentDocs.filter((s) => s.department === 'Electronics').map((s) => s._id);

    const courseDocs = await Course.insertMany([
      { courseCode: 'CS101', courseName: 'Introduction to Computer Science', department: 'Computer Science', credits: 4, assignedFaculty: facultyDocs[0]._id, enrolledStudents: csStudents },
      { courseCode: 'CS201', courseName: 'Data Structures and Algorithms', department: 'Computer Science', credits: 4, assignedFaculty: facultyDocs[1]._id, enrolledStudents: csStudents },
      { courseCode: 'EC101', courseName: 'Digital Circuits and Logic Design', department: 'Electronics', credits: 3, assignedFaculty: facultyDocs[2]._id, enrolledStudents: ecStudents },
      { courseCode: 'ME101', courseName: 'Engineering Mechanics', department: 'Mechanical', credits: 3, assignedFaculty: null, enrolledStudents: [] },
    ]);

    const attendanceRecords = [];
    const statuses = ['Present', 'Present', 'Present', 'Present', 'Late', 'Absent'];
    for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
      const d = new Date();
      d.setDate(d.getDate() - dayOffset);
      const dateStr = d.toISOString().slice(0, 10);
      for (let sIdx = 0; sIdx < studentDocs.length; sIdx++) {
        const student = studentDocs[sIdx];
        const relevantCourses =
          student.department === 'Computer Science' ? [courseDocs[0], courseDocs[1]] : [courseDocs[2]];
        for (const course of relevantCourses) {
          attendanceRecords.push({
            student: student._id,
            course: course._id,
            date: dateStr,
            status: statuses[(dayOffset + sIdx) % statuses.length],
          });
        }
      }
    }
    await Attendance.insertMany(attendanceRecords);

    await Announcement.insertMany([
      { title: 'Welcome to the Spring 2026 Academic Semester', content: 'Orientation sessions for all departments will commence this Monday in the main auditorium.', category: 'Academic', author: 'Campus Administration', visibility: 'all', isPublished: true, publishedAt: new Date(Date.now() - 6 * 24 * 3600 * 1000) },
      { title: 'Annual Hackathon and Tech Symposium Registrations Open', content: 'Teams of up to 4 students can register through their student portal before the end of the month.', category: 'Event', author: 'Dr. Alan Turing', visibility: 'all', isPublished: true, publishedAt: new Date(Date.now() - 4 * 24 * 3600 * 1000) },
      { title: 'Library Extended Hours for Upcoming Midterms', content: 'The campus library will remain open 24/7 starting next week through examination week.', category: 'General', author: 'Campus Administration', visibility: 'all', isPublished: true, publishedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000) },
      { title: 'Network and Server Maintenance Notification', content: 'Campus network systems will undergo scheduled maintenance this Sunday from 02:00 to 06:00 AM UTC.', category: 'Urgent', author: 'IT Infrastructure Team', visibility: 'all', isPublished: true, publishedAt: new Date() },
    ]);

    console.log('[Seed] Microservices databases seeded successfully!');
    console.log(`  Admin:   admin@campus.edu        (password source: ${adminPassword.source})`);
    console.log(`  Faculty: alan.turing@campus.edu  (password source: ${facultyPassword.source})`);
    console.log(`  Student: ada.lovelace@campus.edu (password source: ${studentPassword.source})`);
  } finally {
    await Promise.all(conns.map((c) => c.close().catch(() => {})));
  }
}

seedAll().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
