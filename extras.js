/* Widgdows: sharing (safe import), colors from the wallpaper, gallery, help and settings */

/* ===== Safe import: everything from outside is cleaned ===== */
const SAFE_TYPES = ['clock', 'analog', 'battery', 'cpu', 'ram', 'media', 'count', 'text', 'custom', 'group', 'dock', 'image', 'island', 'vinyl', 'player', 'apps'];
const num = (v, d, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const hexOk = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const str = (v, n) => String(v ?? '').slice(0, n);
function clean(w, depth = 0) { // removes app paths, local files and unknown types
  if (!w || typeof w !== 'object' || !SAFE_TYPES.includes(w.type) || depth > 4) return null;
  const s = w.s || {}, o = w.o || {}, D = TYPES[w.type] || { w: 200, h: 120 };
  const out = { id: uid(), type: w.type, top: !!w.top, x: num(w.x, 0, -4000, 8000), y: num(w.y, 0, -4000, 8000), w: num(w.w, D.w, 20, 4000), h: num(w.h, D.h, 20, 4000), o: {},
    s: { ...STYLE, a: num(s.a, 0.55, 0, 1), r: num(s.r, 20, 0, 200), blur: num(s.blur, 18, 0, 60), fs: num(s.fs, 1, 0.3, 4), rot: num(s.rot, 0, -360, 360),
      ga: num(s.ga, 135, 0, 360), bw: num(s.bw, 0, 0, 40), bg: hexOk(s.bg, STYLE.bg), bg2: hexOk(s.bg2, STYLE.bg2), c: hexOk(s.c, STYLE.c), bc: hexOk(s.bc, STYLE.bc),
      grad: !!s.grad, theme: !!s.theme, glass: !!s.glass, shape: SHAPES[s.shape] ? s.shape : 'rect', font: str(s.font, 60).replace(/["<>]/g, ''), fontFile: '' } };
  if (w.type === 'custom') out.o = { html: str(o.html, 20000), label: str(o.label, 100), date: str(o.date, 10) };
  else if (w.type === 'count') out.o = { label: str(o.label, 100), date: str(o.date, 10) };
  else if (w.type === 'text') out.o = { text: str(o.text, 500) };
  else if (w.type === 'island') out.o = { grow: num(o.grow, 30, 0, 100), hideIdle: o.hideIdle !== false, items: (Array.isArray(o.items) ? o.items : []).filter(i => i && ISL.includes(i.k)).slice(0, 8).map(i => ({ k: i.k, text: str(i.text, 60), label: str(i.label, 40), date: str(i.date, 10), min: num(i.min, 25, 1, 999) })) };
  else if (w.type === 'image') out.o = { src: /^sample:[\w-]+$/.test(o.src || '') ? o.src : '', fit: o.fit === 'contain' ? 'contain' : 'cover', filter: ['gray', 'dark', 'warm'].includes(o.filter) ? o.filter : '', caption: str(o.caption, 60), folder: '', every: num(o.every, 10, 2, 3600) };
  else if (w.type === 'apps') out.o = { items: [] }; // app paths from someone else are never imported
  else if (w.type === 'analog') out.o = { date: !!o.date };
  else if (w.type === 'dock') out.o = { items: (Array.isArray(o.items) ? o.items : []).filter(i => i && MINI.includes(i.k)).map(i => ({ k: i.k })) };
  else if (w.type === 'group') {
    const ch = (Array.isArray(o.children) ? o.children : []).map(c => clean(c, depth + 1)).filter(Boolean); if (!ch.length) return null;
    out.o = { gw: num(o.gw, out.w, 20, 4000), gh: num(o.gh, out.h, 20, 4000), children: ch };
  }
  return out;
}

/* ===== Colors from the wallpaper ===== */
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const lum = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
const sat = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function paletteFrom(d) { // d = RGBA pixels. Groups colors and finds the most dominant ones + a vivid accent
  const bins = new Map(); let n = 0; const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue; n++; sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2];
    const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4), e = bins.get(k) || { c: 0, s: [0, 0, 0] };
    e.c++; e.s[0] += d[i]; e.s[1] += d[i + 1]; e.s[2] += d[i + 2]; bins.set(k, e);
  }
  if (!n) return null;
  const list = [...bins.values()].map(e => ({ c: e.c, rgb: e.s.map(v => v / e.c) })).sort((a, b) => b.c - a.c), picked = [];
  for (const e of list) { if (picked.every(p => dist(p.rgb, e.rgb) > 60)) picked.push(e); if (picked.length === 5) break; }
  const vib = list.slice(0, 40).map(e => ({ ...e, sc: sat(e.rgb) * Math.sqrt(e.c) * (lum(e.rgb) > 0.2 && lum(e.rgb) < 0.85 ? 1 : 0.3) })).sort((a, b) => b.sc - a.sc)[0];
  return { avg: sum.map(v => v / n), colors: picked.map(p => p.rgb), accent: vib.rgb };
}
function themeFrom(p, mode) {
  const dark = mode !== 'light', base = dark ? [14, 16, 22] : [248, 248, 250], c2 = p.colors[1] || p.colors[0];
  let ac = p.accent;
  if (dark && lum(ac) < 0.45) ac = mixc(ac, [255, 255, 255], 0.35);
  if (!dark && lum(ac) > 0.55) ac = mixc(ac, [0, 0, 0], 0.3);
  return { bg: hex(mixc(p.colors[0], base, dark ? 0.72 : 0.78)), bg2: hex(mixc(c2, base, dark ? 0.55 : 0.65)), c: dark ? '#f4f5f7' : '#16181e', accent: hex(ac) };
}
const pixels = url => new Promise((res, rej) => {
  const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = 48; c.height = 27; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 48, 27); res(g.getImageData(0, 0, 48, 27).data); };
  i.onerror = rej; i.src = url;
});
let PAL = [], LASTP = null, COLMSG = '';
function commitTheme(th) { // saved as a setting and sent to all screens
  SET.theme = { ...(SET.theme || {}), ...th }; THEME = { ...THEME, ...SET.theme };
  api.setSettings({ theme: SET.theme }); render();
}
async function pull(src, silent) {
  let p = null;
  try {
    if (src === 'accent') { const a = rgb(hexOk(SYS.accent, '#0078d4')); p = { colors: [a], accent: a }; }
    else {
      const url = await (src === 'file' ? api.pickImage().then(f => f && api.thumb(f)) : api[src === 'wallpaper' ? 'wallpaper' : 'capture']());
      if (url) p = paletteFrom(await pixels(url));
    }
  } catch { p = null; }
  if (!p) { COLMSG = silent ? '' : t('col.fail'); return false; }
  LASTP = p; PAL = p.colors.map(hex); COLMSG = '';
  commitTheme({ ...themeFrom(p, (SET.theme || {}).mode), src });
  return true;
}
function autoTheme() { // at start: update the theme if the user turned it on
  const th = SET.theme || {};
  if (th.auto && th.src && th.src !== 'file') setTimeout(() => pull(th.src, true), th.src === 'screen' ? 4000 : 500);
}
api.on('wallpaper-changed', () => { const th = SET.theme || {}; if (!APP && Q.p !== '0' && th.auto && th.src === 'wallpaper') pull('wallpaper', true); });
const applyTheme = (list, on) => { walk(list, w => { w.s.theme = on; if (on) w.s.grad = true; }); render(); save(); };

