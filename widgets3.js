/* Even more widgets (0.13): flip clock, word clock, LED clock, tear-off calendar, activity rings,
   habit tracker, goal progress, live age, magic 8-ball, word of the day and a sticky note.
   Loaded after widgets2.js and before renderer.js; everything is added to EXTRA_TYPES. */
const W3P = n => String(n).padStart(2, '0');
const W3HM = () => { const d = new Date(); let h = d.getHours(); if (h12()) h = h % 12 || 12; return [W3P(h), W3P(d.getMinutes()), W3P(d.getSeconds())]; };

/* word clock (11 x 10 letters, English) */
const WC_ROWS = ['ITLISASAMPM', 'ACQUARTERDC', 'TWENTYFIVEX', 'HALFSTENFTO', 'PASTERUNINE', 'ONESIXTHREE', 'FOURFIVETWO', 'EIGHTELEVEN', 'SEVENTWELVE', 'TENSEOCLOCK'];
const WC_W = { it: [0, 0, 2], is: [0, 3, 2], a: [1, 0, 1], quarter: [1, 2, 7], twenty: [2, 0, 6], mfive: [2, 6, 4], half: [3, 0, 4], mten: [3, 5, 3], to: [3, 9, 2], past: [4, 0, 4],
  9: [4, 7, 4], 1: [5, 0, 3], 6: [5, 3, 3], 3: [5, 6, 5], 4: [6, 0, 4], 5: [6, 4, 4], 2: [6, 8, 3], 8: [7, 0, 5], 11: [7, 5, 6], 7: [8, 0, 5], 12: [8, 5, 6], 10: [9, 0, 3], oclock: [9, 5, 6] };
function wcWords(d) {
  const m = Math.floor(d.getMinutes() / 5) * 5; let h = d.getHours() % 12; const w = ['it', 'is'];
  const mins = { 5: ['mfive'], 10: ['mten'], 15: ['a', 'quarter'], 20: ['twenty'], 25: ['twenty', 'mfive'], 30: ['half'] };
  if (m === 0) w.push('oclock'); else if (m <= 30) w.push(...mins[m], 'past'); else { w.push(...mins[60 - m], 'to'); h++; }
  w.push(String(h % 12 || 12)); return w;
}

/* 5 x 7 LED digits */
const LED = { 0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'], 2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'], 4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'], 8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'], ':': ['0', '0', '1', '0', '1', '0', '0'] };
const ledHtml = s => `<div class="led">${[...s].map(ch => { const g = LED[ch] || LED[0]; return `<div class="lg" style="grid-template-columns:repeat(${g[0].length},1fr)">${g.map(r => [...r].map(b => `<i class="${b === '1' ? 'on' : ''}"></i>`).join('')).join('')}</div>`; }).join('')}</div>`;

/* activity rings */
const arc = (r, p, col) => { const c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p || 0)); return `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${col}" stroke-opacity=".22" stroke-width="9"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c * v / 100} ${c}" transform="rotate(-90 50 50)"/>`; };

const BALL = ['It is certain.', 'Without a doubt.', 'Yes, definitely.', 'You may rely on it.', 'Most likely.', 'Outlook good.', 'Signs point to yes.', 'Reply hazy, try again.', 'Ask again later.', 'Better not tell you now.', 'Cannot predict now.', "Don't count on it.", 'My reply is no.', 'Outlook not so good.', 'Very doubtful.'];
const BALLS = {};
const WOTD = [['serendipity', 'finding something good without looking for it'], ['petrichor', 'the smell of rain on dry earth'], ['sonder', 'realising every passer-by has a life as full as yours'], ['hygge', 'cosy, warm contentment'],
  ['ephemeral', 'lasting a very short time'], ['luminous', 'full of or giving off light'], ['halcyon', 'calm, peaceful and happy'], ['mellifluous', 'sweet and smooth to hear'], ['sanguine', 'optimistic, especially in a hard situation'],
  ['solitude', 'the state of being alone, often by choice'], ['eloquence', 'fluent, persuasive speaking or writing'], ['wanderlust', 'a strong desire to travel'], ['resilience', 'the ability to recover quickly'], ['aurora', 'natural light in the polar sky'],
  ['zenith', 'the highest point'], ['nostalgia', 'a fond longing for the past'], ['quintessential', 'the most perfect example of something'], ['vellichor', 'the wistful feel of a used bookshop'], ['kismet', 'destiny or fate'],
  ['ineffable', 'too great to be put into words'], ['limerence', 'the state of being infatuated'], ['epiphany', 'a sudden moment of understanding'], ['incandescent', 'glowing with heat; brilliant'], ['meraki', 'doing something with soul and love'],
  ['susurrus', 'a soft whispering sound'], ['euphoria', 'intense happiness'], ['labyrinth', 'a complicated maze'], ['tranquil', 'free from disturbance'], ['effervescent', 'bubbly and lively'], ['cynosure', 'the centre of attention']];
const WOFF = {};
const habLines = o => String(o.habits || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 6);

