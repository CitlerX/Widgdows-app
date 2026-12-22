/* 0.17: Widgdows OS features in the desktop layer: working menu bar menus (system menu, the app in front, Window) and dock magnification.
   Loaded after renderer.js and uses its S, t, esc, api, edit and qsClose. */
const MBM = { open: '', sure: '' };
function mbmItems(k) {
  const app = S.fgApp || t('mb.desktop'), h = S.fgHwnd, win = a => () => { if (h) api.wctl(h, a); };
  if (k === 'system') return [['mb.about', () => api.settingsOpen('about')], ['-'], ['mb.settings', () => api.settingsOpen('home')], ['mb.update', () => api.msOpen('update')], ['-'],
    ['mb.sleep', () => api.power('sleep')], ['mb.restart', () => api.power('restart'), 1], ['mb.shutdown', () => api.power('shutdown'), 1], ['-'], ['mb.lock', () => api.power('lock')], ['mb.logout', () => api.power('logout'), 1]];
  if (k === 'app') return [[t('mb.hide').replace('{a}', app), win('min'), 0, !h], ['-'], [t('mb.quit').replace('{a}', app), win('close'), 0, !h]];
  return [['mb.minimize', win('min'), 0, !h], ['mb.zoom', win('max'), 0, !h], ['-'], ['mb.overview', () => api.ovOpen('overview')], ['mb.allapps', () => api.ovOpen('apps')], ['mb.search', () => api.ovOpen('search')], ['mb.widgets', () => api.openApp()]];
}
function mbmClose() { MBM.open = ''; MBM.sure = ''; const e = document.getElementById('mbm'); if (e) e.remove(); document.querySelectorAll('.mbar .mh.on').forEach(x => x.classList.remove('on')); api.hit(false); }
function mbmOpen(k, anchor) {
  mbmClose(); if (typeof qsClose === 'function' && QS.open) qsClose();
  MBM.open = k; anchor.classList.add('on');
  const m = document.createElement('div'); m.id = 'mbm'; document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(); m.style.left = Math.max(6, Math.min(innerWidth - 270, r.left)) + 'px'; m.style.top = (r.bottom + 4) + 'px';
  const draw = () => { m.innerHTML = mbmItems(k).map((x, i) => x[0] === '-' ? '<hr>' : `<div class="mi${x[3] ? ' off' : ''}" data-mi="${i}">${esc(MBM.sure === String(i) ? t('mb.sure') : t(x[0]))}</div>`).join(''); };
  draw(); LG.pop(m);
  m.addEventListener('click', e => { e.stopPropagation(); const el = e.target.closest('[data-mi]'); if (!el || el.classList.contains('off')) return; const it = mbmItems(k)[+el.dataset.mi];
    if (it[2] && MBM.sure !== el.dataset.mi) { MBM.sure = el.dataset.mi; draw(); return; } // restart, shut down and log out ask once more
    mbmClose(); it[1](); });
  m.addEventListener('mouseleave', () => { clearTimeout(MBM.lt); MBM.lt = setTimeout(mbmClose, 1800); }); // clicks in other apps never reach this window, so it closes itself
  m.addEventListener('mouseenter', () => clearTimeout(MBM.lt));
  api.hit(true);
}
addEventListener('click', e => {
  if (typeof edit !== 'undefined' && edit) return;
  const a = e.target.closest && e.target.closest('.mbar [data-act^="mbm:"]');
  if (a) { e.stopPropagation(); const k = a.dataset.act.slice(4); if (MBM.open === k) mbmClose(); else mbmOpen(k, a); return; }
  if (MBM.open && !e.target.closest('#mbm')) mbmClose();
}, true);
addEventListener('mouseover', e => { // with a menu open, pointing at another title opens that one
  if (!MBM.open) return; const a = e.target.closest && e.target.closest('.mbar [data-act^="mbm:"]');
  if (a && a.dataset.act.slice(4) !== MBM.open) mbmOpen(a.dataset.act.slice(4), a);
});

/* Dock magnification: icons grow smoothly with the pointer's distance, like the Widgdows OS dock (off: the old hover zoom) */
let magOn = false, magX = null;
function magApply(dock, x) {
  dock.querySelectorAll('.it').forEach(i => {
    if (i.dataset.act === 'more') return;
    const r = i.getBoundingClientRect(), d = Math.abs(x - (r.left + r.width / 2)) / (i.offsetWidth * 2.4);
    const v = `scale(${(1 + 0.5 * Math.max(0, 1 - d * d)).toFixed(3)})`; if (i.style.transform !== v) i.style.transform = v;
  });
}
addEventListener('mousemove', e => {
  if ((typeof edit !== 'undefined' && edit) || typeof SET === 'undefined' || SET.mac_mag === false) return;
  const dock = e.target.closest && e.target.closest('.w.dk');
  if (!dock) { if (magOn) { magOn = false; magX = null; document.querySelectorAll('.w.dk .it').forEach(i => { i.style.transform = ''; }); } return; }
  magOn = true; magX = e.clientX; magApply(dock, magX);
}, true);
// the dock redraws itself now and then (clock, running apps): keep the icons big while the pointer rests on it
setInterval(() => { if (magOn && magX !== null) document.querySelectorAll('.w.dk').forEach(d => magApply(d, magX)); }, 200);

