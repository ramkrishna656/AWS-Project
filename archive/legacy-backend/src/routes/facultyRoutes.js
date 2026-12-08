const express = require('express');
const router = express.Router();
const facultyController = require('../controllers/facultyController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const { createFacultyValidator, updateFacultyValidator } = require('../validators/facultyValidator');

// Read operations: Admin and Faculty can view faculty list
router.get('/', authenticate, authorizeRoles('admin', 'faculty'), facultyController.getAllFaculty);
router.get('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), facultyController.getFacultyById);

// Write operations: Admin only
router.post('/', authenticate, authorizeRoles('admin'), createFacultyValidator, validate, facultyController.createFaculty);
router.put('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), updateFacultyValidator, validate, facultyController.updateFaculty);
router.delete('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), facultyController.deleteFaculty);

module.exports = router;
