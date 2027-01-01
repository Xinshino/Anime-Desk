// Prepare the user-supplied extension for Electron without changing its JS.
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '..', 'assets', 'plus-chrome');
const manifestPath = path.join(dir, 'manifest.json');
const originalPath = path.join(dir, 'manifest.chrome.json');
if (!fs.existsSync(originalPath)) fs.copyFileSync(manifestPath, originalPath);
const manifest = JSON.parse(fs.readFileSync(originalPath, 'utf8'));
manifest.background = { service_worker: 'js/desk-worker.js' };
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