Object.assign(EXTRA_TYPES, {
  flip: { w: 300, h: 150, o: { sec: false }, f: [['sec', 'bool', 'f.seconds']], html: o => { const [h, m, s] = W3HM();
    return `<div class="flip">${[h, m, ...(o.sec ? [s] : [])].map(v => `<div class="fc"><span>${v}</span></div>`).join('')}</div>`; } },
  wordclock: { w: 300, h: 280, o: {}, html: () => { const on = new Set(); wcWords(new Date()).forEach(k => { const [r, c, l] = WC_W[k]; for (let i = 0; i < l; i++) on.add(r * 11 + c + i); });
    return `<div class="wcl">${WC_ROWS.map((row, r) => [...row].map((ch, c) => `<i class="${on.has(r * 11 + c) ? 'on' : ''}">${ch}</i>`).join('')).join('')}</div>`; } },
  ledclock: { w: 320, h: 120, o: {}, html: () => { const [h, m] = W3HM(); return `<div class="in">${ledHtml(h + ':' + m)}</div>`; } },
  tearcal: { w: 180, h: 200, o: {}, html: () => { const d = new Date();
    return `<div class="tear"><div class="th">${esc(d.toLocaleDateString(loc(), { month: 'long' }))}</div><b>${d.getDate()}</b><small>${esc(d.toLocaleDateString(loc(), { weekday: 'long' }))}</small></div>`; } },
  rings: { w: 220, h: 220, o: {}, html: () => { const g = feed('gpu', '', 10000), gu = g && !g.error ? g.util : 0;
    return `<div class="rgs"><svg viewBox="0 0 100 100">${arc(42, S.cpu, '#ff375f')}${arc(31, S.ram, '#a6ff00')}${arc(20, gu, '#00d4ff')}</svg><div class="rl"><span style="color:#ff375f">CPU ${S.cpu || 0}%</span><span style="color:#a6ff00">RAM ${S.ram || 0}%</span><span style="color:#00d4ff">GPU ${gu}%</span></div></div>`; } },
  habit: { w: 300, h: 180, o: { habits: 'Workout\nRead\nNo sugar', done: {} }, f: [['habits', 'area', 'f.habits']],
    html: (o, w) => { const hs = habLines(o); if (!hs.length) return `<div class="in"><small>${t('w.todoempty')}</small></div>`; const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
      return `<div class="hab"><div class="hr hh"><span></span>${days.map(d => `<small>${esc(d.toLocaleDateString(loc(), { weekday: 'narrow' }))}</small>`).join('')}</div>${hs.map((hb, i) => { const set = new Set(((o.done || {})[hb]) || []);
        return `<div class="hr"><span>${esc(hb)}</span>${days.map((d, j) => `<i class="${set.has(dayKey(d)) ? 'on' : ''}${j === 6 ? ' td' : ''}" data-act="hab:${w.id}:${i}:${dayKey(d)}"></i>`).join('')}</div>`; }).join('')}</div>`; } },
  goal: { w: 260, h: 140, o: { label: 'Project', from: '2026-12-01', to: '2026-12-31' }, f: [['label', 'text', 'f.label'], ['from', 'date', 'f.from2'], ['to', 'date', 'f.to2']],
    html: o => { const a = Date.parse(o.from), b = Date.parse(o.to) + 864e5; if (!(b > a)) return `<div class="in"><small>${t('w.goalset')}</small></div>`;
      const p = Math.max(0, Math.min(100, (Date.now() - a) / (b - a) * 100)), left = Math.max(0, Math.ceil((b - Date.now()) / 864e5));
      return `<div class="in"><small>${esc(o.label || '')}</small>${big(p.toFixed(0) + '%', 34)}<i class="bar"><u style="width:${p}%"></u></i><small>${t('w.daysleft', { n: left })}</small></div>`; } },
  age: { w: 260, h: 120, o: { birth: '2000-01-01' }, f: [['birth', 'date', 'f.birth']],
    html: o => { const b = Date.parse(o.birth); if (!b) return `<div class="in"><small>${t('w.goalset')}</small></div>`; const y = (Date.now() - b) / 31556952000;
      return `<div class="in">${big(y.toFixed(7), 22)}<small>${t('w.yearsold')}</small></div>`; } },
  ball: { w: 200, h: 200, o: {}, html: (o, w) => { const s = BALLS[w.id] || {}, shaking = Date.now() - (s.t || 0) < 900;
    return `<div class="ball${shaking ? ' sh' : ''}" data-act="ball:${w.id}"><div class="bw"><span>${shaking || s.a == null ? '8' : esc(BALL[s.a])}</span></div></div>`; } },
  wotd: { w: 300, h: 150, o: {}, html: (o, w) => { const x = WOTD[(dayNo() + (WOFF[w.id] || 0)) % WOTD.length];
    return `<div class="in qt" data-act="wotd:${w.id}"><small>${t('w.wotd')}</small><b style="font-size:calc(14cqmin*var(--fs));font-family:Georgia,serif">${esc(x[0])}</b><span>${esc(x[1])}</span></div>`; } },
  sticky: { w: 220, h: 200, o: { text: 'Remember:\n- call the dentist\n- back up photos' }, f: [['text', 'area', 'f.notes']],
    html: o => `<div class="stk"><div>${esc(o.text || '')}</div></div>` }
});
EXTRA_TYPES.sticky.s = { bg: '#ffe36e', a: 1, c: '#3b3200', r: 4, blur: 0, rot: -2 };

