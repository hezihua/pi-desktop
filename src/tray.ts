import { Menu, Tray, app, nativeImage } from 'electron';
import { shellCopy } from './shell-copy.js';

export type TrayCallbacks = {
  show: () => void;
  restart: () => void;
  quit: () => void;
};

function trayIcon(): Electron.NativeImage {
  const size = 16;
  const buffer = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    const x = i % size;
    const y = Math.floor(i / size);
    const on = x > 3 && x < 12 && y > 3 && y < 12;
    buffer[i * 4] = on ? 90 : 0;
    buffer[i * 4 + 1] = on ? 160 : 0;
    buffer[i * 4 + 2] = on ? 120 : 0;
    buffer[i * 4 + 3] = on ? 255 : 0;
  }
  return nativeImage.createFromBitmap(buffer, { width: size, height: size });
}

export function createAppTray(callbacks: TrayCallbacks): Tray | null {
  try {
    const tray = new Tray(trayIcon());
    tray.setToolTip(shellCopy.title);
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: shellCopy.show, click: () => callbacks.show() },
        { label: shellCopy.restart, click: () => callbacks.restart() },
        { type: 'separator' },
        { label: shellCopy.quit, click: () => callbacks.quit() },
      ]),
    );
    tray.on('click', () => callbacks.show());
    app.on('before-quit', () => {
      tray.destroy();
    });
    return tray;
  } catch {
    return null;
  }
}
