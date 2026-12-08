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
      const student = await studentService.getStudentById(req.params.id);
      return successResponse(res, 200, 'Student details retrieved', student);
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
      const result = await studentService.deleteStudent(req.params.id);
      return successResponse(res, 200, 'Student deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new StudentController();
