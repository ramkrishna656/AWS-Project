const { body } = require('express-validator');

const createFacultyValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Faculty name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters'),
  body('employeeId')
    .trim()
    .notEmpty()
    .withMessage('Employee ID is required')
    .toUpperCase(),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('department')
    .trim()
    .notEmpty()
    .withMessage('Department is required'),
  body('designation')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Designation cannot be empty'),
  body('status')
    .optional()
    .isIn(['Active', 'On Leave', 'Retired'])
    .withMessage('Status must be Active, On Leave, or Retired'),
];

const updateFacultyValidator = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Name cannot be empty'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('department')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Department cannot be empty'),
  body('designation')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Designation cannot be empty'),
  body('status')
    .optional()
    .isIn(['Active', 'On Leave', 'Retired'])
    .withMessage('Status must be Active, On Leave, or Retired'),
];

module.exports = {
  createFacultyValidator,
  updateFacultyValidator,
};
