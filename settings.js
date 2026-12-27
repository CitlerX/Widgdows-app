/* The settings window: the look of Widgdows and the most used Windows settings. The pages of the shelf in the app's own window (widgets, layouts, community) live here too.
   Every page is a function that returns rows (ui.*); page.on handles what is special about it. Shared switches: data-set (Widgdows), data-t (taskbar and dock), data-sys (Windows). */
const ui = {
  grp: (title, ...r) => `<section class="grp">${title ? `<h3>${title}</h3>` : ''}<div class="gb">${r.flat().filter(Boolean).join('')}</div></section>`,
  row: (lb, ctl = '', sub = '', attrs = '') => { const tag = /type="(checkbox|range|color|number|text)"|<select/.test(ctl) && !/<button/.test(ctl) ? 'label' : 'div'; return `<${tag} class="rw${attrs ? ' go' : ''}" ${attrs}${attrs ? ' tabindex="0" role="button"' : ''}><span class="lb">${lb}${sub ? `<small>${sub}</small>` : ''}</span>${ctl}</${tag}>`; },
  sw: (a, on) => `<input type="checkbox" class="sw" ${a} ${on ? 'checked' : ''}>`,
  sel: (a, opts, v) => `<select class="fld" ${a}>${opts.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`,
  sl: (a, min, max, v, step = 1, unit) => `<span class="slw"><input type="range" class="sl" ${a} min="${min}" max="${max}" step="${step}" value="${v}" style="--v:${(v - min) / (max - min) * 100}%"${unit === undefined ? '' : ` data-unit="${unit}"`}>${unit === undefined ? '' : `<output>${v}${unit}</output>`}</span>`,
  col: (a, v) => `<input type="color" class="fld" ${a} value="${v}">`,
  txt: (a, v = '', ph = '') => `<input type="text" class="fld" ${a} value="${esc(v)}" placeholder="${esc(ph)}">`,
  btn: (a, l, c = '') => `<button class="btn ${c}" ${a}>${l}</button>`,
  go: (lb, attrs, v = '', sub = '') => ui.row(lb, `<span class="v">${v}</span>${GI('chev', '13')}`, sub, attrs),
  note: x => `<p class="note">${x}</p>`,
  list: (items, key, name) => items.map((i, n) => `<div class="rw">${i.icon ? `<img src="${i.icon}" alt="">` : ''}<span class="lb">${esc(name(i))}</span>${ui.btn(`data-mv="${key}:${n}:-1" aria-label="${t('s.up')}"`, GI('arrowup'), 'i')}${ui.btn(`data-mv="${key}:${n}:1" aria-label="${t('s.down')}"`, GI('arrowdown'), 'i')}${ui.btn(`data-rm="${key}:${n}" aria-label="${t('del')}"`, GI('close'), 'i')}</div>`).join('')
};
const NAV = [
  ['nav.look', ['looks', 'theme'], ['bar', 'dock'], ['live', 'note'], ['apps', 'search']],
  ['nav.pc', ['pc.wifi', 'wifi'], ['pc.bt', 'bt'], ['pc.net', 'net'], ['pc.notif', 'bell'], ['pc.sound', 'vol'], ['pc.focus', 'moon'], ['pc.display', 'sun'], ['pc.wallpaper', 'image'], ['pc.battery', 'battery'], ['pc.lock', 'lock'], ['pc.privacy', 'hand'], ['pc.accounts', 'user'], ['pc.programs', 'grid'], ['pc.keyboard', 'keyboard'], ['pc.mouse', 'mouse'], ['pc.date', 'clock'], ['pc.lang', 'globe'], ['pc.storage', 'disk'], ['pc.access', 'access'], ['pc.about', 'info']],
  ['nav.wd', ['general', 'gear'], ['help', 'info']]
];
let pageQ = '';
// words that also find a page, from the rows on it
const FIND = { looks: ['s.mode', 's.accent', 'col.title', 'gl.title', 'pc.transp'], bar: ['s.docksize', 'mac.mag', 's.taskbar', 'mac.dots', 'mac.genie', 's.fade'], live: ['tab.notch'], apps: ['s.keys', 'mac.hot', 'mac.space', 'mac.tab'], 'pc.display': ['pc.bright', 'qs.night'], 'pc.sound': ['pc.device', 'qs.in'], 'pc.privacy': ['pc.cam', 'pc.micp', 'pc.ext', 'pc.hidden'], 'pc.battery': ['pc.plan', 'pc.sleepAfter'], general: ['lang.title', 'app.autostart', 'fmt.title'], presets: ['p.layouts'], widgets: ['app.add'] };
function navDraw() {
  const q = pageQ.toLowerCase(), hit = k => !q || [t('tab.' + k), ...(FIND[k] || []).map(x => t(x))].some(x => x.toLowerCase().includes(q));
  patch($('#nav'), NAV.map(([h, ...ps]) => { const l = ps.filter(([k]) => hit(k)); return l.length ? (h ? `<h4>${t(h)}</h4>` : '') + l.map(([k, ic]) => `<button class="nv${k === tab ? ' on' : ''}" data-k="${k}" data-tab="${k}"${k === tab ? ' aria-current="page"' : ''}>${GI(ic, '16')}<span>${esc(t('tab.' + k))}</span></button>`).join('') : ''; }).join('') || `<p class="note">${t('sm.none')}</p>`);
}
function openTab(k) { if (MAIN && k !== 'style' && !SHELF.includes(k)) return api.settingsOpen(k, Q.d); if (PREFS && (!PAGES[k] || SHELF.includes(k))) k = { home: 'looks', about: 'pc.about', update: 'pc.about', wifi: 'pc.wifi', bt: 'pc.bt', sound: 'pc.sound', battery: 'pc.battery', display: 'pc.display', focus: 'pc.focus' }[k] || 'looks'; tab = k; $('#page').scrollTop = 0; panel(); }
function panel() {
  if (MAIN) return shelf(); if (!PREFS) return; if (!PAGES[tab] || SHELF.includes(tab)) return openTab(tab); $('#ttl').textContent = t('tab.' + tab); navDraw();
  const P = PAGES[tab]; if (P.enter && panel.was !== tab) P.enter(); panel.was = tab; pageDraw(true);
}
const pageDraw = fresh => { const P = PAGES[tab]; if (!P || tab === 'style') return; const h = P.html(); if (fresh || P.fresh) { $('#page').innerHTML = h; if (P.after) P.after(); } else patch($('#page'), h); };
const setS = (k, v) => { SET[k] = v; api.setSettings({ [k]: v }); };
const redock = () => { L.forEach(w => { if (w.type === 'dock') { cache[w.id] = null; style(els[w.id], w); } }); fill(L); };
const move = (a, n, d) => { const m = n + d; if (m < 0 || m >= a.length) return a; const b = [...a]; [b[n], b[m]] = [b[m], b[n]]; return b; };

