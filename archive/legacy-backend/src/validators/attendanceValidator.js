const { body } = require('express-validator');

const createAttendanceValidator = [
  body()
    .custom((val, { req }) => {
      const student = req.body.student || req.body.studentId;
      if (!student || !String(student).trim()) {
        throw new Error('Student reference or studentId is required');
      }
      return true;
    }),
  body()
    .custom((val, { req }) => {
      const course = req.body.course || req.body.courseId;
      if (!course || !String(course).trim()) {
        throw new Error('Course reference or courseId is required');
      }
      return true;
    }),
  body('date')
    .notEmpty()
    .withMessage('Date is required')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Date must be formatted as YYYY-MM-DD'),
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['Present', 'Absent', 'Late'])
    .withMessage('Status must be Present, Absent, or Late'),
];

const updateAttendanceValidator = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['Present', 'Absent', 'Late'])
    .withMessage('Status must be Present, Absent, or Late'),
];

module.exports = {
  createAttendanceValidator,
  updateAttendanceValidator,
};
