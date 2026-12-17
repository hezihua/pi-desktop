import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { isNode24OrNewer } from '../dist/node-version.js';

if (!isNode24OrNewer(process.version)) {
  console.error(`需要 Node.js 24 或更高版本，当前是 ${process.version}`);
  process.exit(1);
}

const require = createRequire(import.meta.url);
const electron = require('electron');
const child = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PI_DESKTOP_NODE: process.execPath,
  },
  windowsHide: false,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
