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

PANELS.colors = b => {
  const th = SET.theme || {}, mode = th.mode || 'dark';
  b.innerHTML = `<b>${t('col.title')}</b>
    <div class="pg">${[['wallpaper', 'wall'], ['screen', 'screen'], ['file', 'file'], ['accent', 'accent']].map(([k, l]) => `<button class="g" data-src="${k}">${t('col.' + l)}</button>`).join('')}</div>
    <p class="mut">${COLMSG || t('col.note')}</p>
    ${PAL.length ? `<div class="sws">${PAL.map(c => `<i class="sw" style="background:${c}" data-sw="${c}"></i>`).join('')}</div>` : ''}
    <label>${t('col.mode')}</label><select data-m="mode"><option value="dark"${mode === 'dark' ? ' selected' : ''}>${t('col.dark')}</option><option value="light"${mode === 'light' ? ' selected' : ''}>${t('col.light')}</option></select>
    ${[['bg', 'col.bg'], ['bg2', 'col.bg2'], ['c', 'col.c'], ['accent', 'col.ac']].map(([k, l]) => `<label>${t(l)}</label><input type="color" data-th="${k}" value="${THEME[k]}">`).join('')}
    <div class="row" style="margin-top:12px"><button id="all">${t('col.all')}</button></div>
    <div class="row"><button class="g" id="selb" ${sel.length ? '' : 'disabled'}>${t('col.sel')}</button></div>
    <label><input type="checkbox" data-m="auto" style="width:auto" ${th.auto ? 'checked' : ''}> ${t('col.auto')}</label>
    <b style="display:block;margin-top:16px">${t('gl.title')}</b><p class="mut">${t('gl.note')}</p>
    <div class="pg"><button class="g" data-gl="wallpaper">${t('gl.wall')}</button><button class="g" data-gl="screen">${t('gl.screen')}</button><button class="g" data-gl="file">${t('gl.file')}</button></div>
    <div class="row" style="margin-top:6px"><button data-gla="1">${t('gl.all')}</button><button class="g" data-gla="0">${t('gl.off')}</button></div>`;
  b.onclick = async e => {
    const x = e.target.closest('button,.sw'); if (!x || x.disabled) return;
    if (x.dataset.src) { b.querySelectorAll('button').forEach(y => { y.disabled = true; }); await pull(x.dataset.src); PANELS.colors(b); }
    else if (x.dataset.sw) { commitTheme({ accent: x.dataset.sw }); PANELS.colors(b); }
    else if (x.dataset.gl) { await api.glassSet(x.dataset.gl); }
    else if (x.dataset.gla) { walk(L, w => { w.s.glass = x.dataset.gla === '1'; }); render(); save(); }
    else if (x.id === 'all') applyTheme(L, true);
    else if (x.id === 'selb') applyTheme(L.filter(w => sel.includes(w.id)), true);
  };
  b.oninput = e => {
    const x = e.target;
    if (x.dataset.th) commitTheme({ [x.dataset.th]: x.value });
    else if (x.dataset.m === 'mode') { commitTheme({ mode: x.value, ...(LASTP ? themeFrom(LASTP, x.value) : {}) }); }
    else if (x.dataset.m === 'auto') commitTheme({ auto: x.checked });
  };
};

