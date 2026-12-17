import { BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import { shellCopy } from './shell-copy.js';

export class DesktopWindow {
  window: BrowserWindow | null = null;
  hideOnClose = false;
  private appPath = '';

  create(appPath: string): BrowserWindow {
    this.appPath = appPath;
    const win = new BrowserWindow({
      width: 1280,
      height: 840,
      minWidth: 960,
      minHeight: 640,
      show: false,
      autoHideMenuBar: true,
      backgroundColor: '#101114',
      title: shellCopy.title,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });
    this.window = win;
    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) win.show();
    });
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:/i.test(url)) void shell.openExternal(url);
      return { action: 'deny' };
    });
    win.on('close', (event) => {
      if (!this.hideOnClose) return;
      event.preventDefault();
      win.hide();
    });
    void win.loadFile(join(appPath, 'static', 'splash.html'));
    return win;
  }

  showHarness(url: string): void {
    const win = this.window;
    if (!win || win.isDestroyed()) return;
    void win.loadURL(url);
    win.show();
  }

  showSplash(message: string): void {
    const win = this.window;
    if (!win || win.isDestroyed()) return;
    void win.loadFile(join(this.appPath, 'static', 'splash.html')).then(() => {
      if (win.isDestroyed()) return;
      return win.webContents.executeJavaScript(
        `document.getElementById('status').textContent = ${JSON.stringify(message)}`,
      );
    }).catch(() => undefined);
  }

  show(): void {
    const win = this.window;
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
}
