/* More widgets: live data (Discord, crypto, news, ...) and small tools (focus timer, stopwatch, to-do, notes).
   Loaded before renderer.js, which merges EXTRA_TYPES into TYPES. Everything here is only used when a widget is drawn. */
const FEED = {};
function feed(kind, arg = '', ttl = 60000) { // cached live data; asks the main process again when it is older than ttl
  const k = kind + '|' + arg, e = FEED[k] || (FEED[k] = { at: 0, d: null, busy: false });
  if (!e.busy && Date.now() - e.at > ttl) { e.busy = true; api.feed(kind, arg).then(d => { e.d = d; e.at = Date.now(); e.busy = false; }).catch(() => { e.at = Date.now(); e.busy = false; }); }
  return e.d;
}
const f_wait = () => `<div class="in"><small>…</small></div>`;
const f_err = d => `<div class="in"><small>${t(d && d.error === 'rate' ? 'w.feedrate' : 'w.feederr')}</small></div>`;
const f_ago = ts => { if (!ts) return ''; const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 1 ? t('w.now') : m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h' : Math.floor(m / 1440) + 'd'; };
const f_num = n => { n = +n || 0; return n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(n); };
const f_price = (v, cur) => { if (v == null) return '–'; try { return new Intl.NumberFormat(loc(), { style: 'currency', currency: String(cur).toUpperCase(), maximumFractionDigits: v < 10 ? 2 : 0 }).format(v); } catch { return v + ' ' + String(cur).toUpperCase(); } };
const f_list = (items, meta) => `<div class="in nl">${items.map(x => `<div class="ni"><span>${esc(x.title)}</span><small>${meta(x)}</small></div>`).join('')}</div>`;
const f_one = (d, fn) => (!d ? f_wait() : d.error ? f_err(d) : fn(d));
const SWATCH = {}; // stopwatch state per widget
const pomoState = (id, o) => tmr('p:' + id, { min: Math.max(1, +o.min || 25) });
const todoLines = o => String(o.items || '').split('\n').map(s => s.trim()).filter(Boolean);

const EXTRA_TYPES = {
  discord: { w: 340, h: 260, o: { channels: '', count: 4 }, f: [['token', 'secret', 'f.dctoken'], ['channels', 'text', 'f.dcchan'], ['count', 'number', 'f.dccount']],
    html: o => { const ch = String(o.channels || '').trim(); const hint = k => `<div class="in"><b style="font-size:calc(14cqmin*var(--fs))">Discord</b><small>${t(k)}</small></div>`;
      if (!ch) return hint('w.dcsetup'); const d = feed('discord', ch, 12000); if (!d) return f_wait();
      if (d.error) return hint(d.error === 'notoken' ? 'w.dcsetup' : d.error === 'token' ? 'w.dctoken' : d.error === 'access' ? 'w.dcaccess' : d.error === 'nochannel' ? 'w.dcsetup' : d.error === 'rate' ? 'w.feedrate' : 'w.feederr');
      const n = Math.min(10, Math.max(1, +o.count || 4)); if (!d.msgs.length) return hint('w.dcnone');
      return `<div class="in dc">${d.msgs.slice(0, n).map(m => `<div class="dm"><div class="av">${m.avd ? `<img src="${m.avd}" alt="">` : esc((m.name || '?')[0])}</div><div class="bd"><div class="hd"><b>${esc(m.name)}</b><small>${esc(m.ch)} · ${f_ago(m.ts)}</small></div><div class="tx">${esc(m.text)}</div></div></div>`).join('')}</div>`; } },
  crypto: { w: 260, h: 150, o: { coins: 'bitcoin,ethereum', cur: 'usd' }, f: [['coins', 'text', 'f.coins'], ['cur', 'text', 'f.cur']],
    html: o => { const cur = String(o.cur || 'usd').toLowerCase().trim(), coins = String(o.coins || 'bitcoin').toLowerCase().replace(/\s+/g, '');
      return f_one(feed('crypto', coins + '|' + cur, 45000), d => `<div class="in nl">${d.slice(0, 4).map(c => `<div class="ni cr"><span>${esc(c.id)}</span><b>${f_price(c.price, cur)}</b><small class="${(c.ch || 0) >= 0 ? 'up' : 'dn'}">${c.ch == null ? '' : (c.ch >= 0 ? '+' : '') + c.ch.toFixed(1) + '%'}</small></div>`).join('')}</div>`); } },
  hn: { w: 300, h: 180, o: { n: 4 }, f: [['n', 'number', 'f.n']],
    html: o => f_one(feed('hn', String(Math.min(8, Math.max(1, +o.n || 4))), 300000), d => f_list(d, x => `${f_num(x.score)} · ${f_num(x.n)}`)) },
  reddit: { w: 300, h: 180, o: { sub: 'worldnews', n: 4 }, f: [['sub', 'text', 'f.sub'], ['n', 'number', 'f.n']],
    html: o => f_one(feed('reddit', String(o.sub || 'worldnews').replace(/^r\//i, ''), 300000), d => f_list(d.slice(0, Math.min(8, Math.max(1, +o.n || 4))), x => `${f_num(x.score)} · ${f_num(x.n)}`)) },
  rss: { w: 320, h: 180, o: { url: 'https://feeds.bbci.co.uk/news/rss.xml', n: 4 }, f: [['url', 'text', 'f.url'], ['n', 'number', 'f.n']],
    html: o => f_one(feed('rss', String(o.url || '').trim(), 300000), d => d.length ? f_list(d.slice(0, Math.min(8, Math.max(1, +o.n || 4))), x => f_ago(x.ts)) : f_err({})) },
  github: { w: 220, h: 130, o: { repo: 'CitlerX/Widgdows-app' }, f: [['repo', 'text', 'f.repo']],
    html: o => f_one(feed('github', String(o.repo || '').trim(), 300000), d => `<div class="in">${big(f_num(d.stars), 40)}<small>${t('w.stars')} · ${esc(d.name)}</small><small>${f_num(d.forks)} forks · ${f_num(d.issues)} issues</small></div>`) },
  fx: { w: 220, h: 120, o: { from: 'EUR', to: 'DKK' }, f: [['from', 'text', 'f.from'], ['to', 'text', 'f.to']],
    html: o => { const a = String(o.from || 'EUR').toUpperCase().trim(), b = String(o.to || 'DKK').toUpperCase().trim(); return f_one(feed('fx', a + '|' + b, 3600000), d => `<div class="in"><small>1 ${esc(a)} =</small>${big(d.rate.toLocaleString(loc(), { maximumFractionDigits: d.rate < 10 ? 3 : 2 }) + ' ' + esc(b), 22)}</div>`); } },
  sun: { w: 220, h: 120, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']],
    html: o => f_one(feed('sun', String(o.city || 'Copenhagen').trim(), 3600000), d => `<div class="in"><div class="two"><span>${GI('arrowup')}${big(d.rise, 26)}</span><span>${GI('arrowdown')}${big(d.set, 26)}</span></div><small>${t('w.sun')} · ${esc(d.city)}</small></div>`) },
  aqi: { w: 200, h: 120, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']],
    html: o => f_one(feed('aqi', String(o.city || 'Copenhagen').trim(), 600000), d => { const k = d.aqi <= 20 ? 0 : d.aqi <= 40 ? 1 : d.aqi <= 60 ? 2 : d.aqi <= 80 ? 3 : d.aqi <= 100 ? 4 : 5; return `<div class="in">${big(d.aqi, 40)}<small>${t('aq.' + k)} · ${esc(d.city)}</small></div>`; }) },
  ping: { w: 180, h: 110, o: {}, html: () => f_one(feed('ping', '', 4000), d => `<div class="in">${big(d.ms + ' ms', 32)}<small>${t('t.ping')}</small></div>`) },
  quake: { w: 260, h: 130, o: {}, html: () => f_one(feed('quake', '', 300000), d => d[0] ? `<div class="in">${big('M ' + (+d[0].mag).toFixed(1), 38)}<small>${esc(d[0].place)}</small><small>${f_ago(d[0].ts)}</small></div>` : f_err({})) },
  iss: { w: 240, h: 120, o: {}, html: () => f_one(feed('iss', '', 4000), d => `<div class="in">${big(Math.abs(d.lat).toFixed(1) + '°' + (d.lat >= 0 ? 'N' : 'S') + ' ' + Math.abs(d.lon).toFixed(1) + '°' + (d.lon >= 0 ? 'E' : 'W'), 15)}<small>ISS · ${d.alt} km · ${f_num(d.vel)} km/h</small></div>`) },
  clip: { w: 260, h: 170, o: { n: 4 }, f: [['n', 'number', 'f.n']],
    html: o => { const d = feed('clip', '', 1500); if (!d) return f_wait(); if (!d.length || d.error) return `<div class="in"><small>${t('w.clipempty')}</small></div>`;
      return `<div class="in nl">${d.slice(0, Math.min(8, Math.max(1, +o.n || 4))).map((x, i) => `<div class="ni" data-act="clip:${i}"><span>${esc(x.replace(/\s+/g, ' ').slice(0, 90))}</span></div>`).join('')}</div>`; } },
  pomo: { w: 200, h: 140, o: { min: 25 }, f: [['min', 'number', 'f.min']],
    html: (o, w) => { const s = pomoState(w.id, o), tot = Math.max(1, +o.min || 25) * 60000, p = Math.round((1 - s.left / tot) * 100);
      return `<div class="in" data-act="pomo:${w.id}">${big(mmss(s.left), 40)}<small>${t(s.run ? 'w.focus' : s.left < tot ? 'w.pomopaused' : 'w.ready')}</small><div class="bar"><i style="width:${p}%"></i></div></div>`; } },
  stopwatch: { w: 200, h: 120, o: {}, html: (o, w) => { const s = SWATCH[w.id] || (SWATCH[w.id] = { run: false, t0: 0, acc: 0 }), ms = s.acc + (s.run ? Date.now() - s.t0 : 0), sec = Math.floor(ms / 1000);
      return `<div class="in" data-act="sw:${w.id}">${big((sec >= 3600 ? Math.floor(sec / 3600) + ':' : '') + String(Math.floor(sec % 3600 / 60)).padStart(sec >= 3600 ? 2 : 1, '0') + ':' + String(sec % 60).padStart(2, '0'), 40)}<small>${t(s.run ? 'w.running' : 'w.tapstart')}</small>${!s.run && ms ? `<small data-act="swr:${w.id}" style="text-decoration:underline">${t('w.reset')}</small>` : ''}</div>`; } },
  todo: { w: 240, h: 170, o: { items: 'Buy milk\nx Water the plants\nCall mom' }, f: [['items', 'area', 'f.todo']],
    html: (o, w) => { const ls = todoLines(o); if (!ls.length) return `<div class="in"><small>${t('w.todoempty')}</small></div>`;
      return `<div class="in td">${ls.slice(0, 9).map((l, i) => { const done = /^x\s/i.test(l); return `<div class="ti${done ? ' dn' : ''}" data-act="todo:${w.id}:${i}"><i>${done ? GI('tick') : ''}</i><span>${esc(done ? l.slice(2) : l)}</span></div>`; }).join('')}</div>`; } },
  notes: { w: 240, h: 170, o: { text: '' }, f: [['text', 'area', 'f.notes']],
    html: o => o.text ? `<div class="in nt">${esc(o.text)}</div>` : `<div class="in"><small>${t('w.noteempty')}</small></div>` },
};
function x2Click(act) { // clicks on the small tools; returns true when handled
  const [k, id, n] = String(act).split(':'); let w = null; walk(L, x => { if (x.id === id) w = x; });
  if (k === 'clip') { api.feed('clipset', id); return true; }
  if (!w) return false;
  const touch = () => { cache[w.id] = null; fill(); };
  if (k === 'pomo') { const s = pomoState(id, w.o); if (s.run) { s.left = Math.max(0, s.end - Date.now()); s.run = false; } else { if (!s.left) s.left = Math.max(1, +w.o.min || 25) * 60000; s.run = true; s.end = Date.now() + s.left; } touch(); return true; }
  if (k === 'sw') { const s = SWATCH[id] || (SWATCH[id] = { run: false, t0: 0, acc: 0 }); if (s.run) { s.acc += Date.now() - s.t0; s.run = false; } else { s.t0 = Date.now(); s.run = true; } touch(); return true; }
  if (k === 'swr') { SWATCH[id] = { run: false, t0: 0, acc: 0 }; touch(); return true; }
  if (k === 'todo') { const ls = String(w.o.items || '').split('\n'), real = []; ls.forEach((l, i) => { if (l.trim()) real.push(i); }); const i = real[+n]; if (i == null) return true;
    ls[i] = /^\s*x\s/i.test(ls[i]) ? ls[i].replace(/^\s*x\s/i, '') : 'x ' + ls[i].trim(); w.o.items = ls.join('\n'); touch(); save(); return true; }
  return false;
}
