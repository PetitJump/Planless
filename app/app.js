'use strict';
/* Planless : agenda ouvert en double page. Données sur l'appareil (localStorage + IndexedDB), marche hors ligne.
   Compte facultatif : sert seulement à sauvegarder en ligne et à retrouver ses données sur ses autres appareils. */

const KEY = 'planless.v1', PKEY = 'planless.prefs.v1', AKEY = 'planless.compte.v1';
const COLORS = { rdv: 'Bleu', perso: 'Vert', cours: 'Orange', sport: 'Rose', note: 'Jaune', violet: 'Violet', teal: 'Canard' };
const TYPES = ['event', 'task', 'note'];
const REPS = { none: 'Jamais', daily: 'Chaque jour', weekdays: 'En semaine', weekly: 'Chaque semaine', monthly: 'Chaque mois', yearly: 'Chaque année' };
const REMS = { '': 'Aucune', '0': "À l'heure", '5': '5 min avant', '15': '15 min avant', '30': '30 min avant', '60': '1 h avant', '1440': 'La veille' };
const CATS = { famille: 'Famille', ecole: 'École', travail: 'Travail', factures: 'Factures', voyage: 'Voyage', important: 'Important', autre: 'Autre' };
const CATC = { famille: 'cours', ecole: 'violet', travail: 'rdv', factures: 'perso', voyage: 'teal', important: 'sport', autre: 'note' };
const WD = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const WD1 = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const MSHORT = ['Janv', 'Févr', 'Mars', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
const MCOL = ['sport', 'today', 'violet', 'cours', 'sport', 'rdv', 'teal', 'perso', 'cours', 'note', 'rdv', 'perso'];
const PAGES = [['day', 'Jour', 'cours'], ['week', 'Semaine', 'note'], ['month', 'Mois', 'perso'], ['year', 'Année', 'rdv'], ['tasks', 'Tâches', 'violet'], ['notes', 'Notes', 'sport']];
const CAL = ['day', 'week', 'month', 'year'];
const COVERS = { ink: '#2b2a33', navy: '#233552', forest: '#2f4a3e', plum: '#5a3a63', lavande: '#7d6aa8', sable: '#8a7356' };

/* ---------- outils ---------- */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = fromYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s, n) => { const d = fromYmd(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd(d); };
const weekStart = s => addDays(s, -((fromYmd(s).getDay() + 6) % 7));
const dayDiff = (a, b) => Math.round((fromYmd(b) - fromYmd(a)) / 864e5);
const today = () => ymd(new Date());
const toMin = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const isYmd = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isHm = s => typeof s === 'string' && /^\d{2}:\d{2}$/.test(s);
/* identifiant sûr (il finit dans le HTML) et date plausible (pas dans le futur lointain) */
const isId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s);
const KEEP_DEL = 183 * 864e5; // une suppression est retenue 6 mois, puis oubliée
const okT = (v, def = Date.now()) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(n, Date.now() + 864e5) : def; };
const col = c => `var(--${COLORS[c] || c === 'today' ? c : 'rdv'})`;
const fmt = o => new Intl.DateTimeFormat('fr-FR', o);
const F = { long: fmt({ weekday: 'long', day: 'numeric', month: 'long' }), short: fmt({ weekday: 'long', day: 'numeric', month: 'short' }), dm: fmt({ day: 'numeric', month: 'short' }), dmy: fmt({ day: 'numeric', month: 'short', year: 'numeric' }), full: fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) };
const isWide = () => matchMedia('(min-width: 900px)').matches;
function labelDate(d) {
  const n = dayDiff(today(), d);
  if (n === 0) return "Aujourd'hui"; if (n === 1) return 'Demain'; if (n === -1) return 'Hier';
  return F.dmy.format(fromYmd(d));
}
function isoWeek(s) { const d = fromYmd(s); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); }
function toast(msg) { const t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2200); }
const IC = {
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  rep: '<svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',
  note: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  clip: '<svg viewBox="0 0 24 24"><path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/></svg>',
  sub: '<svg viewBox="0 0 24 24"><path d="M4 6h4M4 12h4M4 18h4"/><path d="M11 6l2 2 4-4M11 13l2 2 4-4"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  plusc: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M4 13l2-8h12l2 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/></svg>',
  dash: '<svg viewBox="0 0 24 24"><path d="M7 12h10"/></svg>',
};

/* ---------- données ---------- */
function clean(x) {
  if (!x || typeof x !== 'object' || !TYPES.includes(x.type)) return null;
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const photo = typeof x.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.photo) && x.photo.length < 700000 ? x.photo : '';
  const url = typeof x.url === 'string' && /^https?:\/\/\S+$/i.test(x.url.trim()) ? x.url.trim().slice(0, 500) : '';
  return {
    id: isId(x.id) ? x.id : uid(), type: x.type,
    title: str(x.title, 200) || 'Sans titre', notes: str(x.notes, 20000), url,
    color: COLORS[x.color] ? x.color : 'rdv',
    date: isYmd(x.date) ? x.date : '', start: isHm(x.start) ? x.start : '', end: isHm(x.end) ? x.end : '',
    allDay: !!x.allDay, repeat: REPS[x.repeat] ? x.repeat : 'none', until: isYmd(x.until) ? x.until : '',
    remind: Object.hasOwn(REMS, String(x.remind ?? '')) ? String(x.remind ?? '') : '', remindOn: x.remindOn !== false,
    done: !!x.done, doneAt: okT(x.doneAt, 0), doneOn: Array.isArray(x.doneOn) ? x.doneOn.filter(isYmd) : [],
    priority: [0, 1, 2, 3].includes(Number(x.priority)) ? Number(x.priority) : 0,
    subtasks: Array.isArray(x.subtasks) ? x.subtasks.filter(s => s && typeof s.t === 'string').slice(0, 50).map(s => ({ t: s.t.slice(0, 200), done: !!s.done })) : [],
    week: isYmd(x.week) ? x.week : '', list: str(x.list, 40).trim(), category: CATS[x.category] ? x.category : '', photo, ph: !!x.ph,
    createdAt: okT(x.createdAt), updatedAt: okT(x.updatedAt),
  };
}

