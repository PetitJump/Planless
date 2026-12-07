# Planless

Ce projet a été réalisé avec l'aide de l'IA (Claude Code) : je donne les idées, je choisis le résultat, je teste, je refais.

Agenda façon carnet, en double page : jour, semaine, mois, année, tâches, rappels et notes.
Gratuit, open source, sans pub, utilisable hors ligne. Compte facultatif : sans compte, les données restent sur ton appareil ; avec un compte (pseudo et mot de passe), elles sont sauvegardées en ligne et synchronisées entre tes appareils.

## Landing page

Pour découvrir Planless : [planless.killianbonnin.com](https://planless.killianbonnin.com)

## Appli

L'appli est en ligne : [planless.killianbonnin.com/app](https://planless.killianbonnin.com/app/)

## Fonctionnalités

- Vues Jour, Semaine, Mois et Année, avec les mois en onglets sur le côté.
- Tâches : tableau de bord (Aujourd'hui, À venir, Sans date, Toutes), listes, priorité `!` à `!!!`, sous-tâches, pièce jointe, lien. Ce qui est coché reste barré à sa place.
- Rappels avant l'heure, répétition (chaque jour, semaine, mois, année).
- Notes rangées par catégorie, avec photo, et recherche.
- Thème clair ou sombre, couleur de couverture au choix, export et import `.json`.
- Sur ordinateur, iPhone, iPad et Android, installable sur l'écran d'accueil.
- Compte facultatif pour sauvegarder en ligne et synchroniser ses appareils. Tout marche hors ligne, l'envoi se fait au retour de la connexion. Les photos restent sur l'appareil.

## Fichiers

- `index.html`, `site.css`, `site.js`, `liens.js`, `img/` : landing page
- `robots.txt`, `sitemap.xml`, `llms.txt` : référencement, et résumé en texte pour les IA
- `app/` : l'appli (`index.html`, `style.css`, `app.js`, `sw.js` pour le hors ligne, `manifest.webmanifest` et `icons/` pour l'écran d'accueil)
- `api/` : comptes et sauvegarde en ligne (fonctions Vercel, base Upstash Redis)

## Licence

Open source, sous licence MIT : voir `LICENSE`.
