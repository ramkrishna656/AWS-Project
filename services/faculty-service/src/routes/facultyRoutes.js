const express = require('express');
const router = express.Router();
const facultyController = require('../controllers/facultyController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const { createFacultyValidator, updateFacultyValidator } = require('../validators/facultyValidator');

router.get('/profile/me', authenticate, authorizeRoles('faculty', 'admin'), facultyController.getMyProfile);
router.get('/:id/assignments', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), facultyController.getAssignments);

router.get('/', authenticate, authorizeRoles('admin', 'faculty'), facultyController.getAllFaculty);
router.get('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), facultyController.getFacultyById);

router.post('/', authenticate, authorizeRoles('admin'), createFacultyValidator, validate, facultyController.createFaculty);
router.put('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), updateFacultyValidator, validate, facultyController.updateFaculty);
router.delete('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), facultyController.deleteFaculty);

module.exports = router;
