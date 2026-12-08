const Faculty = require('../models/Faculty');
const Course = require('../models/Course');
const User = require('../models/User');

class FacultyService {
  async getAllFaculty(query = {}) {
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
        { employeeId: regex },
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

    const [faculty, total] = await Promise.all([
      Faculty.find(filter).sort(sort).skip(skip).limit(limitNum),
      Faculty.countDocuments(filter),
    ]);

    return {
      data: faculty.map((f) => f.toJSON()),
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async getFacultyById(id) {
    const faculty = await Faculty.findById(id).populate('user', 'name email role');
    if (!faculty) {
      const error = new Error(`Faculty member not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return faculty.toJSON();
  }

  async createFaculty(data) {
    const payload = {
      ...data,
      employeeId: data.employeeId.trim().toUpperCase(),
      email: data.email.trim().toLowerCase(),
    };

    const faculty = await Faculty.create(payload);
    return faculty.toJSON();
  }

  async updateFaculty(id, data) {
    const updates = { ...data };
    if (updates.employeeId) {
      updates.employeeId = updates.employeeId.trim().toUpperCase();
    }
    if (updates.email) {
      updates.email = updates.email.trim().toLowerCase();
    }

    const faculty = await Faculty.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!faculty) {
      const error = new Error(`Faculty member not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    return faculty.toJSON();
  }

  async deleteFaculty(id) {
    const faculty = await Faculty.findByIdAndDelete(id);
    if (!faculty) {
      const error = new Error(`Faculty member not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    // Unlink courses and user profiles
    await Promise.all([
      Course.updateMany({ assignedFaculty: id }, { $set: { assignedFaculty: null } }),
      User.updateMany({ facultyProfile: id }, { $set: { facultyProfile: null } }),
    ]);

    return { id, message: 'Faculty member deleted successfully' };
  }
}

module.exports = new FacultyService();
