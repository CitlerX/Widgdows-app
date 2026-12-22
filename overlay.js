/* Apps (Win), Search (Win+Space), the app switcher (Win+Tab) and Overview (Win+Up). main.js makes the window only as big as what it shows
   (Overview is the one that fills the screen) and sends the data with 'ov-open'. */
const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let D = {}, LOC = {}, LANG = 'en', lpCat = '', lpList = [], lpSel = -1, srSel = 0, srRows = [], srFiles = [], srT = 0, sure = -1, menu = null;
const t = (k, v) => { let s = (LOC[LANG] || {})[k] ?? (LOC.en || {})[k] ?? k; for (const x in v || {}) s = s.replace('{' + x + '}', v[x]); return s; };
const locales = api.locales().then(l => { LOC = l || {}; }).catch(() => {});
const wall = u => { document.documentElement.style.setProperty('--wp', u ? `url("${u}")` : 'none'); LG.wall(u); }, readWall = () => api.glass().then(wall).catch(() => {});
readWall(); api.on('glass', wall); api.on('wallpaper-changed', readWall);
const act = a => api.ovAct(a), hide = () => act({ k: 'hide' });
const mode = () => document.body.dataset.m || '';

/* icons: the real one, else the first letter on a tile */
const ICONS = {}, letter = n => `<div class="ph">${esc((n || '?')[0].toUpperCase())}</div>`;
const iconHtml = (name, key) => `<div class="im" data-name="${esc(name)}">${key ? ICONS[key] ? `<img src="${ICONS[key]}" alt="">` : ICONS[key] === '' ? letter(name) : `<img data-p="${esc(key)}" alt="">` : letter(name)}</div>`;
const appKey = a => a.path || (a.uwp ? 'uwp:' + a.uwp : '');
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); getIcon(e.target); } }), { rootMargin: '120px' });
async function getIcon(img) { const p = img.dataset.p; if (ICONS[p] === undefined) ICONS[p] = await api.icon(p).catch(() => '') || ''; if (!img.isConnected) return; if (ICONS[p]) img.src = ICONS[p]; else img.outerHTML = letter(img.parentNode.dataset.name); }
const loadIcons = el => el.querySelectorAll('img[data-p]:not([src])').forEach(i => seen.observe(i));

