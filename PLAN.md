# Skools : plan de construction de la V1, par tranches

Règle : chaque tranche donne une appli **qui marche**, se teste, puis se sauvegarde avec Git avant de passer à la suivante.
On commence par ce qui est le plus risqué (comptes et règles d'accès), et aucune tranche n'attend les listes de compétences de l'équipe avant la tranche 5.

| n° | Contenu | US | Pourquoi à cette place | État |
|---|---|---|---|---|
| 0 | Mise en ordre : spec, plan, conception, Git ; ancienne version rangée dans `ancienne-version/` (hors Git) | — | Rien ne se code sans spec ; le dépôt sera public, donc l'ancien programme ne doit jamais y entrer | ✅ fait le 2026-12-16 |
| 1 | Squelette en ligne : page minimale dans `docs/`, projet Firebase de dev, création de compte et connexion, un document par compte, règles d'accès, test d'isolement automatique (comptes A et B inventés) | US-1 (en partie), US-3 | **À risque** : si les règles d'accès laissent passer un autre compte, tout le reste est faux. On le prouve avant de bâtir dessus | ✅ faite le 2026-12-16, contre-vérifiée (testeur) ; conception relue, code relu |
| 2 | L'appli d'aujourd'hui branchée sur le compte : écrans repris de l'ancienne version, sans l'ancien programme, avec un petit programme inventé ; un document par élève + un pour la classe ; synchronisation entre deux appareils | US-4, US-9 | **À risque** : fixe la forme des données en ligne. Elle a besoin du squelette de la tranche 1 | ✅ faite le 2026-12-16, contre-vérifiée (testeur : 2 ANO mineures corrigées, rejouées par le développeur) ; à risque : conception relue, code relu |
| 3 | Hors ligne : cache sur l'appareil, envoi au retour du réseau, indicateur « en attente / tout est enregistré », conflits | US-5, US-4 (conflits) | **À risque** : garde les prénoms et les notes sur l'appareil, change le chargement, l'indicateur et la déconnexion. S'appuie sur la forme des données de la tranche 2 | ✅ faite le 2026-12-16, contre-vérifiée (testeur : 1 ANO corrigée et rejouée) ; à risque : conception relue, code relu, faille de sécurité corrigée ; choix 24 à 28 validés le 2026-12-16 |
| 4 | Niveaux : niveaux de la classe, niveau par élève, filtres Programme et Mois, format des programmes PS/MS/GS | US-6, US-7 (format, personnalisations) | **À risque** : ajoute le niveau à la classe, aux élèves et aux compétences ajoutées (forme des données, règles d'accès). Prépare l'arrivée des vraies listes sans les attendre | ✅ faite le 2026-12-16, contre-vérifiée (testeur : aucun KO) ; à risque : conception relue, code relu, aucune faille de sécurité ; choix 29 à 39 validés le 2026-12-16 (39 avec un message) |
| 5 | Vrais programmes PS, MS et GS de l'équipe intégrés | US-7 | **Attend les listes** de l'équipe ; placée tard pour que rien ne les attende | ⏳ à faire |
| 6 | Le compte au complet : mot de passe oublié, mail de vérification à l'inscription (choix 2), déconnexion qui efface l'appareil, suppression du compte, page « Tes données », export et import | US-1 (reste), US-8 | **À risque** : touche toutes les données, les remplace (import) et supprime des comptes. Vient quand leur forme est stable | ✅ faite le 2026-12-17, contre-vérifiée (testeur : aucun KO, 1 observation) ; à risque : conception relue, code relu (1 défaut majeur corrigé, M1), aucune faille de sécurité ; choix 40 à 52 validés les 2026-12-16 et 17 ; mails essayés avec la boîte de l'utilisateur |
| 7 | Installation et mises à jour : manifeste, icônes, service worker, page d'aide, publication GitHub Pages (envoi avec ton accord) ; ouverture de l'appli sans réseau, programme compris (`programmes/…`, servi par le service worker depuis son cache d'abord) | US-2, US-5.1 (ouverture hors ligne) | **À risque** : change le chargement de toutes les pages ; un cache mal fait fige une vieille version ou casse l'ouverture hors ligne. Sert à tester sur les vrais téléphones et tablettes avant la recette | ⏳ à faire |
| 8 | Recette V1 par un testeur indépendant (skill `recette`) | toutes | Preuve que 100 % des critères de la spec sont tenus | ⏳ à faire |
| 9 | Mise en service (skill `mise-en-service`) : projet Firebase réel, adresse donnée aux collègues, ancienne version retirée avec ton accord | toutes | La recette prouve la version, pas la bascule | ⏳ à faire |

## Ce que toi seul peux faire (je te le demanderai au bon moment)
- **Tranche 1** : créer le projet Firebase de développement avec ton compte Google (offre gratuite Spark, sans moyen de paiement), activer la connexion par mail, créer la base à Paris (europe-west9), puis me donner la configuration web. Je te guiderai pas à pas.
- **Tranche 5** : m'envoyer les listes de compétences PS, MS et GS (Word, Excel ou PDF), si possible avec le domaine et la période de chaque compétence.
- **Tranche 7** : créer le dépôt GitHub `skools` (public) et accepter chaque envoi.
- **Tranche 9** : créer le projet Firebase réel, comme celui de développement.

Les choix techniques (décisions `DC-n`) sont dans `CONCEPTION.md`.
