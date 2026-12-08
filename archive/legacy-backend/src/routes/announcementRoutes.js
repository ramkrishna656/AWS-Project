const express = require('express');
const router = express.Router();
const announcementController = require('../controllers/announcementController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const { createAnnouncementValidator, updateAnnouncementValidator } = require('../validators/announcementValidator');

// Read operations: Available to all authenticated users
router.get('/', authenticate, announcementController.getAllAnnouncements);
router.get('/:id', authenticate, validateObjectId('id'), announcementController.getAnnouncementById);

// Write operations: Admin and Faculty can broadcast announcements
router.post('/', authenticate, authorizeRoles('admin', 'faculty'), createAnnouncementValidator, validate, announcementController.createAnnouncement);
router.put('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), updateAnnouncementValidator, validate, announcementController.updateAnnouncement);
router.delete('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), announcementController.deleteAnnouncement);

module.exports = router;
