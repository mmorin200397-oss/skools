// Skools : comptes et connexion (tranche 1), puis les écrans de la classe (tranche 2, ecrans.js), hors ligne (tranche 3).
// Les textes de cet écran s'affichent par textContent (DC-16). Les règles de sécurité sont dans la base (firebase/firestore.rules).
import { initializeApp } from "../vendor/firebase-13.5.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, sendEmailVerification, reload, reauthenticateWithCredential, EmailAuthProvider, deleteUser,
} from "../vendor/firebase-13.5.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, terminate, clearIndexedDbPersistence,
  doc, runTransaction, serverTimestamp,
} from "../vendor/firebase-13.5.1/firebase-firestore.js";
import { CONFIG_DEV, CONFIG_REEL, HOTE_REEL } from "./config.js";
import { choisirConfig, messageErreur, verifierInscription, clesAEffacer, demarrageAppareil, CLES, resultatOubli } from "./logique.js";
import { inscrireServiceWorker, estLeServiceWorker } from "./logique.js";
import { creerDonnees } from "./donnees.js";
import { demarrerEcrans, arreterEcrans } from "./ecrans.js";

// DC-80 (tranche 7) : service worker inscrit sans attendre ni bloquer la connexion ; sur le PC, seulement sur le port
// d'essai 3234, ailleurs sur le PC il est retiré (jamais l'outil d'essai de la tranche 3, qui a un autre nom).
if ("serviceWorker" in navigator) {
  if (inscrireServiceWorker(location.hostname, location.port)) {
    const inscrire = () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((inscription) => {
      // Choix 55 : une appli restée en arrière-plan regarde au retour si une nouvelle version est publiée.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") inscription.update().catch(() => {});
      });
    }).catch(() => {});
    if (document.readyState === "complete") inscrire();
    else addEventListener("load", inscrire, { once: true });
  } else {
    navigator.serviceWorker.getRegistrations().then((inscriptions) => inscriptions.forEach((i) => {
      const w = i.active || i.waiting || i.installing;
      if (w && estLeServiceWorker(w.scriptURL)) i.unregister();
    })).catch(() => {});
    // Ses caches ne servent plus à rien ici (jamais celui de l'outil d'essai, « essai-hors-ligne »).
    caches.keys().then((noms) => noms.filter((n) => n.startsWith("skools-app-")).forEach((n) => caches.delete(n))).catch(() => {});
  }
}

const app = initializeApp(choisirConfig(location.hostname, { dev: CONFIG_DEV, reel: CONFIG_REEL, hoteReel: HOTE_REEL }));
const auth = getAuth(app); // session gardée sur l'appareil jusqu'à « Se déconnecter » (US-1.5)
auth.languageCode = "fr";
// DC-35 : documents reçus et écritures en attente gardés sur l'appareil (IndexedDB), cache partagé entre les onglets.
// Firestore ne démarre qu'à la première lecture ou écriture : l'effacement du démarrage (DC-38) passe avant.
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

const $ = (id) => document.getElementById(id);
let mode = "connexion"; // ou "inscription"
let generation = 0; // change à chaque changement de compte : un ancien passage ne démarre plus les écrans
let avaitCompte = false; // des écrans ont été ouverts dans cette page : la perte du compte recharge l'onglet (DC-38)
let enDeconnexion = false; // cet onglet déconnecte lui-même : il se recharge à la fin, pas avant
let connexionBloquee = false;
const MESSAGE_BLOQUE = "Ferme les autres onglets de Skools, puis recharge la page.";
const MESSAGE_RECHARGEMENT = "skools-message";

const lireCle = (cle) => { try { return localStorage.getItem(cle); } catch { return null; } };
const ecrireCle = (cle, valeur) => { try { localStorage.setItem(cle, valeur); } catch { /* stockage refusé */ } };
const lireCles = () => {
  const cles = [];
  try { for (let i = 0; i < localStorage.length; i++) cles.push(localStorage.key(i)); } catch { /* stockage refusé */ }
  return cles;
};
const borne = (promesse, ms) => Promise.race([promesse, new Promise((_, non) => setTimeout(() => non(new Error("délai dépassé")), ms))]);

