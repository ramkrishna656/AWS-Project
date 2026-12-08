const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const { createStudentValidator, updateStudentValidator } = require('../validators/studentValidator');

// Read operations: Admin and Faculty can view students
router.get('/', authenticate, authorizeRoles('admin', 'faculty'), studentController.getAllStudents);
router.get('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), studentController.getStudentById);

// Write operations: Admin only
router.post('/', authenticate, authorizeRoles('admin'), createStudentValidator, validate, studentController.createStudent);
router.put('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), updateStudentValidator, validate, studentController.updateStudent);
router.delete('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), studentController.deleteStudent);

module.exports = router;
