// xvfb-run node test/app.test.js [shots-dir]: starts the real app with the macOS layout and clicks through the menu bar, dock and overlays
const { _electron } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os');
const out = process.argv[2] || path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-'));
fs.mkdirSync(path.join(cfg, 'Widgdows'), { recursive: true }); fs.copyFileSync(path.join(__dirname, '..', 'assets', 'samples', 'landscape.jpg'), path.join(cfg, 'Widgdows', 'glass.jpg')); // the picture behind the glass
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const app = await _electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: ['--no-sandbox', path.join(__dirname, '..')], env: { ...process.env, XDG_CONFIG_HOME: cfg, APPDATA: cfg } });
  const errors = []; app.on('window', p => p.on('pageerror', e => errors.push(p.url().split('/').pop() + ': ' + e.message)));
  await wait(4000); app.windows().forEach(p => p.on('pageerror', e => errors.push(p.url().split('/').pop() + ': ' + e.message)));
  const page = q => app.windows().find(p => p.url().includes(q));
  const ed = page('mode=app'); await ed.screenshot({ path: path.join(out, 'ed-welcome.png') }); if (await ed.locator('#welcome [data-w="skip"]').count()) await ed.locator('#welcome [data-w="skip"]').click();
  await ed.evaluate('L = STARTERS.macsimple(); replaceTaskbar(); render(); save();'); await wait(2500); // the "macOS simple" layout from Presets
  const top = page('layer=top'); assert.ok(top, 'top layer');
  assert.ok(await ed.evaluate("STARTERS.nocturne().some(x => x.type === 'menubar' && x.o.look === 'pills')"), 'Nocturne layout with a pill menu bar');
  assert.strictEqual(await top.evaluate(() => getComputedStyle(document.body).position), 'static', 'the desktop layer body keeps its size (no stray class styles)');
  await top.waitForSelector('.mbar', { timeout: 10000 }); await top.screenshot({ path: path.join(out, 'app-top.png') });
  // Liquid Glass: the dock has its own lens, and a menu gets a sheet of glass exactly under it that goes away with the menu
  assert.ok(await top.evaluate(() => { const d = document.querySelector('.w.dk'), m = /#(lg\d+)/.exec(d.style.getPropertyValue('--lens')); return d.classList.contains('glass') && m && document.getElementById(m[1]).querySelector('feImage'); }), 'dock lens');
  if (process.platform === 'win32') { // Windows really leaves our own window out of the picture taken for the glass
    const px = await top.evaluate(async () => { const m = document.createElement('div'); m.style.cssText = 'position:fixed;left:100px;top:200px;width:300px;height:300px;background:#f0f;z-index:99'; document.body.append(m); await new Promise(r => setTimeout(r, 600));
      const s = await api.behind(); m.remove(); if (!s) return null; const i = new Image(); i.src = s.u; await i.decode(); const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const g = c.getContext('2d'); g.drawImage(i, 0, 0, s.w, s.h); return [...g.getImageData(250 + s.x, 350 + s.y, 1, 1).data, s.w, innerWidth]; });
    console.log('behind: ' + JSON.stringify(px)); assert.ok(px, 'a picture of what is behind'); assert.ok(!(px[0] > 200 && px[1] < 60 && px[2] > 200), 'our own window is in the picture'); assert.strictEqual(px[4], px[5]);
  }
  const titles = await top.locator('.mbar .mh').allTextContents(); assert.deepStrictEqual(titles.slice(2), ['Window', 'Apps', 'Files']);
  // system menu: opens, asks again before shutting down, closes
  await top.locator('.mbar [data-act="mbm:system"]').click(); await top.waitForSelector('#mbm');
  const items = await top.locator('#mbm .mi').allTextContents(); assert.ok(items.includes('Lock Screen') && items.includes('Shut Down…'), items.join('|'));
  await wait(500); const [mb, gb] = [await top.locator('#mbm').boundingBox(), await top.locator('.lgb.on').boundingBox()]; assert.ok(Math.abs(mb.x - gb.x) < 1 && Math.abs(mb.y - gb.y) < 1 && Math.abs(mb.width - gb.width) < 1 && Math.abs(mb.height - gb.height) < 1, 'glass under the menu ' + JSON.stringify([mb, gb]));
  await top.screenshot({ path: path.join(out, 'app-menu.png') });
  await top.locator('#mbm .mi', { hasText: 'Shut Down…' }).click(); assert.ok(await top.locator('#mbm .mi', { hasText: 'Click again to confirm' }).count() === 1);
  await top.locator('.mbar [data-act="mbm:system"]').click(); assert.strictEqual(await top.locator('#mbm').count(), 0); await wait(200); assert.strictEqual(await top.locator('.lgb').count(), 0, 'glass gone with the menu');
  // Quick Settings: one button for Wi-Fi, Bluetooth, Dark Mode, Night light, Focus, sound and brightness
  await top.locator('.mbar [data-act="qs"]').click(); await top.waitForSelector('#qsp'); assert.strictEqual(await top.locator('#qsp .qt2').count(), 5);
  assert.ok((await top.locator('#qsp .qt2').allTextContents()).includes('Dark Mode')); await top.screenshot({ path: path.join(out, 'app-controls.png') });
  await top.locator('.mbar [data-act="qs"]').click(); assert.strictEqual(await top.locator('#qsp').count(), 0);
  // Window menu → Overview opens the overlay window
  await top.locator('.mbar [data-act="mbm:window"]').click(); await top.locator('#mbm .mi', { hasText: 'Overview' }).click(); await wait(1500);
  const ov = page('overlay.html'); assert.ok(ov, 'overlay window');
  assert.strictEqual(await ov.evaluate(() => document.body.dataset.m), 'overview');
  assert.ok(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => w.getTitle() === 'Widgdows Overlay' && w.isVisible())));
  await ov.screenshot({ path: path.join(out, 'app-overview.png') });
  await ov.keyboard.press('Escape'); await wait(500);
  assert.ok(!(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => w.getTitle() === 'Widgdows Overlay' && w.isVisible()))), 'Esc closes Overview');
  // Apps in the menu bar → full-screen apps; Search icon → Search
  await top.locator('.mbar [data-act="ov:apps"]').click(); await wait(1200); assert.strictEqual(await ov.evaluate(() => document.body.dataset.m), 'apps');
  await top.locator('.mbar [data-act="ov:search"]').click(); await wait(1200); assert.strictEqual(await ov.evaluate(() => document.body.dataset.m), 'search');
  await ov.keyboard.type('7*6'); await wait(300); assert.ok((await ov.locator('.row.sel').textContent()).includes('42'));
  await ov.screenshot({ path: path.join(out, 'app-search.png') });
  await ov.keyboard.press('Escape'); await wait(400);
  // the editor: every section opens, and turning a layout into glass keeps the old one under Presets
  assert.strictEqual(await ed.locator('#rail button').count(), 9); await ed.evaluate(() => { document.querySelector('#tour').style.display = 'none'; });
  for (const k of ['style', 'colors', 'gallery', 'notch', 'start', 'taskbar', 'help', 'app', 'presets']) { await ed.locator(`#rail [data-tab=${k}]`).click(); assert.strictEqual(await ed.locator('#rail .on').getAttribute('data-tab'), k); assert.ok(await ed.locator('#tb').innerHTML(), k); }
  const n0 = await ed.evaluate('L.length'); await ed.locator('#mkliquid').click(); await wait(600);
  assert.deepStrictEqual(await ed.evaluate("[L.length, L.every(w => w.s.fin === 'liquid'), UP.at(-1).layout.length]"), [n0, true, n0]); await ed.screenshot({ path: path.join(out, 'ed-presets.png') });
  // face and canvas widgets on the desktop; the canvas code runs in its sandbox
  await ed.evaluate("L.push(at(mk('face', 0, 0), 120, 140), at(mk('canvas', 0, 0), 400, 140), at(mk('watch', 0, 0), 700, 140)); render(); save();"); await wait(2500);
  const desk = app.windows().find(p => /index\.html\?d=/.test(p.url()) && !p.url().includes('layer=top') && !p.url().includes('mode=app'));
  await desk.waitForSelector('.w .face', { timeout: 8000 }); assert.strictEqual(await desk.locator('.w .face .feye circle').count(), 64);
  assert.strictEqual(await desk.locator('.w .wch .ly').count(), 4); // watch: case, dial, hands, glass
  const cf = desk.frames().find(f => f.url().endsWith('canvas.html')); assert.ok(cf, 'canvas frame'); await wait(800);
  assert.deepStrictEqual(await cf.evaluate('[typeof render, err]'), ['function', ''], 'canvas code runs');
  assert.strictEqual(await cf.evaluate('typeof api'), 'undefined', 'no Widgdows api in the sandbox');
  await desk.screenshot({ path: path.join(out, 'app-face-canvas.png') });
  // a click on a desktop widget and a new dock order both save without deleting the other layer's widgets, and the editor takes them over
  const kinds = async () => { const l = (await ed.evaluate('api.load(Q.d)')).widgets; return { types: l.map(w => w.type).sort().join(), l }; };
  await ed.evaluate("L.push(at(mk('todo', 0, 0), 120, 420)); render(); save();"); await wait(1200); const was = await kinds();
  await desk.evaluate("L.find(w => w.type === 'todo').o.items = 'x done'; save();"); await wait(900);
  await top.evaluate("L.find(w => w.type === 'dock').o.items.reverse(); save();"); await wait(900); const now = await kinds();
  assert.strictEqual(now.types, was.types, 'no widget lost by a save from the desktop'); assert.strictEqual(now.l.find(w => w.type === 'todo').o.items, 'x done');
  assert.strictEqual(await ed.evaluate("L.find(w => w.type === 'todo').o.items"), 'x done', 'the editor has the change too');
  await top.evaluate("L.find(w => w.type === 'dock').o.items.reverse(); save();"); await wait(900);
  // battery ring in whole percent, file names with ' and #, and which open window belongs to a pinned Store app
  assert.deepStrictEqual(await ed.evaluate("[(S.bat = { level: .85 }, EXTRA_TYPES.macbatt.html().includes('85%')), fileUrl(\"C:\\\\it's #1.jpg\")]"), [true, 'file:///C:/it%27s%20%231.jpg']);
  assert.deepStrictEqual(await ed.evaluate(`(() => { const old = S.wins; S.wins = [{ hwnd: 1, name: 'ApplicationFrameHost', title: 'Calculator', path: 'C:\\\\Windows\\\\System32\\\\ApplicationFrameHost.exe' }, { hwnd: 2, name: 'Notepad', title: 'a.txt', path: 'C:\\\\Program Files\\\\WindowsApps\\\\Microsoft.WindowsNotepad_11.2_x64__8wekyb3d8bbwe\\\\Notepad\\\\Notepad.exe' }];
    const r = [['Calculator', 'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App'], ['Notepad', 'Microsoft.WindowsNotepad_8wekyb3d8bbwe!App'], ['Photos', 'Microsoft.Windows.Photos_8wekyb3d8bbwe!App']].map(([name, uwp]) => (uwpWin({ name, uwp }) || {}).hwnd || 0); S.wins = old; return r; })()`), [1, 2, 0]);
  // colour theme: the menu bar takes the Burgundy colours
  await top.evaluate(() => api.setSettings({ uitheme: 'burgundy' })); await wait(1200);
  assert.ok(await top.evaluate(() => document.body.classList.contains('th-burgundy')));
  await top.screenshot({ path: path.join(out, 'app-burgundy.png') });
  await top.evaluate(() => api.setSettings({ uitheme: '' })); await wait(700);
  // the dock is exactly the size of the Windows taskbar: full width, 48 px, on the bottom edge
  const db = await top.locator('.w.dk').boundingBox(); const vw = await top.evaluate(() => [innerWidth, innerHeight]);
  assert.ok(db.height === 48 && Math.abs(db.width - vw[0]) <= 1 && Math.abs(db.y + 48 - vw[1]) <= 1, JSON.stringify(db));
  // dock magnification: the icon under the pointer is the biggest
  const its = top.locator('.w.dk .it:visible'); const n = await its.count(); assert.ok(n >= 3, 'dock icons ' + n);
  const b = await its.nth(1).boundingBox(); let sc = [];
  for (let i = 0; i < 4 && !/scale\(1\.5/.test(sc[1]); i++) { await top.mouse.move(b.x + b.width / 2 + i % 2, b.y + b.height / 2); await top.mouse.move(b.x + b.width / 2 + 1 - i % 2, b.y + b.height / 2); await wait(500); sc = await its.evaluateAll(es => es.map(e => e.style.transform)); } // the dock redraws (a new minute, a new icon) and is flat until the next move
  assert.ok(/scale\(1\.5/.test(sc[1]) && sc.some((s, i) => i !== 1 && /scale\(1\.[0-4]/.test(s)), sc.join(' '));
  await top.screenshot({ path: path.join(out, 'app-dock.png') });
  await top.mouse.move(5, 300);
  if (process.platform === 'win32') { // real windows: Overview shows Notepad as a live picture, the switcher lists it, the Win-key helper starts
    const np = require('child_process').spawn('notepad.exe', [], { detached: true }); await wait(6000);
    assert.ok(await top.evaluate("S.wins.some(w => /notepad/i.test(w.name + w.title))"), 'the dock gets the list of open windows');
    await top.evaluate(() => api.ovOpen('overview')); await wait(2500);
    const wl = await ov.locator('.win').allTextContents(); console.log('overview windows: ' + JSON.stringify(wl));
    assert.ok(wl.some(x => /notepad|editor/i.test(x)), 'Notepad in Overview');
    await ov.screenshot({ path: path.join(out, 'win-overview.png') });
    assert.ok(await ov.locator('.win img.t').count() >= 1, 'a live picture');
    await ov.keyboard.press('Escape'); await wait(500);
    await top.evaluate(() => api.ovOpen('switch')); await wait(1500);
    assert.strictEqual(await ov.evaluate(() => document.body.dataset.m), 'switch'); assert.ok(await ov.locator('.sa').count() >= 1);
    await ov.screenshot({ path: path.join(out, 'win-switch.png') });
    await ov.locator('.sa').first().click(); await wait(500);
    const log = fs.readFileSync(path.join(await app.evaluate(({ app }) => app.getPath('userData')), 'debug.log'), 'utf8'); assert.ok(!/winkey exited/.test(log), 'Win-key helper still running');
    try { np.kill(); } catch {}
  }
  assert.deepStrictEqual(errors, []);
  await app.close(); console.log('app ok, screenshots in ' + out);
})().catch(e => { console.error(e); try { console.log(fs.readFileSync(path.join(cfg, 'Widgdows', 'debug.log'), 'utf8').split('\n').slice(-60).join('\n')); } catch {} process.exit(1); });
