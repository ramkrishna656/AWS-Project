const express = require('express');
const router = express.Router();
const announcementController = require('../controllers/announcementController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const {
  createAnnouncementValidator,
  updateAnnouncementValidator,
  visibilityValidator,
} = require('../validators/announcementValidator');

router.get('/', authenticate, announcementController.getAllAnnouncements);
router.get('/:id', authenticate, validateObjectId('id'), announcementController.getAnnouncementById);

router.post('/', authenticate, authorizeRoles('admin', 'faculty'), createAnnouncementValidator, validate, announcementController.createAnnouncement);
router.put('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), updateAnnouncementValidator, validate, announcementController.updateAnnouncement);
router.patch('/:id/visibility', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), visibilityValidator, validate, announcementController.updateVisibility);
router.post('/:id/publish', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), announcementController.publishAnnouncement);
router.delete('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), announcementController.deleteAnnouncement);

module.exports = router;
