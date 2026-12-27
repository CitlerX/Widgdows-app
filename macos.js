/* The parts of the desktop you click: menus and popovers, the menu bar, Control Center, the player, and the dock's magnification.
   Loaded after renderer.js. One thing is open at a time, it hangs on what you clicked, and everything around it stays live. */

/* ===== Popups ===== */
const POP = { el: null, kind: '', at: null, menu: false, i: -1, sure: -1, list: [], x: 0, y: 0, down: 0 };
const icnBtn = (a, n, on) => `<span class="pbtn${on === false ? ' off' : ''}" data-act="${a}">${GI(n, '100%')}</span>`;
const zAt = r => (S.z || []).some(w => w.l - screenX < r.right && w.r - screenX > r.left && w.t - screenY < r.bottom && w.b - screenY > r.top); // is another app's window there?
function menuItems(k, at) { // [text, what it does, { sure, off, img, icon, hint }], '-' is a line, { head } a heading
  const app = S.fgApp || t('mb.desktop'), h = S.fgHwnd, win = a => () => api.wctl(h, a), off = { off: !h };
  if (k === 'system') return [[t('mb.about'), () => api.settingsOpen('about')], [t('mb.settings'), () => api.settingsOpen('home')], [t('mb.update'), () => api.msOpen('update')], '-', [t('mb.widgets'), () => api.openApp()], '-',
    [t('mb.sleep'), () => api.power('sleep')], [t('mb.restart'), () => api.power('restart'), { sure: 1 }], [t('mb.shutdown'), () => api.power('shutdown'), { sure: 1 }], '-', [t('mb.lock'), () => api.power('lock'), { hint: 'Win+L' }], [t('mb.logout'), () => api.power('logout'), { sure: 1 }]];
  if (k === 'app') return [[t('mb.hide', { a: app }), win('min'), off], '-', [t('mb.quit', { a: app }), win('close'), { ...off, hint: 'Alt+F4' }]];
  if (k === 'window') { const ws = (S.wins || []).filter(w => w.vis !== false && w.hwnd).slice(0, 12);
    return [[t('mb.minimize'), win('min'), off], [t('mb.zoom'), win('max'), off], '-', [t('mb.overview'), () => api.ovOpen('overview'), { hint: 'Win+↑' }], ...(ws.length ? ['-', ...ws.map(w => [w.title || w.name, () => api.focus(w.hwnd), { img: icon(w.path), tick: w.hwnd === h }])] : [])]; }
  if (k === 'go') return [...['files', 'documents', 'downloads', 'pictures', 'desktop'].map(x => [t('go.' + x), () => api.act(x)]), '-', [t('mb.allapps'), () => api.ovOpen('apps'), { hint: 'Win' }], [t('mb.search'), () => api.ovOpen('search'), { hint: 'Win+Space' }]];
  if (k === 'batt') return [{ head: `${Math.round((S.bat || { level: 0 }).level * 100)}% · ${t(S.bat && S.bat.charging ? 'w.charging' : 'w.onbat')}` }, '-', [t('mb.battset'), () => api.settingsOpen('battery')]];
  if (k === 'bg') { const l = (S.wins || []).filter(x => x.vis === false); return [{ head: t('mb.bg') }, ...(l.length ? l.map(x => [appName(x), () => x.hwnd ? api.focus(x.hwnd) : api.launch(x.path), { img: icon(x.path) }]) : [[t('mb.nobg'), null, { off: 1 }]])]; }
  if (k === 'item') { const d = at.dataset, pinned = d.cx === 'pin', hw = d.focus, a = { name: d.name || '', path: d.path || '', uwp: d.uwp || '' }, real = a.path && !/^uwp:/i.test(a.path);
    const inStart = ((SET.start || {}).groups || []).some(g => g.apps.some(x => (x.path || '') === a.path && (x.uwp || '') === a.uwp));
    const same = (S.wins || []).filter(w => w.vis !== false && w.hwnd && w.path && w.path === ((S.wins || []).find(x => String(x.hwnd) === hw) || {}).path), it = pinned && dockItem(a), login = [t('cx.login'), () => api.loginSet(a), {}];
    if (real) api.loginGet(a.path).then(v => { login[2].tick = v; subDraw(); });
    return [...(same.length > 1 ? [...same.slice(0, 8).map(w => [w.title, () => api.focus(w.hwnd)]), '-'] : []), [t(hw ? 'cx.new' : 'cx.open'), () => a.uwp ? api.startLaunch({ uwp: a.uwp }) : api.launch(a.path)],
      [t('cx.options'), null, { sub: [[t('cx.pin'), () => pinned ? api.unpinApp(a) : api.pinApp(a), { tick: pinned }], ...(real ? [login, [t('cx.loc'), () => api.showFile(a.path)]] : []), '-', [t('cx.chicon'), () => api.dockIcon(a)], [t('cx.ownicon'), () => api.dockItem({ ...a, set: { icon: '' } }), { off: !(it && it.icon) }], [t('cx.rename'), () => popOpen('rename', at)],
        '-', [t(inStart ? 'cx.sunpin' : 'cx.spin'), () => api.pinStart(a, !inStart)], ...(real ? [[t('cx.admin'), () => api.runAdmin(a.path)]] : [])] }],
      ...(hw ? ['-', [t('cx.allwin'), () => api.ovOpen('overview')], [t('cx.hide'), () => (same.length ? same : [{ hwnd: hw }]).forEach(w => api.wctl(w.hwnd, 'min'))], [t('cx.quit'), () => (same.length ? same : [{ hwnd: hw }]).forEach(w => api.wctl(w.hwnd, 'close'))]] : [])]; }
  return [];
}
const dockItem = a => ((L.find(w => w.type === 'dock') || { o: { items: [] } }).o.items || []).find(i => (i.k || 'app') === 'app' && (i.path || '') === a.path && (i.uwp || '') === a.uwp);
const menuHtml = (list = POP.list, sel = POP.i, sure = POP.sure) => list.map((x, i) => { if (x === '-') return '<hr>'; if (x.head) return `<div class="mt">${esc(x.head)}</div>`; const o = x[2] || {};
  return `<div class="mi${o.off ? ' off' : ''}${i === sel ? ' on' : ''}" data-i="${i}" role="menuitem">${o.img ? `<img src="${o.img}" alt="">` : ''}<span>${esc(sure === i ? t('mb.sure') : x[0])}</span>${o.hint ? `<small>${esc(o.hint)}</small>` : o.tick ? GI('tick') : o.sub ? `<span class="ar">${GI('chev', '11')}</span>` : ''}</div>`; }).join('');
