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
