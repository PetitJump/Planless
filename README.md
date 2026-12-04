# Planless

Agenda ouvert en double page : jour, semaine, mois, année, tâches et notes.
Gratuit, sans compte, sans pub, utilisable hors ligne. Les données restent dans le navigateur (localStorage).

## Lancer en local

```bash
python3 -m http.server 4420 --bind 127.0.0.1 --directory Planless
```

Puis ouvrir http://localhost:4420 (depuis le dossier `Projet infos`). La double page et les onglets des mois s'affichent à partir de 900 px de large (tablette, PC) ; en dessous, une seule page à la fois.

## Démo

- Au premier lancement, un agenda d'exemple est créé, calé sur la semaine en cours.
- Onglets à droite : Jour, Semaine, Mois, Année, Tâches, Notes, puis Réglages, Aujourd'hui, Recherche, Ajouter.
- Onglets à gauche : les mois (triangles pour changer d'année), ou les catégories sur la page Notes.
- Tâches : tableau de bord (Aujourd'hui, À venir, Sans date, Toutes), listes, priorité `!` à `!!!`, sous-tâches, pièce jointe, lien.
- Réglages : thème, couleur de couverture, notifications, test de rappel, export et import `.json`, recharger la démo.
- Raccourcis clavier : `N` nouveau, `T` aujourd'hui, `/` recherche, `1` à `6` onglets, flèches gauche/droite pour tourner la page.

## Landing page

Dossier `site/` : page de présentation (Planless en bref, comparaison avec Planmore, installation sur ordinateur, iPhone et iPad, Android).

```bash
python3 -m http.server 4430 --bind 127.0.0.1 --directory Planless/site
```

Puis ouvrir http://localhost:4430. Les 3 liens d'installation sont dans `site/liens.js` : pour l'instant ce sont des faux liens (`#`), un clic affiche « Lien bientôt disponible ».

## Fichiers

- `index.html` : structure, éditeur, recherche, réglages
- `style.css` : agenda relié, onglets intercalaires, clair et sombre
- `app.js` : données, vues, rappels, import/export
- `sw.js` : cache hors ligne (changer `VERSION` à chaque mise en ligne)
- `manifest.webmanifest`, `icons/` : installation sur l'écran d'accueil

## Licence

Open source, sous licence MIT : voir `LICENSE`.