/* A line with an arrow opens a second menu beside the first */
const SUB = { el: null, i: -1, of: -1, list: [] };
const subDraw = () => { if (SUB.el) patch(SUB.el, menuHtml(SUB.list, SUB.i, -1)); }, subClose = () => { if (SUB.el) SUB.el.remove(); SUB.el = null; SUB.of = SUB.i = -1; };
function subOpen(i) {
  if (SUB.of === i) return; subClose(); const x = POP.list[i]; if (!x || !x[2] || !x[2].sub) return;
  const el = document.createElement('div'); el.className = 'pop gl menu'; Object.assign(SUB, { el, of: i, i: -1, list: x[2].sub }); el.innerHTML = menuHtml(SUB.list, -1, -1); document.body.append(el);
  const r = POP.el.children[i].getBoundingClientRect(), p = POP.el.getBoundingClientRect(), W = el.offsetWidth, H = el.offsetHeight, X = Math.round(p.right + W + 4 < innerWidth ? p.right + 2 : p.left - W - 2), Y = Math.round(Math.max(8, Math.min(r.top - 5, (p.top > innerHeight / 2 ? p.bottom : innerHeight - 8) - H))); // a menu on the dock stays above it
  el.style.left = X + 'px'; el.style.top = Y + 'px'; LG.line(el, X, Y); if (zAt(el.getBoundingClientRect())) LG.shoot(el);
}
function subGo(i) { const x = SUB.list[i]; if (!x || !x[1] || (x[2] && x[2].off)) return; popClose(); x[1](); }
/* Downloads: the newest files fan out of the dock in a curve */
const FAN = { list: null, step: 56 };
const fanMax = () => Math.max(3, Math.min(10, Math.floor((innerHeight - 220) / FAN.step) - 1));
function fanHtml() {
  const l = (FAN.list || []).slice(0, fanMax()), n = l.length, off = i => .9 * i * i, mx = off(n + 1), row = (i, cls, a, pic, name) => `<div class="fi ${cls}" ${a} data-k="f${esc(name)}" style="--i:${i};--ox:${(-off(i)).toFixed(1)};--oy:${i * FAN.step};right:${(mx - off(i)).toFixed(1)}px;bottom:${(i - 1) * FAN.step}px"><span>${esc(name)}</span><i>${pic}</i></div>`;
  return l.map((f, i) => row(i + 1, '', `data-f="${i}"`, f.icon ? `<img src="${f.icon}" alt="" draggable="false">` : f.dir ? '<svg viewBox="0 0 48 48"><path d="M4 12a4 4 0 0 1 4-4h10l4 5h18a4 4 0 0 1 4 4v3H4z" fill="#d9a21b"/><rect x="4" y="16" width="40" height="25" rx="4" fill="#ffd257"/></svg>' : '<svg viewBox="0 0 48 48"><path d="M12 4h16l10 10v27a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" fill="#fafafc"/><path d="M28 4l10 10H30a2 2 0 0 1-2-2z" fill="#cfd2d9"/></svg>', f.name)).join('') + (FAN.list ? row(n + 1, 'top', 'data-f="open"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>', t('fan.open')) : '');
}
function fanOpen() { const w = POP.el; api.downloads().then(async l => { FAN.list = l || []; const show = () => { if (POP.el === w) { const m = fanMax(), n = Math.min(m, FAN.list.length); Object.assign(w.style, { width: 330 + .9 * (n + 1) ** 2 + 'px', height: (n + 1) * FAN.step + 'px' }); popPlace(); popDraw(); } }; show(); for (const f of FAN.list.slice(0, fanMax())) if (!f.icon) { f.icon = await api.fileIcon(f.path); show(); } }); }
const renameHtml = () => `<div class="rnm"><input class="fld" id="rnm" maxlength="60" value="${esc((POP.at || { dataset: {} }).dataset.name || '')}"><button class="btn p" id="rnmok">${t('s.save')}</button></div>`;
function renameGo() { const d = POP.at.dataset, name = document.getElementById('rnm').value.trim(); popClose(); if (name) api.dockItem({ name: d.name, path: d.path || '', uwp: d.uwp || '', set: { name } }); }
const PANELS_POP = { cc: { w: 320, html: ccHtml, open: ccOpen }, live: { w: 320, html: liveHtml, open: () => { wvRun(); } }, fan: { w: 330, html: fanHtml, open: fanOpen, bare: 1 },
  rename: { w: 280, html: renameHtml, open: () => { api.typing(true); setTimeout(() => { const x = document.getElementById('rnm'); if (x) { x.focus(); x.select(); } }, 60); } } };