/* ===== Gallery ===== */
const GAL = { items: null, cfg: {}, err: '', q: '', msg: '', code: '', login: false, got: {} };
const galLoad = async () => { const r = await api.galleryIndex(); GAL.cfg = r.cfg || {}; GAL.items = r.items || []; GAL.err = r.error || ''; GAL.login = (await api.ghStatus()).loggedIn; };
const galDraw = () => { if (tab === 'community') pageDraw(true); };
api.on('gh-code', c => { GAL.code = c.code; galDraw(); });
/* ===== Help with status ===== */
const HELP = [
  { k: 'start' },
  { k: 'media', ok: 'media', cmds: ['Set-ExecutionPolicy -Scope CurrentUser RemoteSigned'] },
  { k: 'taskbar', ok: 'taskbar', btn: 'restart', cmds: ['taskkill /f /im explorer.exe & start explorer.exe'] },
  { k: 'dock', ok: 'wins' }, { k: 'notch', ok: 'notch' }, { k: 'startmenu', ok: 'winkey' }, { k: 'colors' }, { k: 'gallery', ok: 'gallery' }, { k: 'lang' },
  { k: 'reset', btn: 'open', cmds: ['explorer "%APPDATA%\\Widgdows"'] }
];
let DIAG = null;
const getDiag = cb => api.diag().then(d => { DIAG = d; cb(); });
/* ===== Notch: settings ===== */
const NOTCH_DEF = { on: false, mode: 'autohide', w: 200, h: 34, ew: 400, eh: 112, x: 0, flush: false, player: true,
  compact: [{ k: 'media' }, { k: 'clock' }], nook: [{ k: 'media' }, { k: 'week' }, { k: 'status', list: ['battery', 'network', 'cpu'] }], tray: [] };
const N_COMPACT = ['media', 'clock', 'battery', 'cpu', 'ram', 'network', 'uptime', 'text', 'count', 'timer'], N_NOOK = ['media', 'week', 'status', 'text', 'count', 'timer'], N_STAT = ['battery', 'network', 'cpu', 'ram', 'uptime'];
let nsT = 0;
const nGet = () => ({ ...NOTCH_DEF, ...(SET.notch || {}) });
function nSet(patch) { const v = { ...nGet(), ...patch }; SET.notch = v; clearTimeout(nsT); nsT = setTimeout(() => api.setSettings({ notch: v }), 120); }
const nNew = k => k === 'text' ? { k, text: t('def.text') } : k === 'count' ? { k, label: t('def.count'), date: (new Date().getFullYear() + 1) + '-01-01' } : k === 'timer' ? { k, min: 25 } : k === 'status' ? { k, list: ['battery', 'network'] } : { k };
/* ===== Apps panel: groups ===== */
let SD = null;
function stSave(groups) { SET.start = { ...(SET.start || {}), groups }; api.setSettings({ start: SET.start }); }
