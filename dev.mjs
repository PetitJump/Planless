// Serveur local pour tester Planless : landing, appli (/app/) et API (/api/), avec une base factice en mémoire.
// Lancer : node dev.mjs [port]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const root = path.dirname(fileURLToPath(import.meta.url));
const port = +process.argv[2] || 4420;
const mem = new Map(), sets = new Map();
global.__planlessRedis = async ([c, k, v, opt]) => {
  switch (c.toUpperCase()) {
    case 'GET': return mem.get(k) ?? null;
    case 'SET': if (opt === 'NX' && mem.has(k)) return null; mem.set(k, v); return 'OK';
    case 'DEL': return +mem.delete(k) + +sets.delete(k);
    case 'INCR': { const n = (+mem.get(k) || 0) + 1; mem.set(k, String(n)); return n; }
    case 'INCRBY': { const n = (+mem.get(k) || 0) + +v; mem.set(k, String(n)); return n; }
    case 'SCARD': return sets.get(k)?.size || 0;
    case 'EXPIRE': return 1;
    case 'SADD': { const s = sets.get(k) || new Set(); sets.set(k, s); const had = s.has(v); s.add(v); return had ? 0 : 1; }
    case 'SREM': return +!!sets.get(k)?.delete(v);
    case 'SMEMBERS': return [...(sets.get(k) || [])];
    default: throw new Error('commande non simulée : ' + c);
  }
};
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon' };

const rules = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).headers
  .map(r => ({ re: new RegExp('^' + r.source.split('(.*)').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'), headers: r.headers }));

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  for (const r of rules) if (r.re.test(url.pathname)) for (const h of r.headers) res.setHeader(h.key, h.value); // en-têtes de vercel.json
  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5).replace(/[^a-z]/g, '');
    let body = ''; for await (const c of req) body += c;
    req.body = body; req.query = Object.fromEntries(url.searchParams);
    if (name === 'devdump') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(Object.fromEntries(mem))); }
    try { return await require(`./api/${name}.js`)(req, res); } catch { res.statusCode = 404; return res.end('{}'); }
  }
  if (url.pathname === '/app') { res.writeHead(308, { Location: '/app/' }); return res.end(); }
  let p = path.join(root, decodeURIComponent(url.pathname));
  if (!p.startsWith(root)) { res.statusCode = 403; return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', types[path.extname(p)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-cache');
  fs.createReadStream(p).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Planless en local : http://localhost:${port}/ (appli : /app/)`));
