const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desk', {
  action: (name, arg) => ipcRenderer.invoke('desk:action', name, arg),
  onState: fn => ipcRenderer.on('desk:state', (_e, state) => fn(state)),
  onFocusSearch: fn => ipcRenderer.on('desk:focus-search', () => fn()),
  onPipError: fn => ipcRenderer.on('desk:pip-error', (_e, message) => fn(message)),
});