/* ===== Pages: your desktop ===== */
const PC = { info: {}, sys: {}, wifi: null, pwr: null, priv: null, sto: null, wp: null };
const tog = (k, lb, def = true, sub) => ui.row(lb, ui.sw(`data-set="${k}"`, def ? SET[k] !== false : SET[k] === true), sub);
const PAGES = {
  widgets: { fresh: true, enter: () => { if (!GAL.items) galLoad().then(() => { if (GAL.cfg.browse && tab === 'widgets') pageDraw(true); }); }, html: () => cats() + '<div class="wgg" id="wgg"></div>', after: () => galleryDraw(),
    input: e => { if (e.target.id === 'wgq') { wgQ = e.target.value; galleryDraw(); } },
    click: e => {
      const x = e.target.closest('[data-ud]'); if (x) { UP.splice(+x.dataset.ud, 1); api.setPresets(UP); return galleryDraw(); }
      const card = e.target.closest('.wgi'); if (card && Date.now() - ($('#page').dropped || 0) > 80) { addNew(galleryDraw.items[+card.dataset.i].make(), true); card.classList.add('ok'); const l = card.querySelector('span'), o = l.textContent; l.textContent = t('wg.added'); setTimeout(() => { card.classList.remove('ok'); l.textContent = o; }, 1200); } } },
  presets: { fresh: true, html: () => { drop(PV); PV = []; const own = UP.map((u, i) => ({ ...u, i })).filter(u => u.layout);
      const card = (a, name, x = '') => `<div class="wgi" ${a} role="button" tabindex="0"><div class="wgb lay"></div><span>${esc(name)}</span>${x}</div>`;
      return `<div class="wgc"><span class="hint">${t('p.hover')}</span><span class="gap"></span>${ui.txt('id="plname"', '', t('p.savelay'))}${ui.btn('id="pslay"', t('s.save'))}</div><div class="wgg">${own.map(u => card(`data-lu="${u.i}"`, u.name, `<button class="btn i pvx" data-lud="${u.i}" aria-label="${t('del')}">${GI('close')}</button>`)).join('')}${Object.keys(LAYOUT_NAMES).map(k => card(`data-ls="${k}"`, t(LAYOUT_NAMES[k]))).join('')}</div>`; },
    after: () => document.querySelectorAll('#page .wgb.lay').forEach(b => lazy.observe(b)),
    click: async e => { const d = (e.target.closest('[data-ls],[data-lu],[data-lud],#pslay') || {}).dataset; if (!d) return;
      const del = e.target.closest('[data-lud]'); if (del) { UP.splice(+del.dataset.lud, 1); api.setPresets(UP); return pageDraw(true); }
      if (e.target.closest('#pslay')) { UP.push({ name: $('#plname').value.trim() || t('p.layout'), layout: structuredClone(L) }); api.setPresets(UP); return pageDraw(true); }
      const u = d.lu && UP[+d.lu]; toast(t('p.used'), useLayout(u ? u.layout.map(w => reID(structuredClone(w))) : STARTERS[d.ls](), u && u.T)); } },
  looks: { html: () => { const th = SET.theme || {}, i = PC.info.theme || {};
      return ui.grp('', ui.row(t('s.mode'), ui.sel('data-set="mode"', [['system', t('s.mode.system')], ['light', t('pc.light')], ['dark', t('pc.dark')]], SET.mode || 'system')),
          ui.row(t('s.winmode'), ui.sel('data-w="theme"', [['light', t('pc.light')], ['dark', t('pc.dark')]], i.light === 1 ? 'light' : 'dark')),
          ui.row(t('s.accent'), `<span class="accs">${[['auto', ['conic-gradient(#ff5f57,#febc2e,#28c840,#0a84ff,#a05ae6,#ff5f57)']], ...Object.entries(LG.ACC)].map(([k, c]) => `<button data-acc="${k}" class="${(SET.accent || 'auto') === k ? 'on' : ''}" style="background:${c[0]}" aria-label="${t('ac.' + k)}"></button>`).join('')}</span>`),
          ui.row(t('pc.transp'), ui.sw('data-w="transp"', i.transp !== 0)))
        + ui.grp(t('gl.title'), ui.row(t('gl.note'), ''), ui.row('', ui.btn('data-gl="wallpaper"', t('gl.wall')) + ui.btn('data-gl="screen"', t('gl.screen')) + ui.btn('data-gl="file"', t('gl.file'))))
        + ui.grp(t('col.title'), ui.row(t('s.colfrom'), ['wallpaper:wall', 'screen:screen', 'file:file', 'accent:accent'].map(x => ui.btn(`data-src="${x.split(':')[0]}"`, t('col.' + x.split(':')[1]))).join(''), COLMSG),
          PAL.length ? ui.row(t('s.palette'), `<span class="accs">${PAL.map(c => `<button data-swc="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</span>`) : '',
          ui.row(t('col.mode'), ui.sel('data-m="mode"', [['dark', t('col.dark')], ['light', t('col.light')]], th.mode || 'dark')), ...[['bg', 'col.bg'], ['bg2', 'col.bg2'], ['c', 'col.c'], ['accent', 'col.ac']].map(([k, l]) => ui.row(t(l), ui.col(`data-th="${k}"`, THEME[k]))),
          ui.row(t('col.auto'), ui.sw('data-m="auto"', th.auto)), ui.row('', ui.btn('data-ap="all"', t('col.all'), 'p') + ui.btn('data-ap="glass"', t('s.allglass')))) + ui.note(t('col.note')); },
    enter: () => pcInfo(),
    input: e => { const x = e.target, d = x.dataset; if (d.th) commitTheme({ [d.th]: x.value }); else if (d.m === 'mode') commitTheme({ mode: x.value, ...(LASTP ? themeFrom(LASTP, x.value) : {}) }); else if (d.m === 'auto') commitTheme({ auto: x.checked });
      else if (d.w === 'theme') { api.macTheme(x.value); PC.info.theme = { ...PC.info.theme, light: x.value === 'light' ? 1 : 0 }; } else if (d.w === 'transp') api.macTransp(x.checked); },
    click: async e => { const x = e.target.closest('button'); if (!x) return; const d = x.dataset;
      if (d.acc) { setS('accent', d.acc); LG.accent(d.acc); pageDraw(); } else if (d.gl) { x.disabled = true; const ok = await api.glassSet(d.gl); x.disabled = false; if (ok) toast(t('sm.picok')); }
      else if (d.src) { x.disabled = true; await pull(d.src); x.disabled = false; pageDraw(); } else if (d.swc) { commitTheme({ accent: d.swc }); pageDraw(); }
      else if (d.ap === 'all') applyTheme(L.filter(w => w.type !== 'dock' && w.type !== 'menubar'), true); else if (d.ap === 'glass') { walk(L, w => { if (w.type !== 'group' && !(TYPES[w.type] || {}).s) w.s = { ...w.s, ...LIQUID, r: Math.max(w.s.r, 18), shape: w.s.shape, theme: false, grad: false, bw: 0 }; }); render(); save(); } } },
  bar: { html: () => { const dk = L.find(w => w.type === 'dock'), mb = L.some(w => w.type === 'menubar'), own = T.on && T.gone;
      return ui.grp(t('s.bar'), ui.row(t('s.showbar'), ui.sw('data-b="menubar"', mb)))
        + ui.grp(t('s.dock'), ui.row(t('s.showdock'), ui.sw('data-b="dock"', !!dk)), dk && ui.row(t('s.docksize'), ui.sl('data-b="size"', 40, 96, Math.min(96, Math.max(40, dk.h)), 4, ' px')), dk && ui.row(t('mac.mag'), ui.sl('data-set="mac_zoom"', 0, 100, Math.round(magAmt() * 100), 5, ' %')), dk && ui.row(t('tb.winsize'), ui.sw('data-t="winsize"', T.winsize === true)), dk && ui.row(t('tb.front'), ui.sw('data-t="front"', dk.top)))
        + (dk ? ui.grp(t('d.items'), ui.list(dk.o.items, 'dock', i => i.name || t('m.' + i.k)), ui.row('', ui.sel('id="minisel"', MINI.map(k => [k, t('m.' + k)]), '') + ui.btn('data-b="mini"', t('d.add')) + ui.btn('data-b="app"', t('d.addapp')))) : '')
        + ui.grp(t('s.taskbar'), ui.row(t('tb.gone'), ui.sw('data-b="replace"', own), t('tb.note')), !own && ui.row(t('tb.on'), ui.sw('data-t="on"', T.on)), !own && T.on && ui.row(t('tb.hide'), ui.sw('data-t="hide"', T.hide)), !own && T.on && ui.row(t('tb.align'), ui.sel('data-t="align"', ['keep', 'left', 'center'].map(k => [k, t('a.' + k)]), T.align)),
          !own && T.on && ui.row(t('tb.mode'), ui.sel('data-t="mode"', ['default', 'clear', 'blur', 'acrylic', 'solid'].map(k => [k, t('md.' + k)]), T.mode)), !own && T.on && ui.row(t('tb.color'), ui.col('data-t="color"', T.color)), !own && T.on && ui.row(t('tb.strength'), ui.sl('data-t="alpha"', 0, 100, T.alpha, 1, '%')))
        + ui.grp(t('s.windows'), tog('mac_fade', t('s.fade')), tog('desk', t('tb.desk')), tog('dots', t('mac.dots'), false), tog('genie', t('mac.genie'), false), ui.row(t('tb.glass'), ui.sel('data-set="glass"', ['acrylic', 'mica', 'off'].map(v => [v, t('gl.' + v)]), SET.glass || 'acrylic'))); },
    input: e => { const x = e.target, d = x.dataset, dk = L.find(w => w.type === 'dock');
      if (d.t) { T[d.t] = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value; if (d.t === 'front' && dk) { dk.top = x.checked; render(); save(); } redock(); api.taskbar(T, tbPayload()); if (d.t === 'on') pageDraw(); return; }
      if (d.b === 'size' && dk) { dk.h = +x.value; redock(); save(); return; }
      if (d.b === 'menubar' || d.b === 'dock') { if (x.checked) { const w = mk(d.b, 0, 0); if (d.b === 'dock') w.y = SH - w.h - 8; L.push(w); } else { drop(L.filter(w => w.type === d.b)); L = L.filter(w => w.type !== d.b); } render(); save(); api.taskbar(T, tbPayload()); return pageDraw(); }
      if (d.b === 'replace') { if (x.checked) replaceTaskbar(); else { T = { ...T, on: false, hide: false, gone: false }; api.taskbar(T, tbPayload()); } pageDraw(); } },
    click: async e => { const x = e.target.closest('button'), dk = L.find(w => w.type === 'dock'); if (!x || !dk) return; const d = x.dataset, a = dk.o.items;
      if (d.mv) { const [, n, k] = d.mv.split(':'); dk.o.items = move(a, +n, +k); } else if (d.rm) a.splice(+d.rm.split(':')[1], 1); else if (d.b === 'mini') a.push({ k: $('#minisel').value }); else if (d.b === 'app') { const p = await api.pickApp(); if (!p) return; a.splice(Math.max(1, a.findIndex(i => i.k === 'sep')), 0, p); } else return; redock(); save(); pageDraw(); } },
  live: { html: () => { const n = nGet();
      const extra = (it, i, key) => it.k === 'text' ? ui.row(t('f.text'), ui.txt(`data-nf="${key}:${i}:text"`, it.text)) : it.k === 'timer' ? ui.row(t('i.min'), `<input type="number" class="fld" min="1" max="999" data-nf="${key}:${i}:min" value="${it.min || 25}">`) : it.k === 'count' ? ui.row(t('f.label'), ui.txt(`data-nf="${key}:${i}:label"`, it.label) + `<input type="date" class="fld" data-nf="${key}:${i}:date" value="${esc(it.date)}">`) : it.k === 'status' ? ui.row(t('i.status'), N_STAT.map(s => `<label class="ck"><input type="checkbox" data-ns="${key}:${i}:${s}" ${(it.list || []).includes(s) ? 'checked' : ''}>${t('i.' + s)}</label>`).join('')) : '';
      const list = (key, kinds) => (n[key] || []).map((it, i) => ui.list([it], key, x => t('i.' + x.k)).replace(new RegExp(key + ':0', 'g'), key + ':' + i) + extra(it, i, key)).join('') + ui.row('', ui.sel(`id="sel-${key}"`, kinds.map(k => [k, t('i.' + k)]), '') + ui.btn(`data-na="${key}"`, t('d.add')));
      const rng = (k, l, a, b, s) => ui.row(t(l), ui.sl(`data-nv="${k}"`, a, b, n[k], s, ' px'));
      return ui.note(t('s.livenote')) + ui.grp(t('tab.notch'), ui.row(t('n.on'), ui.sw('data-nb="on"', n.on), t('n.hint')), n.on && ui.row(t('n.mode'), ui.sel('data-nv="mode"', [['autohide', t('n.auto')], ['always', t('n.always')]], n.mode)), n.on && ui.row(t('n.flush'), ui.sw('data-nb="flush"', n.flush)), n.on && ui.row(t('n.player'), ui.sw('data-nb="player"', n.player)))
        + (n.on ? ui.grp(t('s.size'), rng('w', 'n.cw', 100, 400, 5), rng('h', 'n.ch', 24, 70, 1), rng('ew', 'n.ew', 400, 1000, 10), rng('eh', 'n.eh', 112, 460, 4), rng('x', 'n.x', -800, 800, 10)) + ui.grp(t('n.compact'), list('compact', N_COMPACT)) + (n.player ? '' : ui.grp(t('n.nook'), list('nook', N_NOOK)) + ui.grp(t('n.tray'), ui.list(n.tray || [], 'tray', x => x.name), ui.row('', ui.btn('id="ntadd"', t('d.addapp'))))) : ''); },
    input: e => { const x = e.target, d = x.dataset; if (d.nv) nSet({ [d.nv]: x.type === 'range' ? +x.value : x.value });
      else if (d.nb === 'player') { nSet(x.checked ? { player: true, ew: 400, eh: 112 } : { player: false, ew: 660, eh: 240 }); pageDraw(); } else if (d.nb) { nSet({ [d.nb]: x.checked }); pageDraw(); }
      else if (d.nf) { const [key, i, f] = d.nf.split(':'), a = nGet()[key].map(o => ({ ...o })); a[+i][f] = x.type === 'number' ? +x.value : x.value; nSet({ [key]: a }); }
      else if (d.ns) { const [key, i, f] = d.ns.split(':'), a = nGet()[key].map(o => ({ ...o })), l = new Set(a[+i].list || []); x.checked ? l.add(f) : l.delete(f); a[+i].list = N_STAT.filter(s => l.has(s)); nSet({ [key]: a }); } },
    click: async e => { const x = e.target.closest('button'); if (!x) return; const d = x.dataset, n = nGet(); if (d.na) nSet({ [d.na]: [...n[d.na], nNew($('#sel-' + d.na).value)] }); else if (d.rm) { const [k, i] = d.rm.split(':'); nSet({ [k]: n[k].filter((_, j) => j !== +i) }); } else if (d.mv) { const [k, i, dir] = d.mv.split(':'); nSet({ [k]: move(n[k], +i, +dir) }); }
      else if (x.id === 'ntadd') { const a = await api.pickApp(); if (!a) return; nSet({ tray: [...n.tray, { path: a.path, name: a.name, icon: a.icon }] }); } else return; pageDraw(); } },
  apps: { html: () => { const st = SET.start || {}, gs = st.groups && st.groups.length ? st.groups : SD ? SD.groups : [];
      return ui.grp(t('s.keys'), ui.row(t('sm.winkey'), ui.sw('data-st="winKey"', st.winKey !== false)), tog('mac_space', t('mac.space')), tog('mac_altspace', t('mac.altspace')), tog('mac_tab', t('mac.tab')), tog('mac_up', t('mac.up')), tog('mac_hot', t('mac.hot')), tog('macset', t('mac.set'), false))
        + gs.map((g, gi) => ui.grp(esc(g.key === 'pinned' ? t('sm.pinned') : g.name), ui.list(g.apps, 'g' + gi, a => a.name), ui.row('', `<input class="fld" list="apps-dl" data-ga="${gi}" placeholder="${t('sm.pick')}">` + (g.key === 'pinned' ? '' : ui.btn(`data-gd="${gi}"`, t('s.delgroup'), 'r'))))).join('')
        + ui.grp(t('sm.addgroup'), ui.row(t('sm.gname'), ui.txt('id="sgn"') + ui.btn('id="sgadd"', t('d.add')))) + `<datalist id="apps-dl">${SD ? SD.apps.map(a => `<option value="${esc(a.name)}">`).join('') : ''}</datalist><div class="grp">${ui.btn('id="sreset"', t('sm.reset'))}</div>`; },
    enter: () => { if (!SD) api.startData().then(d => { SD = d; if (tab === 'apps') pageDraw(); }); },
    edit: fn => { const own = SET.start && SET.start.groups && SET.start.groups.length ? SET.start.groups : (SD || { groups: [] }).groups, g = own.map(x => ({ ...x, apps: [...x.apps] })); fn(g); stSave(g); pageDraw(); },
    input: e => { const x = e.target; if (x.dataset.st) { SET.start = { ...(SET.start || {}), [x.dataset.st]: x.checked }; api.setSettings({ start: SET.start }); } },
    change: e => { const x = e.target; if (x.dataset.ga === undefined || !SD) return; const a = SD.apps.find(y => y.name.toLowerCase() === x.value.trim().toLowerCase()); x.value = ''; if (a) PAGES.apps.edit(g => { const l = g[+x.dataset.ga].apps; if (!l.some(y => y.name === a.name)) l.push({ name: a.name, path: a.path, uwp: a.uwp }); }); },
    click: e => { const x = e.target.closest('button'); if (!x) return; const d = x.dataset, ed = PAGES.apps.edit; if (d.rm) { const [k, n] = d.rm.split(':'); ed(g => g[+k.slice(1)].apps.splice(+n, 1)); } else if (d.mv) { const [k, n, dir] = d.mv.split(':'); ed(g => { const o = g[+k.slice(1)]; o.apps = move(o.apps, +n, +dir); }); }
      else if (d.gd !== undefined) ed(g => g.splice(+d.gd, 1)); else if (x.id === 'sgadd') { const n = $('#sgn').value.trim(); $('#sgn').value = ''; ed(g => g.push({ name: n || t('sm.addgroup'), apps: [] })); } else if (x.id === 'sreset') { stSave([]); pageDraw(); } } },
  community: { fresh: true, html: () => { if (!GAL.items) return cats() + `<div class="cmy"><p class="note">${t('pc.loading')}</p></div>`; if (!GAL.cfg.browse) return cats() + `<div class="cmy">${ui.note(t('g.setup'))}</div>`;
      const q = GAL.q.toLowerCase(), it = GAL.items.filter(i => !q || JSON.stringify([i.name, i.description, i.tags, i.author]).toLowerCase().includes(q));
      return cats() + '<div class="cmy">' + ui.grp('', ui.row('', `<input class="fld" id="gq" placeholder="${t('g.search')}" value="${esc(GAL.q)}">${ui.btn('id="gr"', t('g.refresh'))}`), it.map(i => ui.row(esc(i.name), ui.btn(`data-gi="${esc(i.id)}" ${GAL.got[i.id] ? 'disabled' : ''}`, t(GAL.got[i.id] ? 'g.got' : 'g.install')), esc(`${t('g.by')} ${i.author || ''} · ${i.description || ''}`))), !it.length && ui.row(t('g.none'))) + (GAL.err ? ui.note(t('g.err') + ' ' + esc(GAL.err)) : '')
        + (!GAL.cfg.publish ? '' : ui.grp(t('g.publish'), !GAL.login ? ui.row(GAL.code ? t('g.code') + ' <b>' + esc(GAL.code) + '</b>' : '', ui.btn('id="login"', t('g.login'))) : [ui.row(t('g.pname'), ui.txt('id="gn" maxlength="60"')), ui.row(t('g.pdesc'), ui.txt('id="gd" maxlength="300"')), ui.row(t('g.ptags'), ui.txt('id="gt" maxlength="80"')), ui.row('', ui.btn('id="logout"', t('g.logout')) + ui.btn('id="send"', t('g.send'), 'p'), t('g.public'))])) + (GAL.msg ? ui.note(esc(GAL.msg)) : '') + '</div>'; },
    enter: () => { if (!GAL.items) galLoad().then(galDraw); }, change: e => { if (e.target.id === 'gq') { GAL.q = e.target.value; pageDraw(true); } },
    click: async e => { const x = e.target.closest('button'); if (!x) return;
      if (x.id === 'gr') { GAL.items = null; pageDraw(true); galLoad().then(galDraw); }
      else if (x.dataset.gi) { const i = GAL.items.find(y => y.id === x.dataset.gi), r = await api.galleryGet(x.dataset.gi), c = clean(r && r.widget); if (!c) GAL.msg = t('g.err') + ' ' + ((r && r.error) || '?'); else { UP.push({ name: i.name, widget: structuredClone(c) }); api.setPresets(UP); GAL.got[i.id] = true; GAL.msg = ''; addNew(c, true); } galDraw(); }
      else if (x.id === 'login') { GAL.msg = ''; api.ghLogin().then(r => { GAL.code = ''; GAL.login = !!r.ok; GAL.msg = r.error ? t('g.err') + ' ' + r.error : ''; galDraw(); }); } else if (x.id === 'logout') { await api.ghLogout(); GAL.login = false; galDraw(); }
      else if (x.id === 'send') { const w = sel.length === 1 && L.find(y => y.id === sel[0]), c = w && clean(structuredClone(w)); if (!c) GAL.msg = t('g.sel'); else { c.x = 0; c.y = 0; const r = await api.galleryPublish({ widget: c, meta: { name: $('#gn').value.trim() || t('t.' + c.type), description: $('#gd').value.trim(), tags: $('#gt').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8) } }); GAL.msg = r.ok ? t('g.sent') : t('g.err') + ' ' + (r.error || '?'); } galDraw(); } } },
  general: { html: () => { const lang = SET.lang || 'auto';
      return ui.grp('', ui.row(t('lang.title'), ui.sel('data-set="lang"', [['auto', t('lang.auto')], ...Object.keys(LOC).sort().map(k => [k, LOC[k]._name || k])], lang)), ui.row(t('fmt.title'), ui.sel('data-set="fmt"', [['system', t('fmt.system')], ['language', t('fmt.language')]], SET.fmt || 'system')), ui.row(t('app.autostart'), ui.sw('data-g="autostart"', DIAG && DIAG.autostart)), tog('match', t('app.match')), tog('mac_dot', t('mac.dot'), false))
        + ui.grp('', ui.go(t('h.open'), 'data-g="data"'), ui.go(t('app.quit'), 'data-g="quit"', '', t('app.hint'))) + ui.note(`Widgdows ${esc(DIAG ? DIAG.version : '')}`); },
    enter: () => getDiag(() => { if (tab === 'general') pageDraw(); }), input: e => { if (e.target.dataset.g === 'autostart') { api.autostart(e.target.checked); if (DIAG) DIAG.autostart = e.target.checked; } },
    click: e => { const g = (e.target.closest('[data-g]') || {}).dataset; if (g && g.g === 'data') api.openData(); else if (g && g.g === 'quit') api.quit(); } },
  help: { html: () => { const keys = [['Win', 'k.apps'], ['Win Space', 'k.search'], ['Win Tab', 'k.switch'], ['Win ↑', 'k.overview'], ['Ctrl Alt E', 'k.window'], ['Ctrl Alt T', 'k.hide'], ['Esc', 'k.esc']];
      return ui.grp(t('s.keys'), keys.map(([k, l]) => ui.row(t(l), `<span class="kb">${k.split(' ').map(x => `<kbd>${x === 'Space' ? t('k.space') : x}</kbd>`).join('')}</span>`))) + ui.grp(t('s.help'), HELP.map(h => `<details${h.ok && DIAG && !DIAG[h.ok] ? ' open' : ''}><summary class="rw"><span class="lb">${t('h.' + h.k + '.t')}</span>${h.ok && DIAG ? `<span class="v ${DIAG[h.ok] ? 'good' : 'warn'}">${t(DIAG[h.ok] ? 'h.ok' : 'h.no')}</span>` : ''}${GI('chev', '13')}</summary><p class="note">${t('h.' + h.k + '.d')}</p>${(h.cmds || []).map(c => `<div class="rw"><code>${esc(c)}</code>${ui.btn(`data-copy="${esc(c)}"`, t('h.copy'))}</div>`).join('')}${h.btn ? ui.row('', ui.btn(`data-btn="${h.btn}"`, t('h.' + h.btn))) : ''}</details>`)); },
    enter: () => getDiag(() => { if (tab === 'help') pageDraw(); }),
    click: e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.copy) { navigator.clipboard.writeText(x.dataset.copy).catch(() => {}); toast(t('h.copied')); } else if (x.dataset.btn === 'open') api.openData(); else if (x.dataset.btn === 'restart') { if (x.dataset.sure) api.restartExplorer(); else { x.dataset.sure = 1; x.textContent = t('mb.sure'); } } } }
};

