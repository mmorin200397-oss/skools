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

/* =====================================================================
   Tranche 2 : outils partagés avec les écrans (DC-26, DC-33)
   ===================================================================== */
// libelle : texte des listes déroulantes ; court : initiales des boutons « un geste » (Évaluer la classe) ; aide : sens du niveau.
// « Mieux » = en progrès depuis la semaine dernière, pas encore acquis : il ne compte pas dans les acquises.
export const NIVEAUX = [
  { id: "", libelle: "Non évalué", court: "" },
  { id: "pas-acquis", libelle: "Pas acquis", court: "PA" },
  { id: "entrainement", libelle: "Entraînement", court: "E" },
  { id: "mieux", libelle: "Mieux", court: "M", aide: "mieux que la semaine dernière, mais encore du travail" },
  { id: "quelques-erreurs", libelle: "Quelques erreurs", court: "QE" },
  { id: "acquis", libelle: "Acquis", court: "A" },
];
export const IDS_NIVEAUX = new Set(NIVEAUX.map(n => n.id));
export const MOIS = [
  { n: 9, court: "Sept", long: "septembre" }, { n: 10, court: "Oct", long: "octobre" },
  { n: 11, court: "Nov", long: "novembre" }, { n: 12, court: "Déc", long: "décembre" },
  { n: 1, court: "Janv", long: "janvier" }, { n: 2, court: "Févr", long: "février" },
  { n: 3, court: "Mars", long: "mars" }, { n: 4, court: "Avr", long: "avril" },
  { n: 5, court: "Mai", long: "mai" }, { n: 6, court: "Juin", long: "juin" },
];
export const HISTORIQUE_MAX = 10;

// Tout texte venu de la base ou de la saisie passe par esc() avant d'entrer dans du HTML (DC-26).
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const ordreMois = m => (m + 3) % 12;
export function aujourdhui(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function anneeParDefaut(d = new Date()) {
  const y = d.getFullYear();
  return d.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}
/* Coupe un texte sur une limite de mot et ajoute « … » */
export function couper(texte, max = 70) {
  const t = String(texte || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  let c = t.slice(0, max - 1);
  const i = c.lastIndexOf(" ");
  if (i > max * 0.5) c = c.slice(0, i);
  return c.replace(/[\s,;:.\-–—(]+$/, "") + "…";
}
export function egal(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => egal(x, b[i]));
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && egal(a[k], b[k]));
}
const estTable = x => !!x && typeof x === "object" && !Array.isArray(x);

/* ---------- Lecture : documents en ligne → état des écrans (DC-22) ---------- */
// Ce que l'instit a changé dans le programme : textes (modifs) et compétences masquées.
export function normaliserModifs(x) {
  const out = {};
  if (!estTable(x)) return out;
  for (const [cid, m] of Object.entries(x)) {
    if (!m || typeof m !== "object") continue;
    const o = {};
    if (typeof m.libelle === "string" && m.libelle.trim()) o.libelle = m.libelle.slice(0, 400);
    if (typeof m.exemple === "string") o.exemple = m.exemple.slice(0, 1500);
    if (Object.keys(o).length) out[cid] = o;
  }
  return out;
}
export const normaliserMasquees = x => Array.isArray(x) ? [...new Set(x.filter(v => typeof v === "string" && v))] : [];
export function normaliserEvalsEleve(x) {
  const out = {};
  if (!estTable(x)) return out;
  for (const [cid, e] of Object.entries(x)) {
    if (!e || typeof e !== "object") continue;
    const h = Array.isArray(e.h) ? e.h.filter(y => y && typeof y === "object").slice(0, HISTORIQUE_MAX)
      .map(y => ({ n: IDS_NIVEAUX.has(y.n) ? y.n : "", d: typeof y.d === "string" ? y.d.slice(0, 10) : "" })) : [];
    out[cid] = { n: IDS_NIVEAUX.has(e.n) ? e.n : "", d: typeof e.d === "string" ? e.d.slice(0, 10) : "", h };
  }
  return out;
}
function normaliserPlanning(x) {
  const out = {};
  if (!estTable(x)) return out;
  for (const [cid, ms] of Object.entries(x)) {
    if (!Array.isArray(ms)) continue;
    // Un tableau vide est gardé : il veut dire « retirée de tous les mois » (le programme par défaut ne s'applique plus).
    out[cid] = [...new Set(ms.map(Number).filter(m => MOIS.some(mm => mm.n === m)))].sort((a, b) => ordreMois(a) - ordreMois(b));
  }
  return out;
}
function normaliserPersos(x, niveau) {
  if (!estTable(x)) return [];
  return Object.entries(x)
    .filter(([, p]) => p && typeof p === "object" && typeof p.libelle === "string" && p.libelle.trim())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)) // l'identifiant commence par l'heure de création
    .map(([id, p]) => ({
      id, domaineId: String(p.domaineId ?? ""), sousDomaineId: p.sousDomaineId ? String(p.sousDomaineId) : null,
      libelle: p.libelle.slice(0, 400), court: couper(p.libelle),
      exemple: typeof p.exemple === "string" ? p.exemple.slice(0, 1500) : "",
      niveaux: [niveau],
    }));
}

