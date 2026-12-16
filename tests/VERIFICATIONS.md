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

### Relecture du code (2026-12-16)
- **code-review** (niveau high, avant le commit, sur `docs/js`, `docs/index.html`, `firebase/firestore.rules` et les trois tests) : 4 remarques.
  - Importante, corrigée : l'abonnement aux élèves pouvait rester actif en double si le compte changeait pendant l'attente de la classe. Un numéro de passage vérifié après l'attente l'empêche (`app.js`).
  - Mineure, corrigée : dans `regles-acces.test.mjs`, un élève de A absent faisait échouer en cascade les tests d'isolement, avec un message trompeur.
  - Mineure, corrigée : nettoyage incomplet du test si une règle trop large laissait écrire.
  - Mineure, écartée : un prénom fait seulement de caractères invisibles est accepté. Raison : sans danger (affiché par `textContent`), et l'instit le voit et le supprime.
- **security-review** (sur le commit `5b78fee`) : aucune faille de confiance 8 ou plus. Règles : tout passe par `request.auth.uid == uid`, aucune règle générique, aucune requête sur tous les élèves. Page : aucun `innerHTML`, aucun script tiers, aucun secret. Remarque sous le seuil, gardée telle quelle : « Ce mail est déjà utilisé » révèle qu'un compte existe ; c'est le message exigé par US-1.2, et le prix de l'inscription libre (choix 3).

### Contre-vérification indépendante (agent `testeur`, 2026-12-16, commit `5b78fee`)
Boîte noire sur 127.0.0.1:3232, projet de dev, Edge sans fenêtre (`playwright-cli`, profil à part), sans lire le code ni ce registre. Captures et sortie dans `_local/2026-12-16-testeur/` (hors Git).

| Critère | Verdict | Preuve |
|---|---|---|
| US-1.1 : 16 puis 8 caractères | OK | arrivée sur « Ma classe », « Ta classe est vide. Ajoute ton premier élève. » |
| US-1.1 : 7 caractères | OK | « Le mot de passe doit faire 8 caractères au moins. » |
| US-1.2 : mail déjà pris | OK | « Ce mail est déjà utilisé par un compte. Connecte-toi plutôt. » |
| US-1.3 : mauvais mot de passe, mail inconnu | OK | même texte exact, « Mail ou mot de passe incorrect » |
| US-1.5 (en partie) : navigateur fermé puis rouvert | OK | toujours connectée, élèves présents |
| US-3.1 : A, B et un compte neuf | OK | aucun prénom d'un compte chez un autre |
| US-3.2 : `regles-acces.test.mjs` | OK | 15 sur 15 ; 403 exacts pour B et le visiteur, lecture, liste, collection group, création, modification, suppression |
| US-3.3 : vide, espaces seuls, 40 et 41 « é » | OK | messages « Indique le prénom de l'élève. » et « 40 caractères au plus. » ; 40 « é » ajoutés |
| US-3.3 : `Zoé-Léa Ñ 😀`, prénom piégé `<img …>` | OK | affichés tels quels, aucune balise créée, aucune alerte, après rechargement aussi |
| US-3.3 : ni nom ni date de naissance | OK | un seul champ « Prénom de l'élève » |

- **ANO** : aucune. Double clic sur « Ajouter » (non joué par le testeur), rejoué par le développeur dans le volet navigateur, compte A : un seul « Doublon » ajouté, toujours un seul après rechargement. Non joué : mot de passe vide.
- **Réserve du testeur levée** (règles déployées = fichier du dépôt) : `firebase.cmd deploy` répond « latest version of firebase/firestore.rules already up to date », puis toute la suite : 31 sur 31, couverture de `logique.js` 100 % des lignes.
- **OBS** : choix 1 (écran « Ma classe » vide), 2 (déconnexion provisoire : mail et prénoms disparus, stockage d'authentification vide) et 3 (messages tous en français) validés. OBS-4 : un émoji compte pour 2 caractères ; tranché par l'utilisateur le 2026-12-16 : gardé et écrit dans la spec (US-3.3). Mineur : `/favicon.ico` en 404, les icônes arrivent en tranche 7.
- **Nettoyage** : les 2 comptes du testeur (`skools-testeur-…@example.com`), leurs élèves et leur classe supprimés du projet de dev.

## Tranche 2 : l'appli d'aujourd'hui branchée sur le compte

### Revue de conception
- **Qui, quand** : agent `relecteur-conception`, 2026-12-16, commit de départ `c945919`, code non écrit.
- **Reçues** : 9 remarques (RD-1 bloquante ; RD-2, RD-3 majeures ; RD-4 à RD-9 mineures), 4 questions.
- **Traitées** :
  - RD-1 : EG-6 précisé par l'utilisateur (QCM) : moins de 10 % un jour ordinaire, moins de 40 % un jour de bilan général ; estimé par le compte de DC-23, mesuré en recette (console Firebase).
  - RD-2 : risque d'abus accepté par l'utilisateur (QCM) ; choix 16, DC-20 et EG-1 précisés.
  - RD-3 : « Chargement… » et modifications bloquées jusqu'au premier envoi du serveur ; `persos` en table écrite entrée par entrée, `masquees` par `arrayUnion` et `arrayRemove` ; test REST à deux sessions (DC-22, DC-23, DC-24, DC-31).
  - RD-4 : écrans redessinés et feuilles qui attendent listés (DC-24).
  - RD-5 : champs facultatifs testés par `in` dans les règles, deux cas REST, `serverTimestamps: "estimate"` (DC-22, DC-25, DC-31).
  - RD-6 : message « Programme introuvable » (DC-27).
  - RD-7 : blocs recopiés et bloc exclu nommés ; libellés de 25 caractères ou plus comparés ; échec si le fichier de référence manque (DC-28, DC-31).
  - RD-8 : test REST de taille sur le projet de dev, guillemet dans les textes piégés (DC-31).
  - RD-9 : thème propre à chaque appareil, choix 20 validé par l'utilisateur.
  - Questions 3 et 4 : choix 18, 19 et 20 validés par l'utilisateur (QCM).
- **Écartées** : aucune.
- **Contre-relecture** (même agent, 2026-12-16) : RD-2 à RD-9 levées ; RD-1 rouverte, car un jour ordinaire de 3 compétences donne 11 % (20 × 110 écritures sur 20 000). Corrigée : jour ordinaire défini dans EG-6 à 2 compétences (choix 21, validé par l'utilisateur par QCM), chiffres de DC-23 alignés. Vu en passant : DC-31 citait « `persos` en table » comme mauvais type, corrigé en « en liste ». Seconde contre-relecture de ces deux points : levés, verdict « prêt à coder ».
