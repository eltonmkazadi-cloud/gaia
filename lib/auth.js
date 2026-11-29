// lib/auth.js — verrou des routes /api/* de GAIA.
// Fermé par défaut : sans GAIA_API_KEY configurée côté Vercel, tout est refusé.
// La clé se passe dans l'en-tête `x-gaia-key` (ou `Authorization: Bearer <clé>`),
// jamais dans l'URL. Les appels internes du cron passent par CRON_SECRET.
const crypto = require('crypto');

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  if (!x.length || x.length !== y.length) return false;
  return crypto.timingSafeEqual(x, y);
}

function requireKey(req, res) {
  const expected = (process.env.GAIA_API_KEY || '').trim();
  const cron = (process.env.CRON_SECRET || '').trim();
  const h = req.headers || {};

  if (cron && safeEqual(h['x-internal-cron'], cron)) return true;

  if (!expected) {
    res.status(503).json({ error: 'GAIA verrouillée : variable GAIA_API_KEY absente.' });
    return false;
  }
  const given =
    h['x-gaia-key'] || String(h.authorization || '').replace(/^Bearer\s+/i, '');
  if (!safeEqual(String(given).trim(), expected)) {
    res.status(401).json({ error: 'Accès refusé.' });
    return false;
  }
  return true;
}

module.exports = { requireKey, safeEqual };
