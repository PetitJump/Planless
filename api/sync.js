'use strict';
/* POST /api/sync { items, del, lists } avec le jeton du compte.
   Fusion élément par élément : la modification la plus récente gagne, une suppression gagne sur
   une version plus ancienne. Le client envoie tout ce qu'il a, la base renvoie le résultat fusionné.
   Les photos ne sont jamais envoyées (seulement l'indication "ph" : une photo existe ailleurs).
   La base gratuite est partagée avec le portfolio : la taille et les échanges par jour sont plafonnés. */
const L = require('./_lib');
const MAX = 500000;         // taille max des données d'un compte (octets)
const DAY_ACC = 40e6;       // échanges max par compte et par jour (octets)
const DAY_ALL = 250e6;      // échanges max de toute l'appli par jour (octets)
const MIN_COST = 25000;     // une synchro compte au moins pour 25 Ko
const FIELDS = ['id', 'type', 'title', 'notes', 'url', 'color', 'date', 'start', 'end', 'allDay', 'repeat', 'until', 'remind', 'remindOn',
  'done', 'doneAt', 'doneOn', 'priority', 'subtasks', 'week', 'list', 'category', 'ph', 'createdAt', 'updatedAt'];
const okId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s);
const day = () => new Date().toISOString().slice(0, 10);
const KEEP_DEL = 183 * 864e5; // une suppression est retenue 6 mois, puis oubliée

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'Méthode non autorisée' });
  try {
    const a = await L.auth(req);
    if (!a) return L.send(res, 401, { error: 'Session expirée, reconnecte-toi' });
    const b = L.bodyOf(req), now = Date.now(), later = now + 864e5;
    const okT = v => Number.isFinite(v) && v > 0 ? Math.min(v, later) : 0;

    // ce que cette synchro va coûter : l'envoi, plus la lecture et l'écriture du compte en base
    const cost = Math.max(MIN_COST, 3 * Buffer.byteLength(JSON.stringify(b)));
    if (await L.overBudget(L.K.bw(a.key, day()), cost, DAY_ACC)) return L.send(res, 429, { error: 'Sauvegarde en pause jusqu’à demain (trop d’envois)' });
    if (await L.overBudget(L.K.bw('all', day()), cost, DAY_ALL)) return L.send(res, 503, { error: 'Sauvegarde en pause, réessaie plus tard' });

    const raw = await L.redis('GET', L.K.data(a.key));
    let doc = null; try { doc = raw ? JSON.parse(raw) : null; } catch {}
    if (!doc || typeof doc.items !== 'object' || typeof doc.del !== 'object' || !Array.isArray(doc.lists)) doc = { items: {}, del: {}, lists: [] };
    // répare d'éventuelles dates dans le futur lointain déjà stockées
    for (const it of Object.values(doc.items)) if (!(it.updatedAt <= later)) it.updatedAt = now;
    for (const id of Object.keys(doc.del)) if (!(doc.del[id] <= later)) doc.del[id] = now;
    const oldest = now - KEEP_DEL;
    for (const id of Object.keys(doc.del)) if (doc.del[id] < oldest) delete doc.del[id];

    const del = b.del && typeof b.del === 'object' ? b.del : {};
    for (const [id, t0] of Object.entries(del).slice(0, 20000)) {
      const t = okT(t0);
      if (!okId(id) || !t) continue;
      if (t >= oldest && (!Object.hasOwn(doc.del, id) || doc.del[id] < t)) doc.del[id] = t;
      if (Object.hasOwn(doc.items, id) && doc.items[id].updatedAt <= t) delete doc.items[id];
    }
    for (const it of Array.isArray(b.items) ? b.items.slice(0, 10000) : []) {
      if (!it || typeof it !== 'object' || !okId(it.id)) continue;
      const t = okT(it.updatedAt);
      if (!t || (Object.hasOwn(doc.del, it.id) && doc.del[it.id] >= t)) continue;
      const cur = Object.hasOwn(doc.items, it.id) ? doc.items[it.id] : null;
      if (cur && cur.updatedAt >= t) continue;
      const keep = {};
      for (const f of FIELDS) if (it[f] !== undefined) keep[f] = it[f];
      keep.updatedAt = t;
      doc.items[it.id] = keep;
    }
    if (Array.isArray(b.lists)) doc.lists = [...new Set([...doc.lists, ...b.lists.filter(x => typeof x === 'string').map(x => x.slice(0, 40))])].slice(0, 300);

    const out = JSON.stringify(doc);
    if (Buffer.byteLength(out) > MAX) return L.send(res, 413, { error: 'Sauvegarde pleine' });
    if (out !== raw) await L.redis('SET', L.K.data(a.key), out); // rien de nouveau : pas d'écriture
    return L.send(res, 200, { items: Object.values(doc.items), del: doc.del, lists: doc.lists, mustChange: !!a.rec.mustChange, at: now });
  } catch (e) {
    return L.send(res, 500, { error: 'Serveur indisponible' });
  }
};
