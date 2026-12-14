/* Widgdows Settings: a macOS-style window for the most used Windows settings.
   Some controls change things directly (sound, brightness, light/dark, transparency, wallpaper, Widgdows options);
   everything else opens the matching page of the Windows Settings app. */
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TX = {
  en: { search: 'Search', acct: 'Windows account', wifi: 'Wi-Fi', bt: 'Bluetooth', net: 'Network', notif: 'Notifications', sound: 'Sound', focus: 'Focus', general: 'General', appearance: 'Appearance', access: 'Accessibility',
    dock: 'Desktop & Dock', display: 'Displays', wallpaper: 'Wallpaper', battery: 'Battery', lock: 'Lock Screen', privacy: 'Privacy & Security', accounts: 'Users & Accounts', apps: 'Apps', keyboard: 'Keyboard', mouse: 'Mouse & Touchpad',
    date: 'Date & Time', lang: 'Language & Region', storage: 'Storage', update: 'Software Update', startup: 'Login Items',
    openWin: 'Open in Windows Settings', connected: 'Connected', notConn: 'Not connected', output: 'Output', input: 'Input', outVol: 'Output volume', inVol: 'Input volume', mute: 'Mute', device: 'Device',
    bright: 'Brightness', noBright: 'This screen cannot be dimmed from Windows. Turn on DDC/CI in the monitor’s own menu.', night: 'Night Shift (Night light)', resolution: 'Resolution, scale and arrangement',
    look: 'Appearance', light: 'Light', dark: 'Dark', transp: 'Transparency effects', accent: 'Accent color', themes: 'Themes', choose: 'Choose picture…', bgPage: 'More background options',
    dots: 'Red/yellow/green buttons on windows', desk: 'Attach widgets to the desktop', macset: 'Use this window for Settings', editor: 'Open Widgdows editor', taskbar: 'Dock, notch and Start menu are set up in the Widgdows editor.',
    level: 'Battery level', charging: 'Charging', onbat: 'On battery', power: 'Power & battery', about: 'About', name: 'Name', os: 'Windows', chip: 'Processor', mem: 'Memory', wd: 'Widgdows',
    d_wifi: 'Connect to networks, manage known networks and see the connection.', d_bt: 'Pair headphones, mice, controllers and phones.', d_net: 'Ethernet, VPN, proxy and data usage.',
    d_notif: 'Choose which apps can show notifications.', d_focus: 'Silence notifications while you work.', d_access: 'Vision, hearing, interaction and more.', d_lock: 'Lock screen picture and sign-in options.',
    d_privacy: 'Permissions for location, camera, microphone and more.', d_accounts: 'Your account, sign-in options, family.', d_apps: 'Installed apps, default apps and startup apps.',
    d_keyboard: 'Typing, layouts and shortcuts.', d_mouse: 'Pointer speed, scrolling and touchpad gestures.', d_date: 'Time zone and clock.', d_lang: 'Display language, region and formats.', d_storage: 'Free up space and Storage Sense.', d_update: 'Updates for Windows and drivers.' },
  da: { search: 'Søg', acct: 'Windows-konto', wifi: 'Wi-Fi', bt: 'Bluetooth', net: 'Netværk', notif: 'Notifikationer', sound: 'Lyd', focus: 'Fokus', general: 'Generelt', appearance: 'Udseende', access: 'Tilgængelighed',
    dock: 'Skrivebord og Dock', display: 'Skærme', wallpaper: 'Baggrund', battery: 'Batteri', lock: 'Låseskærm', privacy: 'Anonymitet og sikkerhed', accounts: 'Brugere og konti', apps: 'Apps', keyboard: 'Tastatur', mouse: 'Mus og pegefelt',
    date: 'Dato og tid', lang: 'Sprog og område', storage: 'Lagring', update: 'Softwareopdatering', startup: 'Login-emner',
    openWin: 'Åbn i Windows Indstillinger', connected: 'Forbundet', notConn: 'Ikke forbundet', output: 'Output', input: 'Input', outVol: 'Outputlydstyrke', inVol: 'Inputlydstyrke', mute: 'Slå lyd fra', device: 'Enhed',
    bright: 'Lysstyrke', noBright: 'Denne skærm kan ikke dæmpes fra Windows. Slå DDC/CI til i skærmens egen menu.', night: 'Night Shift (natlys)', resolution: 'Opløsning, skalering og placering',
    look: 'Udseende', light: 'Lys', dark: 'Mørk', transp: 'Gennemsigtighedseffekter', accent: 'Accentfarve', themes: 'Temaer', choose: 'Vælg billede…', bgPage: 'Flere baggrundsindstillinger',
    dots: 'Røde/gule/grønne knapper på vinduer', desk: 'Fastgør widgets til skrivebordet', macset: 'Brug dette vindue til Indstillinger', editor: 'Åbn Widgdows-editoren', taskbar: 'Dock, notch og startmenu sættes op i Widgdows-editoren.',
    level: 'Batteriniveau', charging: 'Oplader', onbat: 'På batteri', power: 'Strøm og batteri', about: 'Om', name: 'Navn', os: 'Windows', chip: 'Processor', mem: 'Hukommelse', wd: 'Widgdows',
    d_wifi: 'Forbind til netværk, administrer kendte netværk og se forbindelsen.', d_bt: 'Par hovedtelefoner, mus, controllere og telefoner.', d_net: 'Ethernet, VPN, proxy og dataforbrug.',
    d_notif: 'Vælg hvilke apps der må vise notifikationer.', d_focus: 'Gør notifikationer lydløse mens du arbejder.', d_access: 'Syn, hørelse, interaktion og mere.', d_lock: 'Låseskærmens billede og login-muligheder.',
    d_privacy: 'Tilladelser til placering, kamera, mikrofon og mere.', d_accounts: 'Din konto, login-muligheder, familie.', d_apps: 'Installerede apps, standardapps og opstartsapps.',
    d_keyboard: 'Indtastning, layouts og genveje.', d_mouse: 'Markørhastighed, rulning og bevægelser på pegefeltet.', d_date: 'Tidszone og ur.', d_lang: 'Visningssprog, område og formater.', d_storage: 'Frigør plads og Lagringsassistent.', d_update: 'Opdateringer til Windows og drivere.' }
};
let L = 'en'; const t = k => (TX[L] || {})[k] ?? TX.en[k] ?? k;
const NAV = [
  [['wifi', 'wifi', '#0a84ff'], ['bt', 'bt', '#0a84ff'], ['net', 'net', '#0a84ff']],
  [['notif', 'bell', '#ff453a'], ['sound', 'vol', '#ff375f'], ['focus', 'moon', '#5e5ce6']],
  [['general', 'gear', '#8e8e93'], ['appearance', 'theme', '#3a3a3c'], ['access', 'access', '#0a84ff'], ['dock', 'dock', '#3a3a3c'], ['display', 'sun', '#0a84ff'], ['wallpaper', 'image', '#30b0c7'], ['battery', 'battery', '#30d158']],
  [['lock', 'lock', '#3a3a3c'], ['privacy', 'hand', '#0a84ff'], ['accounts', 'user', '#8e8e93']],
  [['apps', 'apps', '#5e5ce6'], ['keyboard', 'keyboard', '#8e8e93'], ['mouse', 'mouse', '#8e8e93'], ['date', 'clock', '#8e8e93'], ['lang', 'globe', '#0a84ff'], ['storage', 'disk', '#8e8e93'], ['update', 'refresh', '#8e8e93']]
];
const META = Object.fromEntries(NAV.flat().map(([k, ic, c]) => [k, { ic, c }]));
const MSKEY = { wifi: 'wifi', bt: 'bt', net: 'net', notif: 'notif', focus: 'focus', sound: 'sound', display: 'display', appearance: 'colors', wallpaper: 'bg', battery: 'battery', lock: 'lock', privacy: 'privacy',
  accounts: 'accounts', apps: 'apps', keyboard: 'keyboard', mouse: 'mouse', date: 'date', lang: 'lang', storage: 'storage', update: 'update', access: 'access', general: 'about', dock: 'home' };
