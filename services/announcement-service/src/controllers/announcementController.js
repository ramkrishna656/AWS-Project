const announcementService = require('../services/announcementService');
const { successResponse } = require('../utils/apiResponse');

class AnnouncementController {
  async getAllAnnouncements(req, res, next) {
    try {
      const result = await announcementService.getAllAnnouncements(req.query, req.user);
      return successResponse(res, 200, 'Announcements fetched successfully', result.data, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async getAnnouncementById(req, res, next) {
    try {
      const announcement = await announcementService.getAnnouncementById(req.params.id);
      return successResponse(res, 200, 'Announcement details retrieved', announcement);
    } catch (error) {
      next(error);
    }
  }

  async createAnnouncement(req, res, next) {
    try {
      const announcement = await announcementService.createAnnouncement(req.body, req.user);
      return successResponse(res, 201, 'Announcement created successfully', announcement);
    } catch (error) {
      next(error);
    }
  }

  async updateAnnouncement(req, res, next) {
    try {
      const announcement = await announcementService.updateAnnouncement(req.params.id, req.body);
      return successResponse(res, 200, 'Announcement updated successfully', announcement);
    } catch (error) {
      next(error);
    }
  }

  async updateVisibility(req, res, next) {
    try {
      const announcement = await announcementService.updateVisibility(req.params.id, req.body);
      return successResponse(res, 200, 'Announcement visibility updated', announcement);
    } catch (error) {
      next(error);
    }
  }

  async publishAnnouncement(req, res, next) {
    try {
      const announcement = await announcementService.publishAnnouncement(req.params.id);
      return successResponse(res, 200, 'Announcement published successfully', announcement);
    } catch (error) {
      next(error);
    }
  }

  async deleteAnnouncement(req, res, next) {
    try {
      const result = await announcementService.deleteAnnouncement(req.params.id);
      return successResponse(res, 200, 'Announcement deleted successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AnnouncementController();
