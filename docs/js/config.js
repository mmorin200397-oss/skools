// Configuration web Firebase. Publique par nature (EG-5) : la sécurité vient des règles d'accès de la base.
// Analytics n'est ni chargé ni configuré (DC-14) : pas de statistiques sur les instits.

// Projet de DÉVELOPPEMENT : tests et essais, comptes et élèves inventés.
export const CONFIG_DEV = {
  apiKey: "AIzaSyALhIOntxLkvdEtMawJDuCxwAWbX9MC6-k",
  authDomain: "skools-dev-bf09c.firebaseapp.com",
  projectId: "skools-dev-bf09c",
  storageBucket: "skools-dev-bf09c.firebasestorage.app",
  messagingSenderId: "824057161005",
  appId: "1:824057161005:web:e9aef2f1d1b5a29a705fa4",
};

// Projet RÉEL et nom d'hôte exact du site publié : remplis à la mise en service (tranche 9).
// Tant qu'ils sont vides, toutes les adresses utilisent le projet de développement.
export const CONFIG_REEL = null;
export const HOTE_REEL = null;
