import { app, Menu, shell } from 'electron';
import { dirname, join } from 'node:path';
import { PiHarness } from './harness.js';
import { shellCopy } from './shell-copy.js';
import { createAppTray } from './tray.js';
import { DesktopWindow } from './window.js';

const CRASH_RESTARTS = 3;

let quitting = false;
let crashRestarts = 0;
let booting = false;
let harness: PiHarness | null = null;
const desktop = new DesktopWindow();

function logPath(): string {
  return join(app.getPath('userData'), 'logs', 'pi-web.log');
}

function installMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: shellCopy.title,
        submenu: [
          { label: shellCopy.restart, click: () => void restart() },
          {
            label: shellCopy.openLog,
            click: () => void shell.openPath(dirname(logPath())),
          },
          { type: 'separator' },
          { label: shellCopy.quit, click: () => requestQuit() },
        ],
      },
    ]),
  );
}

async function boot(): Promise<void> {
  if (booting) return;
  booting = true;
  try {
    harness ??= new PiHarness(app.getAppPath(), logPath());
    desktop.showSplash(shellCopy.starting);
    const url = await harness.start({
      onUnexpectedExit: () => {
        if (quitting) return;
        void recover();
      },
    });
    crashRestarts = 0;
    desktop.showHarness(url);
  } catch {
    await harness?.stop();
    desktop.showSplash(shellCopy.failed);
  } finally {
    booting = false;
  }
}

async function recover(): Promise<void> {
  if (quitting || booting) return;
  crashRestarts += 1;
  if (crashRestarts > CRASH_RESTARTS) {
    desktop.showSplash(shellCopy.failed);
    return;
  }
  desktop.showSplash(shellCopy.crashed);
  try {
    await boot();
  } catch {
    desktop.showSplash(shellCopy.failed);
  }
}

async function restart(): Promise<void> {
  crashRestarts = 0;
  if (harness) await harness.stop();
  await boot();
}

function requestQuit(): void {
  quitting = true;
  desktop.hideOnClose = false;
  app.quit();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => desktop.show());
  app.on('before-quit', () => {
    quitting = true;
    desktop.hideOnClose = false;
  });
  app.on('window-all-closed', () => {
    if (!desktop.hideOnClose) app.quit();
  });
  app.on('will-quit', (event) => {
    const current = harness;
    if (!current) return;
    event.preventDefault();
    harness = null;
    void current.stop().finally(() => app.exit(0));
  });

  app.whenReady().then(() => {
    installMenu();
    const tray = createAppTray({
      show: () => desktop.show(),
      restart: () => void restart(),
      quit: () => requestQuit(),
    });
    desktop.hideOnClose = tray !== null;
    desktop.create(app.getAppPath());
    void boot().catch(() => desktop.showSplash(shellCopy.failed));
  });
}