/* classe : données du document instits/{uid} (ou null) ; eleves : [{ id, prenom, creeLe (ms ou null), evals }].
   Rend l'état que les écrans de l'ancienne version savent afficher. Un champ manquant ou abîmé est ignoré. */
export function etatDepuisDocs(classe, eleves, { niveau = "GS", annee = anneeParDefaut() } = {}) {
  const doc = estTable(classe) ? classe : {};
  const c = estTable(doc.classe) ? doc.classe : {};
  const etat = {
    v: 1,
    classe: {
      nom: typeof c.nom === "string" ? c.nom.slice(0, 80) : "Grande section",
      annee: typeof c.annee === "string" ? c.annee.slice(0, 20) : annee,
      niveau,
    },
    eleves: [], planning: normaliserPlanning(doc.planning), persos: normaliserPersos(doc.persos, niveau),
    modifs: normaliserModifs(doc.modifs), masquees: normaliserMasquees(doc.masquees), evals: {},
  };
  // Choix 19 : par prénom (sans casse ni accent), puis date de création ; un élève en attente d'envoi (date vide) en dernier.
  const date = e => (typeof e.creeLe === "number" ? e.creeLe : Infinity);
  const tries = (Array.isArray(eleves) ? eleves : [])
    .filter(e => e && typeof e.id === "string" && e.id)
    .map(e => ({ ...e, prenom: String(e.prenom ?? "").slice(0, 60) || "Sans prénom" }))
    .sort((a, b) => a.prenom.localeCompare(b.prenom, "fr", { sensitivity: "base" }) || date(a) - date(b) || (a.id < b.id ? -1 : 1));
  for (const e of tries) {
    etat.eleves.push({ id: e.id, prenom: e.prenom });
    const ev = normaliserEvalsEleve(e.evals);
    if (Object.keys(ev).length) etat.evals[e.id] = ev;
  }
  return etat;
}

/* ---------- Saisie ---------- */
// Une correction le même jour remplace le niveau du jour ; l'historique ne garde qu'un niveau par jour (10 au plus).
// null : rien à écrire (même niveau, ou niveau inconnu).
export function nouvelleEvaluation(prec, n, jour) {
  if (!IDS_NIVEAUX.has(n) || (prec ? prec.n : "") === n) return null;
  const h = !prec ? [] : prec.d === jour ? (prec.h || []).slice(0, HISTORIQUE_MAX)
    : [{ n: prec.n, d: prec.d }, ...(prec.h || [])].slice(0, HISTORIQUE_MAX);
  return { n, d: jour, h };
}

// Liste collée (une ligne par prénom, ou séparée par virgules sur une seule ligne), chaque prénom contrôlé comme en tranche 1.
export function verifierPrenoms(texte) {
  const t = String(texte ?? "");
  let lignes = t.split(/\r?\n/);
  if (lignes.filter(l => l.trim()).length === 1 && /[,;]/.test(t)) lignes = t.split(/[,;]/);
  const prenoms = lignes.map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  for (const p of prenoms) {
    const { erreur } = verifierPrenom(p);
    if (erreur) return { prenoms: [], erreur: `« ${p} » : ${erreur}` };
  }
  return { prenoms, erreur: null };
}

/* ---------- Écriture : état avant → état après un geste (DC-23, DC-33) ----------
   Rend la liste des écritures, au plus une par document (deux pour la classe si masquees gagne et perd des entrées) :
   { doc: "classe", champs } ; { doc: "eleve", id, champs } ; { doc: "eleve", id, creer: { prenom } } ; { doc: "eleve", id, supprimer: true }.
   Un champ : { chemin, valeur } ou { chemin, supprimer: true } ou { chemin, ajouter: [...] } ou { chemin, retirer: [...] }. */
