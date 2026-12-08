const express = require('express');
const router = express.Router();
const verifyInternalAuth = require('../middleware/internalAuthMiddleware');
const facultyService = require('../services/facultyService');
const { getOutboxStats, processPendingEvents } = require('../services/outboxProcessor');
const { successResponse } = require('../utils/apiResponse');
const { validateObjectId } = require('../middleware/validateMiddleware');

router.use(verifyInternalAuth);

router.get('/faculty/stats', async (req, res, next) => {
  try {
    const stats = await facultyService.getStatsSummary();
    return successResponse(res, 200, 'Faculty statistics fetched', stats);
  } catch (error) {
    next(error);
  }
});

router.post('/faculty/batch', async (req, res, next) => {
  try {
    const list = await facultyService.getFacultyBatch(req.body.ids);
    return successResponse(res, 200, 'Faculty batch fetched', list);
  } catch (error) {
    next(error);
  }
});

router.patch('/faculty/unlink-user/:userId', async (req, res, next) => {
  try {
    const result = await facultyService.unlinkUser(req.params.userId);
    return successResponse(res, 200, 'User unlinked from faculty', result);
  } catch (error) {
    next(error);
  }
});

router.get('/faculty/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const faculty = await facultyService.getFacultyById(req.params.id);
    return successResponse(res, 200, 'Faculty retrieved', faculty);
  } catch (error) {
    next(error);
  }
});

router.patch('/faculty/:id/link-user', validateObjectId('id'), async (req, res, next) => {
  try {
    const faculty = await facultyService.linkUser(req.params.id, req.body.userId);
    return successResponse(res, 200, 'User linked to faculty', faculty);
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
