const express = require('express');
const router = express.Router();
const {
  getAllDoctors,
  getPublicClinics,
  getPublicClosures,
  getPublicAvailability,
  getMyDoctorProfile,
  updateDoctorAvailability,
  updateDoctorProfile,
  toggleDoctorPause,
} = require('../controllers/doctorController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { getPublicAnnouncements } = require('../controllers/announcementController');

router.get('/', getAllDoctors);
router.get('/clinics', getPublicClinics);
router.get('/closures', getPublicClosures);
router.get('/announcements', getPublicAnnouncements);
router.get('/availability', getPublicAvailability);
router.get('/me', protect, authorize('doctor'), getMyDoctorProfile);
router.put('/availability', protect, authorize('doctor'), updateDoctorAvailability);
router.put('/profile', protect, authorize('doctor'), updateDoctorProfile);
router.patch('/toggle-pause', protect, authorize('doctor'), toggleDoctorPause);

module.exports = router;
