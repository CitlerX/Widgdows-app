// xvfb-run node test/app.test.js [shots-dir]: starts the real app with the macOS layout and clicks through the menu bar, dock and overlays
const { _electron } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os');
const out = process.argv[2] || path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-'));
fs.mkdirSync(path.join(cfg, 'Widgdows'), { recursive: true }); fs.copyFileSync(path.join(__dirname, '..', 'assets', 'samples', 'landscape.jpg'), path.join(cfg, 'Widgdows', 'glass.jpg')); // the picture behind the glass
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const app = await _electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: ['--no-sandbox', path.join(__dirname, '..')], colorScheme: null, env: { ...process.env, XDG_CONFIG_HOME: cfg, APPDATA: cfg } });
  const errors = []; app.on('window', p => p.on('pageerror', e => errors.push(p.url().split('/').pop() + ': ' + e.message)));
  await wait(4000); app.windows().forEach(p => p.on('pageerror', e => errors.push(p.url().split('/').pop() + ': ' + e.message)));
  const page = q => app.windows().find(p => p.url().includes(q));
  const ed = page('mode=app'); await ed.screenshot({ path: path.join(out, 'ed-welcome.png') }); await ed.locator('#welcome [data-w="widgdows"]').click(); await wait(2500);
  const top = page('layer=top'); assert.ok(top, 'top layer');
  assert.strictEqual(await top.evaluate(() => getComputedStyle(document.body).position), 'static', 'the desktop layer body keeps its size (no stray class styles)');
  await top.waitForSelector('.mbar', { timeout: 10000 }); await top.screenshot({ path: path.join(out, 'app-top.png') });
  if (process.platform === 'win32') { // Windows really leaves our own window out of the picture taken for the glass
    const px = await top.evaluate(async () => { const m = document.createElement('div'); m.style.cssText = 'position:fixed;left:100px;top:200px;width:300px;height:300px;background:#f0f;z-index:99'; document.body.append(m); await new Promise(r => setTimeout(r, 600));
      const s = await api.behind(); m.remove(); if (!s) return null; const i = new Image(); i.src = s.u; await i.decode(); const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const g = c.getContext('2d'); g.drawImage(i, 0, 0, s.w, s.h); return [...g.getImageData(250 + s.x, 350 + s.y, 1, 1).data, s.w, innerWidth]; });
    console.log('behind: ' + JSON.stringify(px)); assert.ok(px, 'a picture of what is behind'); assert.ok(!(px[0] > 200 && px[1] < 60 && px[2] > 200), 'our own window is in the picture'); assert.strictEqual(px[4], px[5]);
  }
  const bar = k => top.locator(`.mbar [data-pop="${k}"]`), pop = top.locator('.pop'), mi = x => pop.locator('.mi', { hasText: x });
  assert.deepStrictEqual(await top.locator('.mbar .ml .mh').allTextContents(), ['', 'Desktop', 'Window', 'Go']);
  // system menu: opens on the press, asks again before shutting down, closes; one press-drag-release picks too
  await bar('system').click(); const items = await pop.locator('.mi').allTextContents(); assert.ok(items.some(x => x.includes('Lock')) && items.some(x => x.startsWith('Shut down')), items.join('|'));
  await wait(400); await top.screenshot({ path: path.join(out, 'app-menu.png') });
  await mi('Shut down').click(); assert.ok(await mi('Click again').count() === 1); await bar('window').hover(); assert.ok(await mi('Overview').count() === 1, 'pointing at the next title moves the menu');
  await bar('window').click(); await wait(400); assert.strictEqual(await pop.count(), 0, 'closed');
  // Control Center: Wi-Fi, Bluetooth, Focus, dark mode, sound and light in one place
  await bar('cc').click(); await wait(500); assert.ok(await pop.locator('[data-q="view:snd"]').count()); await top.screenshot({ path: path.join(out, 'app-controls.png') });
  await bar('cc').click(); await wait(400); assert.strictEqual(await pop.count(), 0);
  // the menu redraw keeps its elements: nothing is thrown away while the bar stands still
  assert.ok(await top.evaluate(async () => { let n = 0; const o = new MutationObserver(l => l.forEach(m => { n += m.removedNodes.length; })); o.observe(document.body, { childList: true, subtree: true }); await new Promise(r => setTimeout(r, 3000)); o.disconnect(); return n; }) < 12, 'the bar and the dock are redrawn in place');
  // Window menu → Overview opens the overlay window
  await bar('window').click(); await mi('Overview').click(); for (let i = 0; i < 20 && !(page('overlay.html') && await page('overlay.html').evaluate(() => document.body.dataset.m)); i++) await wait(300);
  const ov = page('overlay.html'); assert.ok(ov, 'overlay window');
  assert.strictEqual(await ov.evaluate(() => document.body.dataset.m), 'overview');
  assert.ok(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => w.getTitle() === 'Widgdows Overlay' && w.isVisible())));
  await ov.screenshot({ path: path.join(out, 'app-overview.png') });
  await ov.keyboard.press('Escape'); await wait(500);
  assert.ok(!(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => w.getTitle() === 'Widgdows Overlay' && w.isVisible()))), 'Esc closes Overview');
  // Apps is a panel above the dock, Search a field in the middle: neither covers the screen
  const size = () => app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows().find(w => w.getTitle() === 'Widgdows Overlay').getBounds(); return [b.width, b.height]; }), sw = await top.evaluate(() => innerWidth), sh = await top.evaluate(() => innerHeight);
  await top.evaluate(() => api.ovOpen('apps')); await wait(1200); assert.strictEqual(await ov.evaluate(() => document.body.dataset.m), 'apps'); let z = await size(); assert.ok(z[0] < sw && z[1] < sh, 'apps ' + z); await ov.screenshot({ path: path.join(out, 'app-apps.png') });
  await top.evaluate(() => api.ovOpen('search')); await wait(1200); assert.strictEqual(await ov.evaluate(() => document.body.dataset.m), 'search'); z = await size(); assert.ok(z[0] < sw && z[1] < sh, 'search ' + z);
  await ov.keyboard.type('7*6'); await wait(300); assert.ok((await ov.locator('.row.sel').textContent()).includes('42'));
  await ov.screenshot({ path: path.join(out, 'app-search.png') });
  await ov.keyboard.press('Escape'); await wait(400);
  // the window shows the desktop only. Widgets and layouts slide up; real clicks and drags, not calls
  const num = () => ed.evaluate('L.length'), n0 = await num(), at = async s => { const b = await ed.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }; assert.ok(!await ed.locator('#side').isVisible(), 'no sidebar in the app');
  await ed.locator('#seg [data-tab="widgets"]').click(); await wait(900); await ed.locator('.wgi[data-i="1"]').click(); await wait(300); assert.strictEqual(await num(), n0 + 1, 'a click adds a widget');
  const drag = async (x, y) => { const [a, b] = await at('.wgi[data-i="0"] .wgb'); await ed.mouse.move(a, b); await ed.mouse.down(); await ed.mouse.move(x, y, { steps: 8 }); await wait(400); await ed.mouse.up(); await wait(500); }, [mx, my] = await at('#screen');
  await drag(mx, my); assert.strictEqual(await num(), n0 + 2, 'a dragged card lands on the desktop'); assert.ok(Math.abs(await ed.evaluate('L.at(-1).x + L.at(-1).w / 2 - SW / 2')) < 30, 'where it was dropped');
  await drag(5, my); assert.strictEqual(await num(), n0 + 2, 'dropped beside the desktop: nothing'); await ed.screenshot({ path: path.join(out, 'ed-widgets.png') });
  await ed.locator('#seg [data-tab="presets"]').click(); await wait(900); await ed.locator('.wgi[data-ls="bento"]').hover(); await wait(500); assert.strictEqual(await ed.locator('#screen .big').count(), 1, 'pointing at a layout shows it'); assert.strictEqual(await num(), n0 + 2, 'and changes nothing');
  await ed.screenshot({ path: path.join(out, 'ed-layouts.png') }); await ed.keyboard.press('Escape'); await wait(700); assert.strictEqual(await ed.locator('#screen .big').count(), 0);
  await ed.locator('#stage .w:not(.dk)').last().evaluate(() => setSel([L.at(-1).id])); await wait(500); assert.ok(await ed.locator('.insp').isVisible(), 'the settings of the widget slide in'); await ed.screenshot({ path: path.join(out, 'ed-desktop.png') });
  await ed.locator('#del').click(); await ed.evaluate('setSel([L.at(-1).id])'); await ed.locator('#del').click(); await wait(500); assert.strictEqual(await num(), n0); assert.ok(!await ed.locator('.insp').isVisible());
  // the settings have their own window, every page opens, and a change there reaches the app and back
  await ed.locator('#gear').click(); let set; for (let i = 0; i < 20 && !(set = page('set=')); i++) await wait(300); await set.waitForSelector('#nav .on'); await wait(800); set.on('pageerror', e => errors.push('settings: ' + e.message));
  for (const k of await set.locator('#nav [data-tab]').evaluateAll(b => b.map(x => x.dataset.tab))) { await set.locator(`#nav [data-tab="${k}"]`).click(); assert.strictEqual(await set.locator('#nav .on').getAttribute('data-tab'), k); assert.ok((await set.locator('#page').textContent()).trim(), k); }
  await set.locator('#nav [data-tab="looks"]').click(); await set.locator('[data-acc="green"]').click(); await wait(400); const acc = () => ed.evaluate("document.documentElement.style.getPropertyValue('--acc')"); assert.strictEqual(await acc(), await set.evaluate("document.documentElement.style.getPropertyValue('--acc')")); const green = await acc(); await set.locator('[data-acc="auto"]').click(); await wait(400); assert.notStrictEqual(await acc(), green, 'the colour follows the setting');
  await set.screenshot({ path: path.join(out, 'ed-settings.png') });
  await set.locator('#nav [data-tab="bar"]').click(); const dk = set.locator('#page [data-b="dock"]'), has = () => ed.evaluate("L.some(w => w.type === 'dock')"); await dk.click(); await wait(900); assert.ok(!await has(), 'the dock is off in the app too'); await dk.click(); await wait(900); assert.ok(await has());
  await ed.evaluate('setSel([L[1].id]); delSel()'); await wait(900); assert.strictEqual(await set.evaluate('L.length'), await num(), 'the settings know the new layout'); await set.evaluate("api.winCtl('close')").catch(() => {}); await wait(500); assert.ok(!page('set='), 'closed for real');
  // a layout from 0.21 moves to the new look once, is kept, and one click brings it back
  await ed.evaluate("(async () => { window.keepL = L; L = [mk('dock', 100, 700), mk('notes', 60, 60), mk('clock', 400, 60)]; L[1].o.text = 'mine'; render(); save(); SET.design = 0; await newDesign(); })()"); await wait(600);
  assert.deepStrictEqual(await ed.evaluate("[L.some(w => w.type === 'menubar'), L.find(w => w.type === 'notes').o.text, UP.at(-1).layout.length, SW === screen.width || SW > innerWidth]"), [true, 'mine', 3, true]);
  await ed.locator('#toast button').click(); await wait(300); assert.strictEqual(await ed.evaluate('L.length'), 3); await ed.evaluate('useLayout(keepL)'); await wait(1500);
  // the ready-made 0.22 layout gets the 0.24 one, with the old one kept; a layout of your own only gets the smaller dock
  const grid = ks => ed.evaluate("(async ks => { drop(L); L = [mk('menubar', 0, 0), ...ks.map((k, i) => mk(k, 60 + i * 200, 60)), mk('dock', 100, 700)]; L.at(-1).h = 64; render(); save(); const n = UP.length; SET.design = 1; await newDesign(); return [L.some(w => w.type === 'macworld'), L.find(w => w.type === 'dock').h, UP.length - n, SET.design]; })(" + JSON.stringify(ks) + ")");
  assert.deepStrictEqual(await grid(['macclock', 'macweather', 'maccal', 'player']), [true, 48, 1, 2]); assert.deepStrictEqual(await grid(['macclock', 'notes']), [false, 48, 0, 2]); await ed.evaluate("document.querySelector('#toast').classList.remove('on'); useLayout(keepL)"); await wait(1500);
  // face and canvas widgets on the desktop; the canvas code runs in its sandbox
  await ed.evaluate("L.push(mk('face', 120, 140), mk('canvas', 400, 140), mk('watch', 700, 140)); render(); save();"); await wait(2500);
  const desk = app.windows().find(p => /index\.html\?d=/.test(p.url()) && !p.url().includes('layer=top') && !p.url().includes('mode=app'));
  await desk.waitForSelector('.w .face', { timeout: 8000 }); assert.strictEqual(await desk.locator('.w .face .feye circle').count(), 64);
  assert.strictEqual(await desk.locator('.w .wch .ly').count(), 4); // watch: case, dial, hands, glass
  const cf = desk.frames().find(f => f.url().endsWith('canvas.html')); assert.ok(cf, 'canvas frame'); await wait(800);
  assert.deepStrictEqual(await cf.evaluate('[typeof render, err]'), ['function', ''], 'canvas code runs');
  assert.strictEqual(await cf.evaluate('typeof api'), 'undefined', 'no Widgdows api in the sandbox');
  await desk.screenshot({ path: path.join(out, 'app-face-canvas.png') });
  // a click on a desktop widget and a new dock order both save without deleting the other layer's widgets, and the editor takes them over
  const kinds = async () => { const l = (await ed.evaluate('api.load(Q.d)')).widgets; return { types: l.map(w => w.type).sort().join(), l }; };
  await ed.evaluate("L.push(mk('todo', 120, 420)); render(); save();"); await wait(1200); const was = await kinds();
  await desk.evaluate("L.find(w => w.type === 'todo').o.items = 'x done'; save();"); await wait(900);
  await top.evaluate("L.find(w => w.type === 'dock').o.items.reverse(); save();"); await wait(900); const now = await kinds();
  assert.strictEqual(now.types, was.types, 'no widget lost by a save from the desktop'); assert.strictEqual(now.l.find(w => w.type === 'todo').o.items, 'x done');
  assert.strictEqual(await ed.evaluate("L.find(w => w.type === 'todo').o.items"), 'x done', 'the editor has the change too');
  await top.evaluate("L.find(w => w.type === 'dock').o.items.reverse(); save();"); await wait(900);
  // battery ring in whole percent, file names with ' and #, and which open window belongs to a pinned Store app
  assert.deepStrictEqual(await ed.evaluate("[(S.bat = { level: .85 }, EXTRA_TYPES.macbatt.html().includes('85%')), fileUrl(\"C:\\\\it's #1.jpg\")]"), [true, 'file:///C:/it%27s%20%231.jpg']);
  assert.deepStrictEqual(await ed.evaluate(`(() => { const old = S.wins; S.wins = [{ hwnd: 1, name: 'ApplicationFrameHost', title: 'Calculator', path: 'C:\\\\Windows\\\\System32\\\\ApplicationFrameHost.exe' }, { hwnd: 2, name: 'Notepad', title: 'a.txt', path: 'C:\\\\Program Files\\\\WindowsApps\\\\Microsoft.WindowsNotepad_11.2_x64__8wekyb3d8bbwe\\\\Notepad\\\\Notepad.exe' }];
    const r = [['Calculator', 'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App'], ['Notepad', 'Microsoft.WindowsNotepad_8wekyb3d8bbwe!App'], ['Photos', 'Microsoft.Windows.Photos_8wekyb3d8bbwe!App']].map(([name, uwp]) => (uwpWin({ name, uwp }) || {}).hwnd || 0); S.wins = old; return r; })()`), [1, 2, 0]);
  // light and dark follow the setting, also in the menu bar
  const tx = () => top.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tx').trim()), modes = []; for (const m of ['light', 'dark']) { await ed.evaluate(m => setS('mode', m), m); await wait(900); modes.push(await tx()); } assert.notStrictEqual(modes[0], modes[1], 'light and dark differ: ' + modes);
  const db = await top.locator('.w.dk').boundingBox(); assert.ok(db.y + db.height <= sh && Math.abs(db.x + db.width / 2 - sw / 2) < 2, 'the dock floats in the middle ' + JSON.stringify(db));
  // dock magnification: the icon under the pointer is the biggest
  const its = top.locator('.w.dk .ii:visible'); const n = await its.count(); assert.ok(n >= 3, 'dock icons ' + n);
  const b = await its.nth(1).boundingBox(); let sc = [];
  for (let i = 0; i < 4 && !/scale\(1\.5/.test(sc[1]); i++) { await top.mouse.move(b.x + b.width / 2 + i % 2, b.y + b.height / 2); await top.mouse.move(b.x + b.width / 2 + 1 - i % 2, b.y + b.height / 2); await wait(500); sc = await its.evaluateAll(es => es.map(e => e.style.transform)); } // the dock redraws (a new minute, a new icon) and is flat until the next move
  assert.ok(/scale\(1\.5/.test(sc[1]) && sc.some((s, i) => i !== 1 && /scale\(1\.[0-4]/.test(s)), sc.join(' '));
  await top.screenshot({ path: path.join(out, 'app-dock.png') });
  // the dock's own shape rises over the grown icons, and is a plain rounded bar again afterwards
  const shape = () => top.locator('.w.dk .plate path').getAttribute('d'), grown = await shape(); await top.mouse.move(5, 300); await wait(900); const flat = await shape(); assert.notStrictEqual(grown, flat, 'the shape follows the icons');
  await ed.evaluate("setS('mac_zoom', 0)"); await wait(500); await top.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await top.mouse.move(b.x + b.width / 2 + 1, b.y + b.height / 2); await wait(400); assert.strictEqual(await shape(), flat, 'no zoom, no new shape'); await ed.evaluate("setS('mac_zoom', 50)"); await top.mouse.move(5, 300); await wait(400);
  // Downloads fans out; the menu of an app has a submenu above the dock; an app can be given a name
  await top.locator('.dk .it[data-k="downloads"]').click(); await wait(1200); assert.ok(await top.locator('.fi').count() >= 1, 'the fan'); await top.screenshot({ path: path.join(out, 'app-fan.png') }); await top.evaluate('popClose()'); await wait(300);
  const it = top.locator('.dk .it[data-name="File Explorer"], .dk .it[data-name="Stifinder"]').first(); await it.click({ button: 'right' }); await wait(400); await top.locator('.pop.menu .mi:has(.ar)').hover(); await wait(500); const sb = top.locator('.pop.menu').nth(1), sr = await sb.boundingBox(), d2 = await top.locator('.w.dk').boundingBox();
  assert.ok(sr.y + sr.height <= d2.y + 2, 'the submenu stays above the dock'); await top.screenshot({ path: path.join(out, 'app-submenu.png') });
  const ren = await ed.evaluate("t('cx.rename')"); await sb.locator('.mi', { hasText: ren }).click(); await wait(500); await top.locator('.rnm input').fill('Files'); await top.locator('.rnm input').press('Enter'); await wait(900); assert.strictEqual(await top.locator('.dk .it[data-name="Files"]').count(), 1, 'renamed'); assert.strictEqual(await top.locator('.pop').count(), 0);
  if (process.platform === 'win32') { let kb; for (let i = 0; i < 20 && !(kb = await top.evaluate('S.kb')); i++) await wait(300); console.log('keyboard: ' + kb); assert.match(kb || '', /^[A-Z]{2,3}$/, 'the keyboard language'); }
  if (process.platform === 'win32') { // real windows: Overview shows Notepad as a live picture, the switcher lists it, the Win-key helper starts
    const np = require('child_process').spawn('notepad.exe', [], { detached: true }); await wait(6000);
    assert.ok(await top.evaluate("S.wins.some(w => /notepad/i.test(w.name + w.title))"), 'the dock gets the list of open windows');
    const ic = await top.evaluate(async () => { const i = new Image(); i.src = await api.icon('C:\\Windows\\explorer.exe'); await i.decode(); return i.width; }); assert.ok(ic >= 96, 'sharp icons: ' + ic);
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
