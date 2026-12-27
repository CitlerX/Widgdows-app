// Windows only: start Widgdows with an island + dock layout and music "playing", and check the real screen does not go black
// and a normal app (Notepad) can still be clicked. Prints the screen brightness at each step.
const { _electron } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert'), cp = require('child_process');
const out = process.argv[2] || 'shots', wait = ms => new Promise(r => setTimeout(r, ms)); fs.mkdirSync(out, { recursive: true });
const bright = n => +cp.execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'screen.ps1'), path.resolve(out, n + '.png')]).toString().trim();
(async () => {
  const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'wdb-'));
  const b0 = bright('os-before'); console.log('screen before Widgdows: ' + b0);
  const app = await _electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: [path.join(__dirname, '..')], env: { ...process.env, APPDATA: cfg } });
  await wait(4000);
  const ed = app.windows().find(p => p.url().includes('mode=app')); if (await ed.locator('#welcome [data-w="empty"]').count()) await ed.locator('#welcome [data-w="empty"]').click(); // Windows keeps one data folder for all the tests
  await ed.evaluate("L = [mk('island', 300, 12), mk('player', 300, 200), mk('clock', 700, 200), mk('dock', 200, 600)]; render(); save(); api.setSettings({ glass: 'acrylic' });");
  await wait(3000); await ed.evaluate('api.hideEditor ? api.hideEditor() : 0').catch(() => {});
  const b1 = bright('os-idle'); console.log('screen with Widgdows: ' + b1);
  for (const p of app.windows()) await p.evaluate(() => { if (typeof S !== 'undefined') S.media = { title: 'Song', artist: 'Band', playing: true, dur: 200, pos: 5, at: Date.now() }; }).catch(() => {});
  await wait(6000);
  const b2 = bright('os-music'); console.log('screen with music playing: ' + b2);
  const np = cp.spawn('notepad.exe', [], { detached: true }); await wait(4000);
  const b3 = bright('os-notepad'); console.log('screen with Notepad: ' + b3);
  try { const ud = await app.evaluate(({ app }) => app.getPath('userData')); console.log(fs.readFileSync(path.join(ud, 'debug.log'), 'utf8').split('\n').slice(-25).join('\n')); } catch (e) { console.log('no log: ' + e.message); }
  try { np.kill(); } catch {}
  await app.close();
  if (b0 > 25) for (const [k, v] of [['idle', b1], ['music', b2]]) assert.ok(v > b0 * 0.4, `screen went dark (${k}): ${v} vs ${b0} before`);
  assert.ok(b3 > b2 + 8, `Notepad (white) did not show on top: ${b3} vs ${b2}`);
  console.log('black-screen check ok');
})().catch(e => { console.error(e); process.exit(1); });
