require('dotenv').config();
const { spawn } = require('child_process');
const readline = require('readline');
const fs = require('fs');
const path = require('path');

const source = process.argv[2] && path.resolve(process.argv[2]);
if (!process.env.MONGO_URI) { console.error('Set MONGO_URI in backend/.env first.'); process.exit(1); }
if (!source || !fs.existsSync(source) || !fs.statSync(source).isDirectory()) { console.error('Usage: npm run db:restore -- <backup-folder>'); process.exit(1); }
console.warn(`This replaces collections in the database configured by MONGO_URI using: ${source}`);
const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
prompt.question('Type RESTORE to continue: ', (answer) => {
  prompt.close();
  if (answer !== 'RESTORE') { console.log('Restore cancelled.'); return; }
  const child = spawn('mongorestore', ['--uri', process.env.MONGO_URI, '--drop', source], { stdio: 'inherit' });
  child.on('error', (error) => { console.error(`Could not run mongorestore: ${error.message}. Install MongoDB Database Tools and ensure mongorestore is on PATH.`); process.exitCode = 1; });
  child.on('exit', (code) => { if (code === 0) console.log('Database restore completed.'); else process.exitCode = code || 1; });
});