function popOpen(kind, at) {
  if (APP) return; const again = POP.menu && POP.el; popClose(true);
  const P = PANELS_POP[kind], el = document.createElement('div'); el.className = P && P.bare ? 'pop ' + kind : 'pop gl ' + (P ? 'panel p-' + kind + ' grow' : 'menu');
  Object.assign(POP, { el, kind, at, menu: !P, i: -1, sure: -1, list: P ? [] : menuItems(kind, at), cc: '' }); if (P) el.style.width = P.w + 'px';
  el.innerHTML = P ? P.html() : menuHtml(); document.body.append(el); at.classList.add('on');
  popPlace();
  if (!(P && P.bare) && zAt(el.getBoundingClientRect())) LG.shoot(el); if (dkl) dkl.classList.remove('on');
  if (!again) { over = true; api.hit(true); } magEnd(); api.watch(P ? 'pop' : 'menu'); if (P && P.open) P.open();
}
function popPlace() { // hangs on what was clicked, inside the screen
  const { el, at, kind } = POP, P = PANELS_POP[kind], r = at.getBoundingClientRect(), W = el.offsetWidth, H = el.offsetHeight, dock = !!at.closest('.dk'), mid = dock || kind === 'live';
  const x = Math.round(kind === 'fan' ? Math.max(8, Math.min(innerWidth - W - 4, r.left + r.width / 2 + 22 + .9 * (Math.min(fanMax(), (FAN.list || []).length) + 1) ** 2 - W)) : Math.max(8, Math.min(innerWidth - W - 8, mid ? r.left + r.width / 2 - W / 2 : kind === 'cc' || r.left > innerWidth * .6 ? r.right - W : r.left))), y = Math.round(r.top > innerHeight / 2 ? Math.max(8, (dock ? innerHeight - parseFloat(at.closest('.w').style.height) - DGAP : r.top) - H - 14) : r.bottom + (P ? 8 : 2));
  Object.assign(POP, { x, y, below: r.top <= innerHeight / 2 });
  el.style.left = x + 'px'; if (POP.below) el.style.top = y + 'px'; else el.style.bottom = innerHeight - y - H + 'px'; // a popover that grows keeps the edge it hangs on
  el.style.transformOrigin = `${r.left + r.width / 2 - x}px ${POP.below ? 0 : H}px`; LG.line(el, x, y);
}
function popClose(now) {
  const el = POP.el; if (!el) return; subClose(); if (POP.kind === 'rename') api.typing(false); POP.el = null; POP.at.classList.remove('on'); POP.kind = ''; qsDrag = '';
  if (now) el.remove(); else { el.classList.add('out'); setTimeout(() => el.remove(), 180); }
  api.watch(''); if (!now) { over = false; api.hit(false); }
}
function popDraw() { const P = POP.el && PANELS_POP[POP.kind]; if (P && !qsDrag) patch(POP.el, P.html()); }
let fgWas = 0; function popFg() { if (fgWas !== S.fgHwnd) { fgWas = S.fgHwnd; if (POP.kind !== 'rename') popClose(); } } // you went to another app
function menuSel(i) { if (i === POP.i) return; subOpen(i); POP.i = i; if (POP.sure !== i) POP.sure = -1; patch(POP.el, menuHtml()); }
function menuGo(i) { const x = POP.list[i]; if (x && x[2] && x[2].sub) return menuSel(i); if (!x || !x[1] || (x[2] && x[2].off)) return; if (x[2] && x[2].sure && POP.sure !== i) { POP.sure = i; patch(POP.el, menuHtml()); return; } popClose(); x[1](); } // restart, shut down and log out ask once more
const inside = (r, x, y) => x >= r.left && x < r.right && y >= r.top && y < r.bottom;
api.on('pop-down', p => { // a mouse press anywhere on the screen, also in other apps (windows.ps1)
  const x = p.x - screenX, y = p.y - screenY; if (POP.el && !inside(POP.el.getBoundingClientRect(), x, y) && !inside(POP.at.getBoundingClientRect(), x, y) && !(SUB.el && inside(SUB.el.getBoundingClientRect(), x, y))) popClose(); });
