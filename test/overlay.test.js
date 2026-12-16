// xvfb-run node test/overlay.test.js [shots-dir]: draws each overlay, checks the clicks and keys, saves screenshots
const { _electron } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs');
const out = process.argv[2] || path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const apps = 'Calculator,Discord,Spotify,Steam,Google Chrome,Firefox,Visual Studio Code,Notepad,Paint,Word,Excel,PowerPoint,Outlook,Teams,Terminal,Photos,Clock,Mail,Maps,Camera,Settings,Store,Xbox,OBS Studio,GIMP,Blender,VLC,7-Zip,Audacity,Krita,Obsidian,Notion,Zoom,Slack,WhatsApp,Telegram,Epic Games,Battle.net,Claude,Widgdows'.split(',').map((n, i) => ({ name: n, path: i === 5 ? 'C:\\none.lnk' : 'C:\\apps\\' + n + '.lnk' }));
const pic = (c) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="${c}"/><rect y="0" width="480" height="26" fill="#0003"/><text x="20" y="160" font-size="40" fill="#fff">window</text></svg>`);
const wins = [['Discord', '#5865f2', 1.6], ['Spotify', '#1db954', 1.78], ['Chrome', '#e8eaed', 1.5], ['Notepad', '#fff', 1.2], ['Explorer', '#2b2b2b', 1.4]].map(([n, c, ar], i) => ({ hwnd: String(100 + i), name: n.toLowerCase(), title: n + ' – something', path: 'C:\\apps\\' + n + '.exe', thumb: i === 4 ? '' : pic(c), ar, min: i === 4 }));
(async () => {
  const app = await _electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: ['--no-sandbox', path.join(__dirname, 'ovharness.js')] });
  const page = await app.firstWindow(); await page.waitForLoadState('load'); await page.waitForTimeout(400);
  const send = d => app.evaluate(({}, d) => global.win.webContents.send('ov-open', d), d);
  const acts = () => app.evaluate(() => global.acts.splice(0));
  const shot = async n => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(out, n + '.png') }); };
  // Overview
  await send({ mode: 'overview', wins, lang: 'en' }); await shot('overview');
  assert.strictEqual(await page.locator('.win').count(), 5);
  await page.locator('.win').nth(1).click(); assert.deepStrictEqual(await acts(), [{ k: 'focus', hwnd: '101' }]);
  await page.locator('.win').nth(0).hover(); await page.locator('.win .x').first().click(); assert.deepStrictEqual(await acts(), [{ k: 'close', hwnd: '100' }]);
  assert.strictEqual(await page.locator('.win').count(), 4);
  await page.mouse.click(5, 5); assert.deepStrictEqual(await acts(), [{ k: 'hide' }]);
  await send({ mode: 'overview', wins: [], lang: 'da' }); assert.ok(await page.locator('#ovn').isVisible()); assert.strictEqual(await page.locator('#ovn').textContent(), 'Ingen åbne vinduer');
  // motion: windows fly in from where they really are, and back on close
  await send({ mode: 'overview', wins: wins.map((w, i) => ({ ...w, rect: { x: 40 * i, y: 30 * i, w: 900, h: 600 } })), lang: 'en' });
  assert.ok(await page.evaluate(() => document.querySelector('.win .pic').getAnimations().length === 1), 'fly-in');
  await page.waitForTimeout(150); await page.screenshot({ path: path.join(out, 'overview-flying.png') }); await page.waitForTimeout(400);
  await app.evaluate(() => global.win.webContents.send('ov-close')); await page.waitForTimeout(120);
  assert.ok(await page.evaluate(() => document.querySelector('.win .pic').getAnimations().length >= 1), 'fly-back');
  await page.waitForTimeout(300); assert.strictEqual(await page.evaluate(() => document.body.dataset.m), '');
  // Apps
  await send({ mode: 'apps', apps, lang: 'en' }); await shot('apps');
  assert.strictEqual(await page.locator('.app').count(), 28); assert.strictEqual(await page.locator('#lpd i').count(), 2);
  await page.keyboard.press('ArrowRight'); assert.strictEqual(await page.locator('.app').count(), 12);
  await page.keyboard.type('spo'); assert.strictEqual(await page.locator('.app').count(), 1); await shot('apps-filter');
  await page.keyboard.press('Enter'); assert.deepStrictEqual((await acts())[0].it.name, 'Spotify');
  await page.locator('#lpq').fill(''); await page.keyboard.press('Escape'); assert.deepStrictEqual(await acts(), [{ k: 'hide' }]);
  // Search
  await send({ mode: 'search', apps, lang: 'en' }); await page.waitForTimeout(150); await page.keyboard.type('12*4'); await shot('search-calc');
  assert.ok((await page.locator('.row.sel').textContent()).includes('48')); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [{ k: 'copy', t: '48' }]);
  await send({ mode: 'search', apps, lang: 'en' }); await page.waitForTimeout(150); await page.keyboard.type('st'); await page.waitForTimeout(400); await shot('search');
  const rows = await page.locator('.row').allTextContents(); assert.ok(rows[0].startsWith('Steam') || rows[0].startsWith('Store'), rows[0]); assert.ok(rows.some(r => r.includes('st notes.txt'))); assert.ok(rows.at(-1).includes('Search the web'));
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); assert.deepStrictEqual(await acts(), [{ k: 'web', q: 'st' }]);
  // App switcher
  await send({ mode: 'switch', wins, sel: 1 }); await shot('switch');
  assert.strictEqual(await page.locator('.sa.sel').getAttribute('data-s'), '1');
  await app.evaluate(() => global.win.webContents.send('ov-sel', 3)); await page.waitForTimeout(100); assert.strictEqual(await page.locator('.sa.sel').getAttribute('data-s'), '3');
  await page.locator('.sa').nth(2).click(); assert.deepStrictEqual(await acts(), [{ k: 'sel', i: 2 }]);
  await app.close(); console.log('overlay ok, screenshots in ' + out);
})().catch(async e => { console.error(e); process.exit(1); });
