const $ = s => document.querySelector(s);
const Q = Object.fromEntries(new URLSearchParams(location.search)); // d = screen id, n = screen number, p = 1 for the primary screen
const LAYER = Q.layer === 'top' ? 'top' : 'bottom'; // overlay layer: 'top' sits on top of apps (widgets with top=true)
const APP = Q.mode === 'app';
const mine = list => APP ? list : list.filter(w => (LAYER === 'top') === !!w.top); // app window (editor) or overlay (display only)
let SW = innerWidth, SH = innerHeight, ZOOM = 1, SCR = [], liveQ = false;
const live = () => { if (!APP || liveQ) return; liveQ = true; setTimeout(() => { liveQ = false; api.live(Q.d, L); }, 30); };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SNAP = 10;
const S = { cpu: 0, ram: 0, media: {}, bat: null, wins: [] };
const ICONS = {}, pend = {}, els = {}, cache = {}, loaded = {};
let L = [], sel = [], edit = false, tab = 'style', saveT, UP = [], off = 0;
let PV = [], GV = [], WP = null; // live previews (side panel / widget gallery) and the frosted-glass picture
let T = { on: false, hide: false, align: 'keep', mode: 'default', color: '#000000', alpha: 60, center: true, snap: true };
let LOC = {}, LANG = 'en', SYS = {}, SET = {};
let THEME = { bg: '#16181e', bg2: '#2a2f3a', c: '#f2f3f5', accent: '#7fb2ff' };
const PANELS = {};

/* ===== Language ===== */
const t = (k, v) => { let s = (LOC[LANG] || {})[k] ?? (LOC.en || {})[k] ?? k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
// The language (UI) and the format (time/date) can follow Windows separately
function resolveLang(pref) {
  if (!pref) pref = 'en'; // English unless the user picks something else
  if (pref !== 'auto' && LOC[pref]) return pref;
  for (const l of SYS.langs || []) { const p = l.slice(0, 2).toLowerCase(); if (LOC[l]) return l; if (LOC[p]) return p; }
  return LOC.en ? 'en' : Object.keys(LOC)[0] || 'en';
}
const okLoc = l => { try { l = String(l || '').replace('_', '-').split('.')[0]; return l && Intl.DateTimeFormat.supportedLocalesOf([l]).length ? l : ''; } catch { return ''; } }; // an invalid locale must never break the clock
const loc = () => SET.fmt === 'language' ? (okLoc((LOC[LANG] || {})._locale) || 'en-GB') : (okLoc(SYS.locale) || okLoc((LOC[LANG] || {})._locale) || 'en-GB');
const h12 = () => SET.fmt === 'language' ? undefined : (SYS.hour12 ?? undefined);
const timeStr = d => d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', ...(h12() !== undefined ? { hour12: h12() } : {}) });
const hm = d => { const h = d.getHours(); return [String(h12() ? (h % 12 || 12) : h).padStart(2, '0'), String(d.getMinutes()).padStart(2, '0')]; };
const eff = s => s.theme ? { bg: THEME.bg, bg2: THEME.bg2, c: THEME.c, bc: THEME.accent, ac: THEME.accent } : { bg: s.bg, bg2: s.bg2, c: s.c, bc: s.bc, ac: '' };

/* ===== Style ===== */
const FINISHES = ['liquid', 'gloss', 'frost', 'neu', 'metal', 'holo', 'grain', 'neon', 'crt', 'aurora', 'shimmer', 'grid', 'stripes', 'carbon', 'outline'];
const STYLE = { bg: '#16181e', a: 0.55, r: 20, blur: 18, c: '#f2f3f5', fs: 1, shape: 'rect', rot: 0, grad: false, bg2: '#a83279', ga: 135, bw: 0, bc: '#ffffff', font: '', fontFile: '', theme: false, glass: false, fin: '' };
const SHAPES = { rect: {}, squircle: { br: '32%' }, circle: { br: '50%' }, pill: { br: '999px' },
  hex: { cp: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)' }, diamond: { cp: 'polygon(50% 0,100% 50%,50% 100%,0 50%)' }, slant: { cp: 'polygon(10% 0,100% 0,90% 100%,0 100%)' }, notch: { br: '0 0 28px 28px' } };
const FONTS = ['Segoe UI', 'Segoe UI Variable Display', 'Bahnschrift', 'Arial', 'Calibri', 'Cambria', 'Candara', 'Cascadia Code', 'Consolas', 'Courier New', 'Georgia', 'Impact', 'Ink Free', 'Lucida Console', 'Palatino Linotype', 'Segoe Script', 'Sylfaen', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const STYLE_PRESETS = {
  glass: { bg: '#16181e', a: 0.55, blur: 18, r: 20 },
  neon: { bg: '#05010f', a: 0.75, blur: 0, r: 16, bw: 2, bc: '#00f0ff', c: '#00f0ff', font: 'Consolas' },
  paper: { bg: '#f4efe6', a: 0.95, blur: 0, r: 6, c: '#2a2622', font: 'Georgia' },
  sunset: { grad: true, bg: '#ff7a59', bg2: '#a83279', ga: 135, a: 0.95, r: 28, blur: 0, c: '#ffffff' },
  terminal: { bg: '#001b0f', a: 0.85, blur: 0, r: 4, bw: 1, bc: '#35e07a', c: '#35e07a', font: 'Cascadia Code' },
  hex: { shape: 'hex', bg: '#1c2433', a: 0.8, c: '#e8f0ff', blur: 0 },
  badge: { shape: 'circle', bg: '#f0a030', a: 0.95, c: '#2a1a00', bw: 4, bc: '#ffffff', blur: 0 },
  vinyl: { grad: true, bg: '#a3232b', bg2: '#4a0e13', ga: 145, a: 0.95, r: 26, c: '#ffe9d6', blur: 0 }
};
const rgba = (hex, a) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))},${a})`;
const fileUrl = p => encodeURI('file:///' + p.replace(/\\/g, '/')).replace(/[#?'()]/g, c => '%' + c.charCodeAt(0).toString(16)); // encodeURI leaves these, and they end the address or the CSS url('…')
function loadFont(s) {
  if (!s.fontFile || !s.font || loaded[s.font] || typeof FontFace === 'undefined') return;
  loaded[s.font] = 1;
  new FontFace(s.font, `url("${fileUrl(s.fontFile)}")`).load().then(f => document.fonts.add(f)).catch(() => {});
}

/* ===== Data for custom widgets ===== */
const DEFAULT_HTML = `<style>
  b { font-size: 34cqmin; font-weight: 800; }
  small { opacity: .6; font-size: 11cqmin; }
