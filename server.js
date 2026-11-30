// server.js — GAIA en auto-hébergement (PC ou VPS), sans Vercel.
// Sert l'appli (index.html, sw.js, icônes) et les routes /api/*.js telles quelles.
// Par défaut n'écoute QUE sur 127.0.0.1 : invisible depuis internet.
// Lancement : node server.js   (Node 18+ ; variables dans le fichier .env)
const http = require('http');
const fs = require('fs');
const path = require('path');

// --- charge .env (sans dépendance) ---
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
} catch {}

const HOST = process.env.GAIA_HOST || '127.0.0.1';
const PORT = parseInt(process.env.GAIA_PORT || '3717', 10);
const ROOT = __dirname;
const STATIC = new Set(['index.html', 'sw.js', 'manifest.json', 'icon-192.png', 'icon-512.png']);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };
const MAX_BODY = 2 * 1024 * 1024;

if (!process.env.GAIA_API_KEY) {
  console.error('[GAIA] GAIA_API_KEY absente du fichier .env : toutes les routes /api resteront fermées.');
}

function wrap(res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res; };
  res.send = (b) => { res.end(typeof b === 'string' || Buffer.isBuffer(b) ? b : JSON.stringify(b)); return res; };
  return res;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { reject(new Error('corps trop gros')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve(undefined);
      if ((req.headers['content-type'] || '').includes('application/json')) { try { return resolve(JSON.parse(raw)); } catch { return resolve(raw); } }
      resolve(raw);
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  wrap(res);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Permissions-Policy', 'microphone=*, notifications=*');
  let u;
  try { u = new URL(req.url, 'http://x'); } catch { return res.status(400).end(); }

  const api = u.pathname.match(/^\/api\/([a-z]+)$/);
  if (api) {
    const file = path.join(ROOT, 'api', api[1] + '.js');
    if (!fs.existsSync(file)) return res.status(404).json({ error: 'introuvable' });
    res.setHeader('Cache-Control', 'no-store');
    try {
      req.query = Object.fromEntries(u.searchParams);
      req.body = await readBody(req);
      await require(file)(req, res);
    } catch (e) {
      console.error('[GAIA]', api[1], e.message);
      if (!res.writableEnded) res.status(500).json({ error: 'erreur interne' });
    }
    return;
  }

  const name = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
  if (req.method !== 'GET' || !STATIC.has(name)) return res.status(404).end('Introuvable');
  if (name === 'sw.js') { res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Service-Worker-Allowed', '/'); }
  res.setHeader('Content-Type', MIME[path.extname(name)] || 'application/octet-stream');
  fs.createReadStream(path.join(ROOT, name)).pipe(res);
});

server.listen(PORT, HOST, () => console.log(`[GAIA] en service sur http://${HOST}:${PORT} (privé${HOST === '127.0.0.1' ? ', cette machine uniquement' : ''})`));
