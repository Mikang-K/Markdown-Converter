import { contextBridge, ipcRenderer } from 'electron';

// Design Ref: §3.5 — expose only named, typed APIs; never expose ipcRenderer directly
contextBridge.exposeInMainWorld('api', {
  openFile: () => ipcRenderer.invoke('file:open-dialog'),
  copyHtml: (html, text) => ipcRenderer.invoke('clipboard:write', { html, text }),
  exportPdf: (suggestedName) => ipcRenderer.invoke('pdf:export', { suggestedName }),
});
