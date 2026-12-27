const { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, dialog, screen, nativeImage, shell, net, desktopCapturer, safeStorage, nativeTheme, systemPreferences, session } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os');
const { spawn, execFile } = require('child_process');

let mediaAt = 0, winsAt = 0, tbReady = false, ghToken = null, lastWp = 0;
const wins = new Map(); // display-id -> BrowserWindow (one overlay per screen)
let glassProc = null, deskProc = null, tray, binProc = null, volProc = null, mediaProc, winProc, tbProc, tbCfg = null;
let appWin = null, setWin = null, ovWin = null, quitting = false;
let notchWin = null, winkeyProc = null, winkeyOn = false, lastTitle = '', artBusy = false, appCache = null, appCacheAt = 0;
process.on('uncaughtException', e => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'debug.log'), new Date().toTimeString().slice(0, 8) + ' UNCAUGHT ' + (e && e.stack || e) + '\n'); } catch {} });
process.on('unhandledRejection', e => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'debug.log'), new Date().toTimeString().slice(0, 8) + ' REJECTED ' + (e && e.stack || e) + '\n'); } catch {} });
let dockShown = true;
app.on('render-process-gone', (_, wc, d) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'debug.log'), new Date().toTimeString().slice(0, 8) + ' RENDER-GONE ' + JSON.stringify(d) + ' ' + (wc && wc.getURL ? wc.getURL().slice(-80) : '') + '\n'); } catch {} });
app.on('child-process-gone', (_, d) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'debug.log'), new Date().toTimeString().slice(0, 8) + ' CHILD-GONE ' + JSON.stringify(d) + '\n'); } catch {} });
process.on('exit', c => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'debug.log'), new Date().toTimeString().slice(0, 8) + ' EXIT code=' + c + '\n'); } catch {} });
for (const sg of ['SIGTERM', 'SIGINT', 'SIGHUP']) try { process.on(sg, () => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'debug.log'), new Date().toTimeString().slice(0, 8) + ' SIGNAL ' + sg + '\n'); } catch {} app.quit(); }); } catch {}
const logLine = m => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'debug.log'), new Date().toTimeString().slice(0, 8) + ' ' + m + '\n'); } catch {} };
const topWins = new Map(); // overlay layer that sits on top of apps (e.g. the dock)
const gotLock = app.requestSingleInstanceLock();
const startHidden = process.argv.includes('--hidden'); // e.g. when started with Windows
const ICON = path.join(__dirname, 'assets', 'icon.png');
const cfgFile = () => path.join(app.getPath('userData'), 'layout.json');
const unpacked = f => path.join(__dirname, f).replace('app.asar', 'app.asar.unpacked');
const psArgs = (f, ...extra) => ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', unpacked(f), ...extra];
const iconCache = new Map();
const all = (ch, d) => [...wins.values(), ...topWins.values(), appWin, setWin, notchWin, ovWin].forEach(w => { if (w && !w.isDestroyed()) w.webContents.send(ch, d); });
const own = () => [appWin, setWin].filter(w => w && !w.isDestroyed()); // the app and its settings: ordinary windows

/* ===== Saved settings: { taskbar, screens: { <display-id>: { widgets } } } ===== */
function readCfg() {
  let c; try { c = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); }
  catch { try { c = JSON.parse(fs.readFileSync(cfgFile().replace(/layout\.json$/, 'layout.bak.json'), 'utf8')); } catch { return { screens: {} }; } } // restore from backup if the main file is missing or broken
  const pid = screen.getPrimaryDisplay().id;
  if (Array.isArray(c)) return { screens: { [pid]: { widgets: c } } };                       // old format
  if (c.widgets) return { taskbar: c.taskbar, screens: { [pid]: { widgets: c.widgets } } };   // old format
  return { taskbar: c.taskbar, settings: c.settings, screens: c.screens || {} };
}
const writeCfg = c => {
  const txt = JSON.stringify(c, null, 2);
  fs.writeFileSync(cfgFile(), txt);
  try { fs.writeFileSync(cfgFile().replace(/layout\.json$/, 'layout.bak.json'), txt); } catch {}  // backup survives if the main file is lost in an update
};

