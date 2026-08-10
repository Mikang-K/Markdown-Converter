import { dialog, ipcMain } from 'electron';
import { openDialog } from './fileManager.js';
import { writePayload } from './clipboardManager.js';
import { exportPdf } from './pdfExporter.js';

const MAX_SUGGESTED_NAME_LENGTH = 256;
const activePdfExports = new WeakSet();

function getSuggestedName(payload) {
  if (!payload || typeof payload.suggestedName !== 'string') return '';
  return payload.suggestedName.slice(0, MAX_SUGGESTED_NAME_LENGTH);
}

// Design Ref: §3.2 — all IPC channels registered in one place for security auditing
export function registerIpcHandlers() {
  ipcMain.handle('file:open-dialog', async () => {
    return openDialog();
  });

  ipcMain.handle('clipboard:write', async (_event, payload) => {
    return writePayload(payload);
  });

  ipcMain.handle('pdf:export', async (event, payload) => {
    const webContents = event.sender;
    if (activePdfExports.has(webContents)) return { status: 'failed' };

    activePdfExports.add(webContents);
    try {
      return await exportPdf({
        webContents,
        suggestedName: getSuggestedName(payload),
        showSaveDialog: (options) => dialog.showSaveDialog(options),
      });
    } finally {
      activePdfExports.delete(webContents);
    }
  });
}
