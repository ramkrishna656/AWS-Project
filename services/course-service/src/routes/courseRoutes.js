const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const {
  createCourseValidator,
  updateCourseValidator,
  assignFacultyValidator,
  enrollStudentValidator,
} = require('../validators/courseValidator');

router.get('/', authenticate, courseController.getAllCourses);
router.get('/:id', authenticate, validateObjectId('id'), courseController.getCourseById);
router.get('/:id/enrollments', authenticate, validateObjectId('id'), courseController.getEnrollments);

router.post('/', authenticate, authorizeRoles('admin'), createCourseValidator, validate, courseController.createCourse);
router.put('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), updateCourseValidator, validate, courseController.updateCourse);
router.put('/:id/assign-faculty', authenticate, authorizeRoles('admin'), validateObjectId('id'), assignFacultyValidator, validate, courseController.assignFaculty);
router.post('/:id/enroll', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), enrollStudentValidator, validate, courseController.enrollStudent);
router.delete('/:id/enroll/:studentId', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), validateObjectId('studentId'), courseController.unenrollStudent);
router.delete('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), courseController.deleteCourse);

module.exports = router;
