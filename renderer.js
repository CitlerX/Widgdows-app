const $ = s => document.querySelector(s);
const Q = Object.fromEntries(new URLSearchParams(location.search)); // d = screen id, n = screen number, p = 1 for the primary screen
const LAYER = Q.layer === 'top' ? 'top' : 'bottom'; // overlay layer: 'top' sits on top of apps (widgets with top=true)
const APP = Q.mode === 'app', PREFS = APP && !!Q.set, MAIN = APP && !PREFS; // the app's window, or the window with its settings
const mine = list => APP ? list : list.filter(w => (LAYER === 'top') === !!w.top); // app window (editor) or overlay (display only)
let SW = innerWidth, SH = innerHeight, ZOOM = 1, SCR = [], liveQ = false;
const live = () => { if (!APP || liveQ) return; liveQ = true; setTimeout(() => { liveQ = false; api.live(Q.d, L); }, 30); };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SNAP = 10;
const S = { cpu: 0, ram: 0, media: {}, bat: null, wins: [] };
const ICONS = {}, pend = {}, els = {}, cache = {}, loaded = {};
let L = [], sel = [], edit = false, tab = PREFS ? Q.set : 'style', saveT, UP = [], off = 0;
let PV = [], GV = [], WP = null; // live previews (side panel / widget gallery) and the frosted-glass picture
let T = { on: false, winsize: false, hide: false, align: 'keep', mode: 'default', color: '#000000', alpha: 60 };
let BARS = []; // the dock and the menu bar, also when they live in the other layer
let LOC = {}, LANG = 'en', SYS = {}, SET = {};
let THEME = { bg: '#16181e', bg2: '#2a2f3a', c: '#f2f3f5', accent: '#7fb2ff' };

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
const SHADOW_BASE = `<style>*{box-sizing:border-box;margin:0}:host{display:flex;align-items:center;justify-content:center;width:100%;height:100%;text-align:center;padding:4cqmin}svg{width:100%;height:100%}.bar{display:block;width:80%;height:5cqmin;border-radius:9px;background:rgba(255,255,255,.15);overflow:hidden}.bar u{display:block;height:100%;background:var(--ac,#7fb2ff)}.rb{fill:none;stroke:rgba(255,255,255,.16);stroke-width:10}.rf{fill:none;stroke-width:10;stroke-linecap:round;stroke-dasharray:251;transform:rotate(-90deg);transform-origin:50% 50%}</style>`.replace(/rgba\(255,255,255,\.1[56]\)/g, 'color-mix(in srgb,currentColor 16%,transparent)');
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
const MINI = ['start', 'running', 'sep', 'downloads', 'recycle', 'more', 'clock', 'battery', 'cpu', 'ram', 'qs', 'wd'];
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
const runKey = r => (r.path || r.name || '').toLowerCase();
const runApps = all => { const m = new Map(); (S.wins || []).forEach(r => { const k = runKey(r); if (k && (all ? r.hwnd : r.vis !== false) && !m.has(k)) m.set(k, r); }); return m; };
function dockLines(a) { return a.filter((x, i, l) => !x.sep || (l.slice(0, i).some(y => !y.sep) && l[i + 1] && !l[i + 1].sep)); } // no line without something on both sides
function dockCount(o) { // how many icons and lines the dock has right now (the width follows the number of open apps)
  const run = runApps(), pinned = pinnedKeys(o), a = o.items.map(i => { const k = i.k || 'app'; return { sep: k === 'sep', n: k === 'running' ? [...run.keys()].filter(x => !pinned.has(x)).length : k === 'battery' ? +!!S.bat : +(k === 'app' || MINI.includes(k)) }; });
  const l = dockLines(a.filter(x => x.sep || x.n)); return { n: l.reduce((s, x) => s + (x.sep ? 0 : x.n), 0), sep: l.filter(x => x.sep).length };
}
const winSize = () => T.winsize === true; // the dock as wide as the screen and 48 px high, like the Windows taskbar
const MBH = 26, DGAP = 6; // menu bar height, and the air under the dock
function geo(w) {
  if (w.type === 'menubar') return { x: 0, y: 0, w: SW, h: MBH };
  if (w.type === 'dock' && winSize()) return { x: 0, y: SH - 48, w: SW, h: 48 };
  if (w.type === 'dock') { // the dock is as wide as its icons, around a fixed centre
    const c = dockCount(w.o), W = Math.round(Math.max(w.h, (c.n * 14 + c.sep * 5 + 3) * w.h / 16));
    return { x: Math.round((SW - W) / 2), y: SH - w.h - DGAP, w: W, h: w.h };
  }
  return { x: w.x, y: w.y, w: w.w, h: w.h };
}
// app icons, fetched once each
const icon = q => { if (q && ICONS[q] === undefined && !pend[q]) { pend[q] = 1; api.icon(q).then(u => { ICONS[q] = u || ''; soon(); }); } return ICONS[q]; };
const appName = r => /^ApplicationFrameHost$/i.test(r.name || '') ? r.title || r.name : r.app || r.name || '';
const TYPES = {
  clock: { w: 300, h: 150, o: {}, html: () => { const d = new Date();
    return `<div class="in">${big(timeStr(d), 38)}<small>${d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</small></div>`; } },
  analog: { w: 200, h: 200, o: { date: false }, f: [['date', 'bool', 'f.showdate']], html: o => {
    const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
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
      return `<div class="in"><svg viewBox="-50 -50 100 100" style="width:62%;height:62%"><circle r="${r}" fill="currentColor" opacity=".16"/><path d="${lit}" fill="currentColor" transform="${p > 0.5 ? 'scale(-1 1)' : ''}"/></svg><small>${pc}%</small></div>`; } },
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
  dock: { w: 560, h: 48, o: { items: [{ k: 'start' }, { k: 'app', name: 'File Explorer', path: 'C:\\Windows\\explorer.exe' }, { k: 'sep' }, { k: 'running' }, { k: 'sep' }, { k: 'downloads' }, { k: 'recycle' }] }, f: [['items', 'apps', 'd.items']],
    html: o => { // every item is a cell; .ii inside it is what magnification makes bigger (macos.js)
      const run = runApps(), runAll = runApps(true), pinned = pinnedKeys(o); // runAll has minimised windows too: a pinned app focuses its window instead of opening a new one
      const pic = (src, name) => src ? `<img src="${src}" alt="">` : `<div class="ph">${esc((name || '?')[0].toUpperCase())}</div>`;
      const it = (key, name, attrs, inner, dot) => `<div class="it" data-k="${esc(key)}" data-name="${esc(name)}" ${attrs}><div class="ii">${inner}</div>${dot ? `<i class="dot${dot === 2 ? ' on' : ''}"></i>` : ''}</div>`, front = r => r && (r.hwnd === S.fgHwnd ? 2 : 1); // a short line under open apps, a long one under the app in front
      const one = (i, n) => {
        const k = i.k || 'app';
        switch (k) {
          case 'app': { const r = i.uwp ? uwpWin(i) : runAll.get((i.target || i.path || '').toLowerCase());
            return it('a:' + (i.uwp || i.path), i.name, `data-di="${n}" ${r ? `data-focus="${r.hwnd}"` : i.uwp ? '' : `data-launch="${esc(i.path)}"`} data-cx="pin" data-path="${esc(i.path || '')}" data-uwp="${esc(i.uwp || '')}"`, pic(i.icon || icon(i.path || (i.uwp ? 'uwp:' + i.uwp : '')), i.name), front(r)); }
          case 'running': return [...run].filter(([x]) => !pinned.has(x)).map(([x, r]) => it('r:' + x, appName(r), `data-focus="${r.hwnd}" data-cx="run" data-path="${esc(r.path || '')}"`, pic(icon(r.path), appName(r)), front(r))).join('');
          case 'sep': return `<i class="sp" data-k="s${n}"></i>`;
          case 'start': return it('start', t('mb.apps'), 'data-act="start"', DOCK_ART.apps);
          case 'downloads': return it('downloads', t('mb.downloads'), 'data-pop="fan"', DOCK_ART.downloads);
          case 'recycle': return it('recycle', t('w.recycle'), 'data-act="recycle"', DOCK_ART.bin(binLvl(S.binN || 0)));
          case 'wd': return it('wd', 'Widgdows', 'data-act="editor"', '<img src="assets/icon.png" alt="">');
          case 'more': return it('more', t('mb.bg'), 'data-pop="bg"', `<div class="ph">${GI('up')}</div>`);
          case 'qs': return it('qs', t('qs.title'), 'data-pop="cc"', `<div class="ph">${GI('controls')}</div>`);
          case 'clock': { const [a, b] = hm(new Date()); return it('clock', t('m.clock'), '', `<div class="ph clk"><b>${a}</b><b>${b}</b></div>`); }
          case 'battery': return S.bat ? it('battery', t('m.battery'), '', ringSvg(Math.round(S.bat.level * 100), Math.round(S.bat.level * 100), 'var(--good)')) : '';
          case 'cpu': return it('cpu', t('m.cpu'), '', ringSvg(S.cpu, S.cpu, 'var(--acc)'));
          case 'ram': return it('ram', t('m.ram'), '', ringSvg(S.ram, S.ram, '#bf5af2'));
          default: return '';
        }
      };
      return `<div class="plate gl"><svg><path/></svg></div><div class="dkr">${dockLines(o.items.map((i, n) => ({ sep: i.k === 'sep', h: one(i, n) })).filter(x => x.h)).map(x => x.h).join('')}</div>`;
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
const norm = list => { list.forEach(w => {
  w.s = { ...STYLE, ...w.s }; if (w.type === 'group') norm(w.o.children);
  if (w.type === 'menubar') w.top = true;
  if (w.type === 'dock') w.o.items = (w.o.items || []).map(i => i.k === 'lang' ? { k: 'clock' } : i).filter(i => (i.k || 'app') === 'app' || MINI.includes(i.k)); // parts that now live in the menu bar
  if (w.type === 'island' && !w.o.look) w.o.look = 'pulse'; }); return list; };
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
function style(e, w) {
  const s = w.s, sh = SHAPES[s.shape] || {}, E = eff(s), G = geo(w), own = w.type === 'dock' || w.type === 'menubar'; loadFont(s);
  const wide = w.type === 'dock' && winSize(), liq = s.fin === 'liquid' || s.fin === 'frost', mine = L.includes(w) || PV.includes(w) || GV.includes(w);
  const gl = !own && mine && !sh.cp && (liq || s.glass || (s.blur > 0 && s.a > 0 && s.a < .95)); // glass: the blurred wallpaper behind it (glass.js) under a tint
  e.className = 'w' + (own ? ' own' : '') + (w.type === 'dock' ? ' dk' : '') + (wide ? ' wsz' : '') + (gl ? ' gl' : '') + (s.fin && !own ? ' fin-' + s.fin : '');
  Object.assign(e.style, { left: G.x + 'px', top: G.y + 'px', width: G.w + 'px', height: G.h + 'px', color: own || (liq && /^#f{6}$/i.test(E.c)) ? 'var(--tx)' : !mine && s.c === STYLE.c ? '' : E.c, // parts of a group take its colour
    transform: s.rot ? `rotate(${s.rot}deg)` : '', fontFamily: s.font ? `"${String(s.font).replace(/"/g, '')}", sans-serif` : '',
    borderRadius: own ? (wide ? '0' : w.type === 'dock' ? G.h * .27 + 'px' : '0') : sh.br || s.r + 'px', clipPath: sh.cp || '',
    background: own || gl ? 'none' : s.grad ? `linear-gradient(${s.ga}deg,${rgba(E.bg, s.a)},${rgba(E.bg2, s.a)})` : rgba(E.bg, s.a),
    border: s.bw && !own ? `${s.bw}px solid ${E.bc}` : '0' });
  if (w.type === 'menubar' && typeof barLook === 'function') barLook();
  const st = e.style; if (gl || own) LG.line(e, G.x, G.y);
  gl && s.fin !== 'liquid' ? st.setProperty('--glass', s.fin === 'frost' ? `color-mix(in srgb,${E.bg} 38%,transparent)` : rgba(E.bg, s.a)) : st.removeProperty('--glass');
  if (w.type === 'dock') { st.setProperty('--dh', G.h + 'px'); st.setProperty('--px', -G.x + 'px'); st.setProperty('--py', -G.y + 'px'); dockShape(e, G.w, G.h, [], 0, 0); }
  st.setProperty('--fbg', E.bg); st.setProperty('--fs', s.fs); E.ac ? st.setProperty('--ac', E.ac) : st.removeProperty('--ac');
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
/* The clocks and meters are drawn once a second, on the second, and at once when Windows reports something new (soon).
   Only what changed is touched (patch in glass.js), so nothing blinks, reloads or loses its place. */
function fill(list = L.concat(PV, GV)) {
  walk(list, w => {
    const D = TYPES[w.type], e = els[w.id]; if (!D || !e) return;
    if (w.type === 'island') { const a = islandActive(w); if (ACT[w.id] !== a) ACT[w.id] = a; }
    const h = D.html(w.o, w); if (cache[w.id] === h) return; cache[w.id] = h;
    const c = e.firstChild;
    if (w.type === 'custom') patch(c.shadowRoot || c.attachShadow({ mode: 'open' }), SHADOW_BASE + h);
    else if (w.type === 'dock') dockDraw(e, c, w, h); else patch(c, h);
    if (w.type === 'menubar') barLook();
  });
  if (typeof popDraw === 'function') popDraw();
}
/* The dock's background is one shape that rises over the icons that grow: a smooth line through the top of each icon. pts: [middle of the icon, how much it has grown] */
function dockShape(e, W, h, pts, grow, left) {
  const pl = e.querySelector('.plate'); if (!pl) return; const P = h * 1.8, T0 = h * .75 + 8, H = h + T0, r = e.classList.contains('wsz') ? 0 : h * .27, l = P - left, R = P + W + grow - left, f = v => v.toFixed(1);
  const p = [[l, pts.length ? pts[0][1] : 0], ...pts.map(([x, up]) => [P + x, up]), [R, pts.length ? pts.at(-1)[1] : 0]].map(([x, up]) => [x, T0 - up]), n = p.length - 1; p[0][0] += r; p[n][0] -= r;
  const m = p.map((q, i) => i && i < n ? (p[i + 1][1] - p[i - 1][1]) / (p[i + 1][0] - p[i - 1][0]) : 0);
  let d = `M${f(l + r)} ${f(H)}Q${f(l)} ${f(H)} ${f(l)} ${f(H - r)}V${f(p[0][1] + r)}Q${f(l)} ${f(p[0][1])} ${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i <= n; i++) { const a = p[i - 1], b = p[i], k = (b[0] - a[0]) / 3; d += `C${f(a[0] + k)} ${f(a[1] + m[i - 1] * k)} ${f(b[0] - k)} ${f(b[1] - m[i] * k)} ${f(b[0])} ${f(b[1])}`; }
  d += `Q${f(R)} ${f(p[n][1])} ${f(R)} ${f(p[n][1] + r)}V${f(H - r)}Q${f(R)} ${f(H)} ${f(R - r)} ${f(H)}Z`; pl.style.clipPath = `path("${d}")`; pl.querySelector('path').setAttribute('d', d);
}
function dockDraw(e, c, w, h) { // icons that move or come slide to their new place (only transforms: the dock itself is laid out once)
  const was = new Map(), x0 = parseFloat(e.style.left) || 0, w0 = parseFloat(e.style.width) || 0;
  c.querySelectorAll('[data-k]').forEach(i => was.set(i.dataset.k, x0 + i.offsetLeft)); patch(c, h); style(e, w);
  if (!was.size || edit || dragging || winSize()) return; const G = geo(w), o = { duration: 340, easing: SPRING, composite: 'add' };
  c.querySelectorAll('[data-k]').forEach(i => { const x = was.get(i.dataset.k), now = G.x + i.offsetLeft;
    if (x === undefined) i.animate([{ opacity: 0 }, { opacity: 1 }], 160); else if (Math.abs(x - now) > .5) i.animate([{ transform: `translateX(${x - now}px)` }, { transform: 'none' }], o); });
  if (MAG.w === e) { magMeasure(e); magDraw(); return; } if (w0 !== G.w) c.querySelector('.plate').animate([{ transform: `translateX(${x0 - G.x}px) scaleX(${w0 / G.w})` }, { transform: 'none' }], o);
}
const SPRING = getComputedStyle(document.documentElement).getPropertyValue('--spring').replace(/\s*340ms\s*$/, '');
let soonQ = false; const soon = () => { if (soonQ) return; soonQ = true; setTimeout(() => { soonQ = false; fill(L); }, 16); };
function tick() { fill(L); if (Math.floor(Date.now() / 1000) % 4 === 0) fill(PV.concat(GV)); setTimeout(tick, 1005 - Date.now() % 1000); }
function render() {
  const ids = new Set(); walk(L.concat(PV, GV), w => ids.add(w.id));
  for (const id in els) if (!ids.has(id)) { els[id].remove(); delete els[id]; delete cache[id]; }
  build(L, $('#stage'), true); fill(L); drawSel();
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
    if (sel.length === 1 && w.type !== 'dock' && w.type !== 'menubar') { const h = document.createElement('div'); h.className = 'rz'; h.addEventListener('pointerdown', ev => startResize(ev, w)); d.appendChild(h); }
    box.appendChild(d);
  });
}
function setSel(ids, keep) { sel = ids; drawSel(); if (!MAIN || keep) return; if (tab === 'style') pStyle($('#insp')); else if (ids.length) openTab('style'); }
const snap = v => Math.round(v / SNAP) * SNAP;
function startDrag(ev, w) {
  if (!edit) return;
  if (ev.shiftKey) { setSel(sel.includes(w.id) ? sel.filter(i => i !== w.id) : [...sel, w.id]); return; }
  if (!sel.includes(w.id)) setSel([w.id], true); // its settings slide in when the button is let go, so the desktop stays still under the pointer
  const items = sel.map(id => L.find(x => x.id === id)).filter(Boolean).map(x => ({ w: x, x: x.x, y: x.y })), sx = ev.clientX, sy = ev.clientY;
  const mv = e => { dragging = true; items.forEach(i => { if (i.w.type === 'dock' || i.w.type === 'menubar') return; i.w.x = snap(i.x + (e.clientX - sx) / ZOOM); i.w.y = snap(i.y + (e.clientY - sy) / ZOOM); style(els[i.w.id], i.w); }); drawSel(); live(); };
  const up = () => { dragging = false; items.forEach(i => style(els[i.w.id], i.w)); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); setSel(sel); save(); };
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
const tiles = () => L.filter(w => !w.top && w.type !== 'island' && w.type !== 'menubar');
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
  if (w.type === 'dock' || w.type === 'menubar') { w.x = 0; w.y = w.type === 'dock' ? SH - w.h - 8 : 0; return true; }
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
  L.push(w); render(); setSel([w.id], keep); save(); if (APP) popUp([w]); }
const popUp = ws => ws.forEach((w, i) => els[w.id] && els[w.id].animate([{ opacity: 0, scale: .86 }, { opacity: 1, scale: 1 }], { duration: 340, delay: i * 22, easing: SPRING, fill: 'backwards' }));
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
function delSel() { drop(L.filter(w => sel.includes(w.id))); L = L.filter(w => !sel.includes(w.id)); render(); setSel([]); save(); }
function dup(w) { const c = reID(structuredClone(w)); c.x += 20; c.y += 20; L.push(c); render(); setSel([c.id]); save(); }

/* ===== Taskbar ===== */
function tbPayload() {
  if (!T.on) return { restore: true };
  const state = { default: 0, clear: 2, blur: 3, acrylic: 4, solid: 1 }[T.mode];
  const a = T.mode === 'clear' ? 0 : Math.round(T.alpha * 2.55);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(T.color.slice(i, i + 2), 16));
  const ws = APP ? L : BARS, dk = ws.find(w => w.type === 'dock'); return { top: ws.some(w => w.type === 'menubar') ? MBH : 0, reserve: dockHidden || !dk ? 0 : winSize() ? 48 : dk.h + 16, autohide: !!T.hide, gone: !!T.gone, align: T.align, state, color: ((a << 24) | (b << 16) | (g << 8) | r) | 0 };
}
function replaceTaskbar() { // the Widgdows dock replaces the Windows taskbar: hide it and keep it hidden
  T = { ...T, on: true, hide: true, gone: true, front: true }; api.taskbar(T, tbPayload());
  L.forEach(w => { if (w.type === 'dock') w.top = true; });
}
function applyLang() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
  if (PREFS) $('#sq').placeholder = t('mb.search');
  for (const k in cache) delete cache[k];
  fill(); if (APP) panel();
}

/* ===== Start ===== */
$('#stage').addEventListener('pointerdown', e => { if (edit && e.target.id === 'stage') setSel([]); });
api.on('layout', d => { if (String(d.id) !== String(Q.d) || dragging) return; BARS = (d.widgets || []).filter(w => w.type === 'dock' || w.type === 'menubar'); L = mine(norm(d.widgets || [])); render(); if (MAIN && tab === 'style') pStyle($('#insp')); if (PREFS && tab === 'bar') pageDraw(); }); // the overlay follows the editor live, and the editor follows changes made on the desktop
api.on('stats', d => { Object.assign(S, d); });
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
api.on('dock-toggle', h => { over = false; dockHidden = !!h; document.body.classList.toggle('nodock', dockHidden); if (T.on && !APP && LAYER === 'bottom' && Q.p !== '0') api.taskbar(T, tbPayload()); }); // Ctrl+Alt+T. Only one window updates the taskbar, or the work area flips several times
api.on('bin', d => { S.binN = d.n | 0; soon(); });
api.on('media', d => { const m = S.media, n = { ...(d || {}), at: Date.now() }; S.media = n; if (!m || m.title !== n.title || m.playing !== n.playing || m.artist !== n.artist) soon(); });
api.on('vol', d => { S.vol = d; soon(); });
api.on('art', u => { S.art = u || ''; soon(); });
api.on('glass', u => setWP(u));
api.on('wallpaper-changed', () => Promise.resolve(api.glass && api.glass()).then(setWP).catch(() => {}));
api.on('wins', d => { // open windows (S.wins), where they are from the front to the back (S.z) and which app is in front
  const all = d || [], ff = all.find(x => x.name === '__fs__') || {}, zz = all.find(x => x.name === '__z__'), fw = ff.fg && all.find(x => x.hwnd && String(x.hwnd) === String(ff.fg));
  S.fgApp = fw ? appName(fw) : ''; S.fgHwnd = fw ? fw.hwnd : 0; S.fs = !!ff.fs; S.kb = ff.kb || S.kb; S.desk = ff.desk !== false;
  S.wins = all.filter(x => x.name !== '__z__' && x.name !== '__fs__'); S.z = zz ? [].concat(zz.z || []) : [];
  document.body.classList.toggle('fsmode', S.fs && LAYER === 'top'); // a full-screen app hides the dock and menu bar
  document.body.classList.toggle('away', !APP && LAYER !== 'top' && !S.desk && SET.mac_fade !== false); // the widgets step back while an app is in front
  drawDots(); if (!APP && document.readyState !== 'loading') { barLook(); popFg(); } soon(); });
api.on('pin-app', it => { const dk = L.find(w => w.type === 'dock'); if (!dk) return toast(t('d.nodock')); if (dk.o.items.some(i => (i.path || '') === (it.path || '') && (i.uwp || '') === (it.uwp || ''))) return; const rn = dk.o.items.findIndex(i => i.k === 'running'), at = rn < 0 ? dk.o.items.length : rn > 0 && dk.o.items[rn - 1].k === 'sep' ? rn - 1 : rn; dk.o.items.splice(at, 0, { k: 'app', name: it.name, path: it.path || '', uwp: it.uwp || '', ...(it.icon ? { icon: it.icon } : {}) }); cache[dk.id] = null; render(); save(); });
api.on('dock-item', it => { // a new name or icon for an app in the dock. An app that is only open is kept in the dock first
  const dk = L.find(w => w.type === 'dock'); if (!dk) return; const i = dk.o.items.find(i => (i.k || 'app') === 'app' && (i.path || '') === (it.path || '') && (i.uwp || '') === (it.uwp || '')); if (!i) { const at = dk.o.items.findIndex(x => x.k === 'running'); dk.o.items.splice(at < 0 ? dk.o.items.length : at, 0, { k: 'app', name: it.name, path: it.path || '', uwp: it.uwp || '', ...it.set }); } else Object.assign(i, it.set);
  cache[dk.id] = null; render(); save(); });
api.on('taskbar-cfg', c => { T = c; L.forEach(w => { if (w.type === 'dock') { cache[w.id] = null; if (els[w.id]) style(els[w.id], w); } }); fill(L); });
api.on('settings', s => { SET = { ...SET, ...s }; look(); THEME = { ...THEME, ...(SET.theme || {}) }; const old = LANG; LANG = resolveLang(SET.lang); if (LANG !== old) applyLang(); render(); });
if (navigator.getBattery) navigator.getBattery().then(b => { const u = () => { S.bat = b.charging && b.level === 1 && b.chargingTime === 0 && b.dischargingTime === Infinity ? null : { level: b.level, charging: b.charging }; }; u(); b.onlevelchange = b.onchargingchange = () => { u(); soon(); }; }).catch(() => {});
const loadedAll = new Promise(r => addEventListener('DOMContentLoaded', r)); // the answers from main can come before the scripts after this one have run
Promise.all([api.load(Q.d), api.locales(), api.presets(), loadedAll]).then(async ([d, locs, up]) => {
  LOC = locs; UP = up || []; SYS = d.sys || {}; SET = d.settings || {};
  THEME = { ...THEME, ...(SET.theme || {}) }; LANG = resolveLang(SET.lang);
  if (d.taskbar) T = { ...T, ...d.taskbar }; look();
  const first = MAIN && !d.widgets && Q.p === '1';
  BARS = (d.widgets || []).filter(w => w.type === 'dock' || w.type === 'menubar'); L = d.widgets ? mine(norm(d.widgets)) : [];
  if (APP) await startApp(); // knows the size of the screen before anything is placed on it
  applyLang(); render(); tick(); const pollDisk = () => api.disk().then(d => { S.disk = d; S.diskAt = Date.now(); }).catch(() => {}); pollDisk(); setInterval(pollDisk, 60000);
  if (first) showWelcome(); else if (MAIN) newDesign();
  if (!APP && Q.p !== '0') { api.taskbar(T, tbPayload()); const at = () => autoTheme(); if (document.readyState === 'complete') at(); else addEventListener('load', at); }
});


/* ===== Desktop-attached widgets: tell main where the buttons are, and replay clicks it catches on the desktop ===== */
if (!APP && LAYER !== 'top') {
  let last = '';
  setInterval(() => {
    const rs = [...document.querySelectorAll('.w [data-act],.w [data-launch],.w [data-focus],.w [data-uwp],.w [data-href],.w a[href]')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }).filter(b => b[2] > 2 && b[3] > 2);
    const k = JSON.stringify(rs); if (k !== last) { last = k; api.deskRects(rs); }
  }, 1500);
  api.on('desk-click', p => { const el = document.elementFromPoint(p.x, p.y); if (!el) return;
    ['mousedown', 'mouseup', 'click'].forEach(type => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, view: window }))); });
}
api.on('unpin-app', it => { const dk = L.find(w => w.type === 'dock'); if (!dk) return; const n0 = dk.o.items.length; dk.o.items = dk.o.items.filter(i => !((i.k || 'app') === 'app' && (i.path || '') === (it.path || '') && (i.uwp || '') === (it.uwp || ''))); if (dk.o.items.length !== n0) { cache[dk.id] = null; render(); save(); } });

/* ===== The picture the glass is made of, the accent colour and light/dark ===== */
function setWP(u) {
  WP = u || null; document.body.classList.toggle('haswp', !!WP);
  document.documentElement.style.setProperty('--wp', WP ? `url("${WP}")` : 'none'); LG.size(SW, SH); LG.wall(WP).then(() => { render(); if (!APP) barLook(); });
}
function look() { LG.accent(SET.accent); document.body.classList.toggle('dotnum', SET.mac_dot === true); }
Promise.all([api.glass(), loadedAll]).then(([u]) => setWP(u)).catch(() => {});

let dragI = null, dragX = 0, dragMoved = false;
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
  if (APP || !L.some(w => w.type === 'island' || w.type === 'pulsebar')) return;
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
const HIT = '[data-launch],[data-focus],[data-act],[data-uwp],[data-wc],[data-pop],.pop,.plate,.dkr';
const hitAt = e => { const h = pressed || !!(e.target.closest && e.target.closest(HIT)); if (h !== over) { over = h; api.hit(h); } }; // our windows let clicks through, except where there is something to click
let pressed = false;
addEventListener('mousemove', e => {
  if (edit) return;
  if (dragI !== null) {
    if (!dragMoved && Math.abs(e.clientX - dragX) < 6) return;
    dragMoved = true; const el = e.target.closest('[data-di]'), dk = L.find(w => w.type === 'dock'); if (!el || !dk) return;
    const to = +el.dataset.di; if (to === dragI) return;
    const [it] = dk.o.items.splice(dragI, 1); dk.o.items.splice(to, 0, it); dragI = to; cache[dk.id] = null; fill([dk]); return;
  }
  hitAt(e); islHover(e.target);
});
addEventListener('mouseup', () => { // end the drag and save the new order
  if (dragI === null) return; const moved = dragMoved; dragI = null; over = false; api.hit(false);
  if (moved) { save(); }
});
addEventListener('click', e => {
  if (edit) return;
  if (dragMoved) { dragMoved = false; return; } // a drag is not a click
  if (e.target.closest('.pop')) return; // menus and popovers handle their own (macos.js)
  const el = e.target.closest('[data-launch],[data-focus],[data-act],[data-uwp]'); if (!el) return;
  const d = el.dataset;
  if (d.focus) api.focus(d.focus); else if (d.launch) api.launch(d.launch); else if (d.uwp) api.startLaunch({ uwp: d.uwp });
  else if (d.act && /^(pomo|sw|swr|todo|clip|calc|dice|quote|cnt|hab|ball|wotd|qtg):/.test(d.act)) x2Click(d.act);
  else if (d.act && d.act.startsWith('timer:')) timerToggle(d.act.slice(6)); else if (d.act && d.act.startsWith('media:')) { if (!(el.closest('.ixp') && Date.now() - islAct < 1500)) api.mediaKey(d.act.slice(6)); }
  else if (d.act === 'start') api.startToggle(); else if (d.act) api.act(d.act);
});
