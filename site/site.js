// Landing page Planless : liens d'installation, appareil du visiteur, onglets, démo.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
}

// liens d'installation (liens.js) : "#" = pas encore de lien
const LIENS = window.LIENS || {};
for (const a of $$('[data-lien]')) {
  const url = LIENS[a.dataset.lien];
  if (url && url !== '#') a.href = url;
  else a.addEventListener('click', e => { e.preventDefault(); toast('Lien bientôt disponible'); });
}

// met en avant la fiche de l'appareil du visiteur
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const mine = ios ? 'iphone' : /Android/.test(ua) ? 'android' : 'pc';
$(`.inst[data-dev="${mine}"]`)?.classList.add('is-mine');

// onglet de la section visible
const tabs = $$('.tabs a');
const zones = tabs.map(a => [a, a.getAttribute('href') === '#haut' ? $('.hero') : $(a.getAttribute('href'))]);
function markTab() {
  const y = innerHeight * .4;
  let cur = zones[0][0];
  for (const [a, el] of zones) if (el.getBoundingClientRect().top <= y) cur = a;
  for (const a of tabs) a.setAttribute('aria-current', a === cur);
}
addEventListener('scroll', markTab, { passive: true });
addEventListener('resize', markTab);
markTab();


// démo d'une minute
const dlg = $('#demo'), vid = $('video', dlg);
for (const b of $$('[data-demo]')) b.addEventListener('click', () => { dlg.showModal(); vid.play().catch(() => {}); });
$('[data-close]', dlg).addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('close', () => vid.pause());
