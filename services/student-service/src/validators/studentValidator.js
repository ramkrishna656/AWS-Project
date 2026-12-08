const { body } = require('express-validator');

const createStudentValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Student name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters'),
  body().custom((val, { req }) => {
    const sid = req.body.studentId || req.body.rollNo;
    if (!sid || !String(sid).trim()) {
      throw new Error('Student ID or Roll No is required');
    }
    return true;
  }),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('department').trim().notEmpty().withMessage('Department is required'),
  body('semester')
    .optional()
    .isInt({ min: 1, max: 8 })
    .withMessage('Semester must be an integer between 1 and 8'),
  body('status')
    .optional()
    .isIn(['Active', 'Inactive', 'Graduated', 'Suspended'])
    .withMessage('Status must be Active, Inactive, Graduated, or Suspended'),
];

const updateStudentValidator = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }),
  body('email').optional().trim().isEmail().withMessage('Please provide a valid email address').normalizeEmail(),
  body('department').optional().trim().notEmpty().withMessage('Department cannot be empty'),
  body('semester').optional().isInt({ min: 1, max: 8 }).withMessage('Semester must be an integer between 1 and 8'),
  body('status')
    .optional()
    .isIn(['Active', 'Inactive', 'Graduated', 'Suspended'])
    .withMessage('Status must be Active, Inactive, Graduated, or Suspended'),
];

const updateMyProfileValidator = [
  body('phone').optional().trim(),
  body('year').optional().trim().notEmpty().withMessage('Year cannot be empty'),
];

module.exports = { createStudentValidator, updateStudentValidator, updateMyProfileValidator };
