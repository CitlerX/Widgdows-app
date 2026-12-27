/* Shared by every Widgdows window: the glass, the accent colour, and patch(), which changes only what differs when something is drawn again.
   Glass is a picture of the wallpaper that is blurred ONCE and kept small, so moving, opening and redrawing things on it costs nothing. */
const LG = (() => {
  const root = document.documentElement.style, BLUR = 30, K = 4; // K: the blurred copy is a quarter of the size
  let img = null, W = innerWidth, H = innerHeight, tiny = null;
  // draws a cut of picture i (in screen px: where it lies and how big it is) blurred, as a small jpeg
  function bake(i, x, y, w, h, bw, bh) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), m = BLUR * 2; c.width = Math.max(1, Math.round(bw / K)); c.height = Math.max(1, Math.round(bh / K));
    g.filter = `blur(${BLUR / K}px) saturate(1.7)`; g.drawImage(i, (x - m) / K, (y - m) / K, (w + 2 * m) / K, (h + 2 * m) / K); // a little bigger, or the edges fade out
    return c.toDataURL('image/jpeg', .85);
  }
  const place = () => { const k = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k; return [(W - w) / 2, (H - h) / 2, w, h]; }; // like Windows' own "Fill"
  function fit() {
    root.setProperty('--sw', W + 'px'); root.setProperty('--sh2', H + 'px');
    if (!img) { tiny = null; root.setProperty('--wpb', 'none'); return; }
    const [x, y, w, h] = place(), c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, x / W * 64, y / H * 36, w / W * 64, h / H * 36); tiny = g.getImageData(0, 0, 64, 36).data; if (acc === 'auto') accent();
    root.setProperty('--wpb', `url("${bake(img, x, y, w, h, W, H)}")`);
  }
  async function wall(u) { const i = new Image(); if (u) { i.src = u; await i.decode().catch(() => {}); } img = i.naturalWidth ? i : null; fit(); }
  function size(w, h) { if (w === W && h === H) return; W = w; H = h; fit(); }
  function lum(x, y, w, h) { // how bright the wallpaper is there: 0 = black, 1 = white
    if (!tiny) return 0; const cl = (v, m) => Math.max(0, Math.min(m, v)), x0 = cl(Math.floor(x / W * 64), 63), x1 = cl(Math.ceil((x + w) / W * 64), 64), y0 = cl(Math.floor(y / H * 36), 35), y1 = cl(Math.ceil((y + h) / H * 36), 36); let s = 0, c = 0;
    for (let j = y0; j < Math.max(y1, y0 + 1); j++) for (let i = x0; i < Math.max(x1, x0 + 1); i++, c++) { const o = (j * 64 + i) * 4; s += tiny[o] * .3 + tiny[o + 1] * .59 + tiny[o + 2] * .11; }
    return s / c / 255;
  }
  // lines a piece of glass up with the wallpaper. ox/oy: where the page itself lies on the screen
  const line = (el, x, y) => { el.style.setProperty('--gx', -x + 'px'); el.style.setProperty('--gy', -y + 'px'); };
  /* glass over another app's window: one picture of the screen without us in it (IPC 'behind', Windows only), cut to this element. */
  async function shoot(el) {
    const s = api.behind ? await api.behind().catch(() => null) : null; if (!s || !el.isConnected) return;
    const i = new Image(); i.src = s.u; await i.decode().catch(() => {}); if (!i.naturalWidth || !el.isConnected || !el.offsetWidth) return;
    el.style.setProperty('--bh', `url("${bake(i, -s.x - el.offsetLeft, -s.y - el.offsetTop, s.w, s.h, el.offsetWidth, el.offsetHeight)}")`); el.classList.add('shot');
  }
  const ACC = { blue: ['#0a84ff', '#0a6cff'], graphite: ['#8e8e93', '#77777c'], burgundy: ['#c2283f', '#a81f35'], green: ['#2fb350', '#28963f'], orange: ['#f08a1c', '#dd7500'], purple: ['#a05ae6', '#8a3fd6'] };
  let acc = 'auto'; const light = matchMedia('(prefers-color-scheme: light)');
  function fromWall() { // the strongest hue in the wallpaper, always in a strength that white text can be read on. A grey wallpaper gives blue
    if (!tiny) return null; const bins = Array(24).fill(0); let sum = 0;
    for (let i = 0; i < tiny.length; i += 4) { const r = tiny[i], g = tiny[i + 1], b = tiny[i + 2], M = Math.max(r, g, b), d = M - Math.min(r, g, b); if (d < 12) continue; const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4, v = d * d / 255 / 255; bins[Math.floor(h * 4) % 24] += v; sum += v; }
    if (sum < tiny.length / 4 * .002) return null; let best = 0, at = 0; bins.forEach((v, i) => { const s = v + (bins[(i + 1) % 24] + bins[(i + 23) % 24]) / 2; if (s > best) { best = s; at = i; } });
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), h = at * 15 + 7.5; let l = light.matches ? 46 : 56;
    for (;; l -= 2) { c.fillStyle = `hsl(${h} 78% ${l}%)`; c.fillRect(0, 0, 1, 1); const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); if (1.05 / (.2126 * r + .7152 * g + .0722 * b + .05) >= 3.6 || l < 20) return `hsl(${h} 78% ${l}%)`; }
  }
  function accent(k) { if (arguments.length) acc = ACC[k] ? k : 'auto'; root.setProperty('--acc', acc === 'auto' && fromWall() || (ACC[acc] || ACC.blue)[light.matches ? 1 : 0]); }
  light.addEventListener('change', () => accent());
  return { wall, size, lum, line, shoot, accent, ACC, light: () => light.matches };
})();
/* Draws html into el by changing only what is different, so pictures don't reload, scroll positions stay and running animations go on.
   What code has set on an element since (a transform, a class) stays too: attributes are compared with the html they came from. */
