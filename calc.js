/* Sums for Search ("12*4", "(3+4)^2", "15%"): a small parser, so no eval() is needed. Returns a number or null. */
function calc(s) {
  s = String(s || '').replace(/,/g, '.').replace(/\s+/g, '').replace(/[x×]/g, '*').replace(/÷/g, '/');
  if (!/^[\d.+\-*/^%()]+$/.test(s) || !/\d/.test(s) || !/[+\-*/^%]/.test(s)) return null;
  let i = 0;
  const num = () => { const m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
  const atom = () => {
    if (s[i] === '-') { i++; return -atom(); }
    if (s[i] === '+') { i++; return atom(); }
    let v; if (s[i] === '(') { i++; v = add(); if (s[i] !== ')') throw 0; i++; } else v = num();
    while (s[i] === '%') { i++; v /= 100; }
    return v;
  };
  const pow = () => { const b = atom(); if (s[i] === '^') { i++; return Math.pow(b, pow()); } return b; };
  const mul = () => { let v = pow(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], r = pow(); v = o === '*' ? v * r : v / r; } return v; };
  const add = () => { let v = mul(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], r = mul(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = add(); return i === s.length && Number.isFinite(v) ? +v.toPrecision(12) : null; } catch { return null; }
}
/* Dates as the user's own calendar sees them (new Date('2026-01-01') and toISOString() are UTC, a day off around midnight) */
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayDiff = (date, now = new Date()) => Math.round((new Date(String(date).slice(0, 10) + 'T00:00') - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) || 0; // whole days from today to "yyyy-mm-dd"
if (typeof module !== 'undefined') module.exports = Object.assign(calc, { dayKey, dayDiff });
