require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const startReminderJob = require('./src/jobs/reminderCron');
const migrateLegacyClinic = require('./src/utils/migrateLegacyClinic');
const syncPublicClinicContact = require('./src/utils/syncPublicClinicContact');
const { syncMedicineCatalog } = require('./src/utils/syncMedicineCatalog');
const { emailConfigured } = require('./src/utils/sendEmail');

const PORT = process.env.PORT || 5000;

if (!emailConfigured()) {
  console.warn('Email notifications are disabled: set EMAIL_ENABLED=true and configure SMTP_USER and SMTP_PASS in backend/.env.');
}

connectDB().then(async () => {
  try {
    const migratedClinics = await migrateLegacyClinic();
    if (migratedClinics) console.log(`Legacy clinic records updated to Atria Institute of Technology: ${migratedClinics}.`);
  } catch (error) {
    console.error(`Legacy clinic migration failed: ${error.message}`);
  }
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
