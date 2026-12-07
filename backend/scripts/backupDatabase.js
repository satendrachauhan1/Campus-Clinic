require('dotenv').config();
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

if (!process.env.MONGO_URI) { console.error('Set MONGO_URI in backend/.env first.'); process.exit(1); }
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = path.resolve(__dirname, '..', 'backups', `campus-clinic-${stamp}`);
fs.mkdirSync(outDir, { recursive: true });
const child = spawn('mongodump', ['--uri', process.env.MONGO_URI, '--out', outDir], { stdio: 'inherit' });
child.on('error', (error) => { console.error(`Could not run mongodump: ${error.message}. Install MongoDB Database Tools and ensure mongodump is on PATH.`); process.exitCode = 1; });
child.on('exit', (code) => { if (code === 0) console.log(`Database backup saved to ${outDir}`); else process.exitCode = code || 1; });
