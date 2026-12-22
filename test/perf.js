// xvfb-run node test/perf.js: measures how smooth the real app is (frames, layouts, redrawn nodes, CPU at rest). Prints one JSON line per scene; no pass or fail.
const { _electron } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os');
const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'wdp-')), wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(path.join(cfg, 'Widgdows'), { recursive: true }); fs.copyFileSync(path.join(__dirname, '..', 'assets', 'samples', 'landscape.jpg'), path.join(cfg, 'Widgdows', 'glass.jpg'));
const say = (name, o) => console.log('PERF ' + name.padEnd(16) + JSON.stringify(o));
(async () => {
  const app = await _electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: ['--no-sandbox', path.join(__dirname, '..')], env: { ...process.env, XDG_CONFIG_HOME: cfg, APPDATA: cfg } });
  await wait(4500); const page = q => app.windows().find(p => p.url().includes(q));
  const ed = page('mode=app'); if (await ed.locator('#welcome [data-w="skip"]').count()) await ed.locator('#welcome [data-w="skip"]').click();
  await ed.evaluate("L = STARTERS.liquid(); if (!L.some(w => w.type === 'dock')) L.push(...STARTERS.macsimple().filter(w => w.top)); replaceTaskbar(); render(); save();"); await wait(3500);
  await ed.evaluate(() => { document.querySelector('#tour').style.display = 'none'; });
  const top = page('layer=top'), desk = app.windows().find(p => /index\.html\?d=/.test(p.url()) && !/layer=top|mode=app/.test(p.url())), notch = page('notch.html');
  // runs a scene while counting frames, style/layout work and nodes that were thrown away
  async function scene(name, p, act) {
    const c = await p.context().newCDPSession(p); await c.send('Performance.enable'); const M = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
    await p.evaluate(() => { const P = window.__p = { f: [], gone: 0, on: true }; P.mo = new MutationObserver(l => { for (const m of l) P.gone += [...m.removedNodes].reduce((n, x) => n + 1 + (x.querySelectorAll ? x.querySelectorAll('*').length : 0), 0); }); P.mo.observe(document.body, { childList: true, subtree: true }); let l = 0; const f = t => { if (l) P.f.push(t - l); l = t; if (P.on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const a = await M(), t0 = Date.now(), extra = await act() || {}, ms = Date.now() - t0, b = await M();
    const r = await p.evaluate(() => { const P = window.__p; P.on = false; P.mo.disconnect(); const s = P.f.slice().sort((x, y) => x - y); return { fps: Math.round(1000 * s.length / s.reduce((x, y) => x + y, 0)), p95: Math.round(s[Math.floor(s.length * .95)]), worst: Math.round(s.at(-1)), gone: P.gone }; });
    say(name, { ms, ...r, layouts: b.LayoutCount - a.LayoutCount, styles: b.RecalcStyleCount - a.RecalcStyleCount, busyMs: Math.round((b.TaskDuration - a.TaskDuration) * 1000), ...extra }); await c.detach();
  }
  const cpu = () => app.evaluate(({ app }) => app.getAppMetrics().map(m => [m.type, m.cpu.cumulativeCPUUsage || 0]));
  { const a = await cpu(); await wait(10000); const b = await cpu(), by = {}; b.forEach(([t, v], i) => { by[t] = (by[t] || 0) + v - (a[i] ? a[i][1] : 0); }); say('idle 10 s', { cpuPercent: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, +(v * 10).toFixed(1)])) }); }
  await scene('rest desk', desk, () => wait(5000)); await scene('rest top', top, () => wait(5000));
  const d = await top.locator('.w.dk').boundingBox();
  await scene('dock sweep', top, async () => { for (let i = 0; i < 80; i++) { await top.mouse.move(d.x + d.width * (.25 + .5 * (i % 40) / 40), d.y + d.height / 2); await wait(8); } }); await top.mouse.move(5, 300); await wait(400);
  const open = (sel, pop) => async () => { const r = await top.evaluate(async ([sel, pop]) => { const t = performance.now(); document.querySelector(sel).dispatchEvent(new MouseEvent('click', { bubbles: true })); while (!document.querySelector(pop)) await new Promise(requestAnimationFrame); const seen = performance.now() - t; while (!document.querySelector('.lgb.on') && performance.now() - t < 3000) await new Promise(requestAnimationFrame); return { menuMs: Math.round(seen), glassMs: Math.round(performance.now() - t) }; }, [sel, pop]); await wait(500); return r; };
  await scene('menu open', top, open('.mbar [data-act="mbm:system"]', '#mbm')); await top.locator('.mbar [data-act="mbm:system"]').click(); await wait(400);
  await scene('quick settings', top, open('.mbar [data-act="qs"]', '#qsp')); await top.locator('.mbar [data-act="qs"]').click(); await wait(400);
  if (process.platform === 'win32') say('behind', { ms: await top.evaluate(async () => { const r = []; for (let i = 0; i < 5; i++) { const t = performance.now(); await api.behind(); r.push(Math.round(performance.now() - t)); } return r; }) });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().includes('mode=app')).show()); await wait(500);
  await scene('editor tabs', ed, async () => { const o = {}; for (const k of ['style', 'colors', 'notch', 'start', 'taskbar', 'app', 'presets', 'style']) { o[k] = await ed.evaluate(async k => { const t = performance.now(); document.querySelector(`#rail [data-tab=${k}]`).click(); document.body.offsetWidth; return Math.round(performance.now() - t); }, k); await wait(450); } return { tabMs: o }; });
  await scene('gallery', ed, async () => { const r = await ed.evaluate(async () => { const t = performance.now(); openGallery(); document.body.offsetWidth; const a = performance.now() - t; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { buildMs: Math.round(a), firstFrameMs: Math.round(performance.now() - t) }; }); await wait(800); return r; });
  await scene('gallery scroll', ed, async () => { await ed.mouse.move(600, 500); for (let i = 0; i < 40; i++) { await ed.mouse.wheel(0, 60); await wait(16); } }); await ed.evaluate('closeGallery()'); await wait(300);
  await scene('drag widget', ed, async () => { const b = await ed.locator('#stage .w').first().boundingBox(); await ed.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await ed.mouse.down(); for (let i = 0; i < 60; i++) { await ed.mouse.move(b.x + b.width / 2 + i * 2, b.y + b.height / 2 + i); await wait(8); } await ed.mouse.up(); });
  if (notch) await scene('notch open', notch, async () => { await notch.evaluate(() => { setState('open'); }); await wait(700); await notch.evaluate(() => { setState('hidden'); }); await wait(600); });
  await top.evaluate(() => api.ovOpen('apps')); await wait(2000); const ov = page('overlay.html');
  if (ov) { await scene('apps pages', ov, async () => { for (let i = 0; i < 4; i++) { await ov.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight'); await wait(450); } }); await ov.keyboard.press('Escape'); await wait(600);
    await scene('search open', ov, async () => { const t = Date.now(); await top.evaluate(() => api.ovOpen('search')); await ov.waitForFunction(() => document.body.dataset.m === 'search'); const openMs = Date.now() - t; await wait(200); await ov.keyboard.type('note', { delay: 60 }); await wait(500); return { openMs }; }); await ov.keyboard.press('Escape'); }
  if (process.platform === 'win32') { const t = Date.now(), np = require('child_process').spawn('notepad.exe', [], { detached: true }); while (Date.now() - t < 12000 && !await top.evaluate("S.wins.some(w => /notepad/i.test(w.name + w.title))")) await wait(30); say('app in dock', { ms: Date.now() - t }); try { np.kill(); } catch {} }
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
