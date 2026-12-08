const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Course = require('../models/Course');
const Attendance = require('../models/Attendance');
const Announcement = require('../models/Announcement');

class DashboardService {
  async getDashboardStats(user) {
    const isStudent = user && user.role === 'student';

    // Base counts
    const [totalStudents, totalFaculty, totalCourses, allAttendance, recentAnnouncements, recentRegistrations] =
      await Promise.all([
        Student.countDocuments(),
        Faculty.countDocuments(),
        Course.countDocuments(),
        Attendance.find().lean(),
        Announcement.find().sort({ publishedAt: -1 }).limit(4).lean(),
        Student.find().sort({ createdAt: -1 }).limit(5).lean(),
      ]);

    // Calculate overall attendance rate
    const calcRate = (records) => {
      if (!records || records.length === 0) return 0;
      const score = records.reduce((acc, r) => {
        if (r.status === 'Present') return acc + 1;
        if (r.status === 'Late') return acc + 0.5;
        return acc;
      }, 0);
      return Math.round((score / records.length) * 100);
    };

    let userAttendanceRate = 0;
    let studentCoursesCount = totalCourses;

    if (isStudent) {
      let resolvedStudentId = user.studentProfile ? user.studentProfile.toString() : null;
      if (!resolvedStudentId) {
        const studentDoc = await Student.findOne({
          $or: [{ user: user.id }, { email: user.email }],
        });
        if (studentDoc) resolvedStudentId = studentDoc._id.toString();
      }

      if (resolvedStudentId) {
        const studentRecords = allAttendance.filter(
          (a) => (a.student ? a.student.toString() : '') === resolvedStudentId
        );
        userAttendanceRate = calcRate(studentRecords);
        const uniqueCourses = new Set(
          studentRecords.map((a) => (a.course ? a.course.toString() : ''))
        );
        studentCoursesCount = uniqueCourses.size || 0;
      }
    }

    const overallAttendanceRate = calcRate(allAttendance);

    // Group attendance by date for the trend (last 7 recorded dates)
    const byDateMap = {};
    for (const record of allAttendance) {
      if (!byDateMap[record.date]) {
        byDateMap[record.date] = [];
      }
      byDateMap[record.date].push(record);
    }

    const attendanceTrend = Object.entries(byDateMap)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .slice(-7)
      .map(([date, records]) => ({
        date: date.slice(5), // MM-DD
        fullDate: date,
        rate: calcRate(records),
        total: records.length,
      }));

    // Enrollment by department using MongoDB aggregation
    const deptAggregation = await Student.aggregate([
      {
        $group: {
          _id: '$department',
          students: { $sum: 1 },
        },
      },
      {
        $project: {
          dept: '$_id',
          students: 1,
          _id: 0,
        },
      },
      { $sort: { dept: 1 } },
    ]);

    return {
      summary: {
        totalStudents,
        totalFaculty,
        totalCourses: isStudent ? studentCoursesCount : totalCourses,
        attendanceRate: isStudent ? userAttendanceRate : overallAttendanceRate,
      },
      attendanceTrend,
      enrollmentByDepartment: deptAggregation,
      recentAnnouncements: recentAnnouncements.map((a) => ({
        id: a._id.toString(),
        title: a.title,
        content: a.content,
        category: a.category,
        date: a.publishedAt ? a.publishedAt.toISOString().slice(0, 10) : '',
        author: a.author,
      })),
      recentRegistrations: recentRegistrations.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        studentId: s.studentId,
        rollNo: s.studentId,
        department: s.department,
        createdAt: s.createdAt ? s.createdAt.toISOString().slice(0, 10) : '',
      })),
    };
  }
}

module.exports = new DashboardService();
