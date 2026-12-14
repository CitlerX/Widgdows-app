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


/* ===== calculator (own tiny parser, no eval), counter, dice, quotes, breathing ===== */
const CALC = {}, DICE = {}, QOFF = {};
function calcEval(src) {
  const s = String(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, ''); let i = 0;
  const num = () => { const m = /^(\d*\.?\d+|\d+\.)(e[+-]?\d+)?/i.exec(s.slice(i)); if (!m) throw new Error('num'); i += m[0].length; return parseFloat(m[0]); };
  const prim = () => { if (s[i] === '(') { i++; const v = expr(); if (s[i] !== ')') throw new Error('paren'); i++; return v; } return num(); };
  const un = () => { if (s[i] === '-') { i++; return -un(); } if (s[i] === '+') { i++; return un(); } let v = prim(); while (s[i] === '%') { i++; v /= 100; } return v; };
  const term = () => { let v = un(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], r = un(); v = o === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const v = expr(); if (i < s.length || !isFinite(v)) throw new Error('syntax'); return v;
}
const calcFmt = v => { const r = +v.toPrecision(12); return Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-9 && r !== 0) ? r.toExponential(6) : String(r); };
const CALC_KEYS = ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'];
function calcKey(id, k) {
  const s = CALC[id] || (CALC[id] = { e: '', r: '' }), isOp = /[+−×÷]/.test(k);
  if (k === 'C') { s.e = ''; s.r = ''; return; }
  if (k === '⌫') { s.e = s.e.slice(0, -1); s.r = ''; return; }
  if (k === '=') { if (!s.e) return; try { s.r = calcFmt(calcEval(s.e)); } catch { s.r = 'Err'; } return; }
  if (s.r && s.r !== 'Err') s.e = isOp ? s.r : ''; else if (s.r === 'Err') s.e = '';
  s.r = ''; if (s.e.length < 40) s.e += k;
}
const todayKey = () => new Date().toISOString().slice(0, 10);
const QUOTES = [['Well begun is half done.', 'Aristotle'], ['The unexamined life is not worth living.', 'Socrates'], ['You have power over your mind, not outside events.', 'Marcus Aurelius'], ['We suffer more in imagination than in reality.', 'Seneca'],
  ['A journey of a thousand miles begins with a single step.', 'Lao Tzu'], ['Time is what we want most, but what we use worst.', 'William Penn'], ['Lost time is never found again.', 'Benjamin Franklin'], ['The only way out is through.', 'Robert Frost'],
  ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci'], ['What we think, we become.', 'Buddha'], ['Fall seven times, stand up eight.', 'Japanese proverb'], ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
  ['It always seems impossible until it is done.', 'Nelson Mandela'], ['Knowing yourself is the beginning of all wisdom.', 'Aristotle'], ['The best time to plant a tree was 20 years ago. The second best time is now.', 'Proverb'],
  ['Waste no more time arguing what a good man should be. Be one.', 'Marcus Aurelius'], ['No rain, no flowers.', 'Proverb'], ['Nothing great was ever achieved without enthusiasm.', 'Ralph Waldo Emerson'],
  ['Be yourself; everyone else is already taken.', 'Oscar Wilde'], ['Slow and steady wins the race.', 'Aesop'], ['Hope for the best, prepare for the worst.', 'Proverb'], ['The obstacle is the way.', 'Marcus Aurelius']];
