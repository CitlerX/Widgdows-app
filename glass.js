/* Liquid Glass: the material every Widgdows surface is made of. The browser can blur what is behind an element but not bend it,
   so each piece of glass gets its own lens: an SVG filter whose displacement map is a rounded, convex rim. Loaded before the page's own script. */
const LG = (() => {
  const NS = 'http://www.w3.org/2000/svg', PAD = 40, root = document.documentElement.style; // PAD: how far the picture behind reaches past the glass (see glass.css)
  let defs = null, n = 0, img = null, W = innerWidth, H = innerHeight, tiny = null, sheets = [];
  const box = () => { if (!defs) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('width', 0); s.setAttribute('height', 0); s.setAttribute('aria-hidden', 'true'); s.style.position = 'absolute'; defs = s.appendChild(document.createElementNS(NS, 'defs')); document.body.appendChild(s); } return defs; };
  // red = how far to look sideways, green = up/down, 128 = straight through. Strongest at the edge, nothing past the rim (width b)
  function map(w, h, r, b) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h), p = d.data, hx = w / 2, hy = h / 2; r = Math.min(Math.max(r, b), hx, hy);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const px = x + .5 - hx, py = y + .5 - hy, qx = Math.abs(px) - hx + r, qy = Math.abs(py) - hy + r, l = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)), t = (r - l - Math.min(Math.max(qx, qy), 0)) / b;
      let nx = 0, ny = 0;
      if (t < 1) { const m = (1 - Math.max(t, 0)) ** 2.4; if (qx > 0 && qy > 0) { nx = qx / l * m; ny = qy / l * m; } else if (qx > qy) nx = m; else ny = m; }
      p[i] = 128 - Math.sign(px) * nx * 127; p[i + 1] = 128 - Math.sign(py) * ny * 127; p[i + 2] = 128; p[i + 3] = 255;
    }
    g.putImageData(d, 0, 0); return c.toDataURL();
  }
  // gives el its lens as --lens
  function lens(el, w, h, r) {
    w = Math.round(w); h = Math.round(h); if (w < 4 || h < 4) return;
    const b = Math.round(Math.min(34, Math.min(w, h) * .32)), k = [w, h, r].join(); if (el._lk === k) return; el._lk = k;
    if (el._lens) el._lens.remove(); [...box().children].forEach(f => { if (!f._el.isConnected) f.remove(); });
    const f = document.createElementNS(NS, 'filter'), id = 'lg' + (++n), s = b * 3; f._el = el; el._lens = f; f.id = id;
    for (const [a, v] of Object.entries({ filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: w + 2 * PAD, height: h + 2 * PAD, 'color-interpolation-filters': 'sRGB' })) f.setAttribute(a, v);
    const ch = (i, m, k2) => `<feDisplacementMap in="SourceGraphic" in2="m" scale="${(s * k2).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${m} 0 0 0 1 0" result="c${i}"/>`; // red, green and blue bend a little differently, like in real glass
    f.innerHTML = `<feFlood flood-color="#808080" result="f"/><feImage href="${map(w, h, r, b)}" x="${PAD}" y="${PAD}" width="${w}" height="${h}" preserveAspectRatio="none" result="i"/><feMerge result="m"><feMergeNode in="f"/><feMergeNode in="i"/></feMerge>`
      + ch(0, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0', .9) + ch(1, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0', 1) + ch(2, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0', 1.1) + '<feBlend in="c0" in2="c1" mode="screen"/><feBlend in2="c2" mode="screen"/>';
    defs.appendChild(f); el.style.setProperty('--lens', `url(#${id})`);
  }
  const radius = el => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  // menus over other apps: a sheet of glass right under the menu, showing the screen as it was when the menu opened
  function pop(el) { const g = sheet(el); el.classList.add('lgp'); return shoot(g); }
  function sheet(el) {
    const g = document.createElement('div'); g.className = 'lgb'; el.before(g);
    new ResizeObserver((_, ro) => { if (!el.isConnected) { g.remove(); ro.disconnect(); } else place(); }).observe(el);
    const place = () => {
      const r = radius(el), w = el.offsetWidth, h = el.offsetHeight; g.style.display = w ? '' : 'none'; if (!w) return;
      Object.assign(g.style, { left: el.offsetLeft + 'px', top: el.offsetTop + 'px', width: w + 'px', height: h + 'px', borderRadius: r + 'px', zIndex: getComputedStyle(el).zIndex });
      g.style.setProperty('--gx', -el.offsetLeft + 'px'); g.style.setProperty('--gy', -el.offsetTop + 'px'); g.style.setProperty('--lr', r + 'px'); lens(g, w, h, r);
    };
    g._place = place; return g;
  }
  // panels in an app window: the same wallpaper as the window's background (.lgw::before in glass.css), bent at the rim
  const panel = (...els) => { els.forEach(el => { const g = sheet(el); g.classList.add('lgs'); el.classList.add('glp'); el.style.backdropFilter = 'none'; sheets.push(g); }); backs(); addEventListener('resize', () => { backs(); sheets.forEach(g => g._place()); }); };
  function backs() { const w = innerWidth + 60, h = innerHeight + 60, k = img && Math.max(w / img.naturalWidth, h / img.naturalHeight);
    sheets.forEach(g => { g.classList.toggle('on', !!img); if (img) for (const [p, v] of [['--wpw', img.naturalWidth * k], ['--wph', img.naturalHeight * k], ['--wpx', (innerWidth - img.naturalWidth * k) / 2], ['--wpy', (innerHeight - img.naturalHeight * k) / 2]]) g.style.setProperty(p, v + 'px'); }); }
  async function shoot(g) {
    g.classList.remove('on', 'shot'); g.style.removeProperty('--wp'); const s = api.behind ? await api.behind().catch(() => null) : null, light = document.body.matches('.th-light,[data-th=light]');
    if (s) { for (const [k, v] of [['--wp', `url("${s.u}")`], ['--wpw', s.w + 'px'], ['--wph', s.h + 'px'], ['--wpx', -s.x + 'px'], ['--wpy', -s.y + 'px']]) g.style.setProperty(k, v);
      const i = new Image(); i.src = s.u; await i.decode().catch(() => {}); if (i.naturalWidth) g.style.setProperty('--dim', veil(under(i, s, g), light)); }
    else g.style.setProperty('--dim', veil(lum(g.offsetLeft, g.offsetTop, g.offsetWidth, g.offsetHeight), light));
    g.classList.add('on'); g.classList.toggle('shot', !!s || !!img); return g;
  }
  function under(i, s, g) { // how bright the picture is under this menu
    const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'), k = i.naturalWidth / s.w; x.drawImage(i, (g.offsetLeft + s.x) * k, (g.offsetTop + s.y) * k, Math.max(8, g.offsetWidth * k), Math.max(8, g.offsetHeight * k), 0, 0, 8, 8);
    const p = x.getImageData(0, 0, 8, 8).data; let t = 0, n = 0; for (let o = 0; o < p.length; o += 4) if (p[o + 3]) { t += p[o] * .3 + p[o + 1] * .59 + p[o + 2] * .11; n++; } return n ? t / n / 255 : 0;
  }
  // the wallpaper, placed like Windows places it ("Fill"), and a tiny copy to know how bright it is under a widget
  function fit() {
    if (!img) { tiny = null; return; } const k = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k, x = (W - w) / 2, y = (H - h) / 2;
    root.setProperty('--wpw', w + 'px'); root.setProperty('--wph', h + 'px'); root.setProperty('--wpx', x + 'px'); root.setProperty('--wpy', y + 'px');
    const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); g.drawImage(img, x / W * 64, y / H * 36, w / W * 64, h / H * 36); tiny = g.getImageData(0, 0, 64, 36).data;
    const l = []; for (let o = 0; o < tiny.length; o += 4) l.push(tiny[o] * .3 + tiny[o + 1] * .59 + tiny[o + 2] * .11); l.sort((a, b) => a - b); // app windows: dim a bright wallpaper until white text is readable on it
    root.setProperty('--lgd', Math.max(.4, Math.min(.75, .42 * 255 / (l[Math.floor(l.length * .9)] || 1))).toFixed(2));
  }
  async function wall(u) { const i = new Image(); if (u) { i.src = u; await i.decode().catch(() => {}); } img = i.naturalWidth ? i : null; fit(); backs(); }
  function size(w, h) { if (w === W && h === H) return; W = w; H = h; fit(); }
  function lum(x, y, w, h) { // 0 = black, 1 = white
    if (!tiny) return 0; const cl = (v, m) => Math.max(0, Math.min(m, v)), x0 = cl(Math.floor(x / W * 64), 63), x1 = cl(Math.ceil((x + w) / W * 64), 64), y0 = cl(Math.floor(y / H * 36), 35), y1 = cl(Math.ceil((y + h) / H * 36), 36); let s = 0, c = 0;
    for (let j = y0; j < Math.max(y1, y0 + 1); j++) for (let i = x0; i < Math.max(x1, x0 + 1); i++, c++) { const o = (j * 64 + i) * 4; s += tiny[o] * .3 + tiny[o + 1] * .59 + tiny[o + 2] * .11; }
    return s / c / 255;
  }
  // a veil between the wallpaper and the text, only as strong as this spot needs
  const veil = (l, dark) => dark ? `rgba(255,255,255,${Math.max(0, Math.min(.62, (.8 - l) * .8)).toFixed(2)})` : `rgba(10,8,14,${Math.max(0, Math.min(.58, (l - .22) * .85)).toFixed(2)})`;
  return { lens, panel, pop, shoot, wall, size, lum, veil };
})();