api.on('pop-key', k => { if (!POP.el) return; if (k === 'Escape') return popClose(); if (!POP.menu) return;
  const step = (list, i) => { for (let c = 0; c < list.length; c++) { i = (i + (k === 'Down' ? 1 : -1) + list.length) % list.length; const x = list[i]; if (Array.isArray(x) && !(x[2] && x[2].off)) return i; } return -1; };
  if (SUB.i >= 0) { if (k === 'Return') return subGo(SUB.i); if (k === 'Left') SUB.i = -1; else if (k !== 'Right') SUB.i = step(SUB.list, SUB.i); return subDraw(); }
  if (SUB.el && (k === 'Right' || k === 'Return')) { SUB.i = 0; return subDraw(); }
  if (k === 'Return') return menuGo(POP.i);
  if (k === 'Left' || k === 'Right') { const m = [...document.querySelectorAll('.mbar [data-pop]')].filter(a => !PANELS_POP[a.dataset.pop]), i = m.indexOf(POP.at); if (i >= 0) { const a = m[(i + (k === 'Right' ? 1 : -1) + m.length) % m.length]; popOpen(a.dataset.pop, a); } return; }
  const i = step(POP.list, POP.i); if (i >= 0) menuSel(i); });
addEventListener('mousedown', e => {
  if (edit || e.button !== 0) return; const a = e.target.closest('[data-pop]'), inPop = e.target.closest('.pop');
  if (a && !inPop) { e.preventDefault(); if (POP.el && POP.at === a) return popClose(); pressed = true; POP.down = Date.now(); popOpen(a.dataset.pop, a); }
  else if (POP.el && !inPop) popClose();
}, true);
addEventListener('mouseup', e => { // press, pull down to a line and let go also works
  const was = pressed; pressed = false; if (!POP.el || !POP.menu) return; const m = e.target.closest && e.target.closest('.pop .mi');
  if (m && m.parentNode === SUB.el) subGo(+m.dataset.i); else if (m) menuGo(+m.dataset.i); else if (was && Date.now() - POP.down > 400 && !e.target.closest('[data-pop]')) popClose();
}, true);
addEventListener('mousemove', e => {
  if (!POP.el || !POP.menu || !e.target.closest) return; const m = e.target.closest('.pop .mi'); if (m && m.parentNode === SUB.el) { if (SUB.i !== +m.dataset.i) { SUB.i = +m.dataset.i; subDraw(); } return; } if (m) return menuSel(+m.dataset.i);
  const a = e.target.closest('.mbar [data-pop]'); if (a && a !== POP.at && !PANELS_POP[a.dataset.pop]) popOpen(a.dataset.pop, a); else if (!e.target.closest('.pop') && !SUB.el) menuSel(-1);
});
addEventListener('click', e => { const f = e.target.closest && e.target.closest('.fan [data-f]'); if (f) { const k = f.dataset.f, x = FAN.list[k]; popClose(); if (k === 'open') api.act('downloads'); else if (x) api.launch(x.path); } else if (e.target.id === 'rnmok') renameGo(); });
addEventListener('keydown', e => { if (e.target.id === 'rnm' && e.key === 'Enter') renameGo(); });
addEventListener('contextmenu', e => { if (edit) return; const it = e.target.closest('.it[data-cx]'); if (it) { e.preventDefault(); popOpen('item', it); } });

