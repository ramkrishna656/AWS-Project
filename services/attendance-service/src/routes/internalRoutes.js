const express = require('express');
const router = express.Router();
const verifyInternalAuth = require('../middleware/internalAuthMiddleware');
const attendanceService = require('../services/attendanceService');
const { successResponse } = require('../utils/apiResponse');

router.use(verifyInternalAuth);

router.get('/attendance/stats', async (req, res, next) => {
  try {
    const stats = await attendanceService.getStatsSummary(
      {
        studentId: req.query.studentId,
        userId: req.query.userId,
        email: req.query.email,
      },
      req.headers['x-request-id']
    );
    return successResponse(res, 200, 'Attendance statistics fetched', stats);
  } catch (error) {
    next(error);
  }
});

router.delete('/attendance/by-student/:studentId', async (req, res, next) => {
  try {
    const result = await attendanceService.deleteByStudent(req.params.studentId);
    return successResponse(res, 200, 'Student attendance records deleted', result);
  } catch (error) {
    next(error);
  }
});

router.delete('/attendance/by-course/:courseId', async (req, res, next) => {
  try {
    const result = await attendanceService.deleteByCourse(req.params.courseId);
    return successResponse(res, 200, 'Course attendance records deleted', result);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
