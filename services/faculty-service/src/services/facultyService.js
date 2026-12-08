const Faculty = require('../models/Faculty');
const { callService } = require('../utils/internalClient');
const { enqueueAndDispatch } = require('./outboxProcessor');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const getAuthServiceUrl = () => resolveServiceUrl('AUTH_SERVICE_URL', 'http://localhost:5001');
const getCourseServiceUrl = () => resolveServiceUrl('COURSE_SERVICE_URL', 'http://localhost:5004');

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
      filter.$or = [{ name: regex }, { employeeId: regex }, { email: regex }];
    }
    if (department && department.trim()) filter.department = department.trim();
    if (status && status.trim()) filter.status = status.trim();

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

  async getFacultyById(id, requestId = null) {
    const faculty = await Faculty.findById(id);
    if (!faculty) {
      const error = new Error(`Faculty member not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    const json = faculty.toJSON();
    if (faculty.user) {
      try {
        const res = await callService(getAuthServiceUrl(), `/internal/users/${faculty.user}`, {
          requestId,
          timeoutMs: 2000,
          retries: 1,
        });
        if (res?.data) {
          json.user = { id: res.data.id, name: res.data.name, email: res.data.email, role: res.data.role };
        }
      } catch (err) {
        logger.warn(`Failed to enrich linked user for faculty ${id}: ${err.message}`);
      }
    }
    return json;
  }

  async getFacultyByUser({ userId, email }) {
    const clauses = [];
    if (userId) clauses.push({ user: userId });
    if (email) clauses.push({ email: email.trim().toLowerCase() });
    if (!clauses.length) return null;
    const faculty = await Faculty.findOne({ $or: clauses });
    return faculty ? faculty.toJSON() : null;
  }

  async getFacultyAssignments(id, requestId = null) {
    const faculty = await Faculty.findById(id);
    if (!faculty) {
      const error = new Error(`Faculty member not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    const res = await callService(getCourseServiceUrl(), `/internal/courses/by-faculty/${id}`, {
      requestId,
    });
    return {
      faculty: faculty.toJSON(),
      assignedCourses: res?.data || [],
    };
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
    if (updates.employeeId) updates.employeeId = updates.employeeId.trim().toUpperCase();
    if (updates.email) updates.email = updates.email.trim().toLowerCase();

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

  async deleteFaculty(id, requestId = null) {
    const faculty = await Faculty.findByIdAndDelete(id);
    if (!faculty) {
      const error = new Error(`Faculty member not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    await enqueueAndDispatch([
      {
        eventType: 'faculty.deleted',
        targetService: 'course-service',
        method: 'PATCH',
        path: `/internal/courses/unlink-faculty/${id}`,
        requestId,
      },
      {
        eventType: 'faculty.deleted',
        targetService: 'auth-service',
        method: 'PATCH',
        path: `/internal/users/unlink-faculty/${id}`,
        requestId,
      },
    ]);

    return { id, message: 'Faculty member deleted successfully' };
  }

  async linkUser(facultyId, userId) {
    const faculty = await Faculty.findByIdAndUpdate(facultyId, { user: userId }, { new: true });
    if (!faculty) {
      const error = new Error(`Faculty member not found with ID: ${facultyId}`);
      error.statusCode = 404;
      throw error;
    }
    return faculty.toJSON();
  }

  async unlinkUser(userId) {
    const result = await Faculty.updateMany({ user: userId }, { $set: { user: null } });
    return { modifiedCount: result.modifiedCount };
  }

  async getFacultyBatch(ids = []) {
    if (!Array.isArray(ids) || !ids.length) return [];
    const list = await Faculty.find({ _id: { $in: ids } });
    return list.map((f) => f.toJSON());
  }

  async getStatsSummary() {
    const [totalFaculty, byDepartment] = await Promise.all([
      Faculty.countDocuments(),
      Faculty.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $project: { department: '$_id', count: 1, _id: 0 } },
        { $sort: { department: 1 } },
      ]),
    ]);
    return { totalFaculty, byDepartment };
  }
}

module.exports = new FacultyService();
