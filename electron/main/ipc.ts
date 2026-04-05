import { ipcMain, dialog, BrowserWindow } from 'electron';
import { getPort, getStartupError } from './pythonServer';

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
  ipcMain.handle('get-api-port', () => getPort());

  ipcMain.handle('get-startup-error', () => getStartupError());

  ipcMain.handle('open-file-dialog', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [
        { name: 'Log Files', extensions: ['log', 'txt', 'gz'] },
        { name: 'All', extensions: ['*'] },
      ],
    });
    return result.canceled ? null : result.filePaths[0];
  });
}
