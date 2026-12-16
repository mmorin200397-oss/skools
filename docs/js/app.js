// Skools : comptes et connexion (tranche 1), puis les écrans de la classe (tranche 2, ecrans.js).
// Les textes de cet écran s'affichent par textContent (DC-16). Les règles de sécurité sont dans la base (firebase/firestore.rules).
import { initializeApp } from "../vendor/firebase-13.5.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
} from "../vendor/firebase-13.5.1/firebase-auth.js";
import { getFirestore, doc, runTransaction, serverTimestamp } from "../vendor/firebase-13.5.1/firebase-firestore.js";
import { CONFIG_DEV, CONFIG_REEL, HOTE_REEL } from "./config.js";
import { choisirConfig, messageErreur, verifierInscription } from "./logique.js";
import { creerDonnees } from "./donnees.js";
import { demarrerEcrans, arreterEcrans } from "./ecrans.js";

const app = initializeApp(choisirConfig(location.hostname, { dev: CONFIG_DEV, reel: CONFIG_REEL, hoteReel: HOTE_REEL }));
const auth = getAuth(app); // session gardée sur l'appareil jusqu'à « Se déconnecter » (US-1.5)
auth.languageCode = "fr";
const db = getFirestore(app); // cache en mémoire seulement : le hors ligne complet vient en tranche 3

const $ = (id) => document.getElementById(id);
let mode = "connexion"; // ou "inscription"
let generation = 0; // change à chaque changement de compte : un ancien passage ne démarre plus les écrans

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
  $("message-compte").textContent = "";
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

// DC-10 (provisoire jusqu'à la tranche 6) : plus d'abonnement ni de classe à l'écran, puis fin de la session Firebase.
async function deconnecter() {
  arreterEcrans();
  try {
    await signOut(auth);
  } catch {
    montrer("compte");
    $("message-compte").textContent = messageErreur(undefined);
  }
}

// ---------- Connexion ----------
onAuthStateChanged(auth, async (utilisateur) => {
  const passage = ++generation;
  arreterEcrans();
  if (!utilisateur) {
    montrer("compte");
    return;
  }
  montrer("app");
  try {
    await assurerClasse(utilisateur.uid);
  } catch {
    // Sans réseau, la classe sera lue au retour du réseau ; l'écran reste sur « Chargement… » (tranche 3 : hors ligne).
  }
  if (passage !== generation) return; // le compte a changé pendant l'attente
  demarrerEcrans({ donnees: creerDonnees(db, utilisateur.uid), mail: utilisateur.email, surDeconnexion: deconnecter });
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
