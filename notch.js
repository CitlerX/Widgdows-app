/* The Widgdows notch: its own window on top of all apps. Hides itself and unfolds when the mouse touches the top. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NOTCH_DEF = { on: false, mode: 'autohide', w: 200, h: 34, ew: 400, eh: 112, x: 0, flush: false, player: true,
  compact: [{ k: 'media' }, { k: 'clock' }], nook: [{ k: 'media' }, { k: 'week' }, { k: 'status', list: ['battery', 'network', 'cpu'] }], tray: [] };
const S = { cpu: 0, ram: 0, up: 0, media: {}, art: '', bat: null, online: navigator.onLine };
let LOC = {}, LANG = 'en', SET = {}, SYS = {}, CFG = { ...NOTCH_DEF }, st = 'hidden', tab = 'home', closeT = 0, peekT = 0, lastHit = null, lastTitle = '';
const TIM = {}, cache = {};
const nt = $('#nt');

/* ----- language and time format ----- */
const t = (k, v) => { let s = (LOC[LANG] || {})[k] ?? (LOC.en || {})[k] ?? k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
function resolveLang(pref) {
  if (!pref) pref = 'en'; // English unless the user picks something else
  if (pref !== 'auto' && LOC[pref]) return pref;
  for (const l of SYS.langs || []) { const p = l.slice(0, 2).toLowerCase(); if (LOC[l]) return l; if (LOC[p]) return p; }
  return LOC.en ? 'en' : Object.keys(LOC)[0] || 'en';
}
const okLoc = l => { try { l = String(l || '').replace('_', '-').split('.')[0]; return l && Intl.DateTimeFormat.supportedLocalesOf([l]).length ? l : ''; } catch { return ''; } }; // an invalid locale must never break the clock
const fmtLoc = () => SET.fmt === 'language' ? (okLoc((LOC[LANG] || {})._locale) || 'en-GB') : (okLoc(SYS.locale) || okLoc((LOC[LANG] || {})._locale) || 'en-GB');
const h12 = () => SET.fmt === 'language' ? undefined : (SYS.hour12 ?? undefined);
const hm = d => { const h = d.getHours(); return [String(h12() ? (h % 12 || 12) : h).padStart(2, '0'), String(d.getMinutes()).padStart(2, '0')]; };

/* ----- timer ----- */
const tmr = (key, it) => { const s = TIM[key] || (TIM[key] = { run: false, end: 0, left: (it.min || 25) * 60000 }); if (s.run) { s.left = Math.max(0, s.end - Date.now()); if (!s.left) { s.run = false; s.done = true; } } return s; };
const mmss = ms => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function timerToggle(key, it) {
  const s = tmr(key, it);
  if (s.run) { s.left = Math.max(0, s.end - Date.now()); s.run = false; } else { if (!s.left) s.left = (it.min || 25) * 60000; s.run = true; s.end = Date.now() + s.left; s.done = false; }
}

/* ----- content ----- */
function cell(i, key, compact) {
  const m = S.media || {}, playing = !!(m.title && m.playing), d = new Date();
  switch (i.k) {
    case 'media': return (compact ? playing : m.title) ? `<span class="ic"><i class="eq${playing ? ' on' : ''}"><u></u><u></u><u></u></i><span class="tx"><b>${esc(m.title)}</b>${m.artist ? `<small>${esc(m.artist)}</small>` : ''}</span></span>` : '';
    case 'clock': return `<span class="ic"><b>${hm(d).join(':')}</b></span>`;
    case 'battery': return S.bat ? `<span class="ic"><b>${Math.round(S.bat.level * 100)}%</b>${S.bat.charging ? `<small>${GI('bolt')}</small>` : ''}</span>` : '';
    case 'cpu': return `<span class="ic"><small>CPU</small><b>${S.cpu}%</b></span>`;
    case 'ram': return `<span class="ic"><small>RAM</small><b>${S.ram}%</b></span>`;
    case 'network': return `<span class="ic"><i class="dot${S.online ? ' on' : ''}"></i><small>${t(S.online ? 'nt.online' : 'nt.offline')}</small></span>`;
    case 'uptime': return `<span class="ic"><small>${t('i.uptime')}</small><b>${Math.floor(S.up / 3600)}h ${Math.floor(S.up % 3600 / 60)}m</b></span>`;
    case 'text': return `<span class="ic"><b>${esc(i.text)}</b></span>`;
    case 'count': return `<span class="ic"><b>${i.date ? Math.max(0, dayDiff(i.date)) : 0}</b><small>${esc(i.label)}</small></span>`;
    case 'timer': { const s = tmr(key, i); return `<span class="ic" data-a="timer:${key}" style="cursor:pointer"><b>${mmss(s.left)}</b><small>${s.run ? GI('pause') : GI('play')}</small></span>`; }
    default: return '';
  }
}
function weekHtml() {
  const d = new Date(), loc = fmtLoc(); let first = 1;
  try { const L = new Intl.Locale(loc), wi = L.weekInfo || (L.getWeekInfo && L.getWeekInfo()); if (wi && wi.firstDay) first = wi.firstDay % 7; } catch {}
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() - first + 7) % 7));
  const cells = [...Array(7)].map((_, i) => { const x = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return `<span class="dy${x.toDateString() === d.toDateString() ? ' td' : ''}"><small>${x.toLocaleDateString(loc, { weekday: 'narrow' })}</small><b>${x.getDate()}</b></span>`; }).join('');
  return `<div class="sec wk"><div class="mo">${d.toLocaleDateString(loc, { month: 'short' })}</div><div class="ds">${cells}</div><small class="td2">${t('nt.today')}: ${d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}</small></div>`;
}
function section(s, n) {
  const m = S.media || {}, playing = !!(m.title && m.playing);
  switch (s.k) {
    case 'media': return `<div class="sec media"><div class="art" style="${S.art ? `background-image:url(${S.art})` : ''}">${S.art ? '' : GI('note')}</div><div class="mt"><b>${esc(m.title || t('w.stopped'))}</b><span>${esc(m.artist || '')}</span>${m.dur ? (() => { const pos = Math.min(m.dur, (m.pos || 0) + (playing && m.at ? (Date.now() - m.at) / 1000 : 0)), f = x => Math.floor(x / 60) + ':' + String(Math.round(x) % 60).padStart(2, '0'); return `<div class="pgb"><small>${f(pos)}</small><i><u style="width:${pos / m.dur * 100}%"></u></i><small>${f(m.dur)}</small></div>`; })() : ''}
      <div class="ctl"><button data-a="prev">${GI('prev')}</button><button data-a="pp">${playing ? GI('pause') : GI('play')}</button><button data-a="next">${GI('next')}</button></div></div></div>`;
    case 'week': return weekHtml();
    case 'status': return `<div class="sec st">${(s.list || []).map(k => `<div class="chip">${cell({ k }, 'x', false)}</div>`).join('')}</div>`;
    case 'text': return `<div class="sec txt"><b>${esc(s.text)}</b></div>`;
    case 'timer': case 'count': return `<div class="sec"><div class="chip">${cell(s, 'o' + n, false)}</div></div>`;
    default: return '';
  }
}
const trayHtml = () => `<div class="sec tray">${(CFG.tray || []).map((it, n) => `<div class="tile" data-a="run:${n}" title="${esc(it.path)}">${it.icon ? `<img src="${it.icon}" alt="">` : `<span class="ph">${esc((it.name || '?')[0])}</span>`}<span>${esc(it.name)}</span><i class="x" data-a="rm:${n}">${GI('close')}</i></div>`).join('')}<div class="drop">${t('nt.drop')}</div></div>`;
function compactHtml() { const h = (CFG.compact || []).map((i, n) => cell(i, 'c' + n, true)).filter(Boolean).join('<i class="dv"></i>'); return h ? `<div class="cvi">${h}</div>` : ''; }
function fitCompact() { // the closed notch gets as wide as its content needs (up to 460 px)
  const i = $('#cv .cvi'), w = i ? Math.min(460, Math.max(CFG.w, i.offsetWidth + 44)) : CFG.w;
  nt.style.setProperty('--cw', w + 'px');
}
const IC = { prev: '<path d="M6 5v14M19 5 9 12l10 7z" fill="currentColor"/>', next: '<path d="M18 5v14M5 5l10 7-10 7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3.4"/>', play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>' };
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
function playerHtml() { // the compact player card, like the reference picture
  const m = S.media || {}, playing = !!(m.title && m.playing), dur = m.dur || 0, pos = Math.min(dur, (m.pos || 0) + (playing && m.at ? (Date.now() - m.at) / 1000 : 0)), f = x => Math.floor(x / 60) + ':' + String(Math.round(x) % 60).padStart(2, '0');
  return `<div class="pc"><div class="pr"><div class="pa" style="${S.art ? `background-image:url(${S.art})` : ''}">${S.art ? '' : GI('note')}</div><div class="pm2"><b>${esc(m.title || t('w.stopped'))}</b><span>${esc(m.artist || '')}</span></div><i class="eq${playing ? ' on' : ''}"><u></u><u></u><u></u><u></u></i></div>
  <div class="pgb"><small>${f(pos)}</small><i><u style="width:${dur ? pos / dur * 100 : 0}%"></u></i><small>${f(dur)}</small></div>
  <div class="pk"><button data-a="prev">${svg('prev')}</button><button class="mn" data-a="pp">${svg(playing ? 'pause' : 'play')}</button><button data-a="next">${svg('next')}</button></div></div>`;
}
function openHtml() {
  if (CFG.player) return playerHtml();
  const tabs = ['home', 'tray'].map(k => `<button class="tb${tab === k ? ' on' : ''}" data-a="tab:${k}">${t('nt.' + k)}</button>`).join('');
  return `<div class="hd"><div class="tabs">${tabs}</div><button class="gear" data-a="gear">${GI('gear')}</button></div><div class="bd">${tab === 'home' ? (CFG.nook || []).map(section).filter(Boolean).join('') : trayHtml()}</div>`;
}
function draw(force) {
  const c = compactHtml(), o = st === 'open' ? openHtml() : null;
  if (force || cache.c !== c) { cache.c = c; $('#cv').innerHTML = c; fitCompact(); }
  if (o !== null && (force || cache.o !== o)) { cache.o = o; $('#ov').innerHTML = o; }
}

/* ----- states: hidden → small notch → open ----- */
const cls = s => s + ' ' + (CFG.flush ? 'flush' : 'float');
function hit(v) { if (v !== lastHit) { lastHit = v; api.hit(v); } }
// the size changes once and the growth itself is one transform, so nothing is laid out again on the way
function setState(s) {
  const from = st, w = nt.offsetWidth, h = nt.offsetHeight; if (from === s) return;
  st = s; hit(s === 'open'); if (s !== 'hidden') draw(true);
  if (s === 'hidden') { nt.classList.add('hidden'); return; } // slides away at the size it has
  if (from === 'hidden') { nt.className = cls(s) + ' hidden now'; nt.offsetWidth; nt.className = cls(s); return; }
  nt.className = cls(s);
  const k = v => getComputedStyle(document.documentElement).getPropertyValue(v);
  nt.animate([{ transform: `translateX(-50%) scale(${w / nt.offsetWidth},${h / nt.offsetHeight})` }, { transform: 'translateX(-50%)' }], { duration: 340, easing: k('--ease').trim() || 'ease-out' });
}
const rest = () => CFG.mode === 'always' ? 'compact' : 'hidden';
function peek() { // activity (new song, timer done): show briefly and hide again
  if (st !== 'hidden') return; setState(CFG.player ? 'open' : 'compact'); clearTimeout(peekT);
  peekT = setTimeout(() => { if ((st === 'compact' || st === 'open') && !closeT && CFG.mode !== 'always') setState(rest()); }, 6000);
}
function onMove(e) {
  const r = nt.getBoundingClientRect(), trig = e.clientY <= 6 && Math.abs(e.clientX - innerWidth / 2) <= CFG.w / 2 + 24;
  const inside = e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 14;
  if (st === 'hidden' && trig) return setState('open');
  if (st === 'compact') { hit(inside); if (inside) return setState('open'); }
  if (st === 'open') { if (inside) { clearTimeout(closeT); closeT = 0; } else if (!closeT) closeT = setTimeout(() => { closeT = 0; setState(rest()); }, 380); }
}
document.addEventListener('mousemove', onMove);
document.addEventListener('mouseleave', () => { if (st === 'open' && !closeT) closeT = setTimeout(() => { closeT = 0; setState(rest()); }, 380); });

/* ----- clicks and dropped files ----- */
const saveNotch = patch => api.setSettings({ notch: { ...CFG, ...patch } });
nt.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
  if (k === 'tab') { tab = v; draw(true); }
  else if (k === 'gear') api.openApp();
  else if (k === 'prev' || k === 'next') api.mediaKey(k);
  else if (k === 'pp') api.mediaKey('playpause');
  else if (k === 'run') { e.stopPropagation(); const it = CFG.tray[+v]; if (it) api.launch(it.path); }
  else if (k === 'rm') { e.stopPropagation(); saveNotch({ tray: CFG.tray.filter((_, n) => n !== +v) }); }
  else if (k === 'timer') { const [w, n] = [v[0], +v.slice(1)]; const it = w === 'c' ? (CFG.compact || [])[n] : (CFG.nook || [])[n]; if (it) { timerToggle(v, it); draw(true); } }
});
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', async e => {
  e.preventDefault(); const items = [];
  for (const f of [...e.dataTransfer.files]) { const p = api.pathOf(f); if (p) items.push({ path: p, name: p.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''), icon: await api.icon(p) }); }
  if (items.length) { tab = 'tray'; saveNotch({ tray: [...(CFG.tray || []), ...items].slice(0, 24) }); }
});

