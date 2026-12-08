const express = require('express');
const router = express.Router();
const verifyInternalAuth = require('../middleware/internalAuthMiddleware');
const announcementService = require('../services/announcementService');
const { successResponse } = require('../utils/apiResponse');

router.use(verifyInternalAuth);

router.get('/announcements/recent', async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 4;
    const role = req.query.role || 'admin';
    const data = await announcementService.getRecentSummary(limit, role);
    return successResponse(res, 200, 'Recent announcements fetched', data);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
