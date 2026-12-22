// xvfb-run node test/overlay.test.js [shots-dir]: draws each overlay, checks the clicks and keys, saves screenshots
const { _electron } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs');
const out = process.argv[2] || path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const apps = 'Calculator,Discord,Spotify,Steam,Google Chrome,Firefox,Visual Studio Code,Notepad,Paint,Word,Excel,PowerPoint,Outlook,Teams,Terminal,Photos,Clock,Mail,Maps,Camera,Settings,Store,Xbox,OBS Studio,GIMP,Blender,VLC,7-Zip,Audacity,Krita,Obsidian,Notion,Zoom,Slack,WhatsApp,Telegram,Epic Games,Battle.net,Claude,Widgdows'.split(',').map((n, i) => ({ name: n, path: i === 5 ? 'C:\\none.lnk' : 'C:\\apps\\' + n + '.lnk' }));
const pic = (c) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="${c}"/><rect y="0" width="480" height="26" fill="#0003"/><text x="20" y="160" font-size="40" fill="#fff">window</text></svg>`);
const wins = [['Discord', '#5865f2', 1.6], ['Spotify', '#1db954', 1.78], ['Chrome', '#e8eaed', 1.5], ['Notepad', '#fff', 1.2], ['Explorer', '#2b2b2b', 1.4]].map(([n, c, ar], i) => ({ hwnd: String(100 + i), name: n.toLowerCase(), title: n + ' – something', path: 'C:\\apps\\' + n + '.exe', thumb: i === 4 ? '' : pic(c), ar, min: i === 4 }));
(async () => {
  const app = await _electron.launch({ colorScheme: process.env.CS || 'dark', executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: ['--no-sandbox', path.join(__dirname, 'ovharness.js')] });
  const page = await app.firstWindow(); await page.waitForLoadState('load'); await page.waitForTimeout(400);
  const size = { apps: [800, 600], search: [720, 560], switch: [5 * 88 + 112, 216], overview: [1440, 900] }; // as main.js does it (ovBounds)
  const send = async d => { await app.evaluate(({}, [w, h]) => global.win.setContentSize(w, h), size[d.mode]); await page.waitForTimeout(150); await app.evaluate(({}, d) => global.win.webContents.send('ov-open', d), { sw: 1440, sh: 900, x: (1440 - size[d.mode][0]) / 2, y: 0, ...d }); await page.waitForFunction(m => document.body.dataset.m === m, d.mode); };
  const acts = () => app.evaluate(() => global.acts.splice(0));
  const shot = async n => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(out, n + '.png'), omitBackground: true }); };
  // Overview: the windows keep their shapes, none lies over another, and all are on the screen
  const real = wins.map((w, i) => ({ ...w, rect: { x: 60 + 180 * i, y: 40 + 70 * (i % 3), w: 700, h: Math.round(700 / w.ar) } }));
  await send({ mode: 'overview', wins: real, lang: 'en', top: 28, bottom: 72 }); assert.strictEqual(await page.locator('.win').count(), 5);
  assert.ok(await page.evaluate(() => document.querySelector('.win').getAnimations()[0].playState === 'running'), 'windows fly from where they really are'); await shot('overview');
  const box = await page.evaluate(() => D.at); box.forEach((a, i) => { assert.ok(a.x >= 0 && a.y >= 28 && a.x + a.w <= 1440 && a.y + a.h <= 900 - 72, JSON.stringify(a)); box.slice(i + 1).forEach(b => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'overlap')); });
  await page.locator('.win').nth(1).click(); assert.deepStrictEqual(await acts(), [{ k: 'focus', hwnd: '101' }]);
  await page.locator('.win').nth(0).hover(); await page.locator('.win .x').first().click(); assert.deepStrictEqual(await acts(), [{ k: 'close', hwnd: '100' }]); assert.strictEqual(await page.locator('.win').count(), 4);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [{ k: 'focus', hwnd: '101' }]);
  await page.mouse.click(5, 5); assert.deepStrictEqual(await acts(), [{ k: 'hide' }]);
  await app.evaluate(() => global.win.webContents.send('ov-close')); await page.waitForTimeout(500); assert.strictEqual(await page.evaluate(() => document.body.dataset.m + document.querySelector('#ovg').innerHTML), '', 'empty before the window hides');
  await send({ mode: 'overview', wins: [], lang: 'da' }); assert.strictEqual(await page.locator('#ovn').textContent(), 'Ingen åbne vinduer');
  // Apps: a panel with groups, a search field and arrow keys
  const groups = [{ key: 'pinned', name: '', apps: apps.slice(0, 8) }, { name: 'Office', apps: apps.slice(9, 13) }];
  await send({ mode: 'apps', apps, groups, lang: 'en' }); await shot('apps'); assert.strictEqual(await page.locator('.app').count(), apps.length + 8); assert.deepStrictEqual(await page.locator('.chip').allTextContents(), ['All', 'Pinned', 'Office']);
  await page.locator('.chip', { hasText: 'Office' }).click(); assert.strictEqual(await page.locator('.app').count(), 4);
  await page.locator('.app').first().click({ button: 'right' }); await page.locator('.menu .mi', { hasText: 'Pin in Apps' }).click(); assert.strictEqual(await page.evaluate(() => D.groups[0].apps.length), 9);
  await page.keyboard.type('spo'); assert.strictEqual(await page.locator('.app').count(), 1); await shot('apps-filter'); await page.keyboard.press('Enter'); assert.deepStrictEqual((await acts())[0].it.name, 'Spotify');
  await page.locator('#lpq').fill(''); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); assert.strictEqual(await page.locator('.app.sel').getAttribute('data-a'), '7'); // straight down
  await page.keyboard.press('Escape'); assert.deepStrictEqual(await acts(), [{ k: 'hide' }]);
  // Search: sums, apps, actions, settings pages, files, the web
  const rows = () => page.locator('.row').allTextContents(), look = async q => { await send({ mode: 'search', apps, lang: 'en' }); await page.keyboard.type(q); await page.waitForTimeout(350); };
  await look('12*4'); await shot('search-calc'); assert.ok((await page.locator('.row.sel').textContent()).includes('48')); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [{ k: 'copy', t: '48' }]);
  await look('st'); await shot('search'); const r = await rows(); assert.ok(/^(Steam|Store)/.test(r[0]), r[0]); assert.ok(r.some(x => x.includes('st notes.txt'))); assert.ok(r.at(-1).includes('Search the web'));
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [{ k: 'web', q: 'st' }]);
  await look('bluet'); assert.ok((await rows())[0].startsWith('Bluetooth')); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [{ k: 'settings', p: 'pc.bt' }]);
  await look('shut down'); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [], 'shutting down asks first'); assert.ok((await rows())[0].includes('Click again')); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [{ k: 'power', a: 'shutdown' }]);
  // App switcher
  await send({ mode: 'switch', wins, sel: 1, lang: 'en' }); await shot('switch'); const at = () => page.evaluate(() => [document.querySelector('#sws').style.transform, document.querySelector('#swn').textContent]);
  assert.deepStrictEqual(await at(), ['translateX(88px)', 'Spotify']); await app.evaluate(() => global.win.webContents.send('ov-sel', 3)); await page.waitForTimeout(100); assert.deepStrictEqual(await at(), ['translateX(264px)', 'Notepad']);
  await page.locator('.sa').nth(2).click(); assert.deepStrictEqual(await acts(), [{ k: 'sel', i: 2 }]);
  await app.close(); console.log('overlay ok, screenshots in ' + out);
})().catch(async e => { console.error(e); process.exit(1); });
