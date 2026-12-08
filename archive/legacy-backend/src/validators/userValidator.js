const { body } = require('express-validator');

const createUserValidator = [
  body()
    .custom((val, { req }) => {
      const name = req.body.name || req.body.fullName;
      if (!name || !String(name).trim()) {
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
  body('role')
    .notEmpty()
    .withMessage('Role is required')
    .isIn(['admin', 'faculty', 'student'])
    .withMessage('Role must be admin, faculty, or student'),
  body('recordId')
    .optional({ checkFalsy: true })
    .isMongoId()
    .withMessage('recordId must be a valid ObjectId'),
];

const updateProfileValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required and cannot be empty'),
  body('phone')
    .optional()
    .trim(),
];

module.exports = {
  createUserValidator,
  updateProfileValidator,
};
