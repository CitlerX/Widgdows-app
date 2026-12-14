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
const dk = d => d.toISOString().slice(0, 10);
const habLines = o => String(o.habits || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 6);

Object.assign(EXTRA_TYPES, {
  flip: { w: 300, h: 150, o: { sec: false }, f: [['sec', 'bool', 'f.seconds']], html: o => { const [h, m, s] = W3HM();
    return `<div class="flip">${[h, m, ...(o.sec ? [s] : [])].map(v => `<div class="fc"><span>${v}</span></div>`).join('')}</div>`; } },
  wordclock: { w: 300, h: 280, o: {}, html: () => { const on = new Set(); wcWords(new Date()).forEach(k => { const [r, c, l] = WC_W[k]; for (let i = 0; i < l; i++) on.add(r * 11 + c + i); });
    return `<div class="wcl">${WC_ROWS.map((row, r) => [...row].map((ch, c) => `<i class="${on.has(r * 11 + c) ? 'on' : ''}">${ch}</i>`).join('')).join('')}</div>`; } },
  ledclock: { w: 320, h: 120, o: {}, html: () => { const [h, m] = W3HM(); return `<div class="in">${ledHtml(h + ':' + m)}</div>`; } },
  tearcal: { w: 180, h: 200, o: {}, html: () => { const d = new Date();
    return `<div class="tear"><div class="th">${esc(d.toLocaleDateString(loc(), { month: 'long' }))}</div><b>${d.getDate()}</b><small>${esc(d.toLocaleDateString(loc(), { weekday: 'long' }))}</small></div>`; } },
  rings: { w: 220, h: 220, o: {}, html: () => { const g = feed('gpu', '', 2000), gu = g && !g.error ? g.util : 0;
    return `<div class="rgs"><svg viewBox="0 0 100 100">${arc(42, S.cpu, '#ff375f')}${arc(31, S.ram, '#a6ff00')}${arc(20, gu, '#00d4ff')}</svg><div class="rl"><span style="color:#ff375f">CPU ${S.cpu || 0}%</span><span style="color:#a6ff00">RAM ${S.ram || 0}%</span><span style="color:#00d4ff">GPU ${gu}%</span></div></div>`; } },
  habit: { w: 300, h: 180, o: { habits: 'Workout\nRead\nNo sugar', done: {} }, f: [['habits', 'area', 'f.habits']],
    html: (o, w) => { const hs = habLines(o); if (!hs.length) return `<div class="in"><small>${t('w.todoempty')}</small></div>`; const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
      return `<div class="hab"><div class="hr hh"><span></span>${days.map(d => `<small>${esc(d.toLocaleDateString(loc(), { weekday: 'narrow' }))}</small>`).join('')}</div>${hs.map((hb, i) => { const set = new Set(((o.done || {})[hb]) || []);
        return `<div class="hr"><span>${esc(hb)}</span>${days.map((d, j) => `<i class="${set.has(dk(d)) ? 'on' : ''}${j === 6 ? ' td' : ''}" data-act="hab:${w.id}:${i}:${dk(d)}"></i>`).join('')}</div>`; }).join('')}</div>`; } },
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

function x3Click(k, id, n, w, touch, act) {
  if (k === 'ball') { BALLS[id] = { t: Date.now(), a: Math.floor(Math.random() * BALL.length) }; touch(); setTimeout(touch, 950); return true; }
  if (k === 'wotd') { WOFF[id] = (WOFF[id] || 0) + 1; touch(); return true; }
  if (k === 'hab') { const day = String(act || '').split(':')[3] || '', hb = habLines(w.o)[+n]; if (!hb || !/^\d{4}-\d\d-\d\d$/.test(day)) return true;
    const done = w.o.done || (w.o.done = {}), set = new Set(done[hb] || []); set.has(day) ? set.delete(day) : set.add(day);
    done[hb] = [...set].filter(d => Date.now() - Date.parse(d) < 40 * 864e5); touch(); save(); return true; }
  return false;
}
