const express = require('express');
const router = express.Router();
const verifyInternalAuth = require('../middleware/internalAuthMiddleware');
const authService = require('../services/authService');
const userService = require('../services/userService');
const { getOutboxStats, processPendingEvents } = require('../services/outboxProcessor');
const { successResponse } = require('../utils/apiResponse');

router.use(verifyInternalAuth);

router.post('/auth/verify', async (req, res, next) => {
  try {
    const result = await authService.verifyAccessToken(req.body.token);
    return successResponse(res, 200, 'Token verified', result);
  } catch (error) {
    next(error);
  }
});

router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.params.id);
    return successResponse(res, 200, 'User fetched', user);
  } catch (error) {
    next(error);
  }
});

router.patch('/users/unlink-student/:studentId', async (req, res, next) => {
  try {
    const result = await userService.unlinkStudentProfile(req.params.studentId);
    return successResponse(res, 200, 'Student profile unlinked', result);
  } catch (error) {
    next(error);
  }
});

router.patch('/users/unlink-faculty/:facultyId', async (req, res, next) => {
  try {
    const result = await userService.unlinkFacultyProfile(req.params.facultyId);
    return successResponse(res, 200, 'Faculty profile unlinked', result);
  } catch (error) {
    next(error);
  }
});

router.get('/outbox', async (req, res, next) => {
  try {
    const stats = await getOutboxStats();
    return successResponse(res, 200, 'Outbox status fetched', stats);
  } catch (error) {
    next(error);
  }
});

router.post('/outbox/process', async (req, res, next) => {
  try {
    const force = req.query.force === 'true';
    const result = await processPendingEvents({ force });
    return successResponse(res, 200, 'Outbox events processed', result);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
