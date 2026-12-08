const dashboardService = require('../services/dashboardService');
const { successResponse } = require('../utils/apiResponse');

class DashboardController {
  async getStats(req, res, next) {
    try {
      const stats = await dashboardService.getDashboardStats(req.user);
      return successResponse(res, 200, 'Dashboard statistics fetched successfully', stats);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new DashboardController();