const dayNo = () => Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
const BR = [['w.inhale', 4], ['w.hold', 4], ['w.exhale', 6]], BR_T = 14;
const wdir = d => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((d % 360) / 45) % 8];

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
  calc: { w: 220, h: 320, o: {}, html: (o, w) => { const s = CALC[w.id] || { e: '', r: '' };
    return `<div class="calc"><div class="cd"><small>${esc(s.r ? s.e + ' =' : '')}</small><b>${esc(s.r || s.e || '0')}</b></div><div class="kp">${CALC_KEYS.map(k => `<span class="${/[+−×÷=]/.test(k) ? 'op' : /[C⌫()]/.test(k) ? 'fn' : ''}" data-act="calc:${w.id}:${k}">${k}</span>`).join('')}</div></div>`; } },
  gpu: { w: 200, h: 130, o: {}, html: () => f_one(feed('gpu', '', 2000), d => `<div class="in"><small>GPU${d.name && d.name !== 'GPU' ? ' · ' + esc(d.name.replace(/NVIDIA |GeForce /g, '')) : ''}</small>${big(d.util + '%', 30)}<i class="bar"><u style="width:${d.util}%"></u></i>${d.memTotal ? `<small>${(d.mem / 1024).toFixed(1)} / ${(d.memTotal / 1024).toFixed(0)} GB${d.temp ? ' · ' + d.temp + '°C' : ''}</small>` : ''}</div>`) },
  procs: { w: 220, h: 190, o: { n: 5 }, f: [['n', 'number', 'f.n']],
    html: o => f_one(feed('procs', '', 5000), d => `<div class="in nl">${d.slice(0, Math.min(6, Math.max(1, +o.n || 5))).map(x => `<div class="ni"><span>${esc(x.name)}</span><small>${x.mb >= 1024 ? (x.mb / 1024).toFixed(1) + ' GB' : x.mb + ' MB'}</small></div>`).join('')}</div>`) },
  counter: { w: 200, h: 140, o: { label: 'Water', n: 0, step: 1, daily: true }, f: [['label', 'text', 'f.label'], ['step', 'number', 'f.step'], ['daily', 'bool', 'f.daily']],
    html: (o, w) => { const n = o.daily && o.d !== todayKey() ? 0 : (+o.n || 0);
      return `<div class="in ctr"><small>${esc(o.label || '')}</small>${big(n, 40)}<div class="two"><span data-act="cnt:${w.id}:-">−</span><span data-act="cnt:${w.id}:+">+</span></div></div>`; } },
  dice: { w: 150, h: 150, o: { sides: 6 }, f: [['sides', 'number', 'f.sides']],
    html: (o, w) => { const sd = Math.min(1000, Math.max(2, Math.round(+o.sides) || 6)), s = DICE[w.id] || { v: null, t: 0 }, rolling = Date.now() - s.t < 700;
      const shown = rolling ? 1 + Math.floor(Math.random() * sd) : s.v; const txt = shown == null ? '?' : sd === 2 ? t(shown === 1 ? 'w.heads' : 'w.tails') : shown;
      return `<div class="in" data-act="dice:${w.id}">${big(txt, sd === 2 ? 22 : 46)}<small>${sd === 2 ? t('w.coin') : 'd' + sd}</small></div>`; } },
  quote: { w: 320, h: 150, o: {}, html: (o, w) => { const q = QUOTES[(dayNo() + (QOFF[w.id] || 0)) % QUOTES.length];
    return `<div class="in qt" data-act="quote:${w.id}"><b>“${esc(q[0])}”</b><small>${esc(q[1])}</small></div>`; } },
  breathe: { w: 200, h: 200, o: {}, html: () => { const ms = Date.now() % (BR_T * 1000); let a = ms / 1000, ph = BR[0]; for (const p of BR) { if (a < p[1]) { ph = p; break; } a -= p[1]; }
    return `<div class="in br"><i style="animation-delay:-${(Math.floor(ms / 250) / 4).toFixed(2)}s"></i><small>${t(ph[0])}</small></div>`; } },
  wiki: { w: 320, h: 170, o: { lang: 'en' }, f: [['lang', 'text', 'f.lang']],
    html: o => { const d = new Date(), md = String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
      return f_one(feed('wiki', (String(o.lang || 'en').toLowerCase().trim() || 'en') + '|' + md, 21600000), x => `<div class="in qt"><small>${t('w.today')}</small>${big(esc(x.year), 22)}<span>${esc(x.text)}</span></div>`); } },
  stock: { w: 240, h: 170, o: { symbols: 'aapl.us,msft.us,nvda.us' }, f: [['symbols', 'text', 'f.symbols']],
    html: o => f_one(feed('stock', String(o.symbols || '').trim(), 300000), d => d.length ? `<div class="in nl">${d.slice(0, 5).map(c => `<div class="ni cr"><span>${esc(c.sym.replace(/\.US$/, ''))}</span><b>${c.price.toLocaleString(loc(), { maximumFractionDigits: 2 })}</b><small class="${c.ch >= 0 ? 'up' : 'dn'}">${c.ch >= 0 ? '+' : ''}${c.ch.toFixed(1)}%</small></div>`).join('')}</div>` : f_err({})) },
  uv: { w: 200, h: 120, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']],
    html: o => f_one(feed('wx2', String(o.city || 'Copenhagen').trim(), 600000), d => { const k = d.uv < 3 ? 0 : d.uv < 6 ? 1 : d.uv < 8 ? 2 : d.uv < 11 ? 3 : 4; return `<div class="in">${big(d.uv, 40)}<small>UV · ${t('uv.' + k)} · ${esc(d.city)}</small></div>`; }) },
  wind: { w: 200, h: 120, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']],
    html: o => f_one(feed('wx2', String(o.city || 'Copenhagen').trim(), 600000), d => `<div class="in">${big(d.wind + ' m/s', 30)}<small>${wdir(d.dir)} · ${t('w.gusts')} ${d.gust} · ${esc(d.city)}</small></div>`) },
};
function x2Click(act) { // clicks on the small tools; returns true when handled
  const [k, id, n] = String(act).split(':'); let w = null; walk(L, x => { if (x.id === id) w = x; });
  if (k === 'clip') { api.feed('clipset', id); return true; }
  if (!w) return false;
  const touch = () => { cache[w.id] = null; fill(); };
  if (k === 'pomo') { const s = pomoState(id, w.o); if (s.run) { s.left = Math.max(0, s.end - Date.now()); s.run = false; } else { if (!s.left) s.left = Math.max(1, +w.o.min || 25) * 60000; s.run = true; s.end = Date.now() + s.left; } touch(); return true; }
  if (typeof x3Click === 'function' && x3Click(k, id, n, w, touch, act)) return true;
  if (k === 'calc') { calcKey(id, n); touch(); return true; }
  if (k === 'dice') { DICE[id] = { v: 1 + Math.floor(Math.random() * Math.min(1000, Math.max(2, Math.round(+w.o.sides) || 6))), t: Date.now() }; touch(); return true; }
  if (k === 'quote') { QOFF[id] = (QOFF[id] || 0) + 1; touch(); return true; }
  if (k === 'cnt') { const day = todayKey(); if (w.o.daily && w.o.d !== day) w.o.n = 0; w.o.d = day; w.o.n = Math.max(0, (+w.o.n || 0) + (n === '-' ? -1 : 1) * (+w.o.step || 1)); touch(); save(); return true; }
  if (k === 'sw') { const s = SWATCH[id] || (SWATCH[id] = { run: false, t0: 0, acc: 0 }); if (s.run) { s.acc += Date.now() - s.t0; s.run = false; } else { s.t0 = Date.now(); s.run = true; } touch(); return true; }
  if (k === 'swr') { SWATCH[id] = { run: false, t0: 0, acc: 0 }; touch(); return true; }
  if (k === 'todo') { const ls = String(w.o.items || '').split('\n'), real = []; ls.forEach((l, i) => { if (l.trim()) real.push(i); }); const i = real[+n]; if (i == null) return true;
    ls[i] = /^\s*x\s/i.test(ls[i]) ? ls[i].replace(/^\s*x\s/i, '') : 'x ' + ls[i].trim(); w.o.items = ls.join('\n'); touch(); save(); return true; }
  return false;
}