let cur = new URLSearchParams(location.search).get('pane') || 'general', hist = [], fwd = [], q = '', INFO = {}, VOL = null, DEV = null, BR = null, WP = null, BAT = null, drag = '';
if (!META[cur]) cur = 'general';

const ic = (k, sz) => { const m = META[k] || { ic: 'gear', c: '#8e8e93' }; return `<span class="${sz || 'ic'}" style="background:${m.c}">${GI(m.ic, '100%')}</span>`; };
const sw = (k, on) => `<span class="sw${on ? ' on' : ''}" data-sw="${k}"></span>`;
const row = (lb, right, sub, attrs = '') => `<div class="row${attrs.includes('data-go') || attrs.includes('data-ms') ? ' btn' : ''}" ${attrs}><div class="lb">${lb}${sub ? `<small>${sub}</small>` : ''}</div>${right ?? ''}</div>`;
const chev = `<span class="chev">${GI('down', '14').replace('<svg', '<svg style="transform:rotate(-90deg)"')}</span>`;
const openRow = k => row(t('openWin'), chev, '', `data-ms="${k}"`);
const hero = (k, d) => `<div class="card"><div class="hero">${ic(k, 'big')}<h2>${t(k)}</h2>${d ? `<p>${d}</p>` : ''}</div></div>`;