/* ===== Menu bar: clear over the wallpaper, glass when a window touches it ===== */
function barLook() {
  const w = L.find(x => x.type === 'menubar'), e = w && els[w.id]; if (!e) return; const lit = !APP && (S.z || []).some(z => z.t - screenY <= MBH + 1 && z.b - screenY > MBH && z.r - screenX > 0 && z.l - screenX < innerWidth);
  e.classList.toggle('lit', lit); e.classList.toggle('inkd', !lit && LG.lum(0, 0, SW, MBH) > .62); e.classList.toggle('inkl', !lit && LG.lum(0, 0, SW, MBH) <= .62);
}

/* ===== Control Center ===== */
const CC = { sys: null, dev: null, br: null, wifi: null, tSend: {} }; let qsDrag = '';
const ccSend = (k, cmd) => { const T_ = CC.tSend, now = Date.now(); clearTimeout(T_[k]); if (!T_[k + 't'] || now - T_[k + 't'] > 60) { T_[k + 't'] = now; api.audio(cmd); } else T_[k] = setTimeout(() => { T_[k + 't'] = Date.now(); api.audio(cmd); }, 70); };
const dark = () => matchMedia('(prefers-color-scheme: dark)').matches;
function ccOpen() {
  api.audio('list'); api.audio('getbright'); api.sysGet('sys').then(d => { if (d) { CC.sys = d; popDraw(); } });
  api.audioState().then(s => { if (s && s.dev) CC.dev = s.dev; if (s && s.br) CC.br = s.br; popDraw(); });
}
function thick(k, v, ic, muted) { return `<div class="tk${v < 0 ? ' na' : ''}${muted ? ' mu' : ''}"><input type="range" min="0" max="100" value="${Math.max(0, v)}" data-qr="${k}" style="--v:${muted ? 0 : Math.max(0, v)}" aria-label="${k}"${v < 0 ? ' disabled' : ''}>${GI(ic, '15')}</div>`; }
function ccHtml() {
  const v = S.vol || { v: 0, m: false, iv: -1 }, d = CC.dev || {}, br = CC.br, y = CC.sys || {}, m = S.media || {}, on = k => y[k] === 'On';
  const devs = f => (d[f] || []).map(x => `<div class="cl" data-q="dev" data-id="${esc(x.id)}"><i class="ci${x.def ? ' on' : ''}">${GI(f === 'out' ? 'vol' : 'mic', '14')}</i><span>${esc(x.name)}</span></div>`).join('');
  if (POP.cc === 'wifi') { const w = CC.wifi; return `<div class="ct"><div class="chd"><span class="cbk" data-q="back">${GI('chev', '16')}</span><b>Wi-Fi</b><input type="checkbox" class="sw" data-q="tg:wifi" ${on('wifi') ? 'checked' : ''}></div>${!w ? `<p class="cn">${t('pc.loading')}</p>` : w.nets.slice(0, 8).map(n => `<div class="cl" data-q="net" data-id="${esc(n)}"><i class="ci${n === w.ssid ? ' on' : ''}">${GI('wifi', '14')}</i><span>${esc(n)}</span>${w.known.includes(n) ? '' : GI('lock', '13')}</div>`).join('') || `<p class="cn">${t('pc.none')}</p>`}<div class="cl lk" data-q="set:wifi"><span>${t('qs.wifiset')}</span></div></div>`; }
  const line = (k, ic, name, sub, now) => `<div class="cline" data-k="${k}"><i class="ci${now ? ' on' : ''}" data-q="tg:${k}">${GI(ic, '16')}</i><div data-q="${k === 'wifi' ? 'view:wifi' : 'set:bt'}"><b>${name}</b><small>${esc(sub)}</small></div></div>`;
  const tile = (q, ic, name, now) => `<div class="ct sm" data-q="${q}"><i class="ci${now ? ' on' : ''}">${GI(ic, '16')}</i><small>${name}</small></div>`;
  const st = k => y[k] ? t(on(k) ? 'pc.on' : 'pc.off') : '';
  return `<div class="cg2"><div class="ct cn2">${line('wifi', 'wifi', 'Wi-Fi', st('wifi'), on('wifi'))}${line('bluetooth', 'bt', 'Bluetooth', st('bluetooth'), on('bluetooth'))}</div>
    <div class="ct cfoc" data-q="set:focus"><i class="ci">${GI('moon', '16')}</i><b>${t('qs.focus')}</b></div>${tile('dark', 'theme', t('qs.dark'), dark())}${tile('tg:night', 'sun', t('qs.night'), on('night'))}</div>
    ${m.title ? `<div class="ct cmus" data-k="mus"><div class="cov" data-q="live"${S.art ? ` style="background-image:url(${S.art})"` : ''}>${S.art ? '' : GI('note', '18')}</div><div class="cmt" data-q="live"><b>${esc(m.title)}</b><small>${esc(m.artist || '')}</small></div>${icnBtn('media:playpause', m.playing ? 'pause' : 'play')}${icnBtn('media:next', 'next')}</div>` : ''}
    <div class="ct" data-k="br"><b class="clb">${t('qs.bright')}</b>${thick('br', br && br.n ? br.v : -1, 'sun')}${br && !br.n ? `<p class="cn">${t('qs.nobright')}</p>` : ''}</div>
    <div class="ct" data-k="snd"><div class="chd"><b class="clb">${t('qs.out')}</b><span class="cbk${POP.cc === 'snd' ? ' op' : ''}" data-q="view:snd" aria-label="${t('pc.device')}">${GI('chev', '14')}</span></div>${thick('out', v.v, v.m || !v.v ? 'mute' : 'vol', v.m)}
      ${POP.cc === 'snd' ? `<div class="cdv">${devs('out') || `<p class="cn">${t('qs.nodev')}</p>`}<b class="clb">${t('qs.in')}</b>${thick('in', v.iv == null ? -1 : v.iv, v.im ? 'micoff' : 'mic', v.im)}${devs('in')}<div class="cl lk" data-q="set:sound"><span>${t('qs.more')}</span></div></div>` : ''}</div>`;
}
addEventListener('input', e => { const x = e.target, k = x.dataset && x.dataset.qr; if (!k) return; const v = +x.value; qsDrag = k; x.style.setProperty('--v', v);
  if (k === 'br') { if (CC.br) CC.br.v = v; ccSend('br', 'bright ' + v); } else { if (S.vol) { S.vol[k === 'out' ? 'v' : 'iv'] = v; if (k === 'out' && S.vol.m && v) { S.vol.m = false; api.audio('mute out 0'); } } ccSend(k, `vol ${k} ${v}`); } });
