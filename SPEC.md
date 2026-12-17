# Skools : spécification V1 (en ligne, un compte par instit)

## Contexte
- Skools suit les compétences des élèves de maternelle (PS, MS, GS), élève par élève : l'instit note un niveau par compétence (pas acquis, entraînement, mieux, quelques erreurs, acquis).
- Née pour une enseignante, l'appli est demandée par ses collègues : moins de 20 instits la première année.
- Avant la V1 : une page unique (artifact Claude, copie Netlify), GS seulement, données sur l'appareil ou dans Claude. Personne ne l'utilise en vrai : la V1 repart de zéro, sans reprise de données.
- V1 : appli installable (PWA) ouverte une fois depuis une adresse web, qui se met à jour seule ; un compte par instit ; données en ligne, synchronisées entre ses appareils et utilisables sans réseau en classe.
- Privé : les élèves d'une instit (prénoms, niveaux, évaluations) ne sont visibles que par elle.
- Coût : 0 € pour l'administrateur comme pour les instits.

## Hors périmètre V1
- Classe partagée entre deux instits (temps partiel, décharge) : V2 si demandé.
- Passage à l'année scolaire suivante : V2, avant septembre 2027. Décidé par l'utilisateur le 2026-12-16 (QCM) : dans Réglages, « Remettre la classe à zéro » efface tous les élèves et leurs notes, sur tous les appareils, et garde le nom de la classe, ses niveaux et les programmes personnalisés ; avant d'effacer, la fenêtre dit combien d'élèves et de notes vont disparaître et propose de télécharger la sauvegarde de la classe (EG-10), sans l'imposer ; le bouton d'effacement ne s'active qu'après avoir tapé EFFACER. Un élève qui reste l'année suivante (classe à double niveau) se garde en supprimant les autres un par un. À prouver en V2 : un appareil resté hors ligne pendant l'effacement ne fait revenir aucun élève effacé.
- Plusieurs classes par compte.
- Connexion par Google ou par lien reçu par mail.
- Écran d'administration : l'administrateur passe par la console Firebase.
- Reprise des données de l'ancienne version. L'artifact Claude et le site Netlify ne sont pas modifiés.
- Chiffrement de bout en bout (personne d'autre, même l'administrateur, ne peut lire).
- L'ancien programme GS repris d'un blog : retiré, remplacé par les listes fournies par l'équipe (US-7).

---

## US-1 : Créer mon compte et me connecter
**En tant qu'**instit, **je veux** un compte à mon nom, **afin de** retrouver ma classe où que je sois.

Critères d'acceptation :
- [ ] Depuis l'écran d'accueil, « Créer un compte » demande un mail et un mot de passe (8 caractères au moins) ; le compte créé, l'instit arrive dans un espace vide qui l'invite à créer sa classe.
- [ ] Un mail déjà utilisé est refusé avec un message en français.
- [ ] La connexion se fait par mail + mot de passe. Une erreur affiche « Mail ou mot de passe incorrect », sans dire lequel des deux.
- [ ] « Mot de passe oublié » envoie un mail de réinitialisation ; après réinitialisation, l'instit se connecte avec le nouveau mot de passe et retrouve sa classe.
- [ ] Une fois connectée, l'instit le reste à chaque ouverture de l'appli, jusqu'à ce qu'elle se déconnecte (vérifié après 7 jours sans ouverture).
- [ ] « Se déconnecter » (Réglages) ramène à l'écran de connexion ; ensuite, sur cet appareil, aucun prénom ni évaluation n'est lisible, même hors ligne.

## US-2 : Installer l'appli une fois et recevoir les corrections
**En tant qu'**instit, **je veux** installer Skools sur l'écran d'accueil, **afin de** ne plus chercher le lien et d'avoir toujours la dernière version.

