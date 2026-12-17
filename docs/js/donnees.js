// Skools, tranche 2 : abonnements et écritures Firestore des écrans (DC-23, DC-24, DC-33) ; tranche 3 : état de liaison (DC-37, DC-40).
// Les écritures arrivent déjà calculées par ecrituresEntre() (logique.js) : ce fichier ne fait que les traduire.
import {
  doc, collection, onSnapshot, updateDoc, setDoc, deleteDoc, deleteField, arrayUnion, arrayRemove, FieldPath, serverTimestamp,
  waitForPendingWrites, getDocFromServer, getDocsFromServer, writeBatch,
} from "../vendor/firebase-13.5.1/firebase-firestore.js";
import { champsEnPaires } from "./logique.js";

// Un élève reçu (écoute ou lecture du serveur), mis en forme pour les écrans (DC-22) ; une seule mise en forme pour les deux.
function eleveDepuisDoc(d) {
  // creeLe est vide tant que la création attend le serveur : son estimation sert au tri (DC-22).
  const data = d.data({ serverTimestamps: "estimate" });
  const t = data.creeLe;
  // DC-17 : création pas encore reçue par le serveur, l'élève est marqué « en attente d'envoi ».
  const enAttente = d.data().creeLe === null;
  return { id: d.id, prenom: data.prenom, niveau: data.niveau, evals: data.evals, creeLe: t && typeof t.toMillis === "function" ? t.toMillis() : null, enAttente };
}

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
    if (op.creer) return setDoc(ref, op.creer.niveau ? { prenom: op.creer.prenom, niveau: op.creer.niveau, creeLe: serverTimestamp() } : { prenom: op.creer.prenom, creeLe: serverTimestamp() });
    return ecrireChamps(ref, op.champs);
  }

  return {
    uid,
    // Rappels : classe(données ou null, liaison), eleves([{ id, prenom, niveau, creeLe, evals, enAttente }], liaison), erreur(e).
    // liaison = { serveur : l'envoi vient du serveur, attente : documents marqués en attente d'envoi (DC-37, plancher de N) }.
    suivre({ classe, eleves, erreur }) {
      arrets.push(onSnapshot(refClasse, { includeMetadataChanges: true },
        (s) => classe(s.exists() ? s.data() : null, { serveur: !s.metadata.fromCache, attente: s.metadata.hasPendingWrites ? 1 : 0 }), erreur));
      arrets.push(onSnapshot(colEleves, { includeMetadataChanges: true },
        (qs) => eleves(qs.docs.map(eleveDepuisDoc), { serveur: !qs.metadata.fromCache, attente: qs.docs.filter((d) => d.metadata.hasPendingWrites).length }), erreur));
    },
    // DC-37 : tenue quand tout ce qui attendait au moment de l'appel est arrivé au serveur.
    attendreEnvois: () => waitForPendingWrites(db),
    // DC-40 : l'élève existe-t-il encore sur le serveur ? true, false, ou null si la lecture échoue.
    async existeSurServeur(id) {
      try { return (await getDocFromServer(doc(colEleves, id))).exists(); } catch { return null; }
    },
    // Tranche 6 (DC-61, DC-62) : la classe et les élèves, lus sur le serveur en entier (copie du choix 50). Rompue sans réseau.
    async lireServeur() {
      const [c, l] = await Promise.all([getDocFromServer(refClasse), getDocsFromServer(colEleves)]);
      return { classeExiste: c.exists(), classe: c.exists() ? c.data() : null, eleves: l.docs.map(eleveDepuisDoc) };
    },
    // Un lot d'écritures de logique.js (planImport, supprimerCompte) en un envoi : la promesse est tenue quand le
    // serveur l'a reçu. Hors ligne, le lot attend dans la file de l'appareil et part au retour du réseau (DC-35).
    envoyerLot(ops) {
      const b = writeBatch(db);
      for (const op of ops) {
        if (op.doc === "classe" && op.supprimer) b.delete(refClasse);
        else if (op.doc === "classe") {
          const r = op.remplacer; // champs remplacés en entier ; creeLe intact ; pas de niveaux : champ retiré
          b.update(refClasse, { classe: r.classe, niveaux: r.niveaux ?? deleteField(), planning: r.planning, persos: r.persos, modifs: r.modifs, masquees: r.masquees });
        } else if (op.supprimer) b.delete(doc(colEleves, op.id));
        else b.set(doc(colEleves, op.id), { ...op.creer, creeLe: serverTimestamp() });
      }
      return b.commit();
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
