const Student = require('../models/Student');
const { callService } = require('../utils/internalClient');
const { enqueueAndDispatch } = require('./outboxProcessor');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const getAuthServiceUrl = () => resolveServiceUrl('AUTH_SERVICE_URL', 'http://localhost:5001');
const getAttendanceServiceUrl = () => resolveServiceUrl('ATTENDANCE_SERVICE_URL', 'http://localhost:5005');

class StudentService {
  async getAllStudents(query = {}) {
    const {
      search,
      department,
      status,
      year,
      page = 1,
      limit = 50,
      sortBy = 'name',
      sortOrder = 'asc',
    } = query;

    const filter = {};
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { studentId: regex }, { email: regex }];
    }
    if (department && department.trim()) filter.department = department.trim();
    if (status && status.trim()) filter.status = status.trim();
    if (year && String(year).trim()) filter.year = String(year).trim();

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const [students, total] = await Promise.all([
      Student.find(filter).sort(sort).skip(skip).limit(limitNum),
      Student.countDocuments(filter),
    ]);

    return {
      data: students.map((s) => s.toJSON()),
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async getStudentById(id, requestId = null) {
    const student = await Student.findById(id);
    if (!student) {
      const error = new Error(`Student not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    const json = student.toJSON();
    if (student.user) {
      try {
        const res = await callService(getAuthServiceUrl(), `/internal/users/${student.user}`, {
          requestId,
          timeoutMs: 2000,
          retries: 1,
        });
        if (res?.data) {
          json.user = { id: res.data.id, name: res.data.name, email: res.data.email, role: res.data.role };
        }
      } catch (err) {
        logger.warn(`Failed to enrich linked user for student ${id}: ${err.message}`);
      }
    }
    return json;
  }

  async getStudentByUser({ userId, email }) {
    const clauses = [];
    if (userId) clauses.push({ user: userId });
    if (email) clauses.push({ email: email.trim().toLowerCase() });
    if (!clauses.length) return null;

    const student = await Student.findOne({ $or: clauses });
    return student ? student.toJSON() : null;
  }

  async updateOwnProfile(user, data) {
    const student = await Student.findOne({
      $or: [{ user: user.id }, { email: user.email.toLowerCase() }],
    });
    if (!student) {
      const error = new Error('Student profile not found for current user.');
      error.statusCode = 404;
      throw error;
    }
    if (data.phone !== undefined) student.phone = data.phone.trim();
    if (data.year !== undefined) student.year = String(data.year).trim();
    await student.save();
    return student.toJSON();
  }

  async createStudent(data) {
    const studentId = (data.studentId || data.rollNo || '').trim().toUpperCase();
    const payload = {
      ...data,
      studentId,
      email: data.email.trim().toLowerCase(),
      year: data.year ? String(data.year) : data.semester ? String(Math.ceil(data.semester / 2)) : '1',
    };
    const student = await Student.create(payload);
    return student.toJSON();
  }

  async updateStudent(id, data) {
    const updates = { ...data };
    if (updates.rollNo && !updates.studentId) {
      updates.studentId = updates.rollNo.trim().toUpperCase();
    }
    if (updates.email) {
      updates.email = updates.email.trim().toLowerCase();
    }

    const student = await Student.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });
    if (!student) {
      const error = new Error(`Student not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return student.toJSON();
  }

  async deleteStudent(id, requestId = null) {
    const student = await Student.findByIdAndDelete(id);
    if (!student) {
      const error = new Error(`Student not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    // Durably persist and dispatch cleanup events to Auth, Attendance, and Course services
    await enqueueAndDispatch([
      {
        eventType: 'student.deleted',
        targetService: 'auth-service',
        method: 'PATCH',
        path: `/internal/users/unlink-student/${id}`,
        requestId,
      },
      {
        eventType: 'student.deleted',
        targetService: 'attendance-service',
        method: 'DELETE',
        path: `/internal/attendance/by-student/${id}`,
        requestId,
      },
      {
        eventType: 'student.deleted',
        targetService: 'course-service',
        method: 'PATCH',
        path: `/internal/courses/unenroll-student/${id}`,
        requestId,
      },
    ]);

    return { id, message: 'Student record deleted successfully' };
  }

  async linkUser(studentId, userId) {
    const student = await Student.findByIdAndUpdate(
      studentId,
      { user: userId },
      { new: true }
    );
    if (!student) {
      const error = new Error(`Student not found with ID: ${studentId}`);
      error.statusCode = 404;
      throw error;
    }
    return student.toJSON();
  }

  async unlinkUser(userId) {
    const result = await Student.updateMany({ user: userId }, { $set: { user: null } });
    return { modifiedCount: result.modifiedCount };
  }

  async getStudentsBatch(ids = []) {
    if (!Array.isArray(ids) || !ids.length) return [];
    const students = await Student.find({ _id: { $in: ids } });
    return students.map((s) => s.toJSON());
  }

  async getStatsSummary() {
    const [totalStudents, enrollmentByDepartment, recentRegistrations] = await Promise.all([
      Student.countDocuments(),
      Student.aggregate([
        { $group: { _id: '$department', students: { $sum: 1 } } },
        { $project: { dept: '$_id', students: 1, _id: 0 } },
        { $sort: { dept: 1 } },
      ]),
      Student.find().sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    return {
      totalStudents,
      enrollmentByDepartment,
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

module.exports = new StudentService();
