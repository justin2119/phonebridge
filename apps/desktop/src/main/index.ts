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
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.on('closed', () => {
    win = null;
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void win.loadFile(path.join(__dirname, '../../dist/index.html'));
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

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  void server.stop();
});
