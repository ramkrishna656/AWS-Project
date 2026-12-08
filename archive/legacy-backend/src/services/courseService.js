const Course = require('../models/Course');
const Attendance = require('../models/Attendance');

class CourseService {
  async getAllCourses(query = {}) {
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
      filter.$or = [
        { courseCode: regex },
        { courseName: regex },
      ];
    }

    if (department && department.trim()) {
      filter.department = department.trim();
    }

    if (facultyId && facultyId.trim()) {
      filter.assignedFaculty = facultyId.trim();
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .populate('assignedFaculty', 'name employeeId email department')
        .sort(sort)
        .skip(skip)
        .limit(limitNum),
      Course.countDocuments(filter),
    ]);

    return {
      data: courses.map((c) => c.toJSON()),
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async getCourseById(id) {
    const course = await Course.findById(id).populate(
      'assignedFaculty',
      'name employeeId email department'
    );
    if (!course) {
      const error = new Error(`Course not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return course.toJSON();
  }

  async createCourse(data) {
    const courseCode = (data.courseCode || data.code || '').trim().toUpperCase();
    const courseName = (data.courseName || data.name || '').trim();
    const assignedFaculty = data.assignedFaculty || data.facultyId || null;

    const payload = {
      courseCode,
      courseName,
      department: data.department,
      credits: Number(data.credits) || 3,
      assignedFaculty: assignedFaculty || null,
    };

    const course = await Course.create(payload);
    await course.populate('assignedFaculty', 'name employeeId email department');
    return course.toJSON();
  }

  async updateCourse(id, data) {
    const updates = {};
    if (data.courseCode || data.code) {
      updates.courseCode = (data.courseCode || data.code).trim().toUpperCase();
    }
    if (data.courseName || data.name) {
      updates.courseName = (data.courseName || data.name).trim();
    }
    if (data.department) {
      updates.department = data.department.trim();
    }
    if (data.credits !== undefined) {
      updates.credits = Number(data.credits);
    }
    if (data.assignedFaculty !== undefined || data.facultyId !== undefined) {
      updates.assignedFaculty = data.assignedFaculty || data.facultyId || null;
    }

    const course = await Course.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).populate('assignedFaculty', 'name employeeId email department');

    if (!course) {
      const error = new Error(`Course not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    return course.toJSON();
  }

  async deleteCourse(id) {
    const course = await Course.findByIdAndDelete(id);
    if (!course) {
      const error = new Error(`Course not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    // Clean up attendance records for this course
    await Attendance.deleteMany({ course: id });

    return { id, message: 'Course and related attendance records deleted successfully' };
  }
}

module.exports = new CourseService();
