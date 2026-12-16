// Skools, tranche 1 : comptes, connexion et liste des élèves de l'instit connectée.
// Tout texte s'affiche par textContent (DC-16). Les règles de sécurité sont dans la base (firebase/firestore.rules).
import { initializeApp } from "../vendor/firebase-13.5.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
} from "../vendor/firebase-13.5.1/firebase-auth.js";
import {
  getFirestore, doc, collection, runTransaction, addDoc, serverTimestamp, onSnapshot,
} from "../vendor/firebase-13.5.1/firebase-firestore.js";
import { CONFIG_DEV, CONFIG_REEL, HOTE_REEL } from "./config.js";
import { choisirConfig, messageErreur, verifierInscription, verifierPrenom, MESSAGE_PAR_DEFAUT } from "./logique.js";

const app = initializeApp(choisirConfig(location.hostname, { dev: CONFIG_DEV, reel: CONFIG_REEL, hoteReel: HOTE_REEL }));
const auth = getAuth(app); // session gardée sur l'appareil jusqu'à « Se déconnecter » (US-1.5)
auth.languageCode = "fr";
const db = getFirestore(app); // cache en mémoire seulement : le hors ligne complet vient en tranche 3

const $ = (id) => document.getElementById(id);
let mode = "connexion"; // ou "inscription"
let arreterEleves = null;
let generation = 0; // change à chaque changement de compte : un ancien passage ne s'abonne plus

// ---------- Écrans ----------
function montrer(ecran) {
  for (const nom of ["chargement", "compte", "classe"]) $(`ecran-${nom}`).hidden = nom !== ecran;
}

function choisirMode(nouveau) {
  mode = nouveau;
  const inscription = mode === "inscription";
  $("onglet-connexion").setAttribute("aria-pressed", String(!inscription));
  $("onglet-inscription").setAttribute("aria-pressed", String(inscription));
  $("bouton-compte").textContent = inscription ? "Créer mon compte" : "Se connecter";
  $("mdp").autocomplete = inscription ? "new-password" : "current-password";
  $("aide-mdp").hidden = !inscription;
  $("message-compte").textContent = "";
}

function viderClasse() {
  $("liste-eleves").replaceChildren();
  $("mail-connecte").textContent = "";
  $("message-classe").textContent = "";
  $("classe-vide").hidden = true;
  $("prenom").value = "";
}

function afficherEleves(instantane) {
  const eleves = instantane.docs
    .map((d) => ({ prenom: String(d.data().prenom ?? ""), enAttente: d.metadata.hasPendingWrites }))
    .sort((a, b) => a.prenom.localeCompare(b.prenom, "fr", { sensitivity: "base" }));
  const items = eleves.map(({ prenom, enAttente }) => {
    const li = document.createElement("li");
    li.textContent = prenom;
    if (enAttente) {
      const attente = document.createElement("span");
      attente.className = "attente";
      attente.textContent = " — en attente d'envoi";
      li.append(attente);
    }
    return li;
  });
  $("liste-eleves").replaceChildren(...items);
  $("classe-vide").hidden = eleves.length > 0;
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

function suivreEleves(uid) {
  arreterEleves = onSnapshot(
    collection(db, "instits", uid, "eleves"),
    { includeMetadataChanges: true },
    afficherEleves,
    () => { $("message-classe").textContent = "Impossible de lire ta classe. " + MESSAGE_PAR_DEFAUT; },
  );
}

function arreterSuivi() {
  if (arreterEleves) arreterEleves();
  arreterEleves = null;
}

// ---------- Connexion ----------
onAuthStateChanged(auth, async (utilisateur) => {
  const passage = ++generation;
  arreterSuivi();
  viderClasse();
  if (!utilisateur) {
    montrer("compte");
    return;
  }
  $("mail-connecte").textContent = utilisateur.email ?? "";
  montrer("classe");
  try {
    await assurerClasse(utilisateur.uid);
  } catch (e) {
    $("message-classe").textContent = e?.code === "unavailable" ? "Pas de connexion internet" : MESSAGE_PAR_DEFAUT;
  }
  if (passage !== generation) return; // le compte a changé pendant l'attente
  arreterSuivi();
  suivreEleves(utilisateur.uid);
});

$("onglet-connexion").addEventListener("click", () => choisirMode("connexion"));
$("onglet-inscription").addEventListener("click", () => choisirMode("inscription"));

$("form-compte").addEventListener("submit", async (evenement) => {
  evenement.preventDefault();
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
    if (mode === "inscription") await createUserWithEmailAndPassword(auth, mail, mdp);
    else await signInWithEmailAndPassword(auth, mail, mdp);
    $("mdp").value = "";
  } catch (e) {
    message.textContent = messageErreur(e?.code);
  } finally {
    bouton.disabled = false;
  }
});

$("form-eleve").addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const { prenom, erreur } = verifierPrenom($("prenom").value);
  $("message-classe").textContent = erreur ?? "";
  if (erreur) return;
  $("prenom").value = "";
  $("prenom").focus();
  // Sans réseau, la promesse attend le retour du réseau : l'élève s'affiche « en attente d'envoi » (DC-17).
  addDoc(collection(db, "instits", uid, "eleves"), { prenom, creeLe: serverTimestamp() })
    .catch(() => { $("message-classe").textContent = `« ${prenom} » n'a pas été enregistré. ${MESSAGE_PAR_DEFAUT}`; });
});

$("bouton-deconnexion").addEventListener("click", async () => {
  arreterSuivi();
  viderClasse();
  try {
    await signOut(auth);
  } catch {
    $("message-classe").textContent = MESSAGE_PAR_DEFAUT;
  }
});
