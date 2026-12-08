const Student = require('../models/Student');
const User = require('../models/User');

class StudentService {
  async getAllStudents(query = {}) {
    const {
      search,
      department,
      status,
      page = 1,
      limit = 50,
      sortBy = 'name',
      sortOrder = 'asc',
    } = query;

    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { name: regex },
        { studentId: regex },
        { email: regex },
      ];
    }

    if (department && department.trim()) {
      filter.department = department.trim();
    }

    if (status && status.trim()) {
      filter.status = status.trim();
    }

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

  async getStudentById(id) {
    const student = await Student.findById(id).populate('user', 'name email role');
    if (!student) {
      const error = new Error(`Student not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return student.toJSON();
  }

  async createStudent(data) {
    const studentId = (data.studentId || data.rollNo || '').trim().toUpperCase();
    const payload = {
      ...data,
      studentId,
      email: data.email.trim().toLowerCase(),
      year: data.year ? String(data.year) : (data.semester ? String(Math.ceil(data.semester / 2)) : '1'),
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

  async deleteStudent(id) {
    const student = await Student.findByIdAndDelete(id);
    if (!student) {
      const error = new Error(`Student not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    // Unlink any User profile associated
    await User.updateMany({ studentProfile: id }, { $set: { studentProfile: null } });

    return { id, message: 'Student record deleted successfully' };
  }
}

module.exports = new StudentService();