function drawNav() {
  const f = q.toLowerCase(), m = k => !f || t(k).toLowerCase().includes(f);
  $('#nav').innerHTML = `<div class="acct${cur === 'accounts' ? ' on' : ''}" data-go="accounts"><span class="av">${esc((INFO.user || '?')[0].toUpperCase())}</span><div><b>${esc(INFO.user || '')}</b><small>${t('acct')}</small></div></div>`
    + NAV.map(g => g.filter(([k]) => m(k))).filter(g => g.length).map(g => `<div class="grp">${g.map(([k]) => `<div class="it${k === cur ? ' on' : ''}" data-go="${k}">${ic(k)}<span>${t(k)}</span></div>`).join('')}</div>`).join('');
}
function slider(k, v, icon, dis) { return `<div class="sl">${GI(icon, '16')}<input type="range" min="0" max="100" value="${Math.max(0, v)}" data-r="${k}"${dis || v < 0 ? ' disabled' : ''}>${GI(icon === 'sun' ? 'sun' : 'vol', '16')}</div>`; }
function devList(f) { const ds = DEV && DEV[f] || []; return ds.length ? `<div class="ttl">${t(f === 'out' ? 'output' : 'input')} · ${t('device')}</div><div class="card">${ds.map(d => row(esc(d.name), `<span class="radio${d.def ? ' on' : ''}"></span>`, '', `data-dev="${esc(d.id)}" style="cursor:pointer"`)).join('')}</div>` : ''; }
const PANES = {
  wifi: () => hero('wifi', t('d_wifi')) + `<div class="card">${row(t('wifi'), `<span class="v">${INFO.wifi ? esc(INFO.wifi) + ' · ' + t('connected') : t('notConn')}</span>`)}${openRow('wifi')}</div>`,
  bt: () => hero('bt', t('d_bt')) + `<div class="card">${openRow('bt')}</div>`,
  net: () => hero('net', t('d_net')) + `<div class="card">${openRow('net')}${row('VPN', chev, '', 'data-ms="vpn"')}</div>`,
  notif: () => hero('notif', t('d_notif')) + `<div class="card">${openRow('notif')}${row(t('focus'), chev, '', 'data-ms="focus"')}</div>`,
  focus: () => hero('focus', t('d_focus')) + `<div class="card">${openRow('focus')}</div>`,
  sound: () => { const v = VOL || { v: -1, m: false, iv: -1, im: false };
    return `<div class="ttl">${t('output')}</div><div class="card">${row(t('outVol'), slider('out', v.v, 'mute'))}${row(t('mute'), sw('mout', v.m))}</div>${devList('out')}
      <div class="ttl">${t('input')}</div><div class="card">${row(t('inVol'), slider('in', v.iv, 'mic'))}${row(t('mute'), sw('min', v.im))}</div>${devList('in')}<div class="card">${openRow('sound')}</div>`; },
  display: () => `<div class="ttl">${t('display')}</div><div class="card">${row(t('bright'), slider('br', BR && BR.n ? BR.v : -1, 'sun'))}${BR && !BR.n ? row(`<span class="mut">${t('noBright')}</span>`, '') : ''}${row(t('night'), chev, '', 'data-ms="night"')}${row(t('resolution'), chev, '', 'data-ms="display"')}</div>`,
  appearance: () => { const th = INFO.theme || {}, light = th.light === 1;
    return `<div class="card"><div class="row"><div class="lb">${t('look')}</div></div><div class="app3"><div data-th="light" class="${light ? 'on' : ''}"><i class="thl"></i>${t('light')}</div><div data-th="dark" class="${th.light === 0 ? 'on' : ''}"><i class="thd"></i>${t('dark')}</div></div>
      ${row(t('transp'), sw('transp', th.transp !== 0))}${row(t('accent'), chev, '', 'data-ms="colors"')}${row(t('themes'), chev, '', 'data-ms="theme"')}</div>`; },
  wallpaper: () => `<div class="card"><div class="wp">${WP ? `<img src="${WP}" alt="">` : '<div class="ph"></div>'}<div><button class="b p" id="pickwp">${t('choose')}</button></div></div>${row(t('bgPage'), chev, '', 'data-ms="bg"')}</div>`,
  dock: () => { const s = INFO.settings || {};
    return hero('dock', t('taskbar')) + `<div class="card">${row(t('dots'), sw('dots', s.dots === true))}${row(t('desk'), sw('desk', s.desk !== false))}${row(t('macset'), sw('macset', !!s.macset))}${row(t('editor'), chev, '', 'data-go="editor"')}</div>`; },
  battery: () => `<div class="card">${BAT ? row(t('level'), `<span class="v">${Math.round(BAT.level * 100)}% · ${t(BAT.charging ? 'charging' : 'onbat')}</span>`) : ''}${row(t('power'), chev, '', 'data-ms="power"')}${row(t('battery'), chev, '', 'data-ms="battery"')}</div>`,
  general: () => `<div class="card"><div class="hero">${ic('general', 'big')}<h2>${esc(INFO.host || '')}</h2><p>${esc(INFO.os || '')}</p></div></div>
    <div class="ttl">${t('about')}</div><div class="card">${row(t('name'), `<span class="v">${esc(INFO.host || '')}</span>`)}${row(t('chip'), `<span class="v">${esc(INFO.cpu || '')} (${INFO.cores || '?'})</span>`)}${row(t('mem'), `<span class="v">${INFO.ram || '?'} GB</span>`)}${row(t('wd'), `<span class="v">${esc(INFO.version || '')}</span>`)}${row(t('about'), chev, '', 'data-ms="about"')}</div>
    <div class="card">${['update', 'storage', 'date', 'lang', 'startup'].map(k => row(t(k), chev, '', `data-ms="${k}"`)).join('')}</div>`
};
['access', 'lock', 'privacy', 'accounts', 'apps', 'keyboard', 'mouse', 'date', 'lang', 'storage', 'update'].forEach(k => { PANES[k] = () => hero(k, t('d_' + k)) + `<div class="card">${openRow(MSKEY[k])}</div>`; });

