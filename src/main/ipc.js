import { ipcMain } from 'electron';
import { openDialog } from './fileManager.js';
import { write } from './clipboardManager.js';

// Design Ref: §3.2 — all IPC channels registered in one place for security auditing
export function registerIpcHandlers() {
  ipcMain.handle('file:open-dialog', async () => {
    return openDialog();
  });

  ipcMain.handle('clipboard:write', async (_event, { html, text }) => {
    return write(html, text);
  });
}
