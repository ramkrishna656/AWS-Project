const express = require('express');
const router = express.Router();
const verifyInternalAuth = require('../middleware/internalAuthMiddleware');
const studentService = require('../services/studentService');
const { getOutboxStats, processPendingEvents } = require('../services/outboxProcessor');
const { successResponse } = require('../utils/apiResponse');
const { validateObjectId } = require('../middleware/validateMiddleware');

router.use(verifyInternalAuth);

router.get('/students/stats', async (req, res, next) => {
  try {
    const stats = await studentService.getStatsSummary();
    return successResponse(res, 200, 'Student statistics fetched', stats);
  } catch (error) {
    next(error);
  }
});

router.get('/students/by-user', async (req, res, next) => {
  try {
    const student = await studentService.getStudentByUser({
      userId: req.query.userId,
      email: req.query.email,
    });
    return successResponse(res, 200, 'Student lookup complete', student);
  } catch (error) {
    next(error);
  }
});

router.post('/students/batch', async (req, res, next) => {
  try {
    const list = await studentService.getStudentsBatch(req.body.ids);
    return successResponse(res, 200, 'Students batch fetched', list);
  } catch (error) {
    next(error);
  }
});

router.patch('/students/unlink-user/:userId', async (req, res, next) => {
  try {
    const result = await studentService.unlinkUser(req.params.userId);
    return successResponse(res, 200, 'User unlinked from students', result);
  } catch (error) {
    next(error);
  }
});

router.get('/students/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const student = await studentService.getStudentById(req.params.id);
    return successResponse(res, 200, 'Student retrieved', student);
  } catch (error) {
    next(error);
  }
});

router.patch('/students/:id/link-user', validateObjectId('id'), async (req, res, next) => {
  try {
    const student = await studentService.linkUser(req.params.id, req.body.userId);
    return successResponse(res, 200, 'User linked to student', student);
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
