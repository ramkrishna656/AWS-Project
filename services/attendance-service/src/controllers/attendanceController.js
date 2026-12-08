const attendanceService = require('../services/attendanceService');
const { successResponse } = require('../utils/apiResponse');

class AttendanceController {
  async getAttendance(req, res, next) {
    try {
      const result = await attendanceService.getAttendance(
        req.query,
        req.user,
        req.headers['x-request-id']
      );
      return successResponse(res, 200, 'Attendance records fetched', result.data, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async markAttendance(req, res, next) {
    try {
      const record = await attendanceService.markAttendance(req.body, req.headers['x-request-id']);
      return successResponse(res, 201, 'Attendance marked successfully', record);
    } catch (error) {
      next(error);
    }
  }

  async updateAttendance(req, res, next) {
    try {
      const record = await attendanceService.updateAttendance(
        req.params.id,
        req.body,
        req.headers['x-request-id']
      );
      return successResponse(res, 200, 'Attendance updated successfully', record);
    } catch (error) {
      next(error);
    }
  }

  async deleteAttendance(req, res, next) {
    try {
      const result = await attendanceService.deleteAttendance(req.params.id);
      return successResponse(res, 200, 'Attendance record deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async getPercentage(req, res, next) {
    try {
      const result = await attendanceService.calculatePercentage(
        req.query,
        req.user,
        req.headers['x-request-id']
      );
      return successResponse(res, 200, 'Attendance percentage calculated', result);
    } catch (error) {
      next(error);
    }
  }

  async getReports(req, res, next) {
    try {
      const report = await attendanceService.generateReport(req.query, req.headers['x-request-id']);
      return successResponse(res, 200, 'Attendance report generated', report);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AttendanceController();
