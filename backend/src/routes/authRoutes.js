const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  registerStudent,
  loginUser,
  getMe,
  updateProfile,
  setupFirstAdmin,
  changePassword,
  requestPasswordReset,
  resetPassword,
  getNotifications,
  readNotification,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/securityMiddleware');
const { validate } = require('../middleware/validationMiddleware');

router.post('/register',
  authLimiter,
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('email').trim().isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters'),
  validate,
  registerStudent
);
router.post('/setup-admin',
  authLimiter,
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('email').trim().isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters'),
  body('setupKey').trim().notEmpty().withMessage('Setup key is required'),
  validate,
  setupFirstAdmin
);
router.post('/login',
  authLimiter,
  body('email').trim().isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
  loginUser
);
router.post('/password/forgot',
  authLimiter,
  body('email').trim().isEmail().normalizeEmail().withMessage('A valid email is required'),
  validate,
  requestPasswordReset
);
router.post('/password/reset',
  authLimiter,
  body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters'),
  validate,
  resetPassword
);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/password', protect, changePassword);
router.get('/notifications', protect, getNotifications);
router.put('/notifications/:id/read', protect, readNotification);

module.exports = router;