/* ===== Pages: this PC. Some controls change Windows directly (syset.js, audio.ps1), the rest opens the right page of Windows' own Settings ===== */
const ms = (k, l) => ui.go(l || t('pc.more'), `data-ms="${k}"`);
const psw = (k, l, on) => ui.row(l, ui.sw(`data-sys="${k}"`, on));
const TIMES = () => [[60, '1 ' + t('pc.min')], [300, '5 ' + t('pc.min')], [600, '10 ' + t('pc.min')], [900, '15 ' + t('pc.min')], [1800, '30 ' + t('pc.min')], [3600, '1 ' + t('pc.hr')], [7200, '2 ' + t('pc.hr')], [0, t('pc.never')]];
const gb = b => (b / 1073741824).toFixed(0) + ' GB';
const get = (what, into) => () => api.sysGet(what).then(d => { PC[into] = d || PC[into]; pageDraw(); });
function pcInfo() { api.macInfo().then(i => { PC.info = i || {}; pageDraw(); }); }
const devRows = f => ((CC.dev || {})[f] || []).map(d => ui.row(esc(d.name), d.def ? GI('tick', '16') : '', '', `data-dev="${esc(d.id)}"`));
const loadRow = () => ui.grp('', ui.row(`<span class="v">${t('pc.loading')}</span>`));
const isPC = process => SYS.platform === 'win32';
const pcPage = (k, html, enter) => { PAGES['pc.' + k] = { html, enter }; };
pcPage('wifi', () => { const y = PC.sys, w = PC.wifi; return ui.grp('', psw('wifi', 'Wi-Fi', y.wifi === 'On'), w && w.ssid && ui.row(esc(w.ssid), ui.btn('data-do="disconnect"', t('pc.disconnect')), `${t('pc.connected')} · ${t('pc.signal')} ${w.signal}%`)) + (!w ? (isPC() ? loadRow() : '') : ui.grp(t('pc.networks'), w.nets.filter(n => n !== w.ssid).map(n => ui.row(esc(n), w.known.includes(n) ? ui.btn(`data-do="connect" data-v="${esc(n)}"`, t('pc.connect')) : GI('lock', '14'))), !w.nets.length && ui.row(t('pc.none')))) + ui.grp('', ms('wifi')); }, () => { get('sys', 'sys')(); get('wifi', 'wifi')(); });
pcPage('bt', () => ui.grp('', psw('bluetooth', 'Bluetooth', PC.sys.bluetooth === 'On')) + ui.grp('', ms('bt', t('pc.pair'))), get('sys', 'sys'));
pcPage('net', () => ui.grp('', ms('net', t('pc.status')), ms('vpn', 'VPN')));
pcPage('notif', () => ui.grp('', PC.priv && psw('toast', t('pc.banners'), PC.priv.toast), ms('focus', t('qs.focus')), ms('notif')), get('privacy', 'priv'));
pcPage('focus', () => ui.grp('', ms('focus', t('pc.openfocus'))) + ui.note(t('pc.d_focus')));
pcPage('sound', () => { const v = S.vol || { v: 0, iv: 0 }; return ui.grp(t('qs.out'), ui.row(t('pc.volume'), ui.sl('data-vol="out"', 0, 100, v.v || 0, 1, '%')), ui.row(t('pc.mute'), ui.sw('data-vol="mout"', v.m)), devRows('out')) + ui.grp(t('qs.in'), ui.row(t('pc.volume'), ui.sl('data-vol="in"', 0, 100, Math.max(0, v.iv || 0), 1, '%')), ui.row(t('pc.mute'), ui.sw('data-vol="min"', v.im)), devRows('in')) + ui.grp('', ms('sound')); }, () => { api.audio('list'); api.audioState().then(s => { if (s && s.dev) CC.dev = s.dev; pageDraw(); }); });
pcPage('display', () => { const b = CC.br; return ui.grp('', b && b.n ? ui.row(t('pc.bright'), ui.sl('data-vol="br"', 0, 100, b.v, 1, '%')) : ui.row(t('pc.bright'), '<span class="v">–</span>', b ? t('qs.nobright') : ''), PC.sys.night && psw('night', t('qs.night'), PC.sys.night === 'On')) + ui.grp('', ms('night', t('pc.nightset')), ms('display', t('pc.resolution'))); }, () => { api.audio('getbright'); api.audioState().then(s => { if (s && s.br) CC.br = s.br; pageDraw(); }); get('sys', 'sys')(); });
pcPage('wallpaper', () => `<div class="wpv">${PC.wp ? `<img src="${PC.wp}" alt="">` : ''}</div>` + ui.grp('', ui.row(t('pc.wp'), ui.btn('data-do="wp"', t('pc.choose'), 'p')), ms('bg')), () => api.wallpaper(640).then(u => { PC.wp = u; pageDraw(); }).catch(() => {}));
pcPage('battery', () => { const p = PC.pwr; return ui.grp('', S.bat && ui.row(t('pc.level'), `<span class="v">${Math.round(S.bat.level * 100)}% · ${t(S.bat.charging ? 'w.charging' : 'w.onbat')}</span>`), p && p.plans.length && ui.row(t('pc.plan'), ui.sel('data-sys="plan"', p.plans.map(x => [x.id, x.name]), (p.plans.find(x => x.on) || {}).id)), p && ui.row(t('pc.screenOff'), ui.sel('data-sys="screen"', TIMES(), p.screen)), p && ui.row(t('pc.sleepAfter'), ui.sel('data-sys="sleep"', TIMES(), p.sleep))) + ui.grp('', ms('power')); }, get('power', 'pwr'));
pcPage('lock', () => ui.grp('', ui.go(t('mb.lock'), 'data-do="lock"'), ms('lock', t('pc.lockpic'))));
pcPage('privacy', () => { const p = PC.priv; return !p ? (isPC() ? loadRow() : ui.grp('', ms('privacy'))) : ui.grp(t('pc.perm'), psw('cam', t('pc.cam'), p.cam), psw('mic', t('pc.micp'), p.mic), psw('loc', t('pc.locp'), p.loc)) + ui.grp(t('mb.files'), psw('ext', t('pc.ext'), p.ext), psw('hidden', t('pc.hidden'), p.hidden)) + ui.grp('', ms('privacy')); }, get('privacy', 'priv'));
pcPage('accounts', () => ui.grp('', ui.row(t('pc.user'), `<span class="v">${esc(PC.info.user || '')}</span>`), ms('accounts')), pcInfo);
pcPage('programs', () => ui.grp('', ms('apps', t('pc.installed')), ms('startup', t('pc.startup'))));
pcPage('keyboard', () => ui.grp('', ui.row(t('pc.kdelay'), ui.sl('data-sys="kdelay"', 0, 3, 3 - (PC.sys.kdelay ?? 1))), ui.row(t('pc.krate'), ui.sl('data-sys="krate"', 0, 31, PC.sys.krate ?? 31))) + ui.grp('', ms('keyboard')), get('sys', 'sys'));
pcPage('mouse', () => ui.grp('', ui.row(t('pc.speed'), ui.sl('data-sys="mspeed"', 1, 20, PC.sys.mspeed ?? 10)), ui.row(t('pc.wheel'), ui.sl('data-sys="wheel"', 1, 20, PC.sys.wheel ?? 3, 1, '')), psw('mswap', t('pc.swap'), PC.sys.mswap === 1)) + ui.grp('', ms('mouse')), get('sys', 'sys'));
pcPage('date', () => ui.grp('', ui.row(t('pc.now'), `<span class="v">${new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>`), ms('date')));
pcPage('lang', () => ui.grp('', ui.go(t('lang.title'), 'data-tab="general"', '', t('pc.wdlang')), ms('lang')));
pcPage('storage', () => { const s = PC.sto; return ui.grp('', s && `<div class="rw col"><span class="lb">C:<small>${gb(s.free)} ${t('pc.free')} ${gb(s.total)}</small></span><i class="bar"><u style="width:${((s.total - s.free) / s.total * 100).toFixed(1)}%"></u></i></div>`, ms('storage')); }, get('storage', 'sto'));
pcPage('access', () => ui.grp('', psw('anim', t('pc.anim'), PC.sys.anim === 1), ms('access')), get('sys', 'sys'));
pcPage('about', () => { const i = PC.info, v = x => `<span class="v">${esc(x || '')}</span>`; return ui.grp('', ui.row(t('pc.name'), v(i.host)), ui.row('Windows', v(i.os)), ui.row(t('pc.chip'), v(i.cpu)), ui.row(t('pc.mem'), v(i.ram ? i.ram + ' GB' : '')), ui.row('Widgdows', v(i.version))) + ui.grp('', ms('update', t('pc.update')), ms('about')); }, pcInfo);

