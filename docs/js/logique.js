// Fonctions pures de la page, testées sans réseau (tests/auto/logique.test.mjs).

export const MESSAGE_PAR_DEFAUT = "Une erreur est survenue, réessaie.";
export const PRENOM_MAX = 40;
export const MOT_DE_PASSE_MIN = 8;

const MAUVAIS_IDENTIFIANTS = "Mail ou mot de passe incorrect";
const MOT_DE_PASSE_TROP_COURT = `Le mot de passe doit faire ${MOT_DE_PASSE_MIN} caractères au moins.`;

// Codes d'erreur de Firebase Authentication → message français. US-1.3 : jamais dire lequel des deux est faux.
const MESSAGES = {
  "auth/invalid-credential": MAUVAIS_IDENTIFIANTS,
  "auth/invalid-login-credentials": MAUVAIS_IDENTIFIANTS,
  "auth/user-not-found": MAUVAIS_IDENTIFIANTS,
  "auth/wrong-password": MAUVAIS_IDENTIFIANTS,
  "auth/email-already-in-use": "Ce mail est déjà utilisé par un compte. Connecte-toi plutôt.",
  "auth/invalid-email": "Cette adresse mail n'est pas valide.",
  "auth/missing-email": "Indique ton adresse mail.",
  "auth/missing-password": "Indique ton mot de passe.",
  "auth/weak-password": MOT_DE_PASSE_TROP_COURT,
  "auth/password-does-not-meet-requirements": MOT_DE_PASSE_TROP_COURT,
  "auth/network-request-failed": "Pas de connexion internet",
  "auth/too-many-requests": "Trop d'essais, réessaie dans quelques minutes.",
};

export function messageErreur(code) {
  return MESSAGES[code] ?? MESSAGE_PAR_DEFAUT;
}

// Compte les caractères comme la règle de la base (size() de Firestore) : un émoji compte pour deux,
// constaté par tests/auto/regles-acces.test.mjs le 2026-12-16.
const longueur = (texte) => texte.length;

export function verifierInscription(mail, motDePasse) {
  if (!String(mail ?? "").trim()) return "Indique ton adresse mail.";
  if (longueur(String(motDePasse ?? "")) < MOT_DE_PASSE_MIN) return MOT_DE_PASSE_TROP_COURT;
  return null;
}

export function verifierPrenom(saisie) {
  const prenom = String(saisie ?? "").trim();
  if (!prenom) return { prenom, erreur: "Indique le prénom de l'élève." };
  if (longueur(prenom) > PRENOM_MAX) return { prenom, erreur: `${PRENOM_MAX} caractères au plus.` };
  return { prenom, erreur: null };
}

// DC-14 : le projet réel seulement pour le nom d'hôte exact du site publié ; le dev partout ailleurs.
export function choisirConfig(hote, { dev, reel, hoteReel }) {
  return reel && hoteReel && hote === hoteReel ? reel : dev;
}