/* ===== Gallery ===== */
const GAL = { items: null, cfg: {}, err: '', q: '', msg: '', code: '', login: false, got: {} };
const galLoad = async () => { const r = await api.galleryIndex(); GAL.cfg = r.cfg || {}; GAL.items = r.items || []; GAL.err = r.error || ''; GAL.login = (await api.ghStatus()).loggedIn; };
const galDraw = () => { const b = $('#tb'); if (tab === 'gallery' && b) PANELS.gallery(b); };
api.on('gh-code', c => { GAL.code = c.code; galDraw(); });
PANELS.gallery = b => {
  if (GAL.items === null) { b.innerHTML = '<p class="mut">…</p>'; b.oninput = b.onclick = null; galLoad().then(galDraw); return; }
  const q = GAL.q.toLowerCase(), items = GAL.items.filter(i => !q || JSON.stringify([i.name, i.description, i.tags, i.author]).toLowerCase().includes(q));
  const pub = !GAL.cfg.publish ? '' : !GAL.login
    ? `<button id="login">${t('g.login')}</button>${GAL.code ? `<p class="mut">${t('g.code')}</p><b style="font-size:20px;letter-spacing:2px">${esc(GAL.code)}</b>` : ''}`
    : `<label>${t('g.pname')}</label><input id="gn" maxlength="60"><label>${t('g.pdesc')}</label><textarea id="gd" rows="2" maxlength="300"></textarea><label>${t('g.ptags')}</label><input id="gt" maxlength="80">
       <p class="mut">${t('g.public')}</p><div class="row"><button id="send">${t('g.send')}</button><button class="g" id="logout">${t('g.logout')}</button></div>`;
  b.innerHTML = !GAL.cfg.browse ? `<p class="mut">${t('g.setup')}</p>` :
    `<div class="row"><input id="gq" placeholder="${t('g.search')}" value="${esc(GAL.q)}"><button class="g" id="gr">${t('g.refresh')}</button></div>
     ${GAL.err ? `<p class="mut">${t('g.err')} ${esc(GAL.err)}</p>` : ''}
     ${items.length ? items.map(i => `<div class="card"><b>${esc(i.name)}</b> <span class="mut">${t('g.by')} ${esc(i.author)}</span><div>${esc(i.description)}</div><div class="mut">${esc([].concat(i.tags || []).join(', '))}</div>
        <button data-gi="${esc(i.id)}" ${GAL.got[i.id] ? 'disabled' : ''}>${GAL.got[i.id] ? t('g.got') : t('g.install')}</button></div>`).join('') : `<p class="mut">${t('g.none')}</p>`}
     <b style="display:block;margin-top:16px">${t('g.publish')}</b>${GAL.msg ? `<p class="mut">${esc(GAL.msg)}</p>` : ''}${pub}`;
  b.oninput = e => { if (e.target.id === 'gq') { GAL.q = e.target.value; const p = e.target.selectionStart; PANELS.gallery(b); const n = $('#gq'); n.focus(); n.setSelectionRange(p, p); } };
  b.onclick = async e => {
    const x = e.target.closest('button'); if (!x || x.disabled) return;
    if (x.id === 'gr') { GAL.items = null; PANELS.gallery(b); }
    else if (x.dataset.gi) {
      const i = GAL.items.find(y => y.id === x.dataset.gi), r = await api.galleryGet(x.dataset.gi), c = clean(r && r.widget);
      if (!c) { GAL.msg = t('g.err') + ' ' + esc((r && r.error) || '?'); return PANELS.gallery(b); }
      UP.push({ name: i.name, widget: structuredClone(c) }); api.setPresets(UP); GAL.got[i.id] = true; GAL.msg = ''; addNew(c); PANELS.gallery(b);
    }
    else if (x.id === 'login') { GAL.msg = ''; api.ghLogin().then(r => { GAL.code = ''; GAL.login = !!r.ok; GAL.msg = r.error ? t('g.err') + ' ' + r.error : ''; galDraw(); }); }
    else if (x.id === 'logout') { await api.ghLogout(); GAL.login = false; PANELS.gallery(b); }
    else if (x.id === 'send') {
      const w = sel.length === 1 && L.find(y => y.id === sel[0]), c = w && clean(structuredClone(w));
      if (!c) { GAL.msg = t('g.sel'); return PANELS.gallery(b); }
      c.x = 0; c.y = 0;
      const r = await api.galleryPublish({ widget: c, meta: { name: $('#gn').value.trim() || t('t.' + c.type), description: $('#gd').value.trim(), tags: $('#gt').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8) } });
      GAL.msg = r.ok ? t('g.sent') : t('g.err') + ' ' + (r.error || '?'); PANELS.gallery(b);
    }
  };
};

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
api.on('edit', v => { if (v) DIAG = null; });
PANELS.help = b => {
  if (!DIAG) { b.innerHTML = '<p class="mut">…</p>'; b.oninput = b.onclick = null; getDiag(() => { const n = $('#tb'); if (tab === 'help' && n) PANELS.help(n); }); return; }
  b.innerHTML = `<button class="g" data-btn="tour" style="margin-bottom:8px">${t('h.tourbtn')}</button><p class="mut">Widgdows ${esc(DIAG.version)} · Windows ${DIAG.win11 ? '11' : '10'} · ${esc(LANG)} / ${esc(SYS.locale || '')}</p>` + HELP.map(h =>
    `<details${h.k === 'start' ? ' open' : ''}><summary>${h.ok ? (DIAG[h.ok] ? GI('tick') + ' ' : GI('warn') + ' ') : ''}${t('h.' + h.k + '.t')}${h.ok ? ` <span class="mut">(${t(DIAG[h.ok] ? 'h.ok' : 'h.no')})</span>` : ''}</summary>
      <p class="mut" style="white-space:pre-line">${t('h.' + h.k + '.d')}</p>
      ${(h.cmds || []).map(c => `<div class="row"><code style="flex:1">${esc(c)}</code><button class="g" data-copy="${esc(c)}">${t('h.copy')}</button></div>`).join('')}
      ${h.btn ? `<button class="g" data-btn="${h.btn}">${t('h.' + h.btn)}</button>` : ''}</details>`).join('');
  b.oninput = null;
  b.onclick = e => {
    const x = e.target.closest('button'); if (!x) return;
    if (x.dataset.copy) navigator.clipboard.writeText(x.dataset.copy).catch(() => {});
    else if (x.dataset.btn === 'restart') { if (confirm(t('h.restart') + '?')) api.restartExplorer(); }
    else if (x.dataset.btn === 'open') api.openData();
    else if (x.dataset.btn === 'tour') showTour();
  };
};

