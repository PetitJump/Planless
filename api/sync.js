'use strict';
/* POST /api/sync { items, del, lists } avec le jeton du compte.
   Fusion élément par élément : la modification la plus récente gagne, une suppression gagne sur
   une version plus ancienne. Le client envoie tout ce qu'il a, la base renvoie le résultat fusionné.
   Les photos ne sont jamais envoyées (seulement l'indication "ph" : une photo existe ailleurs). */
const L = require('./_lib');
const MAX = 900000; // taille max des données d'un compte (octets)

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'Méthode non autorisée' });
  try {
    const a = await L.auth(req);
    if (!a) return L.send(res, 401, { error: 'Session expirée, reconnecte-toi' });
    const b = L.bodyOf(req);
    const doc = (await L.getJson(L.K.data(a.key))) || { items: {}, del: {}, lists: [] };

    const del = b.del && typeof b.del === 'object' ? b.del : {};
    for (const [id, t] of Object.entries(del).slice(0, 20000)) {
      if (typeof id !== 'string' || id.length > 40 || !Number.isFinite(t)) continue;
      if ((doc.del[id] || 0) < t) doc.del[id] = t;
      if (doc.items[id] && doc.items[id].updatedAt <= t) delete doc.items[id];
    }
    for (const it of Array.isArray(b.items) ? b.items.slice(0, 10000) : []) {
      if (!it || typeof it !== 'object' || typeof it.id !== 'string' || it.id.length > 40 || !Number.isFinite(it.updatedAt)) continue;
      if ((doc.del[it.id] || 0) >= it.updatedAt) continue;
      const cur = doc.items[it.id];
      if (cur && cur.updatedAt >= it.updatedAt) continue;
      const { photo, ...rest } = it;
      doc.items[it.id] = rest;
    }
    if (Array.isArray(b.lists)) doc.lists = [...new Set([...doc.lists, ...b.lists.filter(x => typeof x === 'string').map(x => x.slice(0, 40))])].slice(0, 300);

    const out = JSON.stringify(doc);
    if (out.length > MAX) return L.send(res, 413, { error: 'Sauvegarde pleine' });
    await L.redis('SET', L.K.data(a.key), out);
    return L.send(res, 200, { items: Object.values(doc.items), del: doc.del, lists: doc.lists, mustChange: !!a.rec.mustChange, at: Date.now() });
  } catch (e) {
    return L.send(res, 500, { error: 'Serveur indisponible' });
  }
};
