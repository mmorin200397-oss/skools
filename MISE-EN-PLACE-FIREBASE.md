# Créer un projet Firebase pour Skools

À faire deux fois : `skools-dev` pour le développement (tranche 1), puis `skools` pour le vrai (tranche 9).
Environ 10 minutes. Gratuit, sans carte bancaire. Les noms de menus peuvent varier un peu selon la langue de la console.

1. Ouvre https://console.firebase.google.com et connecte-toi avec ton compte Google.
2. **Créer un projet** : nom `skools-dev`. Accepte les conditions de Firebase. Google Analytics : **désactivé** (inutile ici, et moins de données collectées). Crée le projet.
3. **Offre** : en bas à gauche, elle doit indiquer **Spark** (gratuite). N'ajoute jamais de moyen de paiement : sans lui, Firebase ne peut rien facturer.
4. **Connexion par mail** : menu Créer (Build) > **Authentication** > Commencer > onglet « Mode de connexion » (Sign-in method) > **Adresse e-mail/Mot de passe** : active le **premier** interrupteur seulement (pas « Lien envoyé par e-mail ») > Enregistrer.
5. **Base de données** : menu Créer > **Firestore Database** > Créer une base de données.
   - Édition **Standard** si la console la demande.
   - Emplacement **europe-west9 (Paris)**. Il ne pourra plus changer.
   - **Mode production** (tout est fermé au départ ; les règles d'accès viendront de Skools).
6. **Configuration web** : roue dentée > Paramètres du projet > Général > « Vos applications » > icône Web `</>`.
   Surnom `skools-dev-web`, ne coche pas Firebase Hosting, enregistre.
   Copie le bloc `firebaseConfig` (apiKey, authDomain, projectId…) et colle-le à Claude. Il n'est pas secret : il ira dans le code public, la sécurité vient des règles d'accès.
7. **Outil Firebase** : dans un terminal PowerShell, tape `firebase.cmd login` (avec `.cmd` : PowerShell bloque la forme courte sur ce PC). Le navigateur s'ouvre : connecte-toi avec le même compte Google et accepte. Tu peux refuser l'envoi de statistiques d'usage.
8. **Mot de passe de 8 caractères** : Authentication > Paramètres > « Règles relatives aux mots de passe » (Password policy) : coche la longueur minimale, mets **8**, choisis le mode **Exiger** (Require), enregistre.