/* timetable: one field per school day, lines like "08:00-08:45 Math" (end time optional) */
const TT_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const ttMin = s => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(s); return m ? +m[1] * 60 + +m[2] : null; };
function ttParse(txt) {
  const out = String(txt || '').split('\n').map(l => { const m = /^\s*(\d{1,2}[:.]\d{2})(?:\s*-\s*(\d{1,2}[:.]\d{2}))?\s+(.+)$/.exec(l); return m ? { a: ttMin(m[1]), b: m[2] ? ttMin(m[2]) : null, s: m[1].replace('.', ':'), name: m[3].trim() } : null; }).filter(x => x && x.a != null).sort((x, y) => x.a - y.a);
  out.forEach((x, i) => { if (x.b == null) x.b = out[i + 1] ? out[i + 1].a : x.a + 45; }); return out;
}
Object.assign(EXTRA_TYPES, {
  timetable: { w: 300, h: 320, o: { mon: '08:00-08:45 Danish\n08:50-09:35 Math\n10:00-10:45 French\n10:50-11:35 English\n12:15-13:00 History', tue: '08:00-09:35 Math\n10:00-11:35 Physics\n12:15-13:00 Danish', wed: '08:00-08:45 French\n08:50-10:25 Biology\n10:50-12:25 PE', thu: '08:00-09:35 Danish\n10:00-10:45 English\n10:50-12:25 Art', fri: '08:00-08:45 Math\n08:50-09:35 French\n10:00-11:35 Social studies' },
    f: [['mon', 'area', 'f.mon'], ['tue', 'area', 'f.tue'], ['wed', 'area', 'f.wed'], ['thu', 'area', 'f.thu'], ['fri', 'area', 'f.fri']],
    html: o => { const d = new Date(), wd = d.getDay(), now = d.getHours() * 60 + d.getMinutes();
      if (wd === 0 || wd === 6) return `<div class="in">${big('🎉', 40)}<small>${t('w.weekend')}</small></div>`;
      const ls = ttParse(o[TT_DAYS[wd - 1]]); if (!ls.length) return `<div class="in"><small>${t('w.nolessons')}</small></div>`;
      const curL = ls.find(x => now >= x.a && now < x.b), next = ls.find(x => x.a > now);
      const head = curL ? `${t('w.nowl')}: <b>${esc(curL.name)}</b> · ${t('w.endsin', { n: curL.b - now })}` : next ? `${t('w.next')}: <b>${esc(next.name)}</b> · ${t('w.inmin', { n: next.a - now })}` : t('w.schoolout');
      return `<div class="tt"><div class="tth"><small>${esc(d.toLocaleDateString(loc(), { weekday: 'long' }))}</small><span>${head}</span></div>${ls.map(x => `<div class="ttl2${x === curL ? ' on' : x.b <= now ? ' done' : ''}"><small>${x.s}</small><span>${esc(x.name)}</span></div>`).join('')}</div>`; } }
});

/* ===== macOS-style widgets ===== */
function wxOf(city) { // same cache as the normal weather widget
  const c = String(city || '').trim(), k = c.toLowerCase(), W = (S.wx = S.wx || {}), n = Date.now();
  if (c && (!W[k] || n - W[k].at > 10 * 60e3) && !(W[k] && W[k].busy)) { W[k] = { ...(W[k] || {}), busy: true, at: W[k] ? W[k].at : 0 }; api.weather(c).then(d => { W[k] = { d, at: Date.now() }; }); }
  return W[k] && W[k].d;
}
const wxKind = c => c === 0 ? 'clear' : c <= 3 ? 'cloudy' : c <= 48 ? 'fog' : c <= 67 || (c >= 80 && c <= 82) ? 'rain' : c <= 86 ? 'snow' : 'storm';
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const atZone = z => { const n = new Date(); n.setMilliseconds(0); if (!z) return n; try { return new Date(n.toLocaleString('en-US', { timeZone: z })); } catch { return z.includes('/') ? null : n; } }; // the wall clock there, as a local date
function macFace(d, ticks) { // a clock face: white by day, black by night
  if (!d) d = atZone(''); const h = d.getHours(), m = d.getMinutes(), s = d.getSeconds(), P = (deg, r) => `${(50 + r * Math.sin(deg * Math.PI / 180)).toFixed(1)} ${(50 - r * Math.cos(deg * Math.PI / 180)).toFixed(1)}`, hand = (deg, a, b, w, col) => `<path d="M${P(deg, a)}L${P(deg, b)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
  return `<svg class="mf${h < 6 || h >= 18 ? ' n' : ''}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" class="face"/>${ticks ? `<path class="tcks" d="${[...Array(60)].map((_, i) => `M${P(i * 6, 47)}L${P(i * 6, 44.6)}`).join('')}"/>` : ''}<g class="nums">${[...Array(12)].map((_, i) => { const [x, y] = P((i + 1) * 30, ticks ? 36.5 : 38).split(' '); return `<text x="${x}" y="${+y + (ticks ? 4.6 : 5)}">${i + 1}</text>`; }).join('')}</g>
    ${hand((h % 12 + m / 60) * 30, 0, 12, 1.8, 'currentColor')}${hand((h % 12 + m / 60) * 30, 12, 26, 4.6, 'currentColor')}${hand((m + s / 60) * 6, 0, 12, 1.8, 'currentColor')}${hand((m + s / 60) * 6, 12, 42, 4.6, 'currentColor')}${hand(s * 6, -10, 45, 1.3, '#ff9f0a')}<circle cx="50" cy="50" r="3" fill="#ff9f0a"/><circle cx="50" cy="50" r="1.3" class="face"/></svg>`;
}
const WXI = (k, night) => { // weather signs, drawn full
  const cl = '<path d="M7.2 17.6a4.2 4.2 0 0 1-.7-8.35A5.8 5.8 0 0 1 17.6 9.3a4.2 4.2 0 0 1 0 8.3z"/>', up = `<g transform="translate(0 -3)">${cl}</g>`, st = (d, c = 'currentColor') => `<path d="${d}" stroke="${c}" stroke-width="1.7" stroke-linecap="round" fill="none"/>`;
  return `<svg viewBox="0 0 24 24" fill="currentColor">${{ clear: night ? '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>' : `<g fill="#ffd60a"><circle cx="12" cy="12" r="4.6"/>${st('M12 2.8v1.8M12 19.4v1.8M2.8 12h1.8M19.4 12h1.8M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M18.5 5.5l-1.3 1.3M6.8 17.2l-1.3 1.3', '#ffd60a')}</g>`,
    cloudy: cl, fog: up + st('M5 18h14M7.5 21h9'), rain: up + st('M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3', '#64b5ff'), snow: up + st('M8 18.5v.01M12 18.5v.01M16 18.5v.01M10 21.5v.01M14 21.5v.01'), storm: up + '<path d="M13 14.5l-3.5 4.6h2.4L11 23l4-5.2h-2.4z" fill="#ffd60a"/>' }[k] || cl}</svg>`; };
const macRing = (p, col, icon, lab) => { const v = Math.max(0, Math.min(100, p || 0)), c = 2 * Math.PI * 40;
  return `<div class="mr"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="9"/><circle cx="50" cy="50" r="40" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c * v / 100} ${c}" transform="rotate(-90 50 50)"/></svg><i>${GI(icon, '100%')}</i><small>${lab}</small></div>`; };
