const express = require('express');
const router = express.Router();
const {
  getAdminStats,
  getAdminDashboardActivity,
  getClinics,
  updateClinic,
  createDoctor,
  getAllDoctorsAdmin,
  toggleDoctorStatus,
  updateDoctor,
  deleteDoctor,
  getAllAppointmentsAdmin,
  exportAppointmentsAdmin,
  getAuditLogs,
  getManagedAccounts,
  setManagedAccountStatus,
  deleteManagedAccount,
  createManagedAdmin,
} = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { getAdminAnnouncements, saveAnnouncement, updateAnnouncement, deleteAnnouncement } = require('../controllers/announcementController');
const { getContactInquiries, updateContactInquiry } = require('../controllers/contactController');
const clinicOperations = require('../controllers/clinicOperationsController');

router.use(protect, authorize('admin'));

router.get('/stats', getAdminStats);
router.get('/dashboard-activity', getAdminDashboardActivity);
router.get('/clinics', getClinics);
router.put('/clinics/:id', updateClinic);
router.get('/announcements', getAdminAnnouncements);
router.post('/announcements', saveAnnouncement);
router.put('/announcements/:id', updateAnnouncement);
router.delete('/announcements/:id', deleteAnnouncement);
router.post('/doctors', createDoctor);
router.get('/doctors', getAllDoctorsAdmin);
router.patch('/doctors/:id/toggle', toggleDoctorStatus);
router.put('/doctors/:id', updateDoctor);
router.delete('/doctors/:id', deleteDoctor);
router.get('/appointments', getAllAppointmentsAdmin);
router.get('/appointments/export', exportAppointmentsAdmin);
router.get('/audit-logs', getAuditLogs);
router.get('/contact-inquiries', getContactInquiries);
router.patch('/contact-inquiries/:id', updateContactInquiry);
router.get('/accounts', getManagedAccounts);
router.post('/accounts/admin', createManagedAdmin);
router.patch('/accounts/:id/status', setManagedAccountStatus);
router.delete('/accounts/:id', deleteManagedAccount);
router.get('/resources', clinicOperations.getResources);
router.post('/resources', clinicOperations.createResource);
router.patch('/resources/:id', clinicOperations.adjustResource);
router.delete('/resources/:id', clinicOperations.deleteResource);
router.get('/closures', clinicOperations.getClosures);
router.post('/closures', clinicOperations.createClosure);
router.delete('/closures/:id', clinicOperations.deleteClosure);
router.get('/retention', clinicOperations.getRetentionSettings);
router.put('/retention', clinicOperations.setRetentionSettings);

module.exports = router;
