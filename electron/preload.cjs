const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('liplayDesktop', Object.freeze({
  readStatus: (address, channel) => ipcRenderer.invoke('liplay:read-status', address, channel)
}));
