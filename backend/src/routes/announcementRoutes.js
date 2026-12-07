const express = require('express');
const { getActiveAnnouncements, createDashboardAnnouncement } = require('../controllers/announcementController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.get('/active', getActiveAnnouncements);
router.post('/', protect, authorize('admin'), createDashboardAnnouncement);

module.exports = router;
