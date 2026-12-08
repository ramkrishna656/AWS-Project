const facultyService = require('../services/facultyService');
const { successResponse } = require('../utils/apiResponse');

class FacultyController {
  async getAllFaculty(req, res, next) {
    try {
      const result = await facultyService.getAllFaculty(req.query);
      return successResponse(res, 200, 'Faculty members fetched successfully', result.data, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async getFacultyById(req, res, next) {
    try {
      const faculty = await facultyService.getFacultyById(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Faculty details retrieved', faculty);
    } catch (error) {
      next(error);
    }
  }

  async getMyProfile(req, res, next) {
    try {
      const faculty = await facultyService.getFacultyByUser({
        userId: req.user.id,
        email: req.user.email,
      });
      if (!faculty) {
        const err = new Error('Faculty profile not found.');
        err.statusCode = 404;
        throw err;
      }
      return successResponse(res, 200, 'Faculty profile retrieved', faculty);
    } catch (error) {
      next(error);
    }
  }

  async getAssignments(req, res, next) {
    try {
      const assignments = await facultyService.getFacultyAssignments(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Faculty assignments retrieved', assignments);
    } catch (error) {
      next(error);
    }
  }

  async createFaculty(req, res, next) {
    try {
      const faculty = await facultyService.createFaculty(req.body);
      return successResponse(res, 201, 'Faculty member created successfully', faculty);
    } catch (error) {
      next(error);
    }
  }

  async updateFaculty(req, res, next) {
    try {
      const faculty = await facultyService.updateFaculty(req.params.id, req.body);
      return successResponse(res, 200, 'Faculty member updated successfully', faculty);
    } catch (error) {
      next(error);
    }
  }

  async deleteFaculty(req, res, next) {
    try {
      const result = await facultyService.deleteFaculty(req.params.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Faculty member deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new FacultyController();