function fromRaw(d) {
  if (!d || !Array.isArray(d.items)) return null;
  // anciennes versions : retire les exemples de démo jamais modifiés
  const demo = new Set(Array.isArray(d.demo) ? d.demo : []), seedAt = +d.seedAt || 0;
  return {
    items: d.items.map(clean).filter(it => it && !(demo.has(it.id) && it.updatedAt <= seedAt)),
    fired: d.fired && typeof d.fired === 'object' ? d.fired : {}, t: +d.t || 0,
    del: d.del && typeof d.del === 'object' ? Object.fromEntries(Object.entries(d.del).filter(([id, t]) => isId(id) && okT(t, 0) > Date.now() - KEEP_DEL).map(([id, t]) => [id, okT(t)])) : {},
  };
}
function loadDb() { try { return fromRaw(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } }
let db = loadDb() || { items: [], fired: {}, t: 0, del: {} };
/* retient les suppressions pour les transmettre aux autres appareils */
function forget(ids) { const now = Date.now(); for (const id of ids) db.del[id] = now; }
let prefs = (() => { const def = { theme: 'auto', page: 'day', cover: 'plum', lists: [] }; try { return { ...def, ...JSON.parse(localStorage.getItem(PKEY) || '{}') }; } catch { return def; } })();
if (!Array.isArray(prefs.lists)) prefs.lists = [];
/* Double enregistrement : localStorage (immédiat) et IndexedDB (plus de place, plus solide).
   Au démarrage, la copie la plus récente gagne : si l'une des deux est perdue ou pleine, l'autre prend le relais. */
const IDB = { db: null, ready: false, pending: false };
function idbOpen() {
  return new Promise(res => {
    try { const r = indexedDB.open('planless', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); }
  });
}
function idbGet(k) { return new Promise(res => { try { const q = IDB.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch { res(null); } }); }
function idbPut(k, v) { return new Promise(res => { try { const tx = IDB.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => res(false); } catch { res(false); } }); }
async function idbWrite() {
  if (!IDB.ready) { IDB.pending = true; return true; }
  if (!IDB.db) return false;
  return (await idbPut('db', JSON.stringify(db))) && (await idbPut('prefs', JSON.stringify(prefs)));
}
function save(fromSync) {
  db.t = Date.now();
  if (!fromSync) Sync.soon();
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { ok = false; }
  idbWrite().then(ok2 => { if (!ok && !ok2) toast('Stockage plein : retire des photos ou exporte tes données'); });
}
function savePrefs() { try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch {} if (IDB.ready) idbWrite(); }
navigator.storage?.persist?.().catch(() => {});
(async () => {
  IDB.db = await idbOpen();
  if (IDB.db) {
    let back = null, bp = null;
    try { back = fromRaw(JSON.parse(await idbGet('db'))); bp = JSON.parse(await idbGet('prefs')); } catch {}
    if (back && back.t > db.t) {
      db = back;
      if (bp && typeof bp === 'object') { prefs = { ...prefs, ...bp }; if (!Array.isArray(prefs.lists)) prefs.lists = []; try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch {} }
      try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {}
      applyTheme(); render();
    }
  }
  IDB.ready = true;
  if (IDB.pending || db.t) idbWrite();
})();
/* ---------- compte et sauvegarde en ligne ----------
   Facultatif. L'appli marche toujours hors ligne : chaque modification est enregistrée ici d'abord,
   puis envoyée quand la connexion est là. On envoie tout (sans les photos), le serveur fusionne
   élément par élément et renvoie le résultat ; si un envoi rate, le suivant rattrape. */
const Sync = {
  acc: (() => { try { const a = JSON.parse(localStorage.getItem(AKEY)); return a && a.token ? a : null; } catch { return null; } })(),
  busy: false, again: false, timer: 0, err: '', pass: false,
  store() { try { this.acc ? localStorage.setItem(AKEY, JSON.stringify(this.acc)) : localStorage.removeItem(AKEY); } catch {} },
  async api(path, body, token = this.acc?.token) {
    const r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok) { const e = new Error(j.error || 'Serveur injoignable'); e.status = r.status; e.keep = j.keep; throw e; }
    return j;
  },
  soon() { if (!this.acc) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.now(), 1500); },
  payload() {
    const items = db.items.map(({ photo, ...i }) => ({ ...i, ph: !!photo || i.ph }));
    const oldest = Date.now() - KEEP_DEL;
    for (const id of Object.keys(db.del)) if (db.del[id] < oldest) delete db.del[id];
    return { items, del: db.del, lists: prefs.lists };
  },
  merge(r) {
    const byIdx = new Map(db.items.map((it, i) => [it.id, i]));
    for (const [id, t0] of Object.entries(r.del && typeof r.del === 'object' ? r.del : {})) {
      if (!isId(id)) continue;
      const t = okT(t0, 0); if (!t || t < Date.now() - KEEP_DEL) continue;
      if ((db.del[id] || 0) < t) db.del[id] = t;
      const i = byIdx.get(id); if (i !== undefined && db.items[i] && db.items[i].updatedAt <= t) db.items[i] = null;
    }
    for (const x of Array.isArray(r.items) ? r.items : []) {
      if (!x || !isId(x.id)) continue;
      const c = clean(x); if (!c) continue;
      if ((db.del[c.id] || 0) >= c.updatedAt) continue;
      const i = byIdx.get(c.id), cur = i !== undefined ? db.items[i] : null;
      if (cur && cur.updatedAt >= c.updatedAt) continue;
      if (cur && cur.photo && !c.photo) c.photo = cur.photo; // la photo reste sur l'appareil qui l'a
      i !== undefined ? (db.items[i] = c) : db.items.push(c);
    }
    db.items = db.items.filter(Boolean);
    if (Array.isArray(r.lists)) { const l = [...new Set([...prefs.lists, ...r.lists.filter(x => typeof x === 'string').map(x => x.slice(0, 40))])]; if (l.length !== prefs.lists.length) { prefs.lists = l; savePrefs(); } }
  },
  async now(manual) {
    if (!this.acc) return;
    if (this.busy) { this.again = true; return; }
    if (!navigator.onLine) { this.err = 'Hors ligne : envoi au retour de la connexion'; this.render(); return; }
    this.busy = true; this.again = false; clearTimeout(this.timer);
    try {
      const r = await this.api('sync', this.payload());
      const before = JSON.stringify(db.items);
      this.merge(r);
      if (JSON.stringify(db.items) !== before) { save(true); render(); }
      this.acc.last = r.at || Date.now(); this.err = ''; this.store();
      if (r.mustChange && !this.pass) { this.passForm(true); if (!$('#settings').open) { this.render(); $('#settings').showModal(); } toast('Choisis un nouveau mot de passe'); }
      if (manual) toast('Sauvegardé');
    } catch (e) {
      if (e.status === 401) { this.acc = null; this.store(); toast('Reconnecte-toi pour continuer la sauvegarde'); }
      else this.err = e.status === 413 ? 'Sauvegarde pleine : supprime des éléments' : [429, 503].includes(e.status) ? e.message : 'Pas de connexion : envoi plus tard';
    } finally { this.busy = false; this.render(); if (this.again) this.soon(); }
  },
  async enter(create, w) {
    const user = $(w ? '#wUser' : '#acUser')?.value.trim() || '', pass = $(w ? '#wPw' : '#acPw')?.value || '';
    if (user.length < 3) return toast('Pseudo : 3 caractères minimum');
    if (pass.length < 5) return toast('Mot de passe : 5 caractères minimum');
    if (!navigator.onLine) return toast('Il faut une connexion pour se connecter');
    try {
      const r = await this.api('compte', { action: create ? 'register' : 'login', user, pass }, null);
      this.acc = { name: r.name, token: r.token, last: 0 }; this.store(); this.err = '';
      toast(create ? 'Compte créé' : 'Connecté');
      if (w) welcomeDone();
      this.pass = false; await this.now();
      if (r.mustChange) this.passForm(true);
    } catch (e) { toast(e.message); }
    this.render();
  },
  async logout() {
    if (!confirm('Se déconnecter ? Tes données restent sur cet appareil.')) return;
    await this.now();
    try { await this.api('compte', { action: 'logout' }); } catch {}
    this.acc = null; this.store(); this.pass = false; this.render(); toast('Déconnecté');
  },
  passForm(on) { this.pass = on; this.render(); },
  async changePass() {
    const pass = $('#acOld')?.value || '', newPass = $('#acNew')?.value || '';
    if (newPass.length < 5) return toast('Nouveau mot de passe : 5 caractères minimum');
    try { await this.api('compte', { action: 'password', pass, newPass }); this.pass = false; this.render(); toast('Mot de passe changé, tes autres appareils sont déconnectés'); }
    catch (e) { toast(e.message); if (e.status === 401 && !e.keep) { this.acc = null; this.store(); this.render(); } }
  },
  render() {
    const g = $('#acct'); if (!g) return;
    if (!this.acc) {
      g.innerHTML = `<div class="g-row"><span>Compte</span><small>Facultatif</small></div>
        <div class="g-row ac-f"><input id="acUser" autocomplete="username" placeholder="Pseudo" maxlength="20" autocapitalize="off" spellcheck="false"><input id="acPw" type="password" autocomplete="current-password" placeholder="Mot de passe" maxlength="200"></div>
        <div class="g-row"><span class="row"><button class="mini-btn wide" data-act="acLogin">Se connecter</button><button class="mini-btn wide" data-act="acRegister">Créer un compte</button></span></div>
        <p class="hint">Sauvegarde tes données en ligne et retrouve-les sur ton iPhone, ton iPad ou ton ordi. Sans compte, tout reste sur cet appareil.</p>`;
      return;
    }
    const st = this.busy ? 'Envoi…' : this.err || (this.acc.last ? `Sauvegardé à ${new Date(this.acc.last).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Pas encore sauvegardé');
    g.innerHTML = `<div class="g-row"><span>Compte</span><small>${esc(this.acc.name)}</small></div>
      <div class="g-row"><small class="ac-st">${esc(st)}</small><span class="row"><button class="mini-btn wide" data-act="acSync">Sauvegarder</button></span></div>
      ${this.pass ? `<div class="g-row ac-f"><input id="acOld" type="password" autocomplete="current-password" placeholder="Mot de passe actuel"><input id="acNew" type="password" autocomplete="new-password" placeholder="Nouveau (5 caractères min.)"></div>
      <div class="g-row"><span class="row"><button class="mini-btn wide" data-act="acPassSave">Valider</button><button class="mini-btn wide" data-act="acPassCancel">Annuler</button></span></div>`
      : `<div class="g-row"><span class="row"><button class="mini-btn wide" data-act="acPass">Changer le mot de passe</button><button class="mini-btn wide danger" data-act="acLogout">Se déconnecter</button></span></div>`}
      <p class="hint">Chaque modification est enregistrée ici, puis sauvegardée en ligne dès que la connexion est là.</p>`;
  },
};
/* les modifications partent tout de suite (Sync.soon) ; sinon on va chercher celles des autres appareils
   au retour sur l'appli (30 s mini entre deux) et toutes les 5 minutes, pour ménager la base gratuite */
const since = ms => Sync.acc && Date.now() - (Sync.acc.last || 0) > ms;
window.addEventListener('online', () => Sync.now());
document.addEventListener('visibilitychange', () => { if (!document.hidden && since(30000)) Sync.now(); });
setInterval(() => { if (!document.hidden && (since(300000) || Sync.err)) Sync.now(); }, 60000);


const S = { page: PAGES.some(p => p[0] === prefs.page) ? prefs.page : 'day', cursor: today(), q: '', tf: 'today', ncat: 'all', nsel: '' };
const byId = id => db.items.find(i => i.id === id);

/* ---------- logique d'agenda ---------- */
function occursOn(it, day) {
  if (!it.date || day < it.date) return false;
  if (it.until && day > it.until) return false;
  const a = fromYmd(it.date), b = fromYmd(day);
  switch (it.repeat) {
    case 'daily': return true;
    case 'weekdays': { const w = b.getDay(); return w > 0 && w < 6; }
    case 'weekly': return dayDiff(it.date, day) % 7 === 0;
    case 'monthly': return a.getDate() === b.getDate();
    case 'yearly': return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
    default: return day === it.date;
  }
}
const recurring = it => it.repeat !== 'none';
const isDone = (it, day) => recurring(it) ? it.doneOn.includes(day) : it.done;
const timed = it => it.type === 'event' ? !it.allDay && !!it.start : !!it.start;
function byTime(a, b) { const ta = timed(a) ? toMin(a.start) : -1, tb = timed(b) ? toMin(b.start) : -1; return ta - tb || (a.type === 'task') - (b.type === 'task') || a.title.localeCompare(b.title); }
const itemsOn = day => db.items.filter(it => it.type !== 'note' && occursOn(it, day)).sort(byTime);
function nextOcc(it, from) { for (let i = 0; i < 400; i++) { const d = addDays(from, i); if (occursOn(it, d)) return d; } return null; }
const weekNote = ws => db.items.find(i => i.type === 'note' && i.week === ws);
const fmtT = t => t ? t.replace(':', ' h ').replace(' h 00', ' h') : '';
const timeLabel = it => timed(it) ? it.start + (it.type === 'event' && it.end ? ' – ' + it.end : '') : 'Toute la journée';
const prioMark = it => it.priority ? `<span class="pri">${'!'.repeat(it.priority)}</span>` : '';

function toggleDone(id, day) {
  const it = byId(id); if (!it) return;
  if (recurring(it)) { const i = it.doneOn.indexOf(day); i < 0 ? it.doneOn.push(day) : it.doneOn.splice(i, 1); }
  else { it.done = !it.done; it.doneAt = it.done ? Date.now() : 0; }
  it.updatedAt = Date.now(); save(); render(); if (isDone(it, day)) toast('Fait ✓');
}

/* ---------- onglets ---------- */
function renderTabs() {
  $('#vtabs').innerHTML = PAGES.map(([p, l, c], i) => `<button class="vtab tabc" style="--t:${col(c)};--z:${i + 1}" data-act="page" data-p="${p}" aria-current="${S.page === p ? 'page' : 'false'}"><span>${l}</span></button>`).join('');
  const c = fromYmd(S.cursor), y = c.getFullYear();
  if (S.page === 'notes') {
    $('#ltabs').innerHTML = `<span class="yr ph"><small>0</small><i></i></span>` + [['all', 'Tout', 'rdv'], ...Object.entries(CATS).map(([k, v]) => [k, v, CATC[k]])].map(([k, l, cc], i) => `<button class="ltab tabc" style="--t:${col(cc)};--z:${i + 1}" data-act="ncat" data-c="${k}" aria-current="${S.ncat === k}"><span>${l}</span></button>`).join('') + `<span class="yr dn ph"><i></i><small>0</small></span>`;
  } else {
    $('#ltabs').innerHTML = `<button class="yr" data-act="year" data-n="-1" aria-label="Année précédente, ${y - 1}"><small>${y - 1}</small><i></i></button>`
      + MSHORT.map((m, i) => `<button class="ltab tabc" style="--t:${col(MCOL[i])};--z:${i + 1}" data-act="mtab" data-m="${i}" aria-current="${c.getMonth() === i}" aria-label="${MONTHS[i]} ${y}"><span>${m}</span></button>`).join('')
      + `<button class="yr dn" data-act="year" data-n="1" aria-label="Année suivante, ${y + 1}"><i></i><small>${y + 1}</small></button>`;
  }
  $('#todayNum').textContent = new Date().getDate();
}

/* ---------- éléments de liste ---------- */
function chipsFor(it, d) {
  const out = [];
  if (it.type === 'task' && it.date) {
    const late = !isDone(it, d) && d < today();
    out.push(`<span class="ch ${late ? 'late' : ''}">${recurring(it) ? IC.rep : IC.clock}${esc(labelDate(d))}${it.start ? ' à ' + fmtT(it.start) : ''}</span>`);
  }
  if (it.list) out.push(`<span class="ch l" style="--c:${col(it.color)}">${IC.list}${esc(it.list)}</span>`);
  if (it.subtasks.length) out.push(`<span class="ch">${IC.sub}${it.subtasks.filter(s => s.done).length}/${it.subtasks.length}</span>`);
  if (it.photo) out.push(`<span class="ch">${IC.clip}</span>`);
  if (it.url) out.push(`<span class="ch">${IC.link}lien</span>`);
  return out.length ? `<span class="chips">${out.join('')}</span>` : '';
}
function li(it, d) {
  const c = col(it.color), done = it.type === 'task' && isDone(it, d);
  const lead = it.type === 'task' ? `<button class="lead" data-act="toggle" data-id="${it.id}" data-day="${d}" aria-label="${done ? 'Décocher' : 'Cocher'} ${esc(it.title)}"><span class="bx" style="--c:${c}"></span></button>`
    : `<span class="lead"><span class="dot" style="--c:${c}"></span></span>`;
  const meta = it.type === 'event' ? `<span class="tm">${IC.clock}${timeLabel(it)}${recurring(it) ? ' · ' + REPS[it.repeat].toLowerCase() : ''}</span>${chipsFor(it, d)}` : chipsFor(it, d);
  return `<div class="li ${done ? 'done' : ''}">${lead}<button class="body" data-act="open" data-id="${it.id}" data-day="${d}"><span class="ttl">${prioMark(it)}${esc(it.title)}</span>${meta}</button></div>`;
}
function miniMonth(d, opt = {}) {
  const c = fromYmd(d), first = ymd(new Date(c.getFullYear(), c.getMonth(), 1)), start = weekStart(first), t = today(), ws = weekStart(d);
  let h = '<span></span>' + WD1.map(w => `<b>${w}</b>`).join('');
  for (let i = 0; i < 42; i++) {
    const x = addDays(start, i), xd = fromYmd(x); if (i % 7 === 0) { if (i >= 28 && xd.getMonth() !== c.getMonth()) break; h += `<i>${isoWeek(x)}</i>`; }
    const out = xd.getMonth() !== c.getMonth();
    const inweek = opt.week && x >= ws && x <= addDays(ws, 6);
    h += `<button class="${out ? 'o' : ''} ${i % 7 > 4 ? 'we' : ''} ${x === t ? 't0' : ''} ${!opt.week && x === d ? 'sel' : ''} ${inweek ? 'inweek' : ''} ${itemsOn(x).length ? 'has' : ''}" data-act="${opt.week ? 'goweek' : 'goday'}" data-day="${x}">${xd.getDate()}</button>`;
  }
  return `<div class="mini">${h}</div>`;
}
const pageHead = (title, left = '', right = '', accent = '') => `<div class="ph" ${accent ? `style="--accent:${accent}"` : ''}><span class="side">${left}</span><h2>${title}</h2><span class="side r">${right}</span></div>`;
const navBtns = `<button class="ibtn" data-act="prev" aria-label="Précédent">${IC.left}</button><button class="ibtn" data-act="next" aria-label="Suivant">${IC.right}</button>`;

/* ---------- JOUR ---------- */
function lanes(list) {
  const evs = list.map(it => { const s = toMin(it.start); let e = it.type === 'event' ? toMin(it.end) : null; if (e == null || e <= s) e = s + (it.type === 'event' ? 60 : 30); return { it, s, e: Math.min(e, 1440) }; }).sort((a, b) => a.s - b.s || b.e - a.e);
  const out = []; let cl = [], end = -1;
  const flush = () => { const cols = []; for (const ev of cl) { let c = cols.findIndex(x => x <= ev.s); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = ev.e; ev.col = c; } cl.forEach(ev => ev.n = cols.length); out.push(...cl); cl = []; };
  for (const ev of evs) { if (cl.length && ev.s >= end) { flush(); end = -1; } cl.push(ev); end = Math.max(end, ev.e); }
  if (cl.length) flush();
  return out;
}
function pDayLeft() {
  const d = S.cursor, c = fromYmd(d), list = itemsOn(d);
  const ord = [...list.filter(i => i.type === 'event'), ...list.filter(i => i.type === 'task' && !isDone(i, d)), ...list.filter(i => i.type === 'task' && isDone(i, d))];
  return `<div class="dhead"><div class="bigd ${d === today() ? 'is-today' : ''}"><small>${MONTHS[c.getMonth()]} ${c.getFullYear()}</small><b>${c.getDate()}</b><span>${WD[(c.getDay() + 6) % 7]}, semaine ${isoWeek(d)}</span></div>${miniMonth(d)}</div>
    <div class="ruled">${ord.map(it => li(it, d)).join('')}${ord.length ? '' : '<p class="empty">Rien de prévu. Touche + pour ajouter.</p>'}<div style="height:150px"></div></div>`;
}
function pDayRight() {
  const d = S.cursor, list = itemsOn(d), H = 56, untimed = list.filter(i => !timed(i));
  const hours = [...Array(24)].map((_, h) => `<div class="hr"><span>${pad(h)}:00</span></div>`).join('');
  const blocks = lanes(list.filter(timed)).map(ev => {
    const w = 100 / ev.n, it = ev.it, done = it.type === 'task' && isDone(it, d), c = col(it.color);
    return `<button class="blk ${it.type} ${done ? 'done' : ''}" style="--c:${c};top:${ev.s * H / 60 + 1}px;height:${Math.max((ev.e - ev.s) * H / 60, 26) - 2}px;left:calc(${ev.col * w}% + 2px);width:calc(${w}% - 4px)" data-act="open" data-id="${it.id}" data-day="${d}">
      <b>${it.type === 'task' ? `<span class="bx ${done ? 'done' : ''}" style="--c:${c}"></span>` : ''}${prioMark(it)}${esc(it.title)}</b>${ev.e - ev.s >= 60 ? `<span>${timeLabel(it)}${it.notes ? ' · ' + esc(it.notes.split('\n')[0]) : ''}</span>` : ''}</button>`;
  }).join('');
  let now = '';
  if (d === today()) { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); now = `<div class="now" style="top:${m * H / 60}px"><span>${hhmm(m)}</span></div>`; }
  return `<div class="tlwrap"><div class="allday"><span>Journée</span><div class="its">${untimed.map(it => `<button class="ad" style="--c:${col(it.color)}" data-act="open" data-id="${it.id}" data-day="${d}">${it.type === 'task' ? `<span class="bx" style="--c:${col(it.color)}"></span>` : IC.note}${esc(it.title)}</button>`).join('') || '<span></span>'}</div></div>
    <div class="tl"><div>${hours}</div><div class="tlc" data-act="slot" data-day="${d}">${blocks}${now}</div></div></div>`;
}

/* ---------- SEMAINE ---------- */
function wItem(it, d) {
  const c = col(it.color);
  if (it.type === 'task') {
    const done = isDone(it, d);
    return `<div class="wtd ${done ? 'done' : ''}"><button class="bx ${done ? 'done' : ''}" style="--c:${c}" data-act="toggle" data-id="${it.id}" data-day="${d}" aria-label="Cocher ${esc(it.title)}"></button><button class="wi" data-act="open" data-id="${it.id}" data-day="${d}"><span class="tx">${it.start ? `<time>${it.start}</time>` : ''}${prioMark(it)}${esc(it.title)}</span></button></div>`;
  }
  if (!timed(it)) return `<button class="wi ad2" style="--c:${c}" data-act="open" data-id="${it.id}" data-day="${d}"><span class="tx">${esc(it.title)}</span></button>`;
  return `<button class="wi" style="--c:${c}" data-act="open" data-id="${it.id}" data-day="${d}"><span class="d"></span><span class="tx"><time>${it.start}</time>${esc(it.title)}</span></button>`;
}
function wDay(d, i) {
  const list = itemsOn(d), max = 8;
  return `<section class="wd ${d === today() ? 'today' : ''}" data-act="newat" data-day="${d}"><button class="wd-h" data-act="goday" data-day="${d}"><b>${fromYmd(d).getDate()}</b><span>${WD[i]}</span></button>
    ${list.slice(0, max).map(it => wItem(it, d)).join('')}${list.length > max ? `<button class="more" data-act="goday" data-day="${d}">+ ${list.length - max} de plus</button>` : ''}</section>`;
}
function pWeek(side) {
  const ws = weekStart(S.cursor), days = [...Array(7)].map((_, i) => addDays(ws, i));
  if (side === 'l') return `<div class="wkp">${days.slice(0, 4).map((d, i) => wDay(d, i)).join('')}</div>`;
  const wn = weekNote(ws), we = addDays(ws, 6);
  return `<div class="wkp">${days.slice(4).map((d, i) => wDay(d, i + 4)).join('')}<section class="wk-extra">
    <div style="font-weight:900">${F.dm.format(fromYmd(ws))} – ${F.dm.format(fromYmd(we))} · semaine ${isoWeek(ws)}</div>${miniMonth(S.cursor, { week: true })}
    <button class="wk-note" data-act="${wn ? 'open' : 'weeknote'}" data-id="${wn ? wn.id : ''}" data-day="${ws}"><b>Notes</b>${wn ? `<p>${esc(wn.notes || wn.title)}</p>` : '<p class="phd">Touche pour écrire…</p>'}</button></section></div>`;
}

/* ---------- MOIS ---------- */
function pMonth() {
  const c = fromYmd(S.cursor), first = ymd(new Date(c.getFullYear(), c.getMonth(), 1)), last = ymd(new Date(c.getFullYear(), c.getMonth() + 1, 0));
  const start = weekStart(first), n = dayDiff(start, addDays(weekStart(last), 6)) + 1, t = today();
  let cells = '';
  for (let i = 0; i < n; i++) {
    const d = addDays(start, i), dd = fromYmd(d), list = itemsOn(d).filter(it => it.repeat !== 'daily'), out = dd.getMonth() !== c.getMonth();
    cells += `<button class="mc ${out ? 'out' : ''} ${d === t ? 't0' : ''} ${d === S.cursor ? 'sel' : ''}" data-act="pick" data-day="${d}" aria-label="${cap(F.long.format(dd))}"><span class="n">${dd.getDate()}</span>${list.slice(0, 4).map(it => `<i class="${it.type === 'task' && isDone(it, d) ? 'done' : ''}" style="--c:${col(it.color)}">${it.priority ? '!'.repeat(it.priority) + ' ' : ''}${esc(it.title)}</i>`).join('')}${list.length > 4 ? `<span class="more">+${list.length - 4}</span>` : ''}</button>`;
  }
  return `<div class="mhead"><h2>${MONTHS[c.getMonth()]}</h2><small>${c.getFullYear()}</small><span style="flex:1"></span>${navBtns}</div>
    <div class="wdh">${WD.map((w, i) => `<span><b>${w}</b><i>${WD1[i]}</i></span>`).join('')}</div><div class="mg">${cells}</div>`;
}

/* ---------- ANNÉE ---------- */
function pYear() {
  const y = fromYmd(S.cursor).getFullYear(), t = today(), busy = new Map();
  for (let d = `${y}-01-01`; d <= `${y}-12-31`; d = addDays(d, 1)) { const l = itemsOn(d).filter(it => it.repeat !== 'daily'); if (l.length) busy.set(d, l[0].color); }
  let h = '';
  for (let m = 0; m < 12; m++) {
    const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
    let dd = WD1.map(w => `<b>${w}</b>`).join('') + '<span></span>'.repeat(off);
    for (let d = 1; d <= nd; d++) { const k = `${y}-${pad(m + 1)}-${pad(d)}`; dd += `<button class="${busy.has(k) ? 'has' : ''} ${k === t ? 't0' : ''}" style="--c:${col(busy.get(k))}" data-act="goday" data-day="${k}">${d}</button>`; }
    h += `<div class="ym"><button data-act="gomonth" data-day="${ymd(first)}">${MONTHS[m]}</button><div class="dd">${dd}</div></div>`;
  }
  return `<div class="mhead"><h2>${y}</h2><span style="flex:1"></span>${navBtns}</div><div class="yg">${h}</div>`;
}

/* ---------- TÂCHES ---------- */
/* Une tâche cochée aujourd'hui reste à sa place, barrée, en bas de sa section.
   Elle ne part dans « Faites » que le lendemain. */
const doneToday = it => it.done && !!it.doneAt && ymd(new Date(it.doneAt)) === today();
const keepVisible = it => recurring(it) || !it.done || doneToday(it);
const taskSort = (a, b) => isDone(a[0], a[1]) - isDone(b[0], b[1]) || (a[0].date ? a[1] : '9').localeCompare(b[0].date ? b[1] : '9') || byTime(a[0], b[0]) || b[0].priority - a[0].priority;
const notDone = arr => arr.filter(([it, d]) => !isDone(it, d));
function taskGroups() {
  const t = today(), in7 = addDays(t, 7), g = { late: [], today: [], soon: [], none: [], all: [], done: [] };
  for (const it of db.items.filter(i => i.type === 'task')) {
    if (recurring(it)) {
      const nx = occursOn(it, t) ? t : nextOcc(it, t);
      if (nx === t) g.today.push([it, t]);
      const nx2 = occursOn(it, t) && isDone(it, t) ? nextOcc(it, addDays(t, 1)) : nx;
      if (nx2 && nx2 > t && nx2 <= in7) g.soon.push([it, nx2]);
      if (nx) g.all.push([it, nx]);
      continue;
    }
    const keep = keepVisible(it), d = it.date || t;
    if (keep) g.all.push([it, d]); else g.done.push([it, d]);
    if (!it.date) { if (keep) g.none.push([it, t]); }
    else if (it.date === t) g.today.push([it, t]);
    else if (it.date < t) { if (keep) g.late.push([it, it.date]); }
    else if (it.date <= in7) g.soon.push([it, it.date]);
  }
  for (const k of ['late', 'today', 'soon', 'all', 'none']) g[k].sort(taskSort);
  g.done.sort((a, b) => b[0].doneAt - a[0].doneAt);
  return g;
}
function listNames() {
  const m = new Map(prefs.lists.map(n => [n, { n: 0, color: 'note' }]));
  for (const it of db.items) if (it.type === 'task' && it.list) { if (!m.has(it.list)) m.set(it.list, { n: 0, color: it.color }); const d = recurring(it) ? today() : it.date; if (!isDone(it, d)) m.get(it.list).n++; }
  return [...m].sort((a, b) => a[0].localeCompare(b[0]));
}
function pTasksLeft() {
  const g = taskGroups(), t = today();
  const cards = [['today', "Aujourd'hui", notDone(g.today).length + notDone(g.late).length, 'rdv', IC.cal], ['soon', 'À venir (7 jours)', notDone(g.soon).length, 'cours', IC.cal], ['none', 'Sans date', notDone(g.none).length, 'note', IC.dash], ['all', 'Toutes à faire', notDone(g.all).length, 'violet', IC.inbox]];
  return `<div class="tasksL"><div class="dash">${cards.map(([k, l, n, c, ic]) => `<button class="dcard" style="--c:${col(c)}" data-act="tf" data-f="${k}" aria-pressed="${S.tf === k}"><span class="ic">${ic}</span><b>${n}</b><span>${l}</span></button>`).join('')}</div>
    <div class="lsec"><h3>Listes</h3>${listNames().map(([name, v]) => `<button class="lrow" style="--c:${col(v.color)}" data-act="tf" data-f="list:${esc(name)}" aria-pressed="${S.tf === 'list:' + name}">${IC.list}<span>${esc(name)}</span><small>${v.n}</small></button>`).join('')}
    <button class="lrow add" data-act="newlist">${IC.plusc}<span>Nouvelle liste</span></button></div></div>`;
}
function pTasksRight() {
  const g = taskGroups(), t = today();
  const rows = arr => arr.map(([it, d]) => li(it, d)).join('');
  let title, body = '';
  if (S.tf.startsWith('list:')) {
    const name = S.tf.slice(5); title = name;
    const items = db.items.filter(i => i.type === 'task' && i.list === name).map(it => [it, recurring(it) ? (nextOcc(it, t) || t) : (it.date || t)]);
    const main = items.filter(([it]) => keepVisible(it)).sort(taskSort), old = items.filter(([it]) => !keepVisible(it)).sort((a, b) => b[0].doneAt - a[0].doneAt);
    body = rows(main) + (old.length ? `<div class="sech">Faites</div>${rows(old)}` : '');
  } else if (S.tf === 'today') { title = "Aujourd'hui"; body = (g.late.length ? `<div class="sech late">En retard</div>${rows(g.late)}<div class="sech">Aujourd'hui</div>` : '') + rows(g.today); }
  else if (S.tf === 'soon') { title = 'À venir'; body = rows(g.soon); }
  else if (S.tf === 'none') { title = 'Sans date'; body = rows(g.none); }
  else { title = 'Toutes à faire'; body = rows(g.all) + (g.done.length ? `<div class="sech">Faites</div>${rows(g.done.slice(0, 20))}` : ''); }
  const ph = S.tf === 'today' ? "Ajouter une tâche pour aujourd'hui" : S.tf.startsWith('list:') ? `Ajouter dans « ${esc(S.tf.slice(5))} »` : 'Ajouter une tâche';
  return pageHead(esc(title), '', `<button class="ibtn" data-act="new" aria-label="Nouvelle tâche">${IC.plus}</button>`, 'var(--violet)')
    + `<div class="ruled"><form class="qadd" data-form="quick">${IC.plusc}<input name="q" placeholder="${ph}…" maxlength="200" aria-label="Nouvelle tâche"></form>${body || '<p class="empty">Rien ici. Bien joué !</p>'}<div style="height:220px"></div></div>`;
}

/* ---------- NOTES ---------- */
function notesFiltered() {
  const q = S.q.trim().toLowerCase();
  return db.items.filter(i => i.type === 'note' && (S.ncat === 'all' || i.category === S.ncat) && (!q || (i.title + '\n' + i.notes).toLowerCase().includes(q))).sort((a, b) => b.updatedAt - a.updatedAt);
}
function hl(s) { const q = S.q.trim(), e = esc(s); if (!q) return e; const qe = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return e.replace(new RegExp(qe, 'gi'), m => `<mark>${m}</mark>`); }
function notesList() {
  const notes = notesFiltered();
  if (!notes.length) return `<p class="empty">${S.q ? `Aucune note ne contient « ${esc(S.q)} ».` : 'Aucune note ici. Touche + pour en écrire une.'}</p>`;
  const sel = S.nsel && notes.some(n => n.id === S.nsel) ? S.nsel : notes[0].id;
  return notes.map(n => `<button class="ncard" style="--c:${col(n.color)}" data-act="nsel" data-id="${n.id}" aria-current="${isWide() && n.id === sel}">${n.photo ? `<img src="${n.photo}" alt="">` : ''}<span class="nb"><b>${hl(n.title)}</b><p>${hl(n.notes)}</p><small>${cap(F.short.format(new Date(n.updatedAt)))}${n.category ? ' · ' + CATS[n.category] : ''}</small></span></button>`).join('');
}
function pNotesLeft() { return `<div class="notesL"><label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="nq" placeholder="Rechercher dans les notes" value="${esc(S.q)}" aria-label="Rechercher"></label><div id="nlist">${notesList()}</div></div>`; }
function pNotesRight() {
  const notes = notesFiltered(), n = notes.find(x => x.id === S.nsel) || notes[0];
  if (!n) return pageHead('Notes', '', `<button class="ibtn" data-act="new" aria-label="Nouvelle note">${IC.plus}</button>`, 'var(--sport)') + '<p class="empty">Choisis ou crée une note.</p>';
  return pageHead(esc(n.title), '', `<button class="ibtn" data-act="open" data-id="${n.id}" aria-label="Modifier">${IC.edit}</button><button class="ibtn" data-act="new" aria-label="Nouvelle note">${IC.plus}</button>`, 'var(--sport)')
    + `<div class="ndet"><div class="dt">${cap(F.full.format(new Date(n.updatedAt)))}</div>${n.category ? `<span class="ch l cat" style="--c:${col(CATC[n.category])}">${CATS[n.category]}</span>` : ''}${n.photo ? `<img src="${n.photo}" alt="">` : n.ph ? '<p class="ph-away">Photo sur un autre appareil</p>' : ''}<p>${esc(n.notes)}</p></div>`;
}

/* ---------- rendu principal ---------- */
function render() {
  renderTabs();
  const sp = $('#spread'), two = ['day', 'week', 'tasks', 'notes'].includes(S.page);
  sp.classList.toggle('two', two);
  const L = { day: pDayLeft, week: () => pWeek('l'), tasks: pTasksLeft, notes: pNotesLeft }, R = { day: pDayRight, week: () => pWeek('r'), tasks: pTasksRight, notes: pNotesRight };
  const keep = [...sp.querySelectorAll('.pg')].map(p => p.scrollTop);
  sp.innerHTML = two ? `<section class="pg pg-l">${L[S.page]()}</section><section class="pg pg-r">${R[S.page]()}</section>` : `<section class="pg pg-full">${S.page === 'month' ? pMonth() : pYear()}</section>`;
  const key = S.page + S.cursor;
  const pgs = sp.querySelectorAll('.pg');
  if (key !== render.key) {
    render.key = key;
    if (!isWide()) sp.scrollTop = 0;
    if (S.page === 'day') { const r = sp.querySelector('.pg-r'), g = r.querySelector('.tlc'); const h = S.cursor === today() ? Math.max(new Date().getHours() - 3, 0) : 7; const top = g.offsetTop - 10 + h * 56; (isWide() ? r : sp).scrollTop = isWide() ? top : 0; }
  } else pgs.forEach((p, i) => { if (keep[i] != null) p.scrollTop = keep[i]; });
}
/* ---------- changement de page : la page se plie ----------
   On attrape la feuille à une hauteur donnée (là où est le doigt) : ce point G du bord suit le point P.
   Le pli est la médiatrice de G et P ; la partie soulevée est la réflexion de la feuille, on y voit le verso
   (la page suivante) avec l'ombre du pli. Attrapée en haut, le coin plonge ; en bas, il remonte ; au milieu, pli droit.
   Double page (grand écran) : vers l'avant la feuille de droite part à gauche, vers l'arrière l'inverse.
   Page seule ou téléphone : la feuille part vers la gauche (avant) ou revient se poser (arrière). */
const FLIP_MS = 900;
let flipOv = null, tapY = null;
// garde le côté s·((X−M)·n) ≥ 0 d'un polygone (Sutherland–Hodgman sur un seul demi-plan)
function clipHalf(poly, n, M, s) {
  const out = [], f = X => s * ((X[0] - M[0]) * n[0] + (X[1] - M[1]) * n[1]);
  for (let i = 0; i < poly.length; i++) {
    const A = poly[i], B = poly[(i + 1) % poly.length], fa = f(A), fb = f(B);
    if (fa >= 0) out.push(A);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
  }
  return out;
}
const polyCss = pts => pts.length >= 3 ? `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})` : 'polygon(0 0,0 0,0 0)';
/* Prépare la feuille : instantané de l'ancienne page, nouvelle page rendue dessous, calque au-dessus.
   grabY = hauteur (en px dans la double page) où la feuille est attrapée. */
function buildCurl(dir, change, grabY) {
  const sp = $('#spread');
  if (flipOv) { flipOv.remove(); flipOv = null; }
  const wide = isWide();
  const snap = () => ({ two: wide && sp.classList.contains('two'), top: sp.scrollTop, pgs: [...sp.querySelectorAll(':scope > .pg')].map(p => ({ el: p.cloneNode(true), top: p.scrollTop })) });
  const A = snap();
  change(); render();
  const B = snap();
  const W = sp.clientWidth, H = sp.clientHeight, fwd = dir > 0;
  const mk = (cls, css = {}) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, css); return d; };
  const put = (box, item) => { item.el.classList.add('clone'); item.el.inert = true; box.appendChild(item.el); return box; };
  const sheetOf = st => { const inner = mk('sheet-in', { display: wide ? 'grid' : 'block', gridTemplateColumns: st.two ? '1fr 1fr' : '1fr', height: wide ? H + 'px' : 'auto', transform: `translateY(${-st.top}px)` }); st.pgs.forEach(it => put(inner, it)); return inner; };
  // c : géométrie de la feuille qui tourne (reliure en x = spine, côté +1 à droite / −1 à gauche, largeur w)
  let c;
  if (A.two && B.two && A.pgs.length === 2 && B.pgs.length === 2) {
    const h = W / 2;
    c = { spine: h, side: fwd ? 1 : -1, w: h, rev: false, front: A.pgs[fwd ? 1 : 0], back: B.pgs[fwd ? 0 : 1], base: { item: A.pgs[fwd ? 0 : 1], x: fwd ? 0 : h, w: h } };
  } else c = fwd ? { spine: 0, side: 1, w: W, rev: false, front: sheetOf(A) } : { spine: 0, side: 1, w: W, rev: true, front: sheetOf(B), base: { sheet: sheetOf(A), x: 0, w: W } };
  const { spine, side, w } = c, px = side > 0 ? spine : spine - w;
  const ov = mk('flip-ov', { top: sp.scrollTop + 'px', height: H + 'px' }); ov.setAttribute('aria-hidden', 'true');
  const box = (cls, x, wd) => mk(cls, { left: x + 'px', width: wd + 'px' });
  if (c.base) { const b = box('pbox', c.base.x, c.base.w); c.base.item ? put(b, c.base.item) : b.appendChild(c.base.sheet); ov.appendChild(b); }
  const reveal = box('rbox', px, w), rStrip = mk('strip'); reveal.appendChild(rStrip);
  const flat = box('pbox', px, w); c.front.el ? put(flat, c.front) : flat.appendChild(c.front);
  const flapW = mk('flapw'), flap = mk('flap', { width: w + 'px', height: H + 'px' });
  if (c.back) put(flap, c.back); else flap.appendChild(mk('blank'));
  const fStrip = mk('strip'); flap.appendChild(fStrip); flapW.appendChild(flap);
  ov.append(reveal, flat, flapW);
  sp.appendChild(ov); flipOv = ov;
  [...A.pgs, ...B.pgs].forEach(it => { if (it.el.isConnected) it.el.scrollTop = it.top; });

  const fx = u => side > 0 ? u : w - u;      // coordonnée sur la feuille -> recto
  const bx = u => side > 0 ? w - u : u;      // coordonnée sur la feuille -> verso
  const rect = [[0, 0], [w, 0], [w, H], [0, H]];
  const strip = (el, q, m, len, bg) => { el.style.width = len.toFixed(1) + 'px'; el.style.background = bg; el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) rotate(${Math.atan2(m[1], m[0])}rad) translateY(-3000px)`; };
  const y0 = Math.min(H - 4, Math.max(4, grabY ?? H * .05));
  const G = [w, y0], OPEN = [-w, y0];                       // point attrapé, et sa place une fois la page tournée
  const zone = y0 < H / 3 ? 1 : y0 > H * 2 / 3 ? -1 : 0;     // haut : le coin plonge, bas : il remonte, milieu : pli droit
  const r1 = Math.hypot(w, y0), r2 = Math.hypot(w, H - y0);
  // la feuille tient à la reliure : P ne peut pas s'éloigner plus que G des deux bouts de la reliure
  const hold = P => { for (let i = 0; i < 2; i++) for (const [sy, r] of [[0, r1], [H, r2]]) { const dx = P[0], dy = P[1] - sy, d = Math.hypot(dx, dy); if (d > r) P = [dx * r / d, sy + dy * r / d]; } return P; };
  const k = { c, ov, w, H, G, OPEN, zone, P: c.rev ? OPEN : G, rev: c.rev, done: () => { if (flipOv === ov) { ov.remove(); flipOv = null; } } };
  k.set = P0 => {
    const P = k.P = hold(P0), d = [P[0] - G[0], P[1] - G[1]], len = Math.hypot(d[0], d[1]);
    if (len < .5) { flat.style.clipPath = 'none'; reveal.style.clipPath = flap.style.clipPath = 'polygon(0 0,0 0,0 0)'; return; }
    const e = Math.min(1, len / (2 * w));
    const n = [d[0] / len, d[1] / len], M = [(G[0] + P[0]) / 2, (G[1] + P[1]) / 2];
    const keep = clipHalf(rect, n, M, 1), lift = clipHalf(rect, n, M, -1);
    flat.style.clipPath = keep.length ? polyCss(keep.map(([u, v]) => [fx(u), v])) : 'polygon(0 0,0 0,0 0)';
    reveal.style.clipPath = polyCss(lift.map(([u, v]) => [fx(u), v]));
    flap.style.clipPath = polyCss(lift.map(([u, v]) => [bx(u), v]));
    const refl = ([u, v]) => { const k = 2 * ((u - M[0]) * n[0] + (v - M[1]) * n[1]); return [u - k * n[0], v - k * n[1]]; };
    const at = (a, b) => { const r = refl([side > 0 ? w - a : a, b]); return [spine + side * r[0], r[1]]; };
    const o = at(0, 0), ax = at(1, 0), ay = at(0, 1);
    flap.style.transform = `matrix(${ax[0] - o[0]},${ax[1] - o[1]},${ay[0] - o[0]},${ay[1] - o[1]},${o[0]},${o[1]})`;
    const depth = Math.max(1, ...lift.map(([u, v]) => (M[0] - u) * n[0] + (M[1] - v) * n[1]));
    const fade = Math.min(1, e * 7) * (1 - Math.pow(e, 4));
    strip(rStrip, [fx(M[0]), M[1]], [side > 0 ? -n[0] : n[0], -n[1]], Math.min(220, 40 + depth * .5), `linear-gradient(to right, rgb(0 0 0/${(.45 * fade).toFixed(3)}), transparent)`);
    strip(fStrip, [bx(M[0]), M[1]], [side > 0 ? n[0] : -n[0], -n[1]], depth, 'linear-gradient(to right, rgb(0 0 0/.24) 0, rgb(255 255 255/.55) 7%, rgb(255 255 255/.14) 28%, rgb(0 0 0/.03) 65%, rgb(0 0 0/.16) 100%)');
  };
  k.set(k.P);
  return k;
}
/* Anime le point P de P0 à P1. Une animation « témoin » donne l'avancement :
   le navigateur la joue, et la vidéo peut la piloter image par image. */
function runCurl(k, P0, P1, ms, bump, then) {
  const drv = k.ov.animate([{ opacity: 1 }, { opacity: 1 }], { duration: ms, fill: 'forwards' });
  const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const tick = () => {
    const e = ease(Math.min(1, Math.max(0, (Number(drv.currentTime) || 0) / ms)));
    k.set([P0[0] + (P1[0] - P0[0]) * e, P0[1] + (P1[1] - P0[1]) * e + k.zone * k.H * bump * Math.sin(Math.PI * e)]);
  };
  window.__curlTick = tick; tick();
  const loop = () => { if (!k.ov.isConnected || drv.playState === 'finished') return; tick(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  let fin = false;
  const end = () => { if (fin) return; fin = true; tick(); then(); };
  drv.finished.then(end, end);
  setTimeout(end, ms + 600);
}
function flipTo(dir, change, grabY) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { if (flipOv) { flipOv.remove(); flipOv = null; } change(); render(); return; }
  if (grabY == null && tapY != null) { const r = $('#spread').getBoundingClientRect(); grabY = tapY - r.top; }
  tapY = null;
  const k = buildCurl(dir, change, grabY);
  runCurl(k, k.rev ? k.OPEN : k.G, k.rev ? k.G : k.OPEN, FLIP_MS, .26, k.done);
}
function samePage(p, a, b) {
  if (p === 'day') return a === b;
  if (p === 'week') return weekStart(a) === weekStart(b);
  if (p === 'month') return a.slice(0, 7) === b.slice(0, 7);
  if (p === 'year') return a.slice(0, 4) === b.slice(0, 4);
  return true;
}
/* Toute navigation passe ici : la page tourne si on change de vue, de date ou d'onglet. */
function navTo({ page = S.page, cursor = S.cursor, dir, also, force } = {}) {
  const apply = () => { S.page = page; S.cursor = cursor; also?.(); };
  if (page !== S.page) { prefs.page = page; savePrefs(); }
  if (!force && page === S.page && samePage(page, S.cursor, cursor)) { apply(); render(); return; }
  const pi = PAGES.findIndex(x => x[0] === page), pj = PAGES.findIndex(x => x[0] === S.page);
  flipTo(dir ?? (page !== S.page ? (pi > pj ? 1 : -1) : (cursor >= S.cursor ? 1 : -1)), apply);
}
const stepCursor = n => { const c = S.cursor; return S.page === 'day' ? addDays(c, n) : S.page === 'week' ? addDays(c, 7 * n) : S.page === 'month' ? addMonths(c, n) : addMonths(c, 12 * n); };
function step(n) {
  if (!CAL.includes(S.page)) return;
  navTo({ dir: n, cursor: stepCursor(n) });
}
const goPage = p => navTo({ page: p });

/* ---------- éditeur ---------- */
const ed = $('#ed'), edf = $('#edf'), E = edf.elements;
E.repeat.innerHTML = Object.entries(REPS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
E.remind.innerHTML = Object.entries(REMS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
E.category.innerHTML = '<option value="">Aucune</option>' + Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('#edColors').innerHTML = Object.entries(COLORS).map(([k, v]) => `<input type="radio" name="color" value="${k}" style="--c:var(--${k})" aria-label="${v}" title="${v}">`).join('');
let editing = null, editWeek = '', editPhoto = '', editSubs = [], editPrio = 0;
const TITLES = { event: ['Nouvel événement', "Modifier l'événement"], task: ['Nouvelle tâche', 'Modifier la tâche'], note: ['Nouvelle note', 'Modifier la note'] };
function setType(t) {
  edf.dataset.type = t;
  edf.querySelectorAll('#edType button').forEach(b => b.setAttribute('aria-pressed', b.dataset.type === t));
  $('#lblStart').textContent = t === 'task' ? 'Heure' : 'Début';
  $('#edTitle').textContent = TITLES[t][editing ? 1 : 0];
  syncForm();
}
function syncForm() { edf.classList.toggle('allday', edf.dataset.type === 'event' && E.allDay.checked); edf.classList.toggle('repeats', E.repeat.value !== 'none'); }
function showPhoto() { const im = $('#phPrev'); im.hidden = !editPhoto; if (editPhoto) im.src = editPhoto; $('#phDel').hidden = !editPhoto; $('#phBtn').textContent = editPhoto ? 'Changer' : 'Ajouter une photo'; }
function showSubs() {
  $('#subList').innerHTML = editSubs.map((s, i) => `<div class="sub-row ${s.done ? 'done' : ''}"><button type="button" class="bx" style="--c:var(--perso)" data-act="subtoggle" data-i="${i}" aria-label="Cocher"></button><span>${esc(s.t)}</span><button type="button" class="x" data-act="subdel" data-i="${i}" aria-label="Retirer">×</button></div>`).join('');
  $('#subCount').textContent = editSubs.length ? `${editSubs.filter(s => s.done).length}/${editSubs.length}` : '0';
}
function showPrio() { $('#prio').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.p === editPrio)); }
function openEditor(o = {}) {
  const it = o.id ? byId(o.id) : null; if (o.id && !it) return;
  editing = it ? it.id : null; editWeek = it ? it.week : (o.week || ''); editPhoto = it ? it.photo : ''; editSubs = it ? it.subtasks.map(s => ({ ...s })) : []; editPrio = it ? it.priority : 0;
  edf.reset(); edf.classList.toggle('new', !it);
  $('#listNames').innerHTML = listNames().map(([n]) => `<option value="${esc(n)}">`).join('');
  setType(it ? it.type : o.type || 'event');
  const now = new Date(), defStart = o.start || hhmm(Math.min((now.getHours() + 1) * 60, 23 * 60));
  E.title.value = it ? it.title : (o.title || ''); E.url.value = it ? it.url : '';
  E.date.value = it ? it.date : (o.date ?? S.cursor);
  E.allDay.checked = it ? it.allDay : false;
  E.start.value = it ? it.start : (edf.dataset.type === 'event' ? defStart : '');
  E.end.value = it ? it.end : (edf.dataset.type === 'event' ? hhmm(Math.min(toMin(defStart) + 60, 23 * 60 + 59)) : '');
  E.repeat.value = it ? it.repeat : 'none'; E.until.value = it ? it.until : '';
  E.remind.value = it ? it.remind : ''; E.notes.value = it ? it.notes : '';
  E.list.value = it ? it.list : (o.list || ''); E.category.value = it ? it.category : (o.category || '');
  const c = it ? it.color : o.color || (edf.dataset.type === 'note' ? 'note' : edf.dataset.type === 'task' ? 'note' : 'rdv');
  for (const r of edf.querySelectorAll('[name=color]')) r.checked = r.value === c;
  showPhoto(); showSubs(); showPrio(); syncForm(); ed.showModal();
  $('#edf .ed-body').scrollTop = 0;
  if (!it) setTimeout(() => E.title.focus(), 60);
}
E.start.addEventListener('change', () => { if (edf.dataset.type === 'event' && E.start.value && (!E.end.value || toMin(E.end.value) <= toMin(E.start.value))) E.end.value = hhmm(Math.min(toMin(E.start.value) + 60, 23 * 60 + 59)); });
E.allDay.addEventListener('change', syncForm); E.repeat.addEventListener('change', syncForm);
$('#subNew').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } });
function addSub() { const v = $('#subNew').value.trim(); if (!v) return; editSubs.push({ t: v, done: false }); $('#subNew').value = ''; showSubs(); }
$('#phFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const bmp = await createImageBitmap(f), k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    editPhoto = c.toDataURL('image/jpeg', .78); showPhoto();
  } catch { toast('Image non reconnue'); }
});
edf.addEventListener('submit', e => {
  e.preventDefault();
  const type = edf.dataset.type, title = E.title.value.trim();
  if (!title) { E.title.focus(); toast('Donne un titre'); return; }
  if ($('#subNew').value.trim()) addSub();
  const base = editing ? byId(editing) : { id: uid(), createdAt: Date.now() };
  const it = { ...base, type, title, notes: E.notes.value.trim(), color: edf.querySelector('[name=color]:checked')?.value || 'rdv', photo: editPhoto, updatedAt: Date.now() };
  if (type === 'note') Object.assign(it, { date: '', start: '', end: '', allDay: false, repeat: 'none', until: '', remind: '', week: editWeek, list: '', url: '', priority: 0, subtasks: [], category: E.category.value });
  else {
    it.url = E.url.value.trim(); it.week = ''; it.category = '';
    it.date = E.date.value || (type === 'event' ? S.cursor : '');
    it.repeat = it.date ? E.repeat.value : 'none'; it.until = it.repeat !== 'none' ? E.until.value : '';
    it.remind = it.date ? E.remind.value : '';
    if (type === 'event') { it.allDay = E.allDay.checked || !E.start.value; it.start = it.allDay ? '' : E.start.value; it.end = it.allDay ? '' : E.end.value; it.list = ''; it.priority = 0; it.subtasks = []; }
    else { it.allDay = false; it.start = E.start.value; it.end = ''; it.list = E.list.value.trim(); it.priority = editPrio; it.subtasks = editSubs; }
    if (it.remind !== '' && base.remind !== it.remind) it.remindOn = true;
  }
  if (E.url.value.trim() && type !== 'note' && !it.url.match(/^https?:\/\//i)) it.url = 'https://' + it.url;
  const c = clean(it); const i = db.items.findIndex(x => x.id === c.id);
  i < 0 ? db.items.push(c) : (db.items[i] = c);
  if (type === 'note') S.nsel = c.id;
  save(); ed.close(); render(); toast(editing ? 'Modifié' : { event: 'Événement ajouté', task: 'Tâche ajoutée', note: 'Note ajoutée' }[type]);
});
ed.addEventListener('click', e => { if (e.target === ed) ed.close(); });
for (const d of ['#settings', '#searchDlg']) $(d).addEventListener('click', e => { if (e.target === $(d)) $(d).close(); });

/* ---------- recherche ---------- */
function searchRender() {
  const q = $('#sq').value.trim().toLowerCase(), t = today();
  if (!q) { $('#sres').innerHTML = '<p class="empty">Tape un mot : titre, note, liste…</p>'; return; }
  const hits = db.items.filter(i => (i.title + '\n' + i.notes + '\n' + i.list).toLowerCase().includes(q)).slice(0, 40);
  $('#sres').innerHTML = hits.length ? hits.map(i => { const d = i.type === 'note' ? '' : (recurring(i) ? nextOcc(i, t) : i.date) || '';
    return `<button data-act="sgo" data-id="${i.id}" data-day="${d}"><span class="d" style="--c:${col(i.color)}"></span><span><b>${esc(i.title)}</b><small>${{ event: 'Événement', task: 'Tâche', note: 'Note' }[i.type]}${d ? ' · ' + labelDate(d) : ''}${i.list ? ' · ' + esc(i.list) : ''}</small></span></button>`; }).join('') : '<p class="empty">Aucun résultat.</p>';
}
$('#sq').addEventListener('input', searchRender);

/* ---------- rappels ---------- */
const startMs = (it, d) => fromYmd(d).getTime() + (timed(it) ? toMin(it.start) : 9 * 60) * 6e4;
function banner(title, body) {
  const b = $('#banner');
  b.innerHTML = `<img src="icons/icon.svg" alt=""><div><small>Planless · maintenant</small><b>${esc(title)}</b><span>${esc(body)}</span></div>`;
  b.classList.add('show'); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('show'), 6000);
}
$('#banner').addEventListener('click', () => $('#banner').classList.remove('show'));
async function notify(it, d) {
  const mins = Math.round((startMs(it, d) - Date.now()) / 6e4);
  const when = it.remind === '1440' ? `Demain · ${timed(it) ? it.start : 'toute la journée'}` : mins > 0 ? `Dans ${mins} min · ${it.start}` : `Maintenant · ${it.start || ''}`;
  const body = when + (it.notes ? ' · ' + it.notes.split('\n')[0] : '');
  banner(it.title, body);
  if ('Notification' in window && Notification.permission === 'granted') {
    try { const reg = await navigator.serviceWorker?.getRegistration(); reg ? reg.showNotification(it.title, { body, tag: it.id + d, icon: 'icons/icon-192.png' }) : new Notification(it.title, { body }); } catch {}
  }
}
function upcomingReminders() {
  const t = today(), now = Date.now();
  return db.items.filter(i => i.type !== 'note' && i.remind !== '' && i.remindOn && i.date).map(it => {
    let d = recurring(it) ? nextOcc(it, t) : it.date;
    if (recurring(it) && d && startMs(it, d) < now) d = nextOcc(it, addDays(t, 1));
    return { it, d, ms: d ? startMs(it, d) : 0 };
  }).filter(r => r.d && r.ms >= now).sort((a, b) => a.ms - b.ms);
}
function checkReminders() {
  const now = Date.now();
  for (const d of [today(), addDays(today(), 1)]) for (const it of itemsOn(d)) {
    if (it.remind === '' || !it.remindOn || (it.type === 'task' && isDone(it, d))) continue;
    const start = startMs(it, d), at = start - Number(it.remind) * 6e4, key = it.id + '@' + d;
    if (db.fired[key] || now < at || now > start + 5 * 6e4) continue;
    db.fired[key] = now; save(); notify(it, d);
  }
  for (const k in db.fired) if (now - db.fired[k] > 9 * 864e5) delete db.fired[k];
}

/* ---------- import / export ---------- */
async function exportData() {
  const data = JSON.stringify({ app: 'planless', version: 2, exportedAt: new Date().toISOString(), items: db.items, lists: prefs.lists }, null, 2);
  const name = `planless-${today()}.json`, file = new File([data], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) { try { await navigator.share({ files: [file], title: 'Sauvegarde Planless' }); return; } catch {} }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Sauvegarde exportée');
}
$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()), items = (Array.isArray(d) ? d : d.items || []).map(clean).filter(Boolean);
    if (!items.length) throw 0;
    if (!confirm(`Importer ${items.length} élément(s) ? Ceux qui existent déjà seront mis à jour.`)) return;
    for (const it of items) { const i = db.items.findIndex(x => x.id === it.id); i < 0 ? db.items.push(it) : (db.items[i] = it); }
    if (Array.isArray(d.lists)) { prefs.lists = [...new Set([...prefs.lists, ...d.lists.filter(x => typeof x === 'string').map(x => x.slice(0, 40))])]; savePrefs(); }
    save(); render(); toast(`${items.length} élément(s) importé(s)`);
  } catch { toast('Fichier non reconnu'); }
});

/* ---------- thème et couverture ---------- */
function applyTheme() {
  const r = document.documentElement;
  prefs.theme === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', prefs.theme);
  const cv = COVERS[prefs.cover] || COVERS.plum;
  r.style.setProperty('--cover', cv);
  document.querySelector('meta[name=theme-color]').content = cv;
  document.querySelectorAll('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === prefs.theme));
  $('#coverSeg').innerHTML = Object.entries(COVERS).map(([k, v]) => `<button style="--cv:${v}" data-act="cover" data-v="${k}" aria-pressed="${prefs.cover === k}" aria-label="Couverture ${k}" title="${cap(k)}"></button>`).join('');
  const nb = $('#notifBtn'); if (nb) { const p = 'Notification' in window ? Notification.permission : 'unsupported'; nb.textContent = p === 'granted' ? 'Autorisées ✓' : p === 'unsupported' ? 'Non disponible' : 'Autoriser'; nb.disabled = p !== 'default'; }
}
const isDark = () => prefs.theme === 'dark' || (prefs.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);

/* ---------- interactions ---------- */
let suppressClick = false;
document.addEventListener('click', e => { if (suppressClick) { suppressClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  tapY = e.clientY || null; // la page se pliera depuis la hauteur où on a tapé
  const { act, id, day } = el.dataset;
  switch (act) {
    case 'page': goPage(el.dataset.p); break;
    case 'prev': step(-1); break;
    case 'next': step(1); break;
    case 'today': navTo({ page: CAL.includes(S.page) ? S.page : 'day', cursor: today() }); break;
    case 'mtab': { const c = fromYmd(S.cursor), m = +el.dataset.m, nd = new Date(c.getFullYear(), m + 1, 0).getDate();
      navTo({ cursor: ymd(new Date(c.getFullYear(), m, Math.min(c.getDate(), nd))), page: S.page === 'year' || S.page === 'tasks' ? 'month' : S.page, dir: m >= c.getMonth() ? 1 : -1 }); break; }
    case 'year': navTo({ cursor: addMonths(S.cursor, 12 * +el.dataset.n), dir: +el.dataset.n }); break;
    case 'ncat': { const keys = ['all', ...Object.keys(CATS)], c = el.dataset.c; if (c === S.ncat) break;
      navTo({ force: true, dir: keys.indexOf(c) > keys.indexOf(S.ncat) ? 1 : -1, also: () => { S.ncat = c; S.nsel = ''; } }); break; }
    case 'nsel': if (isWide()) { S.nsel = id; render(); } else openEditor({ id }); break;
    case 'open': openEditor({ id }); break;
    case 'toggle': toggleDone(id, day); break;
    case 'goday': navTo({ page: 'day', cursor: day }); break;
    case 'goweek': navTo({ cursor: day }); break;
    case 'gomonth': navTo({ page: 'month', cursor: day }); break;
    case 'pick': if (S.cursor === day) navTo({ page: 'day', cursor: day }); else { S.cursor = day; render(); } break;
    case 'newat': openEditor({ type: 'event', date: day }); break;
    case 'weeknote': openEditor({ type: 'note', week: day, title: 'Notes de la semaine', color: 'note' }); break;
    case 'slot': { const r = el.getBoundingClientRect(); const m = Math.max(0, Math.min(Math.floor((e.clientY - r.top) / 56 * 2) * 30, 23 * 60)); openEditor({ type: 'event', date: day, start: hhmm(m) }); break; }
    case 'new': openEditor(S.page === 'tasks' ? { type: 'task', date: S.tf === 'today' ? today() : '', list: S.tf.startsWith('list:') ? S.tf.slice(5) : '' } : S.page === 'notes' ? { type: 'note', category: S.ncat === 'all' ? '' : S.ncat } : { type: 'event', date: S.cursor }); break;
    case 'tf': S.tf = el.dataset.f; render(); break;
    case 'newlist': { const n = (prompt('Nom de la nouvelle liste') || '').trim().slice(0, 40); if (n) { if (!prefs.lists.includes(n)) prefs.lists.push(n); savePrefs(); S.tf = 'list:' + n; render(); } break; }
    case 'search': $('#searchDlg').showModal(); $('#sq').value = ''; searchRender(); setTimeout(() => $('#sq').focus(), 50); break;
    case 'searchclose': $('#searchDlg').close(); break;
    case 'sgo': { const it = byId(id); $('#searchDlg').close(); if (!it) break;
      if (it.type === 'note') navTo({ page: 'notes', also: () => { S.nsel = id; S.ncat = 'all'; S.q = ''; } });
      else { navTo({ page: 'day', cursor: day || S.cursor }); setTimeout(() => openEditor({ id }), FLIP_MS + 60); } break; }
    case 'subadd': addSub(); break;
    case 'subtoggle': editSubs[+el.dataset.i].done = !editSubs[+el.dataset.i].done; showSubs(); break;
    case 'subdel': editSubs.splice(+el.dataset.i, 1); showSubs(); break;
    case 'notif': Notification.requestPermission().then(applyTheme); break;
    case 'testrem': { const r = upcomingReminders()[0]; $('#settings').close(); r ? notify(r.it, r.d) : banner('Rappel de test', 'Tout fonctionne'); break; }
    case 'theme': prefs.theme = isDark() ? 'light' : 'dark'; savePrefs(); applyTheme(); break;
    case 'setTheme': prefs.theme = el.dataset.v; savePrefs(); applyTheme(); break;
    case 'cover': prefs.cover = el.dataset.v; savePrefs(); applyTheme(); break;
    case 'settings': $('#stats').textContent = `${db.items.length} éléments`; applyTheme(); Sync.render(); $('#settings').showModal(); break;
    case 'acLogin': case 'acRegister': Sync.enter(act === 'acRegister'); break;
    case 'acLogout': Sync.logout(); break;
    case 'wLogin': case 'wRegister': Sync.enter(act === 'wRegister', true); break;
    case 'wSkip': welcomeDone(); break;
    case 'install': if ($('#settings').open) $('#settings').close(); Install.prompt(); break;
    case 'tuto': if ($('#settings').open) $('#settings').close(); Install.tuto(); break;
    case 'tutoClose': $('#tuto').close(); break;
    case 'instClose': Install.hide(true); break;
    case 'acPass': Sync.passForm(true); break;
    case 'acPassCancel': Sync.passForm(false); break;
    case 'acPassSave': Sync.changePass(); break;
    case 'acSync': Sync.now(true); break;
    case 'setclose': $('#settings').close(); break;
    case 'edclose': ed.close(); break;
    case 'phdel': editPhoto = ''; showPhoto(); break;
    case 'eddelete': { const it = byId(editing); if (it && confirm(`Supprimer « ${it.title} » ?${recurring(it) ? ' Toutes les répétitions seront supprimées.' : ''}`)) { forget([editing]); db.items = db.items.filter(x => x.id !== editing); save(); ed.close(); render(); toast('Supprimé'); } break; }
    case 'export': exportData(); break;
    case 'wipe': if (confirm(Sync.acc ? 'Tout effacer, ici et sur ton compte (donc sur tous tes appareils) ? Cette action est définitive.' : 'Tout effacer ? Cette action est définitive. Pense à exporter avant.')) { const old = db; db = { items: [], fired: {}, t: 0, del: old.del }; forget(old.items.map(i => i.id)); prefs.lists = []; savePrefs(); save(); $('#settings').close(); render(); toast('Tout est effacé'); } break;
  }
});
$('#prio').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { editPrio = +b.dataset.p; showPrio(); } });
$('#edType').addEventListener('click', e => {
  const b = e.target.closest('[data-type]'); if (!b) return; const was = edf.dataset.type; setType(b.dataset.type);
  if (b.dataset.type === 'event' && was !== 'event' && !E.start.value) { E.start.value = hhmm(Math.min((new Date().getHours() + 1) * 60, 23 * 60)); E.end.value = hhmm(Math.min(toMin(E.start.value) + 60, 1439)); }
  if (b.dataset.type === 'event' && !E.date.value) E.date.value = CAL.includes(S.page) ? S.cursor : today();
});
document.addEventListener('submit', e => {
  if (e.target.dataset.form !== 'quick') return; e.preventDefault();
  const v = e.target.q.value.trim(); if (!v) return;
  const list = S.tf.startsWith('list:') ? S.tf.slice(5) : '';
  const lc = list && db.items.find(i => i.list === list)?.color;
  db.items.push(clean({ type: 'task', title: v, date: S.tf === 'today' ? today() : S.tf === 'soon' ? addDays(today(), 1) : '', list, color: lc || 'note' })); save(); render(); toast('Tâche ajoutée');
  setTimeout(() => $('.qadd input')?.focus(), 0);
});
document.addEventListener('input', e => { if (e.target.id === 'nq') { S.q = e.target.value; $('#nlist').innerHTML = notesList(); } });
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select,dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  tapY = null;
  if (k === 'n') { e.preventDefault(); openEditor(S.page === 'tasks' ? { type: 'task', date: today() } : S.page === 'notes' ? { type: 'note' } : { type: 'event', date: S.cursor }); }
  else if (k === '/' ) { e.preventDefault(); $('[data-act=search]').click(); }
  else if (k === 't') { S.cursor = today(); render(); }
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
  else if (/^[1-6]$/.test(k)) goPage(PAGES[+k - 1][0]);
});
/* Tourner la page au doigt (ou à la souris) : on attrape la feuille, elle suit le doigt ;
   lâchée assez loin (ou d'un geste vif) elle se tourne, sinon elle retombe à sa place. */
let drag = null;
const spEl = $('#spread');
spEl.addEventListener('pointerdown', e => {
  if (!CAL.includes(S.page) || e.button > 0 || flipOv || e.target.closest('input,textarea,select')) return;
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, k: null };
});
spEl.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.k) {
    if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.2) { if (Math.abs(dy) > 16) drag = null; return; }
    const dir = dx < 0 ? 1 : -1, cur = stepCursor(dir);
    drag.prev = { page: S.page, cursor: S.cursor };
    drag.k = buildCurl(dir, () => { S.cursor = cur; }, drag.y - spEl.getBoundingClientRect().top);
    spEl.classList.add('dragging');
    try { spEl.setPointerCapture(e.pointerId); } catch {}
  }
  const k = drag.k, travel = Math.abs(dx), lift = k.zone * Math.min(.22 * travel, k.H * .3);
  k.set(k.rev ? [k.OPEN[0] + dx, k.OPEN[1] + dy + lift] : [k.G[0] + k.c.side * dx, k.G[1] + dy + lift]);
  e.preventDefault();
});
const endDrag = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (!d.k) return;
  suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
  spEl.classList.remove('dragging');
  const k = d.k, dx = e.clientX - d.x, along = k.rev ? dx : -k.c.side * dx;
  const speed = along / Math.max(16, performance.now() - d.t);
  const go = along > k.w * .45 || (speed > .55 && along > 30);
  const target = go === !k.rev ? k.OPEN : k.G, rest = Math.hypot(target[0] - k.P[0], target[1] - k.P[1]) / (2 * k.w);
  const ms = Math.max(240, Math.min(FLIP_MS, FLIP_MS * rest * 1.15));
  if (go) runCurl(k, k.P, target, ms, .12 * rest, k.done);
  else runCurl(k, k.P, target, ms, 0, () => { S.page = d.prev.page; S.cursor = d.prev.cursor; render(); k.done(); });
};
spEl.addEventListener('pointerup', endDrag);
spEl.addEventListener('pointercancel', endDrag);

/* ---------- démarrage ---------- */
let lastDay = today();
function tick() { checkReminders(); if (today() !== lastDay) { lastDay = today(); render(); } else if (S.page === 'day' && S.cursor === today()) { const n = $('.now'); if (n) { const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); n.style.top = `${m * 56 / 60}px`; n.firstChild.textContent = hhmm(m); } } }
setInterval(tick, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
matchMedia('(min-width: 900px)').addEventListener?.('change', render);
window.addEventListener('storage', e => { if (e.key === KEY) { db = loadDb() || db; render(); } });
applyTheme(); render(); setTimeout(checkReminders, 1500); setTimeout(() => Sync.now(), 800);
/* premier lancement : on demande si on veut un compte (une seule fois) */
function welcomeDone() { prefs.welcomed = true; savePrefs(); const w = $('#welcome'); if (w.open) w.close(); setTimeout(Install.offer, 600); }
$('#welcome').addEventListener('cancel', () => { prefs.welcomed = true; savePrefs(); });
/* ---------- installation sur l'écran d'accueil ----------
   Chaque navigateur a son chemin : on détecte l'appareil et le navigateur et on montre un tuto pas à pas
   (modifiable si la détection se trompe). Chrome, Edge et Samsung peuvent installer en une touche :
   dans ce cas un vrai bouton « Installer » apparaît en plus. Lien direct vers le tuto : /app/?installer */
const IK = {
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>',
  add: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
  dv: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
  dh: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  inst: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 7.5v6M9.5 11l2.5 2.5 2.5-2.5M8 20.5h8"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};
const k = n => `<i class="tk">${IK[n]}</i>`;
const ADD_OK = { i: 'ok', t: 'Touche «&nbsp;Ajouter&nbsp;». Planless est sur ton écran d\'accueil.' };
const GUIDES = {
  iphone: {
    label: 'iPhone et iPad',
    navs: {
      safari: ['Safari', [
        { i: 'share', t: `Touche le bouton Partager ${k('share')}. Il est en bas de l'écran (sur iPad, en haut à droite). Sur les derniers iPhone, ouvre d'abord le menu ${k('dh')}.` },
        { i: 'add', t: `Fais défiler et touche «&nbsp;Sur l'écran d'accueil&nbsp;» ${k('add')}.` }, ADD_OK]],
      chrome: ['Chrome', [
        { i: 'share', t: `Touche le bouton Partager ${k('share')}, dans la barre d'adresse en haut à droite.` },
        { i: 'add', t: `Touche «&nbsp;Sur l'écran d'accueil&nbsp;» ${k('add')}. Si tu ne le vois pas, fais défiler la liste vers le bas.` }, ADD_OK]],
      firefox: ['Firefox', [
        { i: 'menu', t: `Touche le menu ${k('menu')} en bas à droite.` },
        { i: 'share', t: `Touche «&nbsp;Partager&nbsp;» ${k('share')}.` },
        { i: 'add', t: `Touche «&nbsp;Sur l'écran d'accueil&nbsp;» ${k('add')}, puis «&nbsp;Ajouter&nbsp;».` }]],
      edge: ['Edge', [
        { i: 'dh', t: `Touche le menu ${k('dh')} en bas au milieu.` },
        { i: 'share', t: `Touche «&nbsp;Partager&nbsp;» ${k('share')}.` },
        { i: 'add', t: `Touche «&nbsp;Sur l'écran d'accueil&nbsp;» ${k('add')}, puis «&nbsp;Ajouter&nbsp;».` }]],
      autre: ['Autre navigateur', [
        { i: 'share', t: `Cherche le bouton Partager ${k('share')}, souvent dans le menu du navigateur.` },
        { i: 'add', t: `Touche «&nbsp;Sur l'écran d'accueil&nbsp;» ${k('add')}, puis «&nbsp;Ajouter&nbsp;».` },
        { i: 'ok', t: 'Tu ne trouves pas&nbsp;? Ouvre ce lien dans Safari, c\'est le plus simple.' }]],
    },
  },
  android: {
    label: 'Android',
    navs: {
      chrome: ['Chrome', [
        { i: 'dv', t: `Touche le menu ${k('dv')} en haut à droite.` },
        { i: 'inst', t: `Touche «&nbsp;Installer l'application&nbsp;» ou «&nbsp;Ajouter à l'écran d'accueil&nbsp;».` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Installer&nbsp;». Planless est sur ton écran d\'accueil.' }]],
      firefox: ['Firefox', [
        { i: 'dv', t: `Touche le menu ${k('dv')}, en bas à droite (ou en haut, selon où est ta barre d'adresse).` },
        { i: 'add', t: `Touche «&nbsp;Ajouter à l'écran d'accueil&nbsp;» ${k('add')}. Sur certaines versions, il s'appelle «&nbsp;Installer&nbsp;».` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Ajouter&nbsp;». Planless est sur ton écran d\'accueil.' }]],
      samsung: ['Samsung Internet', [
        { i: 'menu', t: `Touche le menu ${k('menu')} en bas à droite.` },
        { i: 'add', t: `Touche «&nbsp;Ajouter la page à&nbsp;» ${k('add')}, puis «&nbsp;Écran d'accueil&nbsp;».` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Ajouter&nbsp;». Planless est sur ton écran d\'accueil.' }]],
      edge: ['Edge', [
        { i: 'dh', t: `Touche le menu ${k('dh')} en bas au milieu.` },
        { i: 'add', t: `Touche «&nbsp;Ajouter au téléphone&nbsp;» ou «&nbsp;Ajouter à l'écran d'accueil&nbsp;» ${k('add')}.` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Installer&nbsp;» ou «&nbsp;Ajouter&nbsp;».' }]],
      opera: ['Opera', [
        { i: 'dv', t: `Touche le menu ${k('dv')} en haut à droite.` },
        { i: 'add', t: `Touche «&nbsp;Écran d'accueil&nbsp;» ou «&nbsp;Ajouter à l'écran d'accueil&nbsp;» ${k('add')}.` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Ajouter&nbsp;».' }]],
      autre: ['Autre navigateur', [
        { i: 'dv', t: `Ouvre le menu du navigateur ${k('dv')}.` },
        { i: 'add', t: `Cherche «&nbsp;Ajouter à l'écran d'accueil&nbsp;» ou «&nbsp;Installer&nbsp;» ${k('add')}.` },
        { i: 'ok', t: 'Tu ne trouves pas&nbsp;? Ouvre ce lien dans Chrome, c\'est le plus simple.' }]],
    },
  },
  pc: {
    label: 'Ordinateur',
    navs: {
      chrome: ['Chrome', [
        { i: 'inst', t: `Clique sur l'icône d'installation ${k('inst')} à droite de la barre d'adresse. Pas d'icône&nbsp;? Menu ${k('dv')} puis «&nbsp;Installer Planless&nbsp;».` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Installer&nbsp;». Planless s\'ouvre dans sa propre fenêtre.' }]],
      edge: ['Edge', [
        { i: 'inst', t: `Clique sur l'icône d'installation ${k('inst')} dans la barre d'adresse. Pas d'icône&nbsp;? Menu ${k('dh')}, «&nbsp;Applications&nbsp;», puis «&nbsp;Installer Planless&nbsp;».` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Installer&nbsp;».' }]],
      safari: ['Safari (Mac)', [
        { i: 'share', t: `Menu «&nbsp;Fichier&nbsp;», puis «&nbsp;Ajouter au Dock&nbsp;».` },
        { i: 'ok', t: 'Confirme avec «&nbsp;Ajouter&nbsp;». Planless est dans ton Dock.' }]],
      firefox: ['Firefox', [
        { i: 'ok', t: 'Firefox n\'installe pas les applis web sur ordinateur. Pas grave&nbsp;: Planless marche très bien dans un onglet. Ajoute-le à tes favoris pour le retrouver.' },
        { i: 'inst', t: 'Pour l\'avoir dans sa propre fenêtre, ouvre ce lien dans Chrome ou Edge.' }]],
      autre: ['Autre navigateur', [
        { i: 'inst', t: `Cherche «&nbsp;Installer&nbsp;» dans la barre d'adresse ou le menu du navigateur.` },
        { i: 'ok', t: 'Sinon, Planless marche très bien dans un onglet&nbsp;: ajoute-le à tes favoris.' }]],
    },
  },
};
function detectNav() {
  const u = navigator.userAgent;
  const dev = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(u) ? 'android' : 'pc';
  let nav = 'autre';
  if (dev === 'iphone') nav = /EdgiOS/.test(u) ? 'edge' : /FxiOS/.test(u) ? 'firefox' : /CriOS/.test(u) ? 'chrome' : /OPiOS|OPT\//.test(u) ? 'autre' : /Safari/.test(u) ? 'safari' : 'autre';
  else if (dev === 'android') nav = /SamsungBrowser/.test(u) ? 'samsung' : /EdgA/.test(u) ? 'edge' : /OPR\/|Opera/.test(u) ? 'opera' : /Firefox/.test(u) ? 'firefox' : /Chrome\//.test(u) && !/; wv\)/.test(u) ? 'chrome' : 'autre';
  else nav = /Edg\//.test(u) ? 'edge' : /Firefox/.test(u) ? 'firefox' : /Chrome\//.test(u) ? 'chrome' : /Safari/.test(u) ? 'safari' : 'autre';
  return { dev, nav };
}
const Install = {
  evt: null,
  standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  sel: detectNav(),
  asked: /[?&]installer\b/.test(location.search),
  can() { return !this.standalone && (this.sel.dev !== 'pc' || !!this.evt); },
  sync() { $('#instGrp').hidden = this.standalone; },
  offer() { // proposé une fois, après l'accueil
    Install.sync();
    if (Install.standalone || $('#welcome').open) return;
    if (Install.asked) { Install.asked = false; history.replaceState(null, '', location.pathname); return Install.tuto(); }
    if (!Install.can() || prefs.instHidden) return;
    Install.bar();
  },
  bar() {
    const b = $('#instBar');
    b.innerHTML = `<img src="icons/icon.svg" alt=""><div><b>Installe Planless</b><span>Sur ton écran d'accueil, comme une vraie appli.</span></div>`
      + (this.evt ? '<button class="ib-go" data-act="install">Installer</button>' : '<button class="ib-go" data-act="tuto">Comment&nbsp;?</button>')
      + '<button class="ib-x" data-act="instClose" aria-label="Fermer">×</button>';
    clearTimeout(this.ht); b.hidden = false; requestAnimationFrame(() => b.classList.add('show'));
  },
  hide(forever) { const b = $('#instBar'); b.classList.remove('show'); clearTimeout(this.ht); this.ht = setTimeout(() => (b.hidden = true), 300); if (forever) { prefs.instHidden = true; savePrefs(); } },
  async prompt() {
    const e = this.evt; if (!e) return this.tuto();
    this.evt = null; e.prompt(); const r = await e.userChoice.catch(() => null);
    if (r?.outcome === 'accepted') { this.hide(true); if ($('#tuto').open) $('#tuto').close(); } else this.renderTuto();
  },
  tuto() { this.hide(false); this.renderTuto(); if (!$('#tuto').open) $('#tuto').showModal(); },
  renderTuto() {
    const { dev, nav } = this.sel, g = GUIDES[dev], n = g.navs[nav] || g.navs.autre;
    const opts = (o, cur) => Object.entries(o).map(([v, x]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${Array.isArray(x) ? x[0] : x.label}</option>`).join('');
    $('#tutoBody').innerHTML = (this.standalone ? '<p class="tu-done">Planless est déjà installé sur cet appareil ✓</p>' : '')
      + (this.evt ? `<button class="tu-one" data-act="install">${IK.inst}Installer en une touche</button><p class="tu-or">ou à la main&nbsp;:</p>` : '')
      + `<div class="tu-sel"><label>Appareil<select id="tuDev">${opts(GUIDES, dev)}</select></label><label>Navigateur<select id="tuNav">${opts(g.navs, nav in g.navs ? nav : 'autre')}</select></label></div>`
      + `<ol class="tu-steps">${n[1].map((s, i) => `<li><span class="tu-n">${i + 1}</span><span class="tu-i">${IK[s.i]}</span><p>${s.t}</p></li>`).join('')}</ol>`
      + `<p class="hint center">Fais ces étapes sur cette page, celle de l'appli.</p>`;
  },
};
document.addEventListener('change', e => {
  if (e.target.id === 'tuDev') { Install.sel = { dev: e.target.value, nav: detectNav().dev === e.target.value ? detectNav().nav : Object.keys(GUIDES[e.target.value].navs)[0] }; Install.renderTuto(); }
  if (e.target.id === 'tuNav') { Install.sel = { ...Install.sel, nav: e.target.value }; Install.renderTuto(); }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); Install.evt = e; if ($('#tuto').open) Install.renderTuto(); else if (!$('#instBar').hidden) Install.bar(); else Install.offer(); });
addEventListener('appinstalled', () => { Install.evt = null; Install.standalone = true; Install.hide(true); Install.sync(); if ($('#tuto').open) $('#tuto').close(); toast('Planless est installé'); });

if (!prefs.welcomed && !Sync.acc && !db.items.length) $('#welcome').showModal();
else if (!prefs.welcomed) { prefs.welcomed = true; savePrefs(); }
setTimeout(Install.offer, 1200);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) navigator.serviceWorker.register('sw.js').catch(() => {});