// ---------- Écrans ----------
function montrer(ecran) {
  for (const nom of ["chargement", "compte", "app"]) $(nom === "app" ? "app" : `ecran-${nom}`).hidden = nom !== ecran;
}

function choisirMode(nouveau) {
  mode = nouveau;
  const inscription = mode === "inscription";
  $("onglet-connexion").setAttribute("aria-pressed", String(!inscription));
  $("onglet-inscription").setAttribute("aria-pressed", String(inscription));
  $("bouton-compte").textContent = inscription ? "Créer mon compte" : "Se connecter";
  $("mdp").autocomplete = inscription ? "new-password" : "current-password";
  $("aide-mdp").hidden = !inscription;
  $("oubli").hidden = inscription;
  $("message-compte").textContent = connexionBloquee ? MESSAGE_BLOQUE : "";
  $("info-compte").textContent = "";
}

// DC-38 : un autre compte ne doit pas s'ouvrir sur les données du précédent tant que l'appareil n'est pas effacé.
function bloquerConnexion() {
  connexionBloquee = true;
  $("message-compte").textContent = MESSAGE_BLOQUE;
  $("bouton-compte").disabled = true;
}

// ---------- Données ----------
// DC-11 : le document de classe n'est écrit que s'il manque ; un document existant n'est jamais modifié.
async function assurerClasse(uid) {
  const ref = doc(db, "instits", uid);
  await runTransaction(db, async (t) => {
    const existant = await t.get(ref);
    if (!existant.exists()) t.set(ref, { creeLe: serverTimestamp() });
  });
}

// DC-38 : efface le cache de l'appareil (tous les comptes), puis les clés de Skools sauf le thème. true si tout est effacé.
async function effacerAppareil() {
  try {
    await borne(clearIndexedDbPersistence(db), 3000);
  } catch {
    return false; // un autre onglet garde la base ouverte : skools:effacer reste posé
  }
  try {
    clesAEffacer(lireCles()).forEach((c) => localStorage.removeItem(c));
  } catch { /* stockage refusé : rien à retirer */ }
  return true;
}

// DC-38 : « Se déconnecter » efface l'appareil, dans cet ordre ; la page se recharge, car Firestore arrêté ne resert plus.
// message : texte gardé le temps du rechargement, affiché une fois à l'écran de connexion (DC-62), sans prénom.
async function deconnecter(message) {
  enDeconnexion = true;
  if (message) { try { sessionStorage.setItem(MESSAGE_RECHARGEMENT, message); } catch { /* stockage refusé */ } }
  ecrireCle(CLES.effacer, "1");
  arreterEcrans();
  try { await borne(terminate(db), 3000); } catch { /* l'effacement le dira */ }
  try { await signOut(auth); } catch { /* session locale : rien d'autre à faire */ }
  await effacerAppareil();
  location.reload();
}

// Au démarrage, avant toute connexion (DC-38) : une déconnexion pas finie se termine ; une session coupée sans
// « Se déconnecter » (choix 27) efface l'appareil. Firebase Auth retire une session refusée pendant authStateReady.
const demarrage = (async () => {
  await auth.authStateReady();
  const etapes = demarrageAppareil({ drapeau: lireCle(CLES.effacer) === "1", connecte: !!auth.currentUser, cles: lireCles() });
  if (etapes.deconnecter) {
    try { await signOut(auth); } catch { /* réessayée au prochain démarrage */ }
  }
  return etapes.effacer ? effacerAppareil() : true;
})();

// ---------- Connexion ----------
onAuthStateChanged(auth, async (utilisateur) => {
  const passage = ++generation;
  // Compte disparu dans un autre onglet, ou session coupée : recharger ferme le cache de cette page, puis le démarrage
  // efface l'appareil (DC-38, choix 27).
  if (!utilisateur && avaitCompte && !enDeconnexion) {
    location.reload();
    return;
  }
  arreterEcrans();
  const appareilPropre = await demarrage;
  if (passage !== generation) return; // le compte a changé pendant l'attente
  if (!utilisateur || !appareilPropre) {
    montrer("compte");
    if (!appareilPropre) bloquerConnexion();
    return;
  }
  avaitCompte = true;
  ecrireCle(CLES.ouverte, "1"); // avant que Firestore démarre : l'appareil peut garder des données (choix 27)
  montrer("app");
  const uid = utilisateur.uid;
  // DC-36 : la classe n'est créée que si cet appareil ne l'a jamais reçue ; les écrans n'attendent pas la transaction.
  const marque = lireCle(CLES.recue(uid)) === "1";
  // Tenue par true si la classe existe sur le serveur, false sinon (réseau absent : le verrou attend le serveur).
  const classeAssuree = marque ? null : assurerClasse(uid).then(() => true, () => false);
  demarrerEcrans({ donnees: creerDonnees(db, uid), mail: utilisateur.email, surDeconnexion: deconnecter, marque, classeAssuree, compte: compteDe(utilisateur) });
});

