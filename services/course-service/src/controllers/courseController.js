const courseService = require('../services/courseService');
const { successResponse } = require('../utils/apiResponse');

class CourseController {
  async getAllCourses(req, res, next) {
    try {
      const result = await courseService.getAllCourses(req.query, req.headers['x-request-id']);
      return successResponse(res, 200, 'Courses fetched successfully', result.data, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async getCourseById(req, res, next) {
    try {
      const course = await courseService.getCourseById(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Course details retrieved', course);
    } catch (error) {
      next(error);
    }
  }

  async createCourse(req, res, next) {
    try {
      const course = await courseService.createCourse(req.body, req.headers['x-request-id']);
      return successResponse(res, 201, 'Course created successfully', course);
    } catch (error) {
      next(error);
    }
  }

  async updateCourse(req, res, next) {
    try {
      const course = await courseService.updateCourse(req.params.id, req.body, req.headers['x-request-id']);
      return successResponse(res, 200, 'Course updated successfully', course);
    } catch (error) {
      next(error);
    }
  }

  async assignFaculty(req, res, next) {
    try {
      const course = await courseService.assignFaculty(
        req.params.id,
        req.body.facultyId || null,
        req.headers['x-request-id']
      );
      return successResponse(res, 200, 'Faculty assigned to course successfully', course);
    } catch (error) {
      next(error);
    }
  }

  async getEnrollments(req, res, next) {
    try {
      const data = await courseService.getCourseEnrollments(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Course enrollments retrieved', data);
    } catch (error) {
      next(error);
    }
  }

  async enrollStudent(req, res, next) {
    try {
      const course = await courseService.enrollStudent(
        req.params.id,
        req.body.studentId,
        req.headers['x-request-id']
      );
      return successResponse(res, 200, 'Student enrolled in course successfully', course);
    } catch (error) {
      next(error);
    }
  }

  async unenrollStudent(req, res, next) {
    try {
      const course = await courseService.unenrollStudent(req.params.id, req.params.studentId);
      return successResponse(res, 200, 'Student removed from course successfully', course);
    } catch (error) {
      next(error);
    }
  }

  async deleteCourse(req, res, next) {
    try {
      const result = await courseService.deleteCourse(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Course deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CourseController();