addEventListener('change', e => { if (e.target.dataset && e.target.dataset.qr) { qsDrag = ''; popDraw(); } });
addEventListener('click', e => {
  const p = e.target.closest && e.target.closest('.pop.panel'); if (!p) return; const b = e.target.closest('[data-q],[data-act]'); if (!b) return;
  if (b.dataset.act) { const a = b.dataset.act.slice(6); api.mediaKey(a); if (a === 'playpause' && S.media) { S.media.pos = livePos(); S.media.at = Date.now(); S.media.playing = !S.media.playing; S.liveKeep = Date.now() + 60e3; if (POP.kind === 'live') wvRun(); } return popDraw(); }
  const [a, k] = b.dataset.q.split(':');
  if (a === 'tg') { const c = (CC.sys || {})[k]; if (!c) { popClose(); return api.msOpen(k === 'bluetooth' ? 'bt' : k); } const to = c === 'On' ? 'Off' : 'On'; CC.sys = { ...CC.sys, [k]: to }; api.sysSet(k, to).then(d => { if (d) { CC.sys = d; popDraw(); } }); }
  else if (a === 'dark') { api.macTheme(dark() ? 'light' : 'dark'); setTimeout(popDraw, 700); }
  else if (a === 'dev') { api.audio('def ' + b.dataset.id); }
  else if (a === 'net') { const w = CC.wifi; if (w && w.known.includes(b.dataset.id)) { CC.wifi = { ...w, ssid: b.dataset.id }; api.sysSet('connect', b.dataset.id).then(() => setTimeout(() => api.sysGet('wifi').then(x => { if (x) CC.wifi = x; popDraw(); }), 2500)); } else { popClose(); return api.msOpen('wifi'); } }
  else if (a === 'back') POP.cc = ''; else if (a === 'live') { const at = document.querySelector('.mbar .live') || POP.at; return popOpen('live', at); }
  else if (a === 'view') { POP.cc = POP.cc === k ? '' : k; if (k === 'wifi') api.sysGet('wifi').then(x => { CC.wifi = x || { ssid: '', nets: [], known: [] }; popDraw(); }); }
  else if (a === 'set') { popClose(); return k === 'focus' ? api.msOpen('focus') : api.settingsOpen(k); }
  popDraw();
});
document.addEventListener('wheel', e => { const x = e.target.closest && e.target.closest('.tk'); if (!x) return; const i = x.querySelector('input'); if (i.disabled) return; i.value = +i.value - Math.sign(e.deltaY) * 4; i.dispatchEvent(new Event('input', { bubbles: true })); clearTimeout(CC.wt); CC.wt = setTimeout(() => { qsDrag = ''; }, 400); }, { passive: true });
api.on('audio-dev', d => { CC.dev = d; popDraw(); }); api.on('bright', d => { CC.br = d; popDraw(); });

