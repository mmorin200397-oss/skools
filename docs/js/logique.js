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
  // DC-60 : la base retire ces caractères avant de compter (mesuré le 2026-12-16) ; un prénom n'en a jamais.
  if (/[\u0000-\u001f\u007f-\u009f]/.test(prenom)) return { prenom, erreur: "Le prénom contient un caractère invisible." };
  return { prenom, erreur: null };
}

// DC-14 : le projet réel seulement pour le nom d'hôte exact du site publié ; le dev partout ailleurs.
export function choisirConfig(hote, { dev, reel, hoteReel }) {
  return reel && hoteReel && hote === hoteReel ? reel : dev;
}

// DC-80 (tranche 7) : sur le PC, le service worker (cache d'abord) n'est inscrit que sur le port d'essai 3234, pour que
// développement (3232) et recette (3231) voient toujours les derniers fichiers. Partout ailleurs, il est inscrit.
const HOTES_LOCAUX = ["localhost", "127.0.0.1", "[::1]"];
export const PORT_ESSAI_SW = "3234";
export const inscrireServiceWorker = (hote, port) => !HOTES_LOCAUX.includes(hote) || String(port) === PORT_ESSAI_SW;
// Le service worker de Skools est « …/sw.js » ; l'outil d'essai de la tranche 3 a un autre nom et n'est jamais touché.
export function estLeServiceWorker(scriptURL) {
  try { return new URL(scriptURL).pathname.endsWith("/sw.js"); } catch { return false; }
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
// Choix 38 : l'identifiant d'une compétence ajoutée commence par son heure de création, après son préfixe.
const PREFIXE_PERSO = /^(?:(?:ps|ms|gs)-perso-|perso_)/;
const clePerso = id => [id.replace(PREFIXE_PERSO, ""), id];
function comparerPersos([a], [b]) {
  const [ha, ia] = clePerso(a), [hb, ib] = clePerso(b);
  if (ha !== hb) return ha < hb ? -1 : 1;
  return ia < ib ? -1 : ia > ib ? 1 : 0;
}
function normaliserPersos(x) {
  if (!estTable(x)) return [];
  return Object.entries(x)
    .filter(([, p]) => p && typeof p === "object" && typeof p.libelle === "string" && p.libelle.trim())
    .sort(comparerPersos)
    .map(([id, p]) => ({
      id, domaineId: String(p.domaineId ?? ""), sousDomaineId: p.sousDomaineId ? String(p.sousDomaineId) : null,
      libelle: p.libelle.slice(0, 400), court: couper(p.libelle),
      exemple: typeof p.exemple === "string" ? p.exemple.slice(0, 1500) : "",
      niveau: niveauPerso(id),
    }));
}

/* ---------- Tranche 4 : niveaux de la classe et des élèves (DC-47, DC-48) ---------- */
// Liste fixe : les sigles et libellés affichés viennent d'ici, jamais de la base (DC-52).
export const NIVEAUX_CLASSE = [
  { id: "PS", libelle: "Petite section" },
  { id: "MS", libelle: "Moyenne section" },
  { id: "GS", libelle: "Grande section" },
];
const IDS_CLASSE = NIVEAUX_CLASSE.map(n => n.id);
const niveauConnu = x => IDS_CLASSE.includes(x);
// Niveaux de la classe, dans l'ordre PS, MS, GS ; null : la classe n'a pas de niveaux (écran du choix 29).
export function normaliserNiveaux(x) {
  if (!Array.isArray(x)) return null;
  const n = IDS_CLASSE.filter(id => x.includes(id));
  return n.length ? n : null;
}
// Choix 32 : le niveau en ligne s'il est dans la classe ; sinon le seul niveau de la classe ; sinon null (« à classer »).
export function niveauEleve(enLigne, niveaux) {
  if (!niveaux) return null;
  if (niveaux.includes(enLigne)) return enLigne;
  return niveaux.length === 1 ? niveaux[0] : null;
}
// Choix 30 et 38 : le niveau d'une compétence ajoutée se lit dans son identifiant ; un ancien perso_ est en GS.
export function niveauPerso(id) {
  const m = /^(ps|ms|gs)-perso-/.exec(String(id));
  return m ? m[1].toUpperCase() : "GS";
}
export const prefixePerso = niveau => String(niveau).toLowerCase() + "-perso-";
// Choix 37 : à l'affichage seulement.
export function nomClasseParDefaut(niveaux) {
  if (!niveaux || !niveaux.length) return "Ma classe";
  return niveaux.length === 1 ? NIVEAUX_CLASSE.find(n => n.id === niveaux[0]).libelle : niveaux.join("-");
}
// Élèves d'un écran filtré par niveau : jamais un élève d'un autre niveau ni un « à classer ».
export const elevesDuNiveau = (eleves, niveau) => eleves.filter(e => e.niveau === niveau);
// Choix 39 : élèves enregistrés à un niveau sans y être lus ; recocher ce niveau les y ramène (l'écran le dit).
export const elevesQuiReviennent = (etat, niveau) => etat.eleves.filter(e => e.niveauEnLigne === niveau && e.niveau !== niveau);

// Gestes de niveau (DC-48) : ils changent l'état en place, comme les autres gestes, puis ecrituresEntre en tire les écritures.
export function appliquerNiveaux(etat, niveaux) {
  etat.classe.niveaux = normaliserNiveaux(niveaux);
  for (const e of etat.eleves) e.niveau = niveauEleve(e.niveauEnLigne, etat.classe.niveaux);
  return etat;
}
export function classerEleve(etat, id, niveau) {
  const e = etat.eleves.find(x => x.id === id);
  if (e && niveauConnu(niveau)) { e.niveauEnLigne = niveau; e.niveau = niveauEleve(niveau, etat.classe.niveaux); }
  return etat;
}
// Choix 31 : refus pour le dernier niveau ; sinon les élèves à déplacer et les niveaux qui restent.
export function decocherNiveau(etat, niveau) {
  const niveaux = etat.classe.niveaux || [];
  const restants = niveaux.filter(n => n !== niveau);
  if (!restants.length) return { refus: "Ta classe a au moins un niveau." };
  return { eleves: elevesDuNiveau(etat.eleves, niveau).map(e => e.id), restants };
}
export function deplacerEtDecocher(etat, niveau, vers) {
  for (const e of elevesDuNiveau(etat.eleves, niveau)) e.niveauEnLigne = vers;
  return appliquerNiveaux(etat, (etat.classe.niveaux || []).filter(n => n !== niveau));
}

// DC-50 : défauts d'un fichier de programme (liste vide : bien formé). La page, elle, reste tolérante (DC-27).
const MOT = /^[a-z]+$/;
export function verifierProgramme(brut, niveau) {
  const defauts = [];
  if (!estTable(brut) || !estTable(brut.programme)) return ["en-tête « programme » absent"];
  const p = brut.programme;
  if (typeof p.titre !== "string" || !p.titre.trim()) defauts.push("titre du programme absent");
  if (p.niveau !== niveau) defauts.push(`niveau de l'en-tête « ${p.niveau} » au lieu de « ${niveau} »`);
  if (!Array.isArray(brut.domaines) || !brut.domaines.length) return [...defauts, "aucun domaine"];
  const niv = String(niveau).toLowerCase() + "-";
  const vus = new Set();
  const unique = (id) => { if (vus.has(id)) defauts.push(`identifiant en double : ${id}`); vus.add(id); };
  const texte = x => typeof x === "string" && x.trim() !== "";
  const suffixe = (id, debut) => (id.startsWith(debut) ? id.slice(debut.length) : null);
  const periodesValides = ps => Array.isArray(ps) && ps.length > 0 && new Set(ps).size === ps.length
    && ps.every(x => Number.isInteger(x) && x >= 1 && x <= 5);
  const verifierComp = (c, domId) => {
    if (!estTable(c)) { defauts.push(`compétence mal formée dans ${domId}`); return; }
    const id = String(c.id);
    if (!/^\d{3}$/.test(suffixe(id, domId + "-") ?? "")) defauts.push(`identifiant de compétence mal formé : ${id} (attendu ${domId}-NNN)`);
    unique(id);
    if (!texte(c.libelle)) defauts.push(`libellé vide : ${id}`);
    if (c.exemple !== undefined && typeof c.exemple !== "string") defauts.push(`exemple mal formé : ${id}`);
    if (c.periodes !== undefined && !periodesValides(c.periodes)) defauts.push(`période hors de 1 à 5 : ${id}`);
  };
  for (const d of brut.domaines) {
    if (!estTable(d)) { defauts.push("domaine mal formé"); continue; }
    const domId = String(d.id);
    const mot = suffixe(domId, niv);
    if (mot === null || !MOT.test(mot)) defauts.push(`identifiant de domaine mal formé : ${domId} (attendu ${niv}mot, en minuscules)`);
    else if (mot === "perso") defauts.push(`mot réservé aux compétences ajoutées : ${domId}`);
    unique(domId);
    if (!texte(d.nom)) defauts.push(`nom absent : ${domId}`);
    if (!texte(d.court)) defauts.push(`nom court absent : ${domId}`);
    let n = 0;
    if (d.competences !== undefined) {
      if (!Array.isArray(d.competences)) defauts.push(`compétences mal formées : ${domId}`);
      else for (const c of d.competences) { verifierComp(c, domId); n++; }
    }
    if (d.sousDomaines !== undefined) {
      if (!Array.isArray(d.sousDomaines)) defauts.push(`sous-domaines mal formés : ${domId}`);
      else for (const s of d.sousDomaines) {
        if (!estTable(s)) { defauts.push(`sous-domaine mal formé dans ${domId}`); continue; }
        const sId = String(s.id);
        if (!MOT.test(suffixe(sId, domId + "-") ?? "")) defauts.push(`identifiant de sous-domaine mal formé : ${sId} (attendu ${domId}-mot)`);
        unique(sId);
        if (!texte(s.nom)) defauts.push(`nom absent : ${sId}`);
        if (!Array.isArray(s.competences)) { defauts.push(`compétences mal formées : ${sId}`); continue; }
        for (const c of s.competences) { verifierComp(c, domId); n++; }
      }
    }
    if (!n) defauts.push(`domaine sans compétence : ${domId}`);
  }
  return defauts;
}

/* classe : données du document instits/{uid} (ou null) ; eleves : [{ id, prenom, creeLe (ms ou null), evals }].
   Rend l'état que les écrans de l'ancienne version savent afficher. Un champ manquant ou abîmé est ignoré. */
export function etatDepuisDocs(classe, eleves, { annee = anneeParDefaut() } = {}) {
  const doc = estTable(classe) ? classe : {};
  const c = estTable(doc.classe) ? doc.classe : {};
  const niveaux = normaliserNiveaux(doc.niveaux);
  const etat = {
    v: 1,
    classe: {
      nom: typeof c.nom === "string" ? c.nom.slice(0, 80) : "", // choix 37 : le nom par défaut est calculé à l'affichage
      annee: typeof c.annee === "string" ? c.annee.slice(0, 20) : annee,
      niveaux,
    },
    eleves: [], planning: normaliserPlanning(doc.planning), persos: normaliserPersos(doc.persos),
    modifs: normaliserModifs(doc.modifs), masquees: normaliserMasquees(doc.masquees), evals: {},
  };
  // Choix 19 : par prénom (sans casse ni accent), puis date de création ; un élève en attente d'envoi (date vide) en dernier.
  const date = e => (typeof e.creeLe === "number" ? e.creeLe : Infinity);
  const tries = (Array.isArray(eleves) ? eleves : [])
    .filter(e => e && typeof e.id === "string" && e.id)
    .map(e => ({ ...e, prenom: String(e.prenom ?? "").slice(0, 60) || "Sans prénom" }))
    .sort((a, b) => a.prenom.localeCompare(b.prenom, "fr", { sensitivity: "base" }) || date(a) - date(b) || (a.id < b.id ? -1 : 1));
  for (const e of tries) {
    const niveauEnLigne = niveauConnu(e.niveau) ? e.niveau : null;
    etat.eleves.push({ id: e.id, prenom: e.prenom, niveau: niveauEleve(niveauEnLigne, niveaux), niveauEnLigne });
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
// Choix 49 : dejaLa = élèves déjà dans la classe ; la classe en a 50 au plus.
export function verifierPrenoms(texte, dejaLa = 0) {
  const t = String(texte ?? "");
  let lignes = t.split(/\r?\n/);
  if (lignes.filter(l => l.trim()).length === 1 && /[,;]/.test(t)) lignes = t.split(/[,;]/);
  const prenoms = lignes.map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  for (const p of prenoms) {
    const { erreur } = verifierPrenom(p);
    if (erreur) return { prenoms: [], erreur: `« ${p} » : ${erreur}` };
  }
  if (prenoms.length && dejaLa + prenoms.length > ELEVES_MAX) {
    const reste = ELEVES_MAX - dejaLa;
    return { prenoms: [], erreur: reste > 0
      ? `Ta classe a déjà ${dejaLa} élèves : tu peux en ajouter encore ${reste}, ${ELEVES_MAX} au plus.`
      : `Ta classe a déjà ${dejaLa} élèves : c'est le maximum.` };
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
  // DC-48 : la liste des niveaux s'écrit en entier ; « pas de niveaux » ne s'écrit jamais.
  if (apres.classe.niveaux && !egal(avant.classe.niveaux, apres.classe.niveaux)) champs.push({ chemin: ["niveaux"], valeur: apres.classe.niveaux });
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
    if (!a) ops.push({ doc: "eleve", id, creer: b.niveauEnLigne ? { prenom: b.prenom, niveau: b.niveauEnLigne } : { prenom: b.prenom } });
    else {
      if (a.prenom !== b.prenom) ch.push({ chemin: ["prenom"], valeur: b.prenom });
      // DC-48 : le niveau ne s'écrit que par un geste qui le fixe (niveauEnLigne), jamais parce que la lecture a changé.
      if (b.niveauEnLigne && a.niveauEnLigne !== b.niveauEnLigne) ch.push({ chemin: ["niveau"], valeur: b.niveauEnLigne });
    }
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

/* ---------- Tranche 6 : sauvegarde, import, suppression du compte, mot de passe (DC-60 à DC-64) ---------- */
export const ELEVES_MAX = 50; // choix 49
const TAILLE_FICHIER_MAX = 10 * 1024 * 1024;
const CLASSE_OCTETS_MAX = 1000000; // la base refuse un document de plus de 1 Mio (mesuré : 915 Ko acceptés)
const LOT_OCTETS = 400000; // mesuré : 8 élèves de 156 Ko passent en un envoi, 16 non (« Transaction too big »)
const LOT_ECRITURES = 100;
const TAILLE_INCONNUE = 600000; // élève du serveur que l'appareil ne connaît pas : il part seul (élève maximal : 571 Ko)
const CLE_SURE = /^(?!__.*__$)[A-Za-z0-9_-]{1,100}$/;
const NON_SKOOLS = "Ce fichier n'est pas une sauvegarde Skools.";
export const MESSAGE_OUBLI = "Si un compte existe pour cette adresse, un mail vient de partir. Regarde aussi dans les courriers indésirables.";

// Taille d'un objet en JSON UTF-8 : estimation de son poids dans un envoi à la base (DC-61).
export const octets = x => new TextEncoder().encode(JSON.stringify(x)).length;
export const verifierTailleFichier = n => (n > TAILLE_FICHIER_MAX ? "Ce fichier est trop gros pour une sauvegarde Skools." : null);
export const nomSauvegarde = d => `skools-sauvegarde-${aujourdhui(d)}.json`;
// Choix 51 : la copie faite avant un import ne se confond pas avec une sauvegarde.
export const nomCopieAvantImport = d => `skools-copie-avant-import-${aujourdhui(d)}-${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}.json`;
export const compterEvaluations = etat => Object.values(etat.evals).reduce((t, ev) => t + Object.values(ev).filter(x => x.n).length, 0);

// La classe telle qu'elle s'écrit en ligne (DC-22, DC-47) ; niveaux null : la classe n'en a pas.
export function classeEnLigne(etat) {
  return {
    classe: { nom: etat.classe.nom, annee: etat.classe.annee }, niveaux: etat.classe.niveaux ?? null,
    planning: etat.planning, persos: Object.fromEntries(etat.persos.map(p => [p.id, persoEnLigne(p)])),
    modifs: etat.modifs, masquees: etat.masquees,
  };
}
const eleveEnLigne = (etat, e) => ({ prenom: e.prenom, ...(e.niveauEnLigne ? { niveau: e.niveauEnLigne } : {}), evals: etat.evals[e.id] || {} });

// DC-60 : fichier de sauvegarde, version 1. Sans identifiant de compte ni d'élève, sans mail (choix 47).
export function sauvegardeDepuisEtat(etat, maintenant) {
  const { niveaux, ...classe } = classeEnLigne(etat);
  return {
    format: "skools-sauvegarde", version: 1, exporteLe: maintenant.toISOString(),
    classe: niveaux ? { ...classe, niveaux } : classe, eleves: etat.eleves.map(e => eleveEnLigne(etat, e)),
  };
}

// Table du fichier sans les clés qu'on ne peut pas écrire en ligne (vides, avec point ou barre, réservées, __proto__).
function tableSure(x) {
  const out = {};
  if (!estTable(x)) return out;
  for (const [k, v] of Object.entries(x)) if (CLE_SURE.test(k)) out[k] = v;
  return out;
}
const cleSure = v => typeof v === "string" && CLE_SURE.test(v);

// DC-60 : le fichier est une saisie non fiable ; rien n'est écrit tant qu'il n'est pas lu en entier.
export function lireSauvegarde(texte) {
  let f;
  try { f = JSON.parse(texte); } catch { return { erreur: NON_SKOOLS }; }
  if (!estTable(f) || f.format !== "skools-sauvegarde" || !Number.isInteger(f.version) || f.version < 1) return { erreur: NON_SKOOLS };
  if (f.version > 1) return { erreur: "Cette sauvegarde vient d'une version plus récente de Skools. Recharge la page, puis réessaie." };
  if (!estTable(f.classe) || !Array.isArray(f.eleves)) return { erreur: NON_SKOOLS };
  if (f.eleves.length > ELEVES_MAX) return { erreur: `Ce fichier a ${f.eleves.length} élèves : une classe Skools en a ${ELEVES_MAX} au plus.` };
  const c = f.classe;
  const planning = tableSure(c.planning);
  const modifs = tableSure(c.modifs);
  const persos = {};
  for (const [id, p] of Object.entries(tableSure(c.persos))) {
    if (estTable(p) && cleSure(p.domaineId) && (p.sousDomaineId == null || cleSure(p.sousDomaineId))) persos[id] = p;
  }
  const masquees = Array.isArray(c.masquees) ? c.masquees.filter(cleSure) : [];
  if (Object.keys(planning).length > 1000 || Object.keys(modifs).length > 1000 || masquees.length > 1000 || Object.keys(persos).length > 200) {
    return { erreur: "Ce fichier dépasse les limites de Skools." };
  }
  const eleves = [];
  for (const [i, brut] of f.eleves.entries()) {
    const e = estTable(brut) ? brut : {};
    const { prenom, erreur } = verifierPrenom(typeof e.prenom === "string" ? e.prenom : "");
    if (erreur) return { erreur: `Élève ${i + 1} : ${erreur}` };
    const evals = tableSure(e.evals);
    if (Object.keys(evals).length > 1000) return { erreur: `Élève ${i + 1} : plus de 1 000 évaluations.` };
    eleves.push({ id: `import-${i + 1}`, prenom, niveau: e.niveau, evals, creeLe: i });
  }
  const cc = estTable(c.classe) ? c.classe : {};
  const etat = etatDepuisDocs({ classe: { nom: cc.nom, annee: cc.annee }, niveaux: c.niveaux, planning, persos, modifs, masquees }, eleves);
  if (octets(classeEnLigne(etat)) > CLASSE_OCTETS_MAX) return { erreur: "La classe de ce fichier est trop grosse pour Skools." };
  return { etat };
}

// DC-61 : écritures regroupées sous 400 Ko et 100 écritures ; une écriture plus grosse part seule.
export function lots(items) {
  const out = [];
  let lot = [], total = 0;
  for (const it of items) {
    const t = it.taille ?? TAILLE_INCONNUE;
    if (lot.length && (total + t > LOT_OCTETS || lot.length >= LOT_ECRITURES)) { out.push(lot); lot = []; total = 0; }
    lot.push(it);
    total += t;
  }
  if (lot.length) out.push(lot);
  return out;
}
const suppressions = actuels => actuels.map(a => ({ doc: "eleve", id: a.id, supprimer: true, taille: a.taille ?? TAILLE_INCONNUE }));
// Élèves du serveur, plus ceux de l'appareil pas encore envoyés ; la taille vient de l'appareil quand il les connaît.
function fusionner(serveur, appareil) {
  const tailles = new Map(appareil.map(a => [a.id, a.taille]));
  const ids = [...new Set([...serveur.map(s => s.id), ...appareil.map(a => a.id)])];
  return ids.map(id => ({ id, taille: tailles.get(id) }));
}

// DC-61 : phase 1, suppression des élèves actuels puis la classe remplacée ; phase 2, création des élèves du fichier.
export function planImport(actuels, etat, nouvelId) {
  const creations = etat.eleves.map(e => {
    const creer = eleveEnLigne(etat, e);
    return { doc: "eleve", id: nouvelId(), creer, taille: octets(creer) };
  });
  return { phase1: [...lots(suppressions(actuels)), [{ doc: "classe", remplacer: classeEnLigne(etat) }]], phase2: lots(creations) };
}

// Attend une promesse ms millisecondes au plus ; au-delà, rompt avec { delai: true } (DC-61, DC-62).
export const borne = (promesse, ms) => Promise.race([promesse, new Promise((_, non) => setTimeout(() => non({ delai: true }), ms))]);

// Confie tous les lots à la base dans l'ordre, puis attend leurs réponses : "ok", "delai" ou "refus".
async function envoyerLots(liste, e, ms) {
  try {
    await e.borne(Promise.all(liste.map(l => e.envoyer(l))), ms);
    return "ok";
  } catch (x) {
    return x && x.delai ? "delai" : "refus";
  }
}

const IMPORT_REFUSE = "L'import n'a pas pu se terminer. Importe de nouveau le même fichier : ta classe actuelle est dans tes téléchargements.";
// DC-61, choix 40, 48 : étapes données par l'appli (copier, attendreEnvois, lireServeur, elevesAppareil, envoyer, nouvelId, borne).
export async function importer(etatImporte, e) {
  let serveur;
  try {
    await e.borne(e.attendreEnvois(), 15000);
    serveur = await e.borne(e.lireServeur(), 15000);
  } catch {
    return { ok: false, message: "Il faut du réseau pour importer. Rien n'a changé." };
  }
  if (!serveur.classeExiste) return { ok: false, message: "Ta classe n'existe pas encore sur le serveur. Recharge la page, puis réessaie. Rien n'a changé." };
  // Choix 48 et 50 : la copie est faite avec ce que le serveur vient de rendre, donc avec tout ce que la phase 1 supprime.
  const copie = sauvegardeDepuisEtat(etatDepuisDocs(serveur.classe ?? null, serveur.eleves), new Date());
  if (e.copier(copie) === false) return { ok: false, message: "La copie de ta classe actuelle n'a pas pu être téléchargée. Rien n'a changé." };
  const plan = planImport(fusionner(serveur.eleves, e.elevesAppareil()), etatImporte, e.nouvelId);
  const r1 = await envoyerLots(plan.phase1, e, 60000);
  if (r1 === "delai") return { ok: false, message: "L'import attend le réseau. Les élèves du fichier ne sont pas encore créés : quand le réseau revient, importe de nouveau le même fichier." };
  if (r1 === "refus") return { ok: false, message: IMPORT_REFUSE };
  const r2 = await envoyerLots(plan.phase2, e, 60000);
  if (r2 === "delai") return { ok: false, message: "L'import attend le réseau. Il se terminera seul au retour du réseau, même si tu fermes l'appli." };
  if (r2 === "refus") return { ok: false, message: IMPORT_REFUSE };
  const n = etatImporte.eleves.length;
  return { ok: true, message: `Sauvegarde importée : ${n} ${n === 1 ? "élève" : "élèves"}.` };
}

// DC-62, choix 41 et 46 : étapes données par l'appli (reauthentifier, attendreEnvois, lireServeur, elevesAppareil,
// envoyer, retirerMarque, supprimerUtilisateur, effacerAppareil, borne). Chaque échec arrête tout.
export async function supprimerCompte(e) {
  try { await e.reauthentifier(); } catch (x) { return { etape: "mot de passe", message: messageMotDePasse(x?.code) }; }
  try { await e.borne(e.attendreEnvois(), 15000); } catch {
    return { etape: "réseau", message: "Il faut du réseau pour supprimer ton compte. Rien n'a été supprimé." };
  }
  const ECHEC = { etape: "données", message: "La suppression n'a pas pu se terminer. Vérifie le réseau, puis réessaie." };
  const ATTENTE = { etape: "données", message: "La suppression attend le réseau. Une partie de ta classe sera peut-être supprimée quand il reviendra. Touche de nouveau « Supprimer définitivement » à ce moment-là." };
  const suite = r => (r === "ok" ? null : r === "delai" ? ATTENTE : ECHEC);
  // Lit la liste sur le serveur et la supprime, jusqu'à la trouver vide ; tours = suppressions permises.
  const viderEleves = async tours => {
    for (let t = 0; ; t++) {
      let actuels;
      try { actuels = fusionner((await e.borne(e.lireServeur(), 15000)).eleves, e.elevesAppareil()); } catch { return ECHEC; }
      if (!actuels.length) return null;
      if (t === tours) return ECHEC;
      const r = suite(await envoyerLots(lots(suppressions(actuels)), e, 30000));
      if (r) return r;
    }
  };
  const eleves = await viderEleves(3);
  if (eleves) return eleves;
  e.retirerMarque(); // juste avant la classe : un échec plus tôt laisse l'appareil rouvrir sa classe hors ligne
  const classe = suite(await envoyerLots([[{ doc: "classe", supprimer: true }]], e, 30000));
  if (classe) return classe;
  // Après la classe, la base ne crée plus aucun élève (choix 46) : cette relecture est la dernière utile.
  const tard = await viderEleves(1);
  if (tard) return tard;
  try { await e.supprimerUtilisateur(); } catch {
    return { etape: "compte", message: "Tes données sont supprimées, mais pas ton compte. Vérifie le réseau, puis touche de nouveau « Supprimer définitivement »." };
  }
  await e.effacerAppareil();
  return { ok: true };
}

// Choix 41 : à la réauthentification, le mail est connu : on peut dire que le mot de passe est faux.
export function messageMotDePasse(code) {
  return ["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"].includes(code)
    ? "Mot de passe incorrect." : messageErreur(code);
}
// Choix 44 : même message que le compte existe ou non ; c'est une information, pas une erreur.
export function resultatOubli(code) {
  return !code || code === "auth/user-not-found" ? { info: true, texte: MESSAGE_OUBLI } : { info: false, texte: messageErreur(code) };
}
