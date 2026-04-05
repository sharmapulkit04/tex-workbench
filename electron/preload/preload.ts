import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  getApiPort: () => ipcRenderer.invoke('get-api-port'),
  getStartupError: () => ipcRenderer.invoke('get-startup-error'),
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
});