/* ===== What is playing: a pill in the menu bar, and the player that hangs under it ===== */
const livePos = () => { const m = S.media || {}; return Math.min(m.dur || 1e9, (m.pos || 0) + (m.playing && m.at ? (Date.now() - m.at) / 1000 : 0)); };
function liveHtml() {
  const m = S.media || {}, p = livePos(), dur = m.dur || 0;
  return `<div class="lvh"><div class="cov"${S.art ? ` style="background-image:url(${S.art})"` : ''}>${S.art ? '' : GI('note', '26')}</div><div class="cmt"><b>${esc(m.title || t('w.stopped'))}</b><small>${esc(m.artist || '')}</small></div></div>
    <canvas class="wv" width="592" height="72"></canvas><div class="lvt"><small>${mmss2(p)}</small><i class="bar"><u style="width:${dur ? (p / dur * 100).toFixed(1) : 0}%"></u></i><small>${dur ? '-' + mmss2(dur - p) : ''}</small></div>
    <div class="lvc">${icnBtn('media:shuffle', 'shuffle', !!m.shuffle)}${icnBtn('media:prev', 'prev')}<span class="pbtn big" data-act="media:playpause">${GI(m.playing ? 'pause' : 'play', '100%')}</span>${icnBtn('media:next', 'next')}${icnBtn('media:repeat', 'refresh', !!m.repeat)}</div>`;
}
/* The wave is what Windows really plays (sound only, nothing kept). It is only listened to while the player is open. */
let wvA = null, wvS = null, wvOn = false; const wvF = new Uint8Array(128);
async function wvStart() { try { const st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }); st.getVideoTracks().forEach(x => x.stop()); if (!st.getAudioTracks().length) throw 0;
  const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .75; ac.createMediaStreamSource(st).connect(an); wvA = an; wvS = { st, ac }; if (!wvOn) wvStop(); } catch { wvA = false; } }
function wvStop() { wvOn = false; if (wvS) { wvS.st.getTracks().forEach(x => x.stop()); wvS.ac.close(); wvS = null; } wvA = null; }
function wvRun() { if (wvOn) return; wvOn = true; if (wvA === null) { wvA = 0; wvStart(); } const hs = new Float32Array(56);
  const f = () => { const c = POP.el && POP.kind === 'live' && POP.el.querySelector('canvas'); if (!c) return wvStop(); requestAnimationFrame(f);
    const g = c.getContext('2d'), now = performance.now() / 1000, on = (S.media || {}).playing; let moving = false; if (wvA) wvA.getByteFrequencyData(wvF);
    for (let i = 0; i < 56; i++) { const to = !on ? .04 : wvA ? wvF[2 + Math.floor(i * 1.5)] / 255 : .25 + .22 * Math.sin(i / 3 + now * 4) * Math.sin(i / 11 + now * 1.3); if (Math.abs(to - hs[i]) > .004) { hs[i] += (to - hs[i]) * .35; moving = true; } }
    if (!moving) return; g.clearRect(0, 0, 592, 72); g.fillStyle = getComputedStyle(c).color; g.beginPath(); for (let i = 0; i < 56; i++) { const h = Math.max(4, hs[i] * 70); g.roundRect(i * 10.6 + 2, 36 - h / 2, 5, h, 2.5); } g.fill(); };
  f(); }

/* ===== Dock: icons grow with the pointer's distance and push the others aside; the spot under the pointer stays under the pointer ===== */
const magAmt = () => SET.mac_zoom === undefined ? (SET.mac_mag === false ? 0 : .5) : +SET.mac_zoom / 100; // how much the icons grow: 0 = not at all, 1 = twice as big
const MAG = { w: null, cells: [], amp: 0, to: 0, x: 0, raf: 0, t: 0 }; let dkl = null;
function magMeasure(w) { const u = parseFloat(w.style.height), x0 = parseFloat(w.style.left); MAG.w = w; MAG.dh = u; MAG.pw = parseFloat(w.style.width); MAG.x0 = x0; MAG.html = cache[(L.find(x => els[x.id] === w) || {}).id];
  MAG.cells = [...w.querySelectorAll('.dkr>*')].map(el => ({ el, ii: el.querySelector('.ii'), c: x0 + el.offsetLeft + el.offsetWidth / 2, w: el.offsetWidth })); }