</style>
<div><b>{{cpu}}%</b><br><small>CPU</small></div>`;
const BATT_CARD = `<style>.b{display:flex;align-items:center;gap:7cqh;width:100%;height:100%;padding:0 9cqh}.r{width:64cqh;height:64cqh;flex:none}.t{display:flex;flex-direction:column;gap:2cqh;flex:1;text-align:left;min-width:0}
.t small{font-size:8cqh;letter-spacing:.1em;color:var(--ac,#35e07a);font-weight:700}.t b{font-size:24cqh;line-height:1}.t span{font-size:9cqh;opacity:.7}.t .bar{width:100%}</style>
<div class="b"><div class="r">{{ring:bat}}</div><div class="t"><small>BATTERY</small><b>{{bat}}%</b><span>{{batstate}}</span>{{bar:bat}}</div></div>`;
const BIG_CLOCK = `<style>b{font-size:42cqmin;font-weight:800;letter-spacing:-.04em;line-height:1}small{display:block;opacity:.65;font-size:10cqmin;margin-top:2cqmin}</style><div><b>{{hour}}:{{min}}</b><small>{{weekday}} {{date}}</small></div>`;
const SHADOW_BASE = `<style>*{box-sizing:border-box;margin:0}:host{display:flex;align-items:center;justify-content:center;width:100%;height:100%;text-align:center;padding:4cqmin}svg{width:100%;height:100%}.bar{display:block;width:80%;height:5cqmin;border-radius:9px;background:rgba(255,255,255,.15);overflow:hidden}.bar u{display:block;height:100%;background:var(--ac,#7fb2ff)}.rb{fill:none;stroke:rgba(255,255,255,.16);stroke-width:10}.rf{fill:none;stroke-width:10;stroke-linecap:round;stroke-dasharray:251;transform:rotate(-90deg);transform-origin:50% 50%}</style>`;
const ringSvg = (v, txt, col = 'var(--ac,#35e07a)') => `<svg viewBox="0 0 100 100"><circle class="rb" cx="50" cy="50" r="40"/><circle class="rf" cx="50" cy="50" r="40" style="stroke:${col};stroke-dashoffset:${251 - 251 * Math.min(100, Math.max(0, v)) / 100}"/><text x="50" y="60" text-anchor="middle" font-size="32" font-weight="700" fill="currentColor">${txt}</text></svg>`;
function tpl(o) {
  const d = new Date(), z = n => String(n).padStart(2, '0'), m = S.media || {};
  const D = { time: timeStr(d), hour: hm(d)[0], min: hm(d)[1], sec: z(d.getSeconds()), ampm: h12() ? (d.getHours() < 12 ? 'AM' : 'PM') : '',
    date: d.toLocaleDateString(loc(), { day: 'numeric', month: 'long' }), weekday: d.toLocaleDateString(loc(), { weekday: 'long' }),
    cpu: S.cpu, ram: S.ram, bat: S.bat ? Math.round(S.bat.level * 100) : 0, batstate: S.bat ? t(S.bat.charging ? 'w.charging' : 'w.onbat') : t('w.nobat'), charging: S.bat && S.bat.charging ? GI('bolt') : '',
    title: esc(m.title), artist: esc(m.artist), label: esc(o.label), days: o.date ? Math.max(0, dayDiff(o.date)) : 0 };
  return String(o.html).replace(/\{\{(\w+)(?::(\w+))?\}\}/g, (_, a, b) =>
    a === 'ring' ? ringSvg(D[b] ?? 0, D[b] ?? 0) : a === 'bar' ? `<i class="bar"><u style="width:${D[b] ?? 0}%"></u></i>` : (D[a] ?? ''));
}

/* ===== Widget types: add new ones here ===== */
const VOL_ICON = m => GI(m ? 'mute' : 'vol', '60%');
// Recycle Bin that fills up slowly as items are deleted (and empties when it is emptied)
const binLvl = n => n <= 0 ? 0 : Math.min(1, 0.18 + n / 24);
function binSvg() {
  const to = binLvl(S.binN || 0), el = Date.now() - (S.binAt || 0), anim = el < 2400;
  const from = anim ? (S.binFrom ?? to) : to, up = to > from;
  return `<svg class="gi bin" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-.14em">
    <defs><clipPath id="binclip"><path d="M6.4 8.2l1 11.3h9.2l1-11.3z"/></clipPath></defs>
    <g clip-path="url(#binclip)"><rect class="binfill" x="5" y="8" width="14" height="12" fill="currentColor" stroke="none" style="--f:${from};--t:${to};${anim ? `animation:binfill 1.8s cubic-bezier(.3,.7,.3,1) both;animation-delay:-${el}ms` : `transform:scaleY(${to})`}"/></g>
    <path d="M6.4 8.2l1 11.3h9.2l1-11.3"/>
    <g class="binlid" style="${anim && up ? `animation:binlid .7s ease-out ${-el}ms 1` : ''}"><path d="M4.5 6.5h15M9.5 6.5V4.8h5v1.7"/></g></svg>`;
}
const big = (v, sz = 40) => `<b style="font-size:calc(${sz}cqmin*var(--fs))">${v}</b>`;
const meter = (label, v) => `<div class="in"><small>${label}</small>${big(v + '%', 30)}<i class="bar"><u style="width:${v}%"></u></i></div>`;
const hasMenubar = () => L.some(x => x.type === 'menubar'); // with a menu bar, Quick Settings and notifications live up there
const MINI = ['start', 'running', 'sep', 'clock', 'art', 'battery', 'cpu', 'ram', 'qs', 'recycle'];
const GRID_SVG = '<svg viewBox="0 0 24 24" width="58%" height="58%"><g fill="currentColor">' + [0, 1, 2].flatMap(i => [0, 1, 2].map(j => `<rect x="${2 + i * 7.5}" y="${2 + j * 7.5}" width="5" height="5" rx="1.4"/>`)).join('') + '</g></svg>';
const SAMPLES = ['landscape', 'vinyl', 'red', 'night', 'poster', 'poster2', 'marble']; // original pictures that ship with Widgdows
const FILT = { gray: 'grayscale(1)', dark: 'brightness(.65)', warm: 'sepia(.35) saturate(1.3)' };
const imgUrl = p => String(p).startsWith('sample:') ? 'assets/samples/' + String(p).slice(7).replace(/[^\w-]/g, '') + '.jpg' : fileUrl(p);
const SLIDES = {}, SLIDES_P = {};
function slide(o) { // slideshow: picture from a folder, changes every N seconds
  if (!o.folder) return null;
  const list = SLIDES[o.folder]; if (!list) { if (!SLIDES_P[o.folder]) { SLIDES_P[o.folder] = 1; api.listImages(o.folder).then(l => { SLIDES[o.folder] = l || []; }); } return null; }
  return list.length ? list[Math.floor(Date.now() / (Math.max(2, +o.every || 10) * 1000)) % list.length] : null;
}
const mmss2 = sec => { sec = Math.max(0, Math.round(sec || 0)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const ISL = ['media', 'clock', 'battery', 'cpu', 'ram', 'text', 'count', 'timer'];
const TIMERS = {}, ACT = {}, DSIG = {}; let dragging = false;
const tmr = (key, i) => { const s = TIMERS[key] || (TIMERS[key] = { run: false, end: 0, left: (i.min || 25) * 60000 }); if (s.run) { s.left = Math.max(0, s.end - Date.now()); if (!s.left) s.run = false; } return s; };
const mmss = ms => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const islandActive = w => { const m = S.media || {}; return w.o.items.some((i, n) => (i.k === 'media' && m.title && m.playing) || (i.k === 'timer' && (TIMERS[w.id + ':' + n] || {}).run)); };
function timerToggle(key) {
  const [id, n] = key.split(':'); let it; walk(L, w => { if (w.id === id) it = w.o.items[+n]; }); if (!it) return;
  const s = tmr(key, it);
  if (s.run) { s.left = Math.max(0, s.end - Date.now()); s.run = false; } else { if (!s.left) s.left = (it.min || 25) * 60000; s.run = true; s.end = Date.now() + s.left; }
  cache[id] = null; fill();
}
// The open window of a Store app: its program lies in WindowsApps\<name>_<version>_<publisher>, and the id is <name>_<publisher>!App. Older ones all run inside ApplicationFrameHost, where only the title tells them apart.
const uwpWin = i => (S.wins || []).find(r => { if (!r.hwnd) return false; if (/^ApplicationFrameHost$/i.test(r.name || '')) return !!i.name && (r.title || '').toLowerCase().endsWith(i.name.toLowerCase());
  const m = /\\WindowsApps\\([^_\\]+)_[^\\]*_([^_\\]+)\\/i.exec(r.path || ''); return !!m && (m[1] + '_' + m[2]).toLowerCase() === i.uwp.split('!')[0].toLowerCase(); });
const pinnedKeys = o => new Set(o.items.filter(i => (i.k || 'app') === 'app').map(i => { const r = i.uwp && uwpWin(i); return (r ? r.path || r.name : i.target || i.path || '').toLowerCase(); }));
function dockCount(o) { // how many icons the dock has right now (the width follows the number of open apps)
  const run = new Map(); (S.wins || []).forEach(r => { const k = (r.path || r.name || '').toLowerCase(); if (k && r.vis !== false && !run.has(k)) run.set(k, r); });
  const pinned = pinnedKeys(o);
  let n = 0, sep = 0;
  for (const i of o.items) { const k = i.k || 'app';
    if (k === 'app' || k === 'clock' || k === 'bell' || k === 'qs' || k === 'wd' || k === 'cpu' || k === 'ram' || k === 'recycle') n++; else if (k === 'battery') n += S.bat ? 1 : 0; else if (k === 'start' || k === 'more') n++; else if (k === 'lang') n += 2; else if (k === 'art') n += S.art ? 1 : 0; else if (k === 'vol') n += (S.volFlash > Date.now() && S.vol) ? 1 : 0;
    else if (k === 'running') n += [...run.keys()].filter(x => !pinned.has(x)).length; else if (k === 'sep') sep++; }
  return { n, sep };
}
const EASE = '.45s cubic-bezier(.2,.9,.3,1)';
const winSize = () => T.winsize !== false; // the dock is exactly the Windows taskbar: full width, 48 px, on the bottom edge
function geo(w) { // the island grows (smoothly) when something happens in it
  if (w.type === 'dock' && winSize() && !APP) return { x: 0, y: SH - 48, w: SW, h: 48, tr: '' };
  if (w.type === 'dock' && w.o.auto !== false) { // auto width: the dock grows and shrinks smoothly around a fixed center
    const c = dockCount(w.o), W = Math.max(w.h, c.n * w.h * 0.745 + c.sep * (w.h * 0.025 + 2) + w.h * 0.06);
    return { x: T.center !== false ? snap((SW - W) / 2) : w.x + (w.w - W) / 2, y: T.snap !== false ? SH - w.h - 8 : w.y, w: W, h: w.h, tr: dragging ? 'none' : `width ${EASE},left ${EASE}` };
  }
  if (w.type !== 'island') return { x: w.x, y: w.y, w: w.w, h: w.h, tr: '' };
  const k = ACT[w.id] ? 1 + (w.o.grow || 0) / 100 : 1, W = w.w * k, H = w.h * (1 + (k - 1) / 2);
  return { x: w.x - (W - w.w) / 2, y: w.y, w: W, h: H, tr: dragging ? 'none' : `width ${EASE},height ${EASE},left ${EASE}` };
}
const TYPES = {
  clock: { w: 300, h: 150, o: {}, html: () => { const d = new Date();
    return `<div class="in">${big(timeStr(d), 38)}<small>${d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</small></div>`; } },
  analog: { w: 200, h: 200, o: { date: false }, f: [['date', 'bool', 'f.showdate']], html: o => {
    const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
    const hand = (deg, len, w, c) => { const a = deg * Math.PI / 180; return `<line x2="${Math.sin(a) * len}" y2="${-Math.cos(a) * len}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`; };
    let n = ''; for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; n += `<text x="${Math.sin(a) * 78}" y="${-Math.cos(a) * 78 + 6}" font-size="17" text-anchor="middle" fill="currentColor">${i}</text>`; }
    const svg = `<svg viewBox="-100 -100 200 200" style="width:100%;height:100%;padding:4%">${n}${hand(h * 30, 48, 5, 'currentColor')}${hand(m * 6, 70, 3.5, 'currentColor')}${hand(s * 6, 78, 2, '#f0a030')}<circle r="4" fill="#f0a030"/></svg>`;
    return o && o.date ? `<div class="in" style="gap:1cqmin;padding:4cqmin 4cqmin 6cqmin"><div style="flex:1;min-height:0;width:100%">${svg}</div><small style="font-size:calc(8cqmin*var(--fs))">${d.toLocaleDateString(loc(), { weekday: 'long', month: 'long', day: 'numeric' })}</small></div>` : svg; } },
  date: { w: 220, h: 120, o: {}, html: () => { const d = new Date(); return `<div class="in">${big(String(d.getDate()), 44)}<small>${d.toLocaleDateString(loc(), { weekday: 'long', month: 'long' })}</small></div>`; } },
  worldclock: { w: 200, h: 120, o: { tz: 'America/New_York', label: 'New York' }, f: [['label', 'text', 'f.label'], ['tz', 'text', 'f.tz']], html: o => { let x = ''; try { x = new Date().toLocaleTimeString(loc(), { timeZone: o.tz || undefined, hour: '2-digit', minute: '2-digit' }); } catch { x = '--:--'; } return `<div class="in">${big(x, 34)}<small>${esc(o.label || o.tz || '')}</small></div>`; } },
  volume: { w: 220, h: 120, o: {}, html: () => S.vol ? `<div class="in">${big(S.vol.m ? `<span style="display:inline-block;width:.9em;height:.9em">${VOL_ICON(true)}</span>` : S.vol.v + '%', 38)}<small>${t('w.volume')}</small></div>` : `<div class="in"><small>${t('w.volume')}</small></div>` },
  dayprogress: { w: 220, h: 120, o: {}, html: () => { const d = new Date(), p = Math.round((d.getHours() * 60 + d.getMinutes()) / 14.4); return `<div class="in">${big(p + '%', 38)}<small>${t('w.today')}</small><div class="bar"><i style="width:${p}%"></i></div></div>`; } },
  weekbar: { w: 280, h: 110, o: {}, html: () => { const d = new Date(), td = (d.getDay() + 6) % 7, mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - td);
      return `<div class="in wk">${[...Array(7)].map((_, i) => { const x = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i); return `<i class="${i === td ? 'td' : ''}"><u>${x.toLocaleDateString(loc(), { weekday: 'narrow' })}</u>${x.getDate()}</i>`; }).join('')}</div>`; } },
  moon: { w: 160, h: 160, o: {}, html: () => { const p = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588 + 29.530588) % 29.530588 / 29.530588, q = p > 0.5 ? 1 - p : p, r = 38, rx = Math.abs(r * Math.cos(2 * Math.PI * q)), sw = q < 0.25 ? 0 : 1;
      const lit = `M0 ${-r} A${r} ${r} 0 0 1 0 ${r} A${rx} ${r} 0 0 ${sw} 0 ${-r}z`, pc = Math.round(100 * (1 - Math.cos(2 * Math.PI * p)) / 2);
      return `<div class="in"><svg viewBox="-50 -50 100 100" style="width:62%;height:62%"><circle r="${r}" fill="rgba(255,255,255,.14)"/><path d="${lit}" fill="currentColor" transform="${p > 0.5 ? 'scale(-1 1)' : ''}"/></svg><small>${pc}%</small></div>`; } },
  uptime: { w: 200, h: 120, o: {}, html: () => { const s = S.disk && S.disk.up != null ? S.disk.up + (Date.now() - (S.diskAt || Date.now())) / 1000 : null; if (s == null) return `<div class="in"><small>${t('t.uptime')}</small></div>`;
      const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return `<div class="in">${big(h >= 24 ? Math.floor(h / 24) + 'd ' + (h % 24) + 'h' : h + 'h ' + m + 'm', 34)}<small>${t('t.uptime')}</small></div>`; } },
  greeting: { w: 300, h: 110, o: { name: '' }, f: [['name', 'text', 'f.name']], html: o => { const h = new Date().getHours(), k = h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
      return `<div class="in">${big(t('gr.' + k) + (o.name ? ',' : ''), 22)}${o.name ? `<b style="font-size:calc(22cqmin*var(--fs))">${esc(o.name)}</b>` : ''}</div>`; } },
  binary: { w: 260, h: 130, o: {}, html: () => { const d = new Date(), v = [d.getHours(), d.getMinutes(), d.getSeconds()];
      return `<div class="in bn">${v.map(n => `<div>${[...Array(6)].map((_, i) => `<i class="${n >> (5 - i) & 1 ? 'on' : ''}"></i>`).join('')}</div>`).join('')}</div>`; } },
  yeardots: { w: 300, h: 190, o: {}, html: () => { const d = new Date(), y = d.getFullYear(), n = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365, doy = Math.floor((d - new Date(y, 0, 0)) / 864e5);
      return `<div class="in yd">${[...Array(n)].map((_, i) => `<i class="${i < doy - 1 ? 'on' : i === doy - 1 ? 'td' : ''}"></i>`).join('')}</div>`; } },
  decimal: { w: 220, h: 120, o: {}, html: () => { const d = new Date(), b = Math.floor(((d.getUTCHours() + 1) % 24 * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds()) / 86.4);
      return `<div class="in">${big('@' + b, 38)}<small>${t('t.decimal')}</small></div>`; } },
  weather: { w: 220, h: 130, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']], html: o => {
      const c = (o.city || '').trim(), k = c.toLowerCase(), W = (S.wx = S.wx || {}), n = Date.now();
      if (c && (!W[k] || n - W[k].at > 10 * 60e3) && !(W[k] && W[k].busy)) { W[k] = { ...(W[k] || {}), busy: true, at: W[k] ? W[k].at : 0 }; api.weather(c).then(d => { W[k] = { d, at: Date.now() }; }); }
      const d = W[k] && W[k].d; if (!d) return `<div class="in"><small>${c ? (W[k] && !W[k].busy ? t('w.nowx') : '…') : t('w.nowx')}</small></div>`;
      const g = d.code === 0 ? 'clear' : d.code <= 3 ? 'cloudy' : d.code <= 48 ? 'fog' : d.code <= 67 || (d.code >= 80 && d.code <= 82) ? 'rain' : d.code <= 77 || d.code <= 86 ? 'snow' : 'storm';
      return `<div class="in">${big(d.temp + '°', 40)}<small>${t('wx.' + g)} · ${esc(d.city)}</small></div>`; } },
  disk: { w: 180, h: 120, o: {}, html: () => S.disk ? meter(t('t.disk'), S.disk.pct) : `<div class="in"><small>${t('t.disk')}</small></div>` },
  calendar: { w: 260, h: 240, o: {}, html: () => {
      const d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      const wd = [...Array(7)].map((_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(loc(), { weekday: 'narrow' }));
      const cells = wd.map(x => `<i class="ch">${x}</i>`).join('') + '<i></i>'.repeat(first) + [...Array(days)].map((_, i) => `<i class="${i + 1 === d.getDate() ? 'td' : ''}">${i + 1}</i>`).join('');
      return `<div class="in cal"><b>${d.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><div class="cg">${cells}</div></div>`; } },
  yearprogress: { w: 220, h: 120, o: {}, html: () => { const d = new Date(), a = new Date(d.getFullYear(), 0, 1), b = new Date(d.getFullYear() + 1, 0, 1), p = Math.round((d - a) / (b - a) * 100);
      return `<div class="in">${big(p + '%', 38)}<small>${d.getFullYear()}</small><div class="bar"><i style="width:${p}%"></i></div></div>`; } },
  weeknum: { w: 200, h: 120, o: {}, html: () => { const d = new Date(Date.UTC(...(x => [x.getFullYear(), x.getMonth(), x.getDate()])(new Date()))), n = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - n);
      const w = Math.ceil(((d - new Date(Date.UTC(d.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7); return `<div class="in">${big(w, 46)}<small>${t('w.week')}</small></div>`; } },
  lyrics: { w: 380, h: 170, o: {}, html: () => {
      const m = S.media; if (!m || !m.title) return `<div class="in"><small>${t('w.nosong')}</small></div>`;
      const key = m.artist + '|' + m.title;
      if (S.lyrKey !== key) { S.lyrKey = key; S.lyr = null; api.lyrics(m.artist, m.title, m.dur).then(r => { if (S.lyrKey !== key) return; S.lyr = { lines: r && r.synced ? r.synced.split('\n').map(l => { const x = /^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/.exec(l); return x ? { t: +x[1] * 60 + +x[2], s: x[3] } : null; }).filter(Boolean) : [] }; }); }
      if (!S.lyr || !S.lyr.lines.length) return `<div class="in"><small>${S.lyr ? t('w.nolyrics') : '…'}</small></div>`;
      const pos = (m.pos || 0) + (m.playing ? (Date.now() - m.at) / 1000 : 0), ls = S.lyr.lines; let i = ls.findIndex(l => l.t > pos) - 1; if (i < -1 || (i === -1 && ls[0].t <= pos)) i = ls.length - 1;
      const L_ = k => (ls[k] ? esc(ls[k].s) : '&nbsp;');
      return `<div class="in lyr"><small>${L_(i - 1)}</small><b>${i >= 0 ? L_(i) : '&nbsp;'}</b><small>${L_(i + 1)}</small></div>`; } },
  battery: { w: 220, h: 120, o: {}, html: () => S.bat
    ? `<div class="in">${big(Math.round(S.bat.level * 100) + '%', 38)}<small>${t(S.bat.charging ? 'w.charging' : 'w.onbat')}</small></div>`
    : `<div class="in"><small>${t('w.nobat')}</small></div>` },
  cpu: { w: 180, h: 120, o: {}, html: () => meter(t('t.cpu'), S.cpu) },
  ram: { w: 180, h: 120, o: {}, html: () => meter(t('t.ram'), S.ram) },
  media: { w: 300, h: 120, o: {}, html: () => { const m = S.media;
    return m && m.title ? `<div class="in"><small>${t(m.playing ? 'w.playing' : 'w.paused')}</small>${big(esc(m.title), 14)}<small>${esc(m.artist)}</small></div>`
      : `<div class="in"><small>${t('w.stopped')}</small></div>`; } },
  count: { w: 200, h: 140, o: { label: '', date: '' }, f: [['label', 'text', 'f.label'], ['date', 'date', 'f.date']],
    html: o => `<div class="in">${big(o.date ? Math.max(0, dayDiff(o.date)) : 0, 46)}<small>${esc(o.label)}</small></div>` },
  image: { w: 200, h: 200, o: { src: '', fit: 'cover', filter: '', hue: 0, tint: '#ff3b3b', tintA: 0, caption: '', folder: '', every: 10 },
    f: [['src', 'samples', 'f.sample'], ['src', 'file', 'f.src'], ['folder', 'folder', 'f.folder'], ['every', 'number', 'f.every'], ['fit', 'sel:cover,contain', 'f.fit'], ['filter', 'sel:,gray,dark,warm', 'f.filter'], ['hue', 'number', 'f.hue'], ['tint', 'color', 'f.tint'], ['tintA', 'number', 'f.tintA'], ['caption', 'text', 'f.caption']],
    html: (o, w) => { const p = slide(o) || o.src; if (!p) return `<div class="in"><small>${t('w.pickimg')}</small></div>`;
      return `<div class="img" style="background-image:url('${imgUrl(p)}');background-size:${o.fit === 'contain' ? 'contain' : 'cover'};background-repeat:no-repeat;filter:${(FILT[o.filter] || '') + (o.hue ? ` hue-rotate(${+o.hue || 0}deg)` : '') || 'none'}"></div>${o.tint && +o.tintA > 0 ? `<div class="img" style="background:${esc(o.tint)};opacity:${Math.min(100, +o.tintA) / 100};mix-blend-mode:color"></div>` : ''}${o.caption ? `<div class="cap">${esc(o.caption)}</div>` : ''}`; } },
  text: { w: 240, h: 100, o: { text: '' }, f: [['text', 'area', 'f.text']],
    html: o => `<div class="in" style="white-space:pre-wrap">${big(esc(o.text), 20)}</div>` },
  dock: { w: 560, h: 84, o: { auto: true, items: [{ k: 'start' }, { k: 'running' }, { k: 'sep' }, { k: 'lang' }, { k: 'art' }, { k: 'battery' }, { k: 'cpu' }, { k: 'ram' }, { k: 'bell' }, { k: 'more' }, { k: 'recycle' }] }, f: [['items', 'apps', 'd.items']],
    html: o => {
      const run = new Map(); (S.wins || []).forEach(r => { const k = (r.path || r.name || '').toLowerCase(); if (k && r.vis !== false && !run.has(k)) run.set(k, r); });
      const runAll = new Map(); (S.wins || []).forEach(r => { const k = (r.path || r.name || '').toLowerCase(); if (k && r.hwnd && !runAll.has(k)) runAll.set(k, r); }); // minimised windows too: a pinned app focuses its window instead of opening a new one
      const pinned = pinnedKeys(o);
      const pic = (src, name) => src ? `<img src="${src}">` : `<div class="ph">${esc((name || '?')[0])}</div>`;
      const ico = p => { if (p && !ICONS[p] && !pend[p]) { pend[p] = 1; api.icon(p).then(u => { ICONS[p] = u; }); } return ICONS[p]; };
      const ring = (v, txt, col) => `<div class="it mini">${ringSvg(v, txt, col)}</div>`;
      const one = (i, n) => {
        switch (i.k || 'app') {
          case 'app': { const r = i.uwp ? uwpWin(i) : runAll.get((i.target || i.path).toLowerCase());
            return `<div class="it" data-di="${n}" ${r ? `data-focus="${r.hwnd}"` : `data-launch="${esc(i.path)}"`} data-cx="pin" data-path="${esc(i.path || '')}" data-uwp="${esc(i.uwp || '')}" data-name="${esc(i.name || '')}" title="${esc(i.name)}">${pic(i.icon || ico(i.path || (i.uwp ? 'uwp:' + i.uwp : '')), i.name)}${r ? '<i class="dot"></i>' : ''}</div>`; }
          case 'more': return `<div class="it${moreOpen ? ' on' : ''}" data-act="more" title="Background apps"><div class="ph sg">${GI('up')}</div></div>`; // the list itself is #mpopx (outside the dock, so it is never redrawn)
          case 'running': return [...run].filter(([k]) => !pinned.has(k)).map(([, r]) => `<div class="it" data-focus="${r.hwnd}" data-cx="run" data-path="${esc(r.path || '')}" data-name="${esc(r.name || '')}" title="${esc(r.title)}">${pic(ico(r.path), r.name)}<i class="dot"></i></div>`).join('');
          case 'start': return `<div class="it" data-act="start" title="Start"><div class="ph sg">${GRID_SVG}</div></div>`;
          case 'wd': return `<div class="it" data-act="editor" title="Widgdows"><img src="assets/icon.png" alt="" style="border-radius:22%"></div>`;
          case 'vol': return S.volFlash > Date.now() && S.vol ? `<div class="it lng" title="Volume"><span class="lc">${VOL_ICON(S.vol.m)}</span><span>${S.vol.m ? '' : S.vol.v + '%'}</span></div>` : '';
          case 'art': return S.art ? `<div class="it" data-act="media:playpause"><img src="${S.art}" alt="" style="border-radius:22%;object-fit:cover"></div>` : '';
          case 'sep': return '<i class="sp"></i>';
          case 'lang': { const [a, b] = hm(new Date()), lg = (loc() || 'en').slice(0, 2).toUpperCase(); return `<div class="it lng"><span class="lc"><b>${lg}</b><small>${esc(({ EN: 'English', DA: 'Dansk', DE: 'Deutsch', SV: 'Svenska', ES: 'Español' })[lg] || lg)}</small></span><span class="lt"><b>${a}</b><b>${b}</b></span></div>`; }
          case 'clock': { const [a, b] = hm(new Date()); return `<div class="it clk"><b>${a}</b><b>${b}</b></div>`; }
          case 'qs': if (hasMenubar()) return ''; return `<div class="it" data-act="qs" title="${t('qs.title')}"><div class="ph sg">${QS_ICON}</div></div>`;
          case 'bell': if (hasMenubar()) return ''; return `<div class="it bel" data-act="notif" title="Notifications"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 17h12l-1.6-2.4V10a4.4 4.4 0 0 0-8.8 0v4.6zM10 20a2 2 0 0 0 4 0"/></svg></div>`;
          case 'battery': return S.bat ? ring(S.bat.level * 100, Math.round(S.bat.level * 100), 'var(--ac,#35e07a)') : '';
          case 'cpu': return ring(S.cpu, S.cpu, 'var(--ac,#7fb2ff)');
          case 'ram': return ring(S.ram, S.ram, 'var(--ac,#c79bff)');
          case 'recycle': return `<div class="it" data-act="recycle" title="${t('w.recycle')}"><div class="ph">${binSvg()}</div></div>`;
          default: return '';
        }
      };
      return `<div class="in" style="flex-direction:row;gap:4.5cqh;padding:6cqh 3cqh">${o.items.map((i, n) => one(i, n)).join('') || `<small>${t('w.adddock')}</small>`}</div>`;
    } },
  island: { w: 440, h: 40, o: { items: [{ k: 'media' }, { k: 'clock' }], grow: 30, hideIdle: true, look: 'pulse' }, f: [['look', 'sel:pulse,classic', 'i.look'], ['autohide', 'bool', 'i.autohide'], ['items', 'island', 'i.items']],
    html: (o, w) => {
      const m = S.media || {}, playing = !!(m.title && m.playing), d = new Date();
      if (o.look === 'pulse') { // a slim notch: equalizer, song and artist; time left (orange) and the clock. With the mouse over it the player opens below
        const pos = Math.min(m.dur || 0, (m.pos || 0) + (playing && m.at ? (Date.now() - m.at) / 1000 : 0)), left = m.dur ? Math.max(0, m.dur - pos) : null;
        const extra = o.items.filter(i => i.k !== 'media' && i.k !== 'clock').map(i => i.k === 'battery' && S.bat ? `<span class="zx">${Math.round(S.bat.level * 100)}%</span>` : i.k === 'cpu' ? `<span class="zx">CPU ${S.cpu}%</span>` : i.k === 'ram' ? `<span class="zx">RAM ${S.ram}%</span>` : i.k === 'text' ? `<span class="zx">${esc(i.text)}</span>` : '').join('');
        return `<div class="isl pulse${playing ? ' on' : ''}${m.title ? '' : ' idle'}" data-ah="${o.autohide ? 1 : 0}" style="--h0:${w.h}px"><div class="zrow">${m.title ? `<i class="eq4"><u></u><u></u><u></u><u></u></i><b class="zt">${esc(m.title)}</b>${m.artist ? `<small class="za">${esc(m.artist)}</small>` : ''}` : ''}
          <span class="zs"></span>${extra}${m.title && left != null ? `<em class="zr">${mmss2(left)}</em><i class="zd"></i>` : ''}<b class="zc">${hm(d).join(':')}</b></div>
          <div class="ixp"><canvas class="wv" width="600" height="60"></canvas><div class="xa" style="${S.art ? `background-image:url(${S.art})` : ''}">${S.art ? '' : GI('note')}</div><div class="xi"><b>${esc(m.title || t('w.stopped'))}</b><small>${esc(m.artist || '')}</small></div>
            <div class="xb"><div class="xt"><span>${mmss2(pos)}</span><i><u style="width:${m.dur ? pos / m.dur * 100 : 0}%"></u></i><span>-${mmss2(left || 0)}</span></div>
            <div class="xc"><span data-act="media:shuffle" class="${m.shuffle ? 'on' : 'off'}" title="Shuffle">${GI('shuffle')}</span><span data-act="media:prev">${GI('prev')}</span><span class="pp" data-act="media:playpause">${playing ? GI('pause') : GI('play')}</span><span data-act="media:next">${GI('next')}</span><span data-act="media:repeat" class="${m.repeat ? 'on' : 'off'}" title="Repeat">${GI('refresh')}</span></div></div></div></div>`;
      }
      const cell = (i, n) => {
        switch (i.k) {
          case 'media': return playing || !o.hideIdle ? `<span class="ic"><i class="eq${playing ? ' on' : ''}"><u></u><u></u><u></u></i><span class="tx"><b>${esc(m.title || t('w.stopped'))}</b>${m.artist ? `<small>${esc(m.artist)}</small>` : ''}</span></span>` : '';
          case 'clock': return `<span class="ic"><b>${hm(d).join(':')}</b></span>`;
          case 'battery': return S.bat ? `<span class="ic"><b>${Math.round(S.bat.level * 100)}%</b>${S.bat.charging ? `<small>${GI('bolt')}</small>` : ''}</span>` : '';
          case 'cpu': return `<span class="ic"><small>CPU</small><b>${S.cpu}%</b></span>`;
          case 'ram': return `<span class="ic"><small>RAM</small><b>${S.ram}%</b></span>`;
          case 'text': return `<span class="ic"><b>${esc(i.text)}</b></span>`;
          case 'count': return `<span class="ic"><b>${i.date ? Math.max(0, dayDiff(i.date)) : 0}</b><small>${esc(i.label)}</small></span>`;
          case 'timer': { const key = w.id + ':' + n, s = tmr(key, i); return `<span class="ic tm" data-act="timer:${key}"><b>${mmss(s.left)}</b><small>${s.run ? GI('pause') : GI('play')}</small></span>`; }
          default: return '';
        }
      };
      return `<div class="isl">${o.items.map(cell).filter(Boolean).join('<i class="dv"></i>')}</div>`;
    } },
  vinyl: { w: 260, h: 260, o: {}, html: () => { const m = S.media || {}, on = !!(m.title && m.playing);
    return `<div class="vin${on ? ' spin' : ''}" data-act="media:playpause"><div class="rec"><div class="lab" style="${S.art ? `background-image:url(${S.art})` : ''}"></div></div><i class="arm"></i>
      <div class="vt"><b>${esc(m.title || t('w.stopped'))}</b><small>${esc(m.artist || '')}</small></div></div>`; } },
  player: { w: 360, h: 140, o: {}, html: () => { const m = S.media || {}, on = !!(m.title && m.playing), dur = m.dur || 0, pos = Math.min(dur, (m.pos || 0) + (on && m.at ? (Date.now() - m.at) / 1000 : 0));
    return `<div class="pl"><div class="pa" style="${S.art ? `background-image:url(${S.art})` : ''}">${S.art ? '' : GI('note')}</div><div class="pt"><b>${esc(m.title || t('w.stopped'))}</b><small>${esc(m.artist || '')}</small></div>
      <div class="pb"><small>${mmss2(pos)}</small><i class="bar"><u style="width:${dur ? pos / dur * 100 : 0}%"></u></i><small>${mmss2(dur)}</small></div>
      <div class="pc"><span data-act="media:prev">${GI('prev')}</span><span data-act="media:playpause">${on ? GI('pause') : GI('play')}</span><span data-act="media:next">${GI('next')}</span></div></div>`; } },
  apps: { w: 280, h: 130, o: { items: [] }, f: [['items', 'applist', 'f.apps']],
    html: o => o.items.length ? `<div class="al">${o.items.map(i => `<div class="ai" ${i.uwp ? `data-uwp="${esc(i.uwp)}"` : `data-launch="${esc(i.path)}"`} title="${esc(i.name)}">${i.icon ? `<img src="${i.icon}" alt="">` : `<span class="ph">${esc((i.name || '?')[0])}</span>`}<small>${esc(i.name)}</small></div>`).join('')}</div>` : `<div class="in"><small>${t('w.adddock')}</small></div>` },
  custom: { w: 240, h: 140, o: { html: DEFAULT_HTML, label: '', date: '' }, f: [['html', 'code', 'f.html'], ['label', 'text', 'f.label'], ['date', 'date', 'f.date']], html: o => tpl(o) }
};
Object.assign(TYPES, EXTRA_TYPES); // live-data widgets and small tools, see widgets2.js

/* ===== Creating widgets ===== */
const uid = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const reID = w => { w.id = uid(); if (w.type === 'group') w.o.children.forEach(reID); return w; };
const walk = (list, fn) => list.forEach(w => { fn(w); if (w.type === 'group') walk(w.o.children, fn); });
const norm = list => { list.forEach(w => { w.s = { ...STYLE, ...w.s }; if (w.type === 'group') norm(w.o.children); if (w.type === 'menubar' && !w.o.top0) { w.o.top0 = true; w.top = true; } if (w.type === 'island' && w.o.look === 'pulse' && !w.o.notch0) { w.o.notch0 = true; w.y = 0; } if (w.type === 'island' && !w.o.look) { w.o.look = 'pulse'; w.o.notch0 = true; w.y = 0; const nw = Math.max(w.w, 440), nh = 40; w.x = Math.round(w.x - (nw - w.w) / 2); w.w = nw; w.h = nh; } if (w.type === 'dock') { w.o.items = w.o.items || []; if (!w.o.qs0) { w.o.qs0 = true; if (!w.o.items.some(i => i.k === 'qs')) { const at = w.o.items.findIndex(i => i.k === 'bell' || i.k === 'more'); w.o.items.splice(at < 0 ? w.o.items.length : at, 0, { k: 'qs' }); } } if (!w.o.items.some(i => i.k === 'more')) { const at = w.o.items.findIndex(i => i.k === 'recycle'); w.o.items.splice(at < 0 ? w.o.items.length : at, 0, { k: 'more' }); } if (!w.o.items.some(i => i.k === 'wd')) { const at = w.o.items.findIndex(i => i.k === 'start'); w.o.items.splice(at + 1, 0, { k: 'wd' }); } if (!w.o.items.some(i => i.k === 'vol')) { const at = w.o.items.findIndex(i => i.k === 'bell'); w.o.items.splice(at < 0 ? w.o.items.length : at, 0, { k: 'vol' }); } } }); return list; }; // older docks get the background-apps chevron
const mk = (type, x, y) => {
  const o = structuredClone(TYPES[type].o);
  if (type === 'count') { o.label = t('def.count'); o.date = (new Date().getFullYear() + 1) + '-01-01'; }
  if (type === 'text') o.text = t('def.text');
  return { id: uid(), type, x, y, w: TYPES[type].w, h: TYPES[type].h, o, top: type === 'dock' || type === 'menubar',
    s: type === 'island' ? { ...STYLE, bg: '#000000', a: 1, shape: 'pill', blur: 0, c: '#ffffff' } : { ...STYLE, ...(TYPES[type].s || {}) } };
};
const DEFAULT = () => [mk('clock', 100, 100), mk('analog', 420, 100), mk('battery', 100, 270), mk('cpu', 340, 270), mk('media', 100, 410), mk('count', 420, 330)];
const kid = (type, x, y, w, h) => { const k = mk(type, x, y); k.w = w; k.h = h; k.s = { ...STYLE, a: 0, blur: 0 }; return k; };
const grp = (w, h, kids, s = {}) => ({ id: uid(), type: 'group', x: 0, y: 0, w, h, s: { ...STYLE, a: 0.45, ...s }, o: { gw: w, gh: h, children: kids } });
const custom = (w, h, html, s = {}) => { const k = mk('custom', 0, 0); k.w = w; k.h = h; k.o.html = html; k.s = { ...STYLE, ...s }; return k; };
const WIDGET_PRESETS = {
  sys: () => grp(420, 150, [kid('cpu', 10, 10, 130, 130), kid('ram', 150, 10, 130, 130), kid('battery', 290, 10, 120, 130)]),
  clock: () => grp(380, 160, [kid('clock', 10, 10, 210, 140), kid('analog', 230, 10, 140, 140)], { grad: true, bg: '#a3232b', bg2: '#4a0e13', a: 0.9 }),
  bigclock: () => custom(360, 180, BIG_CLOCK),
  ring: () => custom(160, 160, '{{ring:cpu}}', { shape: 'circle' }),
  dock: () => mk('dock', 0, 0),
  island: () => mk('island', 0, 0),
  vinyl: () => { const w = mk('vinyl', 0, 0); w.s = { ...w.s, bg: '#8e1b22', a: 0.95, blur: 0 }; return w; },
  player: () => mk('player', 0, 0),
  photo: () => { const w = mk('image', 0, 0); w.o.src = 'sample:landscape'; w.w = 300; w.h = 160; return w; },
  battcard: () => custom(300, 140, BATT_CARD),
  apps: () => mk('apps', 0, 0)
};

/* ===== Drawing ===== */
function mkEl(w, top) {
  const e = document.createElement('div'); e.className = 'w';
  e.innerHTML = '<div class="c"></div>';
  if (w.type === 'group') e.querySelector('.c').innerHTML = '<div class="gin"></div>';
  if (top) e.addEventListener('pointerdown', ev => startDrag(ev, w));
  return e;
}
const isDark = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(String(c).slice(i, i + 2), 16) || 0); return r * .3 + g * .59 + b * .11 < 110; };
function style(e, w) {
  e.classList.toggle('dk', w.type === 'dock'); e.classList.toggle('wsz', w.type === 'dock' && winSize() && !APP);
  const s = w.s, sh = SHAPES[s.shape] || {}, E = eff(s), G = geo(w);
  loadFont(s);
  Object.assign(e.style, { left: G.x + 'px', top: G.y + 'px', width: G.w + 'px', height: G.h + 'px', transition: G.tr, color: E.c,
    transform: s.rot ? `rotate(${s.rot}deg)` : '', fontFamily: s.font ? `"${String(s.font).replace(/"/g, '')}", sans-serif` : '',
    borderRadius: sh.br || s.r + 'px', clipPath: sh.cp || '', backdropFilter: s.blur ? `blur(${s.blur}px)` : '',
    background: s.grad ? `linear-gradient(${s.ga}deg,${rgba(E.bg, s.a)},${rgba(E.bg2, s.a)})` : rgba(E.bg, s.a),
    border: s.bw ? `${s.bw}px solid ${E.bc}` : '0',
    boxShadow: s.a > 0.05 ? '0 8px 28px rgba(0,0,0,.3),inset 0 0 0 1px rgba(255,255,255,.07)' : 'none' });
  const th = SET.uitheme ?? 'glass', own = th && (w.type === 'dock' || w.type === 'menubar'), liq = s.fin === 'liquid' || own; // the dock and menu bar take the colour theme, so they are always glass
  const gl = !!((s.glass || liq) && WP) && (L.includes(w) || PV.includes(w) || GV.includes(w)); // glass: a copy of the background behind the widget, bent at the rim (glass.js)
  e.classList.toggle('glass', gl);
  if (gl) { e.style.background = 'transparent'; e.style.backdropFilter = ''; e.style.setProperty('--gt', rgba(E.bg, s.a)); e.style.setProperty('--gx', -G.x + 'px'); e.style.setProperty('--gy', -G.y + 'px');
    const rr = e.classList.contains('wsz') ? 0 : sh.br ? (sh.br.endsWith('%') ? parseFloat(sh.br) / 100 * Math.min(G.w, G.h) : sh.br === '999px' ? Math.min(G.w, G.h) / 2 : 0) : Math.min(s.r, Math.min(G.w, G.h) / 2);
    e.style.setProperty('--lr', sh.br && !rr ? sh.br : rr + 'px'); e.style.setProperty('--lgb', liq ? '2px' : '16px');
    e.style.setProperty('--dim', liq ? LG.veil(LG.lum(G.x, G.y, G.w, G.h), own ? th === 'light' : isDark(E.c)) : 'transparent');
    if (L.includes(w) && !sh.cp && !s.rot && w.type !== 'menubar') LG.lens(e, G.w, G.h, rr); }
  e.className = e.className.replace(/\bfin-\S+/g, '').trim(); if (s.fin) e.classList.add('fin-' + s.fin);
  e.style.setProperty('--fbg', E.bg); e.style.setProperty('--fs', s.fs); E.ac ? e.style.setProperty('--ac', E.ac) : e.style.removeProperty('--ac'); e.classList.toggle('dockw', w.type === 'dock');
  if (w.type === 'group') { // uniform scaling: text gets bigger but is never stretched
    const k = Math.min(w.w / w.o.gw, w.h / w.o.gh);
    Object.assign(e.querySelector('.gin').style, { width: w.o.gw + 'px', height: w.o.gh + 'px', transform: `translate(${(w.w - w.o.gw * k) / 2}px,${(w.h - w.o.gh * k) / 2}px) scale(${k})` });
  }
}
function build(list, parent, top) {
  list.forEach(w => {
    const e = els[w.id] || (els[w.id] = mkEl(w, top));
    if (e.parentNode !== parent) parent.appendChild(e);
    style(e, w);
    if (w.type === 'group') build(w.o.children, e.querySelector('.gin'), false);
  });
}
/* ===== Background-apps list: its own element above the dock, so redrawing the dock never resets its scroll ===== */
function moreSync() {
  let p = document.getElementById('mpopx');
  const a = moreOpen && document.querySelector('[data-act=more]');
  if (!a) { if (p) p.remove(); if (moreOpen && !document.querySelector('[data-act=more]')) moreOpen = false; return; }
  if (!p) { p = document.createElement('div'); p.id = 'mpopx'; document.body.appendChild(p); LG.pop(p);
    p.addEventListener('mouseleave', () => { clearTimeout(p._t); p._t = setTimeout(() => { moreOpen = false; moreSync(); api.hit(false); L.forEach(x => { if (x.type === 'dock') cache[x.id] = null; }); }, 2500); });
    p.addEventListener('mouseenter', () => clearTimeout(p._t)); }
  const r = a.getBoundingClientRect(), W = 260;
  p.style.left = Math.max(8, Math.min(innerWidth - W - 8, r.left + r.width / 2 - W / 2)) + 'px';
  if (r.top > innerHeight / 2) { p.style.bottom = (innerHeight - r.top + 12) + 'px'; p.style.top = ''; } else { p.style.top = (r.bottom + 12) + 'px'; p.style.bottom = ''; }
  const ico = q => { if (q && !ICONS[q] && !pend[q]) { pend[q] = 1; api.icon(q).then(u => { ICONS[q] = u; }); } return ICONS[q]; };
  const bg = (S.wins || []).filter(x => x.vis === false);
  const html = bg.length ? bg.map(x => { const ic = ico(x.path); return `<div class="mi" ${x.hwnd ? `data-focus="${x.hwnd}"` : `data-launch="${esc(x.path)}"`}>${ic ? `<img src="${ic}" alt="">` : `<b class="mph">${esc((x.name || '?')[0])}</b>`}<span>${esc(x.name)}</span></div>`; }).join('') : '<div class="mi"><span>No apps in the background</span></div>';
  if (p.dataset.s !== html) { const st = p.scrollTop; p.dataset.s = html; p.innerHTML = html; p.scrollTop = st; }
}

function fill() {
  walk(L.concat(PV, GV), w => {
    const D = TYPES[w.type], e = els[w.id]; if (!D || !e) return;
    if (w.type === 'island') { const a = islandActive(w); if (ACT[w.id] !== a) { ACT[w.id] = a; style(e, w); } }
    if (w.type === 'dock') { const c = dockCount(w.o), sg = c.n + ':' + c.sep + ':' + w.o.auto; if (DSIG[w.id] !== sg) { DSIG[w.id] = sg; style(e, w); } }
    const h = D.html(w.o, w); if (cache[w.id] === h) return; cache[w.id] = h;
    const c = e.querySelector('.c'); c.style.cssText = 'width:100%;height:100%';
    if (w.type === 'custom') (c.shadowRoot || c.attachShadow({ mode: 'open' })).innerHTML = SHADOW_BASE + h; else c.innerHTML = h;
  });
}
function render() {
  const ids = new Set(); walk(L.concat(PV, GV), w => ids.add(w.id));
  for (const id in els) if (!ids.has(id)) { els[id].remove(); delete els[id]; delete cache[id]; }
  build(L, $('#stage'), true); fill(); drawSel();
}
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => api.save(Q.d, L, APP ? '' : LAYER === 'top' ? 'top' : 'desk'), 300); live(); };
const restyle = w => { style(els[w.id], w); drawSel(); };
const drop = ws => walk(ws, w => { if (els[w.id]) els[w.id].remove(); delete els[w.id]; delete cache[w.id]; });

/* ===== Selection, dragging, resizing ===== */
function drawSel() {
  const box = $('#sels'); box.innerHTML = ''; if (!edit) return;
  sel.forEach(id => {
    const w = L.find(x => x.id === id); if (!w) return;
    const d = document.createElement('div'); d.className = 'sb';
    const G = geo(w); Object.assign(d.style, { left: G.x + 'px', top: G.y + 'px', width: G.w + 'px', height: G.h + 'px', transform: w.s.rot ? `rotate(${w.s.rot}deg)` : '' });
    if (sel.length === 1) { const h = document.createElement('div'); h.className = 'rz'; h.addEventListener('pointerdown', ev => startResize(ev, w)); d.appendChild(h); }
    box.appendChild(d);
  });
}
function setSel(ids, keep) { sel = ids; if (ids.length && !keep) tab = 'style'; drawSel(); panel(); }
const snap = v => Math.round(v / SNAP) * SNAP;
function startDrag(ev, w) {
  if (!edit) return;
  if (ev.shiftKey) { setSel(sel.includes(w.id) ? sel.filter(i => i !== w.id) : [...sel, w.id]); return; }
  if (!sel.includes(w.id)) setSel([w.id]);
  const items = sel.map(id => L.find(x => x.id === id)).filter(Boolean).map(x => ({ w: x, x: x.x, y: x.y })), sx = ev.clientX, sy = ev.clientY;
  const mv = e => { dragging = true; items.forEach(i => { if (!(i.w.type === 'dock' && T.center !== false)) i.w.x = snap(i.x + (e.clientX - sx) / ZOOM); i.w.y = snap(i.y + (e.clientY - sy) / ZOOM); style(els[i.w.id], i.w); }); drawSel(); live(); };
  const up = () => { dragging = false; items.forEach(i => style(els[i.w.id], i.w)); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); save(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
function startResize(ev, w) {
  ev.stopPropagation();
  const sx = ev.clientX, sy = ev.clientY, o = { w: w.w, h: w.h }, th = (w.s.rot || 0) * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
  const mv = e => { dragging = true; const dx = (e.clientX - sx) / ZOOM, dy = (e.clientY - sy) / ZOOM; w.w = Math.max(60, snap(o.w + dx * cs + dy * sn)); w.h = Math.max(40, snap(o.h - dx * sn + dy * cs)); restyle(w); live(); };
  const up = () => { dragging = false; restyle(w); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); save(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
/* ===== New widgets match the layout: same style, same grid size, placed in a free spot ===== */
const SPAN = { clock: [2, 1], analog: [2, 2], battery: [1, 1], cpu: [1, 1], ram: [1, 1], media: [1, 1], count: [1, 1], image: [1, 1], text: [2, 1], custom: [2, 1], vinyl: [2, 2], player: [2, 1], apps: [2, 1] };
const tiles = () => L.filter(w => !w.top && w.type !== 'island');
function layoutStyle() {
  const ws = tiles().filter(w => w.type !== 'image'); if (!ws.length) return null;
  const key = s => [s.bg, s.a, s.r, s.blur, s.c, s.glass, s.theme, s.font, s.shape, s.grad].join('|'), cnt = {};
  ws.forEach(w => { const k = key(w.s); cnt[k] = (cnt[k] || 0) + 1; });
  const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0], src = ws.find(w => key(w.s) === best).s;
  const { bg, bg2, grad, ga, a, r, blur, c, bc, bw, font, fontFile, theme, glass, shape, fin } = src;
  return { bg, bg2, grad, ga, a, r, blur, c, bc, bw, font, fontFile, theme, glass, shape, fin: fin || '' };
}
function applyStyle(w) { const st = layoutStyle(); if (st && w.type !== 'island' && w.type !== 'dock' && !(TYPES[w.type] || {}).s) w.s = { ...w.s, ...st }; }
function layoutGrid() {
  const ws = tiles(); if (!ws.length) return null;
  const cnt = {}, gaps = {}; ws.forEach(w => { const m = Math.round(Math.min(w.w, w.h) / 10) * 10; cnt[m] = (cnt[m] || 0) + 1; });
  const u = +Object.entries(cnt).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  for (const a of ws) for (const b of ws) {
    const gx = b.x - (a.x + a.w), gy = b.y - (a.y + a.h);
    if (gx > 0 && gx < u && a.y < b.y + b.h && b.y < a.y + a.h) gaps[Math.round(gx)] = (gaps[Math.round(gx)] || 0) + 1;
    if (gy > 0 && gy < u && a.x < b.x + b.w && b.x < a.x + a.w) gaps[Math.round(gy)] = (gaps[Math.round(gy)] || 0) + 1;
  }
  const g = Object.keys(gaps).length ? +Object.entries(gaps).sort((a, b) => b[1] - a[1])[0][0] : Math.round(u * 0.09);
  return { u, g, ws };
}
function fitIn(w) {
  if (w.type === 'dock') { w.x = snap((SW - w.w) / 2); w.y = snap(SH - w.h - 24); return true; }
  applyStyle(w);
  const G = layoutGrid(); if (!G) return false;
  const { u, g, ws } = G, sp = SPAN[w.type];
  if (sp) { w.w = sp[0] * u + (sp[0] - 1) * g; w.h = sp[1] * u + (sp[1] - 1) * g; }
  else { const rows = Math.max(1, Math.round(w.h / u)), k = (rows * u + (rows - 1) * g) / w.h; w.w = Math.round(w.w * k); w.h = Math.round(w.h * k); }
  const step = u + g, x0 = Math.min(...ws.map(a => a.x)), y0 = Math.min(...ws.map(a => a.y)), x1 = Math.max(...ws.map(a => a.x + a.w)), y1 = Math.max(...ws.map(a => a.y + a.h));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const free = (x, y) => x >= 8 && y >= 8 && x + w.w <= SW - 8 && y + w.h <= SH - 110 && L.every(a => a.top || x + w.w + g / 2 <= a.x || a.x + a.w + g / 2 <= x || y + w.h + g / 2 <= a.y || a.y + a.h + g / 2 <= y);
  const cands = [];
  for (let r = -Math.floor(y0 / step); y0 + r * step < SH; r++) for (let c = -Math.floor(x0 / step); x0 + c * step < SW; c++) cands.push([x0 + c * step, y0 + r * step]);
  cands.sort((a, b) => Math.hypot(a[0] + w.w / 2 - cx, a[1] + w.h / 2 - cy) - Math.hypot(b[0] + w.w / 2 - cx, b[1] + w.h / 2 - cy));
  const p = cands.find(([x, y]) => free(x, y)); if (!p) return false;
  w.x = Math.round(p[0]); w.y = Math.round(p[1]); return true;
}
function addNew(w, keep) { if (w.type === 'island') { w.x = snap((SW - w.w) / 2); w.y = 12; } else if (!(SET.match !== false && fitIn(w))) { w.x = 200 + off; w.y = 160 + off; off = (off + 20) % 100; }
  if (APP && w.type === 'apps' && !w.o.items.length) fillApps(w);
  L.push(w); render(); setSel([w.id], keep); save(); }
function group() {
  const ws = sel.map(id => L.find(x => x.id === id)).filter(Boolean); if (ws.length < 2) return;
  const x0 = Math.min(...ws.map(w => w.x)), y0 = Math.min(...ws.map(w => w.y)), x1 = Math.max(...ws.map(w => w.x + w.w)), y1 = Math.max(...ws.map(w => w.y + w.h));
  drop(ws); ws.forEach(w => { w.x -= x0; w.y -= y0; });
  const g = { id: uid(), type: 'group', x: x0, y: y0, w: x1 - x0, h: y1 - y0, s: { ...STYLE, a: 0, blur: 0 }, o: { gw: x1 - x0, gh: y1 - y0, children: ws } };
  L = L.filter(w => !ws.includes(w)); L.push(g); render(); setSel([g.id]); save();
}
function ungroup(g) {
  const k = Math.min(g.w / g.o.gw, g.h / g.o.gh), ox = (g.w - g.o.gw * k) / 2, oy = (g.h - g.o.gh * k) / 2, kids = g.o.children;
  drop([g]); kids.forEach(c => { c.x = snap(g.x + ox + c.x * k); c.y = snap(g.y + oy + c.y * k); c.w = Math.round(c.w * k); c.h = Math.round(c.h * k); });
  L = L.filter(w => w !== g).concat(kids); render(); setSel(kids.map(k => k.id)); save();
}
function delSel() { drop(L.filter(w => sel.includes(w.id))); L = L.filter(w => !sel.includes(w.id)); sel = []; render(); panel(); save(); }
function dup(w) { const c = reID(structuredClone(w)); c.x += 20; c.y += 20; L.push(c); render(); setSel([c.id]); save(); }

/* ===== Side panel ===== */
// date fields as day / month / year pickers: the built-in calendar popup does not open in the editor's glass window
function dateField(k, lab, v) {
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')), y = m ? +m[1] : new Date().getFullYear(), mo = m ? +m[2] : new Date().getMonth() + 1, d = m ? +m[3] : new Date().getDate();
  const months = [...Array(12)].map((_, i) => new Date(2024, i, 1).toLocaleDateString(loc(), { month: 'long' }));
  return `<label>${t(lab)}</label><div class="dtf"><select data-dt="${k}" data-p="d">${[...Array(31)].map((_, i) => `<option${i + 1 === d ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>`
    + `<select data-dt="${k}" data-p="m">${months.map((n, i) => `<option value="${i + 1}"${i + 1 === mo ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`
    + `<input type="number" data-dt="${k}" data-p="y" min="1900" max="2200" value="${y}"></div>`;
}
function railDrop() { const a = $('#rail .on'), d = $('#rail .drop'); if (a && d) d.style.cssText = `top:${a.offsetTop}px;height:${a.offsetHeight}px`; } // the drop of glass under the chosen section slides to it
function panel() {
  if (!APP) return;
  if (tab !== 'presets') PV = [];
  const p = $('#insp');
  const rail = $('#rail'), I = { style: 'edit', presets: 'layout', colors: 'theme', gallery: 'globe', notch: 'monitor', start: 'apps', taskbar: 'dock', help: 'info', app: 'gear' };
  if (rail.dataset.lang !== LANG) { rail.dataset.lang = LANG; rail.innerHTML = '<i class="drop"></i>' + Object.keys(I).map(k => `<button data-tab="${k}">${GI(I[k], '20')}<span>${esc(t('tab.' + k))}</span></button>`).join(''); rail.onclick = e => { const x = e.target.closest('[data-tab]'); if (x) { tab = x.dataset.tab; panel(); $('#insp').scrollTop = 0; } }; }
  rail.querySelectorAll('[data-tab]').forEach(x => { const on = x.dataset.tab === tab; x.classList.toggle('on', on); on ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'); });
  railDrop(); p.innerHTML = '<div id="tb"></div>';
  ({ style: pStyle, presets: pPresets, taskbar: pTaskbar, app: pApp, ...PANELS })[tab]($('#tb'));
}
const newIsl = k => k === 'text' ? { k, text: t('def.text') } : k === 'count' ? { k, label: t('def.count'), date: (new Date().getFullYear() + 1) + '-01-01' } : k === 'timer' ? { k, min: 25 } : { k };
const islandHtml = w => `<label>${t('i.items')}</label>` + w.o.items.map((i, n) =>
  `<div class="row"><span style="flex:1">${t('i.' + i.k)}</span><button class="g" data-mv="${n},-1">${GI('arrowup')}</button><button class="g" data-mv="${n},1">${GI('arrowdown')}</button><button class="r" data-rm="${n}">${GI('close')}</button></div>`
  + (i.k === 'text' ? `<input data-ix="${n}" data-f="text" value="${esc(i.text)}">` : '')
  + (i.k === 'count' ? `<input data-ix="${n}" data-f="label" value="${esc(i.label)}"><input type="date" data-ix="${n}" data-f="date" value="${esc(i.date)}">` : '')
  + (i.k === 'timer' ? `<label>${t('i.min')}</label><input type="number" min="1" max="999" data-ix="${n}" data-f="min" value="${i.min || 25}">` : '')).join('')
  + `<div class="row" style="margin-top:8px"><select id="islsel">${ISL.map(k => `<option value="${k}">${t('i.' + k)}</option>`).join('')}</select><button id="addisl">${t('d.add')}</button></div>
     <label>${t('i.grow')}</label><input type="range" data-o="grow" min="0" max="100" value="${w.o.grow || 0}">
     <label><input type="checkbox" data-o="hideIdle" style="width:auto" ${w.o.hideIdle ? 'checked' : ''}> ${t('i.hide')}</label>`;
const appListHtml = w => `<label>${t('f.apps')}</label>` + w.o.items.map((i, n) =>
  `<div class="row"><span style="flex:1">${esc(i.name)}</span><button class="g" data-mv="${n},-1">${GI('arrowup')}</button><button class="g" data-mv="${n},1">${GI('arrowdown')}</button><button class="r" data-rm="${n}">${GI('close')}</button></div>`).join('')
  + `<div class="row" style="margin-top:6px"><button class="g" id="addapp">${t('d.addapp')}</button><button class="g" id="fillapps">${t('f.fillapps')}</button></div>`;
async function fillApps(w, n = 4) { // take the first apps from the start menu's "Pinned" group, with real icons
  const d = await api.startData(), g = (d.groups[0] || { apps: [] }).apps.slice(0, n);
  w.o.items = await Promise.all(g.map(async a => ({ name: a.name, path: a.path || '', uwp: a.uwp || '', icon: (a.path || a.uwp) ? await api.icon(a.path || 'uwp:' + a.uwp) : '' })));
  cache[w.id] = null; fill(); save();
}
const appsHtml = w => `<label><input type="checkbox" data-o="auto" style="width:auto" ${w.o.auto !== false ? 'checked' : ''}> ${t('dock.auto')}</label><label>${t('d.items')}</label>` + w.o.items.map((i, n) =>
  `<div class="row"><span style="flex:1">${esc(i.name || t('m.' + i.k))}</span><button class="g" data-mv="${n},-1">${GI('arrowup')}</button><button class="g" data-mv="${n},1">${GI('arrowdown')}</button><button class="r" data-rm="${n}">${GI('close')}</button></div>`).join('')
  + `<button class="g" id="addapp" style="margin-top:8px">${t('d.addapp')}</button><label>${t('d.addel')}</label>
     <div class="row"><select id="minisel">${MINI.map(k => `<option value="${k}">${t('m.' + k)}</option>`).join('')}</select><button id="addmini">${t('d.add')}</button></div>`;

function pStyle(b) {
  const ws = sel.map(id => L.find(x => x.id === id)).filter(Boolean);
  if (!ws.length) { b.innerHTML = `<p class="mut">${t('sel.none')}</p>`; b.oninput = b.onclick = null; return; }
  if (ws.length > 1) {
    b.innerHTML = `<b>${t('sel.multi', { n: ws.length })}</b><div class="row" style="margin-top:12px"><button id="grp">${t('group')}</button><button class="r" id="del">${t('del')}</button></div>`;
    b.oninput = null; b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.id === 'grp') group(); else if (x.id === 'del') delSel(); };
    return;
  }
  const w = ws[0], s = w.s, D = TYPES[w.type];
  const rng = (k, lab, min, max, st) => `<label>${t(lab)}</label><input type="range" data-s="${k}" min="${min}" max="${max}" step="${st}" value="${s[k]}">`;
  const col = (k, lab) => `<label>${t(lab)}</label><input type="color" data-s="${k}" value="${s[k]}">`;
  let h = `<b>${t('t.' + w.type)}</b>
    <label><input type="checkbox" data-s="theme" style="width:auto" ${s.theme ? 'checked' : ''}> ${t('st.theme')}</label>
    <label><input type="checkbox" data-s="glass" style="width:auto" ${s.glass ? 'checked' : ''}> ${t('st.glass')}</label>
    <label><input type="checkbox" data-w="top" style="width:auto" ${w.top ? 'checked' : ''}> ${t('st.top')}</label>
    <label>${t('st.shape')}</label><select data-s="shape">${Object.keys(SHAPES).map(k => `<option value="${k}"${k === s.shape ? ' selected' : ''}>${t('shape.' + k)}</option>`).join('')}</select>
    <label>${t('st.fin')}</label><div class="fins">${['', ...FINISHES].map(k => `<div class="wf${k ? ' fin-' + k : ''}${k === (s.fin || '') ? ' on' : ''}" data-fin="${k}" title="${t('fin.' + (k || 'none'))}" style="background:${rgba(s.bg, Math.max(.6, s.a))};color:${s.c};--fbg:${s.bg};border-radius:9px">Aa</div>`).join('')}</div><button class="g" id="finall" style="width:100%;margin:4px 0">${t('fin.all')}</button><select data-s="fin">${['', ...FINISHES].map(k => `<option value="${k}"${k === (s.fin || '') ? ' selected' : ''}>${t('fin.' + (k || 'none'))}</option>`).join('')}</select>
    ${rng('rot', 'st.rot', -180, 180, 1)}${rng('r', 'st.r', 0, 80, 1)}${s.theme ? '' : col('bg', 'st.bg')}
    <label><input type="checkbox" data-s="grad" style="width:auto" ${s.grad ? 'checked' : ''}> ${t('st.grad')}</label>
    ${s.grad ? (s.theme ? '' : col('bg2', 'st.bg2')) + rng('ga', 'st.ga', 0, 360, 1) : ''}
    ${rng('a', 'st.a', 0, 1, 0.05)}${rng('blur', 'st.blur', 0, 40, 1)}${rng('bw', 'st.bw', 0, 12, 1)}${s.theme ? '' : col('bc', 'st.bc') + col('c', 'st.c')}${rng('fs', 'st.fs', 0.5, 2.5, 0.05)}
    <label>${t('st.font')}</label><input list="fonts" data-s="font" value="${esc(s.font)}"><datalist id="fonts">${FONTS.map(f => `<option value="${f}">`).join('')}</datalist>
    <button class="g" id="fontfile" style="margin-top:6px">${t('font.file')}</button>`;
  for (const [k, kind, lab] of (D && D.f) || []) {
    h += kind === 'applist' ? appListHtml(w)
      : kind === 'samples' ? `<label>${t(lab)}</label><select data-o="src"><option value="${String(w.o.src || '').startsWith('sample:') ? '' : esc(w.o.src || '')}">${t('opt.own')}</option>${SAMPLES.map(n => `<option value="sample:${n}"${w.o.src === 'sample:' + n ? ' selected' : ''}>${t('sp.' + n)}</option>`).join('')}</select>`
      : kind === 'folder' ? `<label>${t(lab)}</label><div class="row"><button class="g" id="pickdir">${t('f.pickdir')}</button>${w.o.folder ? `<button class="r" id="clrdir">${t('f.clrdir')}</button>` : ''}</div>${w.o.folder ? `<p class="mut">${esc(w.o.folder)}</p>` : ''}`
      : kind === 'bool' ? `<label><input type="checkbox" data-o="${k}" style="width:auto" ${w.o[k] ? 'checked' : ''}> ${t(lab)}</label>`
      : kind.startsWith('sel:') ? `<label>${t(lab)}</label><select data-o="${k}">${kind.slice(4).split(',').map(v => `<option value="${v}"${(w.o[k] || '') === v ? ' selected' : ''}>${t('opt.' + (v || 'none'))}</option>`).join('')}</select>`
      : kind === 'island' ? islandHtml(w) : kind === 'apps' ? appsHtml(w)
      : kind === 'file' ? `<label>${t(lab)}</label><button class="g" id="pick">${t('f.pick')}</button>`
      : kind === 'secret' ? `<label>${t(lab)}</label><div class="row"><input type="password" id="dctok" placeholder="${t('f.dcph')}" autocomplete="off"><button class="g" id="dcsave">${t('f.dcsave')}</button></div><p class="mut" id="dcmsg"></p><div id="dcw"></div>`
      : kind === 'area' ? `<label>${t(lab)}</label><textarea data-o="${k}" rows="3">${esc(w.o[k])}</textarea>`
      : kind === 'js' ? `<label>${t(lab)}</label><textarea class="code" data-o="${k}" rows="14" spellcheck="false">${esc(w.o[k])}</textarea><p class="mut">${t('c.jshelp')}</p>`
      : kind === 'code' ? `<label>${t(lab)}</label><textarea class="code" data-o="${k}" rows="10" spellcheck="false">${esc(w.o[k])}</textarea><p class="mut">${t('c.help')}<br><code>{{time}} {{hour}} {{min}} {{sec}} {{date}} {{weekday}} {{cpu}} {{ram}} {{bat}} {{charging}} {{title}} {{artist}} {{days}} {{label}} {{ring:cpu}} {{bar:ram}}</code></p>`
      : kind === 'date' ? dateField(k, lab, w.o[k])
      : `<label>${t(lab)}</label><input type="${kind}" data-o="${k}" value="${esc(w.o[k])}">`;
  }
  if (w.type === 'group') h += `<button id="ungrp" style="margin-top:12px">${t('ungroup')}</button>`;
  b.innerHTML = h + `<div class="row" style="margin-top:14px"><button class="g" id="dup">${t('dup')}</button><button class="r" id="del">${t('del')}</button></div>`;

  if (w.type === 'discord') dcWizard(w);
  b.oninput = e => {
    const x = e.target; if (x.id === 'dctok') return;
    if (x.dataset.dcch) { const ids = String(w.o.channels || '').split(/[\s,;]+/).filter(Boolean), i = ids.indexOf(x.dataset.dcch); if (x.checked && i < 0) { if (ids.length >= 5) { x.checked = false; return; } ids.push(x.dataset.dcch); } else if (!x.checked && i >= 0) ids.splice(i, 1); w.o.channels = ids.join(','); const ci = $('[data-o=channels]'); if (ci) ci.value = w.o.channels; Object.keys(FEED).forEach(k => { if (k.startsWith('discord|')) delete FEED[k]; }); cache[w.id] = null; fill(); save(); return; }
    if (w.type === 'pomo') delete TIMERS['p:' + w.id];
    if (x.dataset.w) { w[x.dataset.w] = x.checked; save(); return; }
    if (x.dataset.s) { const k = x.dataset.s; s[k] = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value; if (k === 'font') s.fontFile = ''; restyle(w); if (k === 'grad' || k === 'theme') pStyle(b); }
    if (x.dataset.ix !== undefined) { w.o.items[+x.dataset.ix][x.dataset.f] = x.type === 'number' ? +x.value : x.value; if (x.dataset.f === 'min') delete TIMERS[w.id + ':' + x.dataset.ix]; cache[w.id] = null; fill(); }
    else if (x.dataset.dt) { const k = x.dataset.dt, g = p => (b.querySelector(`[data-dt="${k}"][data-p="${p}"]`) || {}).value; const y = +g('y'), mo = +g('m'), dd = Math.min(+g('d'), new Date(y, mo, 0).getDate());
      if (y >= 1900 && y <= 2200) { w.o[k] = `${y}-${String(mo).padStart(2, '0')}-${String(dd).padStart(2, '0')}`; cache[w.id] = null; fill(); save(); } }
    else if (x.dataset.o) { w.o[x.dataset.o] = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value; cache[w.id] = null; fill(); if (w.type === 'island' || w.type === 'dock') style(els[w.id], w); }
    save();
  };
  b.onclick = async e => {
    const fz = e.target.closest('[data-fin]'); if (fz) { s.fin = fz.dataset.fin; restyle(w); save(); pStyle(b); return; }
    const x = e.target.closest('button'); if (!x) return; const d = x.dataset;
    const touch = () => { cache[w.id] = null; fill(); save(); };
    if (x.id === 'finall') { L.forEach(o => { if (o.type !== 'dock' && o.type !== 'island') { o.s.fin = s.fin || ''; restyle(o); } }); save(); return; }
    if (d.dc) { if (d.dc === 'refresh') dcWizard(w); else api.discordOpen(d.dc); return; }
    if (x.id === 'dcsave') { const inp = $('#dctok'), r = await api.discordToken(inp.value), m = $('#dcmsg'); inp.value = ''; if (m) m.textContent = r.ok ? (r.cleared ? t('f.dcremoved') : t('f.dcsaved') + ' (' + r.name + ')') : t(r.error === 'secure' ? 'f.dcsecure' : r.error === 'token' ? 'w.dctoken' : 'w.feederr'); Object.keys(FEED).forEach(k => { if (k.startsWith('discord|')) delete FEED[k]; }); touch(); dcWizard(w); return; }
    if (x.id === 'pick') { const f = await api.pickImage(); if (f) { w.o.src = f; touch(); } }
    else if (x.id === 'fontfile') { const f = await api.pickFont(); if (f) { s.font = f.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''); s.fontFile = f; delete loaded[s.font]; restyle(w); save(); pStyle(b); } }
    else if (x.id === 'addapp') { const a = await api.pickApp(); if (a) { w.o.items.push(a); touch(); pStyle(b); } }
    else if (x.id === 'addmini') { w.o.items.push({ k: $('#minisel').value }); touch(); pStyle(b); }
    else if ('rm' in d) { w.o.items.splice(+d.rm, 1); touch(); pStyle(b); }
    else if ('mv' in d) { const [n, dir] = d.mv.split(',').map(Number), a = w.o.items, m = n + dir; if (m >= 0 && m < a.length) { [a[n], a[m]] = [a[m], a[n]]; touch(); pStyle(b); } }
    else if (x.id === 'pickdir') { const f = await api.pickFolder(); if (f) { w.o.folder = f; touch(); pStyle(b); } }
    else if (x.id === 'clrdir') { w.o.folder = ''; touch(); pStyle(b); }
    else if (x.id === 'fillapps') { await fillApps(w, 6); pStyle(b); }
    else if (x.id === 'addisl') { w.o.items.push(newIsl($('#islsel').value)); touch(); pStyle(b); }
    else if (x.id === 'ungrp') ungroup(w);
    else if (x.id === 'dup') dup(w);
    else if (x.id === 'del') delSel();
  };
}

const LAYOUT_NAMES = { liquid: 'lay.liquid', nocturne: 'wel.nocturne', crimson: 'wel.crimson', focus: 'wel.focus', dash: 'wel.dash', music: 'wel.music', mine: 'wel.mine', neon: 'wel.neon', live: 'wel.live', studio: 'wel.studio', retro: 'wel.retro', gamer: 'wel.gamer', cozy: 'wel.cozy', school: 'wel.school', macos: 'wel.macos', macsimple: 'wel.macsimple', lock: 'wel.lock', monitor: 'wel.monitor', daylight: 'wel.daylight', control: 'wel.control', clear: 'wel.clear', bento: 'wel.bento', island: 'wel.island', min: 'wel.min', full: 'wel.full' };
const UPL = () => UP.map((u, i) => ({ ...u, i })).filter(u => u.layout);
function pPresets(b) {
  const one = sel.length === 1, cur = () => L.find(x => x.id === sel[0]);
  PV.forEach(w => walk([w], x => { if (els[x.id]) els[x.id].remove(); delete els[x.id]; delete cache[x.id]; })); PV = [];
  const LP = {}; Object.keys(LAYOUT_NAMES).forEach(k => { LP[k] = STARTERS[k](); PV.push(...LP[k]); });
  const card = (fn, attr, label, extra = '') => { const w = fn(); w.x = 0; w.y = 0; PV.push(w); return `<div class="pvc" ${attr}><div class="pvb" data-pv="${w.id}"></div><span>${esc(label)}</span>${extra}</div>`; };
  b.innerHTML = `<p class="mut">${t('pv.hint')}</p>
    <button id="mkliquid" style="width:100%">${t('lg.make')}</button>
    <b>${t('p.layouts')}</b>
    <div class="pvg">${Object.keys(LAYOUT_NAMES).map(k => `<div class="pvc" data-ls="${k}"><div class="pvb lay" data-lp="${k}"></div><span>${esc(t(LAYOUT_NAMES[k]))}</span></div>`).join('')}</div>
    <label>${t('p.layname')}</label><input id="plname">
    <div class="row" style="margin-top:8px"><button id="pslay">${t('p.savelay')}</button></div>
    <div class="pvg">${UPL().map(u => `<div class="pvc" data-lu="${u.i}"><div class="pvb lay"><i>${GI('layout')}</i></div><span>${esc(u.name)}</span><i class="pvx" data-lud="${u.i}">${GI('close')}</i></div>`).join('')}</div>
    <b>${t('p.widgets')}</b><div class="pvg">${Object.keys(WIDGET_PRESETS).map(k => card(WIDGET_PRESETS[k], `data-pw="${k}"`, t('pw.' + k))).join('')}</div>
    <b style="display:block;margin-top:14px">${t('pv.types')}</b><div class="pvg">${Object.keys(TYPES).map(k => card(() => mk(k, 0, 0), `data-pt="${k}"`, t('t.' + k))).join('')}</div>
    <b style="display:block;margin-top:14px">${t('p.mine')}</b>
    ${UP.some(x => x.widget) ? `<div class="pvg">${UP.map((u, n) => u.widget ? card(() => reID(structuredClone(u.widget)), `data-up="${n}"`, u.name, `<i class="pvx" data-ud="${n}">${GI('close')}</i>`) : '').join('')}</div>` : `<p class="mut">${t('p.empty')}</p>`}
    <label>${t('p.name')}</label><input id="pname">
    <div class="row" style="margin-top:8px"><button id="psave" ${one ? '' : 'disabled'}>${t('p.save')}</button></div>
    <div class="row"><button class="g" id="pimp">${t('p.import')}</button><button class="g" id="pexp" ${one ? '' : 'disabled'}>${t('p.export')}</button></div>
    <b style="display:block;margin-top:16px">${t('p.style')}</b>${one ? '' : `<p class="mut">${t('p.pickfirst')}</p>`}
    <div class="pg">${Object.keys(STYLE_PRESETS).map(k => `<button class="g" data-ps="${k}" ${one ? '' : 'disabled'}>${t('ps.' + k)}</button>`).join('')}</div>`;
  b.querySelectorAll('[data-lp]').forEach(box => { // the whole layout, scaled down to fit the card
    const ws = LP[box.dataset.lp], k = Math.min(box.clientWidth / SW, box.clientHeight / SH) || 0.05, wrap = document.createElement('div');
    wrap.style.cssText = `position:absolute;left:50%;top:50%;width:${SW}px;height:${SH}px;transform:translate(-50%,-50%) scale(${k});pointer-events:none`;
    build(ws, wrap, false); box.appendChild(wrap);
  });
  b.querySelectorAll('[data-pv]').forEach(box => { // draw each widget live in a small scaled box
    const w = PV.find(x => x.id === box.dataset.pv); if (!w) return;
    const k = Math.min(box.clientWidth / w.w, box.clientHeight / w.h, 1) || 0.3, wrap = document.createElement('div');
    wrap.style.cssText = `position:absolute;left:50%;top:50%;width:${w.w}px;height:${w.h}px;transform:translate(-50%,-50%) scale(${k});pointer-events:none`;
    build([w], wrap, false); box.appendChild(wrap);
  });
  fill();
  b.oninput = null;
  b.onclick = async e => {
    const ud = e.target.closest('[data-ud]'); if (ud) { UP.splice(+ud.dataset.ud, 1); api.setPresets(UP); return pPresets(b); }
    const lud = e.target.closest('[data-lud]'); if (lud) { UP.splice(+lud.dataset.lud, 1); api.setPresets(UP); return pPresets(b); }
    const ls = e.target.closest('[data-ls]'); if (ls) { if (['liquid', 'nocturne', 'bento', 'island', 'full', 'crimson', 'focus', 'dash', 'music', 'mine', 'neon', 'live', 'studio', 'retro', 'gamer', 'cozy', 'school', 'macos', 'macsimple', 'lock', 'monitor', 'daylight', 'control', 'clear'].includes(ls.dataset.ls)) replaceTaskbar(); L = STARTERS[ls.dataset.ls](); render(); save(); L.filter(y => y.type === 'apps').forEach(y => fillApps(y)); return; }
    const lu = e.target.closest('[data-lu]'); if (lu) { const u = UP[+lu.dataset.lu]; if (u) { L = reID(structuredClone(u.layout)); render(); save(); } return; }
    if (e.target.closest('#mkliquid')) { makeLiquid(); return pPresets(b); }
    if (e.target.closest('#pslay')) { const nm = $('#plname').value.trim() || t('p.layout'); UP.push({ name: nm, layout: structuredClone(L) }); api.setPresets(UP); return pPresets(b); }
    const c = e.target.closest('.pvc');
    if (c) { const d = c.dataset; if (d.pw) addNew(WIDGET_PRESETS[d.pw](), true); else if (d.pt) addNew(mk(d.pt, 0, 0), true); else if (d.up) addNew(reID(structuredClone(UP[+d.up].widget)), true); return; }
    const x = e.target.closest('button'); if (!x || x.disabled) return; const d = x.dataset;
    if (d.ps) { const w = cur(); w.s = { ...STYLE, ...STYLE_PRESETS[d.ps], rot: w.s.rot, fs: w.s.fs }; restyle(w); save(); }
    else if (x.id === 'psave') { const w = cur(); UP.push({ name: $('#pname').value.trim() || t('t.' + w.type), widget: structuredClone(w) }); api.setPresets(UP); pPresets(b); }
    else if (x.id === 'pexp') api.exportPreset(cur());
    else if (x.id === 'pimp') { const w = await api.importPreset(); const c2 = clean(w); if (c2) addNew(reID(norm([c2])[0])); }
  };
}

/* ===== Taskbar ===== */
function tbPayload() {
  if (!T.on) return { restore: true };
  const state = { default: 0, clear: 2, blur: 3, acrylic: 4, solid: 1 }[T.mode];
  const a = T.mode === 'clear' ? 0 : Math.round(T.alpha * 2.55);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(T.color.slice(i, i + 2), 16));
  const dk = L.find(w => w.type === 'dock'), mb = L.find(w => w.type === 'menubar' && w.y <= 6); return { top: mb ? mb.y + mb.h : 0, reserve: dockHidden ? 0 : dk && winSize() ? 48 : dk && T.snap !== false ? dk.h + 16 : 96, autohide: !!T.hide, gone: !!T.gone, align: T.align, state, color: ((a << 24) | (b << 16) | (g << 8) | r) | 0 };
}
function replaceTaskbar() { // the Widgdows dock replaces the Windows taskbar: hide it and keep it hidden
  T = { ...T, on: true, hide: true, gone: true, front: true }; api.taskbar(T, tbPayload());
  L.forEach(w => { if (w.type === 'dock') w.top = true; });
}
function pTaskbar(b) {
  const opt = (pre, keys, cur) => keys.map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${t(pre + k)}</option>`).join('');
  b.innerHTML = `<b>${t('tb.title')}</b>
    <label><input type="checkbox" data-t="on" style="width:auto" ${T.on ? 'checked' : ''}> ${t('tb.on')}</label>
    <label><input type="checkbox" data-t="hide" style="width:auto" ${T.hide ? 'checked' : ''}> ${t('tb.hide')}</label>
    <label><input type="checkbox" data-t="gone" style="width:auto" ${T.gone ? 'checked' : ''}> ${t('tb.gone')}</label>
    <label><input type="checkbox" data-t="front" style="width:auto" ${T.front ? 'checked' : ''}> ${t('tb.front')}</label>
    <label>${t('tb.glass')}</label><select data-sglass="1">${['acrylic', 'mica', 'off'].map(v => `<option value="${v}"${(SET.glass || 'acrylic') === v ? ' selected' : ''}>${t('gl.' + v)}</option>`).join('')}</select>
    <label><input type="checkbox" data-sdesk="1" style="width:auto" ${SET.desk !== false ? 'checked' : ''}> ${t('tb.desk')}</label>
    <label><input type="checkbox" data-sdots="1" style="width:auto" ${SET.dots === true ? 'checked' : ''}> ${t('mac.dots')}</label>
    <label><input type="checkbox" data-t="winsize" style="width:auto" ${T.winsize !== false ? 'checked' : ''}> ${t('tb.winsize')}</label>
    <label><input type="checkbox" data-t="snap" style="width:auto" ${T.snap !== false ? 'checked' : ''}> ${t('tb.snap')}</label>
    <label><input type="checkbox" data-t="center" style="width:auto" ${T.center !== false ? 'checked' : ''}> ${t('tb.center')}</label>
    <label>${t('tb.align')}</label><select data-t="align">${opt('a.', ['keep', 'left', 'center'], T.align)}</select>
    <label>${t('tb.mode')}</label><select data-t="mode">${opt('md.', ['default', 'clear', 'blur', 'acrylic', 'solid'], T.mode)}</select>
    <label>${t('tb.color')}</label><input type="color" data-t="color" value="${T.color}">
    <label>${t('tb.strength')}</label><input type="range" data-t="alpha" min="0" max="100" value="${T.alpha}">
    <button id="preset" style="margin-top:14px;width:100%">${t('tb.preset')}</button>
    <p class="mut">${t('tb.note')}</p>`;
  b.onclick = e => {
    if (e.target.id !== 'preset') return;
    replaceTaskbar();
    if (!L.some(x => x.type === 'dock')) { const w = mk('dock', 0, 0); w.x = snap((SW - w.w) / 2); w.y = SH - w.h - 20; L.push(w); render(); save(); }
    pTaskbar(b);
  };
  b.oninput = e => {
    const x = e.target, k = x.dataset.t; if (x.dataset.sdots) { SET.dots = x.checked; api.setSettings({ dots: x.checked }); drawDots(); return; } if (x.dataset.sglass) { SET.glass = x.value; api.setSettings({ glass: x.value }); return; } if (x.dataset.sdesk) { SET.desk = x.checked; api.setSettings({ desk: x.checked }); return; } if (!k) return;
    if (k === 'center' || k === 'snap') { L.forEach(w => { if (w.type === 'dock') cache[w.id] = null; }); fill(); }
    if (k === 'winsize') setTimeout(() => { L.forEach(w => { if (w.type === 'dock') { cache[w.id] = null; style(els[w.id], w); } }); fill(); save(); }, 0);
    if (k === 'front') { L.forEach(w => { if (w.type === 'dock') w.top = x.checked; }); render(); save(); }
    T[k] = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value;
    api.taskbar(T, tbPayload());
  };
}
function pApp(b) {
  b.innerHTML = `<label>${t('lang.title')}</label><select id="lang">${Object.keys(LOC).sort().map(k => `<option value="${k}"${k === LANG ? ' selected' : ''}>${esc(LOC[k]._name || k)}</option>`).join('')}</select><p class="mut">${t('lang.add')}</p>`;
  b.oninput = b.onclick = null; $('#lang').onchange = e => api.setSettings({ lang: e.target.value });
}
function applyLang() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
  $('#addType').innerHTML = Object.keys(TYPES).map(k => `<option value="${k}">${t('t.' + k)}</option>`).join('');
  $('#hint').textContent = APP ? t('app.hint') : t('hint', { n: Q.n || 1 });
  for (const k in cache) delete cache[k];
  fill(); panel();
}

/* ===== Welcome screen on first start ===== */
const at = (w, x, y) => { w.x = x; w.y = y; return w; };
const isl0 = () => at(mk('island', 0, 0), snap((SW - TYPES.island.w) / 2), 0);
function bento() { // the mosaic layout: glass tiles on a grid, scaled to your screen
  const k = Math.min(SW / 1402, SH / 886), ox = (SW - 1402 * k) / 2, oy = (SH - 886 * k) / 2;
  const glass = { glass: true, bg: '#c9ced6', a: 0.22, blur: 0, c: '#ffffff', r: Math.round(24 * k) };
  const P = (w, x, y, ww, hh, s = {}, o = {}) => { w.x = Math.round(ox + x * k); w.y = Math.round(oy + y * k); w.w = Math.round(ww * k); w.h = Math.round(hh * k); w.s = { ...w.s, ...glass, ...s }; Object.assign(w.o, o); return w; };
  const pic = n => { const w = mk('image', 0, 0); w.o.src = 'sample:' + n; return w; };
  const dk = mk('dock', 0, 0); dk.h = 72; dk.w = 900; dk.x = snap((SW - 900) / 2); dk.y = snap(SH - 72 - 16); dk.s = { ...dk.s, ...glass, bg: '#3a3f4a', a: 0.62, r: 22 }; dk.o.items = [{ k: 'start' }, { k: 'app', name: 'File Explorer', path: 'C:\\Windows\\explorer.exe' }, { k: 'running' }, { k: 'sep' }, { k: 'lang' }, { k: 'art' }, { k: 'battery' }, { k: 'cpu' }, { k: 'ram' }, { k: 'bell' }, { k: 'more' }, { k: 'sep' }, { k: 'recycle' }];
  return [
    P(mk('vinyl', 0, 0), 177, 176, 268, 268, { glass: false, bg: '#7a1219', a: 0.96 }),
    P(pic('red'), 457, 176, 128, 128), P(mk('clock', 0, 0), 597, 176, 268, 128), P(pic('night'), 877, 176, 128, 128),
    P(mk('analog', 0, 0), 1019, 176, 268, 268, {}, { date: true }),
    P(custom(268, 128, BATT_CARD), 457, 316, 268, 128), P(pic('landscape'), 737, 316, 268, 128),
    P(mk('media', 0, 0), 177, 456, 128, 128, { glass: false, bg: '#8e1b22', a: 0.95 }), P(pic('poster2'), 317, 456, 128, 128),
    P(mk('apps', 0, 0), 177, 596, 268, 128), P(pic('marble'), 977, 464, 168, 268), P(pic('poster'), 1159, 456, 128, 128), P(pic('vinyl'), 1159, 604, 128, 128),
    P(mk('count', 0, 0), 1162, 0, 240, 64, { r: Math.round(18 * k) }), dk
  ];
}
const CRIMSON = [{"type":"vinyl","x":378,"y":268,"w":436,"h":436,"o":{},"top":false,"s":{"bg":"#7a1219","a":0.96,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":true}},{"type":"image","x":833,"y":268,"w":208,"h":208,"o":{"src":"sample:red","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"clock","x":1061,"y":268,"w":436,"h":208,"o":{},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":1516,"y":268,"w":208,"h":208,"o":{"src":"sample:night","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"analog","x":1747,"y":268,"w":436,"h":436,"o":{"date":true},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":1289,"y":496,"w":436,"h":208,"o":{"src":"sample:landscape","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"media","x":1060,"y":500,"w":208,"h":208,"o":{},"top":false,"s":{"bg":"#8e1b22","a":0.1,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":830,"y":500,"w":208,"h":208,"o":{"src":"sample:poster2","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"apps","x":378,"y":951,"w":436,"h":208,"o":{"items":[]},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":1679,"y":736,"w":273,"h":436,"o":{"src":"sample:marble","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"image","x":1970,"y":720,"w":208,"h":208,"o":{"src":"sample:poster","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"image","x":610,"y":720,"w":208,"h":208,"o":{"src":"sample:vinyl","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"count","x":1520,"y":930,"w":140,"h":240,"o":{"label":"days until New Year","date":"2027-01-01"},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":29,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"dock","x":830,"y":1360,"w":900,"h":72,"o":{"auto":true,"items":[{"k":"start"},{"k":"app","name":"File Explorer","path":"C:\\Windows\\explorer.exe"},{"k":"running"},{"k":"sep"},{"k":"lang"},{"k":"art"},{"k":"battery"},{"k":"cpu"},{"k":"ram"},{"k":"vol"},{"k":"bell"},{"k":"more"},{"k":"sep"},{"k":"recycle"}]},"top":true,"s":{"bg":"#3a3f4a","a":0.62,"r":22,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"cpu","x":1980,"y":960,"w":210,"h":210,"o":{},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"ram","x":836,"y":726,"w":210,"h":210,"o":{},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":830,"y":950,"w":210,"h":210,"o":{"src":"sample:night","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"text","x":1060,"y":940,"w":440,"h":230,"o":{"text":"\"Be yourself; everyone else is already taken.\" – Oscar Wilde"},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"Times New Roman","fontFile":"","theme":true,"glass":false}},{"type":"apps","x":1060,"y":730,"w":600,"h":190,"o":{"items":[]},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":380,"y":720,"w":210,"h":210,"o":{"src":"sample:red","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}}]; // saved from the author's desktop: red mosaic with vinyl, clock, tiles, meters, quote and dock
function crimson() { // the saved layout, re-centered on whatever screen this is
  const k = structuredClone(CRIMSON), dx = Math.round(SW / 2 - 1280), dy = Math.round(SH / 2 - 720);
  k.forEach(w => { w.id = uid(); if (w.type === 'dock') { w.y = snap(SH - w.h - 8); w.x = snap((SW - w.w) / 2); } else { w.x += dx; w.y += dy; } });
  return norm(k);
}
const STARTERS = {
  min: () => [at(mk('clock', 0, 0), 100, 120)],
  island: () => [isl0(), at(mk('dock', 0, 0), snap((SW - 560) / 2), snap(SH - 110)), at(mk('clock', 0, 0), 100, 120), at(WIDGET_PRESETS.sys(), 100, 300)],
  full: () => [...DEFAULT(), isl0()],
  bento: () => bento(),
  crimson: () => crimson()
};
// More ready-made layouts (centered on any screen)
function pack(parts, style) { // parts: [type, dx, dy, w, h, options?] relative to the screen center
  const cx = SW / 2, cy = SH / 2, ws = parts.map(([ty, dx, dy, w, h, o]) => { const x = mk(ty, 0, 0); x.w = w; x.h = h; x.x = snap(cx + dx); x.y = snap(cy + dy); if (style) x.s = { ...x.s, ...style }; if (o) Object.assign(x.o, o); return x; });
  const dk = mk('dock', 0, 0); dk.h = 72; dk.w = 900; dk.x = snap((SW - 900) / 2); dk.y = snap(SH - 72 - 8); dk.s = { ...dk.s, ...(style || {}), r: 22 };
  return norm([...ws, dk, isl0()]);
}
const NEON = { bg: '#05010f', a: 0.78, blur: 0, r: 16, bw: 2, bc: '#00f0ff', c: '#d6fbff' }, PAPER = { bg: '#f4efe6', a: 0.95, blur: 0, r: 6, c: '#2a2622' }, SOFT = { bg: '#101820', a: 0.5, blur: 24, r: 28, c: '#eef4ff' }, SUN = { grad: true, bg: '#ff7a59', bg2: '#a83279', ga: 135, a: 0.92, r: 26, blur: 0, c: '#ffffff' };
const LIQUID = { bg: '#ffffff', a: 0.08, blur: 0, r: 30, c: '#ffffff', shape: 'rect', fin: 'liquid', glass: true };
STARTERS.focus = () => pack([['clock', -300, -220, 600, 260], ['weather', -300, 60, 290, 150], ['date', 10, 60, 290, 150], ['greeting', -300, 230, 600, 120]], SOFT);
STARTERS.dash = () => pack([['cpu', -520, -260, 240, 200], ['ram', -260, -260, 240, 200], ['disk', 0, -260, 240, 200], ['battery', 260, -260, 260, 200], ['calendar', -520, -40, 300, 300], ['weekbar', -200, -40, 420, 140], ['uptime', -200, 120, 200, 140], ['volume', 20, 120, 200, 140], ['dayprogress', 240, -40, 280, 140], ['yearprogress', 240, 120, 280, 140]], { bg: '#10141c', a: 0.7, blur: 14, r: 18, c: '#e8f0ff' });
STARTERS.music = () => pack([['vinyl', -520, -250, 440, 440], ['player', -50, -250, 560, 190], ['lyrics', -50, -40, 560, 230], ['media', -520, 210, 440, 120], ['clock', -50, 220, 560, 120]], SUN);
const MINE = [{"type":"moon","x":290,"y":160,"w":260,"h":260,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"clock","x":810,"y":160,"w":310,"h":260,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.5,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"yeardots","x":290,"y":440,"w":480,"h":280,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.45,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"weeknum","x":560,"y":160,"w":230,"h":120,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"dayprogress","x":790,"y":440,"w":220,"h":130,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"dock","x":320,"y":780,"w":900,"h":72,"o":{"auto":true,"items":[{"k":"start"},{"k":"wd"},{"k":"running"},{"k":"sep"},{"k":"lang"},{"k":"art"},{"k":"battery"},{"k":"cpu"},{"k":"ram"},{"k":"vol"},{"k":"bell"},{"k":"more"},{"k":"recycle"}]},"top":true,"s":{"bg":"#f4efe6","a":0.95,"r":22,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"island","x":580,"y":12,"w":380,"h":56,"o":{"items":[{"k":"media"},{"k":"clock"}],"grow":30,"hideIdle":true},"top":false,"s":{"bg":"#000000","a":1,"r":20,"blur":0,"c":"#ffffff","fs":1,"shape":"pill","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"image","x":1140,"y":160,"w":110,"h":260,"o":{"src":"sample:poster","fit":"cover","filter":"","hue":0,"tint":"#ff3b3b","tintA":0,"caption":"","folder":"","every":10},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"image","x":790,"y":590,"w":220,"h":120,"o":{"src":"sample:marble","fit":"cover","filter":"","hue":0,"tint":"#ff3b3b","tintA":0,"caption":"","folder":"","every":10},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"image","x":560,"y":290,"w":230,"h":130,"o":{"src":"sample:landscape","fit":"cover","filter":"","hue":0,"tint":"#ff3b3b","tintA":0,"caption":"","folder":"","every":10},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"text","x":1030,"y":440,"w":220,"h":280,"o":{"text":"\"Life is like riding a bicycle. To keep your balance, you must keep moving.\" – Albert Einstein"},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":0.6,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"Times New Roman","fontFile":"","theme":false,"glass":false}}];
STARTERS.mine = () => { // the author's own screen, re-centered on whatever screen this is
  const k = structuredClone(MINE), dx = Math.round(SW / 2 - 768), dy = Math.round(SH / 2 - 432);
  k.forEach(w => { w.id = uid(); if (w.type === 'dock') { w.y = snap(SH - w.h - 8); w.x = snap((SW - w.w) / 2); } else if (w.type === 'island') { w.x = snap((SW - w.w) / 2); } else { w.x += dx; w.y += dy; } });
  return norm(k);
};
STARTERS.live = () => pack([['discord', -520, -250, 360, 300], ['crypto', -140, -250, 300, 170], ['hn', 180, -250, 340, 300], ['sun', -140, -60, 300, 110], ['github', -520, 80, 360, 130], ['ping', -140, 70, 140, 140], ['fx', 20, 70, 140, 140], ['clock', 180, 80, 340, 130], ['todo', -520, 230, 360, 150], ['pomo', -140, 230, 300, 150], ['weather', 180, 230, 340, 150]], SOFT);
STARTERS.neon = () => pack([['clock', -520, -250, 520, 220], ['analog', 30, -250, 260, 260], ['binary', -520, 10, 340, 200], ['cpu', -160, 30, 240, 180], ['ram', 100, 30, 240, 180], ['count', -520, 240, 340, 130], ['worldclock', -160, 240, 240, 130], ['date', 100, 240, 240, 130]], NEON);
// 0.13.2 layouts with the newer widgets and finishes
STARTERS.studio = () => pack([['clock', -540, -270, 360, 170], ['calc', -540, -80, 230, 330], ['pomo', -290, -80, 200, 150], ['stopwatch', -290, 90, 200, 160], ['todo', -170, -270, 300, 170], ['habit', -70, -80, 320, 170], ['goal', -70, 110, 320, 140], ['sticky', 270, -270, 260, 230, { text: 'Today:\n- finish the report\n- gym at 18\n- call mom' }], ['weather', 270, -20, 260, 150], ['wotd', 270, 150, 260, 120]], { ...SOFT, fin: 'frost' });
STARTERS.retro = () => pack([['ledclock', -540, -270, 420, 150], ['flip', -100, -270, 330, 150], ['tearcal', 250, -270, 200, 230], ['wordclock', -540, -100, 320, 300], ['ball', -200, -100, 200, 200], ['dice', 20, -100, 210, 200], ['quote', -200, 120, 430, 130], ['binary', 250, -20, 290, 180], ['counter', 250, 180, 290, 110]], { bg: '#0a0a0a', a: 0.9, blur: 0, r: 10, c: '#ff4d3d', fin: 'crt' });
STARTERS.gamer = () => pack([['rings', -540, -270, 300, 300], ['gpu', -220, -270, 250, 145], ['cpu', -220, -110, 250, 140], ['ram', 50, -270, 240, 145], ['ping', 50, -110, 240, 140], ['procs', 310, -270, 230, 300], ['discord', -540, 50, 420, 270], ['clock', -100, 50, 390, 150], ['stopwatch', -100, 220, 190, 100], ['counter', 100, 220, 190, 100, { label: 'Wins' }], ['player', 310, 50, 230, 270]], { bg: '#05010f', a: 0.85, blur: 0, r: 16, c: '#f2e9ff', fin: 'neon' });
STARTERS.cozy = () => pack([['wordclock', -540, -270, 320, 300], ['tearcal', -200, -270, 200, 220], ['sticky', 20, -270, 250, 220], ['moon', 290, -270, 250, 220], ['quote', -200, -30, 470, 140], ['wotd', 290, -30, 250, 140], ['breathe', -540, 50, 320, 270], ['yeardots', -200, 130, 470, 190], ['weather', 290, 130, 250, 190]], { ...PAPER, fin: 'grain' });
STARTERS.school = () => { const da = LANG === 'da';
  const tt = da ? { mon: '08:00-08:45 Dansk\n08:50-09:35 Matematik\n10:00-10:45 Fransk\n10:50-11:35 Engelsk\n12:15-13:00 Historie', tue: '08:00-09:35 Matematik\n10:00-11:35 Fysik/kemi\n12:15-13:00 Dansk', wed: '08:00-08:45 Fransk\n08:50-10:25 Biologi\n10:50-12:25 Idræt', thu: '08:00-09:35 Dansk\n10:00-10:45 Engelsk\n10:50-12:25 Billedkunst', fri: '08:00-08:45 Matematik\n08:50-09:35 Fransk\n10:00-11:35 Samfundsfag' } : {};
  return pack([['clock', -540, -270, 330, 150], ['timetable', -540, -105, 330, 335, tt], ['calc', -195, -270, 235, 335], ['count', -195, 80, 235, 150, { label: da ? 'Vinterferie' : 'Winter break', date: '2027-02-15' }],
    ['todo', 55, -270, 300, 210, { items: da ? 'Matematik s. 42, opg. 1-6\nFransk: lær 20 gloser\nx Aflever danskstil' : 'Math p. 42, ex. 1-6\nFrench: learn 20 words\nx Hand in the Danish essay' }], ['pomo', 55, -45, 300, 140],
    ['notes', 55, 110, 300, 120, { text: da ? 'Husk idrætstøj onsdag' : 'Bring gym clothes on Wednesday' }],
    ['calendar', 370, -270, 200, 210], ['weather', 370, -45, 200, 140], ['wotd', 370, 110, 200, 120]], { ...SOFT, fin: 'frost' }); };
STARTERS.macos = () => { const k = pack([['macclock', -540, -270, 180, 180], ['macweather', -345, -270, 180, 180], ['maccal', -150, -270, 360, 180], ['macbatt', 225, -270, 340, 180],
  ['macremind', -540, -75, 375, 230], ['macnotes', -150, -75, 180, 230], ['player', 45, -75, 330, 140], ['macclock', 390, -75, 175, 175, { label: 'Tokyo', tz: 'Asia/Tokyo' }], ['image', 45, 80, 330, 150, { src: 'sample:landscape' }], ['yeardots', -540, 170, 375, 95], ['quote', -150, 170, 180, 95]], { bg: '#ffffff', a: 0.14, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' }); const mb = mk('menubar', 0, 0); mb.x = 0; mb.y = 0; mb.w = SW; mb.h = 32; k.forEach(x => { if (x.type === 'island') x.y = 0; else if (x.type !== 'dock') x.y += 16; }); return norm([mb, ...k]); };
STARTERS.lock = () => pack([['lockclock', -280, -290, 560, 230], ['macweather', -540, -40, 180, 180], ['maccal', -345, -40, 360, 180], ['macbatt', 30, -40, 340, 180], ['macremind', -540, 155, 375, 170], ['macstocks', -150, 155, 340, 170], ['macnotes', 205, 155, 165, 170], ['newyear', 390, -40, 175, 180]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
STARTERS.monitor = () => pack([['cpugraph', -540, -270, 420, 190], ['rings', -100, -270, 250, 250], ['gpu', 170, -270, 190, 120], ['ping', 170, -130, 190, 110], ['procs', 380, -270, 190, 250], ['macbatt', -540, -60, 420, 160], ['disk', -100, 0, 250, 120], ['ram', 170, 0, 190, 120], ['macstocks', 380, 0, 190, 200], ['clock', -540, 120, 420, 150], ['uptime', -100, 140, 460, 120]], { bg: '#121316', a: 0.9, blur: 0, r: 14, c: '#e9eef5', fin: 'carbon' });
STARTERS.daylight = () => pack([['lockclock', -540, -280, 520, 200], ['worldlist', 0, -280, 300, 200], ['macweather', 320, -280, 200, 200], ['dayring', -540, -60, 420, 170], ['sunarc', -100, -60, 300, 170], ['maccal', 220, -60, 300, 170], ['macnotes', -540, 130, 200, 170], ['quote', -320, 130, 420, 170], ['newyear', 120, 130, 400, 170]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
STARTERS.control = () => pack([['typodate', -540, -270, 380, 200], ['qtoggles', -140, -270, 380, 140], ['lockclock', 260, -270, 300, 200], ['macbatt', -140, -110, 380, 140], ['cpugraph', -540, -50, 380, 190], ['dayring', -140, 50, 380, 150], ['worldlist', 260, -50, 300, 250], ['macremind', -540, 160, 380, 150]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
STARTERS.clear = () => pack([['lockclock', -300, -300, 600, 210], ['typodate', -560, 140, 330, 170], ['dayring', -200, 170, 400, 140], ['since', 230, 170, 240, 140], ['worldlist', 260, -320, 300, 200]], { bg: '#000000', a: 0, blur: 0, r: 22, c: '#ffffff', shape: 'rect', fin: '' });
STARTERS.macsimple = () => { const k = pack([['maccal', -400, -150, 360, 175], ['macweather', -20, -150, 175, 175], ['image', 175, -150, 225, 175, { src: 'sample:landscape' }], ['macclock', -400, 45, 175, 175], ['macremind', -205, 45, 360, 175], ['macnotes', 175, 45, 225, 175]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
  const mb = mk('menubar', 0, 0); mb.x = 0; mb.y = 0; mb.w = SW; mb.h = 32; k.forEach(x => { if (x.type === 'island') x.y = 0; }); return norm([mb, ...k]); };
STARTERS.liquid = () => { // clear glass that bends the wallpaper, evenly spaced around the middle of the screen
  const k = pack([['lockclock', -420, -270, 540, 210], ['macweather', 140, -270, 210, 210], ['analog', 370, -270, 210, 210], ['player', -420, -40, 370, 170], ['maccal', -30, -40, 380, 170], ['macbatt', 370, -40, 210, 170], ['macremind', -420, 150, 370, 170], ['cpugraph', -30, 150, 380, 170], ['date', 370, 150, 210, 170]], LIQUID);
  k.forEach(x => { if (x.type !== 'dock' && x.type !== 'island') x.x -= 80; });
  const mb = mk('menubar', 0, 0); mb.x = 0; mb.y = 0; mb.w = SW; mb.h = 32; k.forEach(x => { if (x.type === 'island') x.y = 0; }); return norm([mb, ...k]); };
function makeLiquid() { // your own layout, every widget turned into clear glass; the old look is kept under Presets
  UP.push({ name: t('lg.before'), layout: structuredClone(L) }); api.setPresets(UP);
  walk(L, w => { if (w.type === 'group') return; w.s = { ...w.s, ...LIQUID, r: Math.max(w.s.r, 20), shape: w.s.shape, grad: false, bw: 0, theme: false }; }); render(); save(); toast(t('lg.done')); }
STARTERS.nocturne = () => { // 0.20 look: near-black glass, burgundy light, dot-matrix clock, take-apart watch, face, player
  const k = pack([['lockclock', -420, -230, 520, 200], ['watch', 120, -230, 200, 200], ['face', 340, -230, 200, 200], ['player', -420, -10, 360, 160], ['canvas', -40, -10, 360, 160], ['date', 340, -10, 200, 160]], { bg: '#120e10', a: 0.72, blur: 24, r: 28, c: '#ffffff', shape: 'rect' });
  const mb = mk('menubar', 0, 0); mb.x = 0; mb.y = 0; mb.w = SW; mb.h = 34; mb.o.look = 'pills'; mb.o.mat = 'frosted'; k.forEach(x => { if (x.type === 'island') x.y = 0; if (x.type === 'watch' || x.type === 'face') x.s = { ...x.s, ...EXTRA_TYPES[x.type].s }; }); return norm([mb, ...k]); };
function toast(msg) { const e = $('#toast'); e.textContent = msg; e.style.display = 'block'; setTimeout(() => { e.style.display = 'none'; }, 9000); }
async function dcWizard(w) { // Discord setup in the widget panel: steps, invite button and a channel picker
  const box = $('#dcw'); if (!box) return; const set = h => { const b2 = $('#dcw'); if (b2) b2.innerHTML = h; };
  const st = await api.discordStatus();
  if (!st || !st.has) { setTimeout(() => { const n = $('#dcw'); if (n && !String(w.o.channels || '').trim()) n.scrollIntoView({ block: 'center' }); }, 50); }
  if (!st || !st.has) return set(`<ol class="dcs"><li>${t('dc.s1')} <button class="g" data-dc="portal">${t('dc.portal')}</button></li><li>${t('dc.s2')}</li><li>${t('dc.s3')}</li></ol>`);
  set(`<p class="mut">…</p>`); const i = await api.discordInfo();
  if (!i || i.error) return set(`<p class="mut">${t(i && i.error === 'token' ? 'w.dctoken' : 'w.feederr')}</p><ol class="dcs"><li>${t('dc.s1')} <button class="g" data-dc="portal">${t('dc.portal')}</button></li></ol>`);
  const sel = String(w.o.channels || '').split(/[\s,;]+/).filter(Boolean);
  if (!sel.length) setTimeout(() => { const n = $('#dcw'); if (n) n.scrollIntoView({ block: 'center' }); }, 50);
  set(`<p class="mut">${t('dc.bot')} <b>${esc(i.name)}</b></p><div class="row"><button class="g" data-dc="invite">${t('dc.invite')}</button><button class="g" data-dc="refresh">${t('dc.refresh')}</button></div>`
    + (i.guilds.length ? `<p class="mut">${t('dc.pick')}</p>` + i.guilds.map(g => `<details${g.channels.some(c => sel.includes(c.id)) || i.guilds.length === 1 ? ' open' : ''}><summary>${esc(g.name)}</summary>${g.channels.map(c => `<label><input type="checkbox" data-dcch="${c.id}" style="width:auto"${sel.includes(c.id) ? ' checked' : ''}> # ${esc(c.name)}</label>`).join('')}</details>`).join('') : `<p class="mut">${t('dc.noguild')}</p>`));
}
/* ===== Start tour: the shortcuts and what they do (shown once, and from Help → Start tour) ===== */
const TOUR_V = '0.12';
const TOUR_KEYS = [[['Win'], 'tour.k.win'], [['Ctrl', 'Alt', 'Space'], 'tour.k.space'], [['Ctrl', 'Alt', 'E'], 'tour.k.e'], [['Ctrl', 'Alt', 'I'], 'tour.k.i'], [['Ctrl', 'Alt', 'T'], 'tour.k.t'], [['Esc'], 'tour.k.esc'], [['Enter'], 'tour.k.enter']];
function showTour(step = 0) {
  let el = $('#tour'); if (!el) { el = document.createElement('div'); el.id = 'tour'; document.body.appendChild(el); }
  const steps = [
    () => `<img src="assets/icon.png" width="56" height="56" alt=""><h2>${t('tour.1.t')}</h2><p>${t('tour.1.d')}</p>`,
    () => `<h2>${t('tour.2.t')}</h2><div class="tk">${TOUR_KEYS.map(([ks, d]) => `<div><span>${ks.map(k => `<kbd>${k}</kbd>`).join('+')}</span><p>${t(d)}</p></div>`).join('')}</div>`,
    () => `<h2>${t('tour.3.t')}</h2><ul>${[1, 2, 3, 4].map(i => `<li>${t('tour.3.' + i)}</li>`).join('')}</ul>`,
    () => `<h2>${t('tour.4.t')}</h2><ul>${[1, 2, 3, 4, 5].map(i => `<li>${t('tour.4.' + i)}</li>`).join('')}</ul>`,
    () => `<h2>${t('tour.5.t')}</h2><p>${t('tour.5.d')}</p>`
  ];
  step = Math.max(0, Math.min(steps.length - 1, step)); const last = step === steps.length - 1;
  el.style.display = 'flex';
  el.innerHTML = `<div class="tc">${steps[step]()}<div class="td2">${steps.map((_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>
    <div class="tb">${last ? '' : `<button class="g" data-tr="skip">${t('tour.skip')}</button>`}${step ? `<button class="g" data-tr="back">${t('tour.back')}</button>` : ''}<button data-tr="${last ? 'done' : 'next'}">${t(last ? 'tour.done' : 'tour.next')}</button></div></div>`;
  el.onclick = e => { const b = e.target.closest('[data-tr]'); if (!b) return; const a = b.dataset.tr;
    if (a === 'next') showTour(step + 1); else if (a === 'back') showTour(step - 1); else { el.style.display = 'none'; el.innerHTML = ''; SET.tour = TOUR_V; api.setSettings({ tour: TOUR_V }); } };
}
function showWelcome() {
  const el = $('#welcome'); el.style.display = 'flex';
  el.innerHTML = `<div class="wc"><img src="assets/icon.png" width="64" height="64" alt=""><h2>${t('wel.title')}</h2><p class="mut">${t('wel.sub')}</p>
    <div class="pg">${[['liquid', 'lay.liquid'], ['crimson', 'wel.crimson'], ['bento', 'wel.bento'], ['island', 'wel.island'], ['min', 'wel.min'], ['full', 'wel.full'], ['skip', 'wel.skip']].map(([k, l]) => `<button class="${k === 'liquid' ? '' : 'g'}" data-w="${k}">${t(l)}</button>`).join('')}</div></div>`;
  el.onclick = e => {
    const x = e.target.closest('button'); if (!x) return;
    L = x.dataset.w === 'skip' ? [] : STARTERS[x.dataset.w](); if (['liquid', 'bento', 'island', 'full', 'crimson', 'focus', 'dash', 'music', 'mine', 'neon', 'live', 'studio', 'retro', 'gamer', 'cozy', 'school', 'macos', 'macsimple', 'lock', 'monitor', 'daylight', 'control', 'clear'].includes(x.dataset.w)) replaceTaskbar(); render(); save(); L.filter(y => y.type === 'apps').forEach(y => fillApps(y)); el.style.display = 'none'; toast(t('wel.tip')); setTimeout(() => showTour(), 400);
  };
}

/* ===== Start ===== */
$('#add').onclick = () => openGallery();
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#wg').style.display === 'flex') closeGallery(); });
$('#done').onclick = () => api.setEdit(false);
$('#quit').onclick = () => api.quit();
$('#stage').addEventListener('pointerdown', e => { if (edit && e.target.id === 'stage') setSel([]); });
api.on('edit', v => { if (APP) return; edit = v; document.body.classList.toggle('edit', v); if (!v) sel = []; drawSel(); panel(); });
api.on('layout', d => { if (String(d.id) !== String(Q.d) || dragging) return; L = mine(norm(d.widgets || [])); render(); if (APP) panel(); }); // the overlay follows the editor live, and the editor follows changes made on the desktop
api.on('stats', d => Object.assign(S, d));
// Red / yellow / green buttons on every program window (drawn over the top-right corner, covering the Windows buttons)
function drawDots() {
  if (LAYER !== 'top' || APP) return; // red/yellow/green buttons on other windows: optional (Settings → macOS look)
  if (SET.dots !== true) { const h0 = document.getElementById('wdots'); if (h0 && h0.innerHTML) h0.innerHTML = ''; return; }
  let host = document.getElementById('wdots'); if (!host) { host = document.createElement('div'); host.id = 'wdots'; document.body.appendChild(host); host.addEventListener('click', e => { const b = e.target.closest('[data-wc]'); if (b) api.wctl(+b.dataset.h, b.dataset.wc); }); }
  const on = !S.fs && !dockHidden, z = S.z || [], ox = screenX, oy = screenY, W = 132, H = 32; let html = '';
  if (on) z.forEach((w, i) => {
    if (w.o) return; // the Widgdows editor itself: it only covers other windows' buttons
    const x = w.r - W, y = w.t + (w.m ? 0 : 1); if (x < ox || w.r > ox + innerWidth + 1 || y < oy - 2 || y > oy + innerHeight) return;
    if (z.slice(0, i).some(o => o.l < w.r && o.r > x && o.t < y + H && o.b > y)) return; // covered by a window in front (including the editor)
    html += `<div class="wd" style="left:${x - ox}px;top:${y - oy}px;width:${W}px;height:${H}px"><i data-wc="min" data-h="${w.h}" class="y"></i><i data-wc="max" data-h="${w.h}" class="g"></i><i data-wc="close" data-h="${w.h}" class="r"></i></div>`;
  });
  if (host.dataset.s !== html) { host.dataset.s = html; host.innerHTML = html; }
}
let dockHidden = false;
api.on('dock-toggle', h => { over = false; dockHidden = !!h; document.body.classList.toggle('nodock', dockHidden); if (T.on && !APP && LAYER === 'bottom' && Q.p !== '0') api.taskbar(T, tbPayload()); }); // only one window updates the taskbar, or the work area flips several times // Ctrl+Alt+T
api.on('bin', d => {
  const n = d.n | 0, prev = S.binN;
  if (prev === undefined) { S.binN = n; S.binFrom = binLvl(n); return; }
  if (n === prev) return;
  S.binFrom = binLvl(prev); S.binN = n; S.binAt = Date.now();
  const redo = () => { L.forEach(x => { if (x.type === 'dock') cache[x.id] = null; }); fill(); };
  redo(); setTimeout(redo, 2500);
});
api.on('media', d => { S.media = { ...(d || {}), at: Date.now() }; });
// Volume: when the level or mute changes, the dock shows a volume icon for 3 seconds
api.on('vol', d => {
  const old = S.vol; S.vol = d; if (QS.open && !QS.drag) qsDraw();
  if (old && (old.v !== d.v || old.m !== d.m)) {
    S.volFlash = Date.now() + 3000;
    setTimeout(() => { L.forEach(x => { if (x.type === 'dock') cache[x.id] = null; }); fill(); }, 3100);
    L.forEach(x => { if (x.type === 'dock') cache[x.id] = null; }); fill();
  }
});
api.on('art', u => { S.art = u || ''; });
api.on('glass', u => setWP(u));
api.on('wallpaper-changed', () => Promise.resolve(api.glass && api.glass()).then(setWP).catch(() => {}));
api.on('wins', d => { const all = d || []; const ff = all.find(x => x.name === '__fs__'); if (ff && ff.fg) { const fw = all.find(x => String(x.hwnd) === String(ff.fg) && x.name !== '__fs__'); if (fw) { S.fgApp = /^ApplicationFrameHost$/i.test(fw.name) ? (fw.title || fw.name) : fw.name; S.fgHwnd = fw.hwnd; } } S.fs = all.some(x => x.fs); S.wins = all.filter(x => !x.fs && x.name !== '__z__' && x.name !== '__fs__'); const zz = all.find(x => x.name === '__z__'); S.z = zz ? [].concat(zz.z || []) : []; drawDots(); document.body.classList.toggle('fsmode', !!S.fs && LAYER === 'top'); }); // a fullscreen app hides the dock layer
api.on('pin-app', it => { const dk = L.find(w => w.type === 'dock'); if (!dk) return toast('Add a dock first'); if (dk.o.items.some(i => (i.path || '') === (it.path || '') && (i.uwp || '') === (it.uwp || ''))) return; dk.o.items.splice(Math.max(0, dk.o.items.findIndex(i => i.k === 'more')), 0, { k: 'app', name: it.name, path: it.path || '', uwp: it.uwp || '' }); cache[dk.id] = null; render(); save(); });
api.on('taskbar-cfg', c => { T = c; if (edit && tab === 'taskbar') panel(); L.forEach(w => { if (w.type === 'dock') { cache[w.id] = null; if (els[w.id]) style(els[w.id], w); } }); fill(); });
api.on('settings', s => { SET = { ...SET, ...s }; THEME = { ...THEME, ...(SET.theme || {}) }; const old = LANG; LANG = resolveLang(SET.lang); if (LANG !== old) applyLang(); render(); });
if (navigator.getBattery) navigator.getBattery().then(b => { const u = () => S.bat = { level: b.level, charging: b.charging }; u(); b.onlevelchange = b.onchargingchange = u; }).catch(() => {});
Promise.all([api.load(Q.d), api.locales(), api.presets()]).then(([d, locs, up]) => {
  LOC = locs; UP = up || []; SYS = d.sys || {}; SET = d.settings || {};
  THEME = { ...THEME, ...(SET.theme || {}) }; LANG = resolveLang(SET.lang);
  if (d.taskbar) T = { ...T, ...d.taskbar };
  const first = APP && !d.widgets && Q.p === '1';
  L = d.widgets ? mine(norm(d.widgets)) : [];
  if (APP) { document.body.insertAdjacentHTML('afterbegin', '<div id="wbar"><i class="tl r" title="Close"></i><i class="tl y" title="Minimize"></i><i class="tl g" title="Maximize"></i><span class="tt">Widgdows</span></div>');
    $('#wbar').addEventListener('click', e => { const c = e.target.closest('.tl'); if (c) api.winCtl(c.classList.contains('r') ? 'close' : c.classList.contains('y') ? 'min' : 'max'); }); }
  if (APP) api.on('maxed', v => document.body.classList.toggle('maxed', !!v));
  if (APP) startApp();
  applyLang(); render(); setInterval(fill, 250); setInterval(moreSync, 250); const pollDisk = () => api.disk().then(d => { S.disk = d; S.diskAt = Date.now(); }).catch(() => {}); pollDisk(); setInterval(pollDisk, 60000);
  if (first) showWelcome(); else if (APP && d.widgets && SET.tour !== TOUR_V) setTimeout(() => showTour(), 700);
  if (!APP && Q.p !== '0') { api.taskbar(T, tbPayload()); const at = () => autoTheme(); if (document.readyState === 'complete') at(); else addEventListener('load', at); }
});


/* ===== Desktop-attached widgets: tell main where the buttons are, and replay clicks it catches on the desktop ===== */
if (!APP && LAYER !== 'top') {
  let last = '';
  setInterval(() => {
    const rs = [...document.querySelectorAll('.w [data-act],.w [data-launch],.w [data-focus],.w [data-uwp],.w [data-href],.w a[href]')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }).filter(b => b[2] > 2 && b[3] > 2);
    const k = JSON.stringify(rs); if (k !== last) { last = k; api.deskRects(rs); }
  }, 500);
  api.on('desk-click', p => { const el = document.elementFromPoint(p.x, p.y); if (!el) return;
    ['mousedown', 'mouseup', 'click'].forEach(type => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, view: window }))); });
}

/* ===== Right-click menu on dock apps: open, pin/unpin to the dock and the Start menu, file location, close ===== */
function ctxClose() { const m = document.getElementById('ctxm'); if (m) m.remove(); }
addEventListener('contextmenu', e => {
  if (APP && edit) return; const it = e.target.closest('.it[data-cx]'); if (!it) return; e.preventDefault(); ctxClose();
  const d = it.dataset, pinned = d.cx === 'pin', hw = d.focus, sg = ((SET.start || {}).groups || []), inStart = sg.some(g => g.apps.some(a => (a.path || '') === (d.path || '') && (a.uwp || '') === (d.uwp || '')));
  const items = [['open', hw ? t('cx.new') : t('cx.open'), 'play'], [pinned ? 'unpin' : 'pin', t(pinned ? 'cx.unpin' : 'cx.pin'), 'dock'], [inStart ? 'sunpin' : 'spin', t(inStart ? 'cx.sunpin' : 'cx.spin'), 'grid']];
  if (d.path && !/^uwp:/i.test(d.path)) items.push(['admin', t('cx.admin'), 'hand'], ['loc', t('cx.loc'), 'disk']);
  if (hw) items.push(['min', t('cx.min'), 'down'], ['close', t('cx.close'), 'close']);
  const m = document.createElement('div'); m.id = 'ctxm';
  m.innerHTML = `<b>${esc(d.name || '')}</b>` + items.map(([k, lab, ic], i) => `${k === 'admin' || k === 'min' ? '<hr>' : ''}<div class="cxi${k === 'close' ? ' red' : ''}" data-cxa="${k}">${GI(ic, '15')}<span>${esc(lab)}</span></div>`).join('');
  document.body.appendChild(m); const W = m.offsetWidth, H = m.offsetHeight;
  m.style.left = Math.max(6, Math.min(innerWidth - W - 6, e.clientX - W / 2)) + 'px'; m.style.top = Math.max(6, Math.min(innerHeight - H - 6, e.clientY - H - 10)) + 'px';
  LG.pop(m); m.addEventListener('mouseleave', () => { clearTimeout(m._t); m._t = setTimeout(ctxClose, 1800); }); m.addEventListener('mouseenter', () => clearTimeout(m._t));
  m.addEventListener('click', ev => { ev.stopPropagation(); const a = (ev.target.closest('[data-cxa]') || {}).dataset; if (!a) return; const app = { name: d.name || '', path: d.path || '', uwp: d.uwp || '' };
    if (a.cxa === 'open') { if (hw && app.path) api.launch(app.path); else it.click(); }
    else if (a.cxa === 'pin') api.pinApp(app); else if (a.cxa === 'unpin') api.unpinApp(app);
    else if (a.cxa === 'spin') api.pinStart(app, true); else if (a.cxa === 'sunpin') api.pinStart(app, false);
    else if (a.cxa === 'loc') api.showFile(app.path); else if (a.cxa === 'admin') api.runAdmin(app.path); else if (a.cxa === 'min' || a.cxa === 'close') api.wctl(hw, a.cxa);
    ctxClose(); api.hit(false); });
});
addEventListener('mousedown', e => { if (!e.target.closest('#ctxm')) ctxClose(); }, true);
api.on('unpin-app', it => { const dk = L.find(w => w.type === 'dock'); if (!dk) return; const n0 = dk.o.items.length; dk.o.items = dk.o.items.filter(i => !(i.k === 'app' && (i.path || '') === (it.path || '') && (i.uwp || '') === (it.uwp || ''))); if (dk.o.items.length !== n0) { cache[dk.id] = null; render(); save(); } });

/* ===== Quick Settings (dock button): sound out/in, devices, brightness ===== */
const QS_ICON = '<svg viewBox="0 0 24 24" width="56%" height="56%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
const QS = { open: false, dev: null, br: null, drag: '', tSend: {} };
const qsSend = (k, cmd) => { clearTimeout(QS.tSend[k]); const now = Date.now(); if (!QS.tSend[k + 'at'] || now - QS.tSend[k + 'at'] > 120) { QS.tSend[k + 'at'] = now; api.audio(cmd); } else QS.tSend[k] = setTimeout(() => { QS.tSend[k + 'at'] = Date.now(); api.audio(cmd); }, 130); };
const qsIco = (n, on) => GI(n === 'out' ? (on ? 'vol' : 'mute') : n === 'in' ? (on ? 'mic' : 'micoff') : 'sun', '100%');
function qsClose() { QS.open = false; const e = $('#qsp'); if (e) e.remove(); api.hit(false); }
function qsToggle(anchor) {
  if (QS.open) return qsClose();
  QS.open = true; api.audio('list'); api.audio('getbright'); api.sysGet('sys').then(d => { if (d) { QS.sys = d; qsDraw(); } });
  api.audioState().then(s => { if (s && s.dev) QS.dev = s.dev; if (s && s.br) QS.br = s.br; qsDraw(); });
  const p = document.createElement('div'); p.id = 'qsp'; document.body.appendChild(p);
  const r = anchor.getBoundingClientRect(), W = 330; p.style.left = Math.max(8, Math.min(innerWidth - W - 8, r.left + r.width / 2 - W / 2)) + 'px';
  if (r.top > innerHeight / 2) p.style.bottom = (innerHeight - r.top + 12) + 'px'; else p.style.top = (r.bottom + 12) + 'px';
  p.addEventListener('input', e => { const x = e.target; if (!x.dataset.qr) return; const k = x.dataset.qr, v = +x.value; QS.drag = k;
    if (k === 'br') { if (QS.br) QS.br.v = v; qsSend('br', 'bright ' + v); } else { if (S.vol) S.vol[k === 'out' ? 'v' : 'iv'] = v; qsSend(k, `vol ${k} ${v}`); }
    const lab = p.querySelector(`[data-qv="${k}"]`); if (lab) lab.textContent = v + '%'; });
  p.addEventListener('change', () => { QS.drag = ''; });
  p.addEventListener('mouseleave', () => { clearTimeout(QS.lt); QS.lt = setTimeout(() => { if (!QS.drag) qsClose(); }, 2500); }); // clicks in other apps never reach this window, so it closes itself
  p.addEventListener('mouseenter', () => clearTimeout(QS.lt));
  p.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-qa]'); if (!b) return; const a = b.dataset.qa, v = S.vol || {};
    if (a === 'mute-out') { v.m = !v.m; api.audio('mute out ' + (v.m ? 1 : 0)); }
    else if (a === 'mute-in') { v.im = !v.im; api.audio('mute in ' + (v.im ? 1 : 0)); }
    else if (a === 'dev') { api.audio('def ' + b.dataset.id); }
    else if (a === 'devs-out' || a === 'devs-in') { QS.list = QS.list === a ? '' : a; }
    else if (a.startsWith('tg:')) { const k = a.slice(3), cur = (QS.sys || {})[k]; if (!cur) { api.msOpen(k === 'wifi' ? 'wifi' : k === 'night' ? 'night' : 'bt'); qsClose(); return; } QS.sys = { ...QS.sys, [k]: cur === 'On' ? 'Off' : 'On' }; api.sysSet(k, QS.sys[k]).then(d => { if (d) { QS.sys = d; qsDraw(); } }); }
    else if (a.startsWith('ms:')) { api.msOpen(a.slice(3)); qsClose(); return; }
    else if (a === 'dark') { api.macTheme(matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark'); setTimeout(qsDraw, 700); }
    else if (a.startsWith('media:')) { api.mediaKey(a.slice(6)); if (a === 'media:playpause' && S.media) S.media.playing = !S.media.playing; }
    else if (a.startsWith('set:')) { api.settingsOpen(a.slice(4)); qsClose(); return; }
    qsDraw(); });
  qsDraw(); LG.pop(p);
}
function qsDraw() {
  const p = $('#qsp'); if (!p || QS.drag) return; const v = S.vol || { v: 0, m: false, iv: -1, im: false }, d = QS.dev, br = QS.br;
  const cur = f => d && (d[f] || []).find(x => x.def), list = f => d && d[f] && d[f].length ? `<div class="qd">${d[f].map(x => `<div class="qdi${x.def ? ' on' : ''}" data-qa="dev" data-id="${esc(x.id)}">${x.def ? GI('tick') : '<i></i>'}<span>${esc(x.name)}</span></div>`).join('')}</div>` : '';
  const slider = (k, val, on, label, sub, devKey) => `<div class="qc"><div class="qh"><b>${label}</b><small data-qv="${k}">${val < 0 ? '–' : val + '%'}</small></div>
    <div class="qs">${k === 'br' ? `<span class="qi">${qsIco('br')}</span>` : `<span class="qi qb${on ? '' : ' off'}" data-qa="mute-${k}">${qsIco(k, on)}</span>`}<input type="range" min="0" max="100" value="${Math.max(0, val)}" data-qr="${k}"${val < 0 ? ' disabled' : ''}></div>
    ${devKey ? `<div class="qdev" data-qa="devs-${k}"><span>${esc(sub || t('qs.nodev'))}</span>${GI(QS.list === 'devs-' + k ? 'up' : 'down')}</div>${QS.list === 'devs-' + k ? list(devKey) : ''}` : sub ? `<p class="qn">${sub}</p>` : ''}</div>`;
  const sy = QS.sys || {}, tile = (k, ic, lab, on) => `<div class="qt2${on === false ? ' off' : ''}" data-qa="${k}">${GI(ic, '100%')}<span>${lab}</span></div>`;
  p.innerHTML = `<div class="qtl">${tile('tg:wifi', 'wifi', t('qs.wifi'), sy.wifi ? sy.wifi === 'On' : undefined)}${tile('tg:bluetooth', 'bt', 'Bluetooth', sy.bluetooth ? sy.bluetooth === 'On' : undefined)}${tile('dark', 'moon', t('qs.dark'), matchMedia('(prefers-color-scheme: dark)').matches)}${tile('tg:night', 'sun', t('qs.night'), sy.night ? sy.night === 'On' : undefined)}${tile('ms:focus', 'bell', t('qs.focus'))}</div>
    ${(S.media || {}).title ? `<div class="qc qm">${S.art ? `<img src="${S.art}" alt="">` : ''}<div class="qmt"><b>${esc(S.media.title)}</b><small>${esc(S.media.artist || '')}</small></div><span data-qa="media:prev">${GI('prev')}</span><span data-qa="media:playpause">${GI(S.media.playing ? 'pause' : 'play')}</span><span data-qa="media:next">${GI('next')}</span></div>` : ''}
    ${slider('out', v.v, !v.m, t('qs.out'), (cur('out') || {}).name, 'out')}
    ${slider('in', v.iv == null ? -1 : v.iv, !v.im, t('qs.in'), (cur('in') || {}).name, 'in')}
    ${slider('br', br && br.n ? br.v : -1, true, t('qs.bright'), br && !br.n ? t('qs.nobright') : '', '')}
    <div class="qf"><span data-qa="ms:sound">${t('qs.more')}</span><span data-qa="ms:wifi">${t('qs.wifi')}…</span><span data-qa="set:home">${t('qs.all')}</span></div>`;
}
api.on('audio-dev', d => { QS.dev = d; qsDraw(); });
api.on('bright', d => { QS.br = d; qsDraw(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && QS.open) qsClose(); });

/* ===== Frosted glass: the picture behind glass widgets ===== */
function setWP(u) {
  WP = u || null; const r = document.documentElement.style;
  r.setProperty('--wp', WP ? `url("${WP}")` : 'none');
  if (!APP) { r.setProperty('--sw', innerWidth + 'px'); r.setProperty('--sh', innerHeight + 'px'); }
  document.body.classList.toggle('haswp', !!WP); if (APP && WP) $('#screen').style.backgroundImage = `url("${WP}")`;
  LG.size(SW, SH); LG.wall(WP).then(render);
}
Promise.resolve(api.glass && api.glass()).then(setWP).catch(() => {});

/* ===== Widget gallery: big live previews, opened from "+ Add widget" ===== */
let wgCat = 'all', wgQ = '';
function galleryItems() {
  const P = (k, cat) => ({ label: t('pw.' + k), cat, make: WIDGET_PRESETS[k] }), T_ = (k, cat) => ({ label: t('t.' + k), cat, make: () => mk(k, 0, 0) });
  return [P('sys', 'featured'), P('clock', 'featured'), P('battcard', 'featured'), P('vinyl', 'featured'), P('player', 'featured'), P('photo', 'featured'), P('bigclock', 'featured'), P('ring', 'featured'), P('apps', 'featured'), T_('face', 'featured'), T_('watch', 'featured'), T_('canvas', 'featured'),
    T_('clock', 'clocks'), T_('analog', 'clocks'), T_('count', 'clocks'), ...['date', 'worldclock', 'weeknum', 'weekbar', 'binary', 'decimal', 'calendar', 'dayprogress', 'yearprogress', 'yeardots', 'moon'].map(k => T_(k, 'clocks')),
    T_('battery', 'system'), T_('cpu', 'system'), T_('ram', 'system'), T_('volume', 'system'), T_('disk', 'system'), T_('uptime', 'system'),
    T_('media', 'media'), T_('vinyl', 'media'), T_('player', 'media'), T_('lyrics', 'media'),
    ...SAMPLES.map(n => ({ label: t('pw.photo') + ' · ' + t('sp.' + n), cat: 'photos', make: () => { const w = mk('image', 0, 0); w.o.src = 'sample:' + n; return w; } })), T_('image', 'photos'),
    ...['discord', 'crypto', 'hn', 'reddit', 'rss', 'github', 'fx', 'sun', 'aqi', 'ping', 'quake', 'iss', 'clip', 'wiki', 'stock', 'uv', 'wind'].map(k => T_(k, 'live')), ...['calc', 'pomo', 'stopwatch', 'todo', 'notes', 'counter', 'dice', 'quote', 'breathe'].map(k => T_(k, 'tools')), ...['gpu', 'procs', 'rings'].map(k => T_(k, 'system')), ...['flip', 'wordclock', 'ledclock', 'tearcal'].map(k => T_(k, 'clocks')), ...['menubar', 'pulsebar', 'macclock', 'maccal', 'macweather', 'macbatt', 'macremind', 'macnotes', 'macstocks', 'lockclock'].map(k => T_(k, 'mac')), ...['cpugraph', 'qtoggles'].map(k => T_(k, 'system')), ...['typodate'].map(k => T_(k, 'clocks')), ...['newyear', 'gradclock', 'worldlist', 'dayring', 'sunarc'].map(k => T_(k, 'clocks')), ...['birthday', 'countlist', 'focus', 'since', 'weekend', 'workday', 'timetable', 'habit', 'goal', 'age', 'ball', 'wotd', 'sticky'].map(k => T_(k, 'tools')),
    T_('weather', 'other'), T_('greeting', 'other'), T_('text', 'other'), T_('custom', 'other'), T_('apps', 'other'), T_('island', 'other'), T_('dock', 'other'),
    ...UP.filter(u => u.widget).map(u => ({ label: u.name, cat: 'mine', make: () => reID(structuredClone(u.widget)) }))];
}
function clearGV() { GV.forEach(w => walk([w], x => { if (els[x.id]) els[x.id].remove(); delete els[x.id]; delete cache[x.id]; })); GV = []; }
function openGallery() { $('#wg').style.display = 'flex'; drawGallery(); }
function closeGallery() { $('#wg').style.display = 'none'; clearGV(); }
function drawGallery() {
  const el = $('#wg'), cats = ['all', 'featured', 'mac', 'live', 'tools', 'clocks', 'system', 'media', 'photos', 'other', 'mine'], q = wgQ.toLowerCase();
  clearGV();
  const items = galleryItems().filter(i => (wgCat === 'all' || i.cat === wgCat) && (!q || i.label.toLowerCase().includes(q)));
  el.innerHTML = `<div class="wgh"><b>${t('wg.title')}</b><input id="wgq" placeholder="${t('wg.search')}" value="${esc(wgQ)}"><button class="g" id="wgx">${GI('close')}</button></div>
    <div class="wgc">${cats.map(c => `<button class="${c === wgCat ? 'on' : ''}" data-cat="${c}">${t('wg.' + c)}</button>`).join('')}</div>
    <div class="wgg">${items.map((it, i) => { const w = it.make(); w.x = 0; w.y = 0; if (SET.match !== false) applyStyle(w); GV.push(w);
      return `<div class="wgi" data-i="${i}"><div class="wgb" data-gv="${w.id}"></div><span>${esc(it.label)}</span></div>`; }).join('') || `<p class="mut">${t('sm.none')}</p>`}</div>
    <p class="mut wgf">${t('wg.match')}</p>`;
  el.querySelectorAll('[data-gv]').forEach(box => {
    const w = GV.find(x => x.id === box.dataset.gv); if (!w) return;
    const k = Math.min((box.clientWidth - 16) / w.w, (box.clientHeight - 16) / w.h, 1) || 0.4, wrap = document.createElement('div');
    wrap.style.cssText = `position:absolute;left:50%;top:50%;width:${w.w}px;height:${w.h}px;transform:translate(-50%,-50%) scale(${k});pointer-events:none`;
    build([w], wrap, false); box.appendChild(wrap);
  });
  fill();
  el.oninput = e => { if (e.target.id === 'wgq') { wgQ = e.target.value; const p = e.target.selectionStart; drawGallery(); const n = $('#wgq'); n.focus(); n.setSelectionRange(p, p); } };
  el.onclick = e => {
    if (e.target.id === 'wgx') return closeGallery();
    const c = e.target.closest('[data-cat]'); if (c) { wgCat = c.dataset.cat; return drawGallery(); }
    const card = e.target.closest('.wgi'); if (!card) return;
    addNew(items[+card.dataset.i].make(), true);
    const lab = card.querySelector('span'), old = lab.textContent; card.classList.add('ok'); lab.textContent = t('wg.added');
    setTimeout(() => { card.classList.remove('ok'); lab.textContent = old; }, 1200);
  };
}

/* ===== App window: preview of the screen, scaled to the window ===== */
function fit() {
  LG.size(SW, SH); railDrop(); const c = $('#canvas'), z = Math.max(0.1, Math.min((c.clientWidth - 28) / SW, (c.clientHeight - 28) / SH)), s = $('#screen').style;
  const r = document.documentElement.style; r.setProperty('--sw', SW + 'px'); r.setProperty('--sh', SH + 'px');
  ZOOM = z; s.setProperty('--sw', SW + 'px'); s.setProperty('--sh', SH + 'px'); s.setProperty('--z', z);
  s.setProperty('--ox', (c.clientWidth - SW * z) / 2 + 'px'); s.setProperty('--oy', (c.clientHeight - SH * z) / 2 + 'px');
}
async function startApp() {
  edit = true; document.body.classList.add('app', 'edit');
  SCR = await api.screens();
  const cur = SCR.find(s => s.id === String(Q.d)) || SCR[0]; if (cur) { SW = cur.w; SH = cur.h; }
  document.body.classList.add('lgw'); LG.panel($('#insp'), $('#rail')); ['#wg', '#toast'].forEach(q => $(q).classList.add('glp')); fit(); addEventListener('resize', fit);
  const sc = $('#scr');
  if (SCR.length > 1) { sc.style.display = ''; sc.innerHTML = SCR.map(s => `<option value="${s.id}"${s.id === String(Q.d) ? ' selected' : ''}>${t('scr')} ${s.n}${s.primary ? ' (main)' : ''} (${s.w}×${s.h})</option>`).join(''); sc.onchange = () => switchScreen(sc.value); }
  Promise.resolve(api.wallpaper(640)).then(u => { if (u && !WP) $('#screen').style.backgroundImage = `url(${u})`; }).catch(() => {});
}
async function switchScreen(id) {
  const s = SCR.find(x => x.id === String(id)); if (!s) return;
  Q.d = String(id); SW = s.w; SH = s.h; fit(); sel = [];
  const d = await api.load(Q.d); L = d.widgets ? norm(d.widgets) : []; render(); panel();
}

let moreOpen = false, dragI = null, dragX = 0, dragMoved = false; // the chevron in the dock lists the apps that run in the background
/* clicks on dock shortcuts also work outside editing */
let over = false;
// the Pulse island grows while the mouse is over it. Done on the widget box itself: the pill inside is redrawn every second
let islOn = null;
function islHover(tg) { const w = tg && tg.closest ? tg.closest('.w') : null, on = w && w.querySelector('.isl.pulse') && !APP ? w : null;
  if (on === islOn) return; clearTimeout(islHover.t);
  if (islOn) { const o = islOn, d = islOn._b; islHover.t = setTimeout(() => { o.classList.remove('iexp'); if (d) { o.style.left = d.l; o.style.width = d.w; o.style.height = d.h; } }, 250); }
  if (on) { if (!on._b) on._b = { l: on.style.left, w: on.style.width, h: on.style.height }; const W = Math.max(parseFloat(on._b.w), 420), H = Math.max(parseFloat(on._b.h) * 4.2, 170);
    on.style.left = (parseFloat(on._b.l) - (W - parseFloat(on._b.w)) / 2) + 'px'; on.style.width = W + 'px'; on.style.height = H + 'px'; on.classList.add('iexp'); }
  islOn = on; }
document.addEventListener('mouseleave', () => islHover(null));
// Pulse island as a notch: hidden above the screen edge while nothing plays; pointing at the top edge brings it down with the clock
let islPeek = false;
function islSync(px, py) {
  if (APP) return;
  document.querySelectorAll('.isl.pulse').forEach(p => { const w = p.closest('.w'); if (!w || w.closest('.pvb')) return; const r = w.getBoundingClientRect(), playing = p.classList.contains('on');
    if (px != null) { const inX = px >= r.left - 30 && px <= r.right + 30; islPeek = inX && py <= (islPeek ? r.top + r.height + 24 : 6); }
    w.classList.toggle('icol', p.dataset.ah === '1' && !playing && !islPeek && !w.classList.contains('iexp')); });
}
addEventListener('mousemove', e => islSync(e.clientX, e.clientY), true);
addEventListener('mousedown', e => { const a = e.target.closest && e.target.closest('.ixp [data-act]'); if (!a || APP) return; e.preventDefault(); e.stopPropagation(); islAct = Date.now(); api.mediaKey(a.dataset.act.slice(6)); }, true);
let islAct = 0;
setInterval(() => islSync(), 300);
addEventListener('mousedown', e => { // hold an app in the dock and drag it to another place
  if (edit || e.button !== 0) return;
  const el = e.target.closest('[data-di]'); if (!el) return;
  dragI = +el.dataset.di; dragX = e.clientX; dragMoved = false; api.hit(true);
});
addEventListener('mousemove', e => {
  if (edit) return;
  if (dragI !== null) {
    if (!dragMoved && Math.abs(e.clientX - dragX) < 6) return;
    dragMoved = true; const el = e.target.closest('[data-di]'), dk = L.find(w => w.type === 'dock'); if (!el || !dk) return;
    const to = +el.dataset.di; if (to === dragI) return;
    const [it] = dk.o.items.splice(dragI, 1); dk.o.items.splice(to, 0, it); dragI = to; cache[dk.id] = null; fill(); return;
  }
  const h = !!(e.target.closest && e.target.closest('[data-launch],[data-focus],[data-act],[data-uwp],[data-wc],#qsp,#mpopx,#ctxm,#mbm'));
  if (h !== over) { over = h; api.hit(h); }
  islHover(e.target);
});
addEventListener('mouseup', () => { // end the drag and save the new order
  if (dragI === null) return; const moved = dragMoved; dragI = null; over = false; api.hit(false);
  if (moved) { save(); }
});
addEventListener('click', e => {
  if (edit) return;
  if (dragMoved) { dragMoved = false; return; } // a drag is not a click
  if (e.target.closest('#qsp')) return; if (QS.open && !e.target.closest('[data-act=qs]')) qsClose();
  const el = e.target.closest('[data-launch],[data-focus],[data-act],[data-uwp]'); if (!el) return;
  const d = el.dataset;
  if (d.focus) api.focus(d.focus); else if (d.launch) api.launch(d.launch); else if (d.uwp) api.startLaunch({ uwp: d.uwp });
  else if (d.act && /^(pomo|sw|swr|todo|clip|calc|dice|quote|cnt|hab|ball|wotd|qtg):/.test(d.act)) x2Click(d.act);
  else if (d.act && d.act.startsWith('timer:')) timerToggle(d.act.slice(6)); else if (d.act && d.act.startsWith('media:')) { if (!(el.closest('.ixp') && Date.now() - islAct < 1500)) api.mediaKey(d.act.slice(6)); }
  else if (d.act === 'start') api.startToggle(); else if (d.act === 'qs') qsToggle(el); else if (d.act === 'more') { moreOpen = !moreOpen; moreSync(); L.forEach(x => { if (x.type === 'dock') cache[x.id] = null; }); fill(); } else if (d.act) api.act(d.act);
});
