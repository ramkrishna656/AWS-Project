const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const {
  createStudentValidator,
  updateStudentValidator,
  updateMyProfileValidator,
} = require('../validators/studentValidator');

router.get('/profile/me', authenticate, studentController.getMyProfile);
router.put(
  '/profile/me',
  authenticate,
  authorizeRoles('student'),
  updateMyProfileValidator,
  validate,
  studentController.updateMyProfile
);

router.get('/', authenticate, authorizeRoles('admin', 'faculty'), studentController.getAllStudents);
router.get('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), studentController.getStudentById);

router.post('/', authenticate, authorizeRoles('admin'), createStudentValidator, validate, studentController.createStudent);
router.put('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), updateStudentValidator, validate, studentController.updateStudent);
router.delete('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), studentController.deleteStudent);

module.exports = router;