Object.assign(EXTRA_TYPES, {
  macclock: { w: 170, h: 170, o: { label: '', tz: '' }, f: [['label', 'text', 'f.label'], ['tz', 'text', 'f.tz']], html: o => { const d = atZone(o.tz); return `<div class="mclk">${macFace(d, true)}${o.label ? `<small>${esc(o.label)}</small>` : ''}</div>`; } },
  macworld: { w: 356, h: 170, o: { zones: 'Europe/Copenhagen\nAmerica/New_York\nAsia/Tokyo\nAustralia/Sydney' }, f: [['zones', 'area', 'f.zones']], html: o => { const now = atZone('');
    return `<div class="mwld">${String(o.zones || '').split('\n').map(z => z.trim()).filter(Boolean).slice(0, 4).map(z => { const d = atZone(z); if (!d) return ''; const df = Math.round((d - now) / 36e4) / 10, day = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
      return `<div>${macFace(d)}<b>${esc(z.split('/').pop().replace(/_/g, ' '))}</b><small>${esc(cap1(new Intl.RelativeTimeFormat(loc(), { numeric: 'auto' }).format(day, 'day')))}</small><small>${df < 0 ? '−' : '+'}${Math.abs(df).toLocaleString(loc())} ${t('w.hr')}</small></div>`; }).join('')}</div>`; } },
  macsun: { w: 170, h: 170, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']], html: o => f_one(feed('sun', String(o.city || 'Copenhagen').trim(), 3600000), d => {
    const mm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; }, r = mm(d.rise), s = mm(d.set), n = new Date(), now = n.getHours() * 60 + n.getMinutes(), up = now >= r && now < s, y = x => 50 - 21 * Math.cos((x - (r + s) / 2) / 720 * Math.PI), hz = y(r);
    const line = (a, b) => [...Array(41)].map((_, i) => { const x = a + (b - a) * i / 40; return `${(x / 14.4).toFixed(1)},${y(x).toFixed(1)}`; }).join(' ');
    return `<div class="msun"><small>${GI('sun', '1.25em')}${t(up ? 'w.sunset' : 'w.sunrise')}</small><b>${esc(up ? d.set : d.rise)}</b><div class="sn"><svg viewBox="0 20 100 60" preserveAspectRatio="none"><g fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"><polyline points="${line(0, 1440)}" stroke-opacity=".32"/><polyline points="${line(r, s)}"/><path d="M0 ${hz.toFixed(1)}H100" stroke-width="1" stroke-opacity=".4"/></g></svg><i style="left:${(now / 14.4).toFixed(1)}%;top:${((y(now) - 20) / .6).toFixed(1)}%"${up ? '' : ' class="n"'}></i></div><span>${t(up ? 'w.sunrise' : 'w.sunset')}: ${esc(up ? d.rise : d.set)}</span></div>`; }) },
  maccal: { w: 330, h: 160, o: {}, html: (o, w) => { const d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), small = w && w.w < w.h * 1.4;
    const wd = [...Array(7)].map((_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(loc(), { weekday: 'narrow' })), we = i => (i % 7 > 4 ? ' we' : '');
    return `<div class="mcal${small ? ' sm' : ''}">${small ? '' : `<div class="ml"><small>${esc(d.toLocaleDateString(loc(), { weekday: 'long' }))}</small><b>${d.getDate()}</b><span>${t('w.noevents')}</span></div>`}
      <div class="mg"><em>${esc(d.toLocaleDateString(loc(), { month: 'long' }))}</em><div>${wd.map(x => `<i class="h">${x}</i>`).join('')}${'<i></i>'.repeat(first)}${[...Array(days)].map((_, i) => `<i class="${i + 1 === d.getDate() ? 'td' : ''}${we(i + first)}">${i + 1}</i>`).join('')}</div></div></div>`; } },
  macbatt: { w: 330, h: 160, o: {}, html: () => { const g = feed('gpu', '', 10000), gu = g && !g.error ? g.util : 0, b = S.bat;
    return `<div class="mbat">${b && b.level != null ? macRing(Math.round(b.level * 100), b.level <= .2 ? '#ff453a' : '#30d158', 'battery', Math.round(b.level * 100) + '%') : macRing(S.disk ? S.disk.pct : 0, '#0a84ff', 'disk', 'Disk ' + (S.disk ? S.disk.pct : 0) + '%')}
      ${macRing(S.cpu, '#30d158', 'cpu', 'CPU ' + (S.cpu || 0) + '%')}${macRing(S.ram, '#ff9f0a', 'ram', 'RAM ' + (S.ram || 0) + '%')}${macRing(gu, '#bf5af2', 'monitor', 'GPU ' + gu + '%')}</div>`; } },
  macremind: { w: 330, h: 200, o: { title: 'Reminders', items: 'Buy milk\nCall the dentist\nx Pay the rent\nBook flights' }, f: [['title', 'text', 'f.label'], ['items', 'area', 'f.todo']],
    html: (o, w) => { const ls = String(o.items || '').split('\n').map(s => s.trim()).filter(Boolean), open = ls.filter(l => !/^x\s/i.test(l)).length;
      return `<div class="mrem"><div class="rh"><span class="ri">${GI('tick', '100%')}</span><b>${esc(o.title || '')}</b><em>${open}</em></div>${ls.slice(0, 7).map((l, i) => { const dn = /^x\s/i.test(l);
        return `<div class="rr${dn ? ' dn' : ''}" data-act="todo:${w.id}:${i}"><i></i><span>${esc(dn ? l.slice(2) : l)}</span></div>`; }).join('')}</div>`; } },
  macnotes: { w: 200, h: 200, o: { text: 'Ideas\nNew wallpaper for the desk\nTry the Liquid glass finish' }, f: [['text', 'area', 'f.notes']],
    html: o => { const ls = String(o.text || '').split('\n'); return `<div class="mnote"><div class="nh">${GI('edit', '100%')}<span>${t('w.notes')}</span></div><b>${esc(ls[0] || '')}</b><p>${esc(ls.slice(1).join('\n'))}</p></div>`; } },
  macweather: { w: 170, h: 170, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']],
    html: (o, w) => { const d = wxOf(o.city), hr = new Date().getHours(), night = d && d.day !== undefined ? !d.day : hr < 7 || hr >= 17, wide = w && w.w > w.h * 1.5, k = d ? wxKind(d.code) : 'clear', glass = w && w.s && w.s.fin === 'liquid', c = `mwx ${k}${night ? ' n' : ''}${wide ? ' wide' : ''}${glass ? ' gls' : ''}`;
      if (!d) return `<div class="${c}"><b>${esc(o.city || '')}</b><span class="tp"></span><small>${S.wx[(o.city || '').trim().toLowerCase()]?.busy ? '' : t('w.nowx')}</small></div>`;
      const hl = d.hi === undefined ? '' : t('w.hilo', { h: d.hi, l: d.lo }), top = `<b>${esc(d.city)} ${GI('send', '10')}</b><span class="tp">${d.temp}°</span>`;
      if (!wide) return `<div class="${c}">${top}<i class="wi">${WXI(k, night)}</i><small>${t('wx.' + k)}<br>${hl}</small></div>`;
      return `<div class="${c}"><div class="wt"><div>${top}</div><div class="wr2"><i class="wi">${WXI(k, night)}</i><small>${t('wx.' + k)}<br>${hl}</small></div></div><div class="wh">${(d.hours || []).map(x => `<div><small>${x.h}</small><i class="wi">${WXI(wxKind(x.code), !x.day)}</i><b>${x.temp}°</b></div>`).join('')}</div></div>`; } }
});