/* ---------- Overview ---------- */
function place(ws, W, H, top, bottom) { // every window in the same scale, in rows that keep roughly where they are now
  const size = w => w.rect && !w.min ? [w.rect.w, w.rect.h] : [560 * Math.min(1.8, w.ar || 1.6) / 1.6, 350], G = 44, LB = 44, items = ws.map((w, i) => ({ i, s: size(w), r: w.rect && !w.min ? w.rect : { x: 1e5, y: 1e5, w: 0, h: 0 } })).sort((a, b) => a.r.y + a.r.h / 2 - b.r.y - b.r.h / 2);
  let best = null; const w0 = W - 100, h0 = H - top - bottom - 40;
  for (let n = 1; n <= items.length; n++) { const per = Math.ceil(items.length / n), rows = []; for (let i = 0; i < items.length; i += per) rows.push(items.slice(i, i + per).sort((a, b) => a.r.x + a.r.w / 2 - b.r.x - b.r.w / 2)); if (rows.length !== n) continue;
    const k = Math.min(.85, ...rows.map(r => (w0 - G * (r.length - 1)) / r.reduce((s, x) => s + x.s[0], 0)), (h0 - LB * rows.length) / rows.reduce((s, r) => s + Math.max(...r.map(x => x.s[1])), 0)); if (!best || k > best.k) best = { k, rows }; }
  const out = []; if (!best) return out; const { k, rows } = best, hs = rows.map(r => Math.max(...r.map(x => x.s[1])) * k); let y = top + 20 + (h0 - hs.reduce((a, b) => a + b, 0) - LB * rows.length) / 2;
  rows.forEach((r, j) => { let x = (W - r.reduce((s, q) => s + q.s[0] * k, 0) - G * (r.length - 1)) / 2; r.forEach(q => { const [w, h] = [q.s[0] * k, q.s[1] * k]; out[q.i] = { x: Math.round(x), y: Math.round(y + (hs[j] - h) / 2), w: Math.round(w), h: Math.round(h) }; x += w + G; }); y += hs[j] + LB; });
  return out;
}
const SPRING = getComputedStyle(document.documentElement).getPropertyValue('--spring').replace(/\s*340ms\s*$/, '');
const from = (r, p) => `translate(${r.x}px,${r.y}px) scale(${r.w / p.w},${r.h / p.h})`, still = p => `translate(${p.x}px,${p.y}px)`;
function drawOverview(open) {
  const ws = D.wins || [], old = D.at || [], at = D.at = place(ws, innerWidth, innerHeight, D.top || 0, D.bottom || 0); $('#ovn').textContent = ws.length ? '' : t('ov.none');
  $('#ovg').innerHTML = ws.map((w, i) => { const p = at[i], ic = w.path ? iconHtml(w.title, w.path) : w.appIcon ? `<div class="im"><img src="${w.appIcon}" alt=""></div>` : iconHtml(w.title);
    return `<div class="win" data-i="${i}" style="width:${p.w}px;height:${p.h}px;transform:${still(p)}"><div class="pic">${w.thumb ? `<img class="t" src="${w.thumb}" alt="">` : ic}</div><div class="lab">${ic}<span>${esc(w.title)}</span></div><button class="x" data-x="${i}" aria-label="${esc(t('ov.close'))}">×</button></div>`; }).join('');
  loadIcons($('#ovg')); fly(open ? ws.map(w => w.rect && !w.min ? w.rect : null) : old.filter((_, i) => i !== D.gone), true, open);
}
function fly(rects, into, whole) { // windows move between where they really are and their place in Overview
  all('.win').forEach((el, i) => { const p = D.at[i], r = rects[i], away = r ? [{ transform: from(r, p) }] : [{ opacity: 0, transform: `${still(p)} scale(.96)` }], home = { opacity: 1, transform: still(p) }; if (!p) return;
    el.animate(into ? [...away, home] : [home, ...away], { duration: 340, easing: SPRING, fill: 'both' }); if (whole) el.querySelector('.lab').animate([{ opacity: into ? 0 : 1 }, { opacity: into ? 1 : 0 }], { duration: into ? 340 : 90, fill: 'both' }); });
}
$('#ov').addEventListener('click', e => {
  const x = e.target.closest('[data-x]'); if (x) { const i = +x.dataset.x; act({ k: 'close', hwnd: D.wins[i].hwnd }); D.wins.splice(i, 1); D.gone = i; return drawOverview(false); }
  const el = e.target.closest('.win'); if (el) act({ k: 'focus', hwnd: D.wins[+el.dataset.i].hwnd }); else hide(); });

