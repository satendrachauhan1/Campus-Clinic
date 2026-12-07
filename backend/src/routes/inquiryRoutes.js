const express = require('express');
const { body } = require('express-validator');
const { createContactInquiry } = require('../controllers/contactController');
const { getInquiries, resolveInquiry } = require('../controllers/inquiryController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.post('/', createContactInquiry);
router.get('/', protect, authorize('admin'), getInquiries);
router.patch('/:id/resolve',
  protect,
  authorize('admin'),
  body('reply').trim().isLength({ min: 1, max: 2000 }).withMessage('Enter a reply of no more than 2000 characters'),
  validate,
  resolveInquiry
);

module.exports = router;