/* ===== Settings: language, time, start with Windows ===== */
PANELS.app = b => {
  if (!DIAG) { getDiag(() => { const n = $('#tb'); if (tab === 'app' && n) PANELS.app(n); }); }
  const lang = SET.lang || 'auto', fmt = SET.fmt || 'system';
  b.innerHTML = `<label>${t('lang.title')}</label><select data-a="lang"><option value="auto"${lang === 'auto' ? ' selected' : ''}>${t('lang.auto')}</option>${Object.keys(LOC).sort().map(k => `<option value="${k}"${k === lang ? ' selected' : ''}>${esc(LOC[k]._name || k)}</option>`).join('')}</select>
    <label>${t('fmt.title')}</label><select data-a="fmt"><option value="system"${fmt === 'system' ? ' selected' : ''}>${t('fmt.system')}</option><option value="language"${fmt === 'language' ? ' selected' : ''}>${t('fmt.language')}</option></select>
    <label><input type="checkbox" data-a="match" style="width:auto" ${SET.match !== false ? 'checked' : ''}> ${t('app.match')}</label>
    <label><input type="checkbox" data-a="autostart" style="width:auto" ${DIAG && DIAG.autostart ? 'checked' : ''}> ${t('app.autostart')}</label>
    <h4 style="margin:16px 0 4px">${t('mac.title')}</h4>
    <label><input type="checkbox" data-a="macset" style="width:auto" ${SET.macset ? 'checked' : ''}> ${t('mac.set')}</label>
    <label><input type="checkbox" data-a="dots" style="width:auto" ${SET.dots === true ? 'checked' : ''}> ${t('mac.dots')}</label>
    <label><input type="checkbox" data-a="winAnim" style="width:auto" ${SET.winAnim !== false ? 'checked' : ''}> ${t('mac.anim')}</label>
    <label><input type="checkbox" data-a="genie" style="width:auto" ${SET.genie !== false ? 'checked' : ''}> ${t('mac.genie')}</label>
    <button class="g" id="macopen" style="margin-top:6px">${t('mac.open')}</button>
    <button class="g" id="od" style="margin-top:10px">${t('h.open')}</button><p class="mut">${t('lang.add')}</p>`;
  b.onclick = e => { if (e.target.id === 'od') api.openData(); else if (e.target.id === 'macopen') api.macOpen(); };
  b.oninput = e => {
    const x = e.target, k = x.dataset.a;
    if (k === 'autostart') { api.autostart(x.checked); if (DIAG) DIAG.autostart = x.checked; }
    else if (k === 'match') { SET.match = x.checked; api.setSettings({ match: x.checked }); }
    else if (k === 'macset' || k === 'dots' || k === 'winAnim' || k === 'genie') { SET[k] = x.checked; api.setSettings({ [k]: x.checked }); }
    else if (k) api.setSettings({ [k]: x.value });
  };
};


