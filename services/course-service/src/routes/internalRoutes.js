const express = require('express');
const router = express.Router();
const verifyInternalAuth = require('../middleware/internalAuthMiddleware');
const courseService = require('../services/courseService');
const { getOutboxStats, processPendingEvents } = require('../services/outboxProcessor');
const { successResponse } = require('../utils/apiResponse');
const { validateObjectId } = require('../middleware/validateMiddleware');

router.use(verifyInternalAuth);

router.get('/courses/stats', async (req, res, next) => {
  try {
    const stats = await courseService.getStatsSummary();
    return successResponse(res, 200, 'Course statistics fetched', stats);
  } catch (error) {
    next(error);
  }
});

router.get('/courses/by-faculty/:facultyId', validateObjectId('facultyId'), async (req, res, next) => {
  try {
    const courses = await courseService.getCoursesByFaculty(req.params.facultyId);
    return successResponse(res, 200, 'Faculty courses retrieved', courses);
  } catch (error) {
    next(error);
  }
});

router.patch('/courses/unlink-faculty/:facultyId', async (req, res, next) => {
  try {
    const result = await courseService.unlinkFaculty(req.params.facultyId);
    return successResponse(res, 200, 'Faculty unlinked from courses', result);
  } catch (error) {
    next(error);
  }
});

router.patch('/courses/unenroll-student/:studentId', async (req, res, next) => {
  try {
    const result = await courseService.unenrollStudentFromAllCourses(req.params.studentId);
    return successResponse(res, 200, 'Student unenrolled from courses', result);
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

router.post('/courses/batch', async (req, res, next) => {
  try {
    const list = await courseService.getCoursesBatch(req.body.ids);
    return successResponse(res, 200, 'Courses batch fetched', list);
  } catch (error) {
    next(error);
  }
});

router.get('/courses/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const course = await courseService.getCourseById(req.params.id);
    return successResponse(res, 200, 'Course retrieved', course);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
