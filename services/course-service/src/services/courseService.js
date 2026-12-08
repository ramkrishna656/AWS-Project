const Course = require('../models/Course');
const { callService } = require('../utils/internalClient');
const { enqueueAndDispatch } = require('./outboxProcessor');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const getFacultyServiceUrl = () => resolveServiceUrl('FACULTY_SERVICE_URL', 'http://localhost:5003');
const getStudentServiceUrl = () => resolveServiceUrl('STUDENT_SERVICE_URL', 'http://localhost:5002');
const getAttendanceServiceUrl = () => resolveServiceUrl('ATTENDANCE_SERVICE_URL', 'http://localhost:5005');

class CourseService {
  async fetchFacultyBatchMap(ids, requestId) {
    if (!ids.length) return {};
    try {
      const res = await callService(getFacultyServiceUrl(), '/internal/faculty/batch', {
        method: 'POST',
        body: { ids },
        requestId,
        timeoutMs: 2500,
      });
      const list = res?.data || [];
      return list.reduce((acc, f) => {
        acc[f.id] = {
          id: f.id,
          name: f.name,
          employeeId: f.employeeId,
          email: f.email,
          department: f.department,
        };
        return acc;
      }, {});
    } catch (err) {
      logger.warn(`Could not enrich faculty details: ${err.message}`);
      return {};
    }
  }

  async verifyFacultyExists(facultyId, requestId) {
    if (!facultyId) return;
    try {
      const res = await callService(getFacultyServiceUrl(), `/internal/faculty/${facultyId}`, {
        requestId,
        timeoutMs: 2500,
      });
      if (!res?.data) {
        const err = new Error(`Assigned faculty not found with ID: ${facultyId}`);
        err.statusCode = 404;
        throw err;
      }
    } catch (err) {
      if (err.statusCode === 404) throw err;
      logger.warn(`Faculty verification skipped due to upstream unavailability: ${err.message}`);
    }
  }

