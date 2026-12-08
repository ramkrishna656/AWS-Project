const dashboardService = require('../services/dashboardService');
const { successResponse } = require('../utils/apiResponse');

class DashboardController {
  async getStats(req, res, next) {
    try {
      const forceRefresh = req.query.refresh === 'true';
      const stats = await dashboardService.getDashboardStats(req.user, {
        requestId: req.headers['x-request-id'],
        forceRefresh,
      });
      return successResponse(res, 200, 'Dashboard statistics fetched successfully', stats);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new DashboardController();
