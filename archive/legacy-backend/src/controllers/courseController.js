const courseService = require('../services/courseService');
const { successResponse } = require('../utils/apiResponse');

class CourseController {
  async getAllCourses(req, res, next) {
    try {
      const result = await courseService.getAllCourses(req.query);
      return successResponse(res, 200, 'Courses fetched successfully', result.data, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async getCourseById(req, res, next) {
    try {
      const course = await courseService.getCourseById(req.params.id);
      return successResponse(res, 200, 'Course details retrieved', course);
    } catch (error) {
      next(error);
    }
  }

  async createCourse(req, res, next) {
    try {
      const course = await courseService.createCourse(req.body);
      return successResponse(res, 201, 'Course created successfully', course);
    } catch (error) {
      next(error);
    }
  }

  async updateCourse(req, res, next) {
    try {
      const course = await courseService.updateCourse(req.params.id, req.body);
      return successResponse(res, 200, 'Course updated successfully', course);
    } catch (error) {
      next(error);
    }
  }

  async deleteCourse(req, res, next) {
    try {
      const result = await courseService.deleteCourse(req.params.id);
      return successResponse(res, 200, 'Course deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CourseController();
