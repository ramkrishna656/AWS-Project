const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validate, validateObjectId } = require('../middleware/validateMiddleware');
const { createUserValidator, updateProfileValidator } = require('../validators/userValidator');

router.get('/profile', authenticate, userController.getProfile);
router.put('/profile', authenticate, updateProfileValidator, validate, userController.updateProfile);

router.get('/', authenticate, authorizeRoles('admin'), userController.getAllUsers);
router.post('/', authenticate, authorizeRoles('admin'), createUserValidator, validate, userController.createUser);
router.delete('/:id', authenticate, authorizeRoles('admin'), validateObjectId('id'), userController.deleteUser);

module.exports = router;
