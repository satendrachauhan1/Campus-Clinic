const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { syncMedicineCatalog } = require('../src/utils/syncMedicineCatalog');

async function run() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured in backend/.env.');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  const result = await syncMedicineCatalog();
  console.log(`Imported ${result.count} WHO essential-medicine entries into MongoDB (${result.inserted} inserted, ${result.updated} updated).`);
}

run()
  .catch((error) => {
    console.error(`Medicine catalogue import failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => { await mongoose.disconnect().catch(() => {}); });