// Champs d'une écriture → paires (chemin, valeur) pour updateDoc ; outils : chemin (FieldPath), supprimer, ajouter, retirer du SDK.
export function champsEnPaires(champs, outils) {
  return champs.flatMap((c) => [
    outils.chemin(...c.chemin),
    c.supprimer ? outils.supprimer() : c.ajouter ? outils.ajouter(...c.ajouter) : c.retirer ? outils.retirer(...c.retirer) : c.valeur,
  ]);
}
const persoEnLigne = p => ({ domaineId: p.domaineId, sousDomaineId: p.sousDomaineId ?? null, libelle: p.libelle, exemple: p.exemple ?? "" });

function diffTable(avant, apres, prefixe, champs) {
  const cles = [...new Set([...Object.keys(avant), ...Object.keys(apres)])].sort();
  for (const k of cles) {
    if (!(k in apres)) champs.push({ chemin: [prefixe, k], supprimer: true });
    else if (!(k in avant) || !egal(avant[k], apres[k])) champs.push({ chemin: [prefixe, k], valeur: apres[k] });
  }
}

export function ecrituresEntre(avant, apres) {
  const ops = [];
  const champs = [];
  diffTable(avant.planning, apres.planning, "planning", champs);
  diffTable(avant.modifs, apres.modifs, "modifs", champs);
  const tablePersos = liste => Object.fromEntries(liste.map(p => [p.id, persoEnLigne(p)]));
  diffTable(tablePersos(avant.persos), tablePersos(apres.persos), "persos", champs);
  for (const k of ["nom", "annee"]) {
    if (avant.classe[k] !== apres.classe[k]) champs.push({ chemin: ["classe", k], valeur: apres.classe[k] });
  }
  const ajoutees = apres.masquees.filter(id => !avant.masquees.includes(id));
  const retirees = avant.masquees.filter(id => !apres.masquees.includes(id));
  if (ajoutees.length) champs.push({ chemin: ["masquees"], ajouter: ajoutees });
  if (champs.length) ops.push({ doc: "classe", champs });
  if (retirees.length) {
    const retrait = { chemin: ["masquees"], retirer: retirees };
    if (ajoutees.length) ops.push({ doc: "classe", champs: [retrait] });
    else if (champs.length) champs.push(retrait);
    else ops.push({ doc: "classe", champs: [retrait] });
  }

  const avantParId = new Map(avant.eleves.map(e => [e.id, e]));
  const apresParId = new Map(apres.eleves.map(e => [e.id, e]));
  const ids = [...avantParId.keys(), ...[...apresParId.keys()].filter(id => !avantParId.has(id))];
  for (const id of ids) {
    const a = avantParId.get(id), b = apresParId.get(id);
    if (!b) { ops.push({ doc: "eleve", id, supprimer: true }); continue; }
    const ch = [];
    if (!a) ops.push({ doc: "eleve", id, creer: { prenom: b.prenom } });
    else if (a.prenom !== b.prenom) ch.push({ chemin: ["prenom"], valeur: b.prenom });
    diffTable(a ? avant.evals[id] || {} : {}, apres.evals[id] || {}, "evals", ch);
    if (ch.length) ops.push({ doc: "eleve", id, champs: ch });
  }
  return ops;
}

// ---------- Tranche 3 : hors ligne (DC-35 à DC-40) ----------
// DC-35 : clés de l'appareil, sans prénom ni note.
export const CLES = {
  effacer: "skools:effacer", ouverte: "skools:ouverte", recue: (uid) => `skools:recue:${uid}`, attente: (uid) => `skools:attente:${uid}`,
};

// DC-36 : le verrou « Chargement… » s'ouvre par le serveur, ou par le cache sur un appareil qui a déjà reçu la classe.
// assurer : création de la classe "aucune" (pas lancée), "en-cours", "reussie" (le document va arriver) ou "echouee".
export function peutOuvrir({ programme, marque, serveur, repondu, classePresente, assurer }) {
  if (!programme) return false;
  if (serveur.classe && serveur.eleves && (classePresente || assurer === "echouee" || assurer === "aucune")) return true;
  return !!marque && repondu.classe && repondu.eleves && classePresente;
}
// DC-36 (RD-1) : « classe reçue sur cet appareil » seulement avec le document de classe venu du serveur.
export const doitMarquer = ({ serveur, classePresente }) => !!(serveur.classe && serveur.eleves && classePresente);

