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
- **security-review** (sur le commit `08aa93e`) : aucune faille de confiance 8 ou plus. Règles : chaque document réservé à son propriétaire, rien d'affaibli, champs du haut en liste fermée. Écrans : chaque texte venu de la base passe par `esc()` ou `textContent`, identifiants filtrés dans les `id`, dates recalculées ; fiche téléchargée échappée ; adresse (`#…`) comparée à une liste fixe. Changement de compte : abonnements coupés et état vidé.

### Contre-vérification indépendante (agent `testeur`, 2026-12-16, commit `08aa93e`)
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
- **Qui, quand** : agent `relecteur-conception`, 2026-12-16, commit de départ `4032cf3`, code non écrit.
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
- **Choix à valider par l'utilisateur** : 24 à 28 dans `SPEC.md`.