/* ===== 0.15 widgets: CPU/RAM graph, New Year countdown, macOS stocks, lock-screen clock, gradient clock ===== */
const HIST = { cpu: [], ram: [] };
setInterval(() => { if (typeof S === 'undefined') return; HIST.cpu.push(S.cpu || 0); HIST.ram.push(S.ram || 0); if (HIST.cpu.length > 60) { HIST.cpu.shift(); HIST.ram.shift(); } }, 1000);
const spark = (a, col) => { if (a.length < 2) return ''; const n = 59, pts = a.map((v, i) => `${(i + (n + 1 - a.length)) * 100 / n},${40 - v * 0.38}`).join(' ');
  return `<polygon points="${(n + 1 - a.length) * 100 / n},40 ${pts} 100,40" fill="${col}" fill-opacity=".18"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`; };
Object.assign(EXTRA_TYPES, {
  cpugraph: { w: 320, h: 160, o: {}, html: () => `<div class="cg"><div class="cgh"><span style="color:#ff375f">CPU ${S.cpu || 0}%</span><span style="color:#64d2ff">RAM ${S.ram || 0}%</span></div><svg viewBox="0 0 100 40" preserveAspectRatio="none">${[10, 20, 30].map(y => `<line x1="0" x2="100" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".1" vector-effect="non-scaling-stroke"/>`).join('')}${spark(HIST.ram, '#64d2ff')}${spark(HIST.cpu, '#ff375f')}</svg></div>` },
  newyear: { w: 340, h: 140, o: {}, html: () => { const n = new Date(), ny = new Date(n.getFullYear() + 1, 0, 1), d = Math.max(0, ny - n), p = [Math.floor(d / 864e5), Math.floor(d / 36e5) % 24, Math.floor(d / 6e4) % 60, Math.floor(d / 1e3) % 60];
    return `<div class="ny"><small>${t('w.until')} ${ny.getFullYear()}</small><div>${p.map((v, i) => `<span><b>${i ? W3P(v) : v}</b><i>${t(['w.d', 'w.h', 'w.m', 'w.s'][i])}</i></span>`).join('')}</div></div>`; } },
  macstocks: { w: 330, h: 200, o: { symbols: 'aapl.us,msft.us,nvda.us,tsla.us' }, f: [['symbols', 'text', 'f.symbols']],
    html: o => f_one(feed('stock', String(o.symbols || '').trim(), 300000), d => `<div class="mst">${d.slice(0, 5).map(c => `<div class="sr"><b>${esc(c.sym.replace(/\.US$/, ''))}</b><span>${c.price.toLocaleString(loc(), { maximumFractionDigits: 2 })}</span><em class="${c.ch >= 0 ? 'up' : 'dn'}">${c.ch >= 0 ? '+' : ''}${c.ch.toFixed(2)}%</em></div>`).join('')}</div>`) },
  lockclock: { w: 520, h: 220, o: {}, html: () => { const d = new Date(), [h, m] = W3HM();
    return `<div class="lk"><small>${esc(d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }))}</small><b>${h}:${m}</b></div>`; } },
  gradclock: { w: 340, h: 180, o: { g: 'sunset' }, f: [['g', 'sel:sunset,ocean,aurora,candy,mono', 'f.gradient']], html: o => { const [h, m] = W3HM();
    return `<div class="gc g-${esc(o.g || 'sunset')}"><b>${h}:${m}</b><small>${esc(new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short' }))}</small></div>`; } }
});

