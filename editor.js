/* The editor inside the Widgdows window: your screen in the middle, the chosen widget's settings beside it, layouts, the widget cards,
   the welcome screen and the one-time move to the new design. The desktop itself does not use any of this. */

async function fillApps(w, n = 4) { // take the first apps from the start menu's "Pinned" group, with real icons
  const d = await api.startData(), g = (d.groups[0] || { apps: [] }).apps.slice(0, n);
  w.o.items = await Promise.all(g.map(async a => ({ name: a.name, path: a.path || '', uwp: a.uwp || '', icon: (a.path || a.uwp) ? await api.icon(a.path || 'uwp:' + a.uwp) : '' })));
  cache[w.id] = null; fill(); save();
}

/* ===== The chosen widget's settings ===== */
const newIsl = k => k === 'text' ? { k, text: t('def.text') } : k === 'count' ? { k, label: t('def.count'), date: (new Date().getFullYear() + 1) + '-01-01' } : k === 'timer' ? { k, min: 25 } : { k };
const FIELD = { // how each kind of option is shown: (key, label, value, widget, kind)
  bool: (k, l, v) => ui.row(l, ui.sw(`data-o="${k}"`, v)),
  number: (k, l, v) => ui.row(l, `<input type="number" class="fld num" data-o="${k}" value="${esc(v)}">`),
  color: (k, l, v) => ui.row(l, ui.col(`data-o="${k}"`, v)),
  date: (k, l, v) => ui.row(l, `<input type="date" class="fld" data-o="${k}" value="${esc(v)}">`),
  text: (k, l, v) => wide(l, ui.txt(`data-o="${k}"`, v)),
  area: (k, l, v) => wide(l, `<textarea class="fld" data-o="${k}" rows="4">${esc(v)}</textarea>`),
  js: (k, l, v) => wide(l, `<textarea class="fld code" data-o="${k}" rows="12" spellcheck="false">${esc(v)}</textarea>`) + ui.note(t('c.jshelp')),
  code: (k, l, v) => wide(l, `<textarea class="fld code" data-o="${k}" rows="10" spellcheck="false">${esc(v)}</textarea>`) + ui.note(`${t('c.help')}<br><code>{{time}} {{hour}} {{min}} {{sec}} {{date}} {{weekday}} {{cpu}} {{ram}} {{bat}} {{charging}} {{title}} {{artist}} {{days}} {{label}} {{ring:cpu}} {{bar:ram}}</code>`),
  file: (k, l) => ui.row(l, ui.btn('id="pick"', t('f.pick'))),
  folder: (k, l, v) => ui.row(l, (v ? ui.btn('id="clrdir"', t('f.clrdir'), 'r') : '') + ui.btn('id="pickdir"', t('f.pickdir')), v ? esc(v) : ''),
  samples: (k, l, v) => ui.row(l, ui.sel('data-o="src"', [[String(v || '').startsWith('sample:') ? '' : v || '', t('opt.own')], ...SAMPLES.map(n => ['sample:' + n, t('sp.' + n)])], v)),
  secret: (k, l) => wide(l, `<div class="acts"><input type="password" class="fld" id="dctok" placeholder="${t('f.dcph')}" autocomplete="off">${ui.btn('id="dcsave"', t('f.dcsave'))}</div>`) + '<p class="note" id="dcmsg"></p><div id="dcw"></div>',
  applist: (k, l, v) => ui.list(v, 'items', i => i.name) + ui.row('', ui.btn('id="addapp"', t('d.addapp')) + ui.btn('id="fillapps"', t('f.fillapps'))),
  apps: () => ui.go(t('tab.bar'), 'data-tab="bar"'),
  island: (k, l, v, w) => v.map((i, n) => ui.list([i], 'items', x => t('i.' + x.k)).replace(/items:0/g, 'items:' + n) + (i.k === 'text' ? ui.row(t('f.text'), ui.txt(`data-ix="${n}" data-f="text"`, i.text)) : i.k === 'count' ? ui.row(t('f.label'), ui.txt(`data-ix="${n}" data-f="label"`, i.label)) + ui.row(t('f.date'), `<input type="date" class="fld" data-ix="${n}" data-f="date" value="${esc(i.date)}">`) : i.k === 'timer' ? ui.row(t('i.min'), `<input type="number" class="fld num" min="1" max="999" data-ix="${n}" data-f="min" value="${i.min || 25}">`) : '')).join('')
    + ui.row('', ui.sel('id="islsel"', ISL.map(x => [x, t('i.' + x)]), '') + ui.btn('id="addisl"', t('d.add'))) + ui.row(t('i.hide'), ui.sw('data-o="hideIdle"', w.o.hideIdle))
};
const wide = (l, c) => `<label class="rw col"><span class="lb">${l}</span>${c}</label>`;
function pStyle(b) {
  const ws = sel.map(id => L.find(x => x.id === id)).filter(Boolean), acts = (...x) => `<div class="acts">${x.join('')}</div>`; b.scrollTop = pStyle.id === sel.join() ? b.scrollTop : 0; pStyle.id = sel.join();
  if (document.body.classList.toggle('ins', !!ws.length) !== pStyle.on) { pStyle.on = !!ws.length; fit(true); }
  if (!ws.length) return; // the panel slides away with what it shows
  const ib = (id, ic, l) => ui.btn(`id="${id}" title="${t(l)}" aria-label="${t(l)}"`, GI(ic), 'i'), hd = (n, x = '') => `<div class="ih"><h2>${n}</h2>${x}${ib('del', 'trash', 'del')}${ib('unsel', 'close', 'x.close')}</div>`;
  if (ws.length > 1) { b.innerHTML = hd(t('sel.multi', { n: ws.length })) + acts(ui.btn('id="grp"', t('group'))); return; }
  const w = ws[0], s = w.s, D = TYPES[w.type], own = w.type === 'dock' || w.type === 'menubar', r = (k, l, a, z, st, u) => ui.row(t(l), ui.sl(`data-s="${k}"`, a, z, s[k], st)), c = (k, l) => ui.row(t(l), ui.col(`data-s="${k}"`, s[k])), sw = (k, l) => ui.row(t(l), ui.sw(`data-s="${k}"`, s[k]));
  const opts = ((D && D.f) || []).map(([k, kind, lab]) => kind.startsWith('sel:') ? ui.row(t(lab), ui.sel(`data-o="${k}"`, kind.slice(4).split(',').map(v => [v, t('opt.' + (v || 'none'))]), w.o[k] || '')) : (FIELD[kind] || FIELD.text)(k, t(lab), w.o[k], w, kind));
  b.innerHTML = hd(t('t.' + w.type), ib('dup', 'copy', 'dup')) + (opts.length ? ui.grp('', opts) : '') + (own ? '' : ui.grp(t('s.look'),
      `<div class="rw fins">${['', ...FINISHES].map(k => `<button class="wf${k ? ' fin-' + k : ''}${k === (s.fin || '') ? ' on' : ''}" data-fin="${k}" title="${t('fin.' + (k || 'none'))}" aria-label="${t('fin.' + (k || 'none'))}" style="background:${rgba(s.bg, Math.max(.6, s.a))};color:${s.c};--fbg:${s.bg}">Aa</button>`).join('')}</div>`,
      ui.row(t('p.style'), ui.sel('id="ps"', [['', '–'], ...Object.keys(STYLE_PRESETS).map(k => [k, t('ps.' + k)])], '')), sw('glass', 'st.glass'), sw('theme', 'st.theme'), ui.row(t('st.shape'), ui.sel('data-s="shape"', Object.keys(SHAPES).map(k => [k, t('shape.' + k)]), s.shape)),
      s.theme ? '' : c('bg', 'st.bg') + c('c', 'st.c'), r('a', 'st.a', 0, 1, .05), r('r', 'st.r', 0, 80, 1), r('fs', 'st.fs', .5, 2.5, .05))
    + `<details class="grp"${pStyle.more ? ' open' : ''}><summary><h3>${t('s.more')}</h3></summary><div class="gb">${sw('grad', 'st.grad')}${s.grad ? (s.theme ? '' : c('bg2', 'st.bg2')) + r('ga', 'st.ga', 0, 360, 1) : ''}${r('bw', 'st.bw', 0, 12, 1)}${s.theme ? '' : c('bc', 'st.bc')}${r('rot', 'st.rot', -180, 180, 1)}${ui.row(t('st.font'), ui.sel('data-s="font"', [['', 'Segoe UI'], ...FONTS.slice(1).map(f => [f, f]), ...(s.font && !FONTS.includes(s.font) ? [[s.font, s.font]] : [])], s.font))}${ui.row('', ui.btn('id="fontfile"', t('font.file')))}${ui.row(t('st.top'), ui.sw('data-w="top"', w.top))}${ui.row('', ui.btn('id="finall"', t('fin.all')))}</div></details>`
    + ui.grp('', ui.row('', `<input class="fld" id="pname" placeholder="${t('p.name')}">${ui.btn('id="psave"', t('s.save'))}`)) + acts(ui.btn('id="pexp"', t('p.export')), w.type === 'group' ? ui.btn('id="ungrp"', t('ungroup')) : ''));
  if (w.type === 'discord') dcWizard(w);
}
if (APP) {
  const b = $('#insp'), cur = () => L.find(x => x.id === sel[0]), touch = w => { cache[w.id] = null; fill([w]); save(); };
  b.addEventListener('toggle', e => { pStyle.more = e.target.open; }, true);
  b.addEventListener('input', e => {
    const x = e.target, d = x.dataset, w = cur(); if (!w || x.id === 'dctok') return; const s = w.s, v = x.type === 'checkbox' ? x.checked : x.type === 'range' || (x.type === 'number' && d.ix) ? +x.value : x.value;
    if (x.type === 'range') x.style.setProperty('--v', (x.value - x.min) / (x.max - x.min) * 100 + '%');
    if (x.id === 'ps' && v) { w.s = { ...STYLE, ...STYLE_PRESETS[v], rot: s.rot, fs: s.fs }; restyle(w); save(); return pStyle(b); }
    if (d.dcch) { const ids = String(w.o.channels || '').split(/[\s,;]+/).filter(Boolean), i = ids.indexOf(d.dcch); if (x.checked && i < 0) { if (ids.length >= 5) { x.checked = false; return; } ids.push(d.dcch); } else if (!x.checked && i >= 0) ids.splice(i, 1); w.o.channels = ids.join(','); const ci = $('[data-o=channels]'); if (ci) ci.value = w.o.channels; dcForget(); return touch(w); }
    if (w.type === 'pomo') delete TIMERS['p:' + w.id];
    if (d.w) { w[d.w] = v; save(); }
    else if (d.s) { s[d.s] = v; if (d.s === 'font') s.fontFile = ''; restyle(w); save(); if (d.s === 'grad' || d.s === 'theme') pStyle(b); }
    else if (d.ix) { w.o.items[+d.ix][d.f] = v; if (d.f === 'min') delete TIMERS[w.id + ':' + d.ix]; touch(w); }
    else if (d.o) { w.o[d.o] = v; touch(w); }
  });
  b.addEventListener('click', async e => {
    const x = e.target.closest('button,[data-tab]'); if (!x) return; const d = x.dataset, w = cur(); if (d.tab) return openTab(d.tab); if (x.id === 'unsel') return setSel([]);
    if (x.id === 'grp') return group(); if (x.id === 'del') return delSel();
    if (!w) return; const s = w.s;
    if (d.fin !== undefined) { s.fin = d.fin; restyle(w); save(); return pStyle(b); }
    if (d.dc) return d.dc === 'refresh' ? dcWizard(w) : api.discordOpen(d.dc);
    if (d.rm) { w.o.items.splice(+d.rm.split(':')[1], 1); touch(w); return pStyle(b); } if (d.mv) { const [, n, k] = d.mv.split(':'); w.o.items = move(w.o.items, +n, +k); touch(w); return pStyle(b); }
    switch (x.id) {
      case 'finall': L.forEach(o => { if (!['dock', 'island', 'menubar'].includes(o.type)) { o.s.fin = s.fin || ''; restyle(o); } }); return save();
      case 'dcsave': { const inp = $('#dctok'), r = await api.discordToken(inp.value), m = $('#dcmsg'); inp.value = ''; if (m) m.textContent = r.ok ? (r.cleared ? t('f.dcremoved') : t('f.dcsaved') + ' (' + r.name + ')') : t(r.error === 'secure' ? 'f.dcsecure' : r.error === 'token' ? 'w.dctoken' : 'w.feederr'); dcForget(); touch(w); return dcWizard(w); }
      case 'pick': { const f = await api.pickImage(); if (f) { w.o.src = f; touch(w); } return; }
      case 'fontfile': { const f = await api.pickFont(); if (!f) return; s.font = f.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''); s.fontFile = f; delete loaded[s.font]; restyle(w); save(); break; }
      case 'addapp': { const a = await api.pickApp(); if (!a) return; w.o.items.push(a); touch(w); break; }
      case 'pickdir': { const f = await api.pickFolder(); if (!f) return; w.o.folder = f; touch(w); break; }
      case 'clrdir': w.o.folder = ''; touch(w); break;
      case 'fillapps': await fillApps(w, 6); break;
      case 'addisl': w.o.items.push(newIsl($('#islsel').value)); touch(w); break;
      case 'psave': UP.push({ name: $('#pname').value.trim() || t('t.' + w.type), widget: structuredClone(w) }); api.setPresets(UP); return toast(t('p.saved'));
      case 'pexp': return api.exportPreset(w);
      case 'ungrp': return ungroup(w); case 'dup': return dup(w); default: return;
    }
    pStyle(b);
  });
}
const dcForget = () => Object.keys(FEED).forEach(k => { if (k.startsWith('discord|')) delete FEED[k]; });
async function dcWizard(w) { // Discord setup in the widget panel: steps, invite button and a channel picker
  const box = $('#dcw'); if (!box) return; const set = h => { const b2 = $('#dcw'); if (b2) b2.innerHTML = h; };
  const st = await api.discordStatus();
  if (!st || !st.has) { setTimeout(() => { const n = $('#dcw'); if (n && !String(w.o.channels || '').trim()) n.scrollIntoView({ block: 'center' }); }, 50); }
  if (!st || !st.has) return set(`<ol class="dcs"><li>${t('dc.s1')} <button class="btn" data-dc="portal">${t('dc.portal')}</button></li><li>${t('dc.s2')}</li><li>${t('dc.s3')}</li></ol>`);
  set(`<p class="note">…</p>`); const i = await api.discordInfo();
  if (!i || i.error) return set(`<p class="note">${t(i && i.error === 'token' ? 'w.dctoken' : 'w.feederr')}</p><ol class="dcs"><li>${t('dc.s1')} <button class="btn" data-dc="portal">${t('dc.portal')}</button></li></ol>`);
  const sel = String(w.o.channels || '').split(/[\s,;]+/).filter(Boolean);
  if (!sel.length) setTimeout(() => { const n = $('#dcw'); if (n) n.scrollIntoView({ block: 'center' }); }, 50);
  set(`<p class="note">${t('dc.bot')} <b>${esc(i.name)}</b></p><div class="row"><button class="btn" data-dc="invite">${t('dc.invite')}</button><button class="btn" data-dc="refresh">${t('dc.refresh')}</button></div>`
    + (i.guilds.length ? `<p class="note">${t('dc.pick')}</p>` + i.guilds.map(g => `<details${g.channels.some(c => sel.includes(c.id)) || i.guilds.length === 1 ? ' open' : ''}><summary>${esc(g.name)}</summary>${g.channels.map(c => `<label><input type="checkbox" data-dcch="${c.id}" class="ck"${sel.includes(c.id) ? ' checked' : ''}> # ${esc(c.name)}</label>`).join('')}</details>`).join('') : `<p class="note">${t('dc.noguild')}</p>`));
}

/* ===== Ready-made layouts ===== */
const LIQUID = { bg: '#ffffff', a: 0.08, blur: 0, r: 24, c: '#ffffff', shape: 'rect', fin: 'liquid', glass: true };
const LAYOUT_NAMES = Object.fromEntries(['widgdows', 'liquid', 'crimson', 'bento', 'focus', 'dash', 'music', 'mine', 'neon', 'live', 'studio', 'retro', 'gamer', 'cozy', 'school', 'macos', 'macsimple', 'lock', 'monitor', 'daylight', 'control', 'clear', 'min', 'full'].map(k => [k, (k === 'liquid' || k === 'widgdows' ? 'lay.' : 'wel.') + k]));
const bars = ws => norm([mk('menubar', 0, 0), ...ws.filter(w => !['dock', 'menubar', 'island'].includes(w.type)), mk('dock', 0, SH - 54)]); // every layout gets the menu bar and the dock
const centred = (src, w, h) => { const k = structuredClone(src), z = Math.min(1, SW / w, SH / h), n = v => Math.round(v * z); k.forEach(x => { x.id = uid(); x.x = n(x.x) + Math.round((SW - w * z) / 2); x.y = n(x.y) + Math.round((SH - h * z) / 2); x.w = n(x.w); x.h = n(x.h); }); return bars(k); }; // saved on a w x h screen
function pack(parts, style) { // parts: [type, dx, dy, w, h, options?] from the middle of the screen
  return bars(parts.map(([ty, dx, dy, w, h, o]) => { const x = mk(ty, 0, 0); Object.assign(x, { w, h, x: snap(SW / 2 + dx), y: snap(SH / 2 + dy) }); if (style) x.s = { ...x.s, ...style }; if (o) Object.assign(x.o, o); return x; }));
}
function bento() { // the mosaic layout: glass tiles on a grid, scaled to your screen
  const k = Math.min(SW / 1402, SH / 886), ox = (SW - 1402 * k) / 2, oy = (SH - 886 * k) / 2;
  const glass = { glass: true, bg: '#c9ced6', a: 0.22, blur: 0, c: '#ffffff', r: Math.round(24 * k) };
  const P = (w, x, y, ww, hh, s = {}, o = {}) => { w.x = Math.round(ox + x * k); w.y = Math.round(oy + y * k); w.w = Math.round(ww * k); w.h = Math.round(hh * k); w.s = { ...w.s, ...glass, ...s }; Object.assign(w.o, o); return w; };
  const pic = n => { const w = mk('image', 0, 0); w.o.src = 'sample:' + n; return w; };
  return [
    P(mk('vinyl', 0, 0), 177, 176, 268, 268, { glass: false, bg: '#7a1219', a: 0.96 }),
    P(pic('red'), 457, 176, 128, 128), P(mk('clock', 0, 0), 597, 176, 268, 128), P(pic('night'), 877, 176, 128, 128),
    P(mk('analog', 0, 0), 1019, 176, 268, 268, {}, { date: true }),
    P(custom(268, 128, BATT_CARD), 457, 316, 268, 128), P(pic('landscape'), 737, 316, 268, 128),
    P(mk('media', 0, 0), 177, 456, 128, 128, { glass: false, bg: '#8e1b22', a: 0.95 }), P(pic('poster2'), 317, 456, 128, 128),
    P(mk('apps', 0, 0), 177, 596, 268, 128), P(pic('marble'), 977, 464, 168, 268), P(pic('poster'), 1159, 456, 128, 128), P(pic('vinyl'), 1159, 604, 128, 128),
    P(mk('count', 0, 0), 1162, 0, 240, 64, { r: Math.round(18 * k) })
  ];
}
const CRIMSON = [{"type":"vinyl","x":378,"y":268,"w":436,"h":436,"o":{},"top":false,"s":{"bg":"#7a1219","a":0.96,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":true}},{"type":"image","x":833,"y":268,"w":208,"h":208,"o":{"src":"sample:red","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"clock","x":1061,"y":268,"w":436,"h":208,"o":{},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":1516,"y":268,"w":208,"h":208,"o":{"src":"sample:night","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"analog","x":1747,"y":268,"w":436,"h":436,"o":{"date":true},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":1289,"y":496,"w":436,"h":208,"o":{"src":"sample:landscape","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"media","x":1060,"y":500,"w":208,"h":208,"o":{},"top":false,"s":{"bg":"#8e1b22","a":0.1,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":830,"y":500,"w":208,"h":208,"o":{"src":"sample:poster2","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"apps","x":378,"y":951,"w":436,"h":208,"o":{"items":[]},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":1679,"y":736,"w":273,"h":436,"o":{"src":"sample:marble","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"image","x":1970,"y":720,"w":208,"h":208,"o":{"src":"sample:poster","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"image","x":610,"y":720,"w":208,"h":208,"o":{"src":"sample:vinyl","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":true}},{"type":"count","x":1520,"y":930,"w":140,"h":240,"o":{"label":"days until New Year","date":"2027-01-01"},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":29,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"dock","x":830,"y":1360,"w":900,"h":72,"o":{"auto":true,"items":[{"k":"start"},{"k":"app","name":"File Explorer","path":"C:\\Windows\\explorer.exe"},{"k":"running"},{"k":"sep"},{"k":"lang"},{"k":"art"},{"k":"battery"},{"k":"cpu"},{"k":"ram"},{"k":"vol"},{"k":"bell"},{"k":"more"},{"k":"sep"},{"k":"recycle"}]},"top":true,"s":{"bg":"#3a3f4a","a":0.62,"r":22,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"cpu","x":1980,"y":960,"w":210,"h":210,"o":{},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"ram","x":836,"y":726,"w":210,"h":210,"o":{},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":830,"y":950,"w":210,"h":210,"o":{"src":"sample:night","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"text","x":1060,"y":940,"w":440,"h":230,"o":{"text":"\"Be yourself; everyone else is already taken.\" – Oscar Wilde"},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"Times New Roman","fontFile":"","theme":true,"glass":false}},{"type":"apps","x":1060,"y":730,"w":600,"h":190,"o":{"items":[]},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}},{"type":"image","x":380,"y":720,"w":210,"h":210,"o":{"src":"sample:red","fit":"cover","filter":"","caption":"","folder":"","every":10},"top":false,"s":{"bg":"#c9ced6","a":0.22,"r":39,"blur":0,"c":"#ffffff","fs":1,"shape":"rect","rot":0,"grad":true,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":true,"glass":false}}]; // saved from the author's desktop: red mosaic with vinyl, clock, tiles, meters, quote and dock
const MINE = [{"type":"moon","x":290,"y":160,"w":260,"h":260,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"clock","x":810,"y":160,"w":310,"h":260,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.5,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"yeardots","x":290,"y":440,"w":480,"h":280,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.45,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"weeknum","x":560,"y":160,"w":230,"h":120,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"dayprogress","x":790,"y":440,"w":220,"h":130,"o":{},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"dock","x":320,"y":780,"w":900,"h":72,"o":{"auto":true,"items":[{"k":"start"},{"k":"wd"},{"k":"running"},{"k":"sep"},{"k":"lang"},{"k":"art"},{"k":"battery"},{"k":"cpu"},{"k":"ram"},{"k":"vol"},{"k":"bell"},{"k":"more"},{"k":"recycle"}]},"top":true,"s":{"bg":"#f4efe6","a":0.95,"r":22,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"island","x":580,"y":12,"w":380,"h":56,"o":{"items":[{"k":"media"},{"k":"clock"}],"grow":30,"hideIdle":true},"top":false,"s":{"bg":"#000000","a":1,"r":20,"blur":0,"c":"#ffffff","fs":1,"shape":"pill","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"image","x":1140,"y":160,"w":110,"h":260,"o":{"src":"sample:poster","fit":"cover","filter":"","hue":0,"tint":"#ff3b3b","tintA":0,"caption":"","folder":"","every":10},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"image","x":790,"y":590,"w":220,"h":120,"o":{"src":"sample:marble","fit":"cover","filter":"","hue":0,"tint":"#ff3b3b","tintA":0,"caption":"","folder":"","every":10},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"image","x":560,"y":290,"w":230,"h":130,"o":{"src":"sample:landscape","fit":"cover","filter":"","hue":0,"tint":"#ff3b3b","tintA":0,"caption":"","folder":"","every":10},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":1,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"","fontFile":"","theme":false,"glass":false}},{"type":"text","x":1030,"y":440,"w":220,"h":280,"o":{"text":"\"Life is like riding a bicycle. To keep your balance, you must keep moving.\" – Albert Einstein"},"top":false,"s":{"bg":"#f4efe6","a":0.95,"r":6,"blur":0,"c":"#2a2622","fs":0.6,"shape":"rect","rot":0,"grad":false,"bg2":"#a83279","ga":135,"bw":0,"bc":"#ffffff","font":"Times New Roman","fontFile":"","theme":false,"glass":false}}];
const STARTERS = {
  widgdows: () => { // two rows of small and medium widgets on one grid in the top right corner, the rest of the desktop free
    const u = 164, g = 18, rows = [SW > 1100 ? ['macworld', 'macweather'] : ['macweather'], ['macsun', 'macclock', 'maccal']], out = [];
    rows.forEach((r, j) => { let x = SW - 14; [...r].reverse().forEach(ty => { const w = mk(ty, 0, MBH + 14 + j * (u + g)); w.w = j ? u : 2 * u + g; w.h = u; x -= w.w; w.x = x; x -= g; w.s = { ...w.s, ...LIQUID }; out.push(w); }); });
    return bars(out); },
  bars: () => bars([]), empty: () => [],
  min: () => bars([Object.assign(mk('clock', 0, 0), { x: 60, y: 90 })]),
  full: () => bars(DEFAULT()),
  bento: () => bars(bento()),
  crimson: () => centred(CRIMSON, 2560, 1440),
  mine: () => centred(MINE, 1536, 864)
};
const NEON = { bg: '#05010f', a: 0.78, blur: 0, r: 16, bw: 2, bc: '#00f0ff', c: '#d6fbff' }, PAPER = { bg: '#f4efe6', a: 0.95, blur: 0, r: 6, c: '#2a2622' }, SOFT = { bg: '#101820', a: 0.5, blur: 24, r: 28, c: '#eef4ff' }, SUN = { grad: true, bg: '#ff7a59', bg2: '#a83279', ga: 135, a: 0.92, r: 26, blur: 0, c: '#ffffff' };
STARTERS.focus = () => pack([['clock', -300, -220, 600, 260], ['weather', -300, 60, 290, 150], ['date', 10, 60, 290, 150], ['greeting', -300, 230, 600, 120]], SOFT);
STARTERS.dash = () => pack([['cpu', -520, -260, 240, 200], ['ram', -260, -260, 240, 200], ['disk', 0, -260, 240, 200], ['battery', 260, -260, 260, 200], ['calendar', -520, -40, 300, 300], ['weekbar', -200, -40, 420, 140], ['uptime', -200, 120, 200, 140], ['volume', 20, 120, 200, 140], ['dayprogress', 240, -40, 280, 140], ['yearprogress', 240, 120, 280, 140]], { bg: '#10141c', a: 0.7, blur: 14, r: 18, c: '#e8f0ff' });
STARTERS.music = () => pack([['vinyl', -520, -250, 440, 440], ['player', -50, -250, 560, 190], ['lyrics', -50, -40, 560, 230], ['media', -520, 210, 440, 120], ['clock', -50, 220, 560, 120]], SUN);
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
  ['macremind', -540, -75, 375, 230], ['macnotes', -150, -75, 180, 230], ['player', 45, -75, 330, 140], ['macclock', 390, -75, 175, 175, { label: 'Tokyo', tz: 'Asia/Tokyo' }], ['image', 45, 80, 330, 150, { src: 'sample:landscape' }], ['yeardots', -540, 170, 375, 95], ['quote', -150, 170, 180, 95]], { bg: '#ffffff', a: 0.14, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' }); return k; };
STARTERS.lock = () => pack([['lockclock', -280, -290, 560, 230], ['macweather', -540, -40, 180, 180], ['maccal', -345, -40, 360, 180], ['macbatt', 30, -40, 340, 180], ['macremind', -540, 155, 375, 170], ['macstocks', -150, 155, 340, 170], ['macnotes', 205, 155, 165, 170], ['newyear', 390, -40, 175, 180]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
STARTERS.monitor = () => pack([['cpugraph', -540, -270, 420, 190], ['rings', -100, -270, 250, 250], ['gpu', 170, -270, 190, 120], ['ping', 170, -130, 190, 110], ['procs', 380, -270, 190, 250], ['macbatt', -540, -60, 420, 160], ['disk', -100, 0, 250, 120], ['ram', 170, 0, 190, 120], ['macstocks', 380, 0, 190, 200], ['clock', -540, 120, 420, 150], ['uptime', -100, 140, 460, 120]], { bg: '#121316', a: 0.9, blur: 0, r: 14, c: '#e9eef5', fin: 'carbon' });
STARTERS.daylight = () => pack([['lockclock', -540, -280, 520, 200], ['worldlist', 0, -280, 300, 200], ['macweather', 320, -280, 200, 200], ['dayring', -540, -60, 420, 170], ['sunarc', -100, -60, 300, 170], ['maccal', 220, -60, 300, 170], ['macnotes', -540, 130, 200, 170], ['quote', -320, 130, 420, 170], ['newyear', 120, 130, 400, 170]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
STARTERS.control = () => pack([['typodate', -540, -270, 380, 200], ['qtoggles', -140, -270, 380, 140], ['lockclock', 260, -270, 300, 200], ['macbatt', -140, -110, 380, 140], ['cpugraph', -540, -50, 380, 190], ['dayring', -140, 50, 380, 150], ['worldlist', 260, -50, 300, 250], ['macremind', -540, 160, 380, 150]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
STARTERS.clear = () => pack([['lockclock', -300, -300, 600, 210], ['typodate', -560, 140, 330, 170], ['dayring', -200, 170, 400, 140], ['since', 230, 170, 240, 140], ['worldlist', 260, -320, 300, 200]], { bg: '#000000', a: 0, blur: 0, r: 22, c: '#ffffff', shape: 'rect', fin: '' });
STARTERS.macsimple = () => { const k = pack([['maccal', -400, -150, 360, 175], ['macweather', -20, -150, 175, 175], ['image', 175, -150, 225, 175, { src: 'sample:landscape' }], ['macclock', -400, 45, 175, 175], ['macremind', -205, 45, 360, 175], ['macnotes', 175, 45, 225, 175]], { bg: '#ffffff', a: 0.12, blur: 18, r: 26, c: '#ffffff', shape: 'rect', fin: 'liquid' });
  return k; };
STARTERS.liquid = () => { // clear glass that bends the wallpaper, evenly spaced around the middle of the screen
  const k = pack([['lockclock', -420, -270, 540, 210], ['macweather', 140, -270, 210, 210], ['analog', 370, -270, 210, 210], ['player', -420, -40, 370, 170], ['maccal', -30, -40, 380, 170], ['macbatt', 370, -40, 210, 170], ['macremind', -420, 150, 370, 170], ['cpugraph', -30, 150, 380, 170], ['date', 370, 150, 210, 170]], LIQUID);
  k.forEach(x => { if (x.type !== 'dock' && x.type !== 'island') x.x -= 80; });
  return k; };

function useLayout(ws, tb) { // a layout with a dock takes over from the Windows taskbar
  const old = { L, T: { ...T } }; drop(L); L = norm(ws);
  if (tb) { T = { ...tb }; api.taskbar(T, tbPayload()); } else if (L.some(w => w.type === 'dock')) replaceTaskbar();
  setSel([], tab !== 'style'); render(); save(); popUp(L); L.filter(w => w.type === 'apps' && !w.o.items.length).forEach(w => fillApps(w));
  return () => { useLayout(old.L, old.T); if (PREFS) panel(); };
}
function toast(msg, undo, label) { const e = $('#toast'); clearTimeout(toast.t); e.innerHTML = `<span>${esc(msg)}</span>${undo ? ui.btn('', esc(label || t('s.undo'))) : ''}`; e.className = 'gl on'; if (undo) e.querySelector('button').onclick = () => { e.className = 'gl'; undo(); }; toast.t = setTimeout(() => { e.className = 'gl'; }, undo ? 12000 : 5000); }

/* ===== Cards with live previews: only the ones you can see exist ===== */
let wgCat = 'featured', wgQ = '';
const clearGV = () => { drop(GV); GV = []; };
const lazy = APP && new IntersectionObserver(es => es.forEach(({ target: b, isIntersecting: on }) => {
  if (!b.isConnected) return; if (!on) { if (b._w) { drop(b._w); const s = new Set(b._w); PV = PV.filter(w => !s.has(w)); GV = GV.filter(w => !s.has(w)); b._w = null; b.textContent = ''; } return; } if (b._w) return;
  const d = b.parentElement.dataset, lay = b.classList.contains('lay'), one = !lay && galleryDraw.items[+d.i].make(); if (one) { one.x = one.y = 0; if (SET.match !== false) applyStyle(one); }
  const ws = b._w = one ? [one] : d.ls ? STARTERS[d.ls]() : UP[+d.lu].layout.map(w => reID(norm([structuredClone(w)])[0])), g = one && geo(one), W = one ? g.w : SW, H = one ? g.h : SH; (one ? GV : PV).push(...ws);
  const k = lay ? b.clientWidth / W : Math.min((b.clientWidth - 24) / W, (b.clientHeight - 24) / H, 1), box = document.createElement('div');
  box.style.cssText = `position:absolute;left:50%;top:50%;width:${W}px;height:${H}px;transform:translate(-50%,-50%) scale(${k});pointer-events:none`; if (one) box.style.translate = `${-g.x * k}px ${-g.y * k}px`;
  build(ws, box, false); b.append(box); fill(ws);
}), { scrollMargin: '120px 260px' });
function galleryItems() {
  const P = (k, cat) => ({ label: t('pw.' + k), cat, make: WIDGET_PRESETS[k] }), T_ = (k, cat) => ({ label: t('t.' + k), cat, make: () => mk(k, 0, 0) });
  return [P('sys', 'featured'), P('clock', 'featured'), P('battcard', 'featured'), P('vinyl', 'featured'), P('player', 'featured'), P('photo', 'featured'), P('bigclock', 'featured'), P('ring', 'featured'), P('apps', 'featured'), T_('face', 'featured'), T_('watch', 'featured'), T_('canvas', 'featured'),
    T_('clock', 'clocks'), T_('analog', 'clocks'), T_('count', 'clocks'), ...['date', 'worldclock', 'weeknum', 'weekbar', 'binary', 'decimal', 'calendar', 'dayprogress', 'yearprogress', 'yeardots', 'moon'].map(k => T_(k, 'clocks')),
    T_('battery', 'system'), T_('cpu', 'system'), T_('ram', 'system'), T_('volume', 'system'), T_('disk', 'system'), T_('uptime', 'system'),
    T_('media', 'media'), T_('vinyl', 'media'), T_('player', 'media'), T_('lyrics', 'media'),
    ...SAMPLES.map(n => ({ label: t('pw.photo') + ' · ' + t('sp.' + n), cat: 'photos', make: () => { const w = mk('image', 0, 0); w.o.src = 'sample:' + n; return w; } })), T_('image', 'photos'),
    ...['discord', 'crypto', 'hn', 'reddit', 'rss', 'github', 'fx', 'sun', 'aqi', 'ping', 'quake', 'iss', 'clip', 'wiki', 'stock', 'uv', 'wind'].map(k => T_(k, 'live')), ...['calc', 'pomo', 'stopwatch', 'todo', 'notes', 'counter', 'dice', 'quote', 'breathe'].map(k => T_(k, 'tools')), ...['gpu', 'procs', 'rings'].map(k => T_(k, 'system')), ...['flip', 'wordclock', 'ledclock', 'tearcal'].map(k => T_(k, 'clocks')), ...['menubar', 'pulsebar', 'macworld', 'macweather', 'macsun', 'macclock', 'maccal', 'macbatt', 'macremind', 'macnotes', 'macstocks', 'lockclock'].map(k => T_(k, 'mac')), ...['cpugraph', 'qtoggles'].map(k => T_(k, 'system')), ...['typodate'].map(k => T_(k, 'clocks')), ...['newyear', 'gradclock', 'worldlist', 'dayring', 'sunarc'].map(k => T_(k, 'clocks')), ...['birthday', 'countlist', 'focus', 'since', 'weekend', 'workday', 'timetable', 'habit', 'goal', 'age', 'ball', 'wotd', 'sticky'].map(k => T_(k, 'tools')),
    T_('weather', 'other'), T_('greeting', 'other'), T_('text', 'other'), T_('custom', 'other'), T_('apps', 'other'), T_('island', 'other'), T_('dock', 'other'),
    ...UP.map((u, up) => ({ label: u.name, cat: 'mine', up, make: () => reID(structuredClone(u.widget)) })).filter(x => UP[x.up].widget)];
}
function galleryDraw() {
  const q = wgQ.toLowerCase(); clearGV(); galleryDraw.items = galleryItems().filter(i => (q || wgCat === 'all' || i.cat === wgCat) && (!q || i.label.toLowerCase().includes(q)));
  $('#wgg').innerHTML = galleryDraw.items.map((it, i) => `<div class="wgi" data-i="${i}" role="button" tabindex="0"><div class="wgb"></div><span>${esc(it.label)}</span>${it.up === undefined ? '' : `<button class="btn i pvx" data-ud="${it.up}" aria-label="${t('del')}">${GI('close')}</button>`}</div>`).join('') || `<p class="note">${t('sm.none')}</p>`;
  $('#wgg').querySelectorAll('.wgb').forEach(b => lazy.observe(b));
}

/* ===== Welcome, and the one-time move to the new design ===== */
function showWelcome() {
  const el = $('#welcome'); el.style.display = 'flex';
  el.innerHTML = `<div class="wc"><h2>${t('wel.title')}</h2><p>${t('wel.sub')}</p><div class="wcs">${[['widgdows', 'wel.rec', 'wel.rec2'], ['bars', 'wel.bars', 'wel.bars2'], ['empty', 'wel.skip', 'wel.skip2']].map(([k, a, b]) => `<button data-ls="${k}" data-w="${k}"><div class="wgb lay"></div><b>${t(a)}</b><small>${t(b)}</small></button>`).join('')}</div></div>`; el.querySelectorAll('.lay').forEach(b => lazy.observe(b));
  el.onclick = e => { const x = e.target.closest('button'); if (!x) return; el.onclick = null; el.classList.add('off'); setTimeout(() => { el.style.display = 'none'; el.textContent = ''; if (!SHELF.includes(tab)) { drop(PV); PV = []; } }, 220); setS('design', 2); setS('desk', true); if (x.dataset.w === 'empty') { L = []; render(); save(); } else useLayout(STARTERS[x.dataset.w]()); toast(t('wel.tip')); };
}
const PERSONAL = ['todo', 'notes', 'sticky', 'count', 'timetable', 'discord', 'custom', 'habit', 'goal', 'macremind', 'macnotes', 'birthday', 'countlist', 'since', 'counter'];
async function newGrid() { // 0.24: the ready-made 0.22 layout gets the new one if you never changed it, and the dock its new size
  const back = [], OLD = 'macclock,macweather,maccal,player,macbatt'; setS('design', 2);
  for (const s of SCR) { const cur = s.id === String(Q.d), ws = cur ? L : ((await api.load(s.id)).widgets || []), dk = ws.find(w => w.type === 'dock'), rest = ws.filter(w => w.type !== 'dock' && w.type !== 'menubar'); if (!dk) continue; const keep = structuredClone(ws);
    let nw = ws; if (dk.h === 64) dk.h = 48; const ty = rest.map(w => w.type).join();
    if (ty.length > 9 && (OLD + ',').startsWith(ty + ',')) { const dim = [SW, SH], city = (rest.find(w => w.type === 'macweather') || { o: {} }).o.city; [SW, SH] = [s.w, s.h]; nw = STARTERS.widgdows(); [SW, SH] = dim; nw[nw.findIndex(w => w.type === 'dock')] = dk; if (city) nw.forEach(w => { if (w.o.city) w.o.city = city; }); }
    if (nw !== ws) { UP.push({ name: t('nd.old2'), layout: keep, T: { ...T } }); api.setPresets(UP); }
    back.push([s.id, keep]); if (cur) { if (nw !== L) drop(L); else cache[dk.id] = null; L = nw; } else await api.save(s.id, nw, ''); }
  if (!back.length) return; render(); save(); toast(t('nd.msg2'), async () => { for (const [id, ws] of back) if (id === String(Q.d)) useLayout(ws, T); else await api.save(id, ws, ''); }, t('nd.back'));
}
async function newDesign() { // 0.22: a layout with a dock or a menu bar moves to the new look once. The old one stays under Layouts, and one click brings it back
  if (SET.design === 1) return newGrid(); if (SET.design) return; const back = [], oldT = { ...T }, oldNotch = SET.notch, d0 = Q.d, dim = [SW, SH]; setS('design', 2); SCR = await api.screens();
  for (const s of SCR) {
    const cur = s.id === String(d0), old = cur ? L : ((await api.load(s.id)).widgets || []); if (!old.some(w => w.type === 'dock' || w.type === 'menubar')) continue;
    const keep = structuredClone(old), pins = (old.find(w => w.type === 'dock') || { o: {} }).o.items || [], city = (old.find(w => /weather$/.test(w.type) && w.o.city) || { o: {} }).o.city;
    UP.push({ name: t('nd.old') + (SCR.length > 1 ? ' ' + s.n : ''), layout: keep, T: oldT }); back.push([s.id, keep]);
    const L0 = L; [SW, SH] = [s.w, s.h]; L = STARTERS.widgdows(); const dk = L.find(w => w.type === 'dock').o, mine = pins.filter(i => (i.k || 'app') === 'app'); if (mine.length) dk.items = [{ k: 'start' }, ...mine, ...dk.items.slice(2)];
    if (city) L.forEach(w => { if (w.o.city) w.o.city = city; });
    norm(structuredClone(old)).filter(w => PERSONAL.includes(w.type) || (w.type === 'image' && ((w.o.src && !String(w.o.src).startsWith('sample:')) || w.o.folder))).slice(0, 8).forEach(w => { if (fitIn(w)) L.push(w); });
    if (cur) drop(L0); else { await api.save(s.id, L, ''); L = L0; }
    [SW, SH] = dim;
  }
  if (!back.length) return; api.setPresets(UP); if (SET.notch && SET.notch.on !== false) setS('notch', { ...SET.notch, on: false }); replaceTaskbar(); render(); save(); panel();
  toast(t('nd.msg'), async () => { for (const [id, ws] of back) if (id === String(d0)) useLayout(ws, oldT); else await api.save(id, ws, ''); if (oldNotch) setS('notch', oldNotch); panel(); }, t('nd.back'));
}

/* ===== The window ===== */
const SHELF_H = 216;
function fit(move) { // your screen, as big as there is room for beside what is open. It glides there when a panel opens
  const W = innerWidth, H = innerHeight - 124, B = document.body.classList, w = W - (B.contains('ins') ? 316 : 0), h = H - (B.contains('shelf') ? SHELF_H + 16 : 0); if (!MAIN || !W) return;
  const z = ZOOM = Math.max(.1, Math.min((w - 32) / SW, (h - 12) / SH)), s = $('#screen').style; $('#screen').classList.toggle('mv', move === true);
  Object.assign(s, { width: SW + 'px', height: SH + 'px', transform: `translate(${(w - SW * z) / 2}px,${(h - SH * z) / 2}px) scale(${z})` }); s.setProperty('--z', z);
}
async function startApp() {
  edit = true; document.body.classList.add('app', PREFS ? 'prefs' : 'main', 'edit'); $('#lights').addEventListener('click', e => { const c = e.target.dataset.c; if (c) api.winCtl(c); });
  if (MAIN) { document.querySelectorAll('#page,.insp,#seg').forEach(x => x.classList.add('gl')); $('#head').prepend($('#lights')); }
  addEventListener('resize', () => fit()); ['focus', 'blur'].forEach(k => addEventListener(k, () => document.body.classList.toggle('idle', k === 'blur')));
  SCR = await api.screens(); const cur = SCR.find(s => s.id === String(Q.d)) || SCR[0]; if (cur) { SW = cur.w; SH = cur.h; LG.size(SW, SH); } fit();
  const sc = $('#scr'); if (MAIN && SCR.length > 1) { sc.style.display = ''; sc.innerHTML = SCR.map(s => `<option value="${s.id}"${s.id === String(Q.d) ? ' selected' : ''}>${t('scr')} ${s.n} (${s.w}×${s.h})</option>`).join(''); sc.onchange = () => switchScreen(sc.value); }
}
async function switchScreen(id) {
  const s = SCR.find(x => x.id === String(id)); if (!s) return; Q.d = String(id); SW = s.w; SH = s.h; LG.size(SW, SH); fit(); sel = [];
  const d = await api.load(Q.d); L = d.widgets ? norm(d.widgets) : []; render(); panel();
}

/* ===== The shelf: widgets and layouts slide up from the bottom, and your desktop stays in view above them ===== */
const SHELF = ['widgets', 'presets', 'community'], DOCK = [['style', 'monitor', '#5ac8fa', '#0a7aff'], ['widgets', 'apps', '#ffb340', '#ff6a00'], ['presets', 'layout', '#6ee07a', '#1fa83c'], ['set', 'gear', '#a4a8b0', '#666a73']]; // the app's own little dock
function shelf() {
  const open = SHELF.includes(tab), pg = $('#page'), B = document.body; clearTimeout(shelf.t); bigPreview();
  patch($('#seg'), DOCK.map(([k, ic, a, b]) => { const on = k === tab || (k === 'widgets' && tab === 'community'), set = k === 'set'; return `${set ? '<u></u>' : ''}<button ${set ? 'id="gear"' : `data-tab="${k}" class="${on ? 'on' : ''}" aria-pressed="${on}"`}><b style="--a:${a};--b:${b}">${GI(ic, '21')}</b><span>${esc(t(set ? 'ov.set' : 'tab.' + k))}</span></button>`; }).join(''));
  B.classList.toggle('shelf', open); if (!open || tab === 'presets') B.classList.remove('tall'); if (tab === 'community') B.classList.add('tall');
  if (!open) { shelf.t = setTimeout(() => { clearGV(); if (!$('#welcome .wc')) { drop(PV); PV = []; } pg.textContent = ''; }, 360); pStyle($('#insp')); return fit(true); } // emptied when it is out of sight
  if (B.classList.contains('ins')) { sel = []; drawSel(); B.classList.remove('ins'); pStyle.on = false; }
  if (tab !== 'widgets') clearGV(); if (tab !== 'presets') { drop(PV); PV = []; } const P = PAGES[tab]; if (P.enter && panel.was !== tab) P.enter(); panel.was = tab; pageDraw(true); fit(true);
}
const cats = () => `<div class="wgc"><input class="fld" id="wgq" placeholder="${t('wg.search')}" value="${esc(wgQ)}"><div class="chips">${['featured', 'mac', 'live', 'tools', 'clocks', 'system', 'media', 'photos', 'other', 'mine', 'all', ...(GAL.cfg.browse ? ['community'] : [])].map(c => `<button class="chip${c === (tab === 'community' ? tab : wgCat) ? ' on' : ''}" data-cat="${c}">${t('wg.' + c)}</button>`).join('')}</div><span class="gap"></span>${ui.btn('id="pimp"', t('p.import'))}${tab === 'community' ? '' : ui.btn(`id="tall" aria-label="${t('wg.tall')}" title="${t('wg.tall')}"`, GI('up'), 'i')}</div>`;
/* Pointing at a layout shows it on the big screen before you choose it */
function bigPreview(ws) {
  const old = bigPreview.on; bigPreview.on = null; if (old) { drop(old.ws); PV = PV.filter(w => !old.ws.includes(w)); old.box.remove(); } document.body.classList.toggle('pv', !!ws); if (!ws) return;
  const box = document.createElement('div'); box.className = 'big'; PV.push(...ws); build(ws, box, false); $('#screen').append(box); fill(ws); bigPreview.on = { ws, box };
}
if (MAIN) {
  const pg = $('#page'); let hov = null, hovT = 0;
  $('#seg').addEventListener('click', e => { if (e.target.closest('#gear')) return api.settingsOpen('looks', Q.d); const x = e.target.closest('[data-tab]'); if (x) openTab(x.dataset.tab === tab ? 'style' : x.dataset.tab); });
  pg.addEventListener('pointerover', e => { const c = tab === 'presets' && e.target.closest('.wgi'); if (c === hov) return; hov = c; clearTimeout(hovT); hovT = setTimeout(() => { const d = hov && hov.dataset; bigPreview(d && (d.ls ? STARTERS[d.ls]() : UP[+d.lu] && UP[+d.lu].layout.map(w => reID(norm([structuredClone(w)])[0])))); }, hov ? 110 : 60); });
  pg.addEventListener('pointerleave', () => { hov = null; clearTimeout(hovT); bigPreview(); });
  pg.addEventListener('wheel', e => { const g = e.target.closest('.wgg'); if (!g || document.body.classList.contains('tall') || !e.deltaY || e.shiftKey) return; g.scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false }); // an ordinary mouse wheel moves the row sideways
  /* drag a card straight onto the desktop */
  pg.addEventListener('pointerdown', e => {
    const card = e.target.closest('.wgi[data-i]'); if (!card || e.button || e.target.closest('button')) return; const x0 = e.clientX, y0 = e.clientY; let w = null;
    const mv = ev => {
      if (!w) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return; w = galleryDraw.items[+card.dataset.i].make(); if (SET.match !== false) fitIn(w); if (w.type === 'apps' && !w.o.items.length) fillApps(w); L.push(w); render(); setSel([w.id], true); document.body.classList.add('drop'); }
      if (w.type === 'dock' || w.type === 'menubar') return; const r = $('#screen').getBoundingClientRect(); dragging = true; w.x = snap((ev.clientX - r.left) / ZOOM - w.w / 2); w.y = snap((ev.clientY - r.top) / ZOOM - w.h / 2); style(els[w.id], w); drawSel(); live(); };
    const up = ev => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!w) return; dragging = false; document.body.classList.remove('drop'); pg.dropped = Date.now();
      const r = $('#screen').getBoundingClientRect(); if (ev.type === 'pointercancel' || ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) { drop([w]); L = L.filter(x => x !== w); sel = []; } render(); save(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  addEventListener('keydown', e => { const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (e.ctrlKey && e.key === ',') api.settingsOpen('looks', Q.d); else if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); openTab('widgets'); $('#wgq').focus(); }
    else if (e.key === 'Escape') { document.activeElement.blur(); if (tab !== 'style') openTab('style'); else setSel([]); } else if (typing || tab !== 'style' || !L.length) return;
    else if (e.key === 'Tab' && !e.target.closest('#insp,#head')) { e.preventDefault(); const i = L.findIndex(w => w.id === sel[0]); setSel([L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length].id]); } // the widgets one by one
    else if (e.key.startsWith('Arrow') && sel.length && !e.target.closest('#insp')) { e.preventDefault(); const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; L.filter(w => sel.includes(w.id) && w.type !== 'dock' && w.type !== 'menubar').forEach(w => { w.x += dx * SNAP; w.y += dy * SNAP; restyle(w); }); save(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) delSel(); });
}