/* ===== Shared handlers ===== */
if (APP) {
  const pg = $('#page');
  pg.addEventListener('input', e => { const x = e.target, d = x.dataset, P = PAGES[tab]; if (x.classList.contains('sl')) { x.style.setProperty('--v', (x.value - x.min) / (x.max - x.min) * 100 + '%'); if (d.unit !== undefined) x.nextElementSibling.textContent = x.value + d.unit; }
    if (d.set) { const v = x.type === 'checkbox' ? x.checked : x.value; setS(d.set, v); if (d.set === 'desk') redock(); return; }
    if (d.vol) { const v = +x.value; if (d.vol === 'br') { if (CC.br) CC.br.v = v; ccSend('br', 'bright ' + v); } else if (d.vol === 'out' || d.vol === 'in') { if (S.vol) S.vol[d.vol === 'out' ? 'v' : 'iv'] = v; ccSend(d.vol, `vol ${d.vol} ${v}`); } else api.audio(`mute ${d.vol === 'mout' ? 'out' : 'in'} ${x.checked ? 1 : 0}`); return; }
    if (P && P.input) P.input(e); });
  pg.addEventListener('change', e => { const x = e.target, k = x.dataset.sys, P = PAGES[tab]; if (k) { const radio = ['wifi', 'bluetooth', 'night'].includes(k), v = x.type === 'checkbox' ? (radio ? (x.checked ? 'On' : 'Off') : x.checked ? 1 : 0) : k === 'kdelay' ? 3 - +x.value : x.value;
      api.sysSet(k, v).then(d => { if (d && typeof d === 'object') PC[['cam', 'mic', 'loc', 'toast', 'ext', 'hidden'].includes(k) ? 'priv' : ['plan', 'screen', 'sleep'].includes(k) ? 'pwr' : 'sys'] = d; pageDraw(); if (k === 'wifi') setTimeout(get('wifi', 'wifi'), 3000); }); }
    if (P && P.change) P.change(e); });
  pg.addEventListener('click', async e => { const c = q => e.target.closest(q), P = PAGES[tab], m = c('[data-ms]'), dv = c('[data-dev]'), d = c('[data-do]'), tb = c('[data-tab]');
    const cat = c('[data-cat]'); if (cat) { const k = cat.dataset.cat; if (k === 'community') return openTab(k); wgCat = k; if (tab !== 'widgets') { document.body.classList.remove('tall'); return openTab('widgets'); } document.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x === cat)); return galleryDraw(); }
    if (c('#pimp')) { const w = clean(await api.importPreset()); return w && addNew(reID(norm([w])[0]), true); } if (c('#tall')) { document.body.classList.toggle('tall'); return; }
    if (m) return api.msOpen(m.dataset.ms); if (dv) return api.audio('def ' + dv.dataset.dev); if (tb) return openTab(tb.dataset.tab);
    if (d) { const k = d.dataset.do; if (k === 'lock') return api.power('lock'); if (k === 'wp') { const p = await api.macWallpaper(); if (p) setTimeout(PAGES['pc.wallpaper'].enter, 1500); return; } d.disabled = true; const w = await api.sysSet(k, d.dataset.v || ''); if (w) PC.wifi = w; pageDraw(); return setTimeout(get('wifi', 'wifi'), 2500); }
    if (P && P.click) P.click(e); });
  pg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.rw.go,.wgi')) { e.preventDefault(); e.target.click(); } });
  $('#nav').addEventListener('click', e => { const x = e.target.closest('[data-tab]'); if (x) openTab(x.dataset.tab); });
  $('#sq').addEventListener('input', e => { pageQ = e.target.value.trim(); navDraw(); });
  if (PREFS) { addEventListener('keydown', e => { if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#sq').focus(); } else if (e.key === 'Enter' && e.target.id === 'sq') { const f = $('#nav [data-tab]'); if (f) openTab(f.dataset.tab); } else if (e.key === 'Escape' && e.target.id === 'sq') { e.target.value = pageQ = ''; navDraw(); } });
    api.on('open-tab', async x => { if (x.d !== String(Q.d)) await switchScreen(x.d); openTab(x.k); }); }
  ['vol', 'audio-dev', 'bright'].forEach(ch => api.on(ch, () => { if (/^pc\.(sound|display)$/.test(tab) && !(document.activeElement && document.activeElement.type === 'range')) pageDraw(); }));
}
