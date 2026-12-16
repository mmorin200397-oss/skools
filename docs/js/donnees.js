// Skools, tranche 2 : abonnements et écritures Firestore des écrans (DC-23, DC-24, DC-33).
// Les écritures arrivent déjà calculées par ecrituresEntre() (logique.js) : ce fichier ne fait que les traduire.
import {
  doc, collection, onSnapshot, updateDoc, setDoc, deleteDoc, deleteField, arrayUnion, arrayRemove, FieldPath, serverTimestamp,
} from "../vendor/firebase-13.5.1/firebase-firestore.js";
import { champsEnPaires } from "./logique.js";

export function creerDonnees(db, uid) {
  const refClasse = doc(db, "instits", uid);
  const colEleves = collection(db, "instits", uid, "eleves");
  let arrets = [];

  // Seuls les champs nommés changent ; chemin par FieldPath, car les identifiants de compétences ont des tirets.
  const outils = {
    chemin: (...segments) => new FieldPath(...segments),
    supprimer: deleteField, ajouter: arrayUnion, retirer: arrayRemove,
  };
  const ecrireChamps = (ref, champs) => updateDoc(ref, ...champsEnPaires(champs, outils));
  function traduire(op) {
    if (op.doc === "classe") return ecrireChamps(refClasse, op.champs);
    const ref = doc(colEleves, op.id);
    if (op.supprimer) return deleteDoc(ref); // ses évaluations partent avec lui
    if (op.creer) return setDoc(ref, { prenom: op.creer.prenom, creeLe: serverTimestamp() });
    return ecrireChamps(ref, op.champs);
  }

  return {
    // Rappels : classe(données ou null, depuisServeur), eleves([{ id, prenom, creeLe, evals }], depuisServeur), erreur(e).
    suivre({ classe, eleves, erreur }) {
      arrets.push(onSnapshot(refClasse, { includeMetadataChanges: true },
        (s) => classe(s.exists() ? s.data() : null, !s.metadata.fromCache), erreur));
      arrets.push(onSnapshot(colEleves, { includeMetadataChanges: true },
        (qs) => eleves(qs.docs.map((d) => {
          // creeLe est vide tant que la création attend le serveur : son estimation sert au tri (DC-22).
          const data = d.data({ serverTimestamps: "estimate" });
          const t = data.creeLe;
          // DC-17 : création pas encore reçue par le serveur, l'élève est marqué « en attente d'envoi ».
          const enAttente = d.data().creeLe === null;
          return { id: d.id, prenom: data.prenom, evals: data.evals, creeLe: t && typeof t.toMillis === "function" ? t.toMillis() : null, enAttente };
        }), !qs.metadata.fromCache), erreur));
    },
    // Une promesse par écriture : tenue quand le serveur l'a reçue, rompue s'il la refuse.
    ecrire(ops) {
      return ops.map((op) => {
        try { return traduire(op); } catch (e) { return Promise.reject(e); }
      });
    },
    arreter() {
      arrets.forEach((a) => a());
      arrets = [];
    },
  };
}
