/* The full-screen overlays from Widgdows OS: Overview (every window side by side), Apps (all apps on full-screen pages),
   Search (Win+Space) and the app switcher (Win+Tab). main.js picks the mode and sends the data with 'ov-open'. */
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let D = {}, LOC = {}, LANG = 'en', lpPage = 0, lpSel = 0, srSel = 0, srRows = [], filesQ = '';
const t = k => (LOC[LANG] || {})[k] ?? (LOC.en || {})[k] ?? k;
api.locales().then(l => { LOC = l || {}; }).catch(() => {});
const ICONS = {};
const iconKey = a => a.path || (a.uwp ? 'uwp:' + a.uwp : '');
const iconHtml = (a, k) => { k = k ?? iconKey(a); return k ? `<img data-p="${esc(k)}" alt="">` : `<div class="ph">${esc((a.name || '?')[0].toUpperCase())}</div>`; };
function loadIcons(root) { // no real icon: the first letter on a coloured tile, never an empty box
  root.querySelectorAll('img[data-p]:not([src])').forEach(img => {
    const p = img.dataset.p, name = img.closest('[data-name]') ? img.closest('[data-name]').dataset.name : '?';
    const show = u => { if (u) img.src = u; else img.outerHTML = `<div class="ph">${esc((name || '?')[0].toUpperCase())}</div>`; };
    if (ICONS[p] !== undefined) show(ICONS[p]); else api.icon(p).then(u => { ICONS[p] = u || ''; show(ICONS[p]); }).catch(() => show(''));
  });
}
const act = a => api.ovAct(a);
const glass = { search: LG.pop($('#srb')), switch: LG.pop($('#swb')) }; // the glass under Search and the app switcher
const hide = () => act({ k: 'hide' });