/* ----- data from Widgdows ----- */
function applyCfg() {
  const s = nt.style; s.setProperty('--cw', CFG.w + 'px'); s.setProperty('--ch', CFG.h + 'px'); s.setProperty('--ew', CFG.ew + 'px'); s.setProperty('--eh', CFG.eh + 'px');
  s.setProperty('--ac', (SET.theme && SET.theme.accent) || '#7fb2ff');
  nt.className = cls(st); draw(true);
}
api.on('stats', d => { Object.assign(S, d); draw(); });
// the notch is always available: over apps, on the desktop and in fullscreen
api.on('media', m => { S.media = { ...(m || {}), at: Date.now() }; const title = S.media.title || ''; if (title !== lastTitle) { lastTitle = title; S.art = ''; if (title) peek(); } draw(); });
api.on('art', u => { S.art = u || ''; draw(); });
api.on('settings', s => {
  SET = { ...SET, ...s }; LANG = resolveLang(SET.lang); CFG = { ...NOTCH_DEF, ...(SET.notch || {}) };
  if (st !== 'open') { st = rest(); } applyCfg(); hit(st === 'open');
});
addEventListener('online', () => { S.online = true; draw(); }); addEventListener('offline', () => { S.online = false; draw(); });
if (navigator.getBattery) navigator.getBattery().then(b => { const u = () => { S.bat = { level: b.level, charging: b.charging }; draw(); }; u(); b.onlevelchange = b.onchargingchange = u; }).catch(() => {});
setInterval(() => { draw(); for (const k in TIM) { const s = tmr(k, {}); if (s.done) { s.done = false; peek(); } } }, 1000);
Promise.all([api.load('notch'), api.locales()]).then(([d, locs]) => {
  LOC = locs; SYS = d.sys || {}; SET = d.settings || {}; LANG = resolveLang(SET.lang); CFG = { ...NOTCH_DEF, ...(SET.notch || {}) };
  st = rest(); applyCfg(); hit(false);
});
