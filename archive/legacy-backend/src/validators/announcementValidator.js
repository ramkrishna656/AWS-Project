const { body } = require('express-validator');

const createAnnouncementValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Announcement title is required')
    .isLength({ max: 200 })
    .withMessage('Title cannot exceed 200 characters'),
  body('content')
    .trim()
    .notEmpty()
    .withMessage('Announcement content is required'),
  body('category')
    .optional()
    .trim(),
  body('author')
    .optional()
    .trim(),
];

const updateAnnouncementValidator = [
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Title cannot be empty')
    .isLength({ max: 200 }),
  body('content')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Content cannot be empty'),
  body('category')
    .optional()
    .trim(),
];

module.exports = {
  createAnnouncementValidator,
  updateAnnouncementValidator,
};