/* ---------- Apps ---------- */
const score = (name, q) => { const n = name.toLowerCase(); return n === q ? 4 : n.startsWith(q) ? 3 : n.split(/[\s\-_.]+/).some(w => w.startsWith(q)) ? 2 : n.includes(q) ? 1 : 0; };
const findApps = q => { q = q.toLowerCase().trim(); return (D.apps || []).map(x => [x, score(x.name, q)]).filter(x => x[1]).sort((x, y) => y[1] - x[1] || x[0].name.localeCompare(y[0].name)).map(x => x[0]); };
function drawApps() {
  const q = $('#lpq').value.trim(), gs = (D.groups || []).filter(g => g.apps.length), nm = g => g.key === 'pinned' ? t('sm.pinned') : g.name; lpList = [];
  const grid = l => `<div class="g">${l.map(a => { lpList.push(a); return `<div class="app" data-a="${lpList.length - 1}">${iconHtml(a.name, appKey(a))}<span>${esc(a.name)}</span></div>`; }).join('')}</div>`;
  const pin = gs.find(g => g.key === 'pinned'), one = gs.find((g, i) => 'g' + i === lpCat);
  $('#lpc').innerHTML = q || gs.length < 2 ? '' : [['', t('wg.all')], ...gs.map((g, i) => ['g' + i, nm(g)])].map(([k, l]) => `<button class="chip${k === lpCat ? ' on' : ''}" data-c="${k}" tabindex="-1">${esc(l)}</button>`).join(''); $('#lpc').style.display = $('#lpc').innerHTML ? '' : 'none';
  const found = q && findApps(q); $('#lpp').innerHTML = q ? found.length ? grid(found) : `<p class="none">${esc(t('ov.noapps'))}</p>` : one ? grid(one.apps) : (pin ? `<h3>${esc(nm(pin))}</h3>${grid(pin.apps)}<h3>${esc(t('ov.all'))}</h3>` : '') + grid(D.apps || []);
  $('#lpp').scrollTop = 0; lpPick(q ? 0 : -1); loadIcons($('#lpp'));
}
function lpPick(i) { lpSel = Math.min(lpList.length - 1, i); all('#lpp .app').forEach((e, j) => e.classList.toggle('sel', j === lpSel)); const s = $('#lpp .sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }
function lpMove(k) { // to the nearest icon in that direction, also from one group to the next
  const els = all('#lpp .app'); if (!els.length) return; if (lpSel < 0) return lpPick(0); if (k === 'ArrowRight' || k === 'ArrowLeft') return lpPick(Math.max(0, lpSel + (k === 'ArrowRight' ? 1 : -1)));
  const b = els[lpSel].getBoundingClientRect(), dn = k === 'ArrowDown', c = els.map((e, i) => [i, e.getBoundingClientRect()]).filter(([, r]) => dn ? r.top > b.top + 4 : r.top < b.top - 4).sort(([, x], [, y]) => Math.abs(x.top - b.top) - Math.abs(y.top - b.top) || Math.abs(x.left - b.left) - Math.abs(y.left - b.left)); if (c[0]) lpPick(c[0][0]); }
function closeMenu() { if (menu) menu.remove(); menu = null; }
$('#lpq').addEventListener('input', () => { lpCat = ''; drawApps(); });
$('#lp').addEventListener('click', e => {
  const c = e.target.closest('[data-c]'); if (c) { lpCat = c.dataset.c; drawApps(); return $('#lpq').focus(); }
  const a = e.target.closest('[data-a]'); if (a && !menu) act({ k: 'launch', it: lpList[+a.dataset.a] }); else if (!e.target.closest('#lpb,.menu')) hide(); });
addEventListener('mousedown', e => { if (menu && !menu.contains(e.target)) { closeMenu(); e.stopPropagation(); } }, true);
$('#lp').addEventListener('contextmenu', e => {
  const x = e.target.closest('[data-a]'); closeMenu(); if (!x) return; const a = lpList[+x.dataset.a], it = { name: a.name, path: a.path || '', uwp: a.uwp || '' }, pin = (D.groups || []).find(g => g.key === 'pinned'), on = !!pin && pin.apps.some(y => (y.path || '') === it.path && (y.uwp || '') === it.uwp);
  const items = [[t('cx.open'), () => act({ k: 'launch', it: a })], 0, [t(on ? 'cx.sunpin' : 'cx.spin'), () => { api.pinStart(it, !on); if (on) pin.apps = pin.apps.filter(y => (y.path || '') !== it.path || (y.uwp || '') !== it.uwp); else if (pin) pin.apps.unshift(it); else D.groups = [{ key: 'pinned', name: '', apps: [it] }, ...(D.groups || [])]; drawApps(); }], [t('cx.pin'), () => api.pinApp(it)], ...(it.path ? [0, [t('cx.loc'), () => { api.showFile(it.path); hide(); }], [t('cx.admin'), () => { api.runAdmin(it.path); hide(); }]] : [])];
  menu = document.createElement('div'); menu.className = 'pop menu gl'; menu.innerHTML = items.map((m, i) => m ? `<div class="mi" data-i="${i}"><span>${esc(m[0])}</span></div>` : '<hr>').join(''); document.body.append(menu);
  const l = Math.min(e.clientX, innerWidth - menu.offsetWidth - 6), y = Math.min(e.clientY, innerHeight - menu.offsetHeight - 6); menu.style.left = l + 'px'; menu.style.top = y + 'px'; LG.line(menu, l + (D.x || 0), y + (D.y || 0));
  menu.onmouseover = ev => menu.querySelectorAll('.mi').forEach(m => m.classList.toggle('on', m === ev.target.closest('.mi'))); menu.onclick = ev => { const m = ev.target.closest('.mi'); if (m) { closeMenu(); items[+m.dataset.i][1](); } }; });

/* ---------- Search ---------- */
const kindOf = p => { const m = [[/\.(jpe?g|png|gif|webp|bmp|heic)$/i, 'image'], [/\.(exe|msi|lnk)$/i, 'app']].find(([r]) => r.test(p)); return m ? m[1] : ''; };
const PANES = [['style', 'monitor'], ['widgets', 'apps'], ['presets', 'layout'], ['looks', 'theme'], ['bar', 'dock'], ['general', 'gear'], ['help', 'info'], ...[['wifi', 'wifi'], ['bt', 'bt'], ['net', 'net'], ['notif', 'bell'], ['sound', 'vol'], ['focus', 'moon'], ['display', 'sun'], ['wallpaper', 'image'], ['battery', 'battery'], ['lock', 'lock'], ['privacy', 'hand'], ['accounts', 'user'], ['programs', 'grid'], ['keyboard', 'keyboard'], ['mouse', 'mouse'], ['date', 'clock'], ['lang', 'globe'], ['storage', 'disk'], ['access', 'access'], ['about', 'info']].map(([k, i]) => ['pc.' + k, i])];
const ACTIONS = [['ov.dark', 'theme', { k: 'theme' }], ['mb.lock', 'lock', { k: 'power', a: 'lock' }], ['mb.sleep', 'moon', { k: 'power', a: 'sleep' }], ['mb.restart', 'refresh', { k: 'power', a: 'restart' }], ['mb.shutdown', 'power', { k: 'power', a: 'shutdown' }], ['mb.logout', 'user', { k: 'power', a: 'logout' }]];
function drawSearch() {
  const q = $('#srq').value.trim(), rows = [], add = (icon, text, sub, a) => rows.push({ icon, text, sub, a }), G = k => `<div class="im">${GI(k, '100%')}</div>`, words = q.toLowerCase();
  if (q) { const v = calc(q), hit = s => { const n = s.toLowerCase(); return n.startsWith(words) || (words.length > 2 && n.includes(words)); };
    if (v !== null) add(G('calc'), String(v), t('ov.copy'), { k: 'copy', t: String(v) });
    findApps(q).slice(0, 5).forEach(a => add(iconHtml(a.name, appKey(a)), a.name, t('ov.app'), { k: 'launch', it: a }));
    ACTIONS.filter(x => hit(t(x[0]))).forEach(([k, i, a]) => add(G(i), t(k).replace('…', ''), t('ov.act'), a));
    PANES.filter(x => hit(t('tab.' + x[0]))).slice(0, 3).forEach(([k, i]) => add(G(i), t('tab.' + k), t('ov.set'), { k: 'settings', p: k }));
    srFiles.slice(0, 6).forEach(f => add(f.d ? G('folder') : kindOf(f.p) === 'image' ? `<div class="im"><img src="${esc('file:///' + encodeURI(f.p.replace(/\\/g, '/')).replace(/#/g, '%23').replace(/\?/g, '%3F'))}" alt=""></div>` : G('file'), f.n, f.p, { k: 'file', p: f.p }));
    add(G('globe'), t('ov.websearch', { q }), '', { k: 'web', q }); }
  srRows = rows; srPick(Math.min(srSel, Math.max(0, rows.length - 1)));
}
function srPick(i) { if (i !== srSel) sure = -1; srSel = i; patch($('#srr'), srRows.map((x, j) => `<div class="row${j === srSel ? ' sel' : ''}" data-r="${j}">${x.icon}<b>${esc(sure === j ? t('mb.sure') : x.text)}</b><small>${esc(x.sub)}</small></div>`).join('')); loadIcons($('#srr')); const s = $('#srr .sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }
function srGo(i) { const r = srRows[i]; if (!r) return; if (/restart|shutdown|logout/.test(r.a.a || '') && sure !== i) { srSel = sure = i; return srPick(i); } act(r.a); }
$('#srq').addEventListener('input', () => { const q = $('#srq').value.trim(); srSel = 0; sure = -1; srFiles = srFiles.filter(f => f.n.toLowerCase().includes(q.toLowerCase())); drawSearch();
  clearTimeout(srT); srT = setTimeout(() => api.ovFiles(q).then(f => { if ($('#srq').value.trim() === q && mode() === 'search') { srFiles = f || []; drawSearch(); } }).catch(() => {}), 120); });
$('#sr').addEventListener('click', e => { const r = e.target.closest('[data-r]'); if (r) srGo(+r.dataset.r); else if (!e.target.closest('#srb')) hide(); });

/* ---------- App switcher ---------- */
const swName = w => w.app || (w.name === 'explorer' || !w.name ? w.title : w.name[0].toUpperCase() + w.name.slice(1));
function drawSwitch(moved) { if (!moved) { $('#swr').innerHTML = (D.wins || []).map((w, i) => `<div class="sa" data-s="${i}">${iconHtml(swName(w), w.path)}</div>`).join(''); loadIcons($('#swr')); }
  const n = (D.wins || []).length, room = Math.max(1, Math.floor((innerWidth - 112) / 88)), off = Math.max(0, Math.min(n - room, D.sel - Math.floor(room / 2))); // more apps than fit: the row slides
  $('#swr').style.transform = `translateX(${-off * 88}px)`; $('#sws').style.transition = moved ? '' : 'none'; $('#sws').style.transform = `translateX(${(D.sel - off) * 88}px)`; $('#swn').textContent = D.wins[D.sel] ? swName(D.wins[D.sel]) : ''; }
$('#sw').addEventListener('click', e => { const s = e.target.closest('[data-s]'); if (s) act({ k: 'sel', i: +s.dataset.s }); else hide(); });

/* ---------- keys, opening and closing ---------- */
addEventListener('keydown', e => {
  const m = mode(), arrow = /^Arrow/.test(e.key); if (e.key === 'Escape') { if (menu) return closeMenu(); return hide(); }
  if (m === 'search') { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (srRows.length) srPick((srSel + (e.key === 'ArrowDown' ? 1 : -1) + srRows.length) % srRows.length); } else if (e.key === 'Enter') srGo(srSel); }
  else if (m === 'apps') { const typing = $('#lpq').value && /Left|Right/.test(e.key) && lpSel <= 0 && e.key === 'ArrowLeft'; if (e.key === 'Enter' && lpList.length && (lpSel >= 0 || $('#lpq').value)) act({ k: 'launch', it: lpList[Math.max(0, lpSel)] }); else if (arrow && !typing) { e.preventDefault(); lpMove(e.key); } else if (e.key.length === 1) $('#lpq').focus(); }
  else if (m === 'overview') { const ws = D.wins || [], cur = $('.win.sel'); let i = cur ? +cur.dataset.i : -1;
    if (arrow && ws.length) { i = (i + (/Right|Down/.test(e.key) ? 1 : -1) + ws.length) % ws.length; all('.win').forEach((el, j) => el.classList.toggle('sel', j === i)); } else if (e.key === 'Enter' && i >= 0) act({ k: 'focus', hwnd: ws[i].hwnd }); }
});
let closeT = 0; const clear = () => { document.body.dataset.m = ''; document.body.classList.remove('out'); $('#ovg').innerHTML = ''; closeMenu(); };
api.on('ov-open', async d => {
  await locales; clearTimeout(closeT); clear(); D = d || {}; LANG = D.lang && LOC[D.lang] ? D.lang : 'en'; LG.accent(D.accent); LG.size(D.sw || innerWidth, D.sh || innerHeight);
  document.body.dataset.m = D.mode; $('#lpq').placeholder = t('ov.search'); $('#srq').placeholder = t('ov.placeholder'); $('#lpq').value = $('#srq').value = ''; lpCat = ''; srFiles = []; srSel = 0;
  if (D.mode === 'overview') drawOverview(true); if (D.mode === 'apps') drawApps(); if (D.mode === 'search') drawSearch(); if (D.mode === 'switch') drawSwitch();
  const b = { apps: '#lpb', search: '#srb', switch: '#swb' }[D.mode]; if (b) { const e = $(b); e.classList.remove('shot'); LG.line(e, e.offsetLeft + (D.x || 0), e.offsetTop + (D.y || 0)); if (D.over) LG.shoot(e); }
  if (D.mode === 'apps') $('#lpq').focus(); if (D.mode === 'search') $('#srq').focus();
});
api.on('ov-sel', i => { D.sel = i; drawSwitch(true); });
api.on('ov-pics', ps => { if (mode() !== 'overview') return; const m = new Map(ps); D.wins.forEach((w, i) => { if (w.thumb || !m.get(w.hwnd)) return; w.thumb = m.get(w.hwnd); const el = $(`.win[data-i="${i}"] .pic`); if (!el) return;
  const im = new Image(); im.className = 't'; im.alt = ''; im.src = w.thumb; im.decode().then(() => { el.replaceChildren(im); im.animate([{ opacity: 0 }, { opacity: 1 }], 120); }).catch(() => {}); }); });
api.on('ov-close', () => { document.body.classList.add('out'); closeMenu(); if (mode() === 'overview') fly((D.wins || []).map(w => w.rect && !w.min ? w.rect : null), false, true); clearTimeout(closeT); closeT = setTimeout(clear, mode() === 'overview' ? 345 : 155); }); // empty before the window hides, or the next time it opens it shows the old picture for a moment
