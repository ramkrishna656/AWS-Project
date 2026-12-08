const { body } = require('express-validator');

const createCourseValidator = [
  body().custom((val, { req }) => {
    const code = req.body.courseCode || req.body.code;
    if (!code || !String(code).trim()) throw new Error('Course code is required');
    return true;
  }),
  body().custom((val, { req }) => {
    const name = req.body.courseName || req.body.name;
    if (!name || !String(name).trim()) throw new Error('Course name is required');
    return true;
  }),
  body('department').trim().notEmpty().withMessage('Department is required'),
  body('credits')
    .notEmpty()
    .withMessage('Credits are required')
    .isFloat({ min: 1, max: 10 })
    .withMessage('Credits must be a number between 1 and 10'),
  body('assignedFaculty').optional({ checkFalsy: true }).isMongoId().withMessage('assignedFaculty must be a valid ObjectId'),
  body('facultyId').optional({ checkFalsy: true }).isMongoId().withMessage('facultyId must be a valid ObjectId'),
];

const updateCourseValidator = [
  body('courseCode').optional().trim().notEmpty().withMessage('Course code cannot be empty'),
  body('code').optional().trim().notEmpty().withMessage('Course code cannot be empty'),
  body('courseName').optional().trim().notEmpty().withMessage('Course name cannot be empty'),
  body('name').optional().trim().notEmpty().withMessage('Course name cannot be empty'),
  body('department').optional().trim().notEmpty().withMessage('Department cannot be empty'),
  body('credits').optional().isFloat({ min: 1, max: 10 }).withMessage('Credits must be between 1 and 10'),
  body('assignedFaculty').optional({ checkFalsy: true }).isMongoId().withMessage('assignedFaculty must be a valid ObjectId'),
  body('facultyId').optional({ checkFalsy: true }).isMongoId().withMessage('facultyId must be a valid ObjectId'),
];

const assignFacultyValidator = [
  body('facultyId')
    .optional({ nullable: true })
    .custom((val) => {
      if (val === null || val === '') return true;
      return /^[a-f\d]{24}$/i.test(String(val));
    })
    .withMessage('facultyId must be a valid ObjectId or null'),
];

const enrollStudentValidator = [
  body('studentId').notEmpty().withMessage('studentId is required').isMongoId().withMessage('studentId must be a valid ObjectId'),
];

module.exports = {
  createCourseValidator,
  updateCourseValidator,
  assignFacultyValidator,
  enrollStudentValidator,
};
