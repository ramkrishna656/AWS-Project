let mongoose;
try {
  mongoose = require('mongoose');
} catch {
  mongoose = require('../../services/auth-service/node_modules/mongoose');
}

const variables = {
  auth: 'MIGRATION_AUTH_TARGET_URI',
  students: 'MIGRATION_STUDENT_TARGET_URI',
  faculty: 'MIGRATION_FACULTY_TARGET_URI',
  courses: 'MIGRATION_COURSE_TARGET_URI',
  attendance: 'MIGRATION_ATTENDANCE_TARGET_URI',
  announcements: 'MIGRATION_ANNOUNCEMENT_TARGET_URI',
};

function parseLocalTestUri(name) {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} is required.`);
  let url;
  try { url = new URL(raw); } catch { throw new Error(`${name} must be a valid MongoDB URI.`); }
  const database = url.pathname.replace(/^\//, '').split('/')[0];
  if (url.protocol !== 'mongodb:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname.toLowerCase()) || !database.endsWith('_migration_test')) {
    throw new Error(`${name} must point to a local database ending in _migration_test.`);
  }
  return { raw, database };
}

async function run() {
  const configs = Object.fromEntries(Object.entries(variables).map(([domain, envName]) => [domain, parseLocalTestUri(envName)]));
  const clients = Object.fromEntries(Object.entries(configs).map(([domain, config]) => [domain, new mongoose.mongo.MongoClient(config.raw)]));
  try {
    await Promise.all(Object.values(clients).map((client) => client.connect()));
    const db = Object.fromEntries(Object.entries(clients).map(([domain, client]) => [domain, client.db(configs[domain].database)]));
    const [users, students, faculty, courses, attendance] = await Promise.all([
      db.auth.collection('users').find({}, { projection: { studentProfile: 1, facultyProfile: 1 } }).toArray(),
      db.students.collection('students').find({}, { projection: { user: 1 } }).toArray(),
      db.faculty.collection('faculties').find({}, { projection: { user: 1 } }).toArray(),
      db.courses.collection('courses').find({}, { projection: { assignedFaculty: 1, enrolledStudents: 1 } }).toArray(),
      db.attendance.collection('attendances').find({}, { projection: { student: 1, course: 1 } }).toArray(),
    ]);
    const ids = {
      users: new Set(users.map((doc) => String(doc._id))),
      students: new Set(students.map((doc) => String(doc._id))),
      faculty: new Set(faculty.map((doc) => String(doc._id))),
      courses: new Set(courses.map((doc) => String(doc._id))),
    };
    const missing = [];
    const check = (from, id, to, label) => { if (id && !ids[to].has(String(id))) missing.push(`${label}:${String(from)}`); };
    for (const user of users) { check(user._id, user.studentProfile, 'students', 'user.studentProfile'); check(user._id, user.facultyProfile, 'faculty', 'user.facultyProfile'); }
    for (const student of students) check(student._id, student.user, 'users', 'student.user');
    for (const member of faculty) check(member._id, member.user, 'users', 'faculty.user');
    for (const course of courses) {
      check(course._id, course.assignedFaculty, 'faculty', 'course.assignedFaculty');
      for (const studentId of course.enrolledStudents || []) check(course._id, studentId, 'students', 'course.enrolledStudents');
    }
    for (const row of attendance) {
      check(row._id, row.student, 'students', 'attendance.student');
      check(row._id, row.course, 'courses', 'attendance.course');
    }
    process.stdout.write(`Reconciliation counts: users=${users.length}, students=${students.length}, faculty=${faculty.length}, courses=${courses.length}, attendance=${attendance.length}.\n`);
    if (missing.length) throw new Error(`Found ${missing.length} unresolved cross-domain ObjectId references.`);
    process.stdout.write('Cross-domain ObjectId references: all resolved.\n');
  } finally {
    await Promise.allSettled(Object.values(clients).map((client) => client.close()));
  }
}

run().catch((error) => { process.stderr.write(`Reconciliation stopped: ${error.message}\n`); process.exitCode = 1; });
