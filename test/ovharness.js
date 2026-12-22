// Electron main for test/overlay.test.js: opens overlay.html with a fake api, so the overlays can be drawn and clicked without Windows.
const { app, BrowserWindow, ipcMain } = require('electron'), path = require('path');
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1440, height: 900, show: true, useContentSize: true, webPreferences: { preload: path.join(__dirname, 'ovpreload.js') } });
  w.loadFile(path.join(__dirname, '..', 'overlay.html'));
  global.acts = []; ipcMain.on('ov-act', (_, a) => global.acts.push(a));
  ipcMain.handle('glass', () => 'data:image/jpeg;base64,' + require('fs').readFileSync(path.join(__dirname, '..', 'assets', 'samples', 'landscape.jpg')).toString('base64')); ipcMain.handle('behind', () => null);
  ipcMain.handle('locales', () => ({ en: require('../locales/en.json'), da: require('../locales/da.json') }));
  ipcMain.handle('icon', (_, p) => p.includes('none') ? '' : 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" rx="2.2" fill="hsl(${p.length * 37 % 360} 70% 55%)"/></svg>`));
  ipcMain.handle('ov-files', (_, q) => [{ n: q + ' notes.txt', p: 'C:\\Users\\me\\Documents\\' + q + ' notes.txt', d: false }, { n: q + ' folder', p: 'C:\\Users\\me\\' + q + ' folder', d: true }]);
  global.win = w;
});
