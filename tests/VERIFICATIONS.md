# Skools : vérifications par tranche

## Tranche 1 : squelette en ligne, comptes, règles d'accès

### Revue de conception
- **Qui, quand** : agent `relecteur-conception`, 2026-12-16, commit de départ `13e2522`, code non écrit.
- **Reçues** : 13 remarques (RD-1, RD-3, RD-5, RD-6 majeures ; RD-2, RD-4, RD-7 à RD-13 mineures ; aucune bloquante), 3 questions.
- **Traitées** :
  - RD-1 : règle de mot de passe à 8 réglée par l'utilisateur sur skools-dev (2026-12-16), étape 8 ajoutée au guide, constatée par le test (DC-13, DC-18).
  - RD-2 : messages pour tous les codes de mauvaise connexion et message français par défaut, testés (DC-17, DC-18).
  - RD-3 : document de classe créé par transaction seulement s'il est absent ; cas navigateur (DC-11, DC-18).
  - RD-4 : message « Pas de connexion internet » limité aux comptes ; élève hors ligne marqué « en attente d'envoi », limite écrite jusqu'à la tranche 3 (DC-17).
  - RD-5 : `firebase-debug.log`, `*-debug.log` et `.firebase/` exclus de Git ; test du dépôt sans secret ; mots de passe de test tirés au hasard (DC-18).
  - RD-6 : cas EG-6 (Spark, aucun moyen de paiement) et EG-7 (europe-west9) ajoutés (DC-18).
  - RD-7 : mail de vérification ajouté à la ligne de la tranche 6 de `PLAN.md`.
  - RD-8 : écran d'arrivée décrit (DC-10).
  - RD-9 : prénom fait d'espaces refusé (page et règle), même comptage, cas 40 « é », 41 et « Zoé » (DC-12, DC-18).
  - RD-10 : nettoyage dans `after()`, mails uniques, règles envoyées juste avant la suite (DC-18).
  - RD-11 : projet réel seulement pour le nom d'hôte exact de GitHub Pages (DC-14).
  - RD-12 : cas navigateur du prénom piégé et test « aucun innerHTML » (DC-18).
  - RD-13 : déconnexion décrite (désabonnement, écran vidé, `signOut`) et cas « page précédente » (DC-10, DC-18).
  - Question 1 (écran d'arrivée) : choix par défaut, DC-10. Question 2 (abus) : posée à l'utilisateur, plafonds choisis (DC-20, choix 16). Question 3 (repli du mot de passe) : sans objet, le réglage existe et est fait.
- **Écartées** : aucune.
- **Contre-relecture** (même agent, 2026-12-16) : RD-1, RD-3, RD-5, RD-6 levées, conception acceptée. Deux points pour le code, traités : le détecteur de secrets cherche des valeurs, pas le mot `refresh_token` (que la bibliothèque Firebase cite) ; le test REST crée les documents par `documents:commit` avec la transformation `REQUEST_TIME`.

### Tests automatiques (2026-12-16)
- Rouges d'abord : modules absents (`logique.js`, `config.js`), puis, sur la base encore fermée, 7 contrôles où A travaille chez lui refusés (403), et un compte de 7 caractères accepté par Firebase tant que la règle de mot de passe était désactivée (« OFF »), réactivée par l'utilisateur (« ENFORCE »).
- Constat : la base compte un émoji pour deux caractères (`size()`), la page le comptait pour un. Page alignée (test d'abord) : 20 émojis passent, 21 sont refusés, partout.
- Règles envoyées sur skools-dev par `firebase.cmd deploy --only firestore:rules`, puis 31 tests sur 31 au vert.

### Vérification dans le navigateur (127.0.0.1:3232, projet de dev, comptes d'essai A et B en @example.com)
| Cas | Résultat |
|---|---|
| US-1.1 : mot de passe de 7 caractères | refusé : « Le mot de passe doit faire 8 caractères au moins. » |
| US-1.1 : création du compte A | arrivée sur « Ma classe », « Ta classe est vide. Ajoute ton premier élève. » |
| US-3.3 : prénom vide | « Indique le prénom de l'élève. » |
| US-3.3 : «   Zoé   » | enregistré « Zoé », espaces retirés |
| DC-16 : prénom `<img src=x onerror=alert(1)>` | affiché tel quel, aucune alerte, console sans erreur |
| US-3.3 : 41 « é » | « 40 caractères au plus. », saisie gardée pour correction |
| US-1.5 : rechargement | toujours connectée, élèves présents |
| US-1.6 (provisoire) : « Se déconnecter » | écran de connexion, aucun prénom ni mail dans la page (vérifié dans le DOM) ; pas d'historique à remonter (page unique) |
| US-1.3 : mauvais mot de passe | « Mail ou mot de passe incorrect » |
| US-1.2 : création avec le mail de A | « Ce mail est déjà utilisé par un compte. Connecte-toi plutôt. » |
| US-3.1 : compte B | classe vide, aucun élève de A dans la page ; B ajoute « Léo » |
| US-3.1 : retour sur A | « Zoé » et le prénom piégé seulement, pas « Léo » |
| DC-11 : reconnexion de A | `creeLe` et date de mise à jour du document de classe inchangés (lus par l'API) |
| DC-5 : chargement | bibliothèque Firebase servie par le PC, aucun appel au site de Google pour les scripts |
| Console | deux erreurs 400 du navigateur, une par refus volontaire (mauvais mot de passe, mail déjà pris) ; aucune au rechargement |
| DC-17 : élève ajouté sans réseau | **non vérifié** : le navigateur intégré ne coupe pas le réseau. À faire à la tranche 3 (hors ligne) ou par le testeur |
| US-1.5 : 7 jours | **non vérifiable** dans la tranche (DC-18) |
