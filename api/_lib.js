'use strict';
/* Outils partagés par l'API : base Upstash (REST), mots de passe, jetons, limites d'essais.
   Toutes les clés commencent par "planless:" pour ne jamais toucher au reste de la base. */
const crypto = require('crypto');

const P = 'planless:';
const K = {
  user: k => `${P}u:${k}`,       // compte : { name, salt, hash, created, mustChange }
  tok: h => `${P}t:${h}`,        // jeton (empreinte) -> clé du compte
  toks: k => `${P}ut:${k}`,      // ensemble des jetons d'un compte
  data: k => `${P}d:${k}`,       // données synchronisées du compte
  rl: s => `${P}rl:${s}`,        // compteur d'essais
  users: `${P}us`,               // ensemble des comptes (pour le plafond)
  bw: (s, day) => `${P}bw:${s}:${day}`, // octets échangés par jour (compte ou "all")
};

async function redis(...cmd) {
  if (global.__planlessRedis) return global.__planlessRedis(cmd); // base factice en local
  const url = process.env.KV_REST_API_URL, token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Base non configurée');
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const getJson = async key => { const v = await redis('GET', key); try { return v ? JSON.parse(v) : null; } catch { return null; } };

/* pseudo : 3 à 20 caractères, lettres de l'alphabet latin (accents compris), chiffres, espace, point, tiret, tiret bas.
   Pas d'autres alphabets : un « А » cyrillique ressemble trait pour trait à un « A » et permettrait des pseudos sosies. */
function userKey(name) {
  if (typeof name !== 'string') return null;
  const n = name.normalize('NFKC').trim();
  if (!/^[\p{Script=Latin}0-9 ._-]{3,20}$/u.test(n)) return null;
  return { name: n, key: n.toLowerCase() };
}
const passOk = p => typeof p === 'string' && p.length >= 5 && p.length <= 200;

function hashPass(pass, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(pass, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return { salt, hash };
}
function checkPass(pass, rec) {
  const { hash } = hashPass(pass, rec.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(rec.hash, 'hex'));
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

async function newToken(key) {
  const token = crypto.randomBytes(32).toString('base64url'), h = sha(token);
  await redis('SET', K.tok(h), key);
  await redis('SADD', K.toks(key), h);
  return token;
}
async function auth(req) {
  const m = /^Bearer (\S{20,100})$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const h = sha(m[1]), key = await redis('GET', K.tok(h));
  if (!key) return null;
  const rec = await getJson(K.user(key));
  return rec ? { key, rec, h } : null;
}

/* au plus `max` essais par période (un quart d'heure par défaut) */
async function limited(id, max, ttl = 900) {
  const n = await redis('INCR', K.rl(id));
  if (n === 1) await redis('EXPIRE', K.rl(id), ttl);
  return n > max;
}
/* compteurs d'échecs : on regarde d'abord, on ne compte que les essais ratés */
const tooMany = async (id, max) => (+(await redis('GET', K.rl(id))) || 0) >= max;
async function failed(id, ttl = 900) { if ((await redis('INCR', K.rl(id))) === 1) await redis('EXPIRE', K.rl(id), ttl); }
/* ajoute `n` à un compteur du jour, vrai si ça dépasse `max` */
async function overBudget(key, n, max) {
  const v = await redis('INCRBY', key, n);
  if (v === n) await redis('EXPIRE', key, 2 * 86400);
  return v > max;
}
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '?').split(',')[0].trim();

function send(res, code, body) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); }
function bodyOf(req) { const b = req.body; if (b && typeof b === 'object') return b; try { return JSON.parse(b || '{}'); } catch { return {}; } }

module.exports = { K, redis, getJson, userKey, passOk, hashPass, checkPass, sha, newToken, auth, limited, tooMany, failed, overBudget, ipOf, send, bodyOf };
