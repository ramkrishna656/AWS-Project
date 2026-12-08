const studentService = require('../services/studentService');
const { successResponse } = require('../utils/apiResponse');

class StudentController {
  async getAllStudents(req, res, next) {
    try {
      const result = await studentService.getAllStudents(req.query);
      return successResponse(res, 200, 'Students fetched successfully', result.data, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async getStudentById(req, res, next) {
    try {
      const student = await studentService.getStudentById(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Student details retrieved', student);
    } catch (error) {
      next(error);
    }
  }

  async getMyProfile(req, res, next) {
    try {
      const student = await studentService.getStudentByUser({
        userId: req.user.id,
        email: req.user.email,
      });
      if (!student) {
        const err = new Error('Student profile not found.');
        err.statusCode = 404;
        throw err;
      }
      return successResponse(res, 200, 'Student profile retrieved', student);
    } catch (error) {
      next(error);
    }
  }

  async updateMyProfile(req, res, next) {
    try {
      const student = await studentService.updateOwnProfile(req.user, req.body);
      return successResponse(res, 200, 'Student profile updated successfully', student);
    } catch (error) {
      next(error);
    }
  }

  async createStudent(req, res, next) {
    try {
      const student = await studentService.createStudent(req.body);
      return successResponse(res, 201, 'Student created successfully', student);
    } catch (error) {
      next(error);
    }
  }

  async updateStudent(req, res, next) {
    try {
      const student = await studentService.updateStudent(req.params.id, req.body);
      return successResponse(res, 200, 'Student updated successfully', student);
    } catch (error) {
      next(error);
    }
  }

  async deleteStudent(req, res, next) {
    try {
      const result = await studentService.deleteStudent(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Student deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new StudentController();