/* ===== 0.15.1 widgets: progress rings for the day/week/month/year, sun arc, world clock list ===== */
Object.assign(EXTRA_TYPES, {
  dayring: { w: 340, h: 170, o: {}, html: () => { const d = new Date(), sod = new Date(d.getFullYear(), d.getMonth(), d.getDate()), day = (d - sod) / 864e5 * 100, wk = (((d.getDay() + 6) % 7) + day / 100) / 7 * 100,
      mo = (d.getDate() - 1 + day / 100) / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() * 100, yr = (d - new Date(d.getFullYear(), 0, 1)) / (new Date(d.getFullYear() + 1, 0, 1) - new Date(d.getFullYear(), 0, 1)) * 100;
    return `<div class="mbat">${macRing(day, '#ff9f0a', 'sun', t('w.pday') + ' ' + day.toFixed(0) + '%')}${macRing(wk, '#30d158', 'clock', t('w.pweek') + ' ' + wk.toFixed(0) + '%')}${macRing(mo, '#64d2ff', 'grid', t('w.pmonth') + ' ' + mo.toFixed(0) + '%')}${macRing(yr, '#bf5af2', 'star', t('w.pyear') + ' ' + yr.toFixed(0) + '%')}</div>`; } },
  sunarc: { w: 320, h: 170, o: { city: 'Copenhagen' }, f: [['city', 'text', 'f.city']], html: o => f_one(feed('sun', String(o.city || 'Copenhagen').trim(), 3600000), d => {
    const mm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; }, r = mm(d.rise), s = mm(d.set), n = new Date(), now = n.getHours() * 60 + n.getMinutes(), k = Math.max(0, Math.min(1, (now - r) / (s - r))), up = now > r && now < s;
    const a = Math.PI * (1 - k), x = 50 + 40 * Math.cos(a), y = 46 - 36 * Math.sin(a);
    return `<div class="sa"><svg viewBox="0 0 100 52"><path d="M10 46 A40 36 0 0 1 90 46" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="2 2"/><line x1="4" x2="96" y1="46" y2="46" stroke="currentColor" stroke-opacity=".3"/>${up ? `<circle cx="${x}" cy="${y}" r="4.5" fill="#ffd60a"/><circle cx="${x}" cy="${y}" r="8" fill="#ffd60a" fill-opacity=".25"/>` : `<circle cx="50" cy="46" r="3" fill="#8e8eff"/>`}</svg>
      <div class="sr2"><span>↑ ${esc(d.rise)}</span><b>${esc(d.city)}</b><span>↓ ${esc(d.set)}</span></div></div>`; }) },
  worldlist: { w: 300, h: 200, o: { zones: 'Europe/Copenhagen\nAmerica/New_York\nAsia/Tokyo\nAustralia/Sydney' }, f: [['zones', 'area', 'f.zones']], html: () => '' }
});
EXTRA_TYPES.worldlist.html = o => { const now = new Date(), here = now.getTimezoneOffset();
  const rows = String(o.zones || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 6).map(z => { try {
    const tm = now.toLocaleTimeString(loc(), { timeZone: z, hour: '2-digit', minute: '2-digit', hour12: h12() }), loc2 = new Date(now.toLocaleString('en-US', { timeZone: z })), diff = Math.round((loc2 - new Date(now.toLocaleString('en-US'))) / 36e5), hr = loc2.getHours();
    return `<div class="wr"><i class="${hr >= 7 && hr < 19 ? 'd' : 'n'}"></i><div><b>${esc(z.split('/').pop().replace(/_/g, ' '))}</b><small>${diff === 0 ? t('w.samezone') : (diff > 0 ? '+' : '') + diff + ' h'}</small></div><span>${tm}</span></div>`; } catch { return ''; } }).join('');
  return `<div class="wl">${rows}</div>`; };