/* ===== Notch: settings ===== */
const NOTCH_DEF = { on: true, mode: 'autohide', w: 200, h: 34, ew: 400, eh: 112, x: 0, flush: false, player: true,
  compact: [{ k: 'media' }, { k: 'clock' }], nook: [{ k: 'media' }, { k: 'week' }, { k: 'status', list: ['battery', 'network', 'cpu'] }], tray: [] };
const N_COMPACT = ['media', 'clock', 'battery', 'cpu', 'ram', 'network', 'uptime', 'text', 'count', 'timer'], N_NOOK = ['media', 'week', 'status', 'text', 'count', 'timer'], N_STAT = ['battery', 'network', 'cpu', 'ram', 'uptime'];
let nsT = 0;
const nGet = () => ({ ...NOTCH_DEF, ...(SET.notch || {}) });
function nSet(patch) { const v = { ...nGet(), ...patch }; SET.notch = v; clearTimeout(nsT); nsT = setTimeout(() => api.setSettings({ notch: v }), 120); }
const nNew = k => k === 'text' ? { k, text: t('def.text') } : k === 'count' ? { k, label: t('def.count'), date: (new Date().getFullYear() + 1) + '-01-01' } : k === 'timer' ? { k, min: 25 } : k === 'status' ? { k, list: ['battery', 'network'] } : { k };
const nItem = (it, n, key) => `<div class="row"><span style="flex:1">${t('i.' + it.k)}</span><button class="g" data-nm="${key}:${n}:-1">${GI('arrowup')}</button><button class="g" data-nm="${key}:${n}:1">${GI('arrowdown')}</button><button class="r" data-nr="${key}:${n}">${GI('close')}</button></div>`
  + (it.k === 'text' ? `<input data-nf="${key}:${n}:text" value="${esc(it.text)}">` : '')
  + (it.k === 'count' ? `<input data-nf="${key}:${n}:label" value="${esc(it.label)}"><input type="date" data-nf="${key}:${n}:date" value="${esc(it.date)}">` : '')
  + (it.k === 'timer' ? `<input type="number" min="1" max="999" data-nf="${key}:${n}:min" value="${it.min || 25}">` : '')
  + (it.k === 'status' ? N_STAT.map(s => `<label><input type="checkbox" style="width:auto" data-ns="${key}:${n}:${s}" ${(it.list || []).includes(s) ? 'checked' : ''}> ${t('i.' + s)}</label>`).join('') : '');
