const authService = require('../services/authService');
const { successResponse } = require('../utils/apiResponse');

class AuthController {
  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password, req.headers['x-request-id']);
      return successResponse(res, 200, 'Login successful', result);
    } catch (error) {
      next(error);
    }
  }

  async getSetupStatus(req, res, next) {
    try {
      const status = await authService.getSetupStatus();
      return successResponse(res, 200, 'Setup status fetched', status);
    } catch (error) {
      next(error);
    }
  }

  async setupAdmin(req, res, next) {
    try {
      const result = await authService.createFirstAdmin(req.body);
      return successResponse(res, 201, 'Administrator created successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async getMe(req, res, next) {
    try {
      const user = await authService.getCurrentUser(req.user.id, req.headers['x-request-id']);
      return successResponse(res, 200, 'Current user profile retrieved', user);
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res, next) {
    try {
      return successResponse(res, 200, 'Logged out successfully. Invalidate client token.');
    } catch (error) {
      next(error);
    }
  }

  async verify(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      const token = req.body?.token || (authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null);
      if (!token) {
        const err = new Error('Token is required');
        err.statusCode = 400;
        throw err;
      }
      const result = await authService.verifyAccessToken(token);
      return successResponse(res, 200, 'Token is valid', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