/* ===== Windows ===== */
/* ===== Widgets under the apps: attach the bottom layer to the desktop window (like Wallpaper Engine) ===== */
const deskOn = () => process.platform === 'win32' && settingsOf().desk !== false;
function deskSend(w, d, attach) {
  if (!deskProc || w.isDestroyed()) return;
  try { const hw = w.getNativeWindowHandle().readBigUInt64LE(0), r = screen.dipToScreenRect(null, d.bounds); deskProc.stdin.write(`${attach ? 'attach' : 'detach'} ${hw} ${r.x} ${r.y} ${r.width} ${r.height}\n`); } catch {}
}
function glassSync() { // glass backdrop + rounded corners on other windows (Windows 11)
  if (process.platform !== 'win32') return;
  const mf = path.join(app.getPath('userData'), 'glass.mode'), mode = ['off', 'mica', 'acrylic'].includes(settingsOf().glass) ? settingsOf().glass : 'acrylic';
  try { if (!fs.existsSync(mf) || fs.readFileSync(mf, 'utf8').trim() !== mode) fs.writeFileSync(mf, mode); } catch {}
  if (!glassProc) { glassProc = spawn('powershell', psArgs('glass.ps1', String(process.pid), mf), { stdio: 'ignore', windowsHide: true }); glassProc.on('exit', () => { glassProc = null; }); }
}
/* macOS "genie" minimize for every window (genie.ps1); closing its input makes it switch Windows' own animation back on */
let genieProc = null; const BOOT_T = Date.now();
function genieSync() {
  if (Date.now() - BOOT_T < 12000) return; // helpers that are not needed to show the widgets start a little later
  const on = process.platform === 'win32' && settingsOf().genie === true;
  if (on && !genieProc) { genieProc = spawn('powershell', psArgs('genie.ps1', String(process.pid)), { stdio: ['pipe', 'ignore', 'pipe'] }); let er = '';
    genieProc.stderr.on('data', d => { er += d; }); genieProc.on('exit', c => { if (c) logLine('genie exited ' + c + ' ' + er.slice(0, 300)); genieProc = null; }); genieProc.stdin.on('error', () => {}); }
  else if (!on && genieProc) { try { genieProc.stdin.end(); } catch {} genieProc = null; }
}
/* clicks on desktop-attached widgets: deskmouse.ps1 takes clicks on widget buttons and we pass them to the page */
let dmProc = null, dmLast = '';
const dmRects = new Map();
function dmSync() {
  if (Date.now() - BOOT_T < 9000) return;
  const want = deskOn();
  if (!want) { if (dmProc) { dmProc.kill(); dmProc = null; dmLast = ''; } return; }
  if (!dmProc) {
    dmProc = spawn('powershell', psArgs('deskmouse.ps1'), { stdio: ['pipe', 'pipe', 'ignore'] }); dmLast = ''; let buf = '';
    dmProc.stdin.on('error', () => {}); dmProc.on('exit', () => { dmProc = null; });
    dmProc.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); const m2 = /^click (-?\d+) (-?\d+)$/.exec(l); if (!m2) continue;
      const p = screen.screenToDipPoint({ x: +m2[1], y: +m2[2] });
      for (const w of wins.values()) { if (w.isDestroyed()) continue; const b = w.getBounds(); if (p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height) { w.webContents.send('desk-click', { x: p.x - b.x, y: p.y - b.y }); break; } } } });
  }
  const all2 = []; dmRects.forEach(v => all2.push(...v));
  const line = 'r ' + all2.map(r => r.join(',')).join(';');
  if (line !== dmLast) { dmLast = line; try { dmProc.stdin.write(line + '\n'); } catch {} }
}
ipcMain.on('desk-rects', (e, rs) => {
  if (process.platform !== 'win32') return;
  const w = BrowserWindow.fromWebContents(e.sender); if (!w || ![...wins.values()].includes(w) || !Array.isArray(rs)) return;
  const b = w.getBounds();
  dmRects.set(w.id, rs.slice(0, 400).filter(r => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite)).map(([x, y, ww, hh]) => { const s = screen.dipToScreenRect(null, { x: Math.round(b.x + x), y: Math.round(b.y + y), width: Math.max(1, Math.round(ww)), height: Math.max(1, Math.round(hh)) }); return [s.x, s.y, s.width, s.height]; }));
  dmSync(); genieSync();
});
function deskSync() { // called every few seconds: (re)attach everything, or release it while editing
  if (process.platform !== 'win32') return;
  if (!deskProc) { deskProc = spawn('powershell', psArgs('desk.ps1'), { stdio: ['pipe', 'ignore', 'ignore'] }); deskProc.on('exit', () => { deskProc = null; }); deskProc.stdin.on('error', () => {}); }
  glassSync();
  const on = deskOn();
  screen.getAllDisplays().forEach(d => { const w = wins.get(d.id); if (w) deskSend(w, d, on); });
  dmSync();
}
setInterval(deskSync, 4000);
function createWin(d, n) {
  const w = new BrowserWindow({
    x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
    transparent: true, frame: false, skipTaskbar: true, resizable: false, movable: false, hasShadow: false, icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  w.setMinimizable(false); // Win+D (show desktop) must not minimise the widgets
  w.loadFile('index.html', { query: { d: String(d.id), n: String(n), p: d.id === screen.getPrimaryDisplay().id ? '1' : '0' } });
  w.setIgnoreMouseEvents(true, { forward: true });
  wins.set(d.id, w);
  w.once('ready-to-show', () => setTimeout(deskSync, 300));
  const t = new BrowserWindow({ // layer 2: the dock, the menu bar and widgets that lie over the apps
    x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
    transparent: true, frame: false, skipTaskbar: true, resizable: false, movable: false, hasShadow: false, alwaysOnTop: true, focusable: false, icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  t.setMinimizable(false); t.setAlwaysOnTop(true, 'screen-saver'); // the dock layer stays in front of every app (re-asserted below)
  t.loadFile('index.html', { query: { d: String(d.id), n: String(n), p: d.id === screen.getPrimaryDisplay().id ? '1' : '0', layer: 'top' } });
  t.setIgnoreMouseEvents(true, { forward: true }); t.webContents.on('render-process-gone', () => watchOff());
  topWins.set(d.id, t);
}
setInterval(() => topWins.forEach(w => { if (!w.isDestroyed()) w.setAlwaysOnTop(true, 'screen-saver'); }), 3000); // Windows sometimes drops the top layer
setInterval(() => [...wins.values(), ...(dockShown ? topWins.values() : [])].forEach(w => { // Win+D (show desktop) minimises windows: bring the widgets back
  if (w.isDestroyed()) return; if (w.isMinimized()) w.restore(); if (!w.isVisible()) w.showInactive(); }), 1000);
function syncWindows() { // called at start and when screens are connected, removed or changed
  if (quitting) return; // the windows are already gone
  const ds = screen.getAllDisplays();
  for (const [id, w] of wins) if (!ds.find(d => d.id === id)) { w.destroy(); wins.delete(id); const t = topWins.get(id); if (t) t.destroy(); topWins.delete(id); }
  ds.forEach((d, i) => { const w = wins.get(d.id); if (w) { w.setBounds(d.bounds); const t = topWins.get(d.id); if (t) t.setBounds(d.bounds); } else createWin(d, i + 1); });
  syncNotch();
}

/* ===== Helper processes ===== */
const respawn = (p, start) => p.on('exit', c => { if (quitting) return; logLine(start.name + ' script exited ' + c + ', starting it again'); setTimeout(() => { if (!quitting) start(); }, 15000); }); // a helper that dies must not leave its part dead until the next restart
function startMedia() {
  if (process.platform !== 'win32') return;
  mediaProc = spawn('powershell', psArgs('media.ps1'));
  if (!binProc) { binProc = spawn('powershell', psArgs('bin.ps1'), { stdio: ['pipe', 'pipe', 'ignore'] }); let bb = '';
    binProc.stdout.on('data', d => { bb += d; let i; while ((i = bb.indexOf('\n')) >= 0) { const ln = bb.slice(0, i).trim(); bb = bb.slice(i + 1); try { all('bin', JSON.parse(ln)); } catch {} } });
    binProc.on('exit', () => { binProc = null; }); }
  audioStart();
  let buf = '';
  mediaProc.stdout.on('data', d => {
    buf += d.toString('utf8');
    const lines = buf.split(/\r?\n/); buf = lines.pop();
    for (const l of lines) { try { onMedia(JSON.parse(l)); mediaAt = Date.now(); } catch {} }
  });
  mediaProc.on('error', () => {}); respawn(mediaProc, startMedia);
}
function startWindows() { // open program windows for the dock's running apps
  if (process.platform !== 'win32') return;
  winProc = spawn('powershell', psArgs('windows.ps1', String(process.pid)), { stdio: ['pipe', 'pipe', 'ignore'] }); winProc.stdin.on('error', () => {}); // it ends when its input closes
  let buf = '';
  winProc.stdout.on('data', d => {
    buf += d.toString('utf8');
    const lines = buf.split(/\r?\n/); buf = lines.pop();
    for (const l of lines) { try { const a = JSON.parse(l); if (a.down) { const p = screen.screenToDipPoint({ x: a.down[0], y: a.down[1] }); topWins.forEach(w => { if (!w.isDestroyed()) w.webContents.send('pop-down', p); }); continue; } const z = a.find && a.find(x => x.name === '__z__'); if (z && z.z) z.z = [].concat(z.z).map(r => { const d = screen.screenToDipRect(null, { x: r.l, y: r.t, width: r.r - r.l, height: r.b - r.t }); return { h: r.h, l: d.x, t: d.y, r: d.x + d.width, b: d.y + d.height, m: r.m, o: r.o }; }); lastWins = Array.isArray(a) ? a : []; all('wins', a); winsAt = Date.now(); } catch {} }
  });
  winProc.on('error', () => {}); respawn(winProc, startWindows);
}
/* While a menu or popover is open: its keys (our dock layer never takes the keyboard from your app) and every mouse press, so a click elsewhere closes it and still lands */
let watchBy = null, watchKeys = [];
function watchOff() { watchKeys.forEach(k => globalShortcut.unregister(k)); watchKeys = []; watchBy = null; if (winProc) try { winProc.stdin.write('watch 0\n'); } catch {} }
ipcMain.on('watch', (e, m) => {
  if (!m && watchBy !== e.sender) return; watchOff(); if (!m) return; watchBy = e.sender;
  for (const k of m === 'menu' ? ['Escape', 'Return', 'Up', 'Down', 'Left', 'Right'] : ['Escape']) if (globalShortcut.register(k, () => { if (watchBy && !watchBy.isDestroyed()) watchBy.send('pop-key', k); })) watchKeys.push(k);
  if (winProc) try { winProc.stdin.write('watch 1\n'); } catch {}
});
function startTaskbar() { // lives as long as Widgdows runs and restores the taskbar when it closes
  if (process.platform !== 'win32') return;
  tbProc = spawn('powershell', psArgs('taskbar.ps1'), { stdio: ['pipe', 'pipe', 'ignore'] });
  tbProc.stdout.on('data', d => { if (String(d).includes('ready')) tbReady = true; });
  tbProc.on('error', () => {}); tbProc.stdin.on('error', () => {}); respawn(tbProc, startTaskbar);
}
setInterval(() => { if (tbCfg && !tbCfg.restore) tbSend(tbCfg); }, 1000); // Windows re-shows the taskbar now and then (fullscreen video, Explorer restarts)
function cmd(c) { try { tbProc.stdin.write(JSON.stringify(c) + '\n'); } catch {} }
function tbSend(c) { tbCfg = c; const sf = screen.getPrimaryDisplay().scaleFactor || 1; cmd(c && !c.restore ? { ...c, reserve: Math.round((c.reserve ?? 96) * sf), top: Math.round((c.top || 0) * sf) } : c); } // reserve: the dock keeps its own strip, so maximized windows stop above it
function startStats() {
  let prev = os.cpus();
  setInterval(() => {
    const c = os.cpus(); let idle = 0, tot = 0;
    c.forEach((x, i) => { for (const k in x.times) tot += x.times[k] - prev[i].times[k]; idle += x.times.idle - prev[i].times.idle; });
    prev = c;
    all('stats', { cpu: tot ? Math.round(100 * (1 - idle / tot)) : 0, ram: Math.round(100 * (1 - os.freemem() / os.totalmem())), up: Math.round(os.uptime()) });
  }, 2000);
}

/* ===== The app itself: one normal window, which is the editor. The overlay only shows widgets. ===== */
function createApp() {
  const p = screen.getPrimaryDisplay();
  appWin = new BrowserWindow({ width: 1180, height: 780, minWidth: 900, minHeight: 600, title: 'Widgdows Editor', icon: ICON, backgroundColor: winBg(), roundedCorners: true, frame: false, // own title bar with traffic-light buttons; Windows' own open, close and minimise animations
    autoHideMenuBar: true, show: false, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  appWin.setMenuBarVisibility(false);
  appWin.webContents.on('page-title-updated', e => e.preventDefault()); // keeps the window title fixed so the helper script can recognise the editor and let it cover other windows' buttons
  appWin.loadFile('index.html', { query: { mode: 'app', d: String(p.id), n: '1', p: '1' } });
  appWin.once('ready-to-show', () => { if (!startHidden) appWin.show(); });
  appWin.on('close', e => { if (!quitting) { e.preventDefault(); appWin.hide(); } }); // closing the window keeps the widgets running
}
const winBg = () => nativeTheme.shouldUseDarkColors ? '#1e1e20' : '#ffffff';
function themeSync() { const m = settingsOf().mode; nativeTheme.themeSource = ['light', 'dark'].includes(m) ? m : 'system'; own().forEach(w => w.setBackgroundColor(winBg())); }
nativeTheme.on('updated', () => own().forEach(w => w.setBackgroundColor(winBg())));
ipcMain.on('win-ctl', (e, a) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w || w.isDestroyed()) return;
  if (a === 'close') w.close(); else if (a === 'min') w.minimize();
  else if (a === 'max') (w.isMaximized() ? w.unmaximize() : w.maximize());
});
function openApp() {
  if (!appWin || appWin.isDestroyed()) createApp();
  if (appWin.isMinimized()) appWin.restore(); appWin.show(); appWin.focus();
}
if (!gotLock) app.quit(); else app.on('second-instance', () => openApp()); // starting the app again opens the window
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {});
/* ===== Notch (its own window on top of everything, hides itself) ===== */
const NOTCH_DEF = { on: false, mode: 'autohide', w: 200, h: 34, ew: 400, eh: 112, x: 0, flush: false, player: true,
  compact: [{ k: 'media' }, { k: 'clock' }], nook: [{ k: 'media' }, { k: 'week' }, { k: 'status', list: ['battery', 'network', 'cpu'] }], tray: [] };
const DEF_SET = { lang: 'en', fmt: 'language' }; // English by default (change it in the Language tab)
const settingsOf = () => ({ ...DEF_SET, ...(readCfg().settings || {}) });
const notchCfg = () => ({ ...NOTCH_DEF, ...(settingsOf().notch || {}) });
function notchBounds() {
  const d = screen.getPrimaryDisplay(), n = notchCfg(), w = n.ew + 80, h = n.eh + 70;
  return { x: Math.round(d.bounds.x + (d.bounds.width - w) / 2 + (+n.x || 0)), y: d.bounds.y, width: w, height: h };
}
function syncNotch() {
  const n = notchCfg();
  if (!n.on) { if (notchWin && !notchWin.isDestroyed()) notchWin.destroy(); notchWin = null; return; }
  if (!notchWin || notchWin.isDestroyed()) {
    notchWin = new BrowserWindow({ ...notchBounds(), transparent: true, frame: false, alwaysOnTop: true, skipTaskbar: true, focusable: false, resizable: false, movable: false, hasShadow: false, show: false, icon: ICON,
      webPreferences: { preload: path.join(__dirname, 'preload.js') } });
    notchWin.setMinimizable(false); notchWin.setAlwaysOnTop(true, 'screen-saver');
    notchWin.setIgnoreMouseEvents(true, { forward: true });
    notchWin.loadFile('notch.html');
    notchWin.once('ready-to-show', () => notchWin.showInactive());
  } else notchWin.setBounds(notchBounds());
}

/* ===== Apps panel (Windows key) ===== */
const startCfg = () => ({ winKey: true, groups: [], ...(settingsOf().start || {}) });
const toggleStart = () => ovOpen('apps');
function syncWinKey() { // helper script that listens for the Windows key on its own
  const st = startCfg().winKey !== false, wi = !!settingsOf().macset, mk = ['space', 'tab', 'up'].filter(macOn), on = process.platform === 'win32' && (st || wi || mk.length > 0);
  const kf = path.join(app.getPath('userData'), 'winkey.cfg'), want = [st ? 'start' : '', wi ? 'wini' : '', ...mk].join(',');
  try { if (!fs.existsSync(kf) || fs.readFileSync(kf, 'utf8') !== want) fs.writeFileSync(kf, want); } catch {}
  if (on && !winkeyProc) {
    winkeyProc = spawn('powershell', psArgs('winkey.ps1', kf), { stdio: ['pipe', 'pipe', 'ignore'] });
    let buf = '';
    winkeyProc.stdout.on('data', d => { buf += d.toString(); const ls = buf.split(/\r?\n/); buf = ls.pop(); ls.forEach(l => { if (l.trim() === 'ready') winkeyOn = true; else if (l.trim() === 'win') { logLine('windows key'); toggleStart(); } else if (l.trim() === 'wini') { logLine('win+i'); openSettings('looks'); }
      else if (l.trim() === 'search') ovOpen('search'); else if (l.trim() === 'overview') ovOpen('overview');
      else if (l.trim() === 'tab') swStep(1); else if (l.trim() === 'stab') swStep(-1); else if (l.trim() === 'tabup') swCommit(); }); });
    winkeyProc.on('error', e => logLine('winkey error ' + e)); winkeyProc.on('exit', c => { logLine('winkey exited ' + c); winkeyProc = null; winkeyOn = false; });
  } else if (!on && winkeyProc) { winkeyProc.kill(); winkeyProc = null; winkeyOn = false; }
}
async function scanApps() { // installed apps = Start menu shortcuts + Windows Store apps
  if (appCache && Date.now() - appCacheAt < 60000) return appCache;
  const roots = [path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')];
  const out = new Map();
  const walkDir = (dir, group, depth) => {
    let es; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      const p = path.join(dir, e.name);
      if (e.isDirectory() && depth < 3) walkDir(p, group || e.name, depth + 1);
      else if (/\.lnk$/i.test(e.name)) { const name = e.name.slice(0, -4); if (/uninstall|afinstaller|readme|documentation|\bhelp\b|manual/i.test(name)) continue; const k = name.toLowerCase(); if (!out.has(k)) out.set(k, { name, path: p, group: group || '' }); }
    }
  };
  roots.forEach(r => walkDir(r, '', 0));
  if (process.platform === 'win32') await new Promise(res => execFile('powershell', ['-NoProfile', '-Command', 'Get-StartApps | ConvertTo-Json -Compress'], { windowsHide: true, timeout: 15000, maxBuffer: 4e6 }, (e, o) => {
    try { [].concat(JSON.parse(o)).forEach(a => { if (a && a.AppID && String(a.AppID).includes('!')) { const k = String(a.Name).toLowerCase(); if (!out.has(k)) out.set(k, { name: String(a.Name), uwp: String(a.AppID), group: '' }); } }); } catch {}
    res();
  }));
  appCache = [...out.values()].sort((a, b) => a.name.localeCompare(b.name)); appCacheAt = Date.now(); return appCache;
}
function defaultGroups(apps) { // first time: Pinned + groups from the Start menu folders
  const favs = [];
  for (const re of [/chrome/i, /edge/i, /firefox/i, /spotify/i, /discord/i, /steam/i, /visual studio code|^code$/i, /word/i, /excel/i, /powerpoint/i, /outlook/i, /terminal|powershell/i, /notepad|notesblok/i, /claude/i, /explorer|stifinder/i]) { const m = apps.find(a => re.test(a.name)); if (m && !favs.includes(m)) favs.push(m); }
  const by = {}; apps.forEach(a => { if (a.group) (by[a.group] = by[a.group] || []).push(a); });
  const cut = a => ({ name: a.name, path: a.path, uwp: a.uwp });
  if (!favs.length) apps.slice(0, 8).forEach(a => favs.push(a)); // never an empty start menu: fall back to the first apps
  const g = []; if (favs.length) g.push({ key: 'pinned', name: '', apps: favs.slice(0, 8).map(cut) });
  Object.entries(by).filter(([, v]) => v.length >= 2).sort((a, b) => b[1].length - a[1].length).slice(0, 5).forEach(([n, v]) => g.push({ name: n, apps: v.slice(0, 8).map(cut) }));
  return g;
}
function launchItem(it) {
  if (!it) return;
  if (it.uwp && /^[\w.!\-_]+$/.test(it.uwp)) spawn('explorer.exe', ['shell:AppsFolder\\' + it.uwp], { detached: true, stdio: 'ignore' }).unref();
  else if (typeof it.path === 'string' && it.path) shell.openPath(it.path);
}
function onMedia(m) { // music from Windows + cover (only fetched when the title changes)
  all('media', m);
  const title = m && m.title ? String(m.title) : '';
  if (title !== lastTitle) { lastTitle = title; fetchArt(); }
}
function fetchArt() {
  if (process.platform !== 'win32' || !lastTitle) return all('art', '');
  if (artBusy) return; artBusy = true; const mine = lastTitle;
  execFile('powershell', psArgs('art.ps1'), { windowsHide: true, timeout: 15000, maxBuffer: 8e6 }, (e, out) => {
    artBusy = false; const b = String(out || '').trim();
    all('art', b.length > 100 ? `data:image/${b.startsWith('/9j') ? 'jpeg' : 'png'};base64,${b}` : '');
    if (mine !== lastTitle) fetchArt();
  });
}
function migrateOld() { // moves layout and presets from the old folder (before the rename)
  try {
    const old = path.join(app.getPath('appData'), 'Wig' + 'dows'), cur = app.getPath('userData');
    if (fs.existsSync(path.join(old, 'layout.json')) && !fs.existsSync(path.join(cur, 'layout.json'))) {
      fs.mkdirSync(cur, { recursive: true });
      for (const f of ['layout.json', 'presets.json']) if (fs.existsSync(path.join(old, f))) fs.copyFileSync(path.join(old, f), path.join(cur, f));
    }
  } catch {}
}
app.whenReady().then(() => {
  // the island's live waveform listens to what Windows plays (loopback); no screen video is kept
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => { desktopCapturer.getSources({ types: ['screen'] }).catch(() => []).then(s => cb(process.platform === 'win32' && s[0] ? { video: s[0], audio: 'loopback' } : null)).catch(() => {}); });
  iconGuardInit();
  if (!gotLock) return;
  logLine(`startup: Windows has been on for ${Math.round(os.uptime())} s, Widgdows needed ${process.uptime().toFixed(1)} s to get ready${process.argv.includes('--hidden') ? ' (started with Windows)' : ''}`);
  migrateOld();
  themeSync(); syncWindows();
  createApp();
  syncWinKey();
  ['display-added', 'display-removed', 'display-metrics-changed'].forEach(e => screen.on(e, syncWindows));
  startStats(); startMedia(); startWindows(); startTaskbar(); watchWallpaper();

  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 }));
  tray.setToolTip('Widgdows (click to open, Ctrl+Alt+E)');
  tray.on('click', openApp);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Widgdows', click: openApp },
    { label: 'Settings', click: () => openSettings('looks') },
    { label: 'Quit', click: () => app.quit() }
  ]));
  globalShortcut.register('Control+Alt+E', openApp);
  const toggleDock = () => { dockShown = !dockShown; screen.getAllDisplays().forEach(d => { const w = topWins.get(d.id); if (!w || w.isDestroyed()) return; w.setOpacity(dockShown ? 1 : 0); w.setIgnoreMouseEvents(true, { forward: true }); /* click-through; the page turns clicks on only while the mouse is over a button */
      if (dockShown) { w.showInactive(); w.setBounds(d.bounds); setTimeout(() => { if (!w.isDestroyed()) w.setBounds(d.bounds); }, 60); w.setAlwaysOnTop(true, 'screen-saver'); } else w.hide(); /* never moved off-screen: that put it on the other monitor with the wrong scaling */ logLine(`top window ${d.id}: visible=${w.isVisible()} bounds=${JSON.stringify(w.getBounds())} opacity=${w.getOpacity()}`); });
    BrowserWindow.getAllWindows().forEach(w => { try { logLine(`  window "${w.getTitle()}" visible=${w.isVisible()} top=${w.isAlwaysOnTop()} ${JSON.stringify(w.getBounds())} ${w.webContents.getURL().split('?')[1] || ''}`); } catch {} }); all('dock-toggle', !dockShown); logLine('dock ' + (dockShown ? 'shown' : 'hidden')); };
  for (const k of ['Control+Alt+T', 'Control+Alt+D']) logLine('shortcut ' + k + ' ' + (globalShortcut.register(k, toggleDock) ? 'registered' : 'FAILED (taken by another app)')); // show/hide the dock layer
  globalShortcut.register('Control+Alt+I', () => openSettings('looks'));
  globalShortcut.register('Control+Alt+Space', toggleStart); // fallback if the Windows key can't be caught
  syncAltSpace();
});

