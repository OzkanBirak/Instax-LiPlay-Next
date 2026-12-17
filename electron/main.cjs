const { app, BrowserWindow, shell, ipcMain } = require('electron');
const { execFile } = require('node:child_process');
const path = require('node:path');
const ORIGIN = 'http://localhost:19006';
let mainWindow, statusBusy = false;
// Narrow, nonpersistent IPC: only paired-camera status, never a generic command or shell.
ipcMain.handle('liplay:read-status', async (event, address, channel) => {
  if (process.platform !== 'linux' || event.sender !== mainWindow?.webContents
      || event.senderFrame !== mainWindow.webContents.mainFrame
      || new URL(event.senderFrame.url).origin !== ORIGIN) throw Error('Desktop status is only available in the local Linux app.');
  if (typeof address !== 'string' || !/^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(address) ||
      !Number.isInteger(channel) || channel < 1 || channel > 30) throw Error('Enter the paired camera address and SDP-confirmed channel.');
  if (statusBusy) throw Error('A status read is already running.');
  statusBusy = true;
  try {
    return await new Promise((resolve, reject) => {
      execFile('python3', [path.join(__dirname,'../tools/liplay_status.py'),'--address',address,'--channel',String(channel)],
        {timeout:65000,maxBuffer:64*1024}, (error, stdout) => {
          if (error) { reject(Error('Status read failed. Check the bond, SPP service/channel, camera power and competing phone connection. Use the CLI for a local diagnostic.')); return; }
          try { resolve(JSON.parse(stdout)); } catch { reject(Error('Invalid desktop status response.')); }
        });
    });
  } finally { statusBusy = false; }
});
const createWindow = () => {
  const win = new BrowserWindow({ width: 1280, height: 850, minWidth: 320, minHeight: 360, backgroundColor: '#eeeeee', webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, ...(process.platform==='linux'?{preload:path.join(__dirname,'preload.cjs')}: {}) } });
  mainWindow=win;
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate',(event,url)=>{if(new URL(url).origin!==ORIGIN)event.preventDefault();});
  win.webContents.on('will-redirect',(event,url)=>{if(new URL(url).origin!==ORIGIN)event.preventDefault();});
  win.loadURL(ORIGIN);
};
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
