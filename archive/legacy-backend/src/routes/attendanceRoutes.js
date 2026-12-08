const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const { createAttendanceValidator, updateAttendanceValidator } = require('../validators/attendanceValidator');

// Read operations: All authenticated users (students automatically scoped to own attendance in service)
router.get('/', authenticate, attendanceController.getAttendance);

// Write operations: Admin and Faculty only
router.post('/', authenticate, authorizeRoles('admin', 'faculty'), createAttendanceValidator, validate, attendanceController.markAttendance);
router.put('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), updateAttendanceValidator, validate, attendanceController.updateAttendance);
router.delete('/:id', authenticate, authorizeRoles('admin', 'faculty'), validateObjectId('id'), attendanceController.deleteAttendance);

module.exports = router;
