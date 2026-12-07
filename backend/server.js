require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const startReminderJob = require('./src/jobs/reminderCron');
const syncPublicClinicContact = require('./src/utils/syncPublicClinicContact');
const { syncMedicineCatalog } = require('./src/utils/syncMedicineCatalog');
const { emailConfigured } = require('./src/utils/sendEmail');

const PORT = process.env.PORT || 5000;

if (!emailConfigured()) {
  console.warn('Email notifications are disabled: configure EMAIL_USER and EMAIL_PASS in backend/.env.');
}

connectDB().then(async () => {
  try {
    const sync = await syncMedicineCatalog();
    console.log(`Medicine catalogue synced to MongoDB: ${sync.count} entries (${sync.inserted} new).`);
  } catch (error) {
    console.warn(`Medicine catalogue sync skipped: ${error.message}`);
  }
  try {
    await syncPublicClinicContact();
  } catch (error) {
    console.error(`Clinic contact sync failed: ${error.message}`);
  }
  startReminderJob();

  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
});