/* ---------- Overview ---------- */
function drawOverview() {
  const ws = D.wins || [], g = $('#ovg');
  $('#ovn').style.display = ws.length ? 'none' : 'flex'; $('#ovn').textContent = t('ov.none');
  $('#ov .hint').textContent = t('ov.hint');
  // one size for all, so they fit: rows of windows that keep their shapes
  const W = innerWidth - 120, H = innerHeight - 150, n = Math.max(1, ws.length);
  let best = 0;
  for (let rows = 1; rows <= n; rows++) { const cols = Math.ceil(n / rows), h = Math.min((H - (rows - 1) * 60) / rows, (W - (cols - 1) * 40) / cols / 1.6, 420); if (h > best) best = h; }
  g.innerHTML = ws.map((w, i) => { const ar = Math.min(2.4, Math.max(.6, w.ar || 1.6)), h = Math.round(best), wd = Math.round(h * ar);
    const ic = w.path ? iconHtml(w, w.path) : w.appIcon ? `<img src="${w.appIcon}" alt="">` : `<div class="ph">${esc((w.title || '?')[0])}</div>`;
    return `<div class="win" data-i="${i}" data-name="${esc(w.title)}" style="animation-delay:${Math.min(i, 12) * 18}ms"><div class="pic" style="width:${wd}px;height:${h}px">${w.thumb ? `<img class="t" src="${w.thumb}" alt="">` : `<div class="big">${ic}</div>`}${w.min ? `<span class="min">${esc(t('ov.min'))}</span>` : ''}</div>
      <div class="ic">${ic}</div><div class="lab">${esc(w.title)}</div><div class="x" data-x="${i}" title="${esc(t('ov.close'))}">×</div></div>`; }).join('');
  loadIcons(g);
}
/* macOS-style motion: in Overview the windows fly from where they really are into the grid, and back when it closes */
const EASE = 'cubic-bezier(.2,.9,.3,1)', anims = [];
const run = (el, kf, o) => { const a = el.animate(kf, { duration: 300, easing: EASE, fill: 'both', ...o }); anims.push(a); return a; };
const fromRect = (pic, r) => { const b = pic.getBoundingClientRect(); return `translate(${r.x - b.left}px, ${r.y - b.top}px) scale(${r.w / b.width}, ${r.h / b.height})`; };
function flyIn() {
  run($('#ov .bk'), [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
  document.querySelectorAll('#ovg .win').forEach(el => { const w = D.wins[+el.dataset.i], pic = el.querySelector('.pic'); if (!w || !w.rect || w.min) return;
    el.style.animation = 'none'; pic.style.transformOrigin = '0 0';
    run(pic, [{ transform: fromRect(pic, w.rect) }, { transform: 'none' }], { duration: 420 });
    el.querySelectorAll('.ic').forEach(x => run(x, [{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], { duration: 420 })); });
}
function closeAnim() {
  document.querySelectorAll('.lgb').forEach(g => g.classList.remove('on')); const m = document.body.dataset.m, out = { duration: 240, easing: 'cubic-bezier(.4,0,.6,1)' };
  if (m === 'overview') {
    run($('#ov .bk'), [{ opacity: 1 }, { opacity: 0 }], out); run($('#ov .hint'), [{ opacity: 1 }, { opacity: 0 }], out);
    document.querySelectorAll('#ovg .win').forEach(el => { const w = D.wins[+el.dataset.i], pic = el.querySelector('.pic');
      el.querySelectorAll('.ic').forEach(x => run(x, [{ opacity: 1 }, { opacity: 0 }], { ...out, duration: 120 }));
      if (w && w.rect && !w.min) { pic.style.transformOrigin = '0 0'; run(pic, [{ transform: 'none' }, { transform: fromRect(pic, w.rect) }], out); } else run(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], out); });
  } else if (m === 'apps') run($('#lp'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.06)' }], out);
  else if (m === 'search') run($('#srb'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { ...out, duration: 160 });
  else if (m === 'switch') run($('#swb'), [{ opacity: 1 }, { opacity: 0 }], { ...out, duration: 120 });
}
$('#ov').addEventListener('click', e => {
  const x = e.target.closest('[data-x]'); if (x) { const w = D.wins[+x.dataset.x]; act({ k: 'close', hwnd: w.hwnd }); D.wins.splice(+x.dataset.x, 1); drawOverview(); return; }
  const el = e.target.closest('.win'); if (el) act({ k: 'focus', hwnd: D.wins[+el.dataset.i].hwnd }); else hide();
});

/* ---------- Apps (full-screen pages) ---------- */
const score = (name, q) => { const n = name.toLowerCase(); return n === q ? 4 : n.startsWith(q) ? 3 : n.split(/[\s\-_.]+/).some(w => w.startsWith(q)) ? 2 : n.includes(q) ? 1 : 0; };
const findApps = q => { q = q.toLowerCase().trim(); const a = D.apps || []; if (!q) return a; return a.map(x => [x, score(x.name, q)]).filter(x => x[1]).sort((x, y) => y[1] - x[1] || x[0].name.localeCompare(y[0].name)).map(x => x[0]); };
const grid = () => { const cols = innerWidth > 1700 ? 8 : innerWidth > 1100 ? 7 : 5, rows = innerHeight > 1000 ? 5 : 4; return { cols, rows, per: cols * rows }; };
function drawApps() {
  const list = findApps($('#lpq').value), G = grid(), pages = Math.max(1, Math.ceil(list.length / G.per));
  lpPage = Math.max(0, Math.min(pages - 1, lpPage)); lpSel = Math.max(0, Math.min(list.length - 1, lpSel));
  const p = $('#lpp'); p.style.setProperty('--cols', G.cols); p.style.setProperty('--rows', G.rows);
  p.innerHTML = list.slice(lpPage * G.per, (lpPage + 1) * G.per).map((a, i) => `<div class="app${$('#lpq').value && i + lpPage * G.per === lpSel ? ' sel' : ''}" data-a="${i + lpPage * G.per}" data-name="${esc(a.name)}" title="${esc(a.name)}"><div class="im">${iconHtml(a)}</div><span>${esc(a.name)}</span></div>`).join('');
  $('#lpn').style.display = list.length ? 'none' : 'block'; $('#lpn').textContent = t('ov.noapps');
  $('#lpd').innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `<i data-pg="${i}" class="${i === lpPage ? 'on' : ''}"></i>`).join('') : '';
  p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
  loadIcons(p); drawApps.list = list;
}
$('#lpq').addEventListener('input', () => { lpPage = 0; lpSel = 0; drawApps(); });
$('#lp').addEventListener('click', e => {
  const d = e.target.closest('[data-pg]'); if (d) { lpPage = +d.dataset.pg; drawApps(); return; }
  const a = e.target.closest('[data-a]'); if (a) act({ k: 'launch', it: drawApps.list[+a.dataset.a] });
  else if (e.target !== $('#lpq')) hide();
});
let wheelAt = 0;
$('#lp').addEventListener('wheel', e => { if (Date.now() - wheelAt < 350 || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 20) return; wheelAt = Date.now(); lpPage += (e.deltaY || e.deltaX) > 0 ? 1 : -1; drawApps(); }, { passive: true });

/* ---------- Search ---------- */
const typeOf = p => /\.(jpe?g|png|gif|webp|bmp|heic)$/i.test(p) ? 'Image' : /\.(mp4|mkv|mov|avi|webm)$/i.test(p) ? 'Video' : /\.(mp3|wav|flac|m4a|ogg)$/i.test(p) ? 'Audio' : /\.pdf$/i.test(p) ? 'PDF' : /\.(docx?|odt|rtf|txt|md)$/i.test(p) ? 'Document' : /\.(xlsx?|csv|ods)$/i.test(p) ? 'Spreadsheet' : /\.(pptx?|odp)$/i.test(p) ? 'Presentation' : /\.(zip|rar|7z)$/i.test(p) ? 'Archive' : /\.(exe|msi)$/i.test(p) ? 'Program' : '';
const SVG = { calc: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.5h7M8.5 12h1M12 12h0M15.5 12h0M8.5 16h1M12 16h0M15.5 16h0"/></svg>',
  web: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
  dir: '<svg viewBox="0 0 24 24" fill="#5aa0ff"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2h7.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/></svg>' };
function drawSearch(files) {
  const q = $('#srq').value.trim(), rows = [];
  if (q) {
    const v = calc(q); if (v !== null) rows.push({ g: t('ov.calc'), html: `<div class="ri">${SVG.calc}</div><b>${esc(String(v))}</b><small>${esc(t('ov.copy'))}</small>`, a: { k: 'copy', t: String(v) } });
    findApps(q).slice(0, 6).forEach((a, i) => rows.push({ g: i ? '' : t('ov.apps'), html: `<div class="ri" data-name="${esc(a.name)}">${iconHtml(a)}</div><b>${esc(a.name)}</b><small>${esc(t('ov.app'))}</small>`, a: { k: 'launch', it: a } }));
    (files || []).forEach((f, i) => { const img = /\.(jpe?g|png|gif|webp|bmp)$/i.test(f.p);
      rows.push({ g: i ? '' : t('ov.files'), html: `<div class="ri" data-name="${esc(f.n)}">${f.d ? SVG.dir : img ? `<img src="${esc('file:///' + encodeURI(f.p.replace(/\\/g, '/')).replace(/#/g, '%23').replace(/\?/g, '%3F'))}" style="border-radius:4px;object-fit:cover">` : SVG.file}</div><b>${esc(f.n)}</b><small>${esc(f.p)}</small>`, a: { k: 'file', p: f.p } }); });
    rows.push({ g: t('ov.web'), html: `<div class="ri">${SVG.web}</div><b>${esc(t('ov.websearch').replace('{q}', q))}</b>`, a: { k: 'web', q } });
  }
  srRows = rows; srSel = Math.min(srSel, Math.max(0, rows.length - 1));
  const r = $('#srr'); r.innerHTML = rows.map((x, i) => `${x.g ? `<div class="grp">${esc(x.g)}</div>` : ''}<div class="row${i === srSel ? ' sel' : ''}" data-r="${i}">${x.html}</div>`).join('');
  loadIcons(r); const s = r.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
}
let srT = 0, srFiles = [];
$('#srq').addEventListener('input', () => {
  srSel = 0; const q = $('#srq').value.trim(); if (q !== filesQ) srFiles = srFiles.filter(f => f.n.toLowerCase().includes(q.toLowerCase())); drawSearch(srFiles);
  clearTimeout(srT); srT = setTimeout(() => { const q2 = $('#srq').value.trim(); filesQ = q2; api.ovFiles(q2).then(f => { if ($('#srq').value.trim() === q2) { srFiles = f || []; drawSearch(srFiles); } }).catch(() => {}); }, 180);
});
$('#sr').addEventListener('click', e => { const r = e.target.closest('[data-r]'); if (r) act(srRows[+r.dataset.r].a); else if (!e.target.closest('#srb')) hide(); });

/* ---------- App switcher ---------- */
function drawSwitch() {
  $('#swb').innerHTML = (D.wins || []).map((w, i) => `<div class="sa${i === D.sel ? ' sel' : ''}" data-s="${i}" data-name="${esc(w.title)}"><div class="im">${w.path ? iconHtml(w, w.path) : `<div class="ph">${esc((w.title || '?')[0])}</div>`}</div><span>${esc(w.name === 'explorer' || !w.name ? w.title : w.name[0].toUpperCase() + w.name.slice(1))}</span></div>`).join('');
  loadIcons($('#swb'));
}
$('#sw').addEventListener('click', e => { const s = e.target.closest('[data-s]'); if (s) act({ k: 'sel', i: +s.dataset.s }); else hide(); });

/* ---------- keys and opening ---------- */
addEventListener('keydown', e => {
  const m = document.body.dataset.m;
  if (e.key === 'Escape') { if (m === 'apps' && $('#lpq').value) { $('#lpq').value = ''; drawApps(); } else hide(); return; }
  if (m === 'search') {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); srSel = (srSel + (e.key === 'ArrowDown' ? 1 : -1) + srRows.length) % Math.max(1, srRows.length); drawSearch(srFiles); }
    else if (e.key === 'Enter' && srRows[srSel]) act(srRows[srSel].a);
  } else if (m === 'apps') {
    const list = drawApps.list || [];
    if (e.key === 'Enter' && list.length) { act({ k: 'launch', it: list[$('#lpq').value ? lpSel : 0] }); return; }
    if (e.key === 'ArrowRight' && !$('#lpq').value) { lpPage++; drawApps(); }
    else if (e.key === 'ArrowLeft' && !$('#lpq').value) { lpPage--; drawApps(); }
    else if (/^Arrow/.test(e.key) && $('#lpq').value) { e.preventDefault(); const G = grid(); lpSel += { ArrowRight: 1, ArrowLeft: -1, ArrowDown: G.cols, ArrowUp: -G.cols }[e.key]; lpSel = Math.max(0, Math.min(list.length - 1, lpSel)); lpPage = Math.floor(lpSel / G.per); drawApps(); }
    else if (document.activeElement !== $('#lpq') && e.key.length === 1) $('#lpq').focus(); // typing anywhere filters
  } else if (m === 'overview') {
    const ws = D.wins || [], cur = $('.win.sel'); let i = cur ? +cur.dataset.i : -1;
    if (/^Arrow/.test(e.key) && ws.length) { i = (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + ws.length) % ws.length; document.querySelectorAll('.win').forEach((el, j) => el.classList.toggle('sel', j === i)); }
    else if (e.key === 'Enter' && i >= 0) act({ k: 'focus', hwnd: ws[i].hwnd });
  }
});
api.on('ov-open', d => {
  anims.splice(0).forEach(a => a.cancel()); clearTimeout(closeT);
  D = d || {}; LANG = D.lang && LOC[D.lang] ? D.lang : 'en';
  document.body.dataset.m = D.mode; document.body.dataset.th = D.theme || '';
  document.body.style.setProperty('--wall', D.wall ? `url("${D.wall}")` : 'none');
  if (D.ac) document.body.style.setProperty('--ac', D.ac);
  ['#lpq', '#srq'].forEach(s => { $(s).placeholder = t('ov.search'); });
  if (D.mode === 'overview') { drawOverview(); flyIn(); }
  if (D.mode === 'apps') { $('#lpq').value = ''; lpPage = 0; lpSel = 0; drawApps(); setTimeout(() => $('#lpq').focus(), 30); }
  if (D.mode === 'search') { $('#srq').value = ''; srRows = []; srFiles = []; filesQ = ''; drawSearch([]); setTimeout(() => $('#srq').focus(), 30); }
  if (D.mode === 'switch') drawSwitch();
  if (glass[D.mode]) glass[D.mode].then(LG.shoot);
});
api.on('ov-sel', i => { D.sel = i; drawSwitch(); });
let closeT = 0;
api.on('ov-close', () => { closeAnim(); clearTimeout(closeT); closeT = setTimeout(() => { anims.splice(0).forEach(a => a.cancel()); document.body.dataset.m = ''; }, 300); });