/* ===== 0.15.2: quick toggles on the desktop, big typographic date ===== */
const QT = { s: null, at: 0, busy: false };
const qtState = () => { if (!QT.busy && Date.now() - QT.at > 8000) { QT.busy = true; api.sysGet('sys').then(d => { if (d) QT.s = d; QT.at = Date.now(); QT.busy = false; }).catch(() => { QT.busy = false; QT.at = Date.now(); }); } return QT.s || {}; };
Object.assign(EXTRA_TYPES, {
  qtoggles: { w: 340, h: 130, o: {}, html: (o, w) => { const s = qtState(), tl = (k, ic, lab) => { const st = s[k]; return `<div class="qtg${st === 'On' ? ' on' : st === 'Off' ? '' : ' na'}" data-act="qtg:${w.id}:${k}"><i>${GI(ic, '100%')}</i><small>${lab}</small></div>`; };
    return `<div class="qtw">${tl('wifi', 'wifi', 'Wi-Fi')}${tl('bluetooth', 'bt', 'Bluetooth')}${tl('night', 'moon', t('qs.night'))}<div class="qtg on" data-act="qtg:${w.id}:mute"><i>${GI(S.vol && S.vol.m ? 'mute' : 'vol', '100%')}</i><small>${S.vol ? (S.vol.m ? t('w.muted') : S.vol.v + '%') : '–'}</small></div></div>`; } },
  typodate: { w: 340, h: 200, o: {}, html: () => { const d = new Date();
    return `<div class="typo"><b>${esc(d.toLocaleDateString(loc(), { weekday: 'long' }))}</b><span>${d.getDate()}. ${esc(d.toLocaleDateString(loc(), { month: 'long' }))}</span></div>`; } }
});

/* ===== 0.15.3: countdown to the weekend, workday progress ===== */
Object.assign(EXTRA_TYPES, {
  weekend: { w: 260, h: 140, o: { day: 5, hour: 16 }, f: [['day', 'sel:1,2,3,4,5,6', 'f.wday'], ['hour', 'number', 'f.whour']], html: o => { const n = new Date(), wd = n.getDay();
    if (wd === 0 || wd === 6) return `<div class="in">${big('🎉', 40)}<small>${t('w.itsweekend')}</small></div>`;
    const tgt = new Date(n); tgt.setDate(n.getDate() + ((+o.day || 5) - wd)); tgt.setHours(+o.hour || 16, 0, 0, 0); const d = tgt - n;
    if (d <= 0) return `<div class="in">${big('🎉', 40)}<small>${t('w.itsweekend')}</small></div>`;
    return `<div class="in"><small>${t('w.toweekend')}</small>${big(Math.floor(d / 864e5) ? Math.floor(d / 864e5) + 'd ' + Math.floor(d / 36e5) % 24 + 'h' : Math.floor(d / 36e5) + ':' + W3P(Math.floor(d / 6e4) % 60), 34)}</div>`; } },
  workday: { w: 300, h: 120, o: { from: '08:00', to: '16:00' }, f: [['from', 'text', 'f.from'], ['to', 'text', 'f.to']], html: o => { const n = new Date(), now = n.getHours() * 60 + n.getMinutes(), a = ttMin(String(o.from || '08:00')) ?? 480, b = ttMin(String(o.to || '16:00')) ?? 960, p = Math.max(0, Math.min(100, (now - a) / (b - a) * 100));
    return `<div class="in"><small>${now < a ? t('w.notstarted') : now >= b ? t('w.dayover') : t('w.leftday', { n: Math.floor((b - now) / 60) + ':' + W3P((b - now) % 60) })}</small>${big(p.toFixed(0) + '%', 30)}<i class="bar"><u style="width:${p}%"></u></i></div>`; } }
});

/* ===== 0.15.4: days since ===== */
Object.assign(EXTRA_TYPES, {
  since: { w: 240, h: 140, o: { label: 'Days since we met', date: '2025-06-01' }, f: [['label', 'text', 'f.label'], ['date', 'date', 'f.date']], html: o => { const a = Date.parse(o.date); if (!a) return `<div class="in"><small>${t('w.goalset')}</small></div>`;
    const d = -dayDiff(o.date); return `<div class="in"><small>${esc(o.label || '')}</small>${big(d.toLocaleString(loc()), 40)}<small>${t('w.days')}</small></div>`; } }
});

/* ===== 0.15.7: several countdowns in one list, a focus statement ===== */
Object.assign(EXTRA_TYPES, {
  countlist: { w: 300, h: 200, o: { items: '2026-12-24 Christmas Eve\n2026-12-31 New Year\n2027-02-15 Winter break' }, f: [['items', 'area', 'f.countitems']], html: o => { const now = new Date(); now.setHours(0, 0, 0, 0);
    const rows = String(o.items || '').split('\n').map(l => /^\s*(\d{4}-\d\d-\d\d)\s+(.+)$/.exec(l)).filter(Boolean).map(m => ({ d: Math.round((Date.parse(m[1] + 'T00:00') - now) / 864e5), n: m[2].trim() })).filter(x => x.d >= 0).sort((a, b) => a.d - b.d).slice(0, 6);
    return rows.length ? `<div class="wl">${rows.map(x => `<div class="wr"><div><b>${esc(x.n)}</b></div><span>${x.d === 0 ? t('w.today2') : x.d}</span></div>`).join('')}</div>` : `<div class="in"><small>${t('w.goalset')}</small></div>`; } },
  focus: { w: 420, h: 130, o: { text: 'Finish the essay' }, f: [['text', 'text', 'f.focus']], html: o => `<div class="in"><small>${t('w.focusnow')}</small><b style="font-size:calc(12cqmin*var(--fs));text-align:center;line-height:1.15">${esc(o.text || '')}</b></div>` }
});