Critères d'acceptation :
- [ ] Depuis l'adresse de l'appli, l'instit l'installe sur l'écran d'accueil : Chrome sur Android (« Installer l'application »), Safari sur iPhone et iPad (« Sur l'écran d'accueil »). Une page d'aide dans l'appli montre les deux façons.
- [ ] Ouverte depuis son icône, l'appli s'affiche en plein écran, sans barre d'adresse.
- [ ] Après la publication d'une nouvelle version, l'appli installée l'utilise au plus tard au deuxième lancement, sans rien réinstaller, et sans rien perdre.

## US-3 : Voir mes élèves, et seulement les miens
**En tant qu'**instit, **je veux** que personne d'autre ne voie mes élèves, **afin de** protéger les enfants de ma classe.

Critères d'acceptation :
- [ ] Une instit ne voit que les élèves créés avec son compte.
- [ ] Test automatique sur le projet de développement, avec deux comptes inventés A et B : B et un visiteur non connecté lisent zéro donnée de A et ne peuvent rien écrire, modifier ni supprimer chez A.
- [ ] Un élève a un prénom (obligatoire, 40 caractères au plus ; un émoji compte pour 2) et un niveau. L'appli ne demande ni nom de famille ni date de naissance.

## US-4 : Retrouver ma classe sur tous mes appareils
**En tant qu'**instit, **je veux** la même classe sur mon téléphone, ma tablette et mon ordinateur, **afin de** noter là où je suis et de ne rien perdre si un appareil casse.

Critères d'acceptation :
- [ ] Sur un nouvel appareil, se connecter suffit pour retrouver toute la classe (élèves, évaluations, réglages, programme personnalisé).
- [ ] Une évaluation notée sur un appareil en ligne apparaît sur un autre appareil en ligne, connecté au même compte, en moins de 10 secondes, sans recharger.
- [ ] Les évaluations notées sur deux appareils, sur des compétences différentes, sont toutes gardées, même notées hors ligne en même temps.
- [ ] Si la même compétence du même élève est notée sur deux appareils hors ligne, la note arrivée en dernier sur le serveur l'emporte (cas rare, accepté) et l'appli ne montre pas d'erreur.

## US-5 : Noter sans réseau en classe
**En tant qu'**instit, **je veux** noter même sans wifi, **afin de** ne pas dépendre du réseau de l'école.

Critères d'acceptation :
- [ ] Sans réseau, l'appli installée s'ouvre et affiche la classe, si l'instit s'y est connectée une fois sur cet appareil.
- [ ] Les évaluations notées hors ligne restent sur l'appareil et partent seules au retour du réseau, sans action de l'instit.
- [ ] Un indicateur dit « Hors ligne : N modifications en attente » ou « Tout est enregistré en ligne ».
- [ ] Fermer l'appli hors ligne, puis la rouvrir en ligne, envoie les modifications en attente : rien n'est perdu.

## US-6 : Choisir le niveau de chaque élève
**En tant qu'**instit de classe simple ou à double niveau, **je veux** donner un niveau à chaque élève, **afin d'**évaluer chacun sur le programme de son niveau.

Critères d'acceptation :
- [ ] À la création de sa classe, l'instit coche le ou les niveaux de sa classe (PS, MS, GS) ; elle peut les changer ensuite dans Réglages.
- [ ] Chaque élève a un niveau parmi ceux de la classe ; sa fiche ne montre que les compétences de son niveau.
- [ ] Dans une classe à plusieurs niveaux, les onglets Programme et Mois se filtrent par niveau.
- [ ] Changer le niveau d'un élève demande une confirmation et n'efface aucune évaluation déjà faite.

## US-7 : Évaluer sur les programmes de l'équipe
**En tant qu'**instit, **je veux** les listes de compétences de mon équipe pour la PS, la MS et la GS, **afin d'**évaluer sur ce que nous enseignons vraiment.

Critères d'acceptation :
- [ ] Les programmes PS, MS et GS viennent des listes fournies par l'équipe, rangées par domaine.
- [ ] Chaque compétence a un identifiant stable qui commence par son niveau (`ps-`, `ms-`, `gs-`). Corriger un libellé ou ajouter une compétence ne fait perdre aucune évaluation.
- [ ] L'ancien programme GS repris d'un blog n'apparaît nulle part : ni dans l'appli, ni dans le code, ni dans l'historique Git (test automatique).
- [ ] Les personnalisations d'aujourd'hui marchent comme avant et sont propres à chaque compte : modifier un libellé ou un exemple, masquer une compétence, en ajouter une, choisir ses mois.

## US-8 : Supprimer mon compte et savoir ce qui est gardé
**En tant qu'**instit, **je veux** savoir quelles données sont gardées et pouvoir tout supprimer, **afin de** respecter les familles.

Critères d'acceptation :
- [ ] Une page « Tes données » dit : ce qui est gardé (mail, prénoms, niveaux, évaluations), où (pays des serveurs), qui peut y accéder, comment tout supprimer.
- [ ] Réglages > « Supprimer mon compte » demande une confirmation, puis supprime toutes ses données en ligne et son compte. Un test le vérifie : plus aucun document à son nom, et la connexion échoue ensuite.
- [ ] « Télécharger mes données » donne un fichier avec toute sa classe, qu'elle peut réimporter dans son compte.

## US-9 : Garder la fiche à imprimer
**En tant qu'**instit, **je veux** imprimer ou télécharger la fiche d'un enfant, **afin de** la montrer aux parents.

Critères d'acceptation :
- [ ] La fiche d'un élève s'imprime et se télécharge comme aujourd'hui, avec les compétences de son niveau.

---

## Exigences générales
Ce qui n'est pas fixé ici ne sera pas testé. Le numéro `EG-n` d'un sujet ne change jamais.
- [ ] **EG-1 Volume** : une classe de 32 élèves dont chaque compétence de son niveau (environ 320) est évaluée, avec 10 niveaux d'historique : les critères des US tiennent, et chaque document en ligne reste sous 500 Ko (la limite est 1 Mio), pour un usage normal : les règles bornent le nombre d'entrées, pas leur contenu (choix 16).
- [ ] **EG-2 Temps de réponse** : avec ce volume, l'appli installée affiche la classe moins de 3 s après le lancement, en ligne comme hors ligne ; une note s'affiche moins de 0,5 s après le toucher (pire de 10 mesures sur une tablette de l'équipe).
- [ ] **EG-3 Fiabilité** : une note s'enregistre sur l'appareil au moment du toucher : fermer l'appli juste après ne la perd pas, en ligne comme hors ligne.
- [ ] **EG-4 Navigateurs** : Safari sur iPhone et iPad, Chrome sur Android, Chrome et Edge sur ordinateur, dans leur version du jour de la recette.
- [ ] **EG-5 Sécurité** : les règles d'accès en ligne sont prouvées par le test d'US-3. Le dépôt public ne contient que la configuration web de Firebase, publique par nature ; aucune clé d'administration, aucun mot de passe, aucune donnée d'élève.
- [ ] **EG-6 Coût** : 0 € par mois. Firebase sans moyen de paiement enregistré (offre Spark : au-delà des quotas, le service s'arrête au lieu de facturer), GitHub Pages gratuit. Usage de 20 instits (quotas du jour : 50 000 lectures, 20 000 écritures) : moins de 10 % un jour ordinaire (toutes notent 2 compétences pour toute leur classe, choix 21), moins de 40 % un jour de bilan général (toutes notent 10 compétences pour toute leur classe). Seuil précisé par l'utilisateur le 2026-12-16 (tranche 2) ; estimé par le compte des écritures, mesuré en recette dans la console Firebase (onglet Utilisation) sur une journée d'essai.
- [ ] **EG-7 Données personnelles** : prénoms, niveaux et évaluations stockés en Europe (Paris). Les comptes des instits (mail, mot de passe chiffré) sont gérés par Firebase Authentication, qui ne fonctionne qu'aux États-Unis ; la page « Tes données » le dit. Seuls les prénoms identifient un élève ; tout se supprime d'un bouton (US-8).
- **EG-8 Accessibilité** : pas d'exigence en plus d'aujourd'hui (boutons de 44 px au moins).
- **EG-9 Disponibilité** : pas d'exigence chiffrée (offre gratuite sans garantie) ; le mode hors ligne (US-5) couvre les coupures.
- [ ] **EG-10 Échanges** : export et import d'un fichier de sauvegarde de toute la classe (US-8).

---

## Choix par défaut (à contester !)
Validés par l'utilisateur le 2026-12-16 (QCM), comme la localisation des comptes aux États-Unis (EG-7).
1. **Connexion** : mail + mot de passe seulement. Pas de lien reçu par mail : sur iPhone, il s'ouvre dans Safari au lieu de l'appli installée.
2. **Vérification du mail** : un mail de vérification est envoyé à l'inscription, sans bloquer l'usage.
3. **Inscription** : libre, sans validation par l'administrateur.
4. **Un compte = une classe**, celle de l'année en cours.
5. **Rangement en ligne** : un document par élève, plus un document pour la classe (niveaux, réglages, personnalisations), pour rester loin de la limite de 1 Mio par document.
6. **Conflit** sur une même compétence notée hors ligne sur deux appareils : la dernière arrivée au serveur gagne.
7. **Bibliothèque Firebase** copiée dans le dépôt à une version figée (pas de chargement depuis internet), pour que l'appli marche hors ligne. C'est une dépendance.
8. **Base en ligne** à Paris (europe-west9).
9. **Deux projets Firebase** : un de développement (tests, données inventées), un réel. L'administrateur les crée avec son compte Google.
10. **Déconnexion** : efface les données de l'appareil, pour un appareil prêté ou partagé.
11. **Mises à jour** : prises au lancement suivant, sans message.
12. **Ancienne version** (artifact Claude, site Netlify) : laissée telle quelle ; retirée à la mise en service, avec l'accord de l'administrateur.
13. **Interface** : celle d'aujourd'hui (onglets Élèves, Programme, Mois, Réglages), plus l'écran de connexion et la page « Tes données ».
14. **Format des programmes** : le JSON d'aujourd'hui (domaines, sous-domaines, compétences, exemple et périodes en option), plus le niveau ; identifiants du type `gs-langage-001`.
15. **Hébergement** : les pages de l'appli dans `docs/`, publiées par GitHub Pages depuis un dépôt public, sans donnée ni secret.
16. **Abus** (validé le 2026-12-16) : avec l'inscription libre, un inconnu peut épuiser le quota gratuit du jour en écrivant dans sa propre classe ; risque accepté, avec plafonds dans les règles (champs connus seulement, textes du premier niveau bornés, nombre d'entrées borné) (DC-20). Précisé le 2026-12-16 (tranche 2, DC-29) : les règles ne peuvent pas borner le contenu de chaque évaluation, donc un inscrit malveillant pourrait remplir le stockage gratuit ; risque accepté par l'utilisateur. Firebase arrête alors les écritures sans facturer, l'administrateur efface le compte fautif dans la console.
17. **Mot de passe** (validé le 2026-12-16) : 8 caractères au moins, imposé aussi par Firebase (règle de mot de passe en mode « Exiger », réglée dans la console de chaque projet).
18. **Classe exemple** (tranche 2, validé le 2026-12-16) : le bouton de l'ancienne version qui crée six élèves fictifs n'est pas repris ; la classe vide invite à ajouter ses élèves.
19. **Ordre des élèves** (tranche 2, validé le 2026-12-16) : par prénom, comme aujourd'hui, sur tous les appareils.
20. **Thème clair ou sombre** (tranche 2, validé le 2026-12-16) : propre à chaque appareil, gardé sur l'appareil ; ce n'est pas un des « réglages » d'US-4.1.
21. **Jour ordinaire** (tranche 2, validé le 2026-12-16) : pour EG-6, chaque instit note 2 compétences pour toute sa classe (environ 70 écritures avec les retouches, 7 % du quota pour 20 instits). Avec 3 compétences, le compte donne 11 %, au-dessus du seuil.
22. **Fiche à imprimer** (tranche 2, validé le 2026-12-16) : « comme aujourd'hui » (US-9) veut dire que la fiche liste les compétences déjà évaluées de l'élève, avec le compte des compétences programmées pas encore évaluées, comme l'ancienne version ; « de son niveau » s'appliquera avec les niveaux (tranche 4).
23. **Comportements gardés** (tranche 2, validés le 2026-12-16) : deux prénoms qui ne diffèrent que par les majuscules ou les accents sont acceptés avec un avertissement de doublon ; recharger depuis une fiche ramène à la liste ; tant que le curseur est dans une case de recherche, les changements venus d'un autre appareil attendent ; après une écriture refusée, le bandeau rouge reste jusqu'au rechargement.
24. **Déconnexion avec des modifications pas encore envoyées** (tranche 3, validé le 2026-12-16) : une confirmation dit combien de modifications ne sont pas encore en ligne et qu'elles seront perdues ; « Se déconnecter quand même » les efface avec le reste de l'appareil (choix 10).
25. **Indicateur** (tranche 3, validé le 2026-12-16) : une modification = un élève (ou la classe) changé par un geste, donc une note compte pour 1 ; hors ligne sans rien en attente, l'indicateur dit « Hors ligne : aucune modification en attente ». En plus des deux textes d'US-5.3 : « Connexion… » à l'ouverture (4 s au plus avant de dire « Hors ligne ») et « Enregistrement… » en ligne pendant l'envoi.
26. **Envoi qui n'aboutit pas** (tranche 3, validé le 2026-12-16) : la bibliothèque Firebase ne dit pas à l'appli que le quota gratuit du jour est atteint ; elle garde les modifications et réessaie. Quand, en ligne, des modifications attendent depuis plus de 20 s, un bandeau dit « Tes modifications attendent sur cet appareil : le service en ligne ne les reçoit pas pour l'instant. Elles partiront seules. », à la place de « Trop de modifications aujourd'hui, réessaie demain. ».
27. **Session coupée sans demande** (tranche 3, revu après la relecture de sécurité, validé le 2026-12-16) : si la session se coupe sans « Se déconnecter » (mot de passe changé sur un autre appareil, compte supprimé), l'appareil est effacé comme après « Se déconnecter » (choix 10), dès que l'appli s'en aperçoit : à l'ouverture suivante, ou, si elle reste ouverte, quand Firebase renouvelle la session (en principe dans l'heure, non mesuré). Un appareil prêté ou partagé ne garde donc pas les prénoms. Les modifications pas encore envoyées depuis cet appareil sont perdues, sans confirmation.
28. **Cache effacé par le navigateur** (tranche 3, validé le 2026-12-16) : un navigateur à court de place, ou Safari pour un site non installé après 7 jours sans visite, peut effacer les données de l'appareil ; des modifications faites hors ligne et pas encore envoyées seraient alors perdues. L'appli demande au navigateur de garder ses données, et l'installation (tranche 7) réduit ce risque ; la page « Tes données » le dira (tranche 6).
29. **Niveaux à la création de la classe** (tranche 4, validé le 2026-12-16) : à la première ouverture, avant tout autre écran, l'appli demande « Coche le ou les niveaux de ta classe » (PS, MS, GS). Les classes créées avant la tranche 4 (sans niveau enregistré, projet de dev seulement) passent par le même écran à l'ouverture suivante.
30. **Compétence personnalisée** (tranche 4, validé le 2026-12-16) : elle appartient à un seul niveau, celui affiché quand l'instit la crée. Celles ajoutées avant la tranche 4 sont en GS.
31. **Décocher un niveau qui a encore des élèves** (tranche 4, validé le 2026-12-16) : l'appli demande vers quel niveau de la classe passer ces élèves, puis le fait ; leurs évaluations sont gardées. Décocher le dernier niveau est refusé.
32. **Élève sans niveau** (tranche 4, validé le 2026-12-16) : un élève sans niveau enregistré (créé avant la tranche 4), ou dont le niveau n'est plus dans la classe (deux appareils en même temps), est lu au niveau de la classe si elle n'en a qu'un. Dans une classe à plusieurs niveaux, il est « à classer » : la liste des élèves le montre à part, en tête, avec un bouton par niveau de la classe, et l'instit choisit ; tant qu'elle n'a pas choisi, il n'apparaît ni dans Évaluer, ni dans les compteurs de Programme et de Mois, et sa fiche ne montre que ce choix. Ajouter un deuxième niveau à la classe rend donc « à classer » les élèves sans niveau enregistré : aucun élève ne change de niveau en silence. Rien n'est réécrit avant le choix de l'instit ; ses évaluations sont gardées.
33. **Ajout d'élèves dans une classe à plusieurs niveaux** (tranche 4, validé le 2026-12-16) : la feuille d'ajout demande le niveau une fois pour toute la liste collée ; par défaut, celui affiché dans Programme et Mois.
34. **Filtre de niveau** (tranche 4, validé le 2026-12-16) : dans une classe à plusieurs niveaux, un seul choix (boutons PS, MS, GS) en haut de Programme et de Mois, gardé tant que l'appli est ouverte, propre à l'appareil. La liste des élèves les montre tous, avec leur niveau ; Évaluer (une compétence pour la classe) ne montre que les élèves du niveau de la compétence.
35. **Évaluations d'un ancien niveau** (tranche 4, validé le 2026-12-16) : après un changement de niveau, elles restent en ligne mais ne s'affichent nulle part (fiche, liste, impression ne montrent que le niveau actuel) ; elles reviennent si l'élève repasse dans ce niveau.
36. **Changer le niveau d'un élève** (tranche 4, validé le 2026-12-16) : depuis son menu (bouton « ⋯ » à côté du prénom : Renommer, Changer de niveau, Supprimer), seulement dans une classe à plusieurs niveaux.
37. **Nom de classe par défaut** (tranche 4, validé le 2026-12-16) : tant que l'instit n'en a pas choisi, le nom du niveau (« Petite section ») ou les sigles des niveaux (« MS-GS »).
38. **Identifiant d'une compétence ajoutée** (tranche 4, validé le 2026-12-16) : une compétence que l'instit ajoute à partir de la tranche 4 a un identifiant qui commence par son niveau, comme celles du programme (`ms-perso-…`, US-7.2) ; son niveau se lit dans l'identifiant. Celles ajoutées avant gardent leur identifiant `perso_…` (jamais renuméroté) et restent en GS (choix 30).
39. **Niveau recoché** (tranche 4, validé le 2026-12-16) : un élève dont le niveau enregistré n'est plus dans la classe (deux appareils utilisés en même temps) est lu selon le choix 32 ; si l'instit recoche ce niveau, l'élève y revient sans confirmation, car c'est le niveau que l'instit lui a donné. Ses évaluations de l'autre niveau restent gardées (choix 35). Le message qui confirme l'ajout du niveau le dit : « Petite section ajoutée à la classe. 2 élèves y reviennent. »
40. **Import d'une sauvegarde** (tranche 6, validé le 2026-12-16) : l'import remplace toute la classe (élèves, évaluations, nom, année, niveaux, réglages du programme) par celle du fichier, après une confirmation qui dit combien d'élèves partent et combien arrivent. Il demande du réseau.
41. **Supprimer mon compte** (tranche 6, validé le 2026-12-16) : une fenêtre dit combien d'élèves et d'évaluations vont disparaître, propose de télécharger la sauvegarde d'abord, puis demande de retaper le mot de passe (Firebase exige une connexion récente pour supprimer un compte). Il faut du réseau. Ensuite l'appareil est effacé comme après « Se déconnecter » (choix 10).
42. **Qui peut accéder aux données** (page « Tes données », tranche 6, validé le 2026-12-16) : l'instit seule depuis l'appli ; l'administrateur de Skools peut techniquement les lire par la console Firebase (pas de chiffrement de bout en bout, hors périmètre V1) ; Google héberge les serveurs. Les autres instits : jamais (US-3).
43. **Mail pas encore vérifié** (tranche 6, validé le 2026-12-16) : seul Réglages > Compte le dit (« Mail vérifié » ou « Mail pas encore vérifié », avec « Renvoyer le mail ») ; aucun bandeau ailleurs. Un envoi qui échoue ne fait pas échouer l'inscription.
44. **Mot de passe oublié** (tranche 6, validé le 2026-12-16) : après l'envoi, le même message que le compte existe ou non : « Si un compte existe pour cette adresse, un mail vient de partir. Regarde aussi dans les courriers indésirables. » Ce formulaire ne dit pas si un compte existe (précisé le 2026-12-16 : l'inscription, elle, dit qu'un mail est déjà utilisé, US-1.2).
45. **Sauvegarde sans réseau** (tranche 6, validé le 2026-12-16) : « Télécharger mes données » marche hors ligne, avec ce que l'appareil a reçu ; la fenêtre dit alors que les changements faits sur un autre appareil depuis peuvent manquer.
46. **Pas d'élève sans classe** (tranche 6, validé le 2026-12-16) : la base refuse de créer un élève si la classe du compte n'existe plus (règle d'accès). Après « Supprimer mon compte », un appareil resté ouvert ne peut donc plus recréer de prénom ; au pire, dans l'heure qui suit, il recrée une classe vide, que l'administrateur peut effacer (et, cas très étroit, des élèves après elle, DC-63).
47. **Sauvegarde d'un autre compte** (tranche 6, validé le 2026-12-16) : acceptée à l'import. Le fichier ne contient ni identifiant de compte ni mail : une collègue peut passer sa classe.
48. **Copie avant import** (tranche 6, validé le 2026-12-16) : « Remplacer » télécharge d'abord, sans rien demander, la sauvegarde de la classe actuelle, puis importe le fichier.
49. **50 élèves au plus par classe** (tranche 6, choisi par l'utilisateur le 2026-12-16) : l'ajout d'élèves et l'import refusent au-delà, avec un message. Une classe de maternelle en compte une trentaine ; le plafond protège le quota gratuit de la base (EG-6).
50. **Copie avant import lue sur le serveur** (tranche 6, validé le 2026-12-16, après la relecture du code) : la copie du choix 48 est faite avec la classe lue sur le serveur juste avant l'import, et non avec ce que l'appareil a reçu : elle contient aussi ce qu'un autre appareil vient d'ajouter ou de changer. Sans réseau, l'import refuse avant toute copie. Écarté : refuser l'import tant que l'appareil n'est pas à jour.
51. **Nom de la copie avant import** (tranche 6, validé le 2026-12-16) : `skools-copie-avant-import-AAAA-MM-JJ-HHhMM.json`, distinct des sauvegardes normales (`skools-sauvegarde-AAAA-MM-JJ.json`), pour ne pas réimporter le mauvais fichier.
52. **« Mail vérifié » au retour sur la page** (tranche 6, validé le 2026-12-16) : quand la page Skools redevient visible (retour depuis la messagerie), Réglages revérifie le mail et se met à jour sans autre geste.
53. **Page d'aide** (tranche 7, à valider) : elle montre comment installer Skools avec Chrome ou Samsung Internet sur Android, Safari sur iPhone et iPad, et Chrome ou Edge sur ordinateur ; elle dit aussi que les mises à jour arrivent seules (pour avoir la dernière version : fermer l'appli puis la rouvrir), que l'appli s'ouvre sans réseau une fois connectée sur l'appareil, et, pour iPhone et iPad, qu'il faut attendre « Tout est enregistré en ligne » avant d'installer, puis se connecter dans l'appli installée. On l'ouvre depuis l'écran de connexion et depuis Réglages.
54. **Version affichée** (tranche 7, à valider) : Réglages affiche « Skools, version 1 · » suivi d'un code de version (12 caractères), qui change à chaque publication : on voit ainsi qu'une mise à jour est arrivée.
55. **Appli restée ouverte en arrière-plan** (tranche 7, à valider) : quand on revient sur l'appli, elle regarde si une nouvelle version est publiée et la prépare ; la nouvelle version s'affiche au lancement suivant, sans coupure ni message (choix 11). Un lancement est une ouverture de l'appli (fermée puis rouverte) ou un rechargement de la page ; revenir sur l'appli restée en arrière-plan n'en est pas un (décidé par l'utilisateur le 2026-12-17, QCM).
56. **Pas de bouton « Installer » dans l'appli** (tranche 7, à valider) : Safari n'en permet pas ; la page d'aide explique le geste du navigateur, le même pour toutes.
