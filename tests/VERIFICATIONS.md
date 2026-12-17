# Skools : vérifications par tranche

## Tranche 1 : squelette en ligne, comptes, règles d'accès

### Revue de conception
- **Qui, quand** : agent `relecteur-conception`, 2026-12-16, commit de départ `e8ac535`, code non écrit.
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
- **security-review** (sur le commit `7313bb6`) : aucune faille de confiance 8 ou plus. Règles : tout passe par `request.auth.uid == uid`, aucune règle générique, aucune requête sur tous les élèves. Page : aucun `innerHTML`, aucun script tiers, aucun secret. Remarque sous le seuil, gardée telle quelle : « Ce mail est déjà utilisé » révèle qu'un compte existe ; c'est le message exigé par US-1.2, et le prix de l'inscription libre (choix 3).

### Contre-vérification indépendante (agent `testeur`, 2026-12-16, commit `7313bb6`)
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
- **Qui, quand** : agent `relecteur-conception`, 2026-12-16, commit de départ `42d9214`, code non écrit.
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

### Tests automatiques (2026-12-16)
- Rouges d'abord : fonctions absentes de `logique.js` (lecture des documents, historique, prénoms, écritures d'un geste) ; puis 9 contrôles REST refusés (403) par les règles de la tranche 1, avant l'envoi des nouvelles règles sur skools-dev.
- Données d'avant : `tests/auto/jeux/donnees-v1.json` (forme de la tranche 1, inventée) se relit sans perte ; un élève de la tranche 1 reçoit des notes sans être réécrit.
- EG-1 mesuré : un élève de 320 compétences avec 10 niveaux d'historique pèse 118 267 octets, accepté (limite 500 000).
- Bornes : 1 000 notes, mois, textes, masquées acceptés, 1 001 refusés ; 200 compétences ajoutées acceptées, 201 refusées ; types faux, champs inconnus, nom de 81 et année de 21 caractères refusés ; autre compte et visiteur : 403 sur les nouveaux champs.
- Trouvé à la relecture : réafficher une compétence masquée seule n'avait pas de test (lignes non couvertes) ; test ajouté, vu échouer sur une panne volontaire. Traduction des écritures en appels Firestore sortie dans `champsEnPaires` et testée.
- Toute la suite : 65 sur 65, code de sortie 0. Couverture de `logique.js` : 97,7 % des lignes, 87,7 % des branches (non couverts : `aujourdhui` et `couper`, appelés par les écrans seulement). `ecrans.js`, `donnees.js` et `app.js` tournent dans le navigateur : couverture non mesurée, la protection est la vérification ci-dessous.