/* ===== Sound + brightness (Control Center and the Settings pages) ===== */
let audioDev = null, audioBr = null;
function audioStart() {
  if (volProc || process.platform !== 'win32') return;
  volProc = spawn('powershell', psArgs('audio.ps1'), { stdio: ['pipe', 'pipe', 'ignore'] }); let vb = '';
  volProc.stdin.on('error', () => {});
  volProc.stdout.on('data', d => { vb += d; let i; while ((i = vb.indexOf('\n')) >= 0) { const ln = vb.slice(0, i).trim(); vb = vb.slice(i + 1);
    if (ln && ln[0] !== '{') { logLine('audio: ' + ln.slice(0, 160)); continue; }
    try { const o = JSON.parse(ln); if (o.t === 'vol') all('vol', o); else if (o.t === 'dev') { audioDev = o; logLine(`audio: ${(o.out || []).length} outputs, ${(o.in || []).length} inputs`); all('audio-dev', o); } else if (o.t === 'br') { audioBr = o; logLine(`audio: brightness ${o.v} on ${o.n} screen(s)`); all('bright', o); } else if (o.t === 'err') logLine('audio: ' + o.m); } catch {} } });
  volProc.on('exit', c => { logLine('audio script exited ' + c); volProc = null; });
}
const AUDIO_CMD = /^(list|getbright|vol (out|in) \d{1,3}|mute (out|in) [01]|bright \d{1,3}|def [\w{}.#-]{4,200})$/;
ipcMain.on('audio', (_, cmd) => { cmd = String(cmd || ''); if (!AUDIO_CMD.test(cmd)) { logLine('audio: rejected ' + cmd.slice(0, 80)); return; } if (!/^vol /.test(cmd)) logLine('audio: ' + cmd.slice(0, 60)); audioStart(); if (volProc) try { volProc.stdin.write(cmd + '\n'); } catch {} });
ipcMain.handle('audio-state', () => ({ dev: audioDev, br: audioBr }));

/* ===== Settings: pages in the Widgdows window; what we can't change ourselves opens the right page of Windows' own Settings ===== */
const MS = { wifi: 'ms-settings:network-wifi', bt: 'ms-settings:bluetooth', net: 'ms-settings:network-status', vpn: 'ms-settings:network-vpn', notif: 'ms-settings:notifications', focus: 'ms-settings:quiethours',
  sound: 'ms-settings:sound', display: 'ms-settings:display', night: 'ms-settings:nightlight', colors: 'ms-settings:colors', theme: 'ms-settings:themes', bg: 'ms-settings:personalization-background', lock: 'ms-settings:lockscreen',
  power: 'ms-settings:powersleep', battery: 'ms-settings:batterysaver', privacy: 'ms-settings:privacy', about: 'ms-settings:about', apps: 'ms-settings:appsfeatures', startup: 'ms-settings:startupapps', update: 'ms-settings:windowsupdate',
  access: 'ms-settings:easeofaccess', mouse: 'ms-settings:mousetouchpad', keyboard: 'ms-settings:keyboard', date: 'ms-settings:dateandtime', lang: 'ms-settings:regionlanguage', storage: 'ms-settings:storagesense', accounts: 'ms-settings:yourinfo', home: 'ms-settings:' };
function openSettings(pane, d) { // its own window. It is closed for real, so it costs nothing until it is opened again
  const id = String(d || screen.getPrimaryDisplay().id), k = String(pane || 'looks');
  if (setWin && !setWin.isDestroyed()) { if (setWin.isMinimized()) setWin.restore(); setWin.show(); setWin.focus(); return setWin.webContents.send('open-tab', { k, d: id }); }
  setWin = new BrowserWindow({ width: 860, height: 640, minWidth: 720, minHeight: 480, title: 'Widgdows Editor Settings', icon: ICON, backgroundColor: winBg(), roundedCorners: true, frame: false, maximizable: false,
    autoHideMenuBar: true, show: false, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  setWin.setMenuBarVisibility(false); setWin.webContents.on('page-title-updated', e => e.preventDefault());
  setWin.loadFile('index.html', { query: { mode: 'app', set: k, d: id, n: '1', p: '1' } }); setWin.once('ready-to-show', () => { if (setWin) { setWin.show(); setWin.focus(); } }); setWin.on('closed', () => { setWin = null; });
}
ipcMain.on('ms-open', (_, k) => { if (MS[k]) shell.openExternal(MS[k]); });
ipcMain.on('settings-open', (_, pane, d) => openSettings(pane, d));
const regPersonalize = (name, v) => spawn('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', name, '/t', 'REG_DWORD', '/d', String(v), '/f'], { windowsHide: true, stdio: 'ignore' });
const regRead = () => new Promise(res => require('child_process').execFile('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'], { windowsHide: true, timeout: 4000 }, (e, o) => {
  const g = k => { const m = new RegExp(k + '\\s+REG_DWORD\\s+0x([0-9a-f]+)', 'i').exec(String(o || '')); return m ? parseInt(m[1], 16) : null; };
  res({ light: g('AppsUseLightTheme'), sysLight: g('SystemUsesLightTheme'), transp: g('EnableTransparency'), prev: g('ColorPrevalence') }); }));
ipcMain.handle('mac-info', async () => {
  const wifi = process.platform !== 'win32' ? '' : await new Promise(res => require('child_process').execFile('netsh', ['wlan', 'show', 'interfaces'], { windowsHide: true, timeout: 4000 }, (e, o) => {
    const m = /^\s*SSID\s*:\s*(.+)$/m.exec(String(o || '')); res(m ? m[1].trim() : ''); }));
  const c = os.cpus();
  return { user: os.userInfo().username, host: os.hostname(), os: `Windows ${os.release()}`, cpu: c[0] ? c[0].model.trim() : '', cores: c.length, ram: Math.round(os.totalmem() / 1073741824), wifi,
    theme: process.platform === 'win32' ? await regRead() : {}, version: app.getVersion(), settings: settingsOf(), autostart: app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin, langs: Object.fromEntries(Object.entries(readLocales()).map(([k, v]) => [k, v._name || k])) };
});
ipcMain.on('mac-theme', (_, mode) => macTheme(mode));
function macTheme(mode) { if (process.platform !== 'win32') return; if (mode === 'light' || mode === 'dark') { const v = mode === 'light' ? 1 : 0; regPersonalize('AppsUseLightTheme', v); regPersonalize('SystemUsesLightTheme', v); } }
ipcMain.on('mac-transp', (_, on) => { if (process.platform === 'win32') regPersonalize('EnableTransparency', on ? 1 : 0); });
ipcMain.handle('mac-wallpaper', async () => {
  const r = await dialog.showOpenDialog(BrowserWindow.getFocusedWindow() || appWin, { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'bmp', 'webp'] }] });
  if (r.canceled || !r.filePaths[0]) return false;
  spawn('powershell', psArgs('wall.ps1', r.filePaths[0]), { windowsHide: true, stdio: 'ignore' }); return r.filePaths[0];
});