function magDraw() {
  const { w, cells, x, dh } = MAG, big = dh * .7, A = magAmt() * (w.classList.contains('wsz') ? .6 : 1) * MAG.amp, R = dh * 2; let E = 0, K = 0;
  for (const c of cells) { const d = Math.abs(x - c.c) / R, k = c.ii && d < 1 ? (1 - d * d) ** 2 : 0; c.s = 1 + A * k; c.e = big * A * k; E += c.e; K += c.e * Math.max(0, Math.min(1, (x - c.c + c.w / 2) / c.w)); }
  let run = -K; for (const c of cells) { c.dx = run + c.e / 2; run += c.e; c.el.style.transform = E ? `translateX(${c.dx.toFixed(2)}px)` : ''; if (c.ii) c.ii.style.transform = c.s > 1 ? `scale(${c.s.toFixed(3)})` : ''; }
  const flat = w.classList.contains('wsz'); dockShape(w, MAG.pw, dh, flat ? [] : cells.filter(c => c.ii).map(c => [c.c - MAG.x0 + c.dx, c.e]), flat ? 0 : E, flat ? 0 : K);
  const hit = MAG.to && !POP.el && !dragMoved && cells.find(c => c.ii && c.el.dataset.name && Math.abs(x - c.c - c.dx) <= (c.w + c.e) / 2);
  if (!dkl) { dkl = document.createElement('div'); dkl.id = 'dkl'; dkl.className = 'gl'; document.body.append(dkl); }
  if (hit) { if (dkl.textContent !== hit.el.dataset.name) { dkl.textContent = hit.el.dataset.name; dkl._w = dkl.offsetWidth; } dkl.style.transform = `translate(${Math.round(hit.c + hit.dx - dkl._w / 2)}px,${Math.round(parseFloat(w.style.top) - 34 - big * (hit.s - 1))}px)`; } dkl.classList.toggle('on', !!hit);
}
function magStep(now) { MAG.raf = 0; const d = Math.min(1, (now - MAG.t) / 120); MAG.t = now; MAG.amp = MAG.to ? Math.min(1, MAG.amp + d) : Math.max(0, MAG.amp - d); magDraw(); if (MAG.amp !== MAG.to) MAG.raf = requestAnimationFrame(magStep); else if (!MAG.to) MAG.w = null; }
const magGo = () => { if (!MAG.raf) { MAG.t = MAG.amp === MAG.to ? performance.now() - 16 : performance.now(); MAG.raf = requestAnimationFrame(magStep); } };
function magEnd() { if (MAG.to) { MAG.to = 0; magGo(); } }
addEventListener('mousemove', e => {
  if (edit) return; const w = !POP.el && e.target.closest && e.target.closest('.w.dk'); if (!w) return magEnd();
  if (MAG.w !== w || MAG.html !== cache[(L.find(x => els[x.id] === w) || {}).id] || MAG.pw !== parseFloat(w.style.width)) magMeasure(w); MAG.x = e.clientX; MAG.to = 1; magGo();
}, true);
document.addEventListener('mouseleave', magEnd);
addEventListener('click', e => { // opening an app bounces its icon until its window is there
  if (edit) return; const it = e.target.closest && e.target.closest('.dk .it[data-launch],.dk .it[data-uwp]:not([data-focus])'); if (!it || !(it.dataset.launch || it.dataset.uwp)) return;
  const ii = it.querySelector('.ii'); ii.animate([{ translate: '0 0' }, { translate: '0 -38%', easing: 'ease-in' }, { translate: '0 0' }], { duration: 620, iterations: 3, easing: 'ease-out' });
}, true);

/* The desktop layers can start smaller than the screen (Windows fits new windows into the work area) and get their full size a moment later: follow it */
addEventListener('resize', () => { if (APP || (SW === innerWidth && SH === innerHeight)) return; SW = innerWidth; SH = innerHeight; LG.size(SW, SH); popClose(true); L.forEach(w => { if (els[w.id]) style(els[w.id], w); }); barLook(); fill(); });

/* The face widget looks at the pointer; the canvas widget gets its code once its sandboxed page is ready */
addEventListener('mousemove', e => {
  if (!L.some(w => w.type === 'face')) return;
  document.querySelectorAll('.w .face').forEach(f => { const r = f.getBoundingClientRect(); if (!r.width) return;
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 400) * 5;
    f.style.setProperty('--lx', (dx / d * k).toFixed(2) + 'px'); f.style.setProperty('--ly', (dy / d * k * 0.7).toFixed(2) + 'px'); });
}, true);
addEventListener('message', e => {
  if (e.data !== 'cv-ready') return;
  const f = [...document.querySelectorAll('iframe.cvf')].find(x => x.contentWindow === e.source); if (!f) return;
  const cs = getComputedStyle(f.closest('.w') || document.body); e.source.postMessage({ code: f.dataset.code || '', color: cs.color, bg: cs.backgroundColor }, '*');
});
