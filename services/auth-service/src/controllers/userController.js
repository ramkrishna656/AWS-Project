const userService = require('../services/userService');
const { successResponse } = require('../utils/apiResponse');

class UserController {
  async getAllUsers(req, res, next) {
    try {
      const users = await userService.getAllUsers(req.headers['x-request-id']);
      return successResponse(res, 200, 'Users fetched successfully', users);
    } catch (error) {
      next(error);
    }
  }

  async createUser(req, res, next) {
    try {
      const user = await userService.createUser(req.body, req.headers['x-request-id']);
      return successResponse(res, 201, 'User account created successfully', user);
    } catch (error) {
      next(error);
    }
  }

  async deleteUser(req, res, next) {
    try {
      const result = await userService.deleteUser(
        req.params.id,
        req.user.id,
        req.headers['x-request-id']
      );
      return successResponse(res, 200, 'User account deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const updatedUser = await userService.updateProfile(req.user.id, req.body);
      return successResponse(res, 200, 'Profile updated successfully', updatedUser);
    } catch (error) {
      next(error);
    }
  }

  async getProfile(req, res, next) {
    try {
      const user = await userService.getUserById(req.user.id);
      return successResponse(res, 200, 'Profile fetched successfully', user);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();