/* ===== IPC ===== */
/* Display ids change when Windows restarts the graphics stack, so layouts are also remembered by the screen's size and position */
const skey = id => { const d = screen.getAllDisplays().find(x => String(x.id) === String(id)); return d ? `${d.size.width}x${d.size.height}@${d.bounds.x},${d.bounds.y}` : ''; };
function screenEntry(c, id) {
  if (c.screens[id]) return c.screens[id];
  const live = new Set(screen.getAllDisplays().map(d => String(d.id))), k = skey(id);
  let hit = Object.entries(c.screens).filter(([i, v]) => !live.has(i) && v && v.key === k).sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0];
  if (!hit && String(id) === String(screen.getPrimaryDisplay().id)) hit = Object.entries(c.screens).filter(([i, v]) => !live.has(i) && v && v.widgets && !v.key).sort((a, b) => b[1].widgets.length - a[1].widgets.length)[0]; // old files without keys: the fullest layout
  if (!hit) return null;
  c.screens[id] = { ...hit[1], key: k }; delete c.screens[hit[0]]; try { writeCfg(c); } catch {} return c.screens[id];
}
ipcMain.handle('load', async (_, id) => { const c = readCfg(); return { widgets: (screenEntry(c, id) || {}).widgets || null, taskbar: c.taskbar || null, settings: { ...DEF_SET, ...(c.settings || {}) }, sys: await sysInfo() }; });
const toOverlay = (id, widgets) => [wins.get(Number(id)), topWins.get(Number(id))].forEach(w => { if (w && !w.isDestroyed()) w.webContents.send('layout', { id: String(id), widgets }); });
ipcMain.handle('save', (_, id, widgets, layer) => { const c = readCfg(); const key = skey(id);
  if (layer) { // a desktop window only holds its own layer: keep the other layer's widgets, and give the editor the result so its next save doesn't undo this one
    const have = new Set(widgets.map(w => w.id)), rest = ((screenEntry(c, id) || {}).widgets || []).filter(w => !!w.top !== (layer === 'top') && !have.has(w.id));
    widgets = layer === 'top' ? [...rest, ...widgets] : [...widgets, ...rest];
  }
  own().forEach(w => { if (layer || w.webContents !== _.sender) w.webContents.send('layout', { id: String(id), widgets }); }); // the app and its settings each hold the whole layout
  for (const [i, v] of Object.entries(c.screens)) if (i !== String(id) && v && key && v.key === key) delete c.screens[i]; c.screens[id] = { widgets, key, at: Date.now() }; writeCfg(c); toOverlay(id, widgets); });