PANELS.notch = b => {
  const n = nGet();
  const rng = (k, lab, min, max, st) => `<label>${t(lab)}: <span>${n[k]}</span></label><input type="range" data-nv="${k}" min="${min}" max="${max}" step="${st}" value="${n[k]}">`;
  const list = (key, kinds) => (n[key] || []).map((it, i) => nItem(it, i, key)).join('')
    + `<div class="row"><select id="sel-${key}">${kinds.map(k => `<option value="${k}">${t('i.' + k)}</option>`).join('')}</select><button data-na="${key}">${t('d.add')}</button></div>`;
  b.innerHTML = `<b>${t('tab.notch')}</b><p class="mut">${t('n.hint')}</p>
    <label><input type="checkbox" data-nb="on" style="width:auto" ${n.on ? 'checked' : ''}> ${t('n.on')}</label>
    <label>${t('n.mode')}</label><select data-nv="mode"><option value="autohide"${n.mode === 'autohide' ? ' selected' : ''}>${t('n.auto')}</option><option value="always"${n.mode === 'always' ? ' selected' : ''}>${t('n.always')}</option></select>
    <label><input type="checkbox" data-nb="flush" style="width:auto" ${n.flush ? 'checked' : ''}> ${t('n.flush')}</label>
    <label><input type="checkbox" data-nb="player" style="width:auto" ${n.player ? 'checked' : ''}> ${t('n.player')}</label>
    ${rng('w', 'n.cw', 100, 400, 5)}${rng('h', 'n.ch', 24, 70, 1)}${rng('ew', 'n.ew', 400, 1000, 10)}${rng('eh', 'n.eh', 112, 460, 4)}${rng('x', 'n.x', -800, 800, 10)}
    <b style="display:block;margin-top:14px">${t('n.compact')}</b>${list('compact', N_COMPACT)}
    <b style="display:block;margin-top:14px">${t('n.nook')}</b>${list('nook', N_NOOK)}
    <b style="display:block;margin-top:14px">${t('n.tray')}</b>
    ${(n.tray || []).map((it, i) => `<div class="row"><span style="flex:1">${esc(it.name)}</span><button class="r" data-nt="${i}">${GI('close')}</button></div>`).join('')}
    <button class="g" id="ntadd" style="margin-top:6px">${t('d.addapp')}</button>`;
  b.oninput = e => {
    const x = e.target;
    if (x.dataset.nv) { const k = x.dataset.nv, v = x.type === 'range' ? +x.value : x.value; nSet({ [k]: v }); if (x.type === 'range') x.previousElementSibling.querySelector('span').textContent = v; }
    else if (x.dataset.nb === 'player') { nSet(x.checked ? { player: true, ew: 400, eh: 112 } : { player: false, ew: 660, eh: 240 }); PANELS.notch(b); } // each view has its own size
    else if (x.dataset.nb) nSet({ [x.dataset.nb]: x.checked });
    else if (x.dataset.nf) { const [key, i, f] = x.dataset.nf.split(':'), arr = nGet()[key].map(o => ({ ...o })); arr[+i][f] = x.type === 'number' ? +x.value : x.value; nSet({ [key]: arr }); }
    else if (x.dataset.ns) { const [key, i, f] = x.dataset.ns.split(':'), arr = nGet()[key].map(o => ({ ...o })), l = new Set(arr[+i].list || []); x.checked ? l.add(f) : l.delete(f); arr[+i].list = N_STAT.filter(s => l.has(s)); nSet({ [key]: arr }); }
  };
  b.onclick = async e => {
    const x = e.target.closest('button'); if (!x) return; const d = x.dataset, cur = nGet();
    if (d.na) { nSet({ [d.na]: [...cur[d.na], nNew($('#sel-' + d.na).value)] }); PANELS.notch(b); }
    else if (d.nr) { const [key, i] = d.nr.split(':'); nSet({ [key]: cur[key].filter((_, n) => n !== +i) }); PANELS.notch(b); }
    else if (d.nm) { const [key, i, dir] = d.nm.split(':'), a = [...cur[key]], m = +i + +dir; if (m >= 0 && m < a.length) { [a[+i], a[m]] = [a[m], a[+i]]; nSet({ [key]: a }); PANELS.notch(b); } }
    else if (d.nt !== undefined) { nSet({ tray: cur.tray.filter((_, n) => n !== +d.nt) }); PANELS.notch(b); }
    else if (x.id === 'ntadd') { const a = await api.pickApp(); if (a) { nSet({ tray: [...cur.tray, { path: a.path, name: a.name, icon: a.icon }] }); PANELS.notch(b); } }
  };
};

