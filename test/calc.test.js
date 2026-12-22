// node test/calc.test.js
const assert = require('assert'), calc = require('../calc.js');
for (const [q, v] of [['12*4', 48], ['2+3*4', 14], ['(3+4)^2', 49], ['2^3^2', 512], ['10/4', 2.5], ['1,5+1', 2.5], ['-3+5', 2], ['50%*200', 100], ['0.1+0.2', 0.3], ['6 x 7', 42]]) assert.strictEqual(calc(q), v, q);
for (const q of ['', 'abc', '12', '1+', '(1+2', '1/0', 'alert(1)', '2**']) assert.strictEqual(calc(q), null, q);
const { dayKey, dayDiff } = calc; // around midnight, in the user's own time zone
assert.strictEqual(dayKey(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
for (const [h, m] of [[0, 30], [12, 0], [23, 59]]) { const now = new Date(2026, 11, 22, h, m); assert.deepStrictEqual(['2026-12-22', '2026-12-24', '2026-12-20', ''].map(d => dayDiff(d, now)), [0, 2, -2, 0]); }
console.log('calc ok');