const patch = (() => {
  const box = document.createElement('template'), key = n => n.nodeType === 1 ? n.getAttribute('data-k') : null;
  const src = n => n._src || (n._src = Object.fromEntries([...n.attributes].map(a => [a.name, a.value])));
  const adopt = n => { if (n.nodeType === 1) { src(n); n.childNodes.forEach(adopt); } return n; };
  function same(a, b) { return a.nodeType === b.nodeType && a.nodeName === b.nodeName && key(a) === key(b) && a.nodeName !== 'IFRAME'; }
  function attrs(o, n) {
    const was = src(o), now = {}; for (const a of n.attributes) { now[a.name] = a.value; if (was[a.name] !== a.value) { if (a.name === 'class') classes(o, was.class, a.value); else if (a.name === 'style') styles(o, was.style, a.value); else o.setAttribute(a.name, a.value); if (a.name === 'value' && document.activeElement !== o) o.value = a.value; } }
    for (const k in was) if (!(k in now)) { if (k === 'class') classes(o, was.class, ''); else if (k === 'style') styles(o, was.style, ''); else o.removeAttribute(k); }
    if (o.nodeName === 'INPUT' && 'checked' in now !== o.checked) o.checked = 'checked' in now;
    o._src = now;
  }
  const words = s => (s || '').split(/\s+/).filter(Boolean);
  function classes(o, was, now) { const a = words(was), b = words(now); o.classList.remove(...a.filter(x => !b.includes(x))); o.classList.add(...b.filter(x => !a.includes(x))); }
  const probe = document.createElement('i');
  function styles(o, was, now) { probe.style.cssText = was || ''; const old = [...probe.style]; probe.style.cssText = now; const nw = [...probe.style]; old.forEach(p => { if (!nw.includes(p)) o.style.removeProperty(p); }); nw.forEach(p => o.style.setProperty(p, probe.style.getPropertyValue(p), probe.style.getPropertyPriority(p))); }
  function kids(o, n) {
    const keyed = new Map(); o.childNodes.forEach(c => { const k = key(c); if (k) keyed.set(k, c); });
    let at = o.firstChild;
    for (const b of [...n.childNodes]) {
      const k = key(b); let a = k ? keyed.get(k) : at && !key(at) ? at : null;
      if (a && k && a !== at) o.insertBefore(a, at);
      if (a && (same(a, b) || a.isEqualNode(b))) { keyed.delete(k); if (a === at) at = at.nextSibling; one(a, b); }
      else { const c = adopt(b); if (a) { keyed.delete(k); if (a === at) at = at.nextSibling; a.replaceWith(c); } else o.insertBefore(c, at); }
    }
    while (at) { const x = at.nextSibling; at.remove(); at = x; }
  }
  function one(a, b) { if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; } if (a.nodeName === 'IFRAME') return; attrs(a, b); kids(a, b); }
  return (el, html) => { box.innerHTML = html; kids(el, box.content); };
})();