// Tranche 6 : ce que les écrans font du compte (Réglages > Compte, DC-62, DC-65).
function compteDe(utilisateur) {
  return {
    verifie: () => utilisateur.emailVerified,
    // emailVerified n'est à jour qu'après reload ; true si la valeur a changé. Hors ligne : la dernière valeur connue.
    async rafraichir() {
      const avant = utilisateur.emailVerified;
      try { await reload(utilisateur); } catch { return false; }
      return utilisateur.emailVerified !== avant;
    },
    renvoyer: () => sendEmailVerification(utilisateur),
    // Choix 41 : Firebase exige une connexion récente pour supprimer un compte.
    reauthentifier: (mdp) => reauthenticateWithCredential(utilisateur, EmailAuthProvider.credential(utilisateur.email, mdp)),
    // La fin de session que deleteUser déclenche ne doit pas recharger la page au milieu (DC-38).
    async supprimerUtilisateur() {
      enDeconnexion = true;
      try { await deleteUser(utilisateur); } catch (e) { enDeconnexion = false; throw e; }
    },
    effacer: (message) => deconnecter(message),
  };
}

// DC-62 : message gardé le temps du rechargement (suppression du compte), affiché une fois.
try {
  const m = sessionStorage.getItem(MESSAGE_RECHARGEMENT);
  sessionStorage.removeItem(MESSAGE_RECHARGEMENT);
  if (m) $("info-compte").textContent = m;
} catch { /* stockage refusé */ }

$("onglet-connexion").addEventListener("click", () => choisirMode("connexion"));
$("onglet-inscription").addEventListener("click", () => choisirMode("inscription"));

$("form-compte").addEventListener("submit", async (evenement) => {
  evenement.preventDefault();
  if (connexionBloquee) return;
  const mail = $("mail").value.trim();
  const mdp = $("mdp").value;
  const message = $("message-compte");
  message.textContent = "";
  const refus = mode === "inscription"
    ? verifierInscription(mail, mdp)
    : (!mail ? "Indique ton adresse mail." : !mdp ? "Indique ton mot de passe." : null);
  if (refus) {
    message.textContent = refus;
    return;
  }
  const bouton = $("bouton-compte");
  bouton.disabled = true;
  try {
    if (mode === "inscription") {
      const { user } = await createUserWithEmailAndPassword(auth, mail, mdp);
      // Choix 2 et 43 : le mail de vérification part sans être attendu ; son échec ne fait pas échouer l'inscription.
      sendEmailVerification(user).catch(() => {});
    } else await signInWithEmailAndPassword(auth, mail, mdp);
    $("mdp").value = "";
  } catch (e) {
    message.textContent = messageErreur(e?.code);
  } finally {
    bouton.disabled = connexionBloquee;
  }
});

// US-1.4, choix 44 : même message que le compte existe ou non, en information.
$("oubli").addEventListener("click", async () => {
  const mail = $("mail").value.trim();
  const message = $("message-compte");
  const info = $("info-compte");
  message.textContent = "";
  info.textContent = "";
  if (!mail) { message.textContent = "Indique ton adresse mail."; return; }
  const bouton = $("oubli");
  bouton.disabled = true;
  let r;
  try {
    await sendPasswordResetEmail(auth, mail);
    r = resultatOubli(null);
  } catch (e) {
    r = resultatOubli(e?.code);
  } finally {
    bouton.disabled = false;
  }
  (r.info ? info : message).textContent = r.texte;
});