// DC-37 : 4 s sans réponse du serveur au démarrage valent « hors ligne » (wifi d'école sans internet).
export const DELAI_CONNEXION = 4000;
export function liaison({ navigateurEnLigne, aJour, dejaAJour, depuisMs }) {
  if (!navigateurEnLigne) return "hors-ligne";
  if (aJour) return "en-ligne";
  if (dejaAJour || depuisMs >= DELAI_CONNEXION) return "hors-ligne";
  return "connexion";
}
const modifications = (n) => `${n} modification${n > 1 ? "s" : ""}`;
export function etatSauvegarde({ pret, liaison: l, n }) {
  if (!pret || l === "connexion") return { texte: "Connexion…", ok: false };
  if (l === "hors-ligne") return { texte: `Hors ligne : ${n > 0 ? modifications(n) : "aucune modification"} en attente`, ok: false };
  return n > 0 ? { texte: "Enregistrement…", ok: false } : { texte: "Tout est enregistré en ligne", ok: true };
}
export const texteAvantClasse = (l) => (l === "hors-ligne" ? "Hors ligne : ta classe s'affichera au retour du réseau." : "Chargement…");

// DC-37 (RD-5) : N = report des sessions passées + écritures de cette session, au moins les documents marqués en attente.
export function lireReport(texte) {
  return typeof texte === "string" && /^\d{1,6}$/.test(texte) ? Number(texte) : 0;
}
export const compterAttente = ({ report, promesses, plancher }) => Math.max(report + promesses, plancher);

// DC-39 : des écritures qui attendent en ligne depuis plus de 20 s, comptées depuis le plus récent des deux départs.
export const DELAI_RETARD = 20000;
export const envoiRetarde = ({ liaison: l, n, tEnLigne, tPremiereAttente, maintenant }) =>
  l === "en-ligne" && n > 0 && maintenant - Math.max(tEnLigne, tPremiereAttente) > DELAI_RETARD;

// DC-40 : seule une modification d'un élève existant demande au serveur s'il existe encore.
export function suiteRefus(op, existe) {
  if (!op || op.doc !== "eleve" || op.creer || op.supprimer) return "bandeau";
  if (existe === undefined) return "demander";
  return existe === false ? "supprime-ailleurs" : "bandeau";
}
// DC-40 : au retour du réseau, le refus peut arriver avant que Firestore se dise en ligne, et sa lecture échoue (null) :
// elle est refaite une fois l'appli en ligne, à chaque attente (1 s), 20 fois au plus.
export async function existeAvecReessais({ lire, enLigne, attendre, essais = 20 }) {
  let existe = await lire();
  for (let i = 0; existe === null && i < essais; i++) {
    await attendre();
    if (enLigne()) existe = await lire();
  }
  return existe;
}
// DC-29 et DC-39 : le quota n'a plus de message à lui (Firestore réessaie sans le dire à l'appli).
export function messageEcriture(e) {
  return e && e.code === "permission-denied" ? "Modification refusée. Recharge la page." : MESSAGE_PAR_DEFAUT;
}

// Choix 24 : la déconnexion prévient des modifications pas encore en ligne.
export function texteDeconnexion(n) {
  if (!(n > 0)) return null;
  return n > 1
    ? `${n} modifications ne sont pas encore enregistrées en ligne. Si tu te déconnectes maintenant, elles seront perdues.`
    : "1 modification n'est pas encore enregistrée en ligne. Si tu te déconnectes maintenant, elle sera perdue.";
}
// DC-38 : après « Se déconnecter », plus aucune clé de Skools sur l'appareil, sauf le thème (choix 20).
export const clesAEffacer = (cles) => cles.filter((c) => c.startsWith("skools:") && c !== "skools:theme");
// DC-38, choix 27 : au démarrage, l'appareil s'efface avant toute connexion si une déconnexion n'a pas fini (drapeau),
// ou si la session a été coupée sans « Se déconnecter » alors que l'appareil garde des données de Skools.
export function demarrageAppareil({ drapeau, connecte, cles }) {
  return { deconnecter: drapeau && connecte, effacer: drapeau || (!connecte && clesAEffacer(cles).length > 0) };
}

// ANO-1 (contre-vérification de la tranche 3) : une seule confirmation à la fois. La réponse est prise au clic, pas à
// l'événement « close » de la fenêtre, qui peut tarder ou manquer ; une demande nouvelle répond « non » à l'ancienne.
export function creerGuichet() {
  let enCours = null;
  return {
    ouvrir(resoudre) {
      if (enCours) enCours(false);
      let fait = false;
      const repondre = (oui) => {
        if (fait) return;
        fait = true;
        if (enCours === repondre) enCours = null;
        resoudre(oui);
      };
      enCours = repondre;
      return repondre;
    },
  };
}
