const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const { createCourseValidator, updateCourseValidator } = require('../validators/courseValidator');

// Read operations: Available to all authenticated users
router.get('/', authenticate, courseController.getAllCourses);
router.get('/:id', authenticate, validateObjectId('id'), courseController.getCourseById);

// Write operations: Admin only
router.post('/', authenticate, authorizeRoles('admin'), createCourseValidator, validate, courseController.createCourse);
router.put('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), updateCourseValidator, validate, courseController.updateCourse);
router.delete('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), courseController.deleteCourse);

module.exports = router;