ipcMain.on('layout-live', (_, id, widgets) => toOverlay(id, widgets)); // instant update while you drag
ipcMain.handle('screens', () => screen.getAllDisplays().map((d, i) => ({ id: String(d.id), n: i + 1, w: d.bounds.width, h: d.bounds.height, primary: d.id === screen.getPrimaryDisplay().id })));
ipcMain.handle('pick-image', async e => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('pick-app', async e => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ['openFile'], filters: [{ name: 'Programs and shortcuts', extensions: ['exe', 'lnk', 'bat', 'url'] }] });
  if (r.canceled) return null;
  const p = r.filePaths[0];
  const icon = (await app.getFileIcon(p, { size: 'large' })).toDataURL();
  let target = ''; if (/\.lnk$/i.test(p)) { try { target = shell.readShortcutLink(p).target; } catch {} }
  return { k: 'app', path: p, target, name: path.basename(p).replace(/\.[^.]+$/, ''), icon };
});
/* ===== Store (UWP) app icons: read from each package's manifest ===== */
let uwpMap = null;
const uwpLoad = () => uwpMap || (uwpMap = new Promise(res => {
  if (process.platform !== 'win32') return res({});
  const ps = "Get-AppxPackage | ForEach-Object { $m = Join-Path $_.InstallLocation 'AppxManifest.xml'; if (Test-Path $m) { try { [xml]$x = Get-Content -LiteralPath $m -Raw; foreach ($a in @($x.Package.Applications.Application)) { $l = $a.VisualElements.Square44x44Logo; if ($l) { [pscustomobject]@{ id = $_.PackageFamilyName + '!' + $a.Id; dir = $_.InstallLocation; logo = $l } } } } catch {} } } | ConvertTo-Json -Compress";
  execFile('powershell', ['-NoProfile', '-Command', ps], { windowsHide: true, timeout: 90000, maxBuffer: 3e7 }, (e, o) => {
    const m = {}; try { [].concat(JSON.parse(o)).forEach(r => { if (r && r.id) m[r.id.toLowerCase()] = r; }); } catch {} res(m);
  });
}));
async function uwpIcon(aumid) {
  const r = (await uwpLoad())[String(aumid).toLowerCase()]; if (!r) return null;
  try {
    const rel = String(r.logo).replace(/\//g, '\\'), dir = path.join(r.dir, path.dirname(rel)), base = path.basename(rel, path.extname(rel));
    const files = fs.readdirSync(dir).filter(f => f.startsWith(base) && /\.png$/i.test(f) && !/contrast|altform-lightunplated/i.test(f));
    const score = f => { const n = f.match(/targetsize-(\d+)/) ? +RegExp.$1 : f.match(/scale-(\d+)/) ? +RegExp.$1 : 100; return /unplated/i.test(f) ? -1 : (n >= 48 ? 1000 - n : n); };
    files.sort((a, b) => score(b) - score(a)); if (!files.length) return null;
    const img = nativeImage.createFromPath(path.join(dir, files[0])); return img.isEmpty() ? null : img.toDataURL();
  } catch { return null; }
}
/* ===== Weather (open-meteo, no key) and disk space ===== */
const wxCache = new Map();
ipcMain.handle('weather', async (_, city) => {
  city = String(city || '').trim(); if (!city) return null;
  const c = wxCache.get(city); if (c && Date.now() - c.at < 15 * 60e3) return c.d;
  try {
    const g = await (await net.fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city))).json();
    const p = g.results && g.results[0]; if (!p) return null;
    const f = await (await net.fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2`)).json();
    const d = { city: p.name, temp: Math.round(f.current.temperature_2m), code: f.current.weather_code, wind: Math.round(f.current.wind_speed_10m), day: f.current.is_day !== 0, hi: Math.round(f.daily.temperature_2m_max[0]), lo: Math.round(f.daily.temperature_2m_min[0]) };
    const i0 = f.hourly.time.findIndex(x => x > f.current.time); d.hours = i0 < 0 ? [] : f.hourly.time.slice(i0, i0 + 6).map((x, i) => ({ h: x.slice(11, 13), temp: Math.round(f.hourly.temperature_2m[i0 + i]), code: f.hourly.weather_code[i0 + i], day: f.hourly.is_day[i0 + i] !== 0 }));
    wxCache.set(city, { at: Date.now(), d }); return d;
  } catch { return null; }
});
require('./syset')({ ipcMain, app, fs, path, psArgs, log: m => logLine(m) });
require('./feeds')({ ipcMain, net, safeStorage, app, fs, path }); // live data for widgets (Discord, crypto, news, ...)
ipcMain.handle('disk', () => { try { const s = fs.statfsSync(process.platform === 'win32' ? (process.env.SystemDrive || 'C:') + '\\' : '/'); const tot = s.blocks * s.bsize, free = s.bavail * s.bsize; return { pct: Math.round((1 - free / tot) * 100), freeGb: Math.round(free / 1e9), up: os.uptime() }; } catch { return null; } });
let genericPng = null;
const isGeneric = async img => { // the plain "blank program" icon Windows gives when an app has none of its own
  if (!genericPng) { const g = await app.getFileIcon('C:\\__widgdows_none__.exe', { size: 'large' }).catch(() => null); genericPng = g && !g.isEmpty() ? g.toPNG() : Buffer.alloc(0); }
  return genericPng.length > 0 && Buffer.compare(img.toPNG(), genericPng) === 0;
};
let iconQ = Promise.resolve(); // icons are fetched one at a time: Windows' icon extraction is not safe to run many at once, and the last log line then names the culprit if it ever fails
const iconGet = p => { if (!p) return ''; if (iconCache.has(p)) return iconCache.get(p); const r = iconQ.then(() => iconLoad(p)).catch(() => ''); iconQ = r.then(() => {}, () => {}); return r; };
ipcMain.handle('icon', (_, p) => iconGet(p));
if (process.platform === 'win32') app.whenReady().then(() => setTimeout(async () => { for (const a of await scanApps().catch(() => [])) { if (quitting) return; if (a.path) await iconGet(a.path); } }, 20000)); // ready before Apps is opened the first time
/* Crash guard: before each icon lookup the path is written to a small file. If Windows' icon code ever kills the app on one file, the next start finds that
   file still there, remembers the path as bad and never asks for its icon again (the letter is shown instead). */
const iconPending = () => path.join(app.getPath('userData'), 'icon.pending'), iconBadFile = () => path.join(app.getPath('userData'), 'icon.bad.json');
let iconBad = new Set();
const iconDone = () => { try { fs.unlinkSync(iconPending()); } catch {} }; // quitting in the middle of a lookup is not a crash
app.on('will-quit', () => { iconDone(); icEnd(); }); app.on('browser-window-created', (_, w) => w.on('session-end', () => { quitting = true; iconDone(); }));
function iconGuardInit() {
  try { iconBad = new Set(JSON.parse(fs.readFileSync(iconBadFile(), 'utf8'))); } catch {}
  try { const p = fs.readFileSync(iconPending(), 'utf8'); if (p) { iconBad.add(p); fs.writeFileSync(iconBadFile(), JSON.stringify([...iconBad])); logLine('icon crash guard: ' + p + ' will no longer be loaded'); } fs.unlinkSync(iconPending()); } catch {}
}
async function iconLoad(p) {
  if (iconCache.has(p)) return iconCache.get(p);
  if (iconBad.has(p)) { iconCache.set(p, ''); return ''; }
  const f = process.platform === 'win32' && !/^uwp:/.test(p) ? iconFile(p) : ''; if (f && fs.existsSync(f)) { const u = 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'); iconCache.set(p, u); return u; }
  logLine('icon ' + p); try { fs.writeFileSync(iconPending(), p); } catch {}
  try { return await iconLoad2(p, f); } finally { try { fs.unlinkSync(iconPending()); } catch {} }
}
/* getFileIcon stops at 48 px, which looks soft in the dock. icon.ps1 gets the shell's 256 px picture. It answers in order, one line for each path. */
let icProc = null, icWait = [], icIdle = null;
const icEnd = () => { const p = icProc; icProc = null; icWait.splice(0).forEach(f => f('')); if (p) try { p.kill(); } catch {} };
function iconSharp(src) {
  if (process.platform !== 'win32' || /[\r\n]/.test(src)) return '';
  if (!icProc) { const pr = icProc = spawn('powershell', psArgs('icon.ps1'), { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }); let buf = ''; const end = () => { if (icProc === pr) icEnd(); }; pr.on('exit', end); pr.on('error', end); pr.stdin.on('error', () => {});
    pr.stdout.on('data', d => { buf += d; for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) { const f = icWait.shift(); if (f) f(buf.slice(0, i).trim()); } }); }
  clearTimeout(icIdle); icIdle = setTimeout(icEnd, 30000); // not needed all the time; a file that hangs it gives the ordinary icon
  return new Promise(ok => { icWait.push(ok); icProc.stdin.write(src + '\n'); });
}
// icons are kept on disk, so Apps and the dock have them at once the next time
const iconFile = p => { let m = 0; try { m = fs.statSync(p).mtimeMs; } catch {} return path.join(app.getPath('userData'), 'icons', require('crypto').createHash('sha1').update(p + '|' + m).digest('hex') + '.png'); };
async function iconLoad2(p, keep) {
  if (/^uwp:/.test(p)) { const u = await uwpIcon(p.slice(4)); iconCache.set(p, u || ''); return u || ''; }
  const good = img => img && !img.isEmpty();
  const tries = [];
  if (/\.lnk$/i.test(p)) { try { const l = shell.readShortcutLink(p); if (l.icon && fs.existsSync(l.icon)) tries.push(l.icon); if (l.target && /\.exe$/i.test(l.target)) tries.push(l.target); } catch {} }
  tries.push(p);
  for (const src of tries) {
    try {
      let img = /\.ico$/i.test(src) ? nativeImage.createFromPath(src) : await app.getFileIcon(src, { size: 'large' }).catch(() => null);
      if (!good(img)) img = await app.getFileIcon(src, { size: 'normal' }).catch(() => null);
      if (good(img) && !(await isGeneric(img))) { const big = /\.ico$/i.test(src) ? '' : await iconSharp(src), u = big ? 'data:image/png;base64,' + big : img.toDataURL(); iconCache.set(p, u); if (big && keep) { fs.mkdirSync(path.dirname(keep), { recursive: true }); fs.writeFileSync(keep, Buffer.from(big, 'base64')); } return u; }
    } catch {}
  }
  iconCache.set(p, ''); return '';
}
// Lyrics: time-synced lines from lrclib.net, looked up when a song starts
ipcMain.handle('lyrics', async (_, artist, title, dur) => {
  try {
    const q = new URLSearchParams({ artist_name: artist || '', track_name: title || '' }); if (dur) q.set('duration', String(dur));
    const r = await net.fetch('https://lrclib.net/api/get?' + q); if (!r.ok) return null;
    const j = await r.json(); return { synced: j.syncedLyrics || '', plain: j.plainLyrics || '' };
  } catch { return null; }
});
ipcMain.on('wctl', (_, h, a) => { if (Number(h) && ['close', 'min', 'max'].includes(a)) cmd({ wctl: Number(h), act: a }); });
ipcMain.on('focus', (_, h) => { if (Number(h)) cmd({ focus: Number(h) }); });
ipcMain.on('act', (_, a) => {
  if (/^ov:(overview|apps|search)$/.test(a)) ovOpen(a.slice(3));
  const dir = { documents: 'documents', downloads: 'downloads', pictures: 'pictures', desktop: 'desktop' }[a]; if (dir) return shell.openPath(app.getPath(dir));
  if (a === 'files') spawn('explorer.exe', [], { detached: true, stdio: 'ignore' }).unref();
  if (a === 'recycle') spawn('explorer.exe', ['shell:RecycleBinFolder'], { detached: true, stdio: 'ignore' }).unref();
  if (a === 'editor') openApp();
  if (a === 'notif') shell.openExternal('ms-actioncenter:'); // the Windows notification centre
  if (a === 'settings') openSettings('looks'); if (a === 'kb') openSettings('pc.lang');
});
const toEditor = (ch, it) => { if (!it) return; if (appWin && !appWin.isDestroyed()) return appWin.webContents.send(ch, it); createApp(); appWin.webContents.once('did-finish-load', () => setTimeout(() => appWin.webContents.send(ch, it), 1500)); };
ipcMain.on('pin-app', (_, it) => toEditor('pin-app', it)); // right-click in the start menu or the dock → pin to the dock (the editor owns the layout)
ipcMain.on('unpin-app', (_, it) => toEditor('unpin-app', it));
ipcMain.on('dock-item', (_, it) => toEditor('dock-item', it));
ipcMain.on('dock-icon', async (_, it) => { // your own picture for an app in the dock
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'ico', 'exe'] }] }); if (r.canceled) return; const p = r.filePaths[0];
  let u = ''; if (/\.(ico|exe)$/i.test(p)) u = await iconGet(p); else { const im = nativeImage.createFromPath(p); if (!im.isEmpty()) { const z = im.getSize(), k = 128 / Math.max(z.width, z.height); u = (k < 1 ? im.resize({ width: Math.round(z.width * k), height: Math.round(z.height * k), quality: 'best' }) : im).toDataURL(); } }
  if (u) toEditor('dock-item', { ...it, set: { icon: u } }); });
/* Open at login: a shortcut in Windows' own Startup folder, so Windows' settings show it too */
const loginDir = () => path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
const loginFind = p => { if (process.platform !== 'win32' || !p) return ''; const real = q => { if (/\.lnk$/i.test(q)) try { return shell.readShortcutLink(q).target; } catch {} return q; }, want = String(real(p)).toLowerCase();
  try { return fs.readdirSync(loginDir()).filter(f => /\.lnk$/i.test(f)).map(f => path.join(loginDir(), f)).find(f => String(real(f)).toLowerCase() === want) || ''; } catch { return ''; } };
ipcMain.handle('login-get', (_, p) => !!loginFind(String(p || '')));
ipcMain.on('login-set', (_, a) => { const p = String((a || {}).path || ''), f = loginFind(p); try { if (f) return fs.unlinkSync(f); if (process.platform !== 'win32' || !fs.existsSync(p)) return;
  const to = path.join(loginDir(), String(a.name || path.basename(p, path.extname(p))).replace(/[<>:"/\\|?*]/g, '') + '.lnk'); if (/\.lnk$/i.test(p)) fs.copyFileSync(p, to); else shell.writeShortcutLink(to, { target: p, cwd: path.dirname(p) }); } catch (e) { logLine('open at login: ' + e.message); } });
ipcMain.on('typing', (e, v) => { const w = BrowserWindow.fromWebContents(e.sender); if (!w || own().includes(w)) return; w.setFocusable(!!v); w.setSkipTaskbar(true); if (v) w.focus(); else w.blur(); }); // the desktop layers never take the keyboard, except while you type a new name
ipcMain.handle('downloads', () => { const dir = app.getPath('downloads'); try { return fs.readdirSync(dir, { withFileTypes: true }).filter(f => !/^\.|^desktop\.ini$|\.(crdownload|part|tmp)$/i.test(f.name)).map(f => { const p = path.join(dir, f.name); let at = 0; try { const s = fs.statSync(p); at = Math.max(s.birthtimeMs, s.mtimeMs); } catch {} return { name: f.name, path: p, dir: f.isDirectory(), at }; }).sort((a, b) => b.at - a.at).slice(0, 10); } catch { return []; } });
ipcMain.handle('file-icon', async (_, p) => { p = String(p || ''); if (path.dirname(p) !== app.getPath('downloads')) return '';
  if (/\.(png|jpe?g|webp|gif|bmp|mp4|mov|mkv|webm|pdf)$/i.test(p) && process.platform === 'win32') try { const i = await nativeImage.createThumbnailFromPath(p, { width: 96, height: 96 }); if (!i.isEmpty()) return i.toDataURL(); } catch {}
  const b = await iconSharp(p); if (b) return 'data:image/png;base64,' + b; if (process.platform !== 'win32') return ''; const i = await app.getFileIcon(p, { size: 'large' }).catch(() => null); return i && !i.isEmpty() ? i.toDataURL() : ''; });
ipcMain.on('run-admin', (_, p) => { p = String(p || ''); if (process.platform !== 'win32' || !p || !fs.existsSync(p)) return; logLine('run as admin: ' + path.basename(p));
  spawn('powershell', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', `Start-Process -Verb RunAs -FilePath '${p.replace(/'/g, "''")}'`], { windowsHide: true, stdio: 'ignore' }); }); // Windows shows its own UAC prompt
ipcMain.on('show-file', (_, p) => { p = String(p || ''); if (p && fs.existsSync(p)) shell.showItemInFolder(p); });
ipcMain.on('pin-start', async (_, it, on) => {
  if (!it || !(it.path || it.uwp)) return; const app0 = { name: String(it.name || ''), path: String(it.path || ''), uwp: String(it.uwp || '') };
  const s = startCfg(); let groups = s.groups && s.groups.length ? JSON.parse(JSON.stringify(s.groups)) : defaultGroups(await scanApps());
  const same = a => (a.path || '') === app0.path && (a.uwp || '') === app0.uwp;
  if (on) { let g = groups.find(x => x.key === 'pinned'); if (!g) { g = { key: 'pinned', name: '', apps: [] }; groups.unshift(g); } if (!g.apps.some(same)) g.apps.unshift(app0); }
  else groups.forEach(g => { g.apps = g.apps.filter(a => !same(a)); });
  const c = readCfg(); c.settings = { ...(c.settings || {}), start: { ...(s || {}), groups } }; writeCfg(c); all('settings', { ...DEF_SET, ...c.settings }); logLine('start: ' + (on ? 'pinned ' : 'unpinned ') + app0.name);
});
ipcMain.on('launch', (_, p) => { if (typeof p === 'string' && p) shell.openPath(p); });
ipcMain.on('hit', (e, v) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && !own().includes(w)) w.setIgnoreMouseEvents(!v, { forward: true }); });
ipcMain.on('taskbar', (e, raw, payload) => { // the taskbar is shared by all screens
  const c = readCfg(); c.taskbar = raw; writeCfg(c);
  tbSend(payload);
  [...wins.values(), ...topWins.values(), ...own()].forEach(w => { if (w && w.webContents !== e.sender && !w.isDestroyed()) w.webContents.send('taskbar-cfg', raw); });
});
function readLocales() { // locales/ in the app + the user's own in %APPDATA%/Widgdows/locales
  const out = {};
  for (const dir of [path.join(__dirname, 'locales'), path.join(app.getPath('userData'), 'locales')]) {
    try { for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) { const k = f.slice(0, -5); out[k] = { ...(out[k] || {}), ...JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }; } } catch {}
  }
  return out;
}
const presetsFile = () => path.join(app.getPath('userData'), 'presets.json');
ipcMain.handle('locales', () => readLocales());
ipcMain.on('settings-set', (_, s) => { setTimeout(deskSync, 100); const c = readCfg(); c.settings = { ...(c.settings || {}), ...s }; writeCfg(c); all('settings', { ...DEF_SET, ...c.settings }); if ('mode' in s) themeSync(); syncNotch(); syncWinKey(); syncAltSpace(); });
ipcMain.handle('presets-get', () => { try { return JSON.parse(fs.readFileSync(presetsFile(), 'utf8')); } catch { return []; } });
ipcMain.handle('presets-set', (_, p) => { fs.writeFileSync(presetsFile(), JSON.stringify(p, null, 2)); });
ipcMain.handle('pick-font', async e => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ['openFile'], filters: [{ name: 'Fonts', extensions: ['ttf', 'otf', 'woff', 'woff2'] }] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('preset-export', async (e, w) => {
  const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), { defaultPath: 'widgdows-preset.json', filters: [{ name: 'Widgdows preset', extensions: ['json'] }] });
  if (!r.canceled && r.filePath) fs.writeFileSync(r.filePath, JSON.stringify(w, null, 2));
});
ipcMain.handle('preset-import', async e => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ['openFile'], filters: [{ name: 'Widgdows preset', extensions: ['json'] }] });
  if (r.canceled) return null;
  try { return JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')); } catch { return null; }
});
/* ===== Following Windows: language, 12/24 hours, accent color ===== */
const sleep = ms => new Promise(r => setTimeout(r, ms));
function reg(key, val) {
  return new Promise(res => execFile('reg', ['query', key, '/v', val], { windowsHide: true }, (e, out) => {
    const m = !e && String(out).match(new RegExp(val + '\\s+REG_\\w+\\s+(.*)')); res(m ? m[1].trim() : '');
  }));
}
async function sysInfo() {
  logLine('sysinfo'); let hour12 = null, accent = '';
  if (process.platform === 'win32') { const v = await reg('HKCU\\Control Panel\\International', 'iTime'); if (v !== '') hour12 = v === '0'; }
  try { accent = '#' + systemPreferences.getAccentColor().slice(0, 6); } catch {}
  logLine('sysinfo done'); return { locale: app.getSystemLocale(), langs: app.getPreferredSystemLanguages(), hour12, dark: nativeTheme.shouldUseDarkColors, accent, platform: process.platform };
}
async function wallpaperPath() {
  const tr = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
  return fs.existsSync(tr) ? tr : (process.platform === 'win32' ? await reg('HKCU\\Control Panel\\Desktop', 'WallPaper') : '');
}
function watchWallpaper() {
  setInterval(async () => { try { const m = fs.statSync(await wallpaperPath()).mtimeMs; if (lastWp && m !== lastWp) all('wallpaper-changed'); lastWp = m; } catch {} }, 30000);
  let lastWe = null; setInterval(async () => { const p = await weWallpaper(); if (lastWe !== null && p !== lastWe && !fs.existsSync(glassFile())) all('glass', await glassData()); lastWe = p; }, 20000); // Wallpaper Engine changed wallpaper
}
const thumb = (buf, w = 96) => { const i = nativeImage.createFromBuffer(buf); return i.isEmpty() ? null : i.resize({ width: Math.min(Math.max(+w || 96, 32), 1280) }).toDataURL(); };
ipcMain.handle('wallpaper', async (_, w) => { try { return thumb(fs.readFileSync(await wallpaperPath()), w); } catch { return null; } });
ipcMain.handle('thumb', (_, p) => { try { return p ? thumb(fs.readFileSync(p)) : null; } catch { return null; } });
ipcMain.handle('capture', async e => { // reads the screen (also Wallpaper Engine) while widgets are hidden for a moment
  const me = BrowserWindow.fromWebContents(e.sender), d = screen.getDisplayMatching(me.getBounds());
  const hide = [...wins.values(), ...own()]; hide.forEach(w => w.setOpacity(0)); await sleep(350);
  try {
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 160, height: 90 } });
    const s = srcs.find(x => x.display_id === String(d.id)) || srcs[0];
    return s ? s.thumbnail.toDataURL() : null;
  } catch { return null; } finally { hide.forEach(w => w.setOpacity(1)); }
});
ipcMain.on('autostart', (_, v) => app.setLoginItemSettings({ openAtLogin: !!v, args: ['--hidden'] }));
ipcMain.on('restart-explorer', () => execFile('cmd', ['/c', 'taskkill /f /im explorer.exe & start explorer.exe'], { windowsHide: true }, () => {}));
ipcMain.on('open-data', () => shell.openPath(app.getPath('userData')));
ipcMain.handle('diag', async () => ({
  version: app.getVersion(), win11: parseInt(os.release().split('.')[2] || '0') >= 22000,
  ps: process.platform === 'win32', taskbar: tbReady, media: mediaAt > 0, wins: winsAt > 0,
  winkey: winkeyOn, notch: !!notchWin && !notchWin.isDestroyed(), autostart: app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin, gallery: galleryCfg().browse, login: !!loadToken()
}));