  async getAllCourses(query = {}, requestId = null) {
    const {
      search,
      department,
      facultyId,
      page = 1,
      limit = 50,
      sortBy = 'courseCode',
      sortOrder = 'asc',
    } = query;

    const filter = {};
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ courseCode: regex }, { courseName: regex }];
    }
    if (department && department.trim()) filter.department = department.trim();
    if (facultyId && facultyId.trim()) filter.assignedFaculty = facultyId.trim();

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const [courses, total] = await Promise.all([
      Course.find(filter).sort(sort).skip(skip).limit(limitNum),
      Course.countDocuments(filter),
    ]);

    const jsonCourses = courses.map((c) => c.toJSON());
    const facultyIds = [...new Set(jsonCourses.map((c) => c.facultyId).filter(Boolean))];
    const facultyMap = await this.fetchFacultyBatchMap(facultyIds, requestId);

    const enriched = jsonCourses.map((c) => ({
      ...c,
      assignedFaculty: c.facultyId && facultyMap[c.facultyId] ? facultyMap[c.facultyId] : c.assignedFaculty,
    }));

    return {
      data: enriched,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async getCourseById(id, requestId = null) {
    const course = await Course.findById(id);
    if (!course) {
      const error = new Error(`Course not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    const json = course.toJSON();
    if (json.facultyId) {
      const facultyMap = await this.fetchFacultyBatchMap([json.facultyId], requestId);
      if (facultyMap[json.facultyId]) {
        json.assignedFaculty = facultyMap[json.facultyId];
      }
    }
    return json;
  }

  async createCourse(data, requestId = null) {
    const courseCode = (data.courseCode || data.code || '').trim().toUpperCase();
    const courseName = (data.courseName || data.name || '').trim();
    const assignedFaculty = data.assignedFaculty || data.facultyId || null;

    if (assignedFaculty) {
      await this.verifyFacultyExists(assignedFaculty, requestId);
    }

    const course = await Course.create({
      courseCode,
      courseName,
      department: data.department,
      credits: Number(data.credits) || 3,
      assignedFaculty: assignedFaculty || null,
    });

    return this.getCourseById(course.id, requestId);
  }

  async updateCourse(id, data, requestId = null) {
    const updates = {};
    if (data.courseCode || data.code) {
      updates.courseCode = (data.courseCode || data.code).trim().toUpperCase();
    }
    if (data.courseName || data.name) {
      updates.courseName = (data.courseName || data.name).trim();
    }
    if (data.department) updates.department = data.department.trim();
    if (data.credits !== undefined) updates.credits = Number(data.credits);

    if (data.assignedFaculty !== undefined || data.facultyId !== undefined) {
      const targetFaculty = data.assignedFaculty || data.facultyId || null;
      if (targetFaculty) {
        await this.verifyFacultyExists(targetFaculty, requestId);
      }
      updates.assignedFaculty = targetFaculty;
    }

    const course = await Course.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });
    if (!course) {
      const error = new Error(`Course not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return this.getCourseById(course.id, requestId);
  }

  async assignFaculty(courseId, facultyId, requestId = null) {
    if (facultyId) {
      await this.verifyFacultyExists(facultyId, requestId);
    }
    const course = await Course.findByIdAndUpdate(
      courseId,
      { assignedFaculty: facultyId || null },
      { new: true, runValidators: true }
    );
    if (!course) {
      const error = new Error(`Course not found with ID: ${courseId}`);
      error.statusCode = 404;
      throw error;
    }
    return this.getCourseById(course.id, requestId);
  }

  async enrollStudent(courseId, studentId, requestId = null) {
    try {
      const res = await callService(getStudentServiceUrl(), `/internal/students/${studentId}`, {
        requestId,
        timeoutMs: 2500,
      });
      if (!res?.data) {
        const err = new Error(`Student not found with ID: ${studentId}`);
        err.statusCode = 404;
        throw err;
      }
    } catch (err) {
      if (err.statusCode === 404) throw err;
      logger.warn(`Student validation skipped due to upstream unavailability: ${err.message}`);
    }

    const course = await Course.findByIdAndUpdate(
      courseId,
      { $addToSet: { enrolledStudents: studentId } },
      { new: true }
    );
    if (!course) {
      const error = new Error(`Course not found with ID: ${courseId}`);
      error.statusCode = 404;
      throw error;
    }
    return course.toJSON();
  }

  async unenrollStudent(courseId, studentId) {
    const course = await Course.findByIdAndUpdate(
      courseId,
      { $pull: { enrolledStudents: studentId } },
      { new: true }
    );
    if (!course) {
      const error = new Error(`Course not found with ID: ${courseId}`);
      error.statusCode = 404;
      throw error;
    }
    return course.toJSON();
  }

  async getCourseEnrollments(courseId, requestId = null) {
    const course = await Course.findById(courseId);
    if (!course) {
      const error = new Error(`Course not found with ID: ${courseId}`);
      error.statusCode = 404;
      throw error;
    }
    const ids = course.enrolledStudents.map((s) => s.toString());
    let students = [];
    if (ids.length) {
      try {
        const res = await callService(getStudentServiceUrl(), '/internal/students/batch', {
          method: 'POST',
          body: { ids },
          requestId,
          timeoutMs: 2500,
        });
        students = res?.data || [];
      } catch (err) {
        logger.warn(`Could not fetch enrolled student details: ${err.message}`);
        students = ids.map((id) => ({ id }));
      }
    }
    return {
      courseId: course.id,
      courseCode: course.courseCode,
      courseName: course.courseName,
      enrolledCount: ids.length,
      enrolledStudentIds: ids,
      students,
    };
  }

  async deleteCourse(id, requestId = null) {
    const course = await Course.findByIdAndDelete(id);
    if (!course) {
      const error = new Error(`Course not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    await enqueueAndDispatch([
      {
        eventType: 'course.deleted',
        targetService: 'attendance-service',
        method: 'DELETE',
        path: `/internal/attendance/by-course/${id}`,
        requestId,
      },
    ]);

    return { id, message: 'Course and related attendance records deleted successfully' };
  }

  async unenrollStudentFromAllCourses(studentId) {
    const result = await Course.updateMany(
      { enrolledStudents: studentId },
      { $pull: { enrolledStudents: studentId } }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async getCoursesByFaculty(facultyId) {
    const courses = await Course.find({ assignedFaculty: facultyId }).sort({ courseCode: 1 });
    return courses.map((c) => c.toJSON());
  }

  async unlinkFaculty(facultyId) {
    const result = await Course.updateMany(
      { assignedFaculty: facultyId },
      { $set: { assignedFaculty: null } }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async getCoursesBatch(ids = []) {
    if (!Array.isArray(ids) || !ids.length) return [];
    const courses = await Course.find({ _id: { $in: ids } });
    return courses.map((c) => c.toJSON());
  }

  async getStatsSummary() {
    const [totalCourses, byDepartment, enrollmentAgg] = await Promise.all([
      Course.countDocuments(),
      Course.aggregate([
        { $group: { _id: '$department', courses: { $sum: 1 } } },
        { $project: { department: '$_id', courses: 1, _id: 0 } },
        { $sort: { department: 1 } },
      ]),
      Course.aggregate([
        { $project: { count: { $size: { $ifNull: ['$enrolledStudents', []] } } } },
        { $group: { _id: null, totalEnrollments: { $sum: '$count' } } },
      ]),
    ]);

    return {
      totalCourses,
      totalEnrollments: enrollmentAgg[0]?.totalEnrollments || 0,
      byDepartment,
    };
  }
}

module.exports = new CourseService();
