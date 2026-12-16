/* ===== 0.18: a face with dot-matrix eyes that blink and follow the pointer, and a canvas you program yourself ===== */
const FACE_EYE = (cx, cy) => { let d = ''; for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { if ((r === 0 || r === 5) && (c === 0 || c === 5)) continue; d += `<circle cx="${cx + c * 3.4}" cy="${cy + r * 3.4}" r="1.35"/>`; } return d; };
const FACE_BG = (() => { let d = ''; for (let y = 6; y < 100; y += 5) for (let x = 6; x < 100; x += 5) if ((x - 50) ** 2 + (y - 50) ** 2 < 44 ** 2) d += `<circle cx="${x}" cy="${y}" r=".55"/>`; return d; })();
const CANVAS_DEMO = `// Your canvas. render() runs about 60 times a second.
// frame: { width, height, time (seconds), frame, theme: { color, background } }
function render(ctx, frame) {
  const { width, height, time, theme } = frame;
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2, cy = height / 2, R = Math.min(width, height) * 0.38;
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, len = 4 + 6 * (1 + Math.sin(time * 3 + i / 3));
    ctx.strokeStyle = i % 10 ? theme.color : '#ff453a';
    ctx.globalAlpha = 0.35 + 0.65 * (1 + Math.sin(time * 2 + i / 5)) / 2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    ctx.lineTo(cx + Math.cos(a) * (R + len), cy + Math.sin(a) * (R + len)); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.fillStyle = theme.color; ctx.textAlign = 'center'; ctx.font = (R * 0.45 | 0) + 'px Segoe UI, system-ui';
  ctx.fillText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), cx, cy + R * 0.16);
}`;
Object.assign(EXTRA_TYPES, {
  face: { w: 220, h: 220, o: { cheeks: true }, f: [['cheeks', 'bool', 'f.cheeks']], html: o => `<svg class="face" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" class="fr"/><g class="fbg">${FACE_BG}</g>
      <g class="flook"><g class="feye">${FACE_EYE(21, 30)}</g><g class="feye">${FACE_EYE(62, 30)}</g></g>
      ${o.cheeks !== false ? '<g class="fch"><circle cx="20" cy="58" r="2.2"/><circle cx="25" cy="58" r="2.2"/><circle cx="75" cy="58" r="2.2"/><circle cx="80" cy="58" r="2.2"/></g>' : ''}
      <g class="fm"><circle cx="45.5" cy="70" r="1.6"/><circle cx="50" cy="71.5" r="1.6"/><circle cx="54.5" cy="70" r="1.6"/></g></svg>` },
  canvas: { w: 260, h: 260, o: { code: CANVAS_DEMO }, f: [['code', 'js', 'f.code']], html: o => `<iframe class="cvf" sandbox="allow-scripts" src="canvas.html" data-code="${esc(o.code || '')}" title="canvas" tabindex="-1"></iframe>` }
});
EXTRA_TYPES.face.s = { bg: '#120608', a: 0.92, r: 999, c: '#ffffff', shape: 'circle' };
EXTRA_TYPES.canvas.s = { bg: '#0b0b0d', a: 0.9, r: 26, c: '#ffffff', shape: 'rect' };

/* Watch face you can take apart: each part (case, dial, hands, glass) is its own layer; swap parts in the editor,
   hover to see it come apart in 3D */
const WCH_C = { red: '#ff453a', orange: '#ff9f0a', mint: '#63e6be', blue: '#0a84ff', white: '#f5f5f7' };
function watchHtml(o) {
  const d = new Date(), h = d.getHours() % 12, m = d.getMinutes(), sec = d.getSeconds(), ac = WCH_C[o.accent] || WCH_C.red;
  const tick = [...Array(60)].map((_, i) => { const a = i * Math.PI / 30, big = i % 5 === 0;
    if (o.dial === 'none' && !big) return ''; if (o.dial === 'numbers' && big) return `<text x="${50 + Math.sin(a) * 37}" y="${53.5 - Math.cos(a) * 37}">${i / 5 || 12}</text>`;
    return `<circle cx="${50 + Math.sin(a) * 42}" cy="${50 - Math.cos(a) * 42}" r="${big ? 1.6 : .7}"/>`; }).join('');
  const hand = (deg, len, wd, col) => `<line x1="50" y1="${o.hands === 'sport' ? 50 : 56}" x2="50" y2="${50 - len}" stroke="${col}" stroke-width="${wd}" stroke-linecap="round" transform="rotate(${deg} 50 50)"/>`;
  const L = (k, inner) => `<svg class="ly ${k}" viewBox="0 0 100 100">${inner}</svg>`;
  return `<div class="wch">${L('lc', '<circle cx="50" cy="50" r="49" class="cs"/>')}${L('ld', `<circle cx="50" cy="50" r="46" class="dl"/><g class="tk">${tick}</g>${o.date !== false ? `<rect x="64" y="45" width="15" height="10" rx="2" fill="${ac}"/><text class="dt" x="71.5" y="52.6">${d.getDate()}</text>` : ''}`)}${L('lh',
    hand(h * 30 + m / 2, 24, o.hands === 'sport' ? 5 : 3.4, 'currentColor') + hand(m * 6, 36, o.hands === 'sport' ? 4 : 2.4, 'currentColor') + (o.secs !== false ? hand(sec * 6, 40, 1, ac) : '') + `<circle cx="50" cy="50" r="2.4" fill="${ac}"/>`)}${L('lg', '<circle cx="50" cy="50" r="46" class="gl"/>')}</div>`;
}
EXTRA_TYPES.watch = { w: 220, h: 220, o: { dial: 'dots', hands: 'classic', accent: 'red', secs: true, date: true },
  f: [['dial', 'sel:dots,numbers,none', 'f.dial'], ['hands', 'sel:classic,sport', 'f.hands'], ['accent', 'sel:red,orange,mint,blue,white', 'f.accent'], ['secs', 'bool', 'f.secs'], ['date', 'bool', 'f.date']], html: watchHtml };
EXTRA_TYPES.watch.s = { bg: '#0b0b0d', a: 0.92, r: 999, c: '#ffffff', shape: 'circle' };
