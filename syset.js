/* Windows settings that the Widgdows Settings window can change directly (main process).
   Only fixed commands with checked values are run; nothing needs admin rights. */
const { execFile } = require('child_process');
module.exports = function register({ ipcMain, app, fs, path, psArgs, log = () => {} }) {
  const WIN = process.platform === 'win32';
  const run = (cmd, args, ms = 8000) => new Promise(res => execFile(cmd, args, { windowsHide: true, timeout: ms, maxBuffer: 4e6 }, (e, o) => res(String(o || ''))));
  const ps = args => run('powershell', psArgs('sys.ps1', ...args), 20000).then(o => { const l = o.trim().split(/\r?\n/).filter(x => x.startsWith('{')).pop(); try { return JSON.parse(l); } catch { log('sys.ps1: ' + o.trim().slice(0, 200)); return null; } });
  const REG = { push: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications', cam: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\webcam',
    mic: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\microphone', loc: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\location',
    pers: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', adv: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' };
  const regGet = async (key, name) => { const o = await run('reg', ['query', key, '/v', name], 4000); const m = new RegExp(name + '\\s+REG_\\w+\\s+(\\S+)', 'i').exec(o); return m ? m[1] : null; };
  const regSet = (key, name, type, v) => run('reg', ['add', key, '/v', name, '/t', type, '/d', String(v), '/f'], 4000);
  const hexes = o => (o.match(/0x[0-9a-f]+/gi) || []).map(h => parseInt(h, 16));

  async function wifi() {
    const [i, n, p] = await Promise.all([run('netsh', ['wlan', 'show', 'interfaces']), run('netsh', ['wlan', 'show', 'networks']), run('netsh', ['wlan', 'show', 'profiles'])]);
    const ssid = (/^\s*SSID\s*:\s*(.+)$/m.exec(i) || [])[1] || '', sig = (/:\s*(\d+)\s*%/.exec(i) || [])[1] || '';
    const nets = [...new Set([...n.matchAll(/^SSID \d+\s*:\s*(.*)$/gm)].map(m => m[1].trim()).filter(Boolean))];
    const profiles = [...p.matchAll(/^\s+[^:\r\n]+:\s(.+)$/gm)].map(m => m[1].trim()).filter(x => x && !/^<.*>$/.test(x));
    return { ssid: ssid.trim(), signal: +sig || 0, nets: nets.slice(0, 25), known: [...new Set(profiles)] };
  }
  async function power() {
    const l = await run('powercfg', ['/list']);
    const plans = [...l.matchAll(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s+\(([^)]+)\)\s*(\*)?/gi)].map(m => ({ id: m[1], name: m[2], on: !!m[3] }));
    const vid = hexes(await run('powercfg', ['/query', 'SCHEME_CURRENT', 'SUB_VIDEO', 'VIDEOIDLE'])), slp = hexes(await run('powercfg', ['/query', 'SCHEME_CURRENT', 'SUB_SLEEP', 'STANDBYIDLE']));
    return { plans, screen: vid.length >= 2 ? vid[vid.length - 2] : null, sleep: slp.length >= 2 ? slp[slp.length - 2] : null };
  }
  async function privacy() {
    const g = async k => (await regGet(REG[k], 'Value')) !== 'Deny';
    const [cam, mic, loc, toast, ext, hidden] = await Promise.all([g('cam'), g('mic'), g('loc'), regGet(REG.push, 'ToastEnabled'), regGet(REG.adv, 'HideFileExt'), regGet(REG.adv, 'Hidden')]);
    return { cam, mic, loc, toast: toast !== '0x0', ext: ext === '0x0', hidden: hidden === '0x1' };
  }
  function storage() {
    try { const s = fs.statfsSync(WIN ? 'C:\\' : '/'); return { total: s.blocks * s.bsize, free: s.bavail * s.bsize }; } catch { return null; }
  }

  ipcMain.handle('sys-get', async (_, what) => {
    if (!WIN) return what === 'storage' ? storage() : null;
    try {
      if (what === 'wifi') return await wifi();
      if (what === 'power') return await power();
      if (what === 'privacy') return await privacy();
      if (what === 'storage') return storage();
      if (what === 'sys') return await ps(['get']);
    } catch {} return null;
  });
  ipcMain.handle('sys-set', async (_, k, v) => {
    if (!WIN) return null; k = String(k); v = String(v ?? '');
    if (['wifi', 'bluetooth', 'night'].includes(k) && /^(On|Off)$/.test(v)) return ps(['set', k, v]);
    if (['mspeed', 'mswap', 'wheel', 'kdelay', 'krate', 'anim'].includes(k) && /^\d{1,2}$/.test(v)) return ps(['set', k, v]);
    if (k === 'connect') { const w = await wifi(); if (w.known.includes(v)) await run('netsh', ['wlan', 'connect', 'name=' + v]); return wifi(); }
    if (k === 'disconnect') { await run('netsh', ['wlan', 'disconnect']); return wifi(); }
    if (k === 'plan' && /^[0-9a-f-]{36}$/i.test(v)) { await run('powercfg', ['/setactive', v]); return power(); }
    if ((k === 'screen' || k === 'sleep') && /^\d{1,4}$/.test(v)) { const n = String(Math.round(+v / 60)), what = k === 'screen' ? 'monitor' : 'standby';
      await run('powercfg', ['/change', what + '-timeout-ac', n]); await run('powercfg', ['/change', what + '-timeout-dc', n]); return power(); }
    if (['cam', 'mic', 'loc'].includes(k)) { await regSet(REG[k], 'Value', 'REG_SZ', v === '1' ? 'Allow' : 'Deny'); return privacy(); }
    if (k === 'toast') { await regSet(REG.push, 'ToastEnabled', 'REG_DWORD', v === '1' ? 1 : 0); return privacy(); }
    if (k === 'ext') { await regSet(REG.adv, 'HideFileExt', 'REG_DWORD', v === '1' ? 0 : 1); return privacy(); }
    if (k === 'hidden') { await regSet(REG.adv, 'Hidden', 'REG_DWORD', v === '1' ? 1 : 2); return privacy(); }
    if (k === 'accentbar') { await regSet(REG.pers, 'ColorPrevalence', 'REG_DWORD', v === '1' ? 1 : 0); return true; }
    return null;
  });
};