/* ===== Start menu: groups ===== */
let SD = null;
function stSave(groups) { SET.start = { ...(SET.start || {}), groups }; api.setSettings({ start: SET.start }); }
const START_SW = [['graphite', '#28282e', '#7fb2ff', '#f2f3f5'], ['midnight', '#0f1530', '#8aa4ff', '#eef1ff'], ['widgdows', '#2a0d12', '#e5383b', '#fff1f1'], ['ocean', '#06283d', '#38bdf8', '#e6f7ff'], ['forest', '#0f2a1d', '#4ade80', '#eafff2'], ['sunset', '#3b1d2e', '#ff9f5a', '#fff3ea'], ['light', '#f3f3f6', '#0a84ff', '#1d1d1f'], ['black', '#000000', '#ffffff', '#ffffff']];
PANELS.start = b => {
  if (!SD) { b.innerHTML = '<p class="mut">…</p>'; b.oninput = b.onclick = b.onchange = null; api.startData().then(d => { SD = d; const n = $('#tb'); if (tab === 'start' && n) PANELS.start(n); }); return; }
  const own = SET.start && SET.start.groups && SET.start.groups.length ? SET.start.groups : null, groups = own || SD.groups;
  b.innerHTML = `<b>${t('tab.start')}</b><p class="mut">${t('sm.note')}</p>
    <label><input type="checkbox" data-sw="winKey" style="width:auto" ${(SET.start || {}).winKey !== false ? 'checked' : ''}> ${t('sm.winkey')}</label>
    <label><input type="checkbox" data-sw="power" style="width:auto" ${(SET.start || {}).power !== false ? 'checked' : ''}> ${t('sm.showpower')}</label>
    <label>${t('sm.width')}: <b>${(SET.start || {}).w || 640}</b></label><input type="range" data-sn="w" min="480" max="1100" step="10" value="${(SET.start || {}).w || 640}">
    <label>${t('sm.height')}: <b>${(SET.start || {}).h || 430}</b></label><input type="range" data-sn="h" min="320" max="800" step="10" value="${(SET.start || {}).h || 430}">
    <label>${t('sm.gap')}: <b>${(SET.start || {}).gap ?? 100}</b></label><input type="range" data-sn="gap" min="0" max="300" step="5" value="${(SET.start || {}).gap ?? 100}">
    <label>${t('sm.op')}: <b>${(SET.start || {}).op ?? 50}</b></label><input type="range" data-sn="op" min="10" max="95" step="1" value="${(SET.start || {}).op ?? 50}">
    <label>${t('sm.round')}: <b>${(SET.start || {}).r ?? 22}</b></label><input type="range" data-sn="r" min="0" max="40" step="1" value="${(SET.start || {}).r ?? 22}">
    <h4 style="margin:14px 0 4px">${t('sm.colors')}</h4><div class="swr">${START_SW.map(([n, bg, ac, c]) => `<span data-ssw="${n}" title="${t('sm.sw.' + n)}" style="background:linear-gradient(135deg,${bg} 55%,${ac} 55%)"></span>`).join('')}</div>
    <div class="row3"><label>${t('sm.bg')}<input type="color" data-sc="bg" value="${(SET.start || {}).bg || '#28282e'}"></label><label>${t('sm.ac')}<input type="color" data-sc="ac" value="${(SET.start || {}).ac || '#7fb2ff'}"></label><label>${t('sm.tx')}<input type="color" data-sc="c" value="${(SET.start || {}).c || '#f2f3f5'}"></label></div>
    <label>${t('sm.pic')}</label><div class="pg"><button class="g" data-gl="wallpaper">${t('gl.wall')}</button><button class="g" data-gl="screen">${t('gl.screen')}</button><button class="g" data-gl="file">${t('gl.file')}</button></div>
    <label><input type="checkbox" data-sw="nowp" style="width:auto" ${(SET.start || {}).nowp ? 'checked' : ''}> ${t('sm.nowp')}</label>
    <p class="mut" style="margin:2px 0 6px">${t('sm.wehint')}</p>
    <label>${t('st.fin')}</label><select data-ss="fin">${['', 'liquid', 'frost', 'gloss', 'neon'].map(v => `<option value="${v}"${((SET.start || {}).fin || '') === v ? ' selected' : ''}>${t('fin.' + (v || 'none'))}</option>`).join('')}</select>
    <label>${t('sm.align')}</label><select data-ss="align">${['center', 'left', 'right'].map(v => `<option value="${v}"${((SET.start || {}).align || 'center') === v ? ' selected' : ''}>${t('sm.al.' + v)}</option>`).join('')}</select>
    <label>${t('sm.view')}</label><select data-ss="view">${['grid', 'list'].map(v => `<option value="${v}"${((SET.start || {}).view || 'grid') === v ? ' selected' : ''}>${t('sm.' + v)}</option>`).join('')}</select>
    ${groups.map((g, gi) => `<div class="card"><div class="row"><input data-gn="${gi}" value="${esc(g.key === 'pinned' ? t('sm.pinned') : g.name)}" ${g.key === 'pinned' ? 'readonly' : ''}><button class="r" data-gd="${gi}">${GI('close')}</button></div>
      <div>${g.apps.map((a, ai) => `<span class="chip2">${esc(a.name)} <i data-ar="${gi}:${ai}">${GI('close')}</i></span>`).join('')}</div>
      <input list="apps-dl" data-ga="${gi}" placeholder="${t('sm.pick')}"></div>`).join('')}
    <datalist id="apps-dl">${SD.apps.map(a => `<option value="${esc(a.name)}">`).join('')}</datalist>
    <div class="row"><input id="sgn" placeholder="${t('sm.gname')}"><button id="sgadd">${t('sm.addgroup')}</button></div>
    <button class="g" id="sreset" style="margin-top:8px">${t('sm.reset')}</button>`;
  const edit = fn => { const g = (own || SD.groups).map(x => ({ ...x, apps: [...x.apps] })); fn(g); stSave(g); PANELS.start(b); };
  b.oninput = e => { const x = e.target; if (x.dataset.sc) { SET.start = { ...(SET.start || {}), [x.dataset.sc]: x.value }; api.setSettings({ start: SET.start }); return; } if (x.dataset.sw) { SET.start = { ...(SET.start || {}), [x.dataset.sw]: x.checked }; api.setSettings({ start: SET.start }); } else if (x.dataset.sn) { SET.start = { ...(SET.start || {}), [x.dataset.sn]: +x.value }; if (x.previousElementSibling && x.previousElementSibling.querySelector('b')) x.previousElementSibling.querySelector('b').textContent = x.value; api.setSettings({ start: SET.start }); } else if (x.dataset.ss) { SET.start = { ...(SET.start || {}), [x.dataset.ss]: x.value }; api.setSettings({ start: SET.start }); } };
  b.onchange = e => {
    const x = e.target;
    if (x.dataset.gn !== undefined && !x.readOnly) edit(g => { g[+x.dataset.gn].name = x.value.trim() || g[+x.dataset.gn].name; });
    else if (x.dataset.ga !== undefined) { const a = SD.apps.find(y => y.name.toLowerCase() === x.value.trim().toLowerCase()); if (a) edit(g => { const l = g[+x.dataset.ga].apps; if (!l.some(y => y.name === a.name)) l.push({ name: a.name, path: a.path, uwp: a.uwp }); }); }
  };
  b.onclick = e => {
    const sw = e.target.closest('[data-ssw]'); if (sw) { const p = START_SW.find(q => q[0] === sw.dataset.ssw); SET.start = { ...(SET.start || {}), bg: p[1], tint: p[1], ac: p[2], c: p[3] }; api.setSettings({ start: SET.start }); PANELS.start(b); return; }
    const x = e.target.closest('button,i'); if (!x) return; const d = x.dataset;
    if (d.gd !== undefined) edit(g => { g.splice(+d.gd, 1); if (!g.length) g.push({ name: t('sm.addgroup'), apps: [] }); });
    else if (d.ar) { const [gi, ai] = d.ar.split(':'); edit(g => { g[+gi].apps.splice(+ai, 1); }); }
    else if (x.id === 'sgadd') edit(g => { g.push({ name: $('#sgn').value.trim() || t('sm.addgroup'), apps: [] }); });
    else if (x.id === 'sreset') { stSave([]); PANELS.start(b); }
    else if (d.gl) { x.disabled = true; api.glassSet(d.gl).then(ok => { x.disabled = false; toast(ok ? t('sm.picok') : '…'); }); }
  };
};