/* ===== 0.15.9: next birthday ===== */
Object.assign(EXTRA_TYPES, {
  birthday: { w: 260, h: 140, o: { name: 'My birthday', birth: '2010-06-01' }, f: [['name', 'text', 'f.label'], ['birth', 'date', 'f.birth']], html: o => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(o.birth || ''); if (!m) return `<div class="in"><small>${t('w.goalset')}</small></div>`;
    const now = new Date(); now.setHours(0, 0, 0, 0); let nx = new Date(now.getFullYear(), +m[2] - 1, +m[3]); if (nx < now) nx = new Date(now.getFullYear() + 1, +m[2] - 1, +m[3]); const d = Math.round((nx - now) / 864e5), age = nx.getFullYear() - +m[1];
    return `<div class="in"><small>${esc(o.name || '')}</small>${big(d === 0 ? '🎂' : d, 40)}<small>${d === 0 ? t('w.bdtoday', { n: age }) : t('w.bdin', { n: age })}</small></div>`; } }
});

/* ===== 0.16.2: the Pulse bar as a free widget, and a macOS-style menu bar ===== */

Object.assign(EXTRA_TYPES, {
  pulsebar: { w: 440, h: 40, o: { items: [{ k: 'media' }, { k: 'clock' }], look: 'pulse', hideIdle: false }, html: (o, w) => TYPES.island.html({ ...o, look: 'pulse' }, w) },
  menubar: { w: 1200, h: 28, o: { app: '' }, f: [['app', 'text', 'f.mbapp']], html: o => { const d = new Date(), m = S.media || {}, on = !!(m.title && m.playing), v = S.vol || {};
    const bg = (S.wins || []).some(x => x.vis === false);
    return `<div class="mbg gl"></div><div class="mbar"><span class="ml"><i class="mh mlogo" data-pop="system" aria-label="Widgdows"><img src="assets/icon.png" alt=""></i><b class="mh" data-pop="app">${esc(o.app || S.fgApp || t('mb.desktop'))}</b><span class="mh" data-pop="window">${t('mb.window')}</span><span class="mh" data-pop="go">${t('mb.go')}</span></span>
      ${m.title && on || S.liveKeep > Date.now() && m.title ? `<span class="live${on ? ' on' : ''}" data-pop="live" data-k="live">${S.art ? `<img src="${S.art}" alt="">` : GI('note', '14')}<span>${esc(m.title)}</span><i class="eqs"><u></u><u></u><u></u></i></span>` : ''}
      <span class="mr">${bg ? `<span class="mh" data-pop="bg" aria-label="${t('mb.bg')}">${GI('down', '14')}</span>` : ''}${S.bat ? `<span class="mh" data-pop="batt"><small>${Math.round(S.bat.level * 100)}%</small>${BATT(S.bat.level, S.bat.charging)}</span>` : ''}${v.m ? `<span class="mh" data-pop="cc">${GI('mute', '16')}</span>` : ''}${S.kb ? `<span class="mh" data-act="kb" aria-label="${t('tab.pc.lang')}"><span class="kbl"><i>${esc(S.kb)}</i></span></span>` : ''}<span class="mh" data-act="ov:search" aria-label="${t('mb.search')}">${GI('search', '15')}</span><span class="mh" data-pop="cc" aria-label="${t('qs.title')}">${GI('controls', '16')}</span>
      <span class="mh" data-act="notif">${esc(d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, ''))}&nbsp;<b>${timeStr(d)}</b></span></span></div>`; } }
});
EXTRA_TYPES.pulsebar.s = { bg: '#000000', a: 1, blur: 0, r: 999, c: '#ffffff', shape: 'pill' };

function x3Click(k, id, n, w, touch, act) {
  if (k === 'ball') { BALLS[id] = { t: Date.now(), a: Math.floor(Math.random() * BALL.length) }; touch(); setTimeout(touch, 950); return true; }
  if (k === 'qtg') { if (n === 'mute') { const m = !(S.vol && S.vol.m); if (S.vol) S.vol.m = m; api.audio('mute out ' + (m ? 1 : 0)); touch(); return true; }
    const cur = (QT.s || {})[n]; if (!cur) { api.msOpen(n === 'night' ? 'night' : n === 'wifi' ? 'wifi' : 'bt'); return true; } QT.s = { ...QT.s, [n]: cur === 'On' ? 'Off' : 'On' }; touch(); api.sysSet(n, QT.s[n]).then(d => { if (d) QT.s = d; QT.at = Date.now(); touch(); }); return true; }
  if (k === 'wotd') { WOFF[id] = (WOFF[id] || 0) + 1; touch(); return true; }
  if (k === 'hab') { const day = String(act || '').split(':')[3] || '', hb = habLines(w.o)[+n]; if (!hb || !/^\d{4}-\d\d-\d\d$/.test(day)) return true;
    const done = w.o.done || (w.o.done = {}), set = new Set(done[hb] || []); set.has(day) ? set.delete(day) : set.add(day);
    done[hb] = [...set].filter(d => Date.now() - Date.parse(d) < 40 * 864e5); touch(); save(); return true; }
  return false;
}
