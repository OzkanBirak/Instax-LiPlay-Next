const { app, BrowserWindow, shell } = require('electron');
const createWindow = () => {
  const win = new BrowserWindow({ width: 1120, height: 870, minWidth: 420, minHeight: 700, backgroundColor: '#eeeeee', webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL('http://localhost:19006');
};
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