/* ===== Gallery (GitHub as storage) ===== */
function galleryCfg() {
  const rd = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };
  const c = { branch: 'main', ...rd(path.join(__dirname, 'gallery.json')), ...rd(path.join(app.getPath('userData'), 'gallery.json')) };
  c.browse = !!(c.owner && c.repo && c.owner !== 'OWNER'); c.publish = c.browse && !!c.clientId && !/YOUR_/.test(c.clientId);
  return c;
}
const GH_HEAD = { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'Widgdows' };
const rawUrl = (c, f) => `https://raw.githubusercontent.com/${c.owner}/${c.repo}/${c.branch}/${f}`;
const tokenFile = () => path.join(app.getPath('userData'), 'gh.bin');
function loadToken() { try { if (!ghToken) ghToken = safeStorage.decryptString(fs.readFileSync(tokenFile())); } catch {} return ghToken; }
ipcMain.handle('gallery-index', async () => {
  const c = galleryCfg(), cfg = { browse: c.browse, publish: c.publish };
  if (!c.browse) return { cfg, items: [] };
  try { const r = await net.fetch(rawUrl(c, 'index.json'), { headers: GH_HEAD }); if (!r.ok) throw new Error('HTTP ' + r.status); return { cfg, items: await r.json() }; }
  catch (e) { return { cfg, items: [], error: String(e.message || e) }; }
});
ipcMain.handle('gallery-get', async (_, id) => {
  const c = galleryCfg(); if (!/^[\w-]{1,80}$/.test(String(id))) return { error: 'id' };
  try { const r = await net.fetch(rawUrl(c, `widgets/${id}.json`), { headers: GH_HEAD }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  catch (e) { return { error: String(e.message || e) }; }
});
ipcMain.handle('gh-status', () => ({ loggedIn: !!loadToken() }));
ipcMain.handle('gh-logout', () => { ghToken = null; try { fs.unlinkSync(tokenFile()); } catch {} });
ipcMain.handle('gh-login', async e => { // GitHub "device flow": no password in the app
  const c = galleryCfg(); if (!c.publish) return { error: 'config' };
  try {
    const r = await (await net.fetch('https://github.com/login/device/code', { method: 'POST', headers: GH_HEAD, body: JSON.stringify({ client_id: c.clientId, scope: 'public_repo' }) })).json();
    if (!r.device_code) return { error: r.error || 'github' };
    e.sender.send('gh-code', { code: r.user_code }); shell.openExternal('https://github.com/login/device');
    let iv = (r.interval || 5) * 1000; const end = Date.now() + (r.expires_in || 900) * 1000;
    while (Date.now() < end) {
      await sleep(iv);
      const t = await (await net.fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: GH_HEAD, body: JSON.stringify({ client_id: c.clientId, device_code: r.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }) })).json();
      if (t.access_token) { ghToken = t.access_token; try { fs.writeFileSync(tokenFile(), safeStorage.encryptString(ghToken)); } catch {} return { ok: true }; }
      if (t.error === 'slow_down') iv += 5000; else if (t.error && t.error !== 'authorization_pending') return { error: t.error };
    }
    return { error: 'expired' };
  } catch (err) { return { error: String(err.message || err) }; }
});
ipcMain.handle('gallery-publish', async (_, { widget, meta }) => { // sent as an issue that a maintainer approves before it is shown
  const c = galleryCfg(), tok = loadToken(); if (!c.publish) return { error: 'config' }; if (!tok) return { error: 'login' };
  const json = JSON.stringify({ meta, widget }); if (json.length > 60000) return { error: 'too big' };
  try {
    const r = await net.fetch(`https://api.github.com/repos/${c.owner}/${c.repo}/issues`, { method: 'POST',
      headers: { ...GH_HEAD, Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + tok },
      body: JSON.stringify({ title: '[widget] ' + String(meta.name || 'Widget').slice(0, 80), body: `${String(meta.description || '').slice(0, 500)}\n\n\`\`\`json\n${json}\n\`\`\`` }) });
    const j = await r.json(); return r.ok ? { ok: true, url: j.html_url } : { error: j.message || ('HTTP ' + r.status) };
  } catch (e) { return { error: String(e.message || e) }; }
});
ipcMain.handle('start-data', async () => {
  logLine('start-data: scanning apps'); const apps = await scanApps(), s = startCfg(), st = settingsOf(); logLine('start-data: ' + apps.length + ' apps');
  return { apps, groups: s.groups && s.groups.length ? s.groups : defaultGroups(apps), winKey: s.winKey !== false, theme: st.theme || null, settings: st, sys: await sysInfo() };
});
ipcMain.on('start-launch', (_, it) => launchItem(it));
ipcMain.on('start-toggle', () => toggleStart());
ipcMain.on('power', (_, a) => power(a));
function power(a) {
  // sleep: rundll32 can't pass the arguments on, so a PC with hibernation on hibernated; it is only the way out when Windows refuses plain sleep
  const run = { lock: ['rundll32.exe', ['user32.dll,LockWorkStation']], sleep: ['powershell', ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; if (-not [System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)) { rundll32.exe powrprof.dll,SetSuspendState 0,1,0 }"]], restart: ['shutdown', ['/r', '/t', '0']], logout: ['shutdown', ['/l']], shutdown: ['shutdown', ['/s', '/t', '0']] }[a];
  if (run && process.platform === 'win32') execFile(run[0], run[1], { windowsHide: true }, () => {});
}
ipcMain.on('open-app', () => openApp());
ipcMain.on('media-key', (_, k) => { const vk = { playpause: 179, next: 176, prev: 177 }[k]; if (vk) cmd({ key: vk }); else if ((k === 'shuffle' || k === 'repeat') && process.platform === 'win32') spawn('powershell', psArgs('mediactl.ps1', k), { windowsHide: true, stdio: 'ignore' }); });
/* ===== Photos, frosted glass and shortcuts ===== */
const IMG_RE = /\.(jpe?g|png|gif|webp|bmp)$/i;
ipcMain.handle('pick-folder', async e => { const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ['openDirectory'] }); return r.canceled ? null : r.filePaths[0]; });
ipcMain.handle('list-images', (_, dir) => { try { return fs.readdirSync(String(dir)).filter(f => IMG_RE.test(f)).slice(0, 300).map(f => path.join(String(dir), f)); } catch { return []; } });
const glassFile = () => path.join(app.getPath('userData'), 'glass.jpg');
const jpegUrl = img => 'data:image/jpeg;base64,' + (img.getSize().width > 2560 ? img.resize({ width: 2560 }) : img).toJPEG(82).toString('base64');
/* Wallpaper Engine: its config.json names the wallpaper on each screen; that wallpaper's folder has a preview picture.
   Used as the picture behind glass (Start menu, frosted widgets) when the Windows wallpaper can't be changed. */