/* Launching an app from the dock bounces its icon, like the Widgdows OS dock */
addEventListener('click', e => {
  if (typeof edit !== 'undefined' && edit) return;
  const it = e.target.closest && e.target.closest('.w.dk .it[data-launch],.w.dk .it[data-uwp]:not([data-focus])');
  if (!it || !(it.dataset.launch || it.dataset.uwp)) return;
  it.classList.remove('bnc'); void it.offsetWidth; it.classList.add('bnc'); setTimeout(() => it.classList.remove('bnc'), 1700);
}, true);

/* The desktop layers can start smaller than the screen (Windows fits new windows into the work area) and get their
   full size a moment later: follow it, or the dock and anything placed from the bottom edge sits too high */
addEventListener('resize', () => {
  if (APP || (SW === innerWidth && SH === innerHeight)) return;
  SW = innerWidth; SH = innerHeight; LG.size(SW, SH); L.forEach(w => { if (els[w.id]) style(els[w.id], w); }); fill();
});

/* The face widget looks at the pointer; the canvas widget gets its code once its sandboxed page is ready */
addEventListener('mousemove', e => {
  document.querySelectorAll('.w .face').forEach(f => { const r = f.getBoundingClientRect(); if (!r.width) return;
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 400) * 5;
    f.style.setProperty('--lx', (dx / d * k).toFixed(2) + 'px'); f.style.setProperty('--ly', (dy / d * k * 0.7).toFixed(2) + 'px'); });
}, true);
addEventListener('message', e => {
  if (e.data !== 'cv-ready') return;
  const f = [...document.querySelectorAll('iframe.cvf')].find(x => x.contentWindow === e.source); if (!f) return;
  const cs = getComputedStyle(f.closest('.w') || document.body);
  e.source.postMessage({ code: f.dataset.code || '', color: cs.color, bg: cs.backgroundColor }, '*');
});

/* Colour themes for Widgdows' own parts (menu bar, dock, menus, Quick Settings): Grey, Burgundy, True Black, Light */
let thNow = null;
setInterval(() => { const th = (typeof SET !== 'undefined' && SET.uitheme != null) ? SET.uitheme : 'glass'; document.body.classList.toggle('dotnum', typeof SET === 'undefined' || SET.mac_dot !== false); if (th === thNow) return; thNow = th;
  document.body.classList.remove('th-glass', 'th-grey', 'th-burgundy', 'th-black', 'th-light'); if (th) document.body.classList.add('th-' + th); L.forEach(w => { if (els[w.id] && (w.type === 'dock' || w.type === 'menubar')) style(els[w.id], w); }); }, 500);

/* Live waveform: what Windows plays (loopback capture, sound only) moves the island's bars and the wave in its player.
   Without a capture (other OS, or refused) the wave is drawn from a gentle made-up signal while music plays. */
let wvA = null; const wvF = new Uint8Array(128), wvT = new Uint8Array(256);
async function wvStart() { try { const st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }); st.getVideoTracks().forEach(t => t.stop());
  if (!st.getAudioTracks().length) throw 0; const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(st).connect(an); wvA = an; } catch { wvA = false; } }
(function wvLoop() { requestAnimationFrame(wvLoop);
  const on = document.querySelector('.isl.pulse.on'); if (!on) return;
  if (wvA === null) { wvA = 0; wvStart(); }
  const now = performance.now() / 1000;
  if (wvA) { wvA.getByteFrequencyData(wvF); wvA.getByteTimeDomainData(wvT); on.classList.add('live');
    on.querySelectorAll('.eq4 u').forEach((u, i) => { u.style.height = Math.max(15, wvF[2 + i * 7] / 2.55) + '%'; }); }
  else for (let i = 0; i < 256; i++) wvT[i] = 128 + 60 * Math.sin(i / 9 + now * 5) * Math.sin(i / 37 + now * 1.3);
  const c = on.querySelector('canvas.wv'); if (!c || !c.offsetWidth) return; const g = c.getContext('2d'); g.clearRect(0, 0, 600, 60);
  g.strokeStyle = getComputedStyle(document.body).getPropertyValue('--tha').trim() || '#ff453a'; g.lineWidth = 2.5; g.beginPath();
  for (let i = 0; i < 256; i++) { const x = i / 255 * 600, y = wvT[i] / 255 * 60; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); })();
