'use strict';
/* POST /api/compte { action, user, pass, newPass }
   action : register (créer), login (se connecter), password (changer), logout (se déconnecter) */
const L = require('./_lib');
const MAX_USERS = 200;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'Méthode non autorisée' });
  const b = L.bodyOf(req);
  try {
    if (b.action === 'register' || b.action === 'login') {
      const u = L.userKey(b.user);
      if (!u) return L.send(res, 400, { error: 'Pseudo : 3 à 20 lettres (alphabet latin) ou chiffres' });
      if (!L.passOk(b.pass)) return L.send(res, 400, { error: 'Mot de passe : 5 caractères minimum' });
      if (await L.limited('ip:' + L.ipOf(req), 30)) return L.send(res, 429, { error: 'Trop d’essais, réessaie dans 15 minutes' });

      if (b.action === 'register') {
        // au plus 5 comptes créés par adresse et par jour, et 200 comptes en tout (base gratuite partagée)
        const made = L.K.rl('reg:' + L.ipOf(req));
        if ((+(await L.redis('GET', made)) || 0) >= 5) return L.send(res, 429, { error: 'Trop de comptes créés, réessaie demain' });
        if ((await L.redis('SCARD', L.K.users)) >= MAX_USERS) return L.send(res, 403, { error: 'Plus de place pour de nouveaux comptes' });
        const rec = { name: u.name, ...L.hashPass(b.pass), created: Date.now(), mustChange: false };
        const ok = await L.redis('SET', L.K.user(u.key), JSON.stringify(rec), 'NX');
        if (!ok) return L.send(res, 409, { error: 'Ce pseudo est déjà pris' });
        await L.redis('SADD', L.K.users, u.key);
        if ((await L.redis('INCR', made)) === 1) await L.redis('EXPIRE', made, 86400);
        return L.send(res, 200, { token: await L.newToken(u.key), name: rec.name, mustChange: false });
      }
      // échecs comptés par pseudo ET adresse (10), plus une limite large par pseudo seul (100) :
      // un inconnu ne peut plus bloquer la connexion du vrai propriétaire avec quelques essais
      const ui = 'ui:' + u.key + ':' + L.ipOf(req), uu = 'u:' + u.key;
      if (await L.tooMany(ui, 10) || await L.tooMany(uu, 100)) return L.send(res, 429, { error: 'Trop d’essais, réessaie dans 15 minutes' });
      const rec = await L.getJson(L.K.user(u.key));
      if (!rec || !L.checkPass(b.pass, rec)) { await L.failed(ui); await L.failed(uu); return L.send(res, 401, { error: 'Pseudo ou mot de passe incorrect' }); }
      return L.send(res, 200, { token: await L.newToken(u.key), name: rec.name, mustChange: !!rec.mustChange });
    }

    const a = await L.auth(req);
    if (!a) return L.send(res, 401, { error: 'Session expirée, reconnecte-toi' });

    if (b.action === 'password') {
      if (await L.tooMany('pw:' + a.key, 10)) return L.send(res, 429, { error: 'Trop d’essais, réessaie dans 15 minutes' });
      if (!L.checkPass(String(b.pass || ''), a.rec)) { await L.failed('pw:' + a.key); return L.send(res, 401, { error: 'Mot de passe actuel incorrect', keep: true }); }
      if (!L.passOk(b.newPass)) return L.send(res, 400, { error: 'Nouveau mot de passe : 5 caractères minimum' });
      const rec = { ...a.rec, ...L.hashPass(b.newPass), mustChange: false };
      await L.redis('SET', L.K.user(a.key), JSON.stringify(rec));
      // déconnecte tous les autres appareils, garde celui-ci
      for (const h of await L.redis('SMEMBERS', L.K.toks(a.key))) if (h !== a.h) { await L.redis('DEL', L.K.tok(h)); await L.redis('SREM', L.K.toks(a.key), h); }
      return L.send(res, 200, { ok: true, others: true });
    }
    if (b.action === 'logout') {
      await L.redis('DEL', L.K.tok(a.h));
      await L.redis('SREM', L.K.toks(a.key), a.h);
      return L.send(res, 200, { ok: true });
    }
    return L.send(res, 400, { error: 'Action inconnue' });
  } catch (e) {
    return L.send(res, 500, { error: 'Serveur indisponible' });
  }
};
