// node test/calc.test.js
const assert = require('assert'), calc = require('../calc.js');
for (const [q, v] of [['12*4', 48], ['2+3*4', 14], ['(3+4)^2', 49], ['2^3^2', 512], ['10/4', 2.5], ['1,5+1', 2.5], ['-3+5', 2], ['50%*200', 100], ['0.1+0.2', 0.3], ['6 x 7', 42]]) assert.strictEqual(calc(q), v, q);
for (const q of ['', 'abc', '12', '1+', '(1+2', '1/0', 'alert(1)', '2**']) assert.strictEqual(calc(q), null, q);
const { dayKey, dayDiff } = calc; // around midnight, in the user's own time zone
assert.strictEqual(dayKey(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
for (const [h, m] of [[0, 30], [12, 0], [23, 59]]) { const now = new Date(2026, 11, 22, h, m); assert.deepStrictEqual(['2026-12-22', '2026-12-24', '2026-12-20', ''].map(d => dayDiff(d, now)), [0, 2, -2, 0]); }
// languages: Danish is complete, and no translation loses a {placeholder}
const loc = l => JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../locales', l + '.json'), 'utf8')), en = loc('en'), ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
assert.deepStrictEqual(Object.keys(en).filter(k => !(k in loc('da'))), []);
for (const l of ['da', 'de', 'es', 'sv']) for (const [k, v] of Object.entries(loc(l))) if (k in en) assert.strictEqual(ph(v), ph(en[k]), l + ' ' + k);
console.log('calc ok');