function draw() {
  if (drag) return;
  drawNav(); $('#ttl').textContent = t(cur); $('#bk').disabled = !hist.length; $('#fw').disabled = !fwd.length;
  const st = $('#pane').scrollTop; $('#pane').innerHTML = (PANES[cur] || PANES.general)(); $('#pane').scrollTop = st;
}
function go(k) { if (k === 'editor') return api.openApp(); if (!META[k] || k === cur) return; hist.push(cur); fwd = []; cur = k; $('#pane').scrollTop = 0; enter(); draw(); }
function enter() {
  if (cur === 'sound') { api.audio('list'); api.audioState().then(s => { if (s && s.dev) DEV = s.dev; draw(); }); }
  if (cur === 'display') api.audio('getbright');
  if (cur === 'wallpaper') api.wallpaper(360).then(u => { WP = u; draw(); }).catch(() => {});
}
const thr = {}; const send = (k, c) => { const n = Date.now(); clearTimeout(thr[k]); if (!thr[k + 't'] || n - thr[k + 't'] > 120) { thr[k + 't'] = n; api.audio(c); } else thr[k] = setTimeout(() => { thr[k + 't'] = Date.now(); api.audio(c); }, 130); };

document.addEventListener('click', async e => {
  const w = e.target.closest('[data-wc]'); if (w) return api.winCtl(w.dataset.wc);
  const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go);
  const m = e.target.closest('[data-ms]'); if (m) return api.msOpen(m.dataset.ms);
  const d = e.target.closest('[data-dev]'); if (d) { api.audio('def ' + d.dataset.dev); return; }
  const th = e.target.closest('[data-th]'); if (th) { api.macTheme(th.dataset.th); INFO.theme = { ...(INFO.theme || {}), light: th.dataset.th === 'light' ? 1 : 0 }; document.body.classList.toggle('light', th.dataset.th === 'light'); return draw(); }
  const s = e.target.closest('[data-sw]'); if (s) { const k = s.dataset.sw, on = !s.classList.contains('on'); s.classList.toggle('on', on);
    if (k === 'mout') api.audio('mute out ' + (on ? 1 : 0)); else if (k === 'min') api.audio('mute in ' + (on ? 1 : 0));
    else if (k === 'transp') { api.macTransp(on); INFO.theme = { ...(INFO.theme || {}), transp: on ? 1 : 0 }; }
    else { INFO.settings = { ...(INFO.settings || {}), [k]: on }; api.setSettings({ [k]: on }); }
    return; }
  if (e.target.id === 'pickwp') { const p = await api.macWallpaper(); if (p) setTimeout(() => api.wallpaper(360).then(u => { WP = u; draw(); }), 1500); }
});
document.addEventListener('input', e => { const x = e.target; if (!x.dataset.r) return; const k = x.dataset.r, v = +x.value; drag = k;
  if (k === 'br') { BR = { ...(BR || { n: 1 }), v }; send('br', 'bright ' + v); } else { VOL = { ...(VOL || {}), [k === 'out' ? 'v' : 'iv']: v }; send(k, `vol ${k} ${v}`); } });
