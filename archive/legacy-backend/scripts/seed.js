const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { connectDB, disconnectDB } = require('../src/config/database');
const User = require('../src/models/User');
const Student = require('../src/models/Student');
const Faculty = require('../src/models/Faculty');
const Course = require('../src/models/Course');
const Attendance = require('../src/models/Attendance');
const Announcement = require('../src/models/Announcement');

const seedData = async () => {
  try {
    console.log('[Seed] Connecting to database...');
    await connectDB();

    console.log('[Seed] Clearing existing demo data...');
    await Promise.all([
      User.deleteMany({}),
      Student.deleteMany({}),
      Faculty.deleteMany({}),
      Course.deleteMany({}),
      Attendance.deleteMany({}),
      Announcement.deleteMany({}),
    ]);

    console.log('[Seed] Creating Administrator account...');
    const adminPasswordHash = await User.hashPassword('Admin@123456');
    const adminUser = await User.create({
      name: 'Campus Administrator',
      email: 'admin@campus.edu',
      passwordHash: adminPasswordHash,
      role: 'admin',
      phone: '+1 555-0100',
    });

    console.log('[Seed] Creating Faculty members...');
    const facultyList = [
      {
        name: 'Dr. Alan Turing',
        employeeId: 'FAC001',
        email: 'alan.turing@campus.edu',
        department: 'Computer Science',
        designation: 'Professor',
        status: 'Active',
      },
      {
        name: 'Dr. Grace Hopper',
        employeeId: 'FAC002',
        email: 'grace.hopper@campus.edu',
        department: 'Computer Science',
        designation: 'Associate Professor',
        status: 'Active',
      },
      {
        name: 'Dr. Katherine Johnson',
        employeeId: 'FAC003',
        email: 'katherine.j@campus.edu',
        department: 'Electronics',
        designation: 'Professor',
        status: 'Active',
      },
    ];

    const facultyDocs = await Faculty.insertMany(facultyList);

    // Create user accounts for faculty
    const facultyPasswordHash = await User.hashPassword('Faculty@123456');
    for (const f of facultyDocs) {
      const fUser = await User.create({
        name: f.name,
        email: f.email,
        passwordHash: facultyPasswordHash,
        role: 'faculty',
        facultyProfile: f._id,
      });
      await Faculty.findByIdAndUpdate(f._id, { user: fUser._id });
    }

    console.log('[Seed] Creating Students...');
    const studentList = [
      {
        name: 'Ada Lovelace',
        studentId: 'STU101',
        email: 'ada.lovelace@campus.edu',
        department: 'Computer Science',
        semester: 4,
        year: '2',
        phone: '+1 555-0201',
        status: 'Active',
      },
      {
        name: 'John von Neumann',
        studentId: 'STU102',
        email: 'john.von@campus.edu',
        department: 'Computer Science',
        semester: 6,
        year: '3',
        phone: '+1 555-0202',
        status: 'Active',
      },
      {
        name: 'Claude Shannon',
        studentId: 'STU103',
        email: 'claude.shannon@campus.edu',
        department: 'Electronics',
        semester: 2,
        year: '1',
        phone: '+1 555-0203',
        status: 'Active',
      },
      {
        name: 'Margaret Hamilton',
        studentId: 'STU104',
        email: 'margaret.h@campus.edu',
        department: 'Computer Science',
        semester: 4,
        year: '2',
        phone: '+1 555-0204',
        status: 'Active',
      },
      {
        name: 'Linus Torvalds',
        studentId: 'STU105',
        email: 'linus.t@campus.edu',
        department: 'Computer Science',
        semester: 8,
        year: '4',
        phone: '+1 555-0205',
        status: 'Active',
      },
      {
        name: 'Hedy Lamarr',
        studentId: 'STU106',
        email: 'hedy.lamarr@campus.edu',
        department: 'Electronics',
        semester: 4,
        year: '2',
        phone: '+1 555-0206',
        status: 'Active',
      },
    ];

    const studentDocs = await Student.insertMany(studentList);

    // Create user accounts for students
    const studentPasswordHash = await User.hashPassword('Student@123456');
    for (const s of studentDocs) {
      const sUser = await User.create({
        name: s.name,
        email: s.email,
        passwordHash: studentPasswordHash,
        role: 'student',
        studentProfile: s._id,
      });
      await Student.findByIdAndUpdate(s._id, { user: sUser._id });
    }

    console.log('[Seed] Creating Courses...');
    const courseList = [
      {
        courseCode: 'CS101',
        courseName: 'Introduction to Computer Science',
        department: 'Computer Science',
        credits: 4,
        assignedFaculty: facultyDocs[0]._id,
      },
      {
        courseCode: 'CS201',
        courseName: 'Data Structures and Algorithms',
        department: 'Computer Science',
        credits: 4,
        assignedFaculty: facultyDocs[1]._id,
      },
      {
        courseCode: 'EC101',
        courseName: 'Digital Circuits and Logic Design',
        department: 'Electronics',
        credits: 3,
        assignedFaculty: facultyDocs[2]._id,
      },
      {
        courseCode: 'ME101',
        courseName: 'Engineering Mechanics',
        department: 'Mechanical',
        credits: 3,
        assignedFaculty: null,
      },
    ];

    const courseDocs = await Course.insertMany(courseList);

    console.log('[Seed] Generating Attendance records for the past 7 days...');
    const attendanceRecords = [];
    const statuses = ['Present', 'Present', 'Present', 'Present', 'Late', 'Absent'];

    for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
      const d = new Date();
      d.setDate(d.getDate() - dayOffset);
      const dateStr = d.toISOString().slice(0, 10);

      for (let sIdx = 0; sIdx < studentDocs.length; sIdx++) {
        const student = studentDocs[sIdx];
        // Mark attendance for CS101 and CS201 / EC101
        const relevantCourses = student.department === 'Computer Science'
          ? [courseDocs[0], courseDocs[1]]
          : [courseDocs[2]];

        for (const course of relevantCourses) {
          const status = statuses[(dayOffset + sIdx) % statuses.length];
          attendanceRecords.push({
            student: student._id,
            course: course._id,
            date: dateStr,
            status,
          });
        }
      }
    }

    await Attendance.insertMany(attendanceRecords);

    console.log('[Seed] Creating Announcements...');
    const announcements = [
      {
        title: 'Welcome to the Spring 2026 Academic Semester',
        content: 'Orientation sessions for all departments will commence this Monday in the main auditorium. Classes begin immediately following orientation.',
        category: 'Academic',
        author: 'Campus Administration',
        publishedAt: new Date(Date.now() - 6 * 24 * 3600 * 1000),
      },
      {
        title: 'Annual Hackathon and Tech Symposium Registrations Open',
        content: 'Teams of up to 4 students can register through their student portal before the end of the month. Exciting prizes and mentorship opportunities await!',
        category: 'Event',
        author: 'Dr. Alan Turing',
        publishedAt: new Date(Date.now() - 4 * 24 * 3600 * 1000),
      },
      {
        title: 'Library Extended Hours for Upcoming Midterms',
        content: 'The campus library will remain open 24/7 starting next week through examination week. Digital access remains available at all hours.',
        category: 'General',
        author: 'Campus Administration',
        publishedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000),
      },
      {
        title: 'Network and Server Maintenance Notification',
        content: 'Campus network systems will undergo scheduled maintenance this Sunday from 02:00 to 06:00 AM UTC. Please plan accordingly.',
        category: 'Urgent',
        author: 'IT Infrastructure Team',
        publishedAt: new Date(),
      },
    ];

    await Announcement.insertMany(announcements);

    console.log('\n======================================================');
    console.log('            SMART CAMPUS SEED DATA SUMMARY             ');
    console.log('======================================================');
    console.log(`Users created:         ${1 + facultyDocs.length + studentDocs.length}`);
    console.log(`Faculty created:       ${facultyDocs.length}`);
    console.log(`Students created:      ${studentDocs.length}`);
    console.log(`Courses created:       ${courseDocs.length}`);
    console.log(`Attendance records:    ${attendanceRecords.length}`);
    console.log(`Announcements created: ${announcements.length}`);
    console.log('------------------------------------------------------');
    console.log('Default Credentials:');
    console.log('  Admin:   admin@campus.edu        / Admin@123456');
    console.log('  Faculty: alan.turing@campus.edu  / Faculty@123456');
    console.log('  Student: ada.lovelace@campus.edu / Student@123456');
    console.log('======================================================\n');

    await disconnectDB();
    console.log('[Seed] Seeding completed successfully.');
    process.exit(0);
  } catch (error) {
    console.error('[Seed Error] Failed to seed database:', error);
    process.exit(1);
  }
};

seedData();
