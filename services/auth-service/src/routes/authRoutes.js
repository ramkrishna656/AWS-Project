const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authenticate = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { loginValidator, setupAdminValidator } = require('../validators/authValidator');

router.post('/login', loginValidator, validate, authController.login);
router.get('/setup-status', authController.getSetupStatus);
router.post('/setup', setupAdminValidator, validate, authController.setupAdmin);
router.get('/me', authenticate, authController.getMe);
router.post('/logout', authenticate, authController.logout);
router.post('/verify', authController.verify);

module.exports = router;
