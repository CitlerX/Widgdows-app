/* Live data for widgets (Discord, crypto, news, ...). Everything is fetched here in the main process; the renderer asks with api.feed(kind, arg).
   Only keyless public services are used, except Discord which needs the user's own bot token (kept encrypted with Windows' own secure storage). */
const { clipboard } = require('electron');
module.exports = function register({ ipcMain, net, safeStorage, app, fs, path }) {
  const cache = new Map(), enc = encodeURIComponent;
  const TTL = { crypto: 45e3, hn: 3e5, reddit: 3e5, github: 3e5, rss: 3e5, fx: 36e5, sun: 36e5, aqi: 6e5, ping: 4e3, quake: 3e5, iss: 4e3, discord: 8e3, clip: 0, clipset: 0 };
  const fail = s => { const e = new Error('http ' + s); e.status = s; return e; };
  const get = async (u, h) => { const r = await net.fetch(u, { headers: { 'User-Agent': 'Widgdows/1.0 (+https://github.com/CitlerX/Widgdows-app)', ...h } }); if (!r.ok) throw fail(r.status); return r; };
  const getJSON = async (u, h) => (await get(u, h)).json();
  const geoCache = new Map();
  const geo = async city => { const k = String(city).toLowerCase().trim(); if (geoCache.has(k)) return geoCache.get(k);
    const g = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + enc(city)); const p = g.results && g.results[0]; if (!p) throw fail(404); geoCache.set(k, p); return p; };
  const dec = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&(#\d+|#x[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e.toLowerCase()] || (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : m)).replace(/\s+/g, ' ').trim();

  /* --- clipboard history (kept in memory only, and only while a clipboard widget exists) --- */
  let clipHist = [], clipTimer = null, clipLast = '';
  const clipStart = () => { if (clipTimer) return; clipTimer = setInterval(() => { try { const x = clipboard.readText(); if (x && x !== clipLast && x.length < 600 && x.trim()) { clipLast = x; clipHist = [x, ...clipHist.filter(v => v !== x)].slice(0, 12); } } catch {} }, 1500); clipTimer.unref && clipTimer.unref(); };

  /* --- Discord: the user's own bot token (Developer Portal) + channel ids; read-only --- */
  const dcFile = () => path.join(app.getPath('userData'), 'discord.bin'); let dcTok = null;
  const dcToken = () => { if (!dcTok) { try { dcTok = safeStorage.decryptString(fs.readFileSync(dcFile())); } catch {} } return dcTok; };
  const dcApi = (p, tok) => getJSON('https://discord.com/api/v10' + p, { Authorization: 'Bot ' + tok });
  const chNames = new Map(), avCache = new Map();
  const avatar = async (uid, av) => { if (!av) return null; const k = uid + av, c = avCache.get(k); if (c) return c;
    try { const r = await get(`https://cdn.discordapp.com/avatars/${uid}/${av}.png?size=64`); const u = 'data:image/png;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64'); avCache.set(k, u); return u; } catch { return null; } };
  const dcText = m => { let s = String(m.content || '').replace(/<@!?(\d+)>/g, (_, id) => '@' + (((m.mentions || []).find(u => u.id === id) || {}).username || 'user')).replace(/<#\d+>/g, '#channel').replace(/<@&\d+>/g, '@role').replace(/<a?:(\w+):\d+>/g, ':$1:');
    if (!s.trim()) s = (m.attachments && m.attachments.length) ? '[' + m.attachments.length + ' attachment' + (m.attachments.length > 1 ? 's' : '') + ']' : (m.embeds && m.embeds.length ? (m.embeds[0].title || '[embed]') : ''); return s.slice(0, 300); };
  ipcMain.handle('discord-status', () => ({ has: !!dcToken() }));
  ipcMain.handle('discord-token', async (_, tok) => {
    tok = String(tok || '').trim().replace(/^Bot\s+/i, '');
    if (!tok) { try { fs.unlinkSync(dcFile()); } catch {} dcTok = null; for (const k of [...cache.keys()]) if (k.startsWith('discord|')) cache.delete(k); return { ok: true, cleared: true }; }
    if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'secure' };
    try { const me = await dcApi('/users/@me', tok); fs.writeFileSync(dcFile(), safeStorage.encryptString(tok)); dcTok = tok; for (const k of [...cache.keys()]) if (k.startsWith('discord|')) cache.delete(k); return { ok: true, name: me.username }; }
    catch (e) { return { ok: false, error: e.status === 401 ? 'token' : 'net' }; }
  });

  const H = {
    crypto: async arg => { const [coins, cur] = arg.split('|'); const j = await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${enc(coins)}&vs_currencies=${enc(cur)}&include_24hr_change=true`);
      return coins.split(',').filter(Boolean).map(id => ({ id, price: j[id] ? j[id][cur] : null, ch: j[id] ? j[id][cur + '_24h_change'] : null })); },
    hn: async n => { const ids = await getJSON('https://hacker-news.firebaseio.com/v0/topstories.json');
      return (await Promise.all(ids.slice(0, Math.min(10, +n || 5)).map(i => getJSON(`https://hacker-news.firebaseio.com/v0/item/${i}.json`).catch(() => null)))).filter(Boolean).map(x => ({ title: x.title, score: x.score, n: x.descendants || 0 })); },
    reddit: async sub => { const j = await getJSON(`https://www.reddit.com/r/${enc(sub.replace(/[^\w]/g, ''))}/hot.json?limit=10&raw_json=1`);
      return j.data.children.map(c => c.data).filter(x => !x.stickied).slice(0, 8).map(x => ({ title: x.title, score: x.score, n: x.num_comments })); },
    github: async repo => { if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw fail(400); const j = await getJSON('https://api.github.com/repos/' + repo);
      return { name: j.full_name, stars: j.stargazers_count, forks: j.forks_count, issues: j.open_issues_count }; },
    rss: async url => { if (!/^https?:\/\//i.test(url)) throw fail(400); const x = await (await get(url, { Accept: 'application/rss+xml, application/atom+xml, text/xml, */*' })).text();
      return (x.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/g) || []).slice(0, 8).map(it => { const t = /<title[^>]*>([\s\S]*?)<\/title>/.exec(it); const d = /<(?:pubDate|published|updated)[^>]*>([\s\S]*?)</.exec(it); return { title: dec(t && t[1]), ts: d ? Date.parse(dec(d[1])) || 0 : 0 }; }).filter(i => i.title); },
    fx: async arg => { const [a, b] = arg.split('|'); let j; try { j = await getJSON(`https://api.frankfurter.dev/v1/latest?base=${enc(a)}&symbols=${enc(b)}`); } catch { j = await getJSON(`https://api.frankfurter.app/latest?from=${enc(a)}&to=${enc(b)}`); }
      if (!j.rates || j.rates[b] == null) throw fail(404); return { rate: j.rates[b], date: j.date }; },
    sun: async city => { const p = await geo(city); const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&daily=sunrise,sunset&timezone=auto&forecast_days=1`);
      return { city: p.name, rise: j.daily.sunrise[0].slice(11, 16), set: j.daily.sunset[0].slice(11, 16) }; },
    aqi: async city => { const p = await geo(city); const j = await getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${p.latitude}&longitude=${p.longitude}&current=european_aqi,pm2_5`);
      return { city: p.name, aqi: Math.round(j.current.european_aqi), pm: Math.round(j.current.pm2_5 * 10) / 10 }; },
    ping: async () => { const t0 = Date.now(); await (await get('https://1.1.1.1/cdn-cgi/trace')).text(); return { ms: Date.now() - t0 }; },
    quake: async () => { const j = await getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson'); return j.features.slice(0, 5).map(f => ({ mag: f.properties.mag, place: f.properties.place, ts: f.properties.time })); },
    iss: async () => { const j = await getJSON('https://api.wheretheiss.at/v1/satellites/25544'); return { lat: j.latitude, lon: j.longitude, alt: Math.round(j.altitude), vel: Math.round(j.velocity) }; },
    clip: async () => { clipStart(); return clipHist.slice(); },
    clipset: async i => { const x = clipHist[+i]; if (x != null) { clipLast = x; clipboard.writeText(x); } return true; },
    discord: async arg => {
      const tok = dcToken(); if (!tok) return { error: 'notoken' };
      const ids = arg.split(/[\s,;]+/).filter(x => /^\d{15,25}$/.test(x)).slice(0, 5); if (!ids.length) return { error: 'nochannel' };
      const out = [], errs = [];
      for (const id of ids) {
        try {
          if (!chNames.has(id)) { const c = await dcApi('/channels/' + id, tok).catch(() => ({})); chNames.set(id, c.name ? '#' + c.name : ''); }
          const ms = await dcApi(`/channels/${id}/messages?limit=8`, tok);
          for (const m of ms) out.push({ ch: chNames.get(id), name: (m.member && m.member.nick) || m.author.global_name || m.author.username, uid: m.author.id, av: m.author.avatar, bot: !!m.author.bot, text: dcText(m), ts: Date.parse(m.timestamp) });
        } catch (e) { errs.push(e.status); }
      }
      if (!out.length && errs.length) return { error: errs[0] === 401 ? 'token' : errs[0] === 429 ? 'rate' : errs[0] === 403 || errs[0] === 404 ? 'access' : 'net' };
      out.sort((a, b) => b.ts - a.ts); const top = out.slice(0, 12);
      for (const m of top) m.avd = await avatar(m.uid, m.av);
      return { msgs: top };
    },
  };
  ipcMain.handle('feed', async (_, kind, arg) => {
    const h = H[kind]; if (!h) return null; arg = String(arg == null ? '' : arg); const key = kind + '|' + arg, ttl = TTL[kind] || 0, c = cache.get(key);
    if (ttl && c && Date.now() - c.at < ttl) return c.d;
    try { const d = await h(arg); if (ttl) cache.set(key, { at: Date.now(), d }); return d; }
    catch (e) { return { error: e && e.status === 429 ? 'rate' : 'net' }; }
  });
};
