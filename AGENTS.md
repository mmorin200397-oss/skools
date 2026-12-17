# Skools

Appli web installable (PWA) de suivi des compétences en maternelle (PS, MS, GS), élève par élève, avec un compte par instit. Moins de 20 instits la première année.

**Références** : `SPEC.md` (exigences), `PLAN.md` (tranches), `CONCEPTION.md` (décisions `DC-n`). Toute nouvelle exigence s'écrit d'abord dans la spec.

## Stack
- `docs/` : HTML, CSS, JS simples, sans compilation, publié par GitHub Pages (dépôt public). Bibliothèque Firebase copiée dans `docs/vendor/` (version figée).
- Comptes et données : Firebase, offre gratuite Spark (sans moyen de paiement), base Firestore à Paris. Règles d'accès dans `firebase/`.
- Ports locaux : 3231 recette, 3232 développement, 3233 tests automatiques.

## Vérification
- Toute la suite, après chaque changement des règles d'accès ou du code : envoyer les règles sur le projet de **dev** puis lancer les tests (PowerShell) :
  `firebase.cmd deploy --only firestore:rules --project skools-dev-bf09c; if ($?) { node --test --experimental-test-coverage tests/auto/ }`
- Le test `tests/auto/regles-acces.test.mjs` crée puis supprime des comptes inventés (`@example.com`) sur le projet de dev, avec l'accord de l'utilisateur (2026-12-16). Il refuse de tourner sur un autre projet.
- Serveur local de dev : `python -m http.server 3232 --bind 127.0.0.1 --directory docs` (configuration `skools-dev` de `.claude/launch.json`).
- **Après tout changement dans `docs/`** : `node outils/version-sw.mjs` (version et liste des fichiers du service worker, DC-77) ; sinon le test `service-worker.test.mjs` échoue.
- **Avant chaque envoi sur GitHub** : `git status --porcelain docs` vide (un fichier non commité listé dans `sw.js` ferait échouer toutes les installations), suite au vert, accord de l'utilisateur.
- Service worker : inscrit seulement sur le port d'essai **3234** du PC (copie de `docs/` dans `_local/`) ; jamais sur 3232 ni 3231, où il est retiré (DC-80).

## Règles absolues
- **Vraies données** : le projet Firebase réel n'est jamais utilisé pour tester. Tests et dev : projet Firebase de dev, comptes et élèves inventés.
- **Dépôt public** : aucun secret (`.env`, exclu de Git), aucune donnée d'élève, et jamais l'ancien programme GS repris d'un blog (il reste dans `ancienne-version/`, hors Git). Un test automatique le vérifie.
- **Sécurité** : chaque collection a ses règles d'accès et un test qui prouve qu'un autre compte et un inconnu lisent et écrivent zéro document. Tout texte affiché passe par l'échappement.
- **Compatibilité** : les identifiants de compétences (`gs-langage-001`…) ne se renumérotent jamais ; une évolution de la forme des données ne perd rien.
- Jamais de `git push`, de mise en ligne ni de création de compte sans l'accord de l'utilisateur.

## Ancienne version
- `ancienne-version/` (hors Git) : la page unique d'avant (artifact Claude et copie Netlify), base des écrans repris en tranche 2. Ses notes (publication, logique des mois, fiche à imprimer) : `ancienne-version/NOTES.md`.
- Ne modifier ni l'artifact ni le site Netlify avant la tranche 9 ; ne jamais toucher aux documents de la base de l'artifact.

## Conventions
- Interface, code et commentaires en français ; l'appli tutoie.
- Niveaux d'évaluation, dans l'ordre : pas-acquis, entrainement, mieux, quelques-erreurs, acquis. « Mieux » ne compte pas dans les acquises.
- Gros boutons (44 px au moins) : l'appli s'utilise au doigt, en classe.
- Par tranches (`PLAN.md`) : tests auto + vrais appareils quand l'écran change, puis un commit en français sur `main`, tranche cochée dans `PLAN.md` dans le même commit.
