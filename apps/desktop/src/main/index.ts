import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { StreamServer } from './streamServer';

let win: BrowserWindow | null = null;
const server = new StreamServer();

function send(channel: string, payload: unknown): void {
  win?.webContents.send(channel, payload);
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1100,
    height: 760,
    title: 'PhoneBridge',
    webPreferences: {
      // Built by vite-plugin-electron to dist-electron/preload.js, next to main.js.
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.on('enter-full-screen', () => send('window:fullscreen', true));
  win.on('leave-full-screen', () => send('window:fullscreen', false));
  win.on('closed', () => {
    win = null;
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    // Renderer build output is apps/desktop/dist/index.html. __dirname is apps/desktop/dist-electron.
    void win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  server.on('state', (state) => send('session:state', state));
  server.on('frame', (frame) => send('session:frame', frame));

  ipcMain.handle('session:start', () => server.start());
  ipcMain.handle('session:stop', async () => {
    await server.stop();
    return server.getState();
  });
  ipcMain.handle('session:getState', () => server.getState());

  // Native window fullscreen (borderless, covers the whole screen).
  ipcMain.handle('window:set-fullscreen', (_event, on: unknown) => {
    win?.setFullScreen(Boolean(on));
    return win?.isFullScreen() ?? false;
  });
  ipcMain.handle('window:is-fullscreen', () => win?.isFullScreen() ?? false);

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((err: unknown) => {
  console.error('PhoneBridge failed to start:', err);
  app.exit(1);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  void server.stop();
});
