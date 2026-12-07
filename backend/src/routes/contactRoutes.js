const express = require('express');
const { body } = require('express-validator');
const { createContactInquiry } = require('../controllers/contactController');
const { contactLimiter } = require('../middleware/securityMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();
router.post('/inquiries',
  contactLimiter,
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('email').trim().isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('subject').trim().isLength({ min: 2, max: 150 }).withMessage('Subject must be between 2 and 150 characters'),
  body('message').trim().isLength({ min: 10, max: 3000 }).withMessage('Message must be between 10 and 3000 characters'),
  validate,
  createContactInquiry
);

module.exports = router;