### Vérification dans le navigateur (127.0.0.1:3232, projet de dev, compte d'essai inventé, onglets « seed », « tab-1 », « tab-2 »)
| Cas | Résultat |
|---|---|
| Arrivée | « Chargement… » puis la liste ; plus d'écran vide pendant la création de la classe (corrigé) |
| Ajout d'une liste avec un prénom de 41 caractères | « « ééé… » : 40 caractères au plus. », feuille gardée ouverte |
| 5 élèves dont `"><img src=x onerror=alert(1)>` | triés par prénom, affichés en texte, aucune balise img dans la page |
| US-4.2 : note dans un onglet | visible dans l'autre en moins de 2 s, sans recharger |
| Programme : compétence ajoutée, texte et exemple modifiés (piégés), mois changé, compétence masquée | enregistré, aucune balise créée |
| US-4.1 : onglet neuf | textes, compétence ajoutée, masquée, mois et notes retrouvés |
| Renommer : 41 caractères puis « Noah B. » | message, puis prénom changé |
| Élève supprimé dans un onglet, sa fiche ouverte dans l'autre | retour à la liste, « Cet élève a été supprimé sur un autre appareil. » |
| Élève supprimé dans un onglet, sa feuille de renommage ouverte dans l'autre | d'abord bandeau « Modification refusée » (les règles refusent la modification d'un document disparu) ; corrigé : message de suppression, pas de bandeau |
| Évaluer : « Tous à… Acquis », « Annuler », note à l'unité | 2/2 puis 0/2 ; la note apparaît dans l'autre onglet |
| US-9.1 : aperçu et fichier téléchargé avec le prénom piégé | texte seul, aucune balise img ni script ; nom de fichier `fiche-img-src-x-onerror-alert-1-2026-12-16.html` |
| Réglages : nom de classe piégé, année | en-tête mis à jour dans les deux onglets, aucune balise |
| « Remettre les textes » | textes d'origine dans l'autre onglet, compétence ajoutée gardée |
| DC-27 : programme retiré du serveur | d'abord écrans affichés avec la seule compétence ajoutée ; corrigé : « Programme introuvable. Recharge la page. » et « Recharger » sur Élèves, Programme et Mois, Réglages ouvert |
| DC-17 : élève ajouté | « Léo — en attente d'envoi » le temps de l'envoi, puis « Léo » (la marque de la tranche 1 avait disparu : remise) |
| Bouton Retour | referme la fiche, puis la feuille, sans quitter l'appli |
| Console | aucune erreur, sauf les 404 voulues du programme retiré |
| Impression réelle | **non vérifiée** : la fenêtre du navigateur intégré n'est pas affichée |
| Bandeau « Ta classe n'a pas pu être créée » | **non vérifié** : impossible à provoquer sans effacer le document de classe |
| Environnement | fenêtre non affichée : le navigateur retarde l'événement « close » des boîtes de dialogue ; déclenché à la main pour finir les suppressions depuis « seed » |

### Relecture du code (2026-12-16)
- **code-review** (niveau high, avant le commit) : 7 remarques.
  - Importante, corrigée : la marque « en attente d'envoi » de la tranche 1 (DC-17) avait disparu.
  - Importante, corrigée : un document de classe absent du serveur ne donnait plus aucun message ; bandeau ajouté.
  - Mineures, corrigées : élève supprimé ailleurs pendant un renommage (voir le navigateur) ; traduction des écritures sans test ; bloc inutile dans le téléchargement de la fiche.
  - Mineures, gardées et écrites dans DC-33 : la recherche diffère la réception tant que le curseur y est (redessiner effacerait la frappe) ; le bandeau d'erreur d'écriture reste jusqu'au rechargement, comme il le demande.
- **security-review** (sur le commit `8509982`) : aucune faille de confiance 8 ou plus. Règles : chaque document réservé à son propriétaire, rien d'affaibli, champs du haut en liste fermée. Écrans : chaque texte venu de la base passe par `esc()` ou `textContent`, identifiants filtrés dans les `id`, dates recalculées ; fiche téléchargée échappée ; adresse (`#…`) comparée à une liste fixe. Changement de compte : abonnements coupés et état vidé.

### Contre-vérification indépendante (agent `testeur`, 2026-12-16, commit `8509982`)
Boîte noire dans le navigateur intégré (onglets déjà connectés au compte d'essai, fenêtre de 430 px), sans lire le code. Pas de fichier de preuves (constats de script).

| Critère | Verdict | Preuve |
|---|---|---|
| US-4.1 : classe retrouvée après rechargement | OK (en partie) | élèves, nom et année, compétence masquée, mois changé, compétence ajoutée, notes ; les modifications de textes et de mois ont été jouées par le développeur |
| US-4.2 : modification visible dans l'autre onglet | OK | note vue 46 ms après ; ajout de 4 élèves et suppression aussi |
| US-4.3 : deux notes différentes d'un même élève depuis deux onglets | OK | les deux gardées, dans les deux onglets |
| Élève supprimé ailleurs, fiche ouverte | OK | retour à la liste, « Cet élève a été supprimé sur un autre appareil. » |
| Élève supprimé ailleurs, feuille de renommage ouverte | KO, ANO-1 | corrigée, rejouée OK |
| Suppression annulée | OK | élève gardé |
| US-9 : fiche, aperçu, fichier téléchargé | OK | `fiche-zoe-2026-12-16.html`, texte seul ; fichier de l'élève piégé : `&lt;img …&gt;`, aucune balise |
| Échappement (prénoms piégés, `<b>`, guillemets, `&`, émojis, nom de classe, libellé de compétence) | OK | aucune balise créée, aucune alerte |
| Prénom de 41 caractères ; 21 émojis ; 20 émojis | OK | « 40 caractères au plus. » ; 20 émojis acceptés |
| Ajout d'une liste de 4 prénoms | OK | « 4 élèves ajoutés. », avertissement de doublon |
| US-7 : compétence ajoutée puis supprimée | OK | 15 → 16 → 15 compétences |
| « Chargement… » | OK | à 17 ms, liste à 291 ms, jamais « Ta classe est vide » |
| Bouton Retour | OK | ferme l'aperçu, puis la fiche, reste dans l'appli |
| Déconnexion, puis « page précédente » | KO partiel, ANO-2 | corrigée, rejouée OK |
| Non joués par le testeur | — | « Tous à… » et « Annuler », modifier un texte ou des mois, « Remettre », nom de classe et année, console : joués par le développeur (voir plus haut) |

- **ANO-1** (mineure) : renommer un élève que l'autre onglet vient de supprimer laissait un élève fantôme à l'écran, non enregistré, jusqu'au rechargement. Cause : l'écran attendait l'événement « close » de la feuille pour reprendre l'état du serveur, et ce navigateur sans fenêtre affichée le retarde. Correction : après ce refus, l'écran reprend l'état du serveur sans attendre la feuille. Rejoué : message « Cet élève a été supprimé sur un autre appareil. », l'élève disparaît, pas de bandeau, alors que l'événement « close » n'était toujours pas arrivé.
- **ANO-2** (mineure) : après « Se déconnecter », la feuille cachée gardait le titre de la dernière feuille ouverte (échappé, donc sans danger). Même cause. Correction : `arreterEcrans` vide aussi les deux feuilles. Rejoué : une feuille restée pleine (élève d'essai) est vidée au clic sur « Se déconnecter » ; aucun prénom, nom de classe ni mail dans la page, même après « page précédente ».
- **OBS** soumises à l'utilisateur : OBS-2, la fiche ne liste que les compétences évaluées, comme l'ancienne version (US-9 dit « comme aujourd'hui ») ; OBS-3, « Léa » et « léa » acceptés avec un avertissement, comme avant ; OBS-4, recharger depuis une fiche ramène à la liste, comme avant. OBS-1 (« Programme introuvable » au début) expliquée : l'onglet avait été chargé pendant que le développeur avait retiré le fichier du programme.
- **Après corrections** : toute la suite, 65 sur 65 ; console sans erreur dans les onglets rechargés.
- **Nettoyage** : les 2 élèves d'essai restants du testeur effacés (l'un par le re-test d'ANO-1). Restent dans la classe d'essai : l'élève piégé, Zoé, le nom de classe piégé.
- **Cause d'ANO-1 et ANO-2 vérifiée** : `showModal()` puis `close()` sur `#confirmation`, écouteur « close » : reçu en moins de 1,2 s dans l'onglet au premier plan, jamais reçu dans un onglet en arrière-plan. Un vrai appareil, qui montre la page, reçoit l'événement ; les corrections rendent l'appli indépendante de ce délai.
- **Non vérifié dans la tranche** : impression réelle, vrai appareil (tablette, téléphone), bandeau « Ta classe n'a pas pu être créée », marque « en attente d'envoi » sans réseau. Pas de test automatique pour `ecrans.js`, `donnees.js` et `app.js` (code du navigateur) : les corrections d'ANO-1 et ANO-2 n'ont pas de test rouge, leur preuve est le rejeu ci-dessus.
- **À reprendre en tranche 3** : 1) le message « Trop de modifications aujourd'hui » (DC-29) ne peut pas apparaître : la bibliothèque Firebase traite `RESOURCE_EXHAUSTED` comme passager et réessaie sans fin (`__PRIVATE_isPermanentError` le range avec `UNAVAILABLE`) ; l'écran reste sur « Enregistrement… ». 2) Dans `enregistrer()`, la condition « élève supprimé ailleurs » doit exclure les suppressions (`!op.supprimer`) : une suppression refusée dirait « supprimé sur un autre appareil » au lieu du bandeau.

## Tranche 3 : hors ligne

### Revue de conception
- **Qui, quand** : agent `relecteur-conception`, 2026-12-16, commit de départ `0955f8d`, code non écrit.
- **Reçues** : 9 remarques (RD-1 à RD-4 majeures ; RD-5 à RD-9 mineures).
- **Traitées** :
  - RD-1 : la marque « classe reçue » n'est posée que si le serveur a envoyé les deux abonnements avec le document de classe ; sans marque, `assurerClasse` repart (DC-36).
  - RD-2 : l'ouverture de la page sans réseau, programme compris, part au service worker de la tranche 7 (ligne de `PLAN.md`) ; US-5.1 ne se coche qu'après (DC-34).
  - RD-3 : déconnexion en 6 étapes dans un ordre fixé, `skools:effacer` repris au démarrage, bouton « Se connecter » inactif si l'effacement échoue encore (DC-38).
  - RD-4 : preuve complétée (confirmation, effacement bloqué, deux onglets, élève supprimé hors ligne, EG-2 au volume d'EG-1) ; ce qui n'est pas prouvable est listé (DC-45).
  - RD-5 : N = report lu une fois + promesses de la session, avec génération et plancher (DC-37).
  - RD-6 : refus d'écriture décidé par une lecture sur le serveur, `suiteRefus` pure (DC-40).
  - RD-7 : horloge des 4 s et départ en parallèle du programme et des abonnements (DC-36, DC-37).
  - RD-8 : outil d'essai `docs/essai-hors-ligne-sw.js`, exclu par `.gitignore`, trois modes (DC-45).
  - RD-9 : EG-2 « note affichée » mesurée ; phrase sur l'ordre des appels corrigée après la contre-relecture (DC-34).
- **Écartées** : aucune.
- **Contre-relecture** (même agent, 2026-12-16) : RD-1 à RD-8 fermées ; RD-9 en partie, la note disait à tort que l'écran est mis à jour avant `enregistrer()`. Phrase corrigée. Aucun défaut nouveau, verdict « conception acceptée ».
- **Choix à valider par l'utilisateur** : 24 à 28 dans `SPEC.md` (validés par QCM le 2026-12-16, voir la fin de la section).

### Tests automatiques (2026-12-16)
- Toute la suite (commande d'`AGENTS.md`, règles envoyées sur le projet de dev) : 94 sur 94, code de sortie 0, après les corrections du choix 27 et d'ANO-1 (86 sur 86 au commit `e3fcb09`). `logique.js` : 98 % des lignes, 91 % des branches.
- Fonctions pures de la tranche (`peutOuvrir`, `doitMarquer`, `liaison`, `etatSauvegarde`, `compterAttente`, `envoiRetarde`, `suiteRefus`, `existeAvecReessais`, `texteDeconnexion`, `clesAEffacer`, `demarrageAppareil`, `creerGuichet`) : tests vus rouges (fonctions absentes), puis verts. Notes concurrentes (US-4.4) : test REST dans `regles-acces.test.mjs`.
- Pas de test automatique pour `app.js`, `ecrans.js` et `donnees.js` (code du navigateur) : leur preuve est la vérification ci-dessous.

### Vérification dans le navigateur (127.0.0.1:3232, projet de dev, compte d'essai inventé, outil d'essai `docs/essai-hors-ligne-sw.js`, onglets « seed » et « tab-1 »)
- Inscription : faux bandeau « Ta classe n'a pas pu être créée » trouvé (la transaction finit avant que l'abonnement reçoive le document). Test rouge sur `peutOuvrir`, correction, rejoué : « Tout est enregistré en ligne ».
- Appareil neuf sans réseau (DC-36) : « Chargement… », puis après 4 s « Hors ligne : ta classe s'affichera au retour du réseau. », aucune écriture. Réseau rendu sans recharger : la classe arrive en 4 s, marque `skools:recue` posée, pas de bandeau.
- US-5.1 et US-5.3 : classe déjà reçue ouverte hors ligne depuis le cache en moins de 0,1 s, « Hors ligne : aucune modification en attente », puis « Hors ligne : 1 modification en attente » après une note.
- DC-17 (repris de la tranche 2) : élève ajouté hors ligne, « Zoé — en attente d'envoi ».
- EG-3 : note affichée en 1,4 ms, rechargement immédiat hors ligne : notes gardées, « Hors ligne : 4 modifications en attente ».
- US-5.2, US-4.3, US-4.4 : second appareil simulé par REST pendant que la page est hors ligne. Réseau rendu, sans geste : tout est parti en 28 s, car l'outil d'essai ne déclenche pas l'événement « online » d'un vrai réseau ; à mesurer sur un vrai réseau en recette.
- US-5.4 : note hors ligne, page fermée, rouverte en ligne : la note part seule (sur le serveur en 0,6 s).
- DC-40 : élève supprimé par REST pendant qu'on le note hors ligne. Trouvé à la vérification : au retour du réseau, le refus arrive avant que Firestore se dise en ligne, et la lecture échoue ; `existeAvecReessais` (test rouge puis vert). Rejoué : « Cet élève a été supprimé sur un autre appareil. » en 3,5 s, l'élève disparaît, pas de bandeau rouge. Une suppression refusée donne le bandeau (`suiteRefus`, point 2 repris de la tranche 2).
- DC-39 (point 1 repris de la tranche 2) : en mode « ecritures », le bandeau « Tes modifications attendent sur cet appareil… » apparaît, puis disparaît au retour, avec « Tout est enregistré en ligne ».
- EG-2 au volume d'EG-1 : 32 élèves de volume créés par REST (320 notes à 10 niveaux d'historique chacun) : note affichée en 58 ms (seuil 0,5 s). Volume effacé ensuite.
- Choix 24 : confirmation avec N ; « Annuler » garde la session, rien d'effacé.
- DC-38 : « Se déconnecter quand même » avec deux onglets ouverts : les deux sur l'écran de connexion, bouton actif, plus de base Firestore, aucune clé `skools:`, aucun prénom dans la page. Effacement bloqué par une connexion IndexedDB brute dans l'autre onglet : « Ferme les autres onglets de Skools, puis recharge la page. », bouton inactif, `skools:effacer` reste ; connexion fermée puis rechargement : tout effacé.
- Choix 27 revu (commit `0a2d045`), sans compte connecté :
  - base Firestore et clés `skools:recue:…` et `skools:ouverte` laissées sur l'appareil : au rechargement, base et clés effacées, thème gardé, bouton actif ;
  - base sans clé de Skools : gardée, rien d'effacé ;
  - effacement bloqué par une connexion brute dans l'autre onglet : message, bouton inactif, clés gardées ; après fermeture et rechargement, tout effacé.
- Console : seulement les journaux réseau de Firestore hors ligne, aucune erreur de l'appli.

### Relecture du code (2026-12-16)
- **code-review** (niveau high, avant le commit `e3fcb09`) : 5 remarques mineures.
  - Corrigées : N trop grand d'une unité pendant la relecture qui suit un refus (`enVol` décrémenté dès la réponse) ; `existeSurServeur` pouvait lever une erreur juste après « Se déconnecter » (fonction async avec try/catch).
  - Laissées : message « supprimé ailleurs » possiblement affiché deux fois (le second remplace le premier) ; textes longs de l'indicateur qui coupent le nom de classe sur un écran étroit (à voir sur un vrai appareil) ; copie complète de l'état à chaque note (54 ms au volume d'EG-1 sur le PC, déjà là en tranche 2 ; à mesurer sur la tablette en recette).
- **security-review** (sur le commit `e3fcb09`) : une faille de confiance 8, gravité moyenne. Une session coupée sans « Se déconnecter » (mot de passe changé ailleurs, compte supprimé) laissait les prénoms et les notes dans le cache de l'appareil, lisibles par la personne suivante d'un appareil partagé.
  - Correction : choix 27 revu (l'appareil s'efface), `demarrageAppareil` et la marque `skools:ouverte` (DC-38), 5 tests vus rouges puis verts, commit `0a2d045`.
  - La correction proposée par la relecture (dans la branche « compte perdu » d'`onAuthStateChanged`) ne couvrait pas son propre scénario : Firebase Auth retire une session refusée pendant son démarrage, donc l'appli démarre déjà sans compte. La correction est au démarrage.
  - Écartés après examen : injection dans les nouveaux textes (tout passe par `esc()` ou est fixe), écritures d'un compte envoyées sous un autre (Firestore range la file par compte, règles du serveur), course de deux onglets pendant l'effacement (échoue fermé, bouton inactif).

### Contre-vérification indépendante (agent `testeur`, 2026-12-16, commit `0a2d045`)
- **Conformes** :
  - US-5.3 et US-5.1 : « Connexion… » 4 s puis « Hors ligne : aucune modification en attente » ; classe affichée depuis l'appareil ; « 1 modification en attente » après une note ; « Essai A — en attente d'envoi ».
  - US-5.2 : réseau rendu sans geste, « Tout est enregistré en ligne » en 0,5 s.
  - US-5.4 : note hors ligne, rechargement hors ligne, réseau rendu : la note part seule (6,7 s), retrouvée après un rechargement en ligne.
  - Choix 26 : bandeau de retard à 20,8 s, disparu au retour du réseau.
  - Choix 24 : « 1 modification n'est pas encore enregistrée en ligne. Si tu te déconnectes maintenant, elle sera perdue. », « Annuler » garde la session.
  - Console : aucune erreur de l'appli ; le prénom piégé reste du texte.
- **ANO-1** (majeure, trouvée par le testeur) : après « Annuler » sur « Se déconnecter », le « Supprimer » suivant d'un élève déconnectait et effaçait l'appareil, modifications en attente comprises.
  - Cause : `confirmer()` ne se terminait qu'à l'événement « close » de la fenêtre. Dans le navigateur intégré, cet événement n'arrive pas (mesuré : rien en 3 s, pane caché). La demande de déconnexion restait donc ouverte et prenait la réponse « oui » de la demande suivante. Sur un appareil qui montre la page, l'événement arrive en quelques millisecondes (mesuré : 3 ms, pane affiché).
  - Correction : la réponse est prise au clic ; une demande nouvelle répond « non » à l'ancienne ; un « close » en retard ne ferme pas la fenêtre suivante (`creerGuichet`, 3 tests vus rouges puis verts), commit `677397b`.
  - Rejoué par le développeur, l'événement « close » de la fenêtre bloqué pour reproduire le cas : modification en attente, « Se déconnecter », « Annuler », puis « Supprimer Essai A » : élève supprimé, session gardée, pas d'effacement. Réseau rendu : tout parti en 17 s, « Essai A » absent après rechargement.
- **ANO-2** (observation) : après l'effacement, `localStorage` garde des clés de Firestore (`firestore_online_state_…`, `firestore_sequence_number_…`, `firestore_targets_…`, `firestore_zombie_…`). Lues après l'essai du choix 27 : état en ligne avec un identifiant d'onglet, un numéro, l'état de deux abonnements avec une date, une date. Ni prénom ni note ; laissées.
- **Étape 6 du testeur** (choix 27, page ouverte) : non jouée, la session était perdue par ANO-1. Rejouée par le développeur :
  - entrée de session de Firebase Auth supprimée depuis un autre onglet : rien observé dans l'onglet ouvert en 44 s, cause non établie ;
  - `signOut` appelé dans la page sans passer par « Se déconnecter », comme Firebase le fait quand il refuse une session (`_logoutIfInvalidated`) : la page se recharge en 67 ms, écran de connexion, bouton actif, plus de base Firestore, aucune clé `skools:`, aucun prénom dans la page.
- **Nettoyage** : « Essai A » supprimé ; Zoé garde les notes d'essai du testeur (projet de dev). Outil d'essai désinscrit du navigateur intégré et son cache effacé : la session précédente l'avait laissé en mode « tout », ce qui coupait le réseau (« Pas de connexion internet » à la connexion). Le fichier `docs/essai-hors-ligne-sw.js` reste, hors Git, pour la recette.
- **Non vérifié dans la tranche** : la vraie fin de session (mot de passe changé) et le délai avant que Firebase la voie dans une page ouverte ; « Se déconnecter quand même » et la déconnexion à deux onglets, pas rejoués depuis les commits `0a2d045` et `677397b` (dernière preuve au commit `e3fcb09`) ; ces deux commits n'ont eu ni `code-review` ni `security-review` (corrections relues par le développeur et par un relecteur sur la transcription) ; un vrai réseau coupé sur une tablette et le délai de retour (28 s, 17 s et 6,7 s avec l'outil d'essai, qui ne déclenche pas l'événement « online ») ; la page ouverte sans réseau (tranche 7) ; le quota réellement épuisé ; la navigation privée et le repli en mémoire ; le cache effacé par le navigateur (choix 28). Pas de test automatique pour `app.js`, `ecrans.js` et `donnees.js`.
- **Choix validés par l'utilisateur** (QCM, 2026-12-16) : 24 à 28 dans `SPEC.md`, tels que codés ; le 27 dans sa forme revue (l'appareil s'efface quand la session se coupe sans « Se déconnecter »).
- **Contrôle de clôture par la session principale** (2026-12-16, après `4b3db4d`) : suite rejouée, 94 tests sur 94, aucun ignoré. Relecture de code des commits `0a2d045` et `677397b` (`app.js`, `logique.js`, `ecrans.js`), sans défaut trouvé : le démarrage attend `authStateReady` avant d'ouvrir la base, et Firebase Auth ne retire la session que sur un refus du serveur, pas sur une panne réseau, donc un démarrage hors ligne n'efface rien ; la fenêtre de confirmation retire ses écouteurs avant de répondre, et un « close » en retard est ignoré si la fenêtre est rouverte. Reste à rejouer au début de la tranche 4 : « Se déconnecter quand même » et la déconnexion à deux onglets dans le navigateur.
- **Rejoué au début de la tranche 4** (2026-12-16, commit `9fa0e51`, 127.0.0.1:3232, projet de dev, compte d'essai A, outil d'essai `docs/essai-hors-ligne-sw.js`) :
  - « Se déconnecter quand même » : écritures coupées (mode « ecritures »), une note sur Zoé, « Enregistrement… » ; Réglages, « Se déconnecter » : « 1 modification n'est pas encore enregistrée en ligne. Si tu te déconnectes maintenant, elle sera perdue. » ; « Se déconnecter quand même » : écran de connexion, bouton actif, plus de base Firestore (restent `firebase-heartbeat-database` et `firebaseLocalStorageDb`, vide de session), aucune clé `skools:`, aucun prénom dans la page. Lu par REST : la note n'est pas sur le serveur. **Conforme.**
  - Déconnexion avec deux onglets connectés (« seed » et « tab-1 », réseau normal) : « Se déconnecter » dans le premier, sans confirmation (rien en attente) ; les deux onglets sur l'écran de connexion, bouton actif, aucun prénom, plus de base Firestore, aucune clé `skools:`. **Conforme.**

## Tranche 4 : niveaux de la classe et des élèves, format des programmes

Tranche à risque (forme des données en ligne, règles d'accès, écrans d'US déjà livrées). Commit de départ `9fa0e51`.

- **Revue de conception, 1re relecture** (agent `relecteur-conception`, 2026-12-16, au commit `9fa0e51`, avant tout test et tout code) : 12 remarques, aucune bloquante.
  - Majeures, tranchées par l'utilisateur (QCM du 2026-12-16) : RD-1 (identifiant d'une compétence ajoutée qui commence par son niveau) devient le choix 38 ; RD-2 (élève sans niveau qui changerait de niveau en silence quand la classe change) devient le choix 32 (élève « à classer », niveau écrit en ligne seulement quand l'instit le donne).
  - Mineures, corrigées dans la note (DC-46 à DC-57) : RD-3 (catalogue en paramètre des fonctions d'aide), RD-4 (règle d'intégrité tenue par la page, justifiée), RD-5 (EG-1 chiffré : 960 + 200 entrées, environ 270 Ko), RD-6 (identifiants figés par `ids-gs-invente-v2.json`), RD-7 (forme de l'état et tests modifiés nommés), RD-8 (nom vide dans l'état, défaut à l'affichage), RD-9 (fenêtre « vers quel niveau » relue au clic), RD-10 (personnalisations d'un niveau décoché gardées ; remises à zéro sur tous les niveaux), RD-11 (cas `ecrituresEntre` du choix 31), RD-12 (retour arrière partiel dit dans DC-55).
- **Revue de conception, 2e relecture** (agent `relecteur-conception`, 2026-12-16, au commit `96eb389`, écrans pas encore écrits ; lancée après cinq refus du registre du quota, l'utilisateur ayant choisi d'attendre une place) : conception acceptée, RD-1 à RD-12 fermées (RD-1 et RD-2 par décision de l'utilisateur), aucune nouvelle remarque bloquante ou majeure. Trois points mineurs corrigés dans la note : élève qui revient à son niveau enregistré quand on le recoche (choix 39, à valider), `avecCatalogue` synchrone avec `try`/`finally` et affichage d'un élève « à classer » (DC-52), noms de fonctions de DC-53.
- **Suite rejouée à la reprise** (2026-12-16, commit `96eb389`, règles envoyées sur `skools-dev-bf09c`) : 126 tests sur 126, aucun ignoré ; `logique.js` 98,77 % des lignes, 91,13 % des branches.
- **Vérification dans le navigateur** (2026-12-16, code non commité sur `96eb389`, 127.0.0.1:3232, projet de dev, compte d'essai A, onglets « seed » et « tab-1 » ; état en ligne relu par `_local/2026-12-16-tranche4/etat-en-ligne.mjs`) :
  - Choix 29 : la classe d'avant (sans niveaux) montre « Coche le ou les niveaux de ta classe » dans Élèves, « Valider » inactif sans case cochée ; Réglages reste ouvert. MS et GS validés : en ligne `niveaux: ["MS","GS"]`, en-tête « MS-GS » (choix 37). **Conforme.**
  - Choix 32 et bloc « À classer » : les trois élèves d'avant sont « à classer », avec un bouton par niveau ; Zoé classée en GS, Doublon en MS : en ligne `niveau` écrit pour eux seuls, l'élève resté à classer sans `niveau`. Prénom piégé `<img src=x onerror=alert(1)>` affiché en texte. **Conforme.**
  - US-6.2, US-6.3, choix 34 : la liste compte chacun sur son niveau (Doublon 0/2 en MS, Zoé 0/7 en GS) avec son sigle ; boutons MS et GS en haut de Programme et de Mois ; Évaluer d'une compétence de MS ne montre que Doublon. **Conforme.**
  - Choix 30 et 38 : compétence ajoutée depuis Programme filtré sur MS, libellé piégé `<b>gras</b>` affiché en texte, absente du programme de GS ; en ligne `persos.ms-perso-…`. **Conforme.**
  - US-6.4 et choix 36 : menu de Doublon, « Grande section », fenêtre « Passer Doublon en GS ? Ses évaluations de MS sont gardées. » ; en ligne `niveau: GS` et son évaluation de MS toujours là ; revenu en MS, son « Acquis » se montre de nouveau (choix 35). **Conforme.**
  - Choix 31 : décocher MS sans élève : « Moyenne section retirée de la classe. » ; décocher le dernier niveau : « Ta classe a au moins un niveau. » ; PS ajoutée puis GS décochée : « 2 élèves sont en GS. Vers quel niveau les passer ? », « Petite section » : en ligne `niveaux: ["PS"]`, les deux élèves en PS, évaluations gardées. **Conforme.**
  - RD-10 : MS recochée, la compétence ajoutée de MS revient. Choix 39 (à valider) : classe passée à MS seule, Zoé (enregistrée en PS) lue en MS sans écriture ; PS recochée, elle revient en PS. **Conforme à la note.**
  - Choix 33 : feuille d'ajout avec « Niveau de ces élèves » (GS par défaut, le niveau affiché), Lina et Milo ajoutés en MS : en ligne `niveau: MS`. **Conforme.**
  - Choix 22 et RD-3 : fiche imprimée de Doublon (MS) pendant que Programme affiche la GS : compétences de MS seulement (1 acquise, 2 programmées non évaluées). **Conforme.**
  - Deux onglets (US-4.1) : un élève classé dans « seed » apparaît classé dans « tab-1 » ; niveaux retirés en ligne par script : les deux onglets montrent l'écran du choix 29 ; MS validée dans « seed » : l'écran se ferme seul dans « tab-1 ». **Conforme.**
  - Console : aucune erreur pendant ces essais (seules des erreurs « earlier page load » des essais hors ligne de la tranche 3).
  - Corrigé pendant la vérification : liste vide dessinée sous le bloc « À classer » quand aucun élève n'est classé ; cases cochées du choix 29 peu visibles (fond plein ajouté).
  - **Non vérifié ici** : un fichier de programme absent (« Programme introuvable », DC-51), faute de moyen sans toucher aux fichiers servis. Le panneau du navigateur étant caché, une feuille fermée n'envoie pas son événement « close » (limite déjà vue en tranche 3, ANO-1) : la reprise après fermeture d'une feuille n'est pas vérifiée dans ces conditions.
- **Relecture du code** (skill `code-review`, niveau high, 2026-12-16, avant le commit `32f959c`, sur `ecrans.js`, `donnees.js`, `skools.css`) : 5 points, tous corrigés avant le commit.
  - Important : à la déconnexion sans rechargement de la page (fin de session), les catalogues, le filtre de niveau et les cases cochées du choix 29 restaient en mémoire ; l'arrêt des écrans les remet à zéro. (« Se déconnecter » recharge la page : ce cas n'était pas touché.)
  - Aperçu vide pour un élève devenu « à classer » : la fiche (choix du niveau) le remplace.
  - Bouton « Évaluer la classe » d'une compétence actif sans élève de son niveau : il compte les élèves du niveau (`elevesEcran`).
  - Bouton « Choisir les compétences » décidé sur le seul niveau filtré : il regarde les compétences programmées de tous les niveaux.
  - Réglages sans niveaux montrait des boutons de niveau sans l'écran du choix 29 : il renvoie à l'onglet Élèves (texte d'aide vérifié dans le navigateur).
  - Pas de test automatique pour ces corrections (code du navigateur) : leur preuve est la vérification dans le navigateur.
- **Relecture de sécurité** (skill `security-review`, 2026-12-16, diff `9fa0e51...32f959c`) : aucune faille. Relu : règles (`niveaux` liste de 1 à 3 sigles connus sans doublon, `niveau` par `niveauValide`, `hasOnly` étendu, contrôle du propriétaire inchangé) ; chaque nouveau texte affiché passe par `esc()` ou par `textContent` ; niveaux lus en ligne filtrés sur les sigles connus ; aucun nouvel `innerHTML` de donnée brute, ni `eval`.

### Contre-vérification indépendante (agent `testeur`, 2026-12-16, commit `32f959c`)

127.0.0.1:3232, projet de dev, compte d'essai A, navigateur intégré. Aucun KO, aucune anomalie.

| N° | Critère | Verdict | Preuve (constat du testeur) |
|---|---|---|---|
| 1 | Choix 29 | OK | Écran « Coche le ou les niveaux de ta classe » à la connexion, Valider grisé sans case ; MS et GS validés. |
| 2 | Choix 37 | OK | En-tête « MS-GS », « PS-MS-GS », « PS-MS », « Grande section » ; nom par défaut en grisé dans Réglages. |
| 3 | Choix 32 | OK (plusieurs niveaux) ; NV (un seul niveau) | Bloc « À classer » en tête, boutons des seuls niveaux de la classe ; fiche réduite au choix ; absents des compteurs (1/3). Un seul niveau : non joué (cas des deux appareils). |
| 4 | US-6.1, choix 31 | OK | « 2 élèves sont en PS. Vers quel niveau les passer ? » ; Annuler garde PS ; refus du dernier niveau. |
| 5 | US-6.2 | OK | Fiches et compteurs sur le niveau de l'élève ; évaluations d'un autre niveau masquées. |
| 6 | US-6.3, choix 34 | OK | Filtre en haut de Programme et de Mois, absent à un seul niveau ; Évaluer limité au niveau de la compétence. |
| 7 | US-6.4, choix 35 et 36 | OK | « Changer de niveau (MS aujourd'hui) », confirmation, évaluation de PS revenue ; menu sans ce choix à un seul niveau. |
| 8 | Choix 33 | OK | Niveau demandé une fois, par défaut celui affiché ; 3 prénoms ajoutés en GS. |
| 9 | Choix 30 et 38, US-7.4 | OK ; NV (identifiant) | Compétence ajoutée présente dans son seul niveau, revenue après décoche et recoche. Préfixe de l'identifiant non regardé par le testeur (vu par le développeur : `ms-perso-…`). |
| 10 | US-9.1 | OK (aperçu) ; NV (impression) | Fiche de Zoé (PS) en PS pendant que Programme affiche la GS. |
| 11 | Choix 39 (à valider) | OK | PS recochée : les élèves enregistrés en PS y reviennent sans confirmation, avec leur évaluation. |
| 12 | Non-régression | OK ; NV en partie | US-3.3 (40 caractères, 41 refusés, émojis), textes piégés en texte brut, US-4.1 (rechargement), déconnexion (cache Firestore effacé) : OK. US-4.2, US-4.3, US-5.3 et la déconnexion avec modifications en attente : non joués (pas de second appareil ni de coupure réseau). |
| 13 | Console | OK | Aucune erreur. |

Observations soumises à l'utilisateur : OBS-1 (choix 39 : élèves qui reviennent sans le dire ; un élève passé d'office par le choix 31 ne revient pas, lui), OBS-2 (barre d'onglets visible sur l'écran du choix 29 : voulu, Réglages reste ouvert, DC-52), OBS-3 (élève « à classer » sans ligne cliquable ; sa fiche s'atteint par les flèches et compte dans « 2/5 »), OBS-4 (feuilles superposées : menu puis confirmation), OBS-5 (filtre recalé après le retrait d'un niveau : voulu quand le niveau affiché n'est plus dans la classe).

Décisions de l'utilisateur sur ces observations (QCM du 2026-12-16) : OBS-1, choix 39 validé avec un message (« Petite section ajoutée à la classe. 2 élèves y reviennent. ») ; OBS-3 et OBS-4 laissées telles quelles.

- **Correction après la contre-vérification** (choix 39, message) : test `Choix 39 : recocher un niveau…` dans `tests/auto/niveaux.test.mjs`, vu rouge (`elevesQuiReviennent` absente), puis vert ; `elevesQuiReviennent` dans `logique.js`, message dans Réglages (`ecrans.js`). Suite complète : 127 tests sur 127, `logique.js` 98,78 % des lignes et 91,20 % des branches. **Non vérifié dans le navigateur** : la connexion du compte d'essai par le développeur a été refusée par le mode automatique ; jeu prêt sur le dev (classe en GS, Zoé enregistrée en MS : recocher MS doit dire « Moyenne section ajoutée à la classe. 1 élève y revient. »).
- **Vu dans le navigateur par la session principale** (2026-12-16, commit `60a31bb`, localhost:3232, projet de dev, compte A resté connecté dans le navigateur intégré, sans saisie de mot de passe) : classe en GS seule ; « Moyenne section » touché dans Réglages : le message « Moyenne section ajoutée à la classe. 1 élève y revient. » s'affiche, le nom de classe proposé devient « MS-GS ». **Conforme.** La classe du compte A reste en MS et GS.

Données de dev laissées : classe du compte A en GS seule, 10 élèves inventés (dont prénoms piégés), 2 compétences ajoutées ; compte déconnecté.

- **Non vérifié dans la tranche** : élève sans niveau dans une classe à un seul niveau ; fichier de programme absent (DC-51) ; impression réelle ; US-4.2, US-4.3 et US-5.3 rejouées (deux appareils, réseau coupé) ; vrai appareil. Pas de test automatique pour `ecrans.js` et `donnees.js` (code du navigateur).

## Tranche 6 : le compte au complet, « Tes données », sauvegarde et import

Tranche à risque (lit toutes les données, remplace la classe à l'import, supprime des comptes). Commit de départ `7008eda`.

- **Revue de conception, 1re relecture** (agent `relecteur-conception`, 2026-12-16, au commit `7008eda`, avant tout test et tout code) : verdict « à corriger avant de coder », 9 remarques.
  - Bloquante : RD-2 (un lot de création refusé après le lot qui supprime l'ancienne classe la laisse à moitié perdue ; aucune borne de taille par élève ni pour la classe).
  - Majeures : RD-1 (classe absente du serveur : le lot 1 est refusé mais les créations passent, doublons) ; RD-3 (« 32 suppressions en un envoi » sans trace de mesure) ; RD-4 (marque `skools:recue` retirée avant une étape qui peut échouer : ouverture hors ligne perdue) ; RD-5 (import coupé, appli fermée, lot refusé : aucun cas de preuve) ; RD-6 (limite de DC-63, la classe recréée par `assurerClasse` oubliée, décision de l'utilisateur).
  - Mineures : RD-7 (taille du fichier testée avant de le lire) ; RD-8 (forme de 1 000 évaluations sans historique pas mesurée) ; RD-9 (EG-8, boutons de 44 px, pas porté).
  - Questions à l'utilisateur : limite de DC-63 ; fichier d'un autre compte.
- **Seconde relecture indépendante, même note** (agent `relecteur-conception` lancé par la session d'avant le relais, 2026-12-16, au commit `7008eda`) : 10 remarques, aucune bloquante. Recoupe la première sur la suppression en un envoi, la marque retirée trop tôt, l'import qui détruit avant de créer, la taille du fichier lue avant contrôle ; ajoute : règle d'accès « pas d'élève sans classe » (devenue le choix 46), plafond d'élèves absent (choix 49), prénom accepté par l'appli et refusé par la base, `domaineId` non borné, redessin de Réglages pendant la frappe (`differer`), US-5 à rejouer, choix 44 qui promettait plus qu'US-1.2.
- **Mesures** (2026-12-16, REST, compte inventé `@example.com` supprimé, `_local/2026-12-16-tranche6/mesures-rd.mjs`) : 32 suppressions d'élèves au volume d'EG-1 en un envoi refusées (« Transaction too big ») ; élève maximal après lecture (571 Ko) accepté seul et par deux ; 8 élèves de 1 000 évaluations sans historique acceptés ; prénom `\u0001` accepté par l'appli, refusé par la base ; classe de 1,9 Mo refusée, de 915 Ko acceptée. Le nettoyage de fin d'essai a lui-même buté sur la limite : 49 élèves inventés (prénoms « Élève », « Plat », caractères isolés) restent sous un compte supprimé du projet de dev, à effacer depuis la console Firebase.
- **Décisions de l'utilisateur** (QCM du 2026-12-16) : choix 46 (règle anti-recréation), 47 (fichier d'un autre compte accepté), 48 (copie automatique avant import), 49 (50 élèves au plus, au lieu de 100 proposé). Choix 44 précisé (le formulaire de mot de passe oublié ne dit pas si un compte existe ; l'inscription le dit, US-1.2).
- **Note corrigée** : DC-58 à DC-63, DC-65, DC-66, DC-68, DC-69, DC-71, DC-72. Toutes les remarques des deux relectures sont prises dans la note ; aucune n'est écartée.
- **Revue de conception, 2e relecture** (agent `relecteur-conception`, 2026-12-16, code pas écrit) : conception acceptée, les 19 remarques des deux relectures fermées, aucun défaut créé par les corrections. Quatre points mineurs corrigés dans la note : « toute classe exportée se réimporte » nuancé (trois cas rares, DC-60) ; appli fermée en phase 1 de l'import (DC-69) ; élèves recréables après une classe vide recréée dans l'heure (DC-63, choix 46 précisé) ; seuil de 1 000 000 octets garanti par le test REST seulement (DC-60).
- **Tests automatiques** (2026-12-16, commit `c841c72`, règles envoyées sur `skools-dev-bf09c`) : 175 tests sur 175, aucun ignoré ; `logique.js` 99,42 % des lignes, 92,38 % des branches. Tests vus rouges avant le code : `sauvegarde.test.mjs` et `tes-donnees.test.mjs` (fonctions et page absentes) ; choix 46 rejoué sur l'ancienne règle (200 au lieu de 403), puis vert sur la nouvelle.
- **Incident de méthode** : des retouches par script Python ont mis six fichiers au format de fin de ligne Windows ; `SPEC.md` et `CONCEPTION.md` ont été commités ainsi dans `a68bfe1`, remis au format Unix dans `c841c72` (diff de ces deux fichiers gonflé dans l'historique). `docs/js/ecrans.js` est, lui, au format Windows dans le dépôt depuis la tranche 2 : format gardé.
- **Vérification dans le navigateur, en cours** (2026-12-16, commit `c841c72`, 127.0.0.1:3232, projet de dev, compte inventé de `_local/2026-12-16-tranche6/compte-essai.txt`, état en ligne relu par `_local/2026-12-16-tranche6/etat.mjs`, téléchargements captés par un espion de page) :
  - US-1.4 et choix 44 : sans mail, « Indique ton adresse mail. » ; mail inconnu : message neutre, en information (pas le rouge). Bouton caché en mode « Créer un compte ». **Conforme.**
  - US-8.1 : lien « Tes données » sur l'écran de connexion (44 px) ; page sans script, 5 parties, retour à Skools (48 px). **Conforme.**
  - US-1.1 rejouée : compte créé. Choix 43 : Réglages dit « Mail pas encore vérifié » avec « Renvoyer le mail » ; un renvoi juste après l'inscription répond « Trop d'essais, réessaie dans quelques minutes. » (limite de Firebase) : envoi réussi pas encore vu. EG-8 : les 6 nouveaux boutons de Réglages font 48 px. **Conforme.**
  - Choix 40, 48, US-8.3 : import d'un fichier de 3 élèves : fenêtre « Remplacer ta classe ? » avec les nombres, copie de la classe actuelle téléchargée d'abord, « Sauvegarde importée : 3 élèves. » ; en ligne, classe, niveaux, élève « à classer », compétence ajoutée, masquée et mois identiques au fichier. La copie automatique réimportée redonne la même classe. **Conforme.**
  - DC-60 : fichier abîmé → « Ce fichier n'est pas une sauvegarde Skools. » ; 51 élèves → « Ce fichier a 51 élèves : une classe Skools en a 50 au plus. » ; fichier piégé : nom de classe et prénom affichés échappés, aucune image créée. **Conforme.** Défaut mineur trouvé : « Sauvegarde importée : 1 élèves. » (pluriel), à corriger par un test rouge.
  - US-4 : l'import fait dans un onglet s'affiche seul dans l'autre. Choix 45 en ligne : « Télécharger mes données » → fichier complet, toast « Sauvegarde téléchargée. ». **Conforme.**
  - EG-1 et EG-10 : import de 32 élèves de 320 évaluations (fichier de 5 Mo) en 18,7 s, relu en ligne : 32 élèves, 10 240 évaluations. **Conforme.**
  - DC-61 et DC-69, coupure (outil d'essai, mode « ecritures ») : coupée en phase 1 → message « Les élèves du fichier ne sont pas encore créés… », onglets fermés (30 anciens élèves sur 32 déjà supprimés), rouverts en ligne : suppressions parties seules, classe vide, sans perte (copie téléchargée). Coupée en phase 2 (50 élèves) → « Il se terminera seul au retour du réseau, même si tu fermes l'appli. » (22 sur 50 arrivés), onglet fermé, rouvert en ligne : 50 élèves, 16 000 évaluations en ligne. Indicateur « Enregistrement… » pendant l'attente. **Conforme.**
  - Défaut « 1 élèves » : test rouge vu (`US-8.3 : un seul élève importé s'écrit au singulier`), corrigé dans `logique.js` ; suite complète rejouée, règles envoyées sur le projet de dev : 176 tests sur 176.
  - Choix 45 hors ligne (outil d'essai, mode « tout », page rechargée : « Hors ligne : aucune modification en attente ») : « Télécharger mes données » ouvre « Télécharger tes données ? » avec le texte de la note ; « Télécharger » → fichier `skools-sauvegarde-2026-12-16.json` et toast « Sauvegarde téléchargée. ». **Conforme.**
  - Affichage 1920 et 1280 (Réglages, parties Sauvegarde et Compte) : pas de débordement, aucun bouton visible sous 44 px. Console : les seules erreurs viennent du chargement fait hors ligne exprès. **Conforme.**
  - US-8.2 et choix 41 (le mot de passe tapé par l'utilisateur, l'agent n'en tape jamais) : fenêtre « Tout sera supprimé : … 50 élèves et 16000 évaluations… », « Télécharger mes données d'abord », champ mot de passe. Après « Supprimer définitivement » : écran de connexion, « Ton compte et toutes ses données sont supprimés. » ; plus de base Firestore dans `indexedDB.databases()`, aucune clé `skools:` (restent les clés techniques `firestore_*` de coordination des onglets, sans donnée) ; rechargé hors ligne : écran de connexion. En ligne, relu avec le jeton gardé avant : classe 404, 0 élève ; connexion au compte : `INVALID_LOGIN_CREDENTIALS`. **Conforme.** Petit défaut d'affichage : « 16000 » sans espace des milliers.
  - Essai avec la boîte mail de l'utilisateur (son accord, QCM du 2026-12-16 ; compte créé et supprimé par lui, sur le projet de dev) : à l'inscription, Firebase répond 503 à l'envoi (`sendOobCode`) et aucun mail n'arrive ; l'appli ne dit rien (DC-65 : échec ignoré), Réglages affiche « Mail pas encore vérifié ». « Renvoyer le mail » : réponse 200, mail reçu, lien suivi. Réglages n'affiche « Mail vérifié » qu'à sa réouverture (DC-65 : `reload` à l'ouverture de l'onglet), pas au retour sur la page. « Se déconnecter » (DC-67) : plus de base Firestore, aucune clé `skools:`, écran de connexion. Mot de passe oublié (US-1.4) : mail reçu, nouveau mot de passe choisi, connexion avec lui, « Mail vérifié » ; puis suppression du compte par l'utilisateur : message de suppression, appareil vidé. **Conforme.**
  - **Cause des 49 élèves restés en ligne** sous un compte supprimé (uid commençant par `2E7m9M`) : le script de mesure `_local/2026-12-16-tranche6/mesures-rd.mjs`, pas l'appli. Sa dernière étape supprimait les 49 élèves restants et la classe en un seul envoi (« restants : 49 ; suppression : 400 Transaction too big »), puis supprimait le compte sans relire (« compte supprimé : 200 »). L'appli ne supprime le compte qu'après une relecture du serveur qui ne trouve plus aucun élève, par envois de 400 Ko au plus (DC-62, `supprimerCompte`). Test de garde ajouté : `US-8.2 : classe de 50 gros élèves (volume EG-1)…` (envois sous 400 Ko ; un envoi refusé au milieu laisse le compte) . Sa première version a échoué, à cause du test lui-même : son faux appareil gardait les élèves déjà supprimés, alors que dans l'appli la liste de l'appareil se vide avec eux ; le test a été corrigé, pas l'appli, puis il est passé. Ce comportement de l'appli est celui vu en vrai : la suppression depuis l'appli de 50 élèves (ci-dessus) laisse 0 élève. Preuve en ligne : la suppression depuis l'appli d'une classe de 50 élèves de 320 évaluations (ci-dessus) laisse 0 élève. Effacés le 2026-12-16 avec l'accord de l'utilisateur (identifiant complet donné par lui) : `firebase.cmd firestore:delete instits/2E7m9M… --recursive --project skools-dev-bf09c`, code de sortie 0 (l'outil a réduit ses envois de 250 à 4 suppressions, même limite de taille) ; relancée, rien à faire. Pas relu en ligne : l'outil n'a pas de commande de lecture.
- **Relecture du code et de sécurité** (agent indépendant, 2026-12-16, diff `7008eda..ce0fbb5`) : aucun bloquant ; un majeur, M1 (la copie avant import venait de l'état de l'appareil, alors que l'import supprime aussi les élèves du serveur que l'appareil n'a pas encore reçus : perte possible) ; sept mineurs. Fichier piégé, échappement, règles d'accès, ordre de la suppression et absence de secret relus sains. Corrections : DC-73 ; choix 50, 51 et 52 posés à l'utilisateur (QCM du 2026-12-16). Écart de conception relu par `relecteur-conception` : accepté, quatre mineurs de clarté corrigés dans la note.
- **Corrections, tests** : vus rouges avant le code : ordre lecture du serveur puis copie, copie contenant un élève inconnu de l'appareil, ni copie ni envoi sans réseau (3 tests de `sauvegarde.test.mjs`) ; nom de la copie (choix 51). Suite complète, règles envoyées sur le projet de dev : 177 tests sur 177, aucun ignoré.
- **Corrections, navigateur** (2026-12-17, 127.0.0.1:3232, compte inventé de `compte-essai.txt` recréé par l'utilisateur, « autre appareil » simulé par `_local/2026-12-16-tranche6/autre-appareil.mjs`, REST) :
  - Choix 50 et 51 : import de 3 élèves ; la copie téléchargée s'appelle `skools-copie-avant-import-2026-12-17-09h25.json` et contient les 5 élèves du serveur, dont les 2 ajoutés par l'autre appareil. **Conforme.** Le cas exact de M1 (appareil qui n'a pas encore reçu l'élève au moment de l'import) n'est pas reproductible ici : en coupant l'écoute de l'appareil (outil d'essai, mode « ecoute »), la lecture du serveur échoue aussi ; l'import répond alors « Il faut du réseau pour importer. Rien n'a changé. » sans télécharger de copie (choix 50, **conforme**). M1 reste prouvé par le test automatique.
  - m6 : pendant l'import de 32 gros élèves, feuille fermée, second fichier choisi et confirmé → toast « Un import est déjà en cours. », une seule copie téléchargée, puis « Sauvegarde importée ». **Conforme.**
  - m3 : le champ fichier est hors de `#contenu` ; le même champ sert après plusieurs redessins de Réglages, et chaque fichier choisi est bien traité. **Conforme.**
  - Choix 52 : Réglages affiché, page qui redevient visible → une requête `accounts:lookup` part (revérification du mail) ; sur un autre onglet de Skools, rien ne part. **Partiel** : prouvé sur un événement simulé ; un retour depuis une autre fenêtre sans que la page soit cachée (focus seul) ne déclenche pas `visibilitychange` : suite proposée (écouteur `focus`). L'affichage de « Mail vérifié » lui-même passe par le même dessin que l'ouverture de Réglages, vu par l'utilisateur plus haut.
  - m1 (message de la suppression en toast si la feuille est fermée) : relu dans le code seulement, pas déclenché dans le navigateur (il faudrait une suppression qui échoue, mot de passe tapé par l'utilisateur).
  - Console : seules les erreurs des chargements coupés exprès.
- Suites laissées (DC-73) : choix 52 au retour par le focus seul ; « 16000 » sans espace des milliers (fenêtre de suppression) ; m4 (aucun retour pour « Télécharger mes données d'abord » dans la feuille de suppression, téléchargement bloqué non détecté) ; m5 (lecture du serveur bornée à 15 s, refus possible sur réseau lent, calcul non mesuré).
- **Testeur indépendant** (agent `testeur`, boîte noire, 2026-12-17, commit `8a59d17`, 127.0.0.1:3232, compte inventé) : aucun bloquant, aucun majeur. Conformes : US-1.6, US-8.1, US-8.3, EG-7 (ce qui s'observe), EG-8, EG-10, choix 40, 43 (affichage), 44, 47, 48, 49 (import), 51, 52, fenêtre « Supprimer mon compte » (choix 41, ouverte puis fermée), fichiers abîmés refusés, fichier piégé affiché échappé. Partiels ou non vérifiés par lui, déjà prouvés plus haut : US-1.4 (mails, essai de l'utilisateur), choix 45 hors ligne, choix 50 (lecture sur le serveur : test automatique et navigateur).
  - ANO-1 (Échap ne fermerait pas la fenêtre de suppression) : écartée. La fenêtre est un `<dialog>` ouvert par `showModal`, que le navigateur ferme lui-même sur un vrai appui d'Échap ; le testeur a envoyé un événement clavier simulé, qui ne déclenche pas ce geste natif. Pas rejoué avec une vraie touche (session terminée).
  - OBS-1 (import de 3 élèves : environ 15 s d'« Enregistrement… », et « Aucun élève pour l'instant » un instant entre la phase 1 et la phase 2) : comportement de DC-61 (suppressions attendues avant les créations), gardé ; soumis à l'utilisateur dans le compte rendu.
- **Nettoyage** (2026-12-17) : le compte inventé de `compte-essai.txt` supprimé par `_local/2026-12-16-tranche6/nettoyer.mjs` (élèves un par un, classe, relecture : 0 élève, classe 404, puis compte : 200). Outil d'essai `essai-hors-ligne-sw.js` désinscrit du navigateur et son cache effacé (le fichier reste hors Git, ignoré).
- **Contrôle de clôture par la session principale** (2026-12-17, commit `babf028`) : dépôt propre ; règles envoyées sur le projet de dev, suite complète rejouée : 177 tests sur 177, aucun ignoré ; preuves de la tranche relues. Restent pour la recette (tranche 8) : Échap sur la fenêtre de suppression avec une vraie touche (ANO-1) ; effacement des 49 élèves orphelins pas relu en ligne ; m1 (message de suppression en toast) jamais déclenché ; choix 52 au retour par le focus seul.

## Tranche 7 : installation, mises à jour, ouverture sans réseau
- **Revue de conception** (agent `relecteur-conception`, 2026-12-17, commit de départ `46e007d`, code pas écrit) : 1 bloquante, 5 majeures, 4 mineures (RD-1 à RD-10). Toutes corrigées dans la note (DC-74 à DC-85) ; RD-5 (sens de « lancement ») tranché par l'utilisateur (QCM du 2026-12-17). Seconde lecture (même agent) : les 10 remarques fermées, **acceptée sous réserve** de deux phrases ajoutées ensuite (place de `.gitattributes` dans DC-76, test suspendu pour le commit de secours dans DC-82). Aucune remarque écartée.
- **Tests automatiques** : vus rouges avant le code (module `outils/version-sw.mjs` absent ; `inscrireServiceWorker` et `estLeServiceWorker` absents), puis verts. Deux pannes volontaires du `sw.js` attrapées (effacement du cache en service sur échec ; requête POST servie). Suite complète, règles envoyées sur le projet de dev : 203 tests sur 203, aucun ignoré. Couverture : `logique.js` 99 % des lignes, `version-sw.mjs` 92 % (seule la ligne de commande n'est pas exercée). `sw.js` est chargé par `vm` : couverture non mesurée par Node, la protection est dans les 23 tests de `service-worker.test.mjs`.
- **Navigateur** (2026-12-17, copie de `docs/` sur localhost:3234, outil d'essai enfermé dans une fonction devant le vrai `sw.js`, compte inventé créé et connecté par l'utilisateur, projet de dev) :
  - Service worker actif et contrôlant la page, `updateViaCache: none` ; cache `skools-app-4484f1b6841c` de 21 fichiers ; aucune adresse Firebase dans le Cache Storage ; manifeste lu (`Skools standalone`). **Conforme.**
  - US-5.1 : serveur 3234 arrêté et Firebase coupé, page rechargée : classe « Grande section », l'élève, le programme (15 compétences), Réglages « Skools, version 1 · 4484f1b6841c », `aide.html` et `donnees.html` ; tous les fichiers, programmes compris, viennent du cache (en 30 ms). **Conforme.** EG-2 : le premier affichage mesuré (4,2 s) n'est pas fiable, la page tournait en arrière-plan (fenêtre de la session fermée) ; non vérifié sur le PC, reste pour les vrais appareils et la recette.
  - US-2.3 : une note mise hors ligne (« 1 modification en attente »), puis une version 2 dans la copie. Lancement 1 : ancienne version affichée, nouvelle active, ancien cache effacé, note toujours en attente. Lancement 2 : version 2 affichée (`451873dc7ce8`), aide nouvelle, note toujours en attente. Réseau rendu : « Tout est enregistré en ligne » en 6 s. **Conforme.**
  - Tout ou rien (RD-6) : version 3 dont `programmes/ps-invente.json` manque (404 vu dans le journal du serveur) : aucune nouvelle installation, la version 2 reste active avec son cache. **Conforme.**
  - Port 3232 : `sw.js` inscrit à la main, puis page rechargée : désinscrit par l'appli ; aucun service worker. **Conforme.**
  - Console : seules les erreurs des appels Firebase coupés exprès.
- **Relecture du code** (skill `code-review`, niveau high, 2026-12-17, code non commité) : 1 importante (en-têtes `Content-Encoding` et `Content-Length` de la réponse du réseau recopiés sur des octets déjà décompressés : risque sur GitHub Pages, qui compresse) et 5 mineures (fichier non commité de `docs/` compté dans la liste ; AGENTS.md sans le port 3234 ni la commande `version-sw` ; caches laissés après le retrait local ; `$` des noms de fichiers interprétés ; liste attendue calculée par le code testé). Toutes corrigées, tests rouges d'abord pour trois d'entre elles ; mise à jour vers le code corrigé rejouée (deux lancements) : seul `content-type` est gardé, les modules se chargent. Relecture de sécurité non lancée : la tranche ne touche ni règle d'accès, ni API, ni écriture des données.
- **Testeur indépendant** (agent `testeur`, boîte noire, 2026-12-17, commit `9adac87`, localhost:3234) : aucune anomalie. Conformes : manifeste, service worker, cache complet sans Firebase, port 3232 sans service worker, US-5.1 sans réseau (classe, élève, programme, Réglages et version, aide et données avec leur retour, thème), US-2.3 (deux lancements, modification en attente gardée puis envoyée, ancien cache effacé), page d'aide à 375 et 1280 px (boutons de 48 px), liens vers l'aide, console. Non vérifiés : US-2.1 et US-2.2 (geste d'installation et plein écran : vrais appareils).
  - OBS-1 : au lancement 1, les fichiers chargés ensuite (par exemple `aide.html`) viennent déjà de la nouvelle version. Comportement voulu (DC-78 : activation immédiate, la page ouverte garde son code).
  - OBS-2 : l'aide dit « si rien ne change, recommence une fois » pour le deuxième lancement ; jugé clair.
  - OBS-4 : le lien de l'écran de connexion ne citait pas l'ordinateur : corrigé (« Installer Skools sur ta tablette, ton téléphone ou ton ordinateur »).
  - OBS-5 : retour sur une appli restée en arrière-plan (`update()`) pas joué, comme prévu par DC-85.
- **Avant le premier envoi** (2026-12-17) : historique complet relu : aucune adresse mail dans le contenu des fichiers (hors `@example.com`). Adresse d'auteur des 35 sauvegardes remplacée par l'adresse masquée de GitHub (choix de l'utilisateur, QCM), contenu final identique ; copie de secours de l'historique d'avant : `_local/2026-12-17-tranche7/avant-masquage-mail.bundle` (hors Git) ; numéros de sauvegarde cités dans `CONCEPTION.md` et ce fichier mis à jour.
- **Publication** (2026-12-17) : dépôt public `github.com/mmorin200397-oss/skools`, créé par l'utilisateur ; deux envois faits par lui (le garde-fou du cockpit refuse un envoi de `main` par l'agent), chacun avec son accord (QCM). GitHub Pages : branche `main`, dossier `/docs`, construction réussie. Les 21 fichiers de `FICHIERS`, demandés avec `?v=` sur le site publié : tous 200, empreinte recalculée égale à `VERSION` (`ef386269342e`).
  - Navigateur intégré de l'appli Claude : il refuse d'inscrire le service worker sur le site publié (« An unknown error occurred when fetching the script »), alors que `sw.js` répond 200 en `application/javascript`. Limite de ce navigateur pour un site extérieur : le même site dans Edge (Playwright) inscrit le service worker, remplit `skools-app-ef386269342e` (21 fichiers) et contrôle la page ; Edge hors ligne (`setOffline`) : la page se recharge et `aide.html` vient du cache. **Conforme** (dans Edge).
  - Connexion sur le site publié (navigateur intégré, compte d'essai, mot de passe tapé par l'utilisateur) : la classe s'affiche. Aucun domaine à autoriser dans Firebase Auth pour la connexion par mail. **Conforme.**
- **Vrai appareil** (téléphone Android de l'utilisateur, Samsung Internet, 2026-12-17) :
  - US-2.1 : installé par « Ajouter la page à » puis « Installer en tant qu'application Web », menu en bas à droite : l'aide ne le disait pas (elle ne parlait que de Chrome, menu en haut). Aide corrigée (Chrome ou Samsung Internet, menu en haut ou en bas) et choix 53 complété. **Conforme après correction.**
  - US-5.1, premier essai : en mode avion, l'appli s'ouvre sur l'écran de connexion (« Pas de connexion internet » après « Se connecter ») : l'utilisateur ne s'était pas encore connecté sur le téléphone. Comportement attendu (US-5.1 : « connectée une fois sur cet appareil ») ; la page venait bien du cache.
  - US-2.3 : après le second envoi, l'appli installée affiche dans Réglages la version publiée `8c240d7b5db4`, sans réinstallation. **Conforme.** Le passage par l'ancienne version au premier lancement n'a pas été observé sur le téléphone.
  - US-5.1 et EG-2 : connecté dans l'appli installée, appli fermée, mode avion, rouverte depuis l'icône : classe visible en moins de 3 s (à l'œil, une mesure). **Conforme.** La mesure de 10 essais reste pour la recette. iPhone et iPad (Safari) : non essayés.
- **Nettoyage** (2026-12-17) : service worker de la copie désinscrit et caches effacés sur localhost:3234 ; aucun service worker ni cache sur 3232 ; serveurs 3232 et 3234 arrêtés ; session Edge de Playwright fermée. La copie d'essai et la copie de secours de l'historique restent dans `_local/2026-12-17-tranche7/` (hors Git). Le compte d'essai de l'utilisateur (projet de dev) est gardé à sa demande ou supprimé par lui (voir le compte rendu).
