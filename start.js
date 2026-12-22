/* Widgdows start menu: wide, frosted glass, app folders like on a phone, list view, search and quick buttons. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let lookInit = false, D = null, LOC = {}, LANG = 'en', Qs = '', view = 'grid', sure = '', sureT = 0, shown = [];
const ICON = {};
const t = k => (LOC[LANG] || {})[k] ?? (LOC.en || {})[k] ?? k;
function resolveLang(pref, langs) {
  if (!pref) pref = 'en'; // English unless the user picks something else
  if (pref !== 'auto' && LOC[pref]) return pref;
  for (const l of langs || []) { const p = l.slice(0, 2).toLowerCase(); if (LOC[l]) return l; if (LOC[p]) return p; }
  return LOC.en ? 'en' : Object.keys(LOC)[0] || 'en';
}
const attrs = a => `data-path="${esc(a.path || '')}" data-uwp="${esc(a.uwp || '')}" data-name="${esc(a.name)}"`;
const icon = a => (a.path || a.uwp) ? `<img data-p="${esc(a.path || 'uwp:' + a.uwp)}" alt="">` : `<span class="ph">${esc((a.name || '?')[0].toUpperCase())}</span>`;
const gname = g => g.key === 'pinned' ? t('sm.pinned') : g.name;
function folder(g, gi) { // up to 4 big icons; with more apps the 4th cell is a mini folder that opens the rest
  const many = g.apps.length > 4, big = g.apps.slice(0, many ? 3 : 4);
  return `<div class="fd"><div class="fg">${big.map(a => `<div class="big" ${attrs(a)} title="${esc(a.name)}">${icon(a)}</div>`).join('')}${many ? `<div class="mini" data-open="${gi}" title="${esc(gname(g))}">${g.apps.slice(3, 7).map(icon).join('')}</div>` : ''}</div><span class="fn">${esc(gname(g))}</span></div>`;
}
function loadIcons(root) { // no real icon → the app's first letter on a coloured tile, never an empty box
  root.querySelectorAll('img[data-p]').forEach(img => {
    const p = img.dataset.p, show = u => { if (u) img.src = u; else { const ph = document.createElement('span'); ph.className = 'ph'; ph.textContent = ((img.closest('[data-name]') || {}).dataset || {}).name?.[0]?.toUpperCase() || '?'; img.replaceWith(ph); } };
    if (ICON[p] !== undefined) show(ICON[p]); else api.icon(p).then(u => { ICON[p] = u; show(u); });
  });
}
function render() {
  if (!D) return;
  $('#q').placeholder = t('sm.search');
  document.querySelectorAll('[data-p]').forEach(b => { if (b.tagName === 'BUTTON') b.textContent = sure === b.dataset.p ? t('sm.sure') : t('sm.' + b.dataset.p); b.classList.toggle('on', sure === b.dataset.p); });
  [['explorer', 'sm.explorer'], ['downloads', 'sm.downloads'], ['settings', 'sm.settings']].forEach(([k, l]) => { $(`[data-sp="${k}"]`).title = t(l); }); $('[data-pw]').title = t('sm.power');
  const body = $('#body');
  if (Qs) {
    const q = Qs.toLowerCase();
    shown = D.apps.filter(a => a.name.toLowerCase().includes(q)).sort((a, b) => (b.name.toLowerCase().startsWith(q) ? 1 : 0) - (a.name.toLowerCase().startsWith(q) ? 1 : 0)).slice(0, 45);
    $('#hdr').innerHTML = `<b>${t('sm.all')}</b>`;
    body.innerHTML = shown.length ? `<div class="list res">${shown.map((a, i) => `<div class="row${i === 0 ? ' sel' : ''}" ${attrs(a)}>${icon(a)}<span>${esc(a.name)}</span></div>`).join('')}</div>` : `<div class="none">${t('sm.none')}</div>`;
  } else {
    shown = [];
    $('#hdr').innerHTML = `<b>${t(view === 'grid' ? 'sm.pinned' : 'sm.all')}</b><span class="ho"><button class="vb" data-view="${view === 'grid' ? 'list' : 'grid'}">${view === 'grid' ? GI('list') + ' ' + t('sm.list') : GI('grid') + ' ' + t('sm.grid')}</button><span title="Theme">${GI('theme')}</span><span title="Edit">${GI('edit')}</span><span>${GI('more')}</span></span>`;
    body.innerHTML = view === 'grid' ? `<div class="folds">${D.groups.map(folder).join('')}</div>`
      : `<div class="list">${D.apps.map(a => `<div class="row" ${attrs(a)}>${icon(a)}<span>${esc(a.name)}</span></div>`).join('')}</div>`;
  }
  loadIcons(body);
}
function openFolder(gi) {
  const g = D.groups[gi], p = $('#pop'); if (!g) return;
  p.innerHTML = `<h3>${esc(gname(g))}</h3><div class="pg">${g.apps.map(a => `<div class="pa" ${attrs(a)}>${icon(a)}<span>${esc(a.name)}</span></div>`).join('')}</div>`;
  p.style.display = 'block'; loadIcons(p);
}
const closeFolder = () => { $('#pop').style.display = 'none'; };
function launch(el) { api.startLaunch({ path: el.dataset.path || '', uwp: el.dataset.uwp || '', name: el.dataset.name || '' }); }
async function load() {
  const [d, locs] = await Promise.all([api.startData(), api.locales()]);
  LOC = locs; D = d; LANG = resolveLang((d.settings || {}).lang, (d.sys || {}).langs);
  const th = d.theme, r = document.documentElement.style;
  if (th) { r.setProperty('--bg', th.bg); r.setProperty('--c', th.c); r.setProperty('--ac', th.accent); }
  r.setProperty('--sw', screen.width + 'px'); r.setProperty('--sh', screen.height + 'px'); r.setProperty('--sx', -(screenX - (screen.availLeft || 0)) + 'px'); r.setProperty('--sy', -(screenY - (screen.availTop || 0)) + 'px');
  r.setProperty('--wp', 'none');
  if (!(d.look || {}).nowp) api.behind().catch(() => null).then(async s => { // what is really behind the menu; if Windows won't say, the wallpaper
    if (s) { r.setProperty('--sw', s.w + 'px'); r.setProperty('--sh', s.h + 'px'); r.setProperty('--sx', -s.x - 8 + 'px'); r.setProperty('--sy', -s.y - 8 + 'px'); }
    const u = s ? s.u : await api.glass(); if (u) r.setProperty('--wp', `url("${u}")`); });
  const K = d.look || {}; r.setProperty('--op', (K.op ?? 50) / 100); r.setProperty('--rad', (K.r ?? 28) + 'px');
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(' ');
  ['--mbg', '--mtint'].forEach(p => r.removeProperty(p)); if (K.bg) r.setProperty('--mbg', rgb(K.bg)); if (K.tint || K.bg) r.setProperty('--mtint', rgb(K.tint || K.bg)); if (K.ac) r.setProperty('--ac', K.ac); if (K.c) r.setProperty('--c', K.c);
  const mn = document.getElementById('menu'); if (mn) { mn.className = K.fin || ''; LG.lens(mn, mn.offsetWidth, mn.offsetHeight, K.r ?? 28); }
  if (!lookInit) { lookInit = true; view = K.view || 'grid'; }
  document.querySelector('.bot').style.display = K.power === false ? 'none' : '';
  closeFolder(); render(); $('#q').focus();
}
$('#q').addEventListener('input', e => { Qs = e.target.value.trim(); closeFolder(); render(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#pop').style.display === 'block') closeFolder(); else api.startHide(); }
  else if (e.key === 'Enter' && shown[0]) launch({ dataset: { path: shown[0].path || '', uwp: shown[0].uwp || '', name: shown[0].name } });
});
document.addEventListener('contextmenu', e => { // right-click an app in the start menu → pin it to the dock
  const a = e.target.closest('.big,.row,.pa'); if (!a) return; e.preventDefault();
  api.pinApp({ path: a.dataset.path || '', uwp: a.dataset.uwp || '', name: a.dataset.name || '' }); api.startHide();
});
document.addEventListener('click', e => {
  const a = e.target.closest('.big,.row,.pa'); if (a) return launch(a);
  const m = e.target.closest('[data-open]'); if (m) return openFolder(+m.dataset.open);
  if ($('#pop').style.display === 'block' && !e.target.closest('#pop')) closeFolder();
  const v = e.target.closest('[data-view]'); if (v) { view = v.dataset.view; return render(); }
  const sp = e.target.closest('[data-sp]'); if (sp) return api.openSpecial(sp.dataset.sp);
  if (e.target.closest('[data-pw]')) { $('#pm').classList.toggle('on'); return; }
  const b = e.target.closest('button[data-p]'); if (!b) { $('#pm').classList.remove('on'); return; }
  const act = b.dataset.p;
  if (sure === act) { sure = ''; api.power(act); $('#pm').classList.remove('on'); render(); return; }
  sure = act; render(); clearTimeout(sureT); sureT = setTimeout(() => { sure = ''; render(); }, 3000);
});
api.on('start-open', () => { Qs = ''; sure = ''; $('#q').value = ''; $('#pm').classList.remove('on'); load(); });
load();
