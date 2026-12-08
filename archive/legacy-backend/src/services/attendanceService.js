const Attendance = require('../models/Attendance');
const Student = require('../models/Student');

class AttendanceService {
  async getAttendance(query = {}, user) {
    const {
      studentId,
      courseId,
      date,
      status,
      page = 1,
      limit = 100,
      sortBy = 'date',
      sortOrder = 'desc',
    } = query;

    const filter = {};

    // Role-based restrictions: students only see their own attendance
    if (user && user.role === 'student') {
      let resolvedStudentId = user.studentProfile ? user.studentProfile.toString() : null;
      if (!resolvedStudentId) {
        const studentDoc = await Student.findOne({
          $or: [{ user: user.id }, { email: user.email }],
        });
        if (studentDoc) {
          resolvedStudentId = studentDoc._id.toString();
        }
      }

      if (resolvedStudentId) {
        filter.student = resolvedStudentId;
      } else {
        // No student record found for this student user
        return {
          data: [],
          meta: { total: 0, page: 1, limit, totalPages: 1 },
        };
      }
    } else if (studentId && studentId.trim()) {
      filter.student = studentId.trim();
    }

    if (courseId && courseId.trim()) {
      filter.course = courseId.trim();
    }

    if (date && date.trim()) {
      filter.date = date.trim();
    }

    if (status && status.trim()) {
      filter.status = status.trim();
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 100;
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const [records, total] = await Promise.all([
      Attendance.find(filter)
        .populate('student', 'name studentId rollNo email department')
        .populate('course', 'courseCode courseName department')
        .sort(sort)
        .skip(skip)
        .limit(limitNum),
      Attendance.countDocuments(filter),
    ]);

    return {
      data: records.map((r) => r.toJSON()),
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async markAttendance(data) {
    const student = data.student || data.studentId;
    const course = data.course || data.courseId;
    const date = data.date;
    const status = data.status || 'Present';

    // Duplicate check before insert
    const existing = await Attendance.findOne({ student, course, date });
    if (existing) {
      const error = new Error('Attendance has already been marked for this student, course, and date.');
      error.statusCode = 409;
      throw error;
    }

    const record = await Attendance.create({
      student,
      course,
      date,
      status,
    });

    await record.populate([
      { path: 'student', select: 'name studentId rollNo email department' },
      { path: 'course', select: 'courseCode courseName department' },
    ]);

    return record.toJSON();
  }

  async updateAttendance(id, data) {
    const record = await Attendance.findByIdAndUpdate(
      id,
      { status: data.status },
      { new: true, runValidators: true }
    ).populate([
      { path: 'student', select: 'name studentId rollNo email department' },
      { path: 'course', select: 'courseCode courseName department' },
    ]);

    if (!record) {
      const error = new Error(`Attendance record not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    return record.toJSON();
  }

  async deleteAttendance(id) {
    const record = await Attendance.findByIdAndDelete(id);
    if (!record) {
      const error = new Error(`Attendance record not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return { id, message: 'Attendance record deleted successfully' };
  }
}

module.exports = new AttendanceService();
