// node test/calc.test.js
const assert = require('assert'), calc = require('../calc.js');
for (const [q, v] of [['12*4', 48], ['2+3*4', 14], ['(3+4)^2', 49], ['2^3^2', 512], ['10/4', 2.5], ['1,5+1', 2.5], ['-3+5', 2], ['50%*200', 100], ['0.1+0.2', 0.3], ['6 x 7', 42]]) assert.strictEqual(calc(q), v, q);
for (const q of ['', 'abc', '12', '1+', '(1+2', '1/0', 'alert(1)', '2**']) assert.strictEqual(calc(q), null, q);
console.log('calc ok');