document.addEventListener('change', () => { drag = ''; });
$('#q').addEventListener('input', e => { q = e.target.value.trim(); drawNav(); });
$('#bk').innerHTML = GI('down', '16').replace('<svg', '<svg style="transform:rotate(90deg)"'); $('#fw').innerHTML = GI('down', '16').replace('<svg', '<svg style="transform:rotate(-90deg)"');
$('#bk').onclick = () => { if (!hist.length) return; fwd.push(cur); cur = hist.pop(); enter(); draw(); };
$('#fw').onclick = () => { if (!fwd.length) return; hist.push(cur); cur = fwd.pop(); enter(); draw(); };
addEventListener('keydown', e => { if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#q').focus(); } if (e.key === 'Escape' && document.activeElement === $('#q')) { $('#q').value = ''; q = ''; drawNav(); } });
api.on('vol', d => { VOL = d; if (cur === 'sound') draw(); });
api.on('audio-dev', d => { DEV = d; if (cur === 'sound') draw(); });
api.on('bright', d => { BR = d; if (cur === 'display') draw(); });
api.on('mac-pane', p => go(p));
api.on('settings', s => { INFO.settings = { ...(INFO.settings || {}), ...s }; if (s.lang) { L = TX[s.lang] ? s.lang : 'en'; $('#q').placeholder = t('search'); } if (cur === 'dock') draw(); });
if (navigator.getBattery) navigator.getBattery().then(b => { const u = () => { BAT = b.level < 1 || b.charging === false ? { level: b.level, charging: b.charging } : (b.chargingTime === 0 && b.dischargingTime === Infinity ? null : { level: b.level, charging: b.charging }); if (cur === 'battery') draw(); }; u(); b.onlevelchange = b.onchargingchange = u; }).catch(() => {});
api.macInfo().then(i => { INFO = i || {}; const lg = (INFO.settings || {}).lang; L = TX[lg] ? lg : 'en'; $('#q').placeholder = t('search'); document.body.classList.toggle('light', (INFO.theme || {}).light === 1); enter(); draw(); });
draw();
