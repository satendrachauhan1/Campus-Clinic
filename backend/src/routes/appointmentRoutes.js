const express = require('express');
const router = express.Router();
const {
  getBookedSlots,
  getBookableResources,
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  rescheduleAppointment,
  getDoctorAppointments,
  bookWalkIn,
  updateAppointmentStatusByDoctor,
  joinWaitlist,
  getMyWaitlist,
  leaveWaitlist,
  checkInAppointment,
  getAppointmentQueue,
  submitFeedback,
} = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.get('/booked-slots', protect, getBookedSlots);
router.get('/resources', protect, authorize('student'), getBookableResources);
router.post('/', protect, authorize('student'), bookAppointment);
router.get('/my', protect, authorize('student'), getMyAppointments);
router.get('/waitlist/my', protect, authorize('student'), getMyWaitlist);
router.post('/waitlist', protect, authorize('student'), joinWaitlist);
router.delete('/waitlist/:id', protect, authorize('student'), leaveWaitlist);
router.put('/:id/check-in', protect, authorize('student'), checkInAppointment);
router.get('/:id/queue', protect, authorize('student'), getAppointmentQueue);
router.put('/:id/feedback', protect, authorize('student'), submitFeedback);
router.put('/:id/cancel', protect, authorize('student'), cancelAppointment);
router.put('/:id/reschedule', protect, authorize('student'), rescheduleAppointment);

router.get('/doctor', protect, authorize('doctor'), getDoctorAppointments);
router.post('/walk-in', protect, authorize('doctor'), bookWalkIn);
router.put('/:id/status', protect, authorize('doctor'), updateAppointmentStatusByDoctor);

module.exports = router;
