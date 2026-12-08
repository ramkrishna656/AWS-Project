const { body } = require('express-validator');

const loginValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const setupAdminValidator = [
  body('fullName').optional().trim(),
  body('name').optional().trim(),
  body().custom((value, { req }) => {
    const name = req.body.fullName || req.body.name;
    if (!name || !name.trim()) {
      throw new Error('Name is required');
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
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
];

const registerValidator = [
  ...setupAdminValidator,
  body('role')
    .optional()
    .isIn(['admin', 'faculty', 'student'])
    .withMessage('Role must be admin, faculty, or student'),
];

module.exports = { loginValidator, setupAdminValidator, registerValidator };