let weCache = { at: 0, cfg: '', mt: 0, pic: '' };
async function weConfig() {
  if (process.platform !== 'win32') return '';
  const roots = new Set(); const sp = await reg('HKCU\\Software\\Valve\\Steam', 'SteamPath'); if (sp) roots.add(sp.replace(/\//g, '\\'));
  ['C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam'].forEach(r => roots.add(r));
  for (const r of [...roots]) { try { const v = fs.readFileSync(path.join(r, 'steamapps', 'libraryfolders.vdf'), 'utf8'); for (const mm of v.matchAll(/"path"\s+"([^"]+)"/g)) roots.add(mm[1].replace(/\\\\/g, '\\')); } catch {} }
  for (const r of roots) { const f = path.join(r, 'steamapps', 'common', 'wallpaper_engine', 'config.json'); if (fs.existsSync(f)) return f; }
  return '';
}
async function weWallpaper() { // path of a picture of the current Wallpaper Engine wallpaper, or ''
  try {
    if (Date.now() - weCache.at < 15000) return weCache.pic; weCache.at = Date.now();
    const cfg = weCache.cfg && fs.existsSync(weCache.cfg) ? weCache.cfg : await weConfig(); weCache.cfg = cfg; if (!cfg) return (weCache.pic = '');
    const mt = fs.statSync(cfg).mtimeMs; if (mt === weCache.mt && weCache.pic) return weCache.pic; weCache.mt = mt;
    const j = JSON.parse(fs.readFileSync(cfg, 'utf8')); let file = '';
    const walk = o => { if (!o || typeof o !== 'object' || file) return; if (o.selectedwallpapers && typeof o.selectedwallpapers === 'object') { const pd = screen.getPrimaryDisplay(); const vals = Object.values(o.selectedwallpapers).filter(x => x && x.file); if (vals.length) file = (vals[0].file || ''); } Object.values(o).forEach(walk); };
    walk(j); if (!file) return (weCache.pic = '');
    file = file.replace(/\//g, '\\'); const dir = path.dirname(file);
    if (/\.(jpe?g|png|bmp|webp|gif)$/i.test(file) && fs.existsSync(file)) return (weCache.pic = file);
    for (const n of ['preview.jpg', 'preview.png', 'preview.jpeg', 'preview.gif']) { const p = path.join(dir, n); if (fs.existsSync(p)) return (weCache.pic = p); }
    return (weCache.pic = '');
  } catch { return (weCache.pic = ''); }
}
async function glassData() { // the picture behind "frosted glass": your own snapshot, or else the Windows wallpaper
  try {
    if (fs.existsSync(glassFile())) return 'data:image/jpeg;base64,' + fs.readFileSync(glassFile()).toString('base64');
    if (settingsOf().weGlass !== false) { const w = await weWallpaper(); if (w) { const i = nativeImage.createFromPath(w); if (!i.isEmpty()) return jpegUrl(i); } } // Wallpaper Engine runs: use its wallpaper
    const i = nativeImage.createFromBuffer(fs.readFileSync(await wallpaperPath())); return i.isEmpty() ? null : jpegUrl(i);
  } catch { return null; }
}
ipcMain.handle('glass', () => glassData());
/* What is on the screen behind a Widgdows menu, for its glass. DWM (Windows' compositor) blurs behind a window but never hands the picture over,
   so the window asks DWM to leave it out of captures for a moment (WDA_EXCLUDEFROMCAPTURE) and takes one picture. Nothing is saved or kept. */
ipcMain.handle('behind', async e => {
  const w = BrowserWindow.fromWebContents(e.sender); if (process.platform !== 'win32' || !w || w.isDestroyed()) return null;
  const b = w.getBounds(), d = screen.getDisplayMatching(b);
  try { w.setContentProtection(true); await sleep(35);
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: d.bounds.width, height: d.bounds.height } }), s = srcs.find(x => x.display_id === String(d.id)) || (srcs.length === 1 && srcs[0]);
    return s && !s.thumbnail.isEmpty() ? { u: jpegUrl(s.thumbnail), w: d.bounds.width, h: d.bounds.height, x: b.x - d.bounds.x, y: b.y - d.bounds.y } : null;
  } catch (err) { logLine('glass: no picture behind (' + (err && err.message) + ')'); return null; } finally { if (!w.isDestroyed()) w.setContentProtection(false); }
});
ipcMain.handle('glass-set', async (e, src) => {
  try {
    if (src === 'wallpaper') { try { fs.unlinkSync(glassFile()); } catch {} }
    else if (src === 'file') {
      const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp'] }] });
      if (r.canceled) return false;
      const i = nativeImage.createFromPath(r.filePaths[0]); if (i.isEmpty()) return false;
      fs.writeFileSync(glassFile(), (i.getSize().width > 2560 ? i.resize({ width: 2560 }) : i).toJPEG(85));
    } else if (src === 'screen') { // snapshot of the desktop (works with Wallpaper Engine) while all Widgdows windows are hidden
      const d = screen.getPrimaryDisplay(), hide = [...wins.values(), ...topWins.values(), ...own(), notchWin].filter(w => w && !w.isDestroyed());
      hide.forEach(w => w.setOpacity(0)); await sleep(450);
      try {
        const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.bounds.width * d.scaleFactor), height: Math.round(d.bounds.height * d.scaleFactor) } });
        const s = srcs.find(x => x.display_id === String(d.id)) || srcs[0]; if (!s) return false;
        fs.writeFileSync(glassFile(), s.thumbnail.toJPEG(85));
      } finally { hide.forEach(w => w.setOpacity(1)); }
    }
    all('glass', await glassData()); return true;
  } catch { return false; }
});
ipcMain.on('quit', () => app.quit());
/* ===== Apps, Search, the app switcher, Overview and the hot corner =====
   One window (overlay.html), only as big as the panel it shows. Overview is the one that fills the screen. */
