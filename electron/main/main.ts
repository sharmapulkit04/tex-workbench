import { app, BrowserWindow } from 'electron';
import { startPythonServer, stopPythonServer } from './pythonServer';
import { registerIpcHandlers } from './ipc';
import * as path from 'path';
import * as fs from 'fs';
import { is } from '@electron-toolkit/utils';

let mainWindow: BrowserWindow | null = null;

app.whenReady().then(async () => {
  const dbDir = path.join(app.getPath('home'), '.tex-workbench');
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  const dbPath = path.join(dbDir, 'traces.db');

  try {
    await startPythonServer(dbPath);
  } catch (err) {
    console.error('Failed to start Python server:', err);
  }

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
    },
  });

  registerIpcHandlers(mainWindow);

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
});

app.on('window-all-closed', () => {
  stopPythonServer();
  app.quit();
});
