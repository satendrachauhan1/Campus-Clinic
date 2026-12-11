require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const startReminderJob = require('./src/jobs/reminderCron');
const migrateLegacyClinic = require('./src/utils/migrateLegacyClinic');
const syncPublicClinicContact = require('./src/utils/syncPublicClinicContact');
const { syncMedicineCatalog } = require('./src/utils/syncMedicineCatalog');
const { emailConfigured, getEmailConfigurationStatus, verifyEmailTransport } = require('./src/utils/sendEmail');

const PORT = process.env.PORT || 5000;

if (!emailConfigured()) {
  const emailStatus = getEmailConfigurationStatus();
  console.warn(`Email notifications are disabled or misconfigured (enabled=${emailStatus.enabled}, provider=${emailStatus.provider}, configured=${emailStatus.configured}).`);
}

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });

  startReminderJob();
  if (emailConfigured()) void verifyEmailTransport();

  // Keep network-dependent maintenance work from delaying API availability on cold starts.
  void migrateLegacyClinic()
    .then((count) => {
      if (count) console.log(`Legacy clinic records updated to Atria Institute of Technology: ${count}.`);
    })
    .catch((error) => console.error(`Legacy clinic migration failed: ${error.message}`));

  void syncMedicineCatalog()
    .then((sync) => console.log(`Medicine catalogue synced to MongoDB: ${sync.count} entries (${sync.inserted} new).`))
    .catch((error) => console.warn(`Medicine catalogue sync skipped: ${error.message}`));

  void syncPublicClinicContact()
    .catch((error) => console.error(`Clinic contact sync failed: ${error.message}`));
});