let altSpace = false;
function syncAltSpace() { // Alt+Space opens Search too (it is the key most launchers use on Windows)
  const want = macOn('altspace'); if (want === altSpace) return;
  if (want) altSpace = globalShortcut.register('Alt+Space', () => ovOpen('search')); else { globalShortcut.unregister('Alt+Space'); altSpace = false; }
  logLine('Alt+Space ' + (want ? (altSpace ? 'registered' : 'FAILED (taken by another app)') : 'off'));
}
let ovMode = '', lastWins = [], swList = [], swIdx = 0, fileIdx = null, fileIdxAt = 0;
const macOn = k => settingsOf()['mac_' + k] !== false;
const hwndOf = w => { const b = w.getNativeWindowHandle(); return String(b.length >= 8 ? b.readBigUInt64LE(0) : b.readUInt32LE(0)); };
function edges(d) { // what the dock and the menu bar take of a screen
  const c = readCfg(), ws = dockShown ? (screenEntry(c, d.id) || {}).widgets || [] : [], dk = ws.find(w => w && w.type === 'dock');
  return { top: ws.some(w => w && w.type === 'menubar') ? 28 : 0, bottom: dk ? ((c.taskbar || {}).winsize === true ? 48 : dk.h + 8) : Math.max(0, d.bounds.y + d.bounds.height - d.workArea.y - d.workArea.height) };
}
function ovBounds(mode, d) { // the panels have room for their shadow around them: 40 px at the sides, 30 above and 50 below (overlay.html)
  const b = d.bounds, e = edges(d), mid = (w, h, y) => { const W = Math.min(w, b.width), H = Math.min(h, b.height); return { x: Math.round(b.x + (b.width - W) / 2), y: Math.round(Math.max(b.y, Math.min(b.y + b.height - H, y))), width: W, height: H }; };
  if (mode === 'apps') { const h = Math.min(520, b.height - e.top - e.bottom - 30) + 80; return mid(800, h, b.y + b.height - e.bottom - 12 - h + 50); }
  if (mode === 'search') return mid(720, 560, b.y + b.height * .22 - 30);
  if (mode === 'switch') return mid(Math.min(b.width, swList.length * 88 + 112), 216, b.y + (b.height - 136) / 2 - 30);
  return b;
}
function ovEnsure() {
  if (ovWin && !ovWin.isDestroyed()) return ovWin;
  ovWin = new BrowserWindow({ show: false, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, title: 'Widgdows Overlay', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  ovWin.setAlwaysOnTop(true, 'screen-saver');
  ovWin.loadFile('overlay.html');
  ovWin.on('blur', () => { if (ovMode !== 'switch') ovHide(); });
  ovWin.on('closed', () => { ovWin = null; ovMode = ''; });
  ovWin.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') logLine('overlay.html: ' + e.message); });
  return ovWin;
}
let ovHideT = null;
function ovHide() { // the page plays its closing animation (windows fly back to their places), then the window hides
  if (!ovMode && ovHideT) return;
  const ovWas = ovMode; ovMode = ''; try { globalShortcut.unregister('Escape'); } catch {}
  if (ovWin && !ovWin.isDestroyed() && ovWin.isVisible()) { ovWin.webContents.send('ov-close'); clearTimeout(ovHideT);
    ovHideT = setTimeout(() => { ovHideT = null; if (ovWin && !ovWin.isDestroyed() && !ovMode) ovWin.hide(); }, ovWas === 'overview' ? 380 : 190); }
}
// the open windows, the one used last first: [{ hwnd, name, title, path, min }]
function winList() {
  const z = [].concat((lastWins.find(x => x.name === '__z__') || {}).z || []), order = new Map(z.map((r, i) => [String(r.h), i]));
  const fg = String((lastWins.find(x => x.name === '__fs__') || {}).fg || '');
  return lastWins.filter(x => x && x.hwnd && !x.bg && x.vis !== false && !String(x.name).startsWith('__'))
    .map(x => ({ hwnd: String(x.hwnd), name: String(x.name || ''), app: String(x.app || ''), title: String(x.title || x.name || ''), path: String(x.path || ''), min: !order.has(String(x.hwnd)) }))
    .sort((a, b) => (a.hwnd === fg ? -1 : b.hwnd === fg ? 1 : 0) || (order.get(a.hwnd) ?? 1e6) - (order.get(b.hwnd) ?? 1e6));
}
async function ovWindows(d) { // -> { wins, rest }: pictures that take longer than a blink arrive afterwards, so Overview never waits for them
  const list = winList(), n = list.filter(x => !x.min).length, k = (n <= 2 ? .75 : n <= 6 ? .5 : .33) * d.scaleFactor; // as sharp as they will be shown
  const shots = desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: Math.round(d.size.width * k), height: Math.round(d.size.height * k) }, fetchWindowIcons: !list.length }).catch(e => { logLine('overview: capture failed ' + e); return []; });
  const pic = s => s && s.thumbnail && s.thumbnail.getSize().width > 8 ? 'data:image/jpeg;base64,' + s.thumbnail.toJPEG(80).toString('base64') : '', id = s => String(s.id).split(':')[1];
  if (!list.length) { const own = new Set(BrowserWindow.getAllWindows().map(hwndOf)); // not on Windows, or windows.ps1 not ready yet
    return { wins: (await shots).filter(s => s.name && !own.has(id(s))).map(s => { const z = s.thumbnail.getSize(); return { hwnd: id(s), name: s.name, title: s.name, path: '', min: false, rect: null, thumb: pic(s), ar: z.height ? z.width / z.height : 1.6, appIcon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : '' }; }) }; }
  const at = new Map([].concat((lastWins.find(x => x.name === '__z__') || {}).z || []).map(r => [String(r.h), { x: r.l - d.bounds.x, y: r.t - d.bounds.y, w: r.r - r.l, h: r.b - r.t }])); // where each window really is, so Overview can fly it from there
  const pics = shots.then(ss => new Map(ss.map(s => [id(s), s]))), now = await Promise.race([pics, new Promise(r => setTimeout(r, 160))]);
  return { wins: list.map(x => ({ ...x, rect: at.get(x.hwnd) || null, thumb: now ? pic(now.get(x.hwnd)) : '' })), rest: now ? null : pics.then(m => list.map(x => [x.hwnd, pic(m.get(x.hwnd))]).filter(x => x[1])) };
}
async function swApps() { // one entry per app (its last used window), for the app switcher
  const seen = new Set(), out = [];
  let list = winList();
  if (!list.length) { const own = new Set(BrowserWindow.getAllWindows().map(hwndOf)); // the window list helper hasn't answered yet
    list = (await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } }).catch(() => [])).map(s => ({ hwnd: String(s.id).split(':')[1], name: '', title: s.name, path: '' })).filter(x => !own.has(x.hwnd) && x.title); }
  for (const w of list) { const k = (w.path || w.name).toLowerCase(); if (w.name === 'explorer' || !seen.has(k)) { seen.add(k); out.push(w); } }
  return out;
}
async function ovOpen(mode) {
  try {
    if (ovWin && !ovWin.isDestroyed() && ovWin.isVisible() && ovMode === mode) return ovHide();
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const b = ovBounds(mode, d), st = settingsOf(), data = { mode, sw: d.size.width, sh: d.size.height, x: b.x - d.bounds.x, y: b.y - d.bounds.y, lang: st.lang, accent: st.accent, ...edges(d) };
    let rest = null; if (mode === 'overview') ({ wins: data.wins, rest } = await ovWindows(d));
    if (mode === 'apps' || mode === 'search') data.apps = await scanApps();
    if (mode === 'apps') { const g = startCfg().groups; data.groups = g && g.length ? g : defaultGroups(data.apps); }
    if (mode === 'switch') { data.wins = swList; data.sel = swIdx; }
    const w = ovEnsure(); ovMode = mode; clearTimeout(ovHideT); ovHideT = null;
    if (w.webContents.isLoading()) await new Promise(r => w.webContents.once('did-finish-load', r));
    if (ovMode !== mode) return;
    data.over = [].concat((lastWins.find(x => x.name === '__z__') || {}).z || []).some(r => r.l < b.x + b.width && r.r > b.x && r.t < b.y + b.height && r.b > b.y); // over another window, or over the wallpaper
    w.setBounds(b); w.webContents.send('ov-open', data); if (rest) rest.then(x => { if (ovMode === mode && !w.isDestroyed()) w.webContents.send('ov-pics', x); });
    if (mode === 'switch') w.showInactive(); else { w.show(); w.focus(); if (process.platform === 'win32') cmd({ focus: hwndOf(w) }); globalShortcut.register('Escape', ovHide); }
    if (mode === 'overview') topWins.forEach(x => { if (!x.isDestroyed()) x.moveTop(); }); // the dock and the menu bar stay in front of it
    setTimeout(() => { if (!w.isDestroyed() && ovMode === mode) w.setBounds(b); }, 60); // a screen with another scale needs a second try
    logLine('overlay: ' + mode);
  } catch (e) { logLine('overlay FAILED ' + (e && e.stack || e)); }
}
let swOpening = false;
async function swStep(dir) { // Win+Tab: open on the app used before this one, then move on
  if (swOpening) return;
  if (ovMode !== 'switch' || !ovWin || ovWin.isDestroyed() || !ovWin.isVisible()) {
    swOpening = true; try { swList = await swApps(); } finally { swOpening = false; } if (!swList.length) return; swIdx = swList.length > 1 ? (dir > 0 ? 1 : swList.length - 1) : 0; return ovOpen('switch');
  }
  swIdx = (swIdx + dir + swList.length) % swList.length; ovWin.webContents.send('ov-sel', swIdx);
}
function swCommit() { if (ovMode !== 'switch') return; const w = swList[swIdx]; ovHide(); if (w) cmd({ focus: w.hwnd }); }
// files for Search: names under the usual user folders, read again at most once a minute
function filesIndex() {
  if (fileIdx && Date.now() - fileIdxAt < 60e3) return fileIdx;
  const out = [], home = os.homedir(), skip = /^(\.|node_modules$|AppData$|\$)/i;
  const walk = (dir, depth) => { if (out.length > 20000) return; let es; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of es) { if (skip.test(e.name)) continue; const p = path.join(dir, e.name); out.push({ n: e.name, p, d: e.isDirectory() }); if (e.isDirectory() && depth < 4) walk(p, depth + 1); } };
  for (const f of ['Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Videos', 'OneDrive']) walk(path.join(home, f), 0);
  fileIdx = out; fileIdxAt = Date.now(); return out;
}
ipcMain.handle('ov-files', (_, q) => { q = String(q || '').toLowerCase().trim(); if (q.length < 2) return [];
  const hits = filesIndex().filter(f => f.n.toLowerCase().includes(q)); hits.sort((a, b) => (b.n.toLowerCase().startsWith(q) - a.n.toLowerCase().startsWith(q)) || a.n.length - b.n.length);
  return hits.slice(0, 8); });
ipcMain.on('ov-open', (_, mode) => { if (mode === 'switch') swStep(1); else if (['overview', 'apps', 'search'].includes(mode)) ovOpen(mode); });
ipcMain.on('ov-act', (_, a) => {
  a = a || {}; const k = String(a.k || '');
  if (k === 'hide') return ovHide();
  if (k === 'sel' && ovMode === 'switch') { swIdx = Math.max(0, Math.min(swList.length - 1, a.i | 0)); return swCommit(); }
  if (k === 'close' && /^\d+$/.test(String(a.hwnd))) return cmd({ wctl: Number(a.hwnd), act: 'close' });
  ovHide();
  if (k === 'focus' && /^\d+$/.test(String(a.hwnd))) cmd({ focus: Number(a.hwnd) });
  else if (k === 'launch') launchItem(a.it);
  else if (k === 'file' && typeof a.p === 'string' && fs.existsSync(a.p)) shell.openPath(a.p);
  else if (k === 'web' && a.q) shell.openExternal('https://www.google.com/search?q=' + encodeURIComponent(String(a.q).slice(0, 500)));
  else if (k === 'settings') openSettings(a.p);
  else if (k === 'power') power(String(a.a));
  else if (k === 'theme') macTheme(nativeTheme.shouldUseDarkColors ? 'light' : 'dark');
  else if (k === 'copy') require('electron').clipboard.writeText(String(a.t || '').slice(0, 200));
});
// hot corner: the pointer pushed into the top-left corner of a screen opens (or closes) Overview
let hotAt = 0, hotIn = false;
setInterval(() => {
  if (!app.isReady() || !macOn('hot')) return;
  const p = screen.getCursorScreenPoint(), d = screen.getDisplayNearestPoint(p), inC = p.x <= d.bounds.x + 1 && p.y <= d.bounds.y + 1;
  if (!inC) { hotIn = false; hotAt = 0; return; }
  if (hotIn) return; if (!hotAt) { hotAt = Date.now(); return; }
  if (Date.now() - hotAt < 150) return; // a short stop, so a pointer flying past doesn't open it
  hotIn = true; if (!(lastWins.find(x => x.name === '__fs__') || {}).fs) ovOpen('overview');
}, 60);
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (glassProc) glassProc.kill(); if (deskProc) deskProc.kill(); if (dmProc) dmProc.kill(); if (genieProc) try { genieProc.stdin.end(); } catch {} if (volProc) volProc.kill(); if (binProc) binProc.kill();
  if (mediaProc) mediaProc.kill();
  if (winProc) winProc.kill();
  if (winkeyProc) winkeyProc.kill();
  if (tbProc) { try { tbProc.stdin.end(); } catch {} } // closed stdin => the script restores the taskbar
});
