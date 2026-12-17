// Skools, tranche 2 : les écrans de l'ancienne version (Élèves, fiche, Évaluer, Programme, Mois, Réglages), branchés sur le compte.
// Recopiés par un script depuis l'ancienne page, jamais retapés (DC-28) ; le script reste hors du dépôt, car il lit l'ancienne version.
// Affichage : du HTML en texte, dans ce fichier seulement, chaque texte venu de la base ou de la saisie passant par esc() (DC-26).
// Données : lues par deux abonnements, écrites geste par geste par enregistrer() (DC-23, DC-24, DC-33), via donnees.js.
import { VERSION } from "./version.js"; // tranche 7, choix 54 : écrit par outils/version-sw.mjs
import {
  NIVEAUX, IDS_NIVEAUX, MOIS, esc, ordreMois, aujourdhui, couper, egal,
  etatDepuisDocs, ecrituresEntre, nouvelleEvaluation, verifierPrenom, verifierPrenoms,
  CLES, peutOuvrir, doitMarquer, liaison, etatSauvegarde, texteAvantClasse, lireReport, compterAttente, envoiRetarde,
  suiteRefus, messageEcriture, texteDeconnexion, existeAvecReessais, creerGuichet,
  NIVEAUX_CLASSE, nomClasseParDefaut, elevesDuNiveau, appliquerNiveaux, elevesQuiReviennent, classerEleve, decocherNiveau, deplacerEtDecocher, prefixePerso,
  sauvegardeDepuisEtat, lireSauvegarde, nomSauvegarde, nomCopieAvantImport, compterEvaluations, importer, supprimerCompte, verifierTailleFichier, octets, borne,
  messageErreur,
} from "./logique.js";

/* =====================================================================
   Libellés et constantes (modifiables ici)
   ===================================================================== */
// libelle : texte des listes déroulantes ; court : initiales des boutons « un geste » (Évaluer la classe) ; aide : sens du niveau.
// « Mieux » = en progrès depuis la semaine dernière, pas encore acquis : il ne compte pas dans les acquises.
const titreNiveau = o => o.aide ? `${o.libelle} : ${o.aide}` : o.libelle;
const LIBELLE_NIVEAU = Object.fromEntries(NIVEAUX.map(n => [n.id, n.libelle]));
const ORDRE_BARRE = ["acquis", "quelques-erreurs", "mieux", "entrainement", "pas-acquis", ""];
/* Périodes du programme (indicatives) : mois correspondants */
const PERIODES = { 1: [9, 10], 2: [11, 12], 3: [1, 2], 4: [3, 4], 5: [5, 6] };
function textePeriodes(ps) {
  if (!ps || !ps.length) return "";
  if (ps.length === 5) return "Toute l'année";
  const noms = ps.map(p => `P${p}`).join(", ");
  const mois = ps.flatMap(p => PERIODES[p]).map(n => infoMois(n).court.toLowerCase()).join(", ");
  return `${ps.length > 1 ? "Périodes" : "Période"} ${noms} (${mois})`;
}
const ONGLETS = [
  { id: "eleves", libelle: "Élèves" }, { id: "programme", libelle: "Programme" },
  { id: "mois", libelle: "Mois" }, { id: "reglages", libelle: "Réglages" },
];
const NB_COULEURS_DOMAINE = 8;

/* =====================================================================
   Outils
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const idSur = s => String(s).replace(/[^A-Za-z0-9_-]/g, "_");
const sansAccents = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const copie = x => JSON.parse(JSON.stringify(x));
const infoMois = n => MOIS.find(m => m.n === n) || MOIS[0];
const majuscule = s => s.charAt(0).toUpperCase() + s.slice(1);
function dateCourte(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  try { return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); }
  catch { return `${d}/${m}`; }
}
/* Coupe un texte sur une limite de mot et ajoute « … » */
function moisParDefaut() { const m = new Date().getMonth() + 1; return (m === 7 || m === 8) ? 9 : m; }
function nouvelId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

const svg = (p, cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${p}</svg>`;
const ICONES = {
  eleves: svg('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.7-3.3 2.8-5.2 5.5-5.2s4.8 1.9 5.5 5.2"/><circle cx="16.8" cy="9.3" r="2.5"/><path d="M15.9 14.4c2.5-.2 4.3 1.4 4.8 4.3"/>'),
  programme: svg('<path d="M12 6.8C9.3 5 6.3 4.6 3.5 5.4v12.8c2.8-.8 5.8-.4 8.5 1.4 2.7-1.8 5.7-2.2 8.5-1.4V5.4c-2.8-.8-5.8-.4-8.5 1.4z"/><path d="M12 6.8v12.8"/>'),
  mois: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  reglages: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'),
  gauche: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
  droite: svg('<path d="M9.5 5.5 16 12l-6.5 6.5"/>'),
  bas: svg('<path d="M6 9.5l6 6 6-6"/>'),
  haut: svg('<path d="M6 14.5l6-6 6 6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  points: svg('<circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/>', "ic plein"),
  pointsV: svg('<circle cx="12" cy="5.5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.5" r="1.7"/>', "ic plein"),
  loupe: svg('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
  coche: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  croix: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  telephone: svg('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'),
  horsLigne: svg('<path d="M7.5 18h10a3.5 3.5 0 0 0 .6-6.95A5.5 5.5 0 0 0 7.6 9.6 4.2 4.2 0 0 0 7.5 18z"/><path d="M4 4l16 16"/>'),
  partager: svg('<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M7 11H5.5v9.5h13V11H17"/>'),
  ajouterCarre: svg('<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>'),
};

/* =====================================================================
   État
   ===================================================================== */
/* Ce que l'enseignante a changé dans le programme par défaut : textes (modifs) et compétences masquées */

const estVide = () => !state.eleves.length && !Object.keys(state.planning).length && !state.persos.length
  && !Object.keys(state.modifs).length && !state.masquees.length;

const ui = {
  pret: false,
  onglet: "eleves",
  mois: moisParDefaut(),
  sous: { eleves: null, programme: null, mois: null, reglages: null },
  filtreFiche: "mois",
  ficheNonEvaluees: false,
  ficheReplies: new Set(),
  ficheOuvertsTout: new Set(),
  legendeOuverte: false,
  progOuverts: new Set(),
  choixOuverts: new Set(),
  rechercheChoix: "",
  textesOuverts: new Set(),
  recherche: "",
  scroll: {},
  formPerso: null,
  apresFermeture: null,
  niveau: null,             // choix 34 : niveau affiché dans Programme et Mois, en mémoire seulement
  choixNiveaux: new Set(),  // choix 29 : niveaux cochés, pas encore validés
  ajoutNiveau: null,        // choix 33 : niveau des élèves ajoutés
};
/* Gardes contre les touchers fantômes : après la fermeture d'une feuille (feuilleJusqua), après un changement
   d'écran (vueJusqua, hors barre d'outils et onglets), et double toucher sur le même bouton (400 ms). */
const gardes = { feuilleJusqua: 0, vueJusqua: 0, dernier: null, dernierT: 0 };

/* =====================================================================
   Programmes (un par niveau) -> un catalogue par niveau de la classe (DC-51, DC-52)
   ===================================================================== */
const PROGS = {};   // PS, MS, GS : { meta, domaines, erreur }
const CATALOGUE_VIDE = { domaines: [], tousDomaines: [], comps: new Map(), liste: [], masquees: [], erreur: "" };
let CAT = CATALOGUE_VIDE;   // le catalogue de l'écran affiché
let CATS = {};

function construireCatalogue(niveau) {
  const prog = PROGS[niveau] || { domaines: [], erreur: PROGRAMME_INTROUVABLE };
  const pourNiveau = n => !Array.isArray(n) || !n.length || n.includes(niveau);
  const domaines = [], comps = new Map(), masquees = [], periodesDe = new Map(), ordreSource = [];
  const cache = new Set(state.masquees || []);
  prog.domaines.forEach((d, i) => {
    if (!d || typeof d !== "object") return;
    const dom = { id: String(d.id ?? `domaine-${i}`), nom: String(d.nom || d.court || "Domaine"), court: String(d.court || d.nom || "Domaine"), couleur: i % NB_COULEURS_DOMAINE, sous: [] };
    const sousBruts = Array.isArray(d.sousDomaines) ? d.sousDomaines.slice() : [];
    if (Array.isArray(d.competences)) sousBruts.unshift({ id: `${dom.id}-general`, nom: "", competences: d.competences });
    sousBruts.forEach((s, j) => {
      if (!s || typeof s !== "object") return;
      const sd = { id: String(s.id ?? `${dom.id}-${j}`), nom: String(s.nom || ""), comps: [] };
      (Array.isArray(s.competences) ? s.competences : []).forEach(c => {
        if (!c || c.id == null) return;
        const id = String(c.id);
        if (comps.has(id) || !pourNiveau(c.niveaux)) return;
        const libelleOrig = String(c.libelle || c.court || "");
        const exempleOrig = typeof c.exemple === "string" ? c.exemple : "";
        const m = (state.modifs || {})[id] || {};
        const libelle = m.libelle ?? libelleOrig;
        const comp = {
          id, libelle, court: m.libelle ?? String(c.court || libelleOrig), domaine: dom, sous: sd, perso: false,
          exemple: m.exemple ?? exempleOrig,
          origine: { libelle: libelleOrig, exemple: exempleOrig },
          modifiee: m.libelle !== undefined || m.exemple !== undefined,
          periodes: Array.isArray(c.periodes) ? c.periodes.filter(p => PERIODES[p]) : [],
        };
        periodesDe.set(id, comp.periodes);
        ordreSource.push(comp);
        if (cache.has(id)) { masquees.push(comp); return; }
        sd.comps.push(comp); comps.set(id, comp);
      });
      dom.sous.push(sd);
    });
    domaines.push(dom);
  });
  for (const p of state.persos) {
    if (p.niveau !== niveau || comps.has(p.id)) continue;   // choix 30 : une compétence ajoutée a un seul niveau
    let dom = domaines.find(d => d.id === p.domaineId);
    if (!dom) {
      dom = domaines.find(d => d.id === "__autres");
      if (!dom) { dom = { id: "__autres", nom: "Autres compétences", court: "Autres", couleur: domaines.length % NB_COULEURS_DOMAINE, sous: [] }; domaines.push(dom); }
    }
    let sd = p.sousDomaineId ? dom.sous.find(s => s.id === p.sousDomaineId) : null;
    if (!sd) {
      sd = dom.sous.find(s => s.id === "__perso");
      if (!sd) { sd = { id: "__perso", nom: "Compétences personnalisées", comps: [] }; dom.sous.push(sd); }
    }
    const comp = { id: p.id, libelle: p.libelle, court: p.court || p.libelle, domaine: dom, sous: sd, perso: true, exemple: p.exemple || "", periodes: [] };
    sd.comps.push(comp); comps.set(p.id, comp);
  }
  const liste = [];
  for (const d of domaines) for (const s of d.sous) for (const c of s.comps) liste.push(c);
  return { domaines: domaines.filter(d => d.sous.some(s => s.comps.length)), tousDomaines: domaines, comps, liste, masquees, periodesDe, moisDefautDe: repartirPeriodes(ordreSource), erreur: prog.erreur || "" };
}
function construireCatalogues() {
  CATS = {};
  for (const n of state.classe.niveaux || []) CATS[n] = construireCatalogue(n);
}
const catalogueDe = n => CATS[n] || CATALOGUE_VIDE;
const plusieursNiveaux = () => (state.classe.niveaux || []).length > 1;
const libelleNiveauClasse = n => (NIVEAUX_CLASSE.find(x => x.id === n) || {}).libelle || "";
// Niveau de l'écran affiché : celui de l'élève pour sa fiche, celui de la compétence pour Évaluer, sinon le filtre.
function niveauEcran() {
  const s = ui.sous[ui.onglet];
  if (s && s.type === "fiche") { const e = state.eleves.find(x => x.id === s.eleveId); if (e && e.niveau) return e.niveau; }
  if (s && s.type === "evaluer" && s.niveau) return s.niveau;
  return ui.niveau;
}
// RD-3 : le catalogue d'un autre niveau, le temps d'un calcul synchrone ; CAT est remis en place même en cas d'erreur.
function avecCatalogue(niveau, fn) {
  const avant = CAT;
  CAT = catalogueDe(niveau);
  try { return fn(); } finally { CAT = avant; }
}
// Élèves de l'écran affiché : jamais un élève d'un autre niveau ni un élève « à classer » (DC-52).
const elevesEcran = () => elevesDuNiveau(state.eleves, niveauEcran());
// Ordre de la liste des élèves : les « à classer » d'abord, puis les autres par prénom.
const ordreEleves = () => [...state.eleves.filter(e => !e.niveau), ...state.eleves.filter(e => e.niveau)];
function filtreNiveauHTML() {
  if (!plusieursNiveaux()) return "";
  const nv = state.classe.niveaux;
  return `<div class="segments${nv.length === 2 ? " deux" : ""}" role="group" aria-label="Niveau affiché">${nv.map(n =>
    `<button data-action="filtre-niveau" data-n="${esc(n)}" aria-pressed="${n === ui.niveau}" aria-label="${esc(libelleNiveauClasse(n))}">${esc(n)}</button>`).join("")}</div>`;
}
function boutonsClasser(e) {
  return `<span class="ligne-boutons" role="group" aria-label="Niveau de ${esc(e.prenom)}">${(state.classe.niveaux || []).map(n =>
    `<button class="bouton secondaire" data-action="classer" data-id="${esc(e.id)}" data-n="${esc(n)}" aria-label="${esc(e.prenom)} en ${esc(libelleNiveauClasse(n))}">${esc(n)}</button>`).join("")}</span>`;
}
/* Mois par défaut : dans chaque domaine, les compétences d'une période (dans l'ordre du programme) sont coupées en deux,
   la première moitié au 1er mois de la période, la seconde au 2e. Une compétence sur plusieurs périodes reçoit un mois par période.
   Quand un domaine a un nombre impair de compétences, le surplus va tantôt au 1er mois, tantôt au 2e, pour équilibrer.
   Calcul sur tout le programme d'origine (masquées comprises) : masquer une compétence ne déplace pas les autres. */
function repartirPeriodes(comps) {
  const res = new Map(), groupes = new Map(), surplus = {};
  for (const c of comps) {
    if (!c.periodes.length || c.periodes.length >= 5) continue;
    for (const p of c.periodes) {
      const cle = `${c.domaine.id}|${p}`;
      if (!groupes.has(cle)) groupes.set(cle, { p, comps: [] });
      groupes.get(cle).comps.push(c.id);
    }
  }
  for (const { p, comps: ids } of groupes.values()) {
    let n1 = Math.floor(ids.length / 2);
    if (ids.length % 2) { surplus[p] = !surplus[p]; if (surplus[p]) n1++; }
    ids.forEach((id, i) => {
      if (!res.has(id)) res.set(id, []);
      res.get(id).push(PERIODES[p][i < n1 ? 0 : 1]);
    });
  }
  for (const [id, ms] of res) res.set(id, triMois(ms));
  return res;
}

/* Planning : un mois de la période du programme par compétence s'applique par défaut (voir repartirPeriodes) ; state.planning ne garde
   que les choix de l'enseignante (un tableau, éventuellement vide, remplace le défaut). Les compétences « toute l'année » n'ont pas de mois par défaut. */
const triMois = ms => [...new Set(ms)].sort((a, b) => ordreMois(a) - ordreMois(b));
const moisDefaut = id => (CAT.moisDefautDe && CAT.moisDefautDe.get(id)) || [];
const toutelAnnee = c => !c.perso && c.periodes && c.periodes.length === 5;
const aUnChoix = id => Object.prototype.hasOwnProperty.call(state.planning, id);
const moisDe = id => aUnChoix(id) ? state.planning[id] : moisDefaut(id);
function fixerMois(id, ms) {
  const v = triMois(ms);
  const d = moisDefaut(id);
  if (v.length === d.length && v.every((m, i) => m === d[i])) delete state.planning[id];
  else state.planning[id] = v;
}
const programmeeEn = (id, m) => moisDe(id).includes(m);
const programmeeJusqua = (id, m) => moisDe(id).some(x => ordreMois(x) <= ordreMois(m));
function compsFiltre(f) {
  if (f === "tout") return CAT.liste;
  if (f === "mois") return CAT.liste.filter(c => programmeeEn(c.id, ui.mois));
  return CAT.liste.filter(c => programmeeJusqua(c.id, ui.mois));
}
const evalDe = (eid, cid) => (state.evals[eid] && state.evals[eid][cid]) || null;
const niveauDe = (eid, cid) => (evalDe(eid, cid) || {}).n || "";
function repartition(niveaux) {
  const r = Object.fromEntries(NIVEAUX.map(n => [n.id, 0]));
  for (const n of niveaux) r[n] = (r[n] || 0) + 1;
  return r;
}
const nbAcquis = r => r.acquis;

/* =====================================================================
   Stockage local : IndexedDB, sinon localStorage, sinon mémoire
   ===================================================================== */

/* =====================================================================
   Synchronisation : capacité « db » (compte) ou appareil
   ===================================================================== */

/* Sur l'appareil : un enregistrement « classe » + un par élève (« evals_<id>ʼ) ; on n'écrit que ce qui a changé. */

/* Toute modification passe par ici : cache local + écriture groupée */

/* Applique les documents du compte sur l'état, sans toucher aux documents modifiés localement */

/* =====================================================================
   Modifications de l'état
   ===================================================================== */

/* =====================================================================
   Morceaux d'interface
   ===================================================================== */
function barreHTML(r, etiquette = "") {
  const total = NIVEAUX.reduce((s, n) => s + r[n.id], 0);
  if (!total) return `<span class="barre barre-vide" aria-hidden="true"></span>`;
  const desc = NIVEAUX.filter(n => r[n.id]).map(n => `${n.libelle} : ${r[n.id]}`).join(", ");
  return `<span class="barre" role="img" aria-label="${esc((etiquette ? etiquette + ". " : "") + desc)}">${ORDRE_BARRE.filter(id => r[id]).map(id => `<i class="s-${id || "vide"}" data-v="${r[id]}"></i>`).join("")}</span>`;
}
function appliquerBarres(racine = document) {
  racine.querySelectorAll(".barre i[data-v]").forEach(i => { i.style.flexGrow = i.dataset.v; });
}
function compteursHTML(r, avecVides = true) {
  return `<div class="compteurs">${NIVEAUX.slice().reverse().filter(n => r[n.id] && (avecVides || n.id)).map(n => `<span class="compteur n-${n.id || "vide"}">${esc(n.libelle)} <b>${r[n.id]}</b></span>`).join("")}</div>`;
}
function legendeHTML() {
  return `<div class="legende" aria-hidden="true">${ORDRE_BARRE.map(id => `<span><i class="s-${id || "vide"}"></i>${esc(LIBELLE_NIVEAU[id])}</span>`).join("")}</div>`;
}
function selectNiveau(id, n, eid, cid, etiquette) {
  return `<span class="niv" data-n="${n}"><select id="${esc(id)}" data-role="niveau" data-eleve="${esc(eid)}" data-comp="${esc(cid)}" aria-label="${esc(etiquette)}">${NIVEAUX.map(o => `<option value="${o.id}"${o.id === n ? " selected" : ""}>${esc(o.libelle)}</option>`).join("")}</select>${ICONES.bas}</span>`;
}
function badgesMois(id) {
  return moisDe(id).map(m => `<span class="badge-mois${m === ui.mois ? " actuel" : ""}">${infoMois(m).court}</span>`).join("");
}
function barreOutils(gauche, droite = "") {
  return `<div class="barre-outils"><div class="barre-outils-int">${gauche}${droite}</div></div>`;
}
function boutonRetour(libelle) {
  return `<button class="retour" data-action="retour">${ICONES.gauche}<span>${esc(libelle)}</span></button>`;
}
function texteDate(ev) { return ev && ev.d ? `modifié le ${dateCourte(ev.d)}` : ""; }
function historiqueHTML(ev) {
  if (!ev || !ev.h || !ev.h.length) return "";
  return `<p class="historique">Avant : ${ev.h.map(x => `${esc(LIBELLE_NIVEAU[x.n] || "Non évalué")}${x.d ? ` (${dateCourte(x.d)})` : ""}`).join(", ")}</p>`;
}

/* ---------- Plateforme et installation ---------- */
/* Texte court de l'astuce, selon le téléphone et selon qu'il y a déjà des données ici */
/* Bandeau compact (une ligne + « Comment ? »), jamais plus haut qu'environ 60 px */

/* =====================================================================
   Vues
   ===================================================================== */
function vueAccueil() {
  return `<section class="accueil">
    <div class="page-cahier seyes marge">
      <p class="cursive-grande" aria-hidden="true">${esc(state.classe.nom || nomClasseParDefaut(state.classe.niveaux))}</p>
      <h1>Suis les progrès de chaque élève, compétence par compétence.</h1>
      <p>Ajoute tes élèves, choisis les compétences du mois dans le programme, puis note le niveau de chacun d'un geste.</p>
    </div>
    <div class="echelle" aria-label="Les niveaux">${NIVEAUX.slice(1).map(n => `<span class="compteur n-${n.id}" title="${esc(titreNiveau(n))}">${esc(n.libelle)}</span>`).join("")}</div>
    ${NIVEAUX.filter(n => n.aide).map(n => `<p class="aide-niveau"><strong>${esc(n.libelle)}</strong> : ${esc(n.aide)}.</p>`).join("")}
    <div class="actions-accueil">
      <button class="bouton large" data-action="ajouter-eleves">${ICONES.plus}Ajouter mes élèves</button>
    </div>
  </section>`;
}

function vueEleves() {
  const astuce = "";
  if (estVide()) return `<div class="vue">${astuce}${vueAccueil()}</div>`;
  const n = state.eleves.length;
  const comps = compsFiltre("jusque");
  const m = infoMois(ui.mois);
  const plusieurs = plusieursNiveaux();
  const sous = plusieurs ? `Progrès de chacun sur les compétences de son niveau programmées jusqu'en ${m.long}.`
    : comps.length
    ? `Progrès sur les ${pluriel(comps.length, "compétence programmée", "compétences programmées")} jusqu'en ${m.long}.`
    : `Aucune compétence programmée jusqu'en ${m.long}.`;
  // DC-52 : le compte de chaque élève se fait sur les compétences de son niveau.
  const compsDe = {};
  for (const nv of state.classe.niveaux || []) compsDe[nv] = avecCatalogue(nv, () => compsFiltre("jusque"));
  const aClasser = state.eleves.filter(e => !e.niveau);
  const blocAClasser = aClasser.length ? `<section class="bloc a-classer">
      <h2>À classer : choisis leur niveau</h2>
      <ul class="liste-a-classer">${aClasser.map(e => `<li class="eleve-a-classer"><span class="eleve-nom">${esc(e.prenom)}</span>${boutonsClasser(e)}</li>`).join("")}</ul>
    </section>` : "";
  const aProgrammer = n && !Object.values(compsDe).some(cs => cs.length)
    ? `<div class="pile" style="margin-top:4px"><button class="bouton large" data-action="aller-mois-choisir">Choisir les compétences du mois</button></div>` : "";
  let corps;
  if (!n) {
    corps = `<div class="vide liste-blanche"><p>Aucun élève pour l'instant.</p><button class="bouton" data-action="ajouter-eleves">${ICONES.plus}Ajouter des élèves</button></div>`;
  } else {
    const classes = state.eleves.filter(e => e.niveau);
    corps = `${blocAClasser}${!classes.length ? "" : `<ul class="liste-eleves">${classes.map(e => {
      const ce = compsDe[e.niveau] || [];
      const r = repartition(ce.map(c => niveauDe(e.id, c.id)));
      return `<li class="eleve">
        <button class="eleve-ouvrir" data-action="ouvrir-eleve" data-id="${esc(e.id)}">
          <span class="eleve-nom">${esc(e.prenom)}${plusieurs ? ` <small class="sigle-niveau" title="${esc(libelleNiveauClasse(e.niveau))}">${esc(e.niveau)}</small>` : ""}${attente.has(e.id) ? `<small class="attente"> — en attente d'envoi</small>` : ""}</span>
          <span class="eleve-compte">${ce.length ? `<b>${nbAcquis(r)}</b>/${ce.length}` : ""}</span>
          ${ce.length ? barreHTML(r, `${e.prenom} : ${nbAcquis(r)} acquises sur ${ce.length}`) : ""}
        </button>
        <button class="icone-bouton" data-action="menu-eleve" data-id="${esc(e.id)}" aria-label="${plusieurs ? "Renommer, changer de niveau ou supprimer" : "Renommer ou supprimer"} ${esc(e.prenom)}">${ICONES.points}</button>
      </li>`;
    }).join("")}</ul>`}
    `;
  }
  return `<div class="vue">${astuce}
    <div class="tete-vue">
      <div class="tete-ligne">
        <div><h1>Élèves</h1><p class="sous-tete">${n ? pluriel(n, "élève", "élèves") + ". " : ""}${sous}</p></div>
        ${n ? `<button class="bouton secondaire" data-action="ajouter-eleves">${ICONES.plus}Ajouter des élèves</button>` : ""}
      </div>
      ${noteMoisChoisi()}
      ${aProgrammer}
      ${n && comps.length ? `<div class="legende-vue">${legendeHTML()}</div>` : ""}
    </div>
    ${corps}
  </div>`;
}

/* « Ce mois-ci » = le mois réel. Si un autre mois est choisi dans l'onglet Mois, on le dit. */
const moisChoisiAutre = () => ui.mois !== moisParDefaut();
function noteMoisChoisi() {
  if (!moisChoisiAutre()) return "";
  return `<p class="note-mois">Mois choisi : ${infoMois(ui.mois).long}.
    <button class="bouton-texte" data-action="mois-reel">Revenir à ${infoMois(moisParDefaut()).long}</button></p>`;
}
function resumeFiche(eid) {
  const comps = compsFiltre("jusque");
  const m = infoMois(ui.mois).long;
  if (!comps.length) return `<p>Aucune compétence programmée jusqu'en ${m}.</p>`;
  const r = repartition(comps.map(c => niveauDe(eid, c.id)));
  const a = nbAcquis(r);
  return `<p><strong>${a}</strong> ${a > 1 ? "acquises" : "acquise"} sur <strong>${comps.length}</strong> ${comps.length > 1 ? "compétences programmées" : "compétence programmée"} jusqu'en ${m}.</p>${barreHTML(r)}${compteursHTML(r)}`;
}
function compteDomaineFiche(eid, dom, compsFiltrees) {
  const liste = compsFiltrees.filter(c => c.domaine === dom);
  const a = liste.filter(c => niveauDe(eid, c.id) === "acquis").length;
  const nonEv = liste.filter(c => !niveauDe(eid, c.id)).length;
  return `${a}/${liste.length} ${a > 1 ? "acquises" : "acquise"}${nonEv ? `, ${nonEv} non ${nonEv > 1 ? "évaluées" : "évaluée"}` : ""}`;
}
function vueFiche(s) {
  const ordre = ordreEleves();
  const idx = ordre.findIndex(e => e.id === s.eleveId);
  const el = ordre[idx];
  const compsFiltrees = compsFiltre(ui.filtreFiche);
  const comps = ui.ficheNonEvaluees ? compsFiltrees.filter(c => !niveauDe(el.id, c.id)) : compsFiltrees;
  const m = infoMois(ui.mois);
  const nav = `<div class="nav-pas">
      <button class="icone-bouton" data-action="eleve-prec" aria-label="Élève précédent"${idx <= 0 ? " disabled" : ""}>${ICONES.gauche}</button>
      <span class="pas-compte">${idx + 1}/${ordre.length}</span>
      <button class="icone-bouton" data-action="eleve-suiv" aria-label="Élève suivant"${idx >= ordre.length - 1 ? " disabled" : ""}>${ICONES.droite}</button>
    </div>`;
  // Élève « à classer » : seulement le choix de son niveau (DC-52).
  if (!el.niveau) return `${barreOutils(boutonRetour("Élèves"), nav)}
  <div class="vue sous-outils">
    <header class="fiche-nom seyes marge">
      <h1 id="fiche-titre" tabindex="-1">${esc(el.prenom)}</h1>
      <span class="fiche-actions"><button class="bouton-texte" data-action="menu-eleve" data-id="${esc(el.id)}">Modifier</button></span>
    </header>
    <section class="bloc a-classer"><h2>Choisis le niveau de ${esc(el.prenom)}</h2>${boutonsClasser(el)}</section>
  </div>`;
  const filtres = [["mois", moisChoisiAutre() ? `Mois choisi : ${m.long}` : `Ce mois-ci (${majuscule(m.long)})`],
    ["jusque", moisChoisiAutre() ? `Jusqu'en ${m.long}` : "Programmées jusqu'ici"], ["tout", "Tout le programme"]];
  let liste = "";
  if (!comps.length && compsFiltrees.length) {
    liste = `<div class="vide liste-blanche"><p>Tout est évalué ici pour ${esc(el.prenom)}.</p>
      <button class="bouton secondaire" data-action="fiche-tout-voir">Voir aussi les compétences évaluées</button></div>`;
  } else if (!comps.length) {
    const msg = ui.filtreFiche === "mois" ? `Rien n'est programmé en ${m.long}.` : ui.filtreFiche === "jusque" ? `Rien n'est programmé jusqu'en ${m.long}.` : (CAT.erreur || "Le programme est vide.");
    liste = `<div class="vide liste-blanche"><p>${esc(msg)}</p>
      ${ui.filtreFiche !== "tout" ? `<button class="bouton secondaire" data-action="filtre-fiche" data-f="tout">Voir tout le programme</button>` : ""}
      <button class="bouton" data-action="aller-mois-choisir">Choisir les compétences du mois</button></div>`;
  } else {
    const visibles = new Set(comps.map(c => c.id));
    for (const d of CAT.domaines) {
      if (!d.sous.some(sd => sd.comps.some(c => visibles.has(c.id)))) continue;
      const replie = ficheDomaineReplie(d.id);
      // Un domaine replié n'est pas dessiné : ses lignes le seront à l'ouverture.
      liste += `<section class="domaine dc${d.couleur}">
        <h2><button class="domaine-tete" data-action="replier" data-zone="fiche" data-id="${esc(d.id)}" aria-expanded="${!replie}" aria-controls="fiche-${idSur(d.id)}">
          <span class="domaine-textes"><span class="domaine-nom">${esc(d.court)}</span><span class="domaine-info" data-compte-domaine="${esc(d.id)}">${compteDomaineFiche(el.id, d, compsFiltrees)}</span></span>${ICONES.bas}
        </button></h2>
        <div class="domaine-corps" id="fiche-${idSur(d.id)}"${replie ? ` hidden data-a-dessiner="1"` : ""}>${replie ? "" : corpsDomaineFiche(el, d, visibles)}</div>
      </section>`;
    }
  }
  return `${barreOutils(boutonRetour("Élèves"), nav)}
  <div class="vue sous-outils">
    <header class="fiche-nom seyes marge">
      <h1 id="fiche-titre" tabindex="-1">${esc(el.prenom)}</h1>
      <span class="fiche-actions"><button class="bouton-texte" data-action="apercu-profil" data-id="${esc(el.id)}">Imprimer</button><button class="bouton-texte" data-action="menu-eleve" data-id="${esc(el.id)}">Modifier</button></span>
    </header>
    ${plusieursNiveaux() ? `<p class="sous-tete">${esc(libelleNiveauClasse(el.niveau))}</p>` : ""}
    ${noteMoisChoisi()}
    <div class="resume" id="fiche-resume">${resumeFiche(el.id)}</div>
    <div class="segments" role="group" aria-label="Compétences affichées">
      ${filtres.map(([f, l]) => `<button data-action="filtre-fiche" data-f="${f}" aria-pressed="${ui.filtreFiche === f}">${esc(l)}</button>`).join("")}
    </div>
    <label class="interrupteur" for="fiche-non-evaluees"><input type="checkbox" id="fiche-non-evaluees"${ui.ficheNonEvaluees ? " checked" : ""}>Non évaluées seulement</label>
    ${liste}
  </div>`;
}
function ficheDomaineReplie(id) {
  return ui.filtreFiche === "tout" ? !ui.ficheOuvertsTout.has(id) : ui.ficheReplies.has(id);
}
function corpsDomaineFiche(el, d, visibles) {
  return d.sous.map(sd => ({ sd, cs: sd.comps.filter(c => visibles.has(c.id)) })).filter(x => x.cs.length)
    .map(({ sd, cs }) => `${sd.nom ? `<h3 class="sous-titre">${esc(sd.nom)}</h3>` : ""}<ul>${cs.map(c => ligneFiche(el, c)).join("")}</ul>`).join("");
}
function ligneFiche(el, c) {
  const ev = evalDe(el.id, c.id);
  const n = ev ? ev.n : "";
  const sid = `niv-${idSur(el.id)}-${idSur(c.id)}`;
  const ouvert = ui.textesOuverts.has(c.id);
  return `<li class="comp">
    <button class="comp-libelle" id="lib-${sid}" data-action="texte-complet" data-comp="${esc(c.id)}" aria-expanded="${ouvert}" aria-controls="txt-${sid}">
      <span>${esc(c.court)}${c.perso ? ` <span class="tag-perso">Perso</span>` : ""}</span>${ICONES.bas}
    </button>
    <div class="comp-texte" id="txt-${sid}"${ouvert ? "" : " hidden"}><p>${esc(c.libelle)}</p>${historiqueHTML(ev)}</div>
    <div class="comp-pied">
      ${selectNiveau(sid, n, el.id, c.id, `Niveau de ${el.prenom} : ${c.court}`)}
      <span class="comp-date" id="date-${sid}">${texteDate(ev)}</span>
    </div>
  </li>`;
}

function resumeEval(cid) {
  const eleves = elevesEcran();
  const r = repartition(eleves.map(e => niveauDe(e.id, cid)));
  const evalues = eleves.length - r[""];
  return `<div class="eval-barre">${barreHTML(r)}<span class="eval-compte" aria-label="${evalues} élèves évalués sur ${eleves.length}">${evalues}/${eleves.length}</span></div>`;
}
function boutonsNiveau(eid, cid, n, prenom) {
  return `<div class="choix-niveau" role="group" aria-label="Niveau de ${esc(prenom)}">${NIVEAUX.slice(1).map(o =>
    `<button type="button" class="nb n-${o.id}" data-action="noter" data-eleve="${esc(eid)}" data-comp="${esc(cid)}" data-n="${o.id}" aria-pressed="${o.id === n}" aria-label="${esc(titreNiveau(o))}" title="${esc(titreNiveau(o))}">${esc(o.court)}</button>`).join("")}</div>`;
}
function legendeInitiales(r) {
  return `<div class="legende-init">${NIVEAUX.slice(1).map(o => `<span class="n-${o.id}" title="${esc(titreNiveau(o))}"><b aria-hidden="true">${esc(o.court)}</b>${esc(o.libelle)}${r ? ` <strong>${r[o.id]}</strong>` : ""}</span>`).join("")}</div>`;
}
function ligneEval(e, cid) {
  const ev = evalDe(e.id, cid);
  const n = ev ? ev.n : "";
  return `<li class="eval-ligne${n ? " note" : ""}" id="ligne-${idSur(e.id)}">
    <div class="eval-nom"><span>${esc(e.prenom)}</span><small class="eval-date">${ev && ev.d && n ? dateCourte(ev.d) : ""}</small></div>
    ${boutonsNiveau(e.id, cid, n, e.prenom)}
  </li>`;
}
function majLigneEval(eid, cid) {
  const li = document.getElementById("ligne-" + idSur(eid));
  if (!li) return;
  const ev = evalDe(eid, cid);
  const n = ev ? ev.n : "";
  li.classList.toggle("note", !!n);
  li.querySelectorAll(".nb").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.n === n)));
  const d = li.querySelector(".eval-date");
  if (d) d.textContent = ev && ev.d && n ? dateCourte(ev.d) : "";
}
function majResumeEval(cid) {
  const r = $("#eval-resume");
  if (r) { r.innerHTML = resumeEval(cid); appliquerBarres(r); }
  const l = $("#eval-legende");
  if (l) l.innerHTML = legendeInitiales(repartition(elevesEcran().map(e => niveauDe(e.id, cid))));
}
function vueEvaluer(s) {
  const c = CAT.comps.get(s.compId);
  const eleves = elevesEcran();
  const liste = s.liste && s.liste.length > 1 ? s.liste : null;
  const i = liste ? liste.indexOf(c.id) : -1;
  const m = infoMois(ui.mois);
  const retour = ui.onglet === "mois" ? majuscule(m.long) : ui.onglet === "eleves" ? "Élèves" : "Programme";
  const nav = liste && i >= 0 ? `<div class="nav-pas">
      <button class="icone-bouton" data-action="comp-prec" aria-label="Compétence précédente"${i <= 0 ? " disabled" : ""}>${ICONES.gauche}</button>
      <span class="pas-compte">${i + 1}/${liste.length}</span>
      <button class="icone-bouton" data-action="comp-suiv" aria-label="Compétence suivante"${i >= liste.length - 1 ? " disabled" : ""}>${ICONES.droite}</button>
    </div>` : "";
  const texteDiff = c.libelle && c.libelle !== c.court;
  const suivante = liste && i >= 0 && i < liste.length - 1 ? CAT.comps.get(liste[i + 1]) : null;
  let suite = "";
  if (suivante) {
    suite = `<div class="suite"><button class="bouton large" data-action="comp-suiv">Compétence suivante${ICONES.droite}</button><p class="aide">${esc(suivante.court)}</p></div>`;
  } else if (liste) {
    suite = `<div class="suite"><p class="aide">C'était la dernière compétence de ${esc(m.long)}.</p><button class="bouton secondaire large" data-action="retour">Revenir à ${esc(m.long)}</button></div>`;
  }
  return `${barreOutils(boutonRetour(retour), nav)}
  <div class="vue sous-outils">
    <section class="eval-tete dc${c.domaine.couleur}">
      <p class="eval-domaine">${esc(c.domaine.court)}${c.perso ? ` <span class="tag-perso">Perso</span>` : ""}</p>
      <h1 class="eval-titre" id="eval-titre" tabindex="-1">${esc(c.court)}</h1>
      ${eleves.length ? `<div class="eval-outils">
        <div id="eval-resume">${resumeEval(c.id)}</div>
        <button class="bouton secondaire" data-action="tous-a-ouvrir" data-comp="${esc(c.id)}">Tous à…</button>
      </div>
      <div id="eval-legende"${ui.legendeOuverte ? "" : " hidden"}>${legendeInitiales(repartition(eleves.map(e => niveauDe(e.id, c.id))))}</div>` : ""}
      <div class="eval-replis">
        ${eleves.length ? `<button class="bouton-texte replis" data-action="eval-legende" aria-expanded="${!!ui.legendeOuverte}" aria-controls="eval-legende">Légende${ICONES.bas}</button>` : ""}
        ${texteDiff ? `<button class="bouton-texte replis" data-action="texte-eval" aria-expanded="false" aria-controls="eval-texte">${c.perso ? "Voir le texte complet" : "Texte officiel"}${ICONES.bas}</button>` : ""}
        ${c.exemple ? `<button class="bouton-texte replis" data-action="deplier" aria-expanded="false" aria-controls="eval-exemple">Exemple d'activité${ICONES.bas}</button>` : ""}
      </div>
      ${texteDiff ? `<p id="eval-texte" class="texte-officiel" hidden>${esc(c.libelle)}</p>` : ""}
      ${c.exemple ? `<p id="eval-exemple" class="texte-officiel exemple" hidden>${esc(c.exemple)}</p>` : ""}
    </section>
    ${eleves.length ? `<ul class="eval-liste">${eleves.map(e => ligneEval(e, c.id)).join("")}</ul>${suite}` : `<div class="vide liste-blanche"><p>${state.eleves.length ? `Aucun élève en ${esc(libelleNiveauClasse(niveauEcran()))}.` : "Ajoute d'abord tes élèves pour les évaluer."}</p><button class="bouton" data-action="ajouter-eleves">${ICONES.plus}Ajouter des élèves</button></div>`}
  </div>`;
}
function ouvrirTousA(cid) {
  const c = CAT.comps.get(cid);
  if (!c) return;
  const eleves = elevesEcran();
  const total = eleves.length;
  const nonEv = eleves.filter(e => !niveauDe(e.id, cid)).length;
  const mixte = nonEv > 0 && nonEv < total;
  ouvrirFeuille(`${teteFeuille("Mettre tous les élèves à…", `<p class="feuille-sur">${esc(c.court)}</p>`)}
    ${mixte ? `<label class="case" for="tous-seulement"><input type="checkbox" id="tous-seulement" checked>Seulement les ${nonEv} élèves pas encore évalués</label>` : ""}
    <div class="pile">${NIVEAUX.slice(1).map(o => `<button class="bouton-niveau n-${o.id}" data-action="tous-a" data-comp="${esc(cid)}" data-n="${o.id}" title="${esc(titreNiveau(o))}"><b>${esc(o.court)}</b>${esc(o.libelle)}</button>`).join("")}</div>
    <p class="aide" style="margin-top:12px">Tu corriges ensuite les exceptions une par une. Un bouton « Annuler » reste affiché quelques secondes.</p>`);
}
function appliquerTousA(cid, n) {
  const seulement = !!($("#tous-seulement") && $("#tous-seulement").checked);
  const cibles = elevesEcran().filter(e => !seulement || !niveauDe(e.id, cid));
  const avant = cibles.map(e => [e.id, evalDe(e.id, cid) ? copie(evalDe(e.id, cid)) : null]);
  let nb = 0;
  cibles.forEach(e => { if (definirNiveau(e.id, cid, n)) nb++; });
  fermerFeuille();
  cibles.forEach(e => majLigneEval(e.id, cid));
  majResumeEval(cid);
  if (!nb) { toast("Rien à changer."); return; }
  const cleEcran = cleVue();
  toast(`${pluriel(nb, "élève mis", "élèves mis")} à « ${LIBELLE_NIVEAU[n]} ».`, {
    action: "Annuler",
    surAction: () => {
      // L'annulation ne vaut que pour cette compétence, et seulement sur l'écran où « Tous à… » a été fait.
      if (cleVue() !== cleEcran) return;
      avant.forEach(([eid, prec]) => {
        const ev = state.evals[eid] || (state.evals[eid] = {});
        if (prec) ev[cid] = prec; else delete ev[cid];
        enregistrer();
      });
      const s = ui.sous[ui.onglet];
      if (s && s.type === "evaluer" && s.compId === cid) { elevesEcran().forEach(e => majLigneEval(e.id, cid)); majResumeEval(cid); }
      toast("Annulé.");
    },
  });
}

function correspond(c, q) {
  return sansAccents(c.court).includes(q) || sansAccents(c.libelle).includes(q) || sansAccents(c.domaine.nom).includes(q) || sansAccents(c.domaine.court).includes(q) || sansAccents(c.sous.nom).includes(q);
}
function listeProgrammeHTML() {
  if (!CAT.liste.length) return `<div class="vide liste-blanche"><p>${esc(CAT.erreur || "Aucune compétence pour ce niveau.")}</p></div>`;
  const q = sansAccents(ui.recherche.trim());
  let html = "";
  for (const d of CAT.domaines) {
    const sous = d.sous.map(sd => ({ sd, cs: q ? sd.comps.filter(c => correspond(c, q)) : sd.comps })).filter(x => x.cs.length);
    if (!sous.length) continue;
    const tout = d.sous.flatMap(sd => sd.comps);
    const nbProg = tout.filter(c => moisDe(c.id).length).length;
    const ouvert = !!q || ui.progOuverts.has(d.id);
    const nbVus = sous.reduce((s, x) => s + x.cs.length, 0);
    html += `<section class="domaine dc${d.couleur}">
      <h2><button class="domaine-tete" data-action="replier" data-zone="prog" data-id="${esc(d.id)}" aria-expanded="${ouvert}" aria-controls="prog-${idSur(d.id)}">
        <span class="domaine-textes"><span class="domaine-nom">${esc(d.nom)}</span>
        <span class="domaine-info">${q ? pluriel(nbVus, "résultat", "résultats") : `${pluriel(tout.length, "compétence", "compétences")}, ${nbProg} ${nbProg > 1 ? "programmées" : "programmée"}`}</span></span>${ICONES.bas}
      </button></h2>
      <div class="domaine-corps" id="prog-${idSur(d.id)}"${ouvert ? "" : " hidden"}>
        ${sous.map(({ sd, cs }) => `${sd.nom ? `<h3 class="sous-titre">${esc(sd.nom)}</h3>` : ""}
          <ul class="liste-comps">${cs.map(c => `<li><button class="comp-prog" data-action="ouvrir-comp" data-id="${esc(c.id)}">
            <span class="cp-libelle">${esc(c.court)}</span><span class="cp-meta">${c.perso ? `<span class="tag-perso">Perso</span>` : ""}${c.modifiee ? `<span class="tag-perso">Modifiée</span>` : ""}${badgesMois(c.id) || (toutelAnnee(c) ? `<span class="badge-mois">Toute l'année</span>` : "")}</span>
          </button></li>`).join("")}</ul>`).join("")}
      </div>
    </section>`;
  }
  return html || `<div class="vide liste-blanche"><p>Aucune compétence ne correspond à « ${esc(ui.recherche.trim())} ».</p></div>`;
}
function vueProgramme() {
  const total = CAT.liste.length;
  const prog = CAT.liste.filter(c => moisDe(c.id).length).length;
  return `<div class="vue">
    <div class="tete-vue">
      ${filtreNiveauHTML()}
      <div><h1>Programme</h1><p class="sous-tete">${esc(libelleNiveauClasse(ui.niveau))} : ${pluriel(total, "compétence", "compétences")}, dont ${prog} ${prog > 1 ? "programmées" : "programmée"}. Touche une compétence pour choisir ses mois, ou coches-en beaucoup d'un coup :</p>
        <button class="bouton-texte" data-action="aller-mois-choisir">Mois › Choisir les compétences du mois</button></div>
      <div class="recherche">${ICONES.loupe}<label class="vh" for="recherche-programme">Chercher une compétence</label>
        <input id="recherche-programme" type="search" placeholder="Chercher une compétence" value="${esc(ui.recherche)}" autocomplete="off" enterkeyhint="search"></div>
      <button class="bouton secondaire large" data-action="nouvelle-perso">${ICONES.plus}Compétence personnalisée</button>
    </div>
    <div id="programme-liste">${listeProgrammeHTML()}</div>
    ${CAT.masquees.length ? `<section class="bloc" style="margin-top:16px">
      <h2><button class="bouton-texte replis" data-action="deplier" aria-expanded="false" aria-controls="liste-masquees">${pluriel(CAT.masquees.length, "compétence masquée", "compétences masquées")}${ICONES.bas}</button></h2>
      <ul id="liste-masquees" class="liste-comps" hidden>${CAT.masquees.map(c => `<li class="eval-ligne"><span class="eval-nom"><span>${esc(c.court)}</span><small>${esc(c.domaine.court)}</small></span>
        <button class="bouton secondaire" data-action="reafficher-comp" data-id="${esc(c.id)}">Réafficher</button></li>`).join("")}</ul>
    </section>` : ""}
  </div>`;
}

const deMois = n => { const l = infoMois(n).long; return /^[aeiouyéè]/i.test(l) ? `d'${l}` : `de ${l}`; };
const moisPrecedent = n => { const i = MOIS.findIndex(x => x.n === n); return i > 0 ? MOIS[i - 1] : null; };
const nbProgrammeesEn = n => CAT.liste.filter(c => programmeeEn(c.id, n)).length;
function boutonReprendre(classe = "secondaire") {
  const prec = moisPrecedent(ui.mois);
  if (!prec) return "";
  const nb = CAT.liste.filter(c => programmeeEn(c.id, prec.n) && !programmeeEn(c.id, ui.mois)).length;
  if (!nb) return "";
  return `<button class="bouton ${classe} large" data-action="reprendre-mois" data-de="${prec.n}">Reprendre la sélection ${deMois(prec.n)} (${nb})</button>`;
}
function vueMois() {
  const comps = CAT.liste.filter(c => programmeeEn(c.id, ui.mois));
  const reel = new Date().getMonth() + 1;
  const m = infoMois(ui.mois);
  const grille = MOIS.map(x => {
    const nb = nbProgrammeesEn(x.n);
    return `<button class="mois-puce${x.n === reel ? " courant" : ""}" data-action="choisir-mois" data-mois="${x.n}" aria-pressed="${x.n === ui.mois}" aria-label="${majuscule(x.long)}${x.n === reel ? " (mois en cours)" : ""}, ${pluriel(nb, "compétence", "compétences")}"><span>${x.court}</span><small>${nb || ""}</small></button>`;
  }).join("");
  const choisir = `<button class="bouton ${comps.length ? "secondaire" : ""} large" data-action="choisir-comps">Choisir les compétences du mois</button>`;
  const ligneComp = c => {
    const eleves = elevesEcran();
    const n = eleves.length;
    const r = repartition(eleves.map(e => niveauDe(e.id, c.id)));
    return `<li><button class="mois-comp" data-action="evaluer-comp" data-id="${esc(c.id)}">
      <span class="mc-corps"><span class="mc-libelle">${esc(c.court)}${c.perso ? ` <span class="tag-perso">Perso</span>` : ""}</span>
      ${n ? `<span class="mc-ligne">${barreHTML(r, c.court)}<span class="mc-compte">${n - r[""]}/${n}</span></span>` : ""}</span>
      ${ICONES.droite}
    </button></li>`;
  };
  // Compétences « toute l'année » du programme sans mois choisis : un groupe replié, sous ceux du mois
  const annuelles = CAT.liste.filter(c => toutelAnnee(c) && !moisDe(c.id).length);
  const blocAnnuelles = annuelles.length ? `<section class="domaine">
      <h2><button class="domaine-tete" data-action="deplier" aria-expanded="false" aria-controls="mois-annuelles">
        <span class="domaine-textes"><span class="domaine-nom">Toute l'année</span><span class="domaine-info">${pluriel(annuelles.length, "compétence travaillée", "compétences travaillées")} en continu</span></span>${ICONES.bas}
      </button></h2>
      <ul class="domaine-corps" id="mois-annuelles" hidden>${annuelles.map(ligneComp).join("")}</ul>
    </section>` : "";
  let corps = "";
  if (!comps.length) {
    corps = `<div class="vide liste-blanche"><p>Aucune compétence programmée en ${m.long}.</p>
      <div class="pile" style="width:100%;margin-top:0">${boutonReprendre("")}${choisir}</div></div>`;
  } else {
    const n = state.eleves.length;
    for (const d of CAT.domaines) {
      const cs = d.sous.flatMap(sd => sd.comps).filter(c => programmeeEn(c.id, ui.mois));
      if (!cs.length) continue;
      corps += `<section class="domaine dc${d.couleur}">
        <h2 class="groupe-titre">${esc(d.court)} <span class="domaine-info">(${cs.length})</span></h2>
        <ul>${cs.map(ligneComp).join("")}</ul>
      </section>`;
    }
  }
  return `<div class="vue">
    <div class="tete-vue">${filtreNiveauHTML()}<h1>Mois</h1></div>
    <div class="mois-grille" role="group" aria-label="Choisir le mois">${grille}</div>
    <h2 class="mois-titre">${majuscule(m.long)}</h2>
    <p class="sous-tete">${comps.length ? `${pluriel(comps.length, "compétence programmée", "compétences programmées")}. ${elevesEcran().length ? "Touche une compétence pour évaluer la classe." : state.eleves.length ? `Aucun élève en ${libelleNiveauClasse(ui.niveau)}.` : "Ajoute tes élèves pour les évaluer."}` : ""}</p>
    ${comps.length ? `<div class="pile" style="margin:0 0 16px">${choisir}${boutonReprendre()}</div>` : ""}
    ${corps}
    ${blocAnnuelles}
  </div>`;
}

/* ---------- Choisir les compétences du mois (cases à cocher) ---------- */
const texteCompteChoix = () => `${pluriel(nbProgrammeesEn(ui.mois), "compétence", "compétences")} en ${majuscule(infoMois(ui.mois).long)}`;
function planifier(id, mois, oui) {
  const actuel = moisDe(id);
  if (oui === actuel.includes(mois)) return false;
  fixerMois(id, oui ? [...actuel, mois] : actuel.filter(x => x !== mois));
  return true;
}
function autresMois(id) {
  return moisDe(id).filter(x => x !== ui.mois).map(x => `<span class="badge-mois">${infoMois(x).court}</span>`).join("");
}
function listeChoixHTML() {
  if (!CAT.liste.length) return `<div class="vide liste-blanche"><p>${esc(CAT.erreur || "Aucune compétence pour ce niveau.")}</p></div>`;
  const q = sansAccents(ui.rechercheChoix.trim());
  let html = "";
  for (const d of CAT.domaines) {
    const sous = d.sous.map(sd => ({ sd, cs: q ? sd.comps.filter(c => correspond(c, q)) : sd.comps })).filter(x => x.cs.length);
    if (!sous.length) continue;
    const ouvert = !!q || ui.choixOuverts.has(d.id);
    const tous = sous.flatMap(x => x.cs);
    const nbC = tous.filter(c => programmeeEn(c.id, ui.mois)).length;
    const did = idSur(d.id);
    html += `<section class="domaine dc${d.couleur}" data-conteneur="d-${did}">
      <h2><div class="choix-tete" data-ouvert="${ouvert}">
        <label for="tout-d-${did}"><input type="checkbox" id="tout-d-${did}" data-role="choix-groupe" data-groupe="d-${did}"${nbC === tous.length ? " checked" : ""} aria-label="Tout cocher : ${esc(d.court)}"></label>
        <button class="domaine-tete" data-action="replier" data-zone="choix" data-id="${esc(d.id)}" aria-expanded="${ouvert}" aria-controls="choix-${did}">
          <span class="domaine-textes"><span class="domaine-nom">${esc(d.nom)}</span><span class="domaine-info" data-compte-groupe="d-${did}">${nbC}/${tous.length} ${nbC > 1 ? "cochées" : "cochée"}</span></span>${ICONES.bas}
        </button></div></h2>
      <div class="domaine-corps" id="choix-${did}"${ouvert ? "" : " hidden"}>
        ${sous.map(({ sd, cs }) => {
          const sid = `${did}--${idSur(sd.id)}`;
          const n = cs.filter(c => programmeeEn(c.id, ui.mois)).length;
          return `<div data-conteneur="s-${sid}">
            <label class="sous-choix" for="tout-s-${sid}"><input type="checkbox" id="tout-s-${sid}" data-role="choix-groupe" data-groupe="s-${sid}"${n === cs.length ? " checked" : ""} aria-label="Tout cocher : ${esc(sd.nom || d.court)}">
              <span>${esc(sd.nom || "Tout cocher")}</span><small data-compte-groupe="s-${sid}">${n}/${cs.length}</small></label>
            ${cs.map(c => `<label class="choix-ligne" for="ch-${idSur(c.id)}"><input type="checkbox" id="ch-${idSur(c.id)}" data-role="choix-comp" data-id="${esc(c.id)}"${programmeeEn(c.id, ui.mois) ? " checked" : ""}>
              <span class="choix-textes"><span>${esc(c.court)}${c.perso ? ` <span class="tag-perso">Perso</span>` : ""}</span><span class="cp-meta">${autresMois(c.id)}</span></span></label>`).join("")}
          </div>`;
        }).join("")}
      </div>
    </section>`;
  }
  return html || `<div class="vide liste-blanche"><p>Aucune compétence ne correspond à « ${esc(ui.rechercheChoix.trim())} ».</p></div>`;
}
function majGroupesChoix() {
  $$('input[data-role="choix-groupe"]').forEach(g => {
    const cont = document.querySelector(`[data-conteneur="${g.dataset.groupe}"]`);
    if (!cont) return;
    const cases = cont.querySelectorAll('input[data-role="choix-comp"]');
    const n = Array.from(cases).filter(c => c.checked).length;
    g.checked = cases.length > 0 && n === cases.length;
    g.indeterminate = n > 0 && n < cases.length;
    const t = document.querySelector(`[data-compte-groupe="${g.dataset.groupe}"]`);
    if (t) t.textContent = g.dataset.groupe.startsWith("d-") ? `${n}/${cases.length} ${n > 1 ? "cochées" : "cochée"}` : `${n}/${cases.length}`;
  });
  const c = $("#choix-compte");
  if (c) c.textContent = texteCompteChoix();
}
function vueChoisir() {
  const m = infoMois(ui.mois);
  return `${barreOutils(boutonRetour(majuscule(m.long)), `<span class="choix-compte" id="choix-compte" aria-live="polite">${texteCompteChoix()}</span>`)}
  <div class="vue sous-outils">
    <div class="tete-vue">
      <div><h1>Compétences ${deMois(m.n)}</h1>
      <p class="sous-tete">Coche une compétence, ou un domaine entier d'un coup avec la case de son titre. Une compétence peut revenir plusieurs mois.</p></div>
      ${boutonReprendre()}
      <div class="recherche">${ICONES.loupe}<label class="vh" for="recherche-choix">Chercher une compétence</label>
        <input id="recherche-choix" type="search" placeholder="Chercher une compétence" value="${esc(ui.rechercheChoix)}" autocomplete="off" enterkeyhint="search"></div>
    </div>
    <div id="choix-liste">${listeChoixHTML()}</div>
    <div class="suite"><button class="bouton large" data-action="retour">Terminé</button></div>
  </div>`;
}

function vueReglages() {
  const themes = [["auto", "Automatique"], ["light", "Clair"], ["dark", "Sombre"]];
  return `<div class="vue">
    <div class="tete-vue"><h1>Réglages</h1></div>
    <section class="bloc">
      <h2>Classe</h2>
      <label class="champ-label" for="reglage-nom">Nom de la classe</label>
      <input id="reglage-nom" class="champ" type="text" value="${esc(state.classe.nom)}" placeholder="${esc(nomClasseParDefaut(state.classe.niveaux))}" maxlength="80" autocomplete="off">
      <label class="champ-label" for="reglage-annee">Année scolaire</label>
      <input id="reglage-annee" class="champ" type="text" value="${esc(state.classe.annee)}" maxlength="20" autocomplete="off" placeholder="2026-2027">
      <p class="champ-label" id="reglage-niveaux-titre">Niveaux de la classe</p>
      ${state.classe.niveaux ? `<div class="segments" role="group" aria-labelledby="reglage-niveaux-titre">${NIVEAUX_CLASSE.map(n => `<button data-action="basculer-niveau" data-n="${esc(n.id)}" aria-pressed="${state.classe.niveaux.includes(n.id)}">${esc(n.libelle)}</button>`).join("")}</div>`
        : `<p class="aide">Choisis d'abord les niveaux de ta classe dans l'onglet Élèves.</p>`}
    </section>
    <section class="bloc">
      <h2>Programme</h2>
      <p>Par défaut : les périodes du programme, chaque période de deux mois coupée en deux (une moitié des compétences le 1er mois, l'autre le 2e). Tu peux tout changer depuis l'onglet Programme : les mois, les textes, les exemples, masquer ou ajouter des compétences.</p>
      ${(() => {
        const nbMois = Object.keys(state.planning).filter(id => !state.persos.some(p => p.id === id)).length;
        const nbTextes = Object.keys(state.modifs).length;
        const nbMasq = state.masquees.length;
        if (!nbMois && !nbTextes && !nbMasq) return `<p>Tu utilises le programme tel quel.</p>`;
        return `<div class="pile">
          ${nbMois ? `<button class="bouton secondaire large" data-action="retablir-mois">Remettre les mois du programme (${nbMois} changée${nbMois > 1 ? "s" : ""})</button>` : ""}
          ${nbTextes ? `<button class="bouton secondaire large" data-action="retablir-textes">Remettre les textes du programme (${nbTextes} modifiée${nbTextes > 1 ? "s" : ""})</button>` : ""}
          ${nbMasq ? `<button class="bouton secondaire large" data-action="retablir-masquees">${nbMasq > 1 ? `Réafficher les ${nbMasq} compétences masquées` : "Réafficher la compétence masquée"}</button>` : ""}
        </div>`;
      })()}
    </section>
    <section class="bloc">
      <h2>Affichage</h2>
      <div class="segments" role="group" aria-label="Thème">${themes.map(([t, l]) => `<button data-action="theme" data-theme="${t}" aria-pressed="${(prefs.theme || "auto") === t}">${l}</button>`).join("")}</div>
    </section>
    <section class="bloc">
      <h2>Sauvegarde</h2>
      <p>Un fichier avec toute ta classe : élèves, évaluations, niveaux et réglages du programme. Tu peux le réimporter plus tard, sur ce compte ou un autre.</p>
      <div class="pile">
        <button class="bouton secondaire large" data-action="telecharger-donnees">Télécharger mes données</button>
        <button class="bouton secondaire large" data-action="importer-sauvegarde">Importer une sauvegarde</button>
      </div>
    </section>
    <section class="bloc">
      <h2>Compte</h2>
      <p>Connectée : ${esc(mailConnecte)}</p>
      ${compte ? (compte.verifie() ? `<p>Mail vérifié</p>`
        : `<p>Mail pas encore vérifié</p><div class="pile"><button class="bouton secondaire large" data-action="renvoyer-mail">Renvoyer le mail</button></div>`) : ""}
      <div class="pile">
        <a class="bouton secondaire large" href="aide.html">Installer Skools, mises à jour</a>
        <a class="bouton secondaire large" href="donnees.html">Tes données : ce que Skools garde</a>
        <button class="bouton secondaire large" data-action="deconnexion">Se déconnecter</button>
        <button class="bouton danger large" data-action="supprimer-compte">Supprimer mon compte</button>
      </div>
    </section>
    <p class="version">Skools, version 1 · ${esc(VERSION)}</p>
  </div>`;
}

/* =====================================================================
   Rendu
   ===================================================================== */
// Choix 29 : avant tout autre écran, la classe choisit ses niveaux.
function vueChoixNiveaux() {
  const choisis = ui.choixNiveaux;
  return `<div class="vue"><section class="bloc choix-niveaux">
    <h1 id="choix-niveaux-titre">Coche le ou les niveaux de ta classe</h1>
    <p class="aide">Tu pourras les changer plus tard dans Réglages.</p>
    <div class="pile" role="group" aria-labelledby="choix-niveaux-titre">${NIVEAUX_CLASSE.map(n => `<button class="bouton secondaire large case-niveau" data-action="cocher-niveau" data-n="${esc(n.id)}" aria-pressed="${choisis.has(n.id)}">${choisis.has(n.id) ? ICONES.coche : ""}${esc(n.libelle)}</button>`).join("")}</div>
    <div class="pile"><button class="bouton large" data-action="valider-niveaux"${choisis.size ? "" : " disabled"}>Valider</button></div>
  </section></div>`;
}
function cleVue() {
  const s = ui.sous[ui.onglet];
  return s ? `${ui.onglet}:${s.type}${s.apercu ? "-apercu" : ""}:${s.eleveId || s.compId || ""}` : ui.onglet;
}
function htmlVue() {
  // DC-36 : un appareil neuf hors ligne dit que la classe viendra au retour du réseau.
  if (!ui.pret) return `<div class="vue"><p class="chargement">${esc(donnees ? texteAvantClasse(etatLiaison()) : "Chargement…")}</p></div>`;
  if (!state.classe.niveaux && ui.onglet !== "reglages") return vueChoixNiveaux();
  let s = ui.sous[ui.onglet];
  if (s && s.type === "fiche" && !state.eleves.some(e => e.id === s.eleveId)) s = ui.sous[ui.onglet] = null;
  if (s && s.type === "evaluer" && !CAT.comps.has(s.compId)) s = ui.sous[ui.onglet] = null;
  CAT = catalogueDe(niveauEcran());
  // DC-27, DC-51 : sans le programme de son niveau, aucun écran qui en dépend ; la liste des élèves et Réglages restent ouverts.
  const ficheAClasser = s && s.type === "fiche" && !(state.eleves.find(e => e.id === s.eleveId) || {}).niveau;
  if (CAT.erreur && ui.onglet !== "reglages" && !ficheAClasser && !(ui.onglet === "eleves" && !s)) {
    return `<div class="vue"><div class="vide liste-blanche"><p>${esc(CAT.erreur)}</p>
      <button class="bouton" data-action="recharger">Recharger</button></div></div>`;
  }
  if (s && s.type === "fiche") return s.apercu && !ficheAClasser ? vueApercu(s) : vueFiche(s);   // pas d'aperçu vide pour un élève devenu « à classer »
  if (s && s.type === "evaluer") return vueEvaluer(s);
  if (s && s.type === "choisir") return vueChoisir();
  if (ui.onglet === "programme") return vueProgramme();
  if (ui.onglet === "mois") return vueMois();
  if (ui.onglet === "reglages") return vueReglages();
  return vueEleves();
}
function rendre() {
  const nv = state.classe.niveaux;
  if (nv && !nv.includes(ui.niveau)) ui.niveau = nv[0];   // choix 34 : le niveau choisi est sorti de la classe
  construireCatalogues();
  CAT = catalogueDe(niveauEcran());
  rendreEntete();
  rendreBandeaux();
  rendreOnglets();
  const main = $("#contenu");
  const ancienne = main.dataset.vue || "";
  if (ancienne) ui.scroll[ancienne] = main.scrollTop;
  const focusPerdu = !document.activeElement || document.activeElement === document.body || !main.contains(document.activeElement);
  const html = htmlVue();
  const cle = cleVue();
  if (ancienne && ancienne !== cle) {
    masquerToast();
    gardes.vueJusqua = performance.now() + 350;   // le doigt est encore sur l'écran : ignorer un 2e toucher
  }
  main.innerHTML = html;
  main.dataset.vue = cle;
  appliquerBarres(main);
  main.scrollTop = ui.scroll[cle] || 0;
  if (ancienne && ancienne !== cle && !focusPerdu) {
    const cible = $("#fiche-titre, #eval-titre", main);
    try { (cible || main).focus({ preventScroll: true }); } catch { /* rien */ }
  }
  if (ui.sous[ui.onglet] && ui.sous[ui.onglet].type === "choisir") majGroupesChoix();
}
function rendreEntete() {
  $("#nom-classe").textContent = state.classe.nom || nomClasseParDefaut(state.classe.niveaux);
  $("#entete-annee").textContent = state.classe.annee || "";
  majEtatSauvegarde();
}
function rendreOnglets() {
  const nav = $("#onglets");
  if (!nav.children.length) {
    nav.innerHTML = ONGLETS.map(o => `<a href="#${o.id}" data-action="onglet" data-onglet="${o.id}">${ICONES[o.id]}<span>${o.libelle}</span></a>`).join("");
  }
  $$("a", nav).forEach(a => { if (a.dataset.onglet === ui.onglet) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}
function bandeau(classe, texte, actions = "") {
  return `<div class="bandeau ${classe}" role="status"><p>${texte}</p>${actions ? `<div class="bandeau-actions">${actions}</div>` : ""}</div>`;
}

/* Mise à jour légère après un changement de niveau (le <select> reste en place) */
function majApresNiveau(sel) {
  const wrap = sel.closest(".niv");
  if (wrap) wrap.dataset.n = sel.value;
  const ev = evalDe(sel.dataset.eleve, sel.dataset.comp);
  const date = document.getElementById("date-" + sel.id);
  const s = ui.sous[ui.onglet];
  if (date) date.textContent = s && s.type === "evaluer" ? (ev && ev.d ? dateCourte(ev.d) : "") : texteDate(ev);
  if (s && s.type === "fiche") {
    const r = $("#fiche-resume");
    if (r) { r.innerHTML = resumeFiche(s.eleveId); appliquerBarres(r); }
    const comps = compsFiltre(ui.filtreFiche);
    $$("[data-compte-domaine]").forEach(x => {
      const d = CAT.domaines.find(dd => dd.id === x.dataset.compteDomaine);
      if (d) x.textContent = compteDomaineFiche(s.eleveId, d, comps);
    });
    const txt = document.getElementById("txt-" + sel.id);
    if (txt) txt.innerHTML = `<p>${esc((CAT.comps.get(sel.dataset.comp) || {}).libelle || "")}</p>${historiqueHTML(ev)}`;
  }
  if (s && s.type === "evaluer") {
    const r = $("#eval-resume");
    if (r) { r.innerHTML = resumeEval(s.compId); appliquerBarres(r); }
  }
}

/* =====================================================================
   Feuilles, confirmations, toast
   ===================================================================== */
function teteFeuille(titreHTML, surHTML = "") {
  return `<div class="feuille-tete"><div class="feuille-titres">${surHTML}<h2 id="feuille-titre" tabindex="-1" autofocus>${titreHTML}</h2></div>
    <button class="icone-bouton" data-action="fermer-feuille" aria-label="Fermer">${ICONES.croix}</button></div>`;
}
function ouvrirFeuille(html, apresFermeture = null) {
  const f = $("#feuille");
  masquerToast();
  f.innerHTML = `<div class="feuille-corps">${html}</div>`;
  ui.apresFermeture = apresFermeture;
  if (!f.open) {
    try { f.showModal(); } catch { f.setAttribute("open", ""); }
    historique.ecrire("pushState", "feuille");
  }
  f.scrollTop = 0;
}
function fermerFeuille() {
  const f = $("#feuille");
  if (f.open) { try { f.close(); } catch { f.removeAttribute("open"); } }
}
// ANO-1 : réponse prise au clic ; l'événement « close » (Échap, arrêt des écrans) ne sert qu'à répondre « non ».
const guichetConfirmation = creerGuichet();
function confirmer({ titre, texte = "", ok = "Confirmer", danger = false }) {
  return new Promise(resolve => {
    const d = $("#confirmation");
    const repondre = guichetConfirmation.ouvrir(oui => {
      d.removeEventListener("click", clic);
      d.removeEventListener("close", surFermeture);
      if (d.open) d.close();
      d.innerHTML = "";
      resolve(oui);
    });
    d.innerHTML = `<div class="confirm-corps">
      <h2 id="confirm-titre">${esc(titre)}</h2>${texte ? `<p>${esc(texte)}</p>` : ""}
      <div class="confirm-actions">
        <button type="button" class="bouton secondaire" data-reponse="non">Annuler</button>
        <button type="button" class="bouton ${danger ? "danger-plein" : ""}" data-reponse="oui">${esc(ok)}</button>
      </div></div>`;
    function clic(e) {
      const b = e.target.closest("[data-reponse]");
      if (b) repondre(b.dataset.reponse === "oui");
      else if (e.target === d) repondre(false);
    }
    // Un « close » en retard d'une fenêtre déjà répondue ne ferme pas celle-ci, rouverte entre-temps.
    function surFermeture() { if (!d.open) repondre(false); }
    d.addEventListener("click", clic);
    d.addEventListener("close", surFermeture);
    try { d.showModal(); } catch { d.setAttribute("open", ""); }
    const annuler = d.querySelector('[data-reponse="non"]');
    if (annuler) annuler.focus();
  });
}
let minuteurToast = 0;
let jetonToast = 0;
/* toast(message) ou toast(message, { action: "Annuler", surAction: fn }).
   Une feuille ouverte affiche le message chez elle (sinon il serait sous le voile). */
function toast(msg, opts = {}) {
  const ouverte = [$("#confirmation"), $("#feuille")].find(d => d.open);
  if (ouverte && !opts.action) {
    let m = ouverte.querySelector(".feuille-message");
    if (!m) { m = document.createElement("p"); m.className = "feuille-message"; m.setAttribute("role", "status"); (ouverte.querySelector(".feuille-corps, .confirm-corps") || ouverte).appendChild(m); }
    m.textContent = msg;
    return;
  }
  const t = $("#toast");
  const jeton = ++jetonToast;
  t.textContent = "";
  const p = document.createElement("span");
  p.textContent = msg;
  t.appendChild(p);
  if (opts.action) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = opts.action;
    b.addEventListener("click", e => {
      e.stopPropagation();
      if (jeton !== jetonToast) return;
      masquerToast();
      opts.surAction();
    }, { once: true });
    t.appendChild(b);
  }
  t.classList.add("visible");
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => { if (jeton === jetonToast) masquerToast(); }, opts.action ? 7000 : 3200);
}
function masquerToast() {
  clearTimeout(minuteurToast);
  jetonToast++;
  const t = $("#toast");
  if (t.classList.contains("visible")) { t.classList.remove("visible"); t.textContent = ""; }
}

/* ---------- Élèves ---------- */
function lirePrenoms(t) {
  let lignes = String(t || "").split(/\r?\n/);
  if (lignes.filter(l => l.trim()).length === 1 && /[,;]/.test(t)) lignes = String(t).split(/[,;]/);
  return lignes.map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean).map(l => l.slice(0, 60));
}
function ouvrirAjoutEleves() {
  ui.ajoutNiveau = ui.niveau;
  ouvrirFeuille(`${teteFeuille("Ajouter des élèves")}
    <label class="champ-label" for="ajout-prenoms">Un prénom par ligne</label>
    <p class="aide">Tu peux coller directement la liste de ta classe.</p>
    <textarea id="ajout-prenoms" class="champ" rows="8" autocapitalize="words" autocomplete="off" spellcheck="false" placeholder="Léa&#10;Noah&#10;Inès"></textarea>
    ${plusieursNiveaux() ? `<p class="champ-label" id="ajout-niveau-titre">Niveau de ces élèves</p>
    <div class="segments${state.classe.niveaux.length === 2 ? " deux" : ""}" role="group" aria-labelledby="ajout-niveau-titre">${state.classe.niveaux.map(n => `<button data-action="ajout-niveau" data-n="${esc(n)}" aria-pressed="${n === ui.ajoutNiveau}">${esc(libelleNiveauClasse(n))}</button>`).join("")}</div>` : ""}
    <p id="ajout-doublons" class="avertissement" role="status"></p>
    <p id="ajout-erreur" class="avertissement" role="alert"></p>
    <button class="bouton large" id="ajout-bouton" data-action="ajout-valider" disabled>Ajouter</button>`);
  setTimeout(() => { const t = $("#ajout-prenoms"); if (t) t.focus(); }, 60);
}
function majBoutonAjout() {
  const noms = lirePrenoms($("#ajout-prenoms").value);
  const n = noms.length;
  const b = $("#ajout-bouton");
  b.disabled = !n;
  b.textContent = n ? `Ajouter ${pluriel(n, "élève", "élèves")}` : "Ajouter";
  // Prénoms en double (dans la liste collée ou déjà dans la classe)
  const err = $("#ajout-erreur");
  if (err) err.textContent = "";
  const cle = p => sansAccents(p).replace(/\s+/g, " ");
  const existants = new Set(state.eleves.map(e => cle(e.prenom)));
  const vus = new Set(), doublons = [];
  for (const p of noms) {
    const k = cle(p);
    if ((existants.has(k) || vus.has(k)) && !doublons.includes(p)) doublons.push(p);
    vus.add(k);
  }
  const z = $("#ajout-doublons");
  if (!doublons.length) { z.textContent = ""; return; }
  const liste = doublons.slice(0, 4).map(p => `« ${p} »`).join(", ") + (doublons.length > 4 ? "…" : "");
  z.textContent = `${liste} ${doublons.length > 1 ? "existent" : "existe"} déjà. Ajoute l'initiale du nom pour les distinguer (ex. « ${doublons[0]} B. »).`;
}
function ouvrirMenuEleve(id) {
  const i = state.eleves.findIndex(e => e.id === id);
  if (i < 0) return;
  const el = state.eleves[i];
  ouvrirFeuille(`${teteFeuille(`<span class="cursive-titre">${esc(el.prenom)}</span>`)}
    <label class="champ-label" for="renommer-prenom">Prénom</label>
    <div class="ligne-champ"><input id="renommer-prenom" class="champ" type="text" value="${esc(el.prenom)}" maxlength="40" autocomplete="off" autocapitalize="words" enterkeyhint="done">
      <button class="bouton" data-action="renommer-valider" data-id="${esc(id)}">Renommer</button></div>
    <p id="renommer-erreur" class="avertissement" role="alert"></p>
    ${plusieursNiveaux() && el.niveau ? `<hr class="filet">
    <p class="champ-label">Changer de niveau (${esc(el.niveau)} aujourd'hui)</p>
    <div class="ligne-boutons">${state.classe.niveaux.filter(n => n !== el.niveau).map(n => `<button class="bouton secondaire" data-action="changer-niveau" data-id="${esc(id)}" data-n="${esc(n)}">${esc(libelleNiveauClasse(n))}</button>`).join("")}</div>` : ""}
    <hr class="filet">
    <button class="bouton danger large" data-action="eleve-supprimer" data-id="${esc(id)}">Supprimer ${esc(el.prenom)}</button>`);
}

/* ---------- Compétences ---------- */
function ouvrirFicheComp(id) {
  const c = CAT.comps.get(id);
  if (!c) return;
  const mois = moisDe(id);
  const exempleOuvert = !!($("#comp-exemple") && !$("#comp-exemple").hidden && $("#feuille").open);
  let noteMois = "";
  if (!c.perso && c.periodes && c.periodes.length) {
    const choix = aUnChoix(id);
    noteMois = `<p class="aide">${choix ? "Tu as changé les mois. " : ""}Dans le programme : ${esc(textePeriodes(c.periodes))}.${choix ? ` <button class="bouton-texte" data-action="mois-defaut" data-id="${esc(id)}">${toutelAnnee(c) ? "Retirer des mois" : "Remettre ses mois"}</button>` : ""}</p>`;
  }
  ouvrirFeuille(`${teteFeuille(esc(c.court), `<p class="feuille-sur dc${c.domaine.couleur}"><span class="pastille-domaine"></span>${esc(c.domaine.court)}${c.perso ? ` <span class="tag-perso">Perso</span>` : ""}${c.modifiee ? ` <span class="tag-perso">Modifiée</span>` : ""}</p>`)}
    ${c.libelle !== c.court ? `<p class="texte-officiel">${esc(c.libelle)}</p>` : ""}
    ${c.sous.nom && c.sous.id !== "__perso" ? `<p class="aide">${esc(c.sous.nom)}</p>` : ""}
    ${c.exemple ? `<button class="bouton-texte replis" data-action="deplier" aria-expanded="${exempleOuvert}" aria-controls="comp-exemple">Exemple d'activité${ICONES.bas}</button>
    <p id="comp-exemple" class="texte-officiel exemple"${exempleOuvert ? "" : " hidden"}>${esc(c.exemple)}</p>` : ""}
    <p class="champ-label" id="comp-mois-titre">Mois où tu la travailles</p>
    <div class="puces-mois" role="group" aria-labelledby="comp-mois-titre">${MOIS.map(m => `<button class="mois-puce" data-action="basculer-mois" data-id="${esc(id)}" data-mois="${m.n}" aria-pressed="${mois.includes(m.n)}" aria-label="${majuscule(m.long)}">${m.court}</button>`).join("")}</div>
    ${noteMois}
    ${elevesEcran().length
      ? `<button class="bouton large" data-action="evaluer-comp" data-id="${esc(id)}">Évaluer la classe sur cette compétence</button>`
      : `<button class="bouton large" disabled>Évaluer la classe sur cette compétence</button><p class="aide">${state.eleves.length ? `Aucun élève en ${esc(libelleNiveauClasse(niveauEcran()))}.` : "Ajoute d'abord tes élèves dans l'onglet Élèves."}</p>`}
    <div class="ligne-boutons" style="margin-top:12px">
      ${c.perso
        ? `<button class="bouton secondaire" data-action="modifier-perso" data-id="${esc(id)}">Modifier</button>
      <button class="bouton danger" data-action="supprimer-perso" data-id="${esc(id)}">Supprimer</button>`
        : `<button class="bouton secondaire" data-action="modifier-comp" data-id="${esc(id)}">Modifier le texte</button>
      <button class="bouton secondaire" data-action="masquer-comp" data-id="${esc(id)}">Masquer</button>`}
    </div>`);
}
/* Modifier le libellé ou l'exemple d'une compétence du programme par défaut */
function ouvrirFormComp(id) {
  const c = CAT.comps.get(id);
  if (!c || c.perso) return;
  ouvrirFeuille(`${teteFeuille("Modifier la compétence", `<p class="feuille-sur dc${c.domaine.couleur}"><span class="pastille-domaine"></span>${esc(c.domaine.court)}</p>`)}
    <label class="champ-label" for="comp-libelle">Libellé</label>
    <textarea id="comp-libelle" class="champ" rows="3" maxlength="400" data-id="${esc(id)}">${esc(c.libelle)}</textarea>
    <label class="champ-label" for="comp-exemple-champ">Exemple d'activité <span class="facultatif">(facultatif)</span></label>
    <textarea id="comp-exemple-champ" class="champ" rows="5" maxlength="1500">${esc(c.exemple)}</textarea>
    <p id="comp-erreur" class="erreur" role="alert"></p>
    <button class="bouton large" data-action="comp-enregistrer">Enregistrer</button>
    ${c.modifiee ? `<button class="bouton secondaire large" style="margin-top:10px" data-action="comp-texte-origine" data-id="${esc(id)}">Revenir au texte du programme</button>` : ""}`);
}
function enregistrerComp() {
  const champ = $("#comp-libelle");
  const id = champ && champ.dataset.id;
  const c = id && CAT.comps.get(id);
  if (!c) return;
  const libelle = champ.value.replace(/\s+/g, " ").trim();
  const exemple = $("#comp-exemple-champ").value.replace(/[ \t]+/g, " ").trim();
  if (!libelle) { $("#comp-erreur").textContent = "Écris le libellé de la compétence."; champ.focus(); return; }
  const m = {};
  if (libelle !== c.origine.libelle) m.libelle = libelle;
  if (exemple !== c.origine.exemple) m.exemple = exemple;
  if (Object.keys(m).length) state.modifs[id] = m; else delete state.modifs[id];
  enregistrer();
  fermerFeuille();
  rendre();
  toast("Compétence modifiée.");
}
function masquerComp(id) {
  if (!CAT.comps.has(id) || state.masquees.includes(id)) return;
  state.masquees = [...state.masquees, id];
  for (const k of Object.keys(ui.sous)) if (ui.sous[k] && ui.sous[k].compId === id) ui.sous[k] = null;
  enregistrer();
  fermerFeuille();
  rendre();
  toast("Compétence masquée.", {
    action: "Annuler",
    surAction: () => { state.masquees = state.masquees.filter(x => x !== id); enregistrer(); rendre(); },
  });
}
async function retablir(quoi) {
  const textes = {
    mois: { titre: "Remettre les mois du programme ?", texte: "Les compétences du programme reprennent les mois de leur période. Tes compétences personnalisées gardent leurs mois.", ok: "Remettre les mois" },
    textes: { titre: "Remettre les textes du programme ?", texte: "Tes libellés et exemples modifiés seront remplacés par ceux du programme.", ok: "Remettre les textes" },
    masquees: { titre: "Réafficher les compétences masquées ?", texte: "Toutes les compétences masquées reviennent dans le programme.", ok: "Réafficher" },
  }[quoi];
  if (!(await confirmer({ ...textes, texte: textes.texte + (plusieursNiveaux() ? " Cela vaut pour tous les niveaux de la classe." : "") }))) return;
  if (quoi === "mois") for (const id of Object.keys(state.planning)) if (!state.persos.some(p => p.id === id)) delete state.planning[id];
  if (quoi === "textes") state.modifs = {};
  if (quoi === "masquees") state.masquees = [];
  enregistrer();
  rendre();
  toast("C'est fait.");
}
function optionsSousDomaines(domId, choisi) {
  const d = CAT.tousDomaines.find(x => x.id === domId);
  const sous = d ? d.sous.filter(s => s.id !== "__perso" && s.nom) : [];
  return `<option value="">Aucun</option>${sous.map(s => `<option value="${esc(s.id)}"${s.id === choisi ? " selected" : ""}>${esc(s.nom)}</option>`).join("")}`;
}
function ouvrirFormPerso(id) {
  const p = id ? state.persos.find(x => x.id === id) : null;
  let domaines = CAT.tousDomaines.filter(d => d.id !== "__autres");
  if (!domaines.length) domaines = [{ id: "__autres", nom: "Autres compétences", sous: [] }];
  const domId = p && domaines.some(d => d.id === p.domaineId) ? p.domaineId : domaines[0].id;
  ui.formPerso = { id: p ? p.id : null, mois: new Set(p ? moisDe(p.id) : [ui.mois]) };
  ouvrirFeuille(`${teteFeuille(p ? "Modifier la compétence" : "Compétence personnalisée")}
    <label class="champ-label" for="perso-domaine">Domaine</label>
    <select id="perso-domaine" class="champ">${domaines.map(d => `<option value="${esc(d.id)}"${d.id === domId ? " selected" : ""}>${esc(d.nom)}</option>`).join("")}</select>
    <label class="champ-label" for="perso-sous-domaine">Sous-domaine <span class="facultatif">(facultatif)</span></label>
    <select id="perso-sous-domaine" class="champ">${optionsSousDomaines(domId, p ? p.sousDomaineId : null)}</select>
    <label class="champ-label" for="perso-libelle">Libellé</label>
    <textarea id="perso-libelle" class="champ" rows="3" maxlength="400" placeholder="Ex. : Ranger son matériel sans qu'on le lui rappelle">${esc(p ? p.libelle : "")}</textarea>
    <label class="champ-label" for="perso-exemple">Exemple d'activité <span class="facultatif">(facultatif)</span></label>
    <textarea id="perso-exemple" class="champ" rows="3" maxlength="1500">${esc(p ? p.exemple || "" : "")}</textarea>
    <p class="champ-label" id="perso-mois-titre">Mois où tu la travailles</p>
    <div class="puces-mois" role="group" aria-labelledby="perso-mois-titre">${MOIS.map(m => `<button class="mois-puce" data-action="perso-mois" data-mois="${m.n}" aria-pressed="${ui.formPerso.mois.has(m.n)}" aria-label="${majuscule(m.long)}">${m.court}</button>`).join("")}</div>
    <p id="perso-erreur" class="erreur" role="alert"></p>
    <button class="bouton large" data-action="perso-enregistrer">${p ? "Enregistrer les modifications" : "Ajouter la compétence"}</button>`);
}
function enregistrerPerso() {
  const libelle = $("#perso-libelle").value.replace(/\s+/g, " ").trim();
  if (!libelle) { $("#perso-erreur").textContent = "Écris le libellé de la compétence."; $("#perso-libelle").focus(); return; }
  const domaineId = $("#perso-domaine").value;
  const sousDomaineId = $("#perso-sous-domaine").value || null;
  const f = ui.formPerso;
  const exemple = $("#perso-exemple").value.replace(/[ \t]+/g, " ").trim();
  let p = f.id ? state.persos.find(x => x.id === f.id) : null;
  if (p) Object.assign(p, { domaineId, sousDomaineId, libelle, court: couper(libelle), exemple });
  else {
    p = { id: nouvelId(prefixePerso(ui.niveau)), domaineId, sousDomaineId, libelle, court: couper(libelle), exemple, niveau: ui.niveau };
    state.persos.push(p);
  }
  fixerMois(p.id, [...f.mois]);
  enregistrer();
  const nouveau = !f.id;
  ui.formPerso = null;
  fermerFeuille();
  if (domaineId) ui.progOuverts.add(domaineId);
  rendre();
  toast(nouveau ? "Compétence ajoutée." : "Compétence modifiée.");
}
async function supprimerPerso(id) {
  const p = state.persos.find(x => x.id === id);
  if (!p) return;
  const touches = state.eleves.filter(e => state.evals[e.id] && state.evals[e.id][id]);
  const ok = await confirmer({
    titre: "Supprimer cette compétence ?",
    texte: touches.length ? `Les niveaux notés pour ${pluriel(touches.length, "élève", "élèves")} seront effacés aussi.` : "Elle disparaîtra du programme et du planning.",
    ok: "Supprimer", danger: true,
  });
  if (!ok) return;
  state.persos = state.persos.filter(x => x.id !== id);
  delete state.planning[id];
  touches.forEach(e => { delete state.evals[e.id][id]; });
  enregistrer();
  for (const k of Object.keys(ui.sous)) if (ui.sous[k] && ui.sous[k].compId === id) ui.sous[k] = null;
  fermerFeuille();
  rendre();
  toast("Compétence supprimée.");
}

/* ---------- Sauvegarde : export, copie, import, effacement ---------- */
function telecharger(json, nom) {
  try {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = nom; a.rel = "noopener"; a.hidden = true;
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 5000);
    return true;
  } catch { return false; }
}
/* ---------- Fiche d'un enfant à imprimer : aperçu dans l'appli (Imprimer) ou page HTML autonome (Télécharger) ---------- */
const COULEURS_PROFIL = {
  "pas-acquis": ["#FCE3E4", "#9E1C28"], entrainement: ["#FDE7D2", "#8A3F06"], mieux: ["#E7DFFA", "#4A229C"],
  "quelques-erreurs": ["#FAEFC2", "#6B4F00"], acquis: ["#DAF0E1", "#145F36"], "": ["#EEF0F4", "#4A5163"],
};
// Styles de la fiche, tous sous .profil : les mêmes dans l'aperçu de l'appli et dans le fichier téléchargé.
const PROFIL_CSS = `.profil{font-family:var(--police-texte,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);color:#1d2433;background:#fff;line-height:1.4;font-size:15px}
.profil h1{margin:0;font-size:28px;line-height:1.2}
.profil .p-sous-titre{color:#5a6275;margin:4px 0 16px}
.profil .p-resume{padding:12px 14px;border:1px solid #dde1ea;border-radius:12px;margin-bottom:8px}
.profil .p-resume p{margin:0 0 8px}
.profil .p-note{font-size:13px;color:#5a6275;margin:8px 0 0}
.profil .p-niv{display:inline-block;padding:2px 10px;border-radius:999px;font-size:13px;font-weight:700;white-space:nowrap}
.profil h2{font-size:18px;margin:26px 0 8px;break-after:avoid;page-break-after:avoid}
.profil h2 small{font-weight:400;color:#5a6275;font-size:14px}
.profil table{width:100%;border-collapse:collapse;font-size:14px}
.profil th,.profil td{text-align:left;padding:7px 6px;border-bottom:1px solid #e6e9f0;vertical-align:top}
.profil thead th{font-size:12px;color:#5a6275;font-weight:600}
.profil tr.p-sous th{background:#f5f6fa;font-size:13px}
.profil td.p-niveau,.profil td.p-date{white-space:nowrap;width:1%}
.profil .p-date{color:#5a6275}
.profil .p-avant{font-size:12px;color:#5a6275;margin-top:2px}
.profil tr{break-inside:avoid;page-break-inside:avoid}
.profil .p-pied{font-size:13px;color:#5a6275;margin-top:24px}
.profil,.profil *{-webkit-print-color-adjust:exact;print-color-adjust:exact}`;
function profilCorps(eid) {
  const el = state.eleves.find(e => e.id === eid);
  return el && el.niveau ? avecCatalogue(el.niveau, () => profilCorpsNiveau(el)) : "";
}
function profilCorpsNiveau(el) {
  const eid = el.id;
  const evals = state.evals[eid] || {};
  const tous = [...CAT.liste, ...CAT.masquees];
  const evaluees = tous.filter(c => evals[c.id] && evals[c.id].n);
  const r = repartition(evaluees.map(c => evals[c.id].n));
  const restantes = compsFiltre("jusque").filter(c => !niveauDe(eid, c.id)).length;
  const pastille = n => { const [f, t] = COULEURS_PROFIL[n] || COULEURS_PROFIL[""]; return `<span class="p-niv" style="background:${f};color:${t}">${esc(LIBELLE_NIVEAU[n] || "Non évalué")}</span>`; };
  let corps = "";
  for (const d of CAT.tousDomaines) {
    const lignes = [];
    for (const sd of d.sous) {
      const cs = evaluees.filter(c => c.sous === sd);
      if (!cs.length) continue;
      if (sd.nom) lignes.push(`<tr class="p-sous"><th colspan="3">${esc(sd.nom)}</th></tr>`);
      for (const c of cs) {
        const ev = evals[c.id];
        const avant = Array.isArray(ev.h) && ev.h.length ? `<div class="p-avant">Avant : ${ev.h.map(x => `${esc(LIBELLE_NIVEAU[x.n] || "Non évalué")}${x.d ? ` (${esc(dateCourte(x.d))})` : ""}`).join(", ")}</div>` : "";
        lignes.push(`<tr><td>${esc(c.libelle)}${avant}</td><td class="p-niveau">${pastille(ev.n)}</td><td class="p-date">${ev.d ? esc(dateCourte(ev.d)) : ""}</td></tr>`);
      }
    }
    if (!lignes.length) continue;
    const nd = evaluees.filter(c => c.domaine === d), ad = nd.filter(c => evals[c.id].n === "acquis").length;
    corps += `<section><h2>${esc(d.nom)} <small>${ad}/${nd.length} ${ad > 1 ? "acquises" : "acquise"}</small></h2>
<table><thead><tr><th>Compétence</th><th>Niveau</th><th>Le</th></tr></thead><tbody>${lignes.join("")}</tbody></table></section>
`;
  }
  if (!corps) corps = `<p>Aucune compétence évaluée pour l'instant.</p>`;
  const legende = NIVEAUX.slice(1).map(n => `${pastille(n.id)} ${r[n.id] || 0}`).join(" &nbsp; ");
  const aide = NIVEAUX.filter(n => n.aide).map(n => `<p class="p-note"><strong>${esc(n.libelle)}</strong> : ${esc(n.aide)}.</p>`).join("");
  const classe = [state.classe.nom || nomClasseParDefaut(state.classe.niveaux), state.classe.annee].filter(Boolean).join(" · ");
  const le = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const a = r.acquis || 0;
  return `<h1>${esc(el.prenom)}</h1>
<p class="p-sous-titre">${esc(classe)}${classe ? " · " : ""}fiche au ${esc(le)}</p>
<div class="p-resume"><p><strong>${a}</strong> ${a > 1 ? "acquises" : "acquise"} sur <strong>${evaluees.length}</strong> ${evaluees.length > 1 ? "compétences évaluées" : "compétence évaluée"}${restantes ? `, et ${restantes} ${restantes > 1 ? "compétences programmées" : "compétence programmée"} jusqu'en ${esc(infoMois(ui.mois).long)} pas encore ${restantes > 1 ? "évaluées" : "évaluée"}` : ""}.</p>${legende}${aide}</div>
${corps}
<p class="p-pied">Fiche faite avec Skools.</p>`;
}
// Page HTML autonome : s'ouvre dans n'importe quel navigateur, prête à imprimer.
function profilHTML(eid) {
  const el = state.eleves.find(e => e.id === eid);
  if (!el) return "";
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fiche de ${esc(el.prenom)}</title>
<style>
body{margin:0 auto;max-width:900px;padding:24px 16px;background:#fff}
@page{margin:12mm}
@media print{body{padding:0;max-width:none}}
${PROFIL_CSS}
</style></head><body>
<article class="profil">
${profilCorps(eid)}
</article>
</body></html>`;
}
function nomFichierProfil(prenom) {
  const base = String(prenom || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "eleve";
  return `fiche-${base}-${aujourdhui()}.html`;
}
// Aperçu : une sous-vue « fiche » marquée apercu, avec sa propre entrée d'historique (le bouton Retour revient à la fiche).
function vueApercu(s) {
  const el = state.eleves.find(e => e.id === s.eleveId);
  return `${barreOutils(`<button class="retour" data-action="fermer-apercu">${ICONES.gauche}<span>Fiche de ${esc(el.prenom)}</span></button>`)}
  <div class="vue sous-outils apercu">
    <style>${PROFIL_CSS}</style>
    <div class="apercu-actions">
      <button class="bouton" data-action="imprimer-profil" data-id="${esc(el.id)}">Imprimer</button>
      <button class="bouton secondaire" data-action="telecharger-profil" data-id="${esc(el.id)}">Télécharger</button>
    </div>
    <p class="aide apercu-aide">Voici la feuille telle qu'elle sera imprimée. Pour un PDF : Imprimer, puis « Enregistrer au format PDF ».</p>
    <article class="profil papier" id="profil-imprimable">${profilCorps(el.id)}</article>
  </div>`;
}
function ouvrirApercu(eid) {
  if (!state.eleves.some(e => e.id === eid)) return;
  ui.sous[ui.onglet] = { type: "fiche", eleveId: eid, apercu: true };
  historique.ecrire("pushState", "sous");
  rendre();
}
function fermerApercu() {
  const s = historique.etat();
  if (s && s.apercu && historique.reculer()) return;   // popstate referme l'aperçu
  const v = ui.sous[ui.onglet];
  if (v) ui.sous[ui.onglet] = { type: "fiche", eleveId: v.eleveId };
  historique.ecrire("replaceState", "sous");
  rendre();
}
// Ouvre la fenêtre d'impression du navigateur ; la feuille CSS « print » ne garde que la fiche.
function imprimerProfil(eid) {
  const el = state.eleves.find(e => e.id === eid);
  const ancienTitre = document.title;
  if (el) document.title = `Fiche de ${el.prenom}`;   // nom proposé pour le PDF
  let ouverte = false;
  const avant = () => { ouverte = true; };
  const apres = () => { document.title = ancienTitre; };
  window.addEventListener("beforeprint", avant, { once: true });
  window.addEventListener("afterprint", apres, { once: true });
  try { window.print(); } catch { /* bloquée ici */ }
  setTimeout(() => {
    window.removeEventListener("beforeprint", avant);
    if (ouverte) return;
    window.removeEventListener("afterprint", apres);
    document.title = ancienTitre;
    toast("L'impression ne s'est pas ouverte ? Touche « Télécharger », puis imprime le fichier.");
  }, 2000);
}
// Enregistre la fiche (fichier .html) sur l'appareil, sans passer par le menu Partager.
function telechargerProfil(eid) {
  const el = state.eleves.find(e => e.id === eid);
  if (!el) return;
  const html = profilHTML(eid), nom = nomFichierProfil(el.prenom);
  try {
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url; a.download = nom; a.rel = "noopener"; a.hidden = true;
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 5000);
    toast(`Fiche téléchargée : ${nom}. Ouvre-la pour l'imprimer.`);
    return;
  } catch { /* plus bas */ }
  toast("Le téléchargement n'est pas possible ici.");
}

/* =====================================================================
   Actions (délégation d'événements)
   ===================================================================== */
/* Historique : routes #onglet uniquement. Ouvrir une sous-vue ou une feuille ajoute une entrée sur le même
   hash, pour que le bouton Retour (Android) la referme au lieu de quitter l'appli. */
const historique = {
  etat() { try { const s = history.state; return s && s.app === "gs" ? s : null; } catch { return null; } },
  ecrire(mode, type) {
    const v = ui.sous[ui.onglet];
    const etat = { app: "gs", onglet: ui.onglet, type, sous: !!v, apercu: !!(v && v.apercu) };
    try { history[mode](etat, "", "#" + ui.onglet); return true; }
    catch { try { if (location.hash !== "#" + ui.onglet) location.hash = ui.onglet; } catch { /* rien */ } return false; }
  },
  reculer() { try { history.back(); return true; } catch { return false; } },
};
function pousserSousVue() {
  const s = historique.etat();
  historique.ecrire(s && s.type === "sous" && s.onglet === ui.onglet ? "replaceState" : "pushState", "sous");
}
function fermerSousVue() {
  const s = historique.etat();
  if (s && s.type === "sous" && s.onglet === ui.onglet && historique.reculer()) return;   // popstate referme
  ui.sous[ui.onglet] = null;
  historique.ecrire("replaceState", "liste");
  rendre();
}
function ouvrirSousVue(sous) {
  ui.sous[ui.onglet] = sous;
  delete ui.scroll[cleVue()];
  const f = $("#feuille");
  if (f.open) {
    // L'entrée de la feuille devient celle de la sous-vue (pas de retour arrière qui la refermerait).
    f.dataset.silencieux = "1";
    fermerFeuille();
    const s = historique.etat();
    historique.ecrire(s && s.type === "feuille" ? "replaceState" : "pushState", "sous");
  } else pousserSousVue();
  rendre();
}
function surPopstate(e) {
  const s = e && e.state && e.state.app === "gs" ? e.state : null;
  const h = (location.hash || "").replace(/^#/, "");
  const valide = ONGLETS.some(o => o.id === h);
  const tab = valide ? h : ui.onglet;
  if (!valide) { historique.ecrire("replaceState", "liste"); return; }   // #/x, #a=b… : on garde l'écran, on corrige l'adresse
  for (const d of [$("#confirmation"), $("#feuille")]) {
    if (d.open) { d.dataset.silencieux = "1"; try { d.close(); } catch { d.removeAttribute("open"); } }
  }
  let change = false;
  if (tab !== ui.onglet) { ui.onglet = tab; change = true; }
  const veutSous = !!(s && s.sous);
  if (!veutSous && ui.sous[tab]) { ui.sous[tab] = null; change = true; }
  else if (veutSous && !ui.sous[tab] && s.type === "sous") { if (historique.reculer()) return; }   // entrée périmée : on la saute
  else if (veutSous && ui.sous[tab] && ui.sous[tab].apercu && !s.apercu) { ui.sous[tab] = { type: "fiche", eleveId: ui.sous[tab].eleveId }; change = true; }   // retour de l'aperçu à la fiche
  if (change) rendre();
}
function allerOnglet(id) {
  if (!ONGLETS.some(o => o.id === id)) id = "eleves";
  if (id === ui.onglet) {
    if (ui.sous[id]) { fermerSousVue(); return; }
    $("#contenu").scrollTop = 0; ui.scroll[id] = 0;
    rendre();
    return;
  }
  ui.onglet = id;
  historique.ecrire("pushState", "liste");
  rendre();
  if (id === "reglages") rafraichirCompte();
}
function ouvrirEvaluation(compId) {
  const liste = ui.onglet === "mois" ? CAT.liste.filter(c => programmeeEn(c.id, ui.mois)).map(c => c.id) : null;
  ouvrirSousVue({ type: "evaluer", compId, liste, niveau: niveauEcran() });
}
function deplacerSous(pas, champ) {
  const s = ui.sous[ui.onglet];
  if (!s) return;
  if (champ === "eleve") {
    const ordre = ordreEleves();
    const i = ordre.findIndex(e => e.id === s.eleveId) + pas;
    if (i < 0 || i >= ordre.length) return;
    ui.sous[ui.onglet] = { type: "fiche", eleveId: ordre[i].id };
  } else {
    const i = (s.liste || []).indexOf(s.compId) + pas;
    if (i < 0 || i >= s.liste.length) return;
    ui.sous[ui.onglet] = { ...s, compId: s.liste[i] };
  }
  delete ui.scroll[cleVue()];
  rendre();
}

const ACTIONS = {
  "onglet": el => allerOnglet(el.dataset.onglet),
  "aller-mois": () => allerOnglet("mois"),
  "aller-programme": () => { fermerFeuille(); ui.sous.programme = null; allerOnglet("programme"); },
  "aller-mois-choisir": () => {
    fermerFeuille();
    if (ui.onglet !== "mois") { ui.sous.mois = null; allerOnglet("mois"); }
    ouvrirSousVue({ type: "choisir" });
  },
  "choisir-comps": () => ouvrirSousVue({ type: "choisir" }),
  "reprendre-mois": el => {
    const de = Number(el.dataset.de), vers = ui.mois;
    const ajoutees = CAT.liste.filter(c => programmeeEn(c.id, de) && !programmeeEn(c.id, vers)).map(c => c.id);
    if (!ajoutees.length) { toast(`Toutes les compétences ${deMois(de)} sont déjà cochées.`); return; }
    ajoutees.forEach(id => planifier(id, vers, true));
    enregistrer();
    rendre();
    const cleEcran = cleVue();
    toast(`${pluriel(ajoutees.length, "compétence reprise", "compétences reprises")} ${deMois(de)}.`, {
      action: "Annuler",
      surAction: () => {
        if (cleVue() !== cleEcran || ui.mois !== vers) return;
        ajoutees.forEach(id => planifier(id, vers, false)); enregistrer(); rendre(); toast("Annulé.");
      },
    });
  },
  "noter": el => {
    const eid = el.dataset.eleve, cid = el.dataset.comp;
    const n = niveauDe(eid, cid) === el.dataset.n ? "" : el.dataset.n;
    if (definirNiveau(eid, cid, n)) { majLigneEval(eid, cid); majResumeEval(cid); }
  },
  "tous-a-ouvrir": el => ouvrirTousA(el.dataset.comp),
  "tous-a": el => appliquerTousA(el.dataset.comp, el.dataset.n),
  "fiche-tout-voir": () => { ui.ficheNonEvaluees = false; rendre(); },
  "ajouter-eleves": () => ouvrirAjoutEleves(),
  "ajout-valider": () => {
    const { prenoms, erreur } = verifierPrenoms($("#ajout-prenoms").value, state.eleves.length); // choix 49
    if (erreur) { $("#ajout-erreur").textContent = erreur; return; }
    if (!prenoms.length) return;
    // Choix 33 : le niveau choisi dans la feuille, ou le seul niveau de la classe ; il s'écrit avec l'élève (DC-48).
    const niveaux = state.classe.niveaux || [];
    const niv = plusieursNiveaux() ? ui.ajoutNiveau : niveaux[0];
    if (!niveaux.includes(niv)) return;
    const nouveaux = prenoms.map(p => ({ id: nouvelId("e_"), prenom: p, niveau: niv, niveauEnLigne: niv }));
    state.eleves.push(...nouveaux);
    enregistrer();
    fermerFeuille();
    rendre();
    toast(`${pluriel(nouveaux.length, "élève ajouté", "élèves ajoutés")}${plusieursNiveaux() ? ` en ${niv}` : ""}.`);
  },
  "ouvrir-eleve": el => ouvrirSousVue({ type: "fiche", eleveId: el.dataset.id }),
  "retour": () => fermerSousVue(),
  "eleve-prec": () => deplacerSous(-1, "eleve"),
  "eleve-suiv": () => deplacerSous(1, "eleve"),
  "comp-prec": () => deplacerSous(-1, "comp"),
  "comp-suiv": () => deplacerSous(1, "comp"),
  "menu-eleve": el => ouvrirMenuEleve(el.dataset.id),
  // Choix 34 : filtre de niveau de Programme et de Mois.
  "filtre-niveau": el => { if ((state.classe.niveaux || []).includes(el.dataset.n)) { ui.niveau = el.dataset.n; rendre(); } },
  // Choix 29 : cocher puis valider les niveaux de la classe.
  "cocher-niveau": el => {
    const n = el.dataset.n;
    if (ui.choixNiveaux.has(n)) ui.choixNiveaux.delete(n); else ui.choixNiveaux.add(n);
    rendre();
  },
  "valider-niveaux": () => {
    if (!ui.choixNiveaux.size || state.classe.niveaux) return;
    appliquerNiveaux(state, [...ui.choixNiveaux]);
    ui.choixNiveaux = new Set();
    enregistrer();
    rendre();
  },
  // Réglages : cocher ajoute un niveau ; décocher le dernier est refusé ; décocher un niveau qui a des élèves demande où les passer (choix 31).
  "basculer-niveau": el => {
    const n = el.dataset.n, niveaux = state.classe.niveaux || [];
    if (!niveaux.includes(n)) {
      const revenus = elevesQuiReviennent(state, n).length;   // choix 39 : ils reviennent sans question, l'écran le dit
      appliquerNiveaux(state, [...niveaux, n]); enregistrer(); rendre();
      toast(`${libelleNiveauClasse(n)} ajoutée à la classe.` + (revenus ? (revenus === 1 ? ` 1 élève y revient.` : ` ${revenus} élèves y reviennent.`) : ""));
      return;
    }
    const r = decocherNiveau(state, n);
    if (r.refus) { toast(r.refus); return; }
    if (!r.eleves.length) {
      appliquerNiveaux(state, r.restants); enregistrer(); rendre();
      toast(`${libelleNiveauClasse(n)} retirée de la classe.`);
      return;
    }
    ouvrirFeuille(`${teteFeuille(`${pluriel(r.eleves.length, "élève est", "élèves sont")} en ${esc(n)}. Vers quel niveau les passer ?`)}
      <p class="aide">Leurs évaluations de ${esc(n)} sont gardées.</p>
      <div class="pile">${r.restants.map(v => `<button class="bouton large" data-action="deplacer-niveau" data-de="${esc(n)}" data-vers="${esc(v)}">${esc(libelleNiveauClasse(v))}</button>`).join("")}
        <button class="bouton secondaire large" data-action="fermer-feuille">Annuler</button></div>`);
  },
  // RD-9 : les élèves déplacés sont ceux du niveau dans l'état au moment du clic.
  "deplacer-niveau": el => {
    const de = el.dataset.de, vers = el.dataset.vers;
    const r = decocherNiveau(state, de);
    if (r.refus || !(state.classe.niveaux || []).includes(de) || !r.restants.includes(vers)) { fermerFeuille(); return; }
    deplacerEtDecocher(state, de, vers);
    enregistrer();
    fermerFeuille();
    rendre();
    toast(`${pluriel(r.eleves.length, "élève passé", "élèves passés")} en ${vers}.`);
  },
  "classer": el => {
    const e = state.eleves.find(x => x.id === el.dataset.id);
    if (!e || !(state.classe.niveaux || []).includes(el.dataset.n)) return;
    classerEleve(state, e.id, el.dataset.n);
    enregistrer();
    rendre();
    toast(`${e.prenom} est en ${el.dataset.n}.`);
  },
  "ajout-niveau": el => {
    ui.ajoutNiveau = el.dataset.n;
    $$('#feuille [data-action="ajout-niveau"]').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.n === ui.ajoutNiveau)));
  },
  // Choix 36 : changer le niveau d'un élève, avec confirmation ; seul son niveau s'écrit (US-6.4).
  "changer-niveau": async el => {
    const e = state.eleves.find(x => x.id === el.dataset.id), n = el.dataset.n;
    if (!e || !e.niveau || !(state.classe.niveaux || []).includes(n) || n === e.niveau) return;
    const de = e.niveau;
    const ok = await confirmer({ titre: `Passer ${e.prenom} en ${n} ?`, texte: `Ses évaluations de ${de} sont gardées.`, ok: "Changer de niveau" });
    if (!ok) return;
    const e2 = state.eleves.find(x => x.id === e.id);
    if (!e2) { fermerFeuille(); return; }
    classerEleve(state, e2.id, n);
    enregistrer();
    fermerFeuille();
    rendre();
    toast(`${e2.prenom} est en ${n}.`);
  },
  "renommer-valider": el => {
    const e = state.eleves.find(x => x.id === el.dataset.id);
    const { prenom: v, erreur } = verifierPrenom($("#renommer-prenom").value.replace(/\s+/g, " "));
    if (!e || erreur) { $("#renommer-erreur").textContent = erreur || ""; $("#renommer-prenom").focus(); return; }
    if (v !== e.prenom) { e.prenom = v; enregistrer(); toast("Prénom modifié."); }
    fermerFeuille();
    rendre();
  },
  "eleve-supprimer": async el => {
    const e = state.eleves.find(x => x.id === el.dataset.id);
    if (!e) return;
    const nb = Object.keys(state.evals[e.id] || {}).length;
    const ok = await confirmer({ titre: `Supprimer ${e.prenom} ?`, texte: nb ? `Ses ${pluriel(nb, "évaluation", "évaluations")} seront effacées aussi.` : "", ok: "Supprimer", danger: true });
    if (!ok) return;
    state.eleves = state.eleves.filter(x => x.id !== e.id);
    delete state.evals[e.id];
    enregistrer();
    fermerFeuille();
    rendre();
    toast(`${e.prenom} a été supprimé·e de la liste.`);
  },
  "filtre-fiche": el => { ui.filtreFiche = el.dataset.f; rendre(); },
  "replier": el => {
    const ouvert = el.getAttribute("aria-expanded") === "true";
    el.setAttribute("aria-expanded", String(!ouvert));
    const corps = document.getElementById(el.getAttribute("aria-controls"));
    const id = el.dataset.id;
    if (corps && !ouvert && corps.dataset.aDessiner) {
      const s = ui.sous[ui.onglet];
      const eleve = s && state.eleves.find(e => e.id === s.eleveId);
      const d = CAT.domaines.find(x => x.id === id);
      if (eleve && d) {
        const visibles = new Set(compsFiltre(ui.filtreFiche).filter(c => !ui.ficheNonEvaluees || !niveauDe(eleve.id, c.id)).map(c => c.id));
        corps.innerHTML = corpsDomaineFiche(eleve, d, visibles);
        delete corps.dataset.aDessiner;
      }
    }
    if (corps) corps.hidden = ouvert;
    if (el.dataset.zone === "fiche") {
      if (ui.filtreFiche === "tout") { if (ouvert) ui.ficheOuvertsTout.delete(id); else ui.ficheOuvertsTout.add(id); }
      else if (ouvert) ui.ficheReplies.add(id); else ui.ficheReplies.delete(id);
    }
    else if (el.dataset.zone === "choix") {
      const tete = el.closest(".choix-tete");
      if (tete) tete.dataset.ouvert = String(!ouvert);
      if (!ui.rechercheChoix.trim()) { if (ouvert) ui.choixOuverts.delete(id); else ui.choixOuverts.add(id); }
    }
    else if (!ui.recherche.trim()) { if (ouvert) ui.progOuverts.delete(id); else ui.progOuverts.add(id); }
  },
  "texte-complet": el => {
    const ouvert = el.getAttribute("aria-expanded") === "true";
    el.setAttribute("aria-expanded", String(!ouvert));
    const t = document.getElementById(el.getAttribute("aria-controls"));
    if (t) t.hidden = ouvert;
    if (ouvert) ui.textesOuverts.delete(el.dataset.comp); else ui.textesOuverts.add(el.dataset.comp);
  },
  "texte-eval": el => {
    const ouvert = el.getAttribute("aria-expanded") === "true";
    el.setAttribute("aria-expanded", String(!ouvert));
    const t = $("#eval-texte");
    if (t) t.hidden = ouvert;
  },
  "eval-legende": el => {
    ui.legendeOuverte = !ui.legendeOuverte;
    el.setAttribute("aria-expanded", String(ui.legendeOuverte));
    const l = $("#eval-legende");
    if (l) l.hidden = !ui.legendeOuverte;
  },
  "ouvrir-comp": el => ouvrirFicheComp(el.dataset.id),
  "deplier": el => {
    const ouvert = el.getAttribute("aria-expanded") === "true";
    el.setAttribute("aria-expanded", String(!ouvert));
    const cible = document.getElementById(el.getAttribute("aria-controls") || "");
    if (cible) cible.hidden = ouvert;
  },
  "mois-defaut": el => {
    const id = el.dataset.id;
    delete state.planning[id];
    enregistrer();
    ouvrirFicheComp(id);
    rendre();
  },
  "modifier-comp": el => ouvrirFormComp(el.dataset.id),
  "comp-enregistrer": () => enregistrerComp(),
  "comp-texte-origine": el => {
    delete state.modifs[el.dataset.id];
    enregistrer();
    fermerFeuille();
    rendre();
    toast("Texte du programme rétabli.");
  },
  "masquer-comp": el => masquerComp(el.dataset.id),
  "reafficher-comp": el => {
    state.masquees = state.masquees.filter(x => x !== el.dataset.id);
    enregistrer();
    rendre();
    toast("Compétence réaffichée.");
  },
  "retablir-mois": () => retablir("mois"),
  "retablir-textes": () => retablir("textes"),
  "retablir-masquees": () => retablir("masquees"),
  "basculer-mois": el => {
    const id = el.dataset.id, m = Number(el.dataset.mois);
    const actuel = moisDe(id);
    fixerMois(id, actuel.includes(m) ? actuel.filter(x => x !== m) : [...actuel, m]);
    enregistrer();
    ouvrirFicheComp(id);
    const b = $(`#feuille [data-action="basculer-mois"][data-mois="${m}"]`);
    if (b) b.focus();
    rendre();
  },
  "evaluer-comp": el => ouvrirEvaluation(el.dataset.id),
  "choisir-mois": el => { ui.mois = Number(el.dataset.mois); masquerToast(); rendre(); },
  "mois-reel": () => { ui.mois = moisParDefaut(); masquerToast(); rendre(); },
  "nouvelle-perso": () => ouvrirFormPerso(null),
  "modifier-perso": el => ouvrirFormPerso(el.dataset.id),
  "supprimer-perso": el => supprimerPerso(el.dataset.id),
  "perso-mois": el => {
    const m = Number(el.dataset.mois), f = ui.formPerso;
    if (!f) return;
    if (f.mois.has(m)) f.mois.delete(m); else f.mois.add(m);
    el.setAttribute("aria-pressed", String(f.mois.has(m)));
  },
  "perso-enregistrer": () => enregistrerPerso(),
  "apercu-profil": el => ouvrirApercu(el.dataset.id),
  "fermer-apercu": () => fermerApercu(),
  "imprimer-profil": el => imprimerProfil(el.dataset.id),
  "telecharger-profil": el => telechargerProfil(el.dataset.id),
  "theme": el => { prefs.theme = el.dataset.theme; sauverPrefs(); appliquerTheme(); rendre(); },
  "deconnexion": () => deconnexionDemandee(),
  "telecharger-donnees": () => telechargerDonnees(),
  "importer-sauvegarde": () => { const i = $("#fichier-sauvegarde"); if (i) { i.value = ""; i.click(); } },
  "renvoyer-mail": async el => {
    if (!compte) return;
    el.disabled = true;
    try { await compte.renvoyer(); toast("Mail envoyé."); } catch (e) { toast(messageErreur(e?.code)); } finally { el.disabled = false; }
  },
  "supprimer-compte": () => ouvrirSuppression(),
  "suppression-valider": () => lancerSuppression(),
  "recharger": () => location.reload(),
  "fermer-feuille": () => fermerFeuille(),
};

function appliquerTheme() {
  const t = prefs.theme;
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  // Couleur de la barre du téléphone : suit le réglage de l'appli (sinon celui du système).
  $$('meta[name="theme-color"]').forEach(m => {
    if (!m.dataset.origine) m.dataset.origine = m.getAttribute("content");
    m.setAttribute("content", t === "light" ? "#FFFFFF" : t === "dark" ? "#1A2040" : m.dataset.origine);
  });
}

function installerEcouteurs() {
  // Choix 52 : au retour depuis la messagerie, Réglages revérifie le mail (DC-65).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ui.onglet === "reglages") rafraichirCompte();
  });
  const bloquerFantome = e => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const d = t.closest("dialog");
    if (d && d.open) return;
    const now = performance.now();
    const bloque = now < gardes.feuilleJusqua
      || (now < gardes.vueJusqua && t.closest("#contenu") && !t.closest(".barre-outils"));
    if (bloque) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }
  };
  ["touchstart", "mousedown", "click"].forEach(type => document.addEventListener(type, bloquerFantome, { capture: true, passive: false }));
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    const fn = ACTIONS[el.dataset.action];
    if (!fn) return;
    if (el.tagName === "A") e.preventDefault();
    const now = performance.now();
    if (el === gardes.dernier && now - gardes.dernierT < 400) return;   // double toucher : on n'agit qu'une fois
    gardes.dernier = el; gardes.dernierT = now;
    fn(el, e);
  });
  document.addEventListener("change", e => {
    const t = e.target;
    if (t.matches('select[data-role="niveau"]')) {
      if (definirNiveau(t.dataset.eleve, t.dataset.comp, t.value)) majApresNiveau(t);
    } else if (t.dataset.role === "choix-comp") {
      if (planifier(t.dataset.id, ui.mois, t.checked)) enregistrer();
      majGroupesChoix();
    } else if (t.dataset.role === "choix-groupe") {
      const cont = document.querySelector(`[data-conteneur="${t.dataset.groupe}"]`);
      let change = false;
      if (cont) cont.querySelectorAll('input[data-role="choix-comp"]').forEach(c => {
        c.checked = t.checked;
        if (planifier(c.dataset.id, ui.mois, t.checked)) change = true;
      });
      if (change) enregistrer();
      majGroupesChoix();
    } else if (t.id === "fiche-non-evaluees") {
      ui.ficheNonEvaluees = t.checked;
      rendre();
    } else if (t.id === "perso-domaine") {
      $("#perso-sous-domaine").innerHTML = optionsSousDomaines(t.value, null);
    } else if (t.id === "reglage-nom" || t.id === "reglage-annee") {
      enregistrer(); // une écriture quand le champ est quitté, pas une par lettre (EG-6)
    } else if (t.id === "fichier-sauvegarde") {
      choisirFichier(t);
    }
  });
  document.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "recherche-programme") {
      ui.recherche = t.value;
      const l = $("#programme-liste");
      if (l) l.innerHTML = listeProgrammeHTML();
    } else if (t.id === "recherche-choix") {
      ui.rechercheChoix = t.value;
      const l = $("#choix-liste");
      if (l) { l.innerHTML = listeChoixHTML(); majGroupesChoix(); }
    } else if (t.id === "reglage-nom") {
      state.classe.nom = t.value.slice(0, 80); rendreEntete();
    } else if (t.id === "reglage-annee") {
      state.classe.annee = t.value.slice(0, 20); rendreEntete();
    } else if (t.id === "ajout-prenoms") {
      majBoutonAjout();
    } else if (t.id === "suppr-mdp") {
      const b = $("#suppr-bouton");
      if (b && !b.dataset.enCours) b.disabled = !t.value;
    } else if (t.id === "perso-libelle") {
      $("#perso-erreur").textContent = "";
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    if (e.target.id === "renommer-prenom") { e.preventDefault(); const b = $('[data-action="renommer-valider"]'); if (b) b.click(); }
    else if (e.target.id === "suppr-mdp") { e.preventDefault(); const b = $("#suppr-bouton"); if (b && !b.disabled) b.click(); }
    else if (e.target.id === "recherche-programme" || e.target.id === "recherche-choix") { e.preventDefault(); e.target.blur(); }
  });
  const f = $("#feuille");
  f.addEventListener("click", e => { if (e.target === f) fermerFeuille(); });
  f.addEventListener("close", () => {
    gardes.feuilleJusqua = performance.now() + 350;
    const cb = ui.apresFermeture; ui.apresFermeture = null; ui.formPerso = null;
    f.innerHTML = "";
    const silencieux = f.dataset.silencieux === "1";
    delete f.dataset.silencieux;
    const s = historique.etat();
    if (!silencieux && s && s.type === "feuille") historique.reculer();
    if (cb) cb();
    reprendreApresSaisie();
  });
  $("#confirmation").addEventListener("close", () => { gardes.feuilleJusqua = performance.now() + 350; delete $("#confirmation").dataset.silencieux; reprendreApresSaisie(); });
  $("#contenu").addEventListener("focusout", () => reprendreApresSaisie());
  window.addEventListener("popstate", surPopstate);
  window.addEventListener("hashchange", () => {
    const id = (location.hash || "").replace(/^#/, "");
    if (ONGLETS.some(o => o.id === id) && id !== ui.onglet) surPopstate({ state: null });
  });
  window.addEventListener("online", () => majEtatSauvegarde());
  window.addEventListener("offline", () => majEtatSauvegarde());
}

/* =====================================================================
   Démarrage
   ===================================================================== */

/* =====================================================================
   Tranche 2 : état, programme et données en ligne (DC-22 à DC-29, DC-33)
   ===================================================================== */
let state = etatDepuisDocs(null, []);
// Ce que la base contient, vu de cet appareil (écritures en attente comprises) : chaque geste s'écrit par différence avec lui.
let base = copie(state);

// Thème : propre à chaque appareil (choix 20), aucune donnée d'élève.
let prefs = { theme: lireTheme() };
function lireTheme() {
  try { const t = localStorage.getItem("skools:theme"); return ["auto", "light", "dark"].includes(t) ? t : "auto"; }
  catch { return "auto"; }
}
function sauverPrefs() {
  try { localStorage.setItem("skools:theme", prefs.theme); } catch { /* navigation privée : thème non gardé */ }
}

// Programmes inventés, un par niveau (DC-27, DC-50) ; les vrais programmes arrivent en tranche 5.
const PROGRAMME_URLS = { PS: "programmes/ps-invente.json", MS: "programmes/ms-invente.json", GS: "programmes/gs-invente.json" };
const PROGRAMME_INTROUVABLE = "Programme introuvable. Recharge la page.";
async function chargerUnProgramme(url) {
  try {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error(`programme : ${r.status}`);
    const brut = await r.json();
    const meta = brut && brut.programme && typeof brut.programme === "object" ? brut.programme : {};
    const domaines = Array.isArray(brut && brut.domaines) ? brut.domaines : [];
    return { meta, domaines, erreur: domaines.length ? "" : PROGRAMME_INTROUVABLE };
  } catch {
    return { meta: {}, domaines: [], erreur: PROGRAMME_INTROUVABLE };
  }
}
// DC-51 : les trois fichiers partent ensemble ; un fichier absent ne gêne que l'écran de son niveau.
async function chargerProgramme() {
  const niveaux = Object.keys(PROGRAMME_URLS);
  const lus = await Promise.all(niveaux.map(n => chargerUnProgramme(PROGRAMME_URLS[n])));
  niveaux.forEach((n, i) => { PROGS[n] = lus[i]; });
}

let donnees = null;          // abonnements et écritures (donnees.js), le temps d'une connexion
let mailConnecte = "";
let compte = null;           // tranche 6 : mail vérifié, réauthentification, suppression (app.js)
let quandDeconnexion = null;
let genEcrans = 0;           // change à chaque arrêt : un résultat d'une session d'écrans passée est ignoré (RD-5)
let docClasse = null, docsEleves = [];
const deuxFaux = () => ({ classe: false, eleves: false });
let recu = deuxFaux();       // un envoi du serveur est arrivé sur chaque abonnement (DC-36)
let repondu = deuxFaux();    // un envoi, du cache ou du serveur, est arrivé sur chaque abonnement
let dernierServeur = deuxFaux(); // le dernier envoi de chaque abonnement vient du serveur (DC-37)
let dejaAJour = false;
let plancher = { classe: 0, eleves: 0 }; // documents marqués en attente d'envoi par Firestore (DC-37)
let marque = false, assurer = "aucune", programmePret = false;
let report = 0;              // écritures des sessions passées pas encore confirmées (DC-37), lu une fois à l'ouverture
let tDebut = 0, tEnLigne = 0, tPremiereAttente = 0, etaitEnLigne = false, nPrecedent = 0, retardAffiche = false;
let minuteurLiaison = 0;
let attente = new Set(), attenteAffichee = "";   // élèves créés ici, pas encore reçus par le serveur (DC-17)
let enVol = 0;               // écritures de cette session, pas encore confirmées par le serveur
let erreurEcriture = "", erreurLecture = "";
let enAttente = false, minuteurAttente = 0;
let ecouteursPoses = false;

const lireStockage = (cle) => { try { return localStorage.getItem(cle); } catch { return null; } };
const ecrireStockage = (cle, v) => { try { localStorage.setItem(cle, v); } catch { /* stockage refusé */ } };
const nAttente = () => compterAttente({ report, promesses: enVol, plancher: plancher.classe + plancher.eleves });
const sauverReport = () => { if (donnees) ecrireStockage(CLES.attente(donnees.uid), String(report + enVol)); };
function etatLiaison() {
  return liaison({
    navigateurEnLigne: navigator.onLine !== false, aJour: dernierServeur.classe && dernierServeur.eleves,
    dejaAJour, depuisMs: performance.now() - tDebut,
  });
}

// Une note : la précédente passe dans l'historique (US-4), écrite seule (evals.<cid>).
function definirNiveau(eid, cid, n) {
  const ev = state.evals[eid] || {};
  const nouvelle = nouvelleEvaluation(ev[cid] || null, n, aujourdhui());
  if (!nouvelle) return false;
  state.evals[eid] = { ...ev, [cid]: nouvelle };
  enregistrer();
  return true;
}

// Appelé après chaque geste qui change l'état : écrit tout de suite ce qui a changé, au plus une écriture par document.
function enregistrer() {
  if (!ui.pret || !donnees) return;
  const ops = ecrituresEntre(base, state);
  base = copie(state);
  if (!ops.length) return;
  const g = genEcrans, d = donnees;
  d.ecrire(ops).forEach((p, i) => {
    enVol++;
    // L'écriture ne compte plus dans N dès sa réponse, avant la recherche de l'élève (DC-40).
    const fin = () => { if (g !== genEcrans) return; enVol--; sauverReport(); majEtatSauvegarde(); };
    p.then(fin, e => { fin(); return apresRefus(ops[i], e, g, d); });
  });
  sauverReport();
  majEtatSauvegarde();
}
// DC-40 : le SDK a déjà annulé la modification sur l'écran ; on dit pourquoi, en français (DC-29).
async function apresRefus(op, e, g, d) {
  if (g !== genEcrans) return;
  let suite = suiteRefus(op);
  if (suite === "demander") {
    const existe = await existeAvecReessais({
      lire: () => d.existeSurServeur(op.id),
      enLigne: () => g === genEcrans && etatLiaison() === "en-ligne",
      attendre: () => new Promise(r => setTimeout(r, 1000)),
    });
    if (g !== genEcrans) return;
    suite = suiteRefus(op, existe);
  }
  if (suite === "supprime-ailleurs") {
    toast("Cet élève a été supprimé sur un autre appareil.");
    enAttente = true; reprendreApresSaisie();   // l'écran reprend l'état du serveur sans attendre la fermeture de la feuille
    return;
  }
  erreurEcriture = messageEcriture(e); rendreBandeaux();
}

// Une feuille ouverte ou un texte en cours de saisie attend : un envoi reçu ne doit pas effacer ce que l'instit tape (DC-24).
function differer() {
  if ([$("#feuille"), $("#confirmation")].some(d => d && d.open)) return true;
  const a = document.activeElement;
  return !!(a && a.matches && a.matches("#contenu input:not([type=checkbox]):not([type=radio]), #contenu textarea"));
}
function reprendreApresSaisie() {
  if (!enAttente) return;
  clearTimeout(minuteurAttente);
  minuteurAttente = setTimeout(() => { if (enAttente) appliquerDocs(); }, 300);
}

function appliquerDocs() {
  if (!ui.pret) {
    // DC-36 : « Chargement… » jusqu'au programme et à la classe, venue du serveur, ou du cache d'un appareil qui l'a déjà reçue.
    if (!peutOuvrir({ programme: programmePret, marque, serveur: recu, repondu, classePresente: docClasse !== null, assurer })) return;
    ui.pret = true;
    state = etatDepuisDocs(docClasse, docsEleves);
    base = copie(state);
    attenteAffichee = cleAttente();
    rendre();
    demanderPersistance();
    return;
  }
  if (differer()) { enAttente = true; return; }
  enAttente = false;
  const nouveau = etatDepuisDocs(docClasse, docsEleves);
  base = copie(nouveau);
  const cle = cleAttente();
  // Le bandeau « classe pas créée » dépend du document de classe, même quand l'état affiché ne change pas.
  if (egal(nouveau, state) && cle === attenteAffichee) { rendreBandeaux(); majEtatSauvegarde(); return; }
  attenteAffichee = cle;
  const s = ui.sous[ui.onglet];
  const ficheSupprimee = s && s.type === "fiche" && !nouveau.eleves.some(e => e.id === s.eleveId);
  state = nouveau;
  rendre();
  if (ficheSupprimee) toast("Cet élève a été supprimé sur un autre appareil.");
}
function surClasse(data, l) {
  docClasse = data;
  apresEnvoi("classe", l);
}
const cleAttente = () => [...attente].sort().join(" ");
function surEleves(liste, l) {
  docsEleves = liste;
  attente = new Set(liste.filter(e => e.enAttente).map(e => e.id));
  apresEnvoi("eleves", l);
}
function apresEnvoi(quoi, l) {
  repondu[quoi] = true;
  dernierServeur[quoi] = l.serveur;
  if (l.serveur) recu[quoi] = true;
  plancher[quoi] = l.attente;
  if (dernierServeur.classe && dernierServeur.eleves) dejaAJour = true;
  // DC-36 (RD-1) : la classe est « reçue sur cet appareil » quand le serveur l'a envoyée, avec la liste des élèves.
  if (!marque && doitMarquer({ serveur: recu, classePresente: docClasse !== null })) {
    marque = true;
    ecrireStockage(CLES.recue(donnees.uid), "1");
  }
  appliquerDocs();
  majEtatSauvegarde();
}
// DC-35 : demander au navigateur de ne pas effacer le cache de lui-même ; il peut refuser sans le dire (choix 28).
function demanderPersistance() {
  try {
    const p = navigator.storage && navigator.storage.persist && navigator.storage.persist();
    if (p && p.catch) p.catch(() => { /* refus : limite du choix 28 */ });
  } catch { /* navigateur sans cette fonction */ }
}
// Choix 24 : prévenir avant de perdre des modifications pas encore en ligne.
async function deconnexionDemandee() {
  if (!quandDeconnexion) return;
  const texte = texteDeconnexion(nAttente());
  if (texte && !(await confirmer({ titre: "Se déconnecter ?", texte, ok: "Se déconnecter quand même", danger: true }))) return;
  if (quandDeconnexion) quandDeconnexion();
}
function surErreurLecture() {
  erreurLecture = "Impossible de lire ta classe. Recharge la page.";
  rendreBandeaux();
}

// US-5.3 (DC-37) : indicateur, bandeau de retard (DC-39) et texte du verrou d'un appareil neuf (DC-36).
function majEtatSauvegarde() {
  const el = $("#etat-sauvegarde");
  if (!el || !donnees) return;
  const l = etatLiaison(), n = nAttente(), maintenant = performance.now();
  if (l === "en-ligne" && !etaitEnLigne) tEnLigne = maintenant;
  etaitEnLigne = l === "en-ligne";
  if (n > 0 && nPrecedent === 0) tPremiereAttente = maintenant;
  nPrecedent = n;
  const { texte, ok } = etatSauvegarde({ pret: ui.pret, liaison: l, n });
  const html = `<span>${esc(texte)}</span>${ok ? ICONES.coche : ""}`;
  if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  el.classList.toggle("ok", ok);
  const retard = ui.pret && envoiRetarde({ liaison: l, n, tEnLigne, tPremiereAttente, maintenant });
  if (retard !== retardAffiche) { retardAffiche = retard; rendreBandeaux(); }
  if (!ui.pret) {
    const p = $("#contenu .chargement");
    const t = texteAvantClasse(l);
    if (p && p.textContent !== t) p.textContent = t;
  }
}
function rendreBandeaux() {
  const b = [];
  if (erreurLecture) b.push(bandeau("attention", esc(erreurLecture), `<button class="bouton-petit" data-action="recharger">Recharger</button>`));
  // DC-11 : le document de classe est créé avant l'ouverture des écrans ; absent du serveur, aucune modification de la classe ne passerait.
  else if (ui.pret && recu.classe && docClasse === null) b.push(bandeau("attention", "Ta classe n'a pas pu être créée. Recharge la page.", `<button class="bouton-petit" data-action="recharger">Recharger</button>`));
  if (erreurEcriture) b.push(bandeau("attention", esc(erreurEcriture), `<button class="bouton-petit" data-action="recharger">Recharger</button>`));
  // DC-39 (choix 26) : Firestore garde les modifications et réessaie ; l'appli ne voit que le retard.
  if (retardAffiche) b.push(bandeau("attention", "Tes modifications attendent sur cet appareil : le service en ligne ne les reçoit pas pour l'instant. Elles partiront seules."));
  const html = b.join("");
  const zone = $("#bandeaux");
  if (zone.dataset.html !== html) { zone.innerHTML = html; zone.dataset.html = html; }
}

/* ---------- Tranche 6 : sauvegarde, import, suppression du compte (DC-60 à DC-65) ---------- */
// La classe telle que l'appareil l'a reçue, même si l'écran attend la fermeture d'une feuille (DC-24).
const etatActuel = () => (ui.pret ? etatDepuisDocs(docClasse, docsEleves) : state);
const elevesAppareil = () => docsEleves.map(e => ({ id: e.id, taille: octets({ prenom: e.prenom, evals: e.evals || {} }) }));
const copierClasse = () => telecharger(JSON.stringify(sauvegardeDepuisEtat(etatActuel(), new Date())), nomSauvegarde(new Date()));
// Choix 45 : hors ligne, le fichier part avec ce que l'appareil a reçu ; la fenêtre le dit.
async function telechargerDonnees() {
  if (!ui.pret) return;
  if (etatLiaison() !== "en-ligne" && !(await confirmer({ titre: "Télécharger tes données ?",
    texte: "Tu es hors ligne : les changements faits sur un autre appareil depuis ta dernière connexion peuvent manquer.", ok: "Télécharger" }))) return;
  const ok = copierClasse();
  if (!$("#feuille").open) toast(ok ? "Sauvegarde téléchargée." : "Le téléchargement n'a pas pu se faire.");
}
// DC-60 : taille contrôlée avant de lire le fichier ; rien n'est écrit tant qu'il n'est pas lu en entier.
async function choisirFichier(input) {
  const f = input.files && input.files[0];
  if (!f || !donnees) return;
  const g = genEcrans;
  const trop = verifierTailleFichier(f.size);
  let lu = trop ? { erreur: trop } : null;
  if (!lu) { try { lu = lireSauvegarde(await f.text()); } catch { lu = { erreur: "Ce fichier n'a pas pu être lu." }; } }
  input.value = "";
  if (g !== genEcrans) return;
  if (lu.erreur) {
    ouvrirFeuille(`${teteFeuille("Importer une sauvegarde")}<p class="avertissement" role="alert">${esc(lu.erreur)}</p>
      <button class="bouton large" data-action="fermer-feuille">Fermer</button>`);
    return;
  }
  const n = etatActuel().eleves.length, m = lu.etat.eleves.length;
  const oui = await confirmer({ titre: "Remplacer ta classe ?", danger: true, ok: "Remplacer",
    texte: `Ta classe actuelle sera supprimée en premier : ${pluriel(n, "élève", "élèves")}, avec leurs évaluations. Le fichier en apporte ${m}. Une copie de ta classe actuelle sera téléchargée avant.` });
  if (oui && g === genEcrans) lancerImport(lu.etat);
}
// DC-61 : la feuille reste ouverte pendant l'import ; l'écran montre la classe importée à sa fermeture.
// m6 : un second import pendant le premier ferait la copie d'une classe à moitié importée.
let importEnCours = false;
async function lancerImport(etat) {
  if (importEnCours) { toast("Un import est déjà en cours."); return; }
  const d = donnees, g = genEcrans;
  ouvrirFeuille(`${teteFeuille("Import de la sauvegarde")}<p id="import-message" role="status">Import en cours… Garde l'appli ouverte.</p>
    <button class="bouton large" data-action="fermer-feuille">Fermer</button>`);
  importEnCours = true;
  // Choix 50 et 51 : importer donne la sauvegarde faite avec la classe lue sur le serveur.
  const copier = sauvegarde => telecharger(JSON.stringify(sauvegarde), nomCopieAvantImport(new Date()));
  const r = await importer(etat, {
    copier, attendreEnvois: () => d.attendreEnvois(), lireServeur: () => d.lireServeur(), elevesAppareil,
    envoyer: ops => d.envoyerLot(ops), nouvelId: () => nouvelId("e_"), borne,
  }).finally(() => { importEnCours = false; });
  if (g !== genEcrans) return;
  const msg = $("#import-message");
  if (msg && $("#feuille").open) msg.textContent = r.message;
  else toast(r.message);
}
function ouvrirSuppression() {
  const e = etatActuel();
  ouvrirFeuille(`${teteFeuille("Supprimer mon compte")}
    <p>Tout sera supprimé : ton compte (mail et mot de passe) et ta classe, ${pluriel(e.eleves.length, "élève", "élèves")} et ${pluriel(compterEvaluations(e), "évaluation", "évaluations")}, sur tous tes appareils. Personne ne pourra les retrouver.</p>
    <p>Ferme Skools sur tes autres appareils avant (voir <a href="donnees.html">Tes données</a>).</p>
    <button class="bouton secondaire large" data-action="telecharger-donnees">Télécharger mes données d'abord</button>
    <label class="champ-label" for="suppr-mdp">Ton mot de passe</label>
    <input id="suppr-mdp" class="champ" type="password" autocomplete="current-password">
    <p id="suppr-message" class="avertissement" role="alert"></p>
    <button class="bouton danger-plein large" id="suppr-bouton" data-action="suppression-valider" disabled>Supprimer définitivement</button>`);
}
// DC-62 : la séquence de logique.js, avec les étapes de l'appli ; au bout, la page se recharge sur l'écran de connexion.
async function lancerSuppression() {
  if (!donnees || !compte) return;
  const d = donnees, c = compte, uid = d.uid, g = genEcrans;
  const b = $("#suppr-bouton"), m = $("#suppr-message"), champ = $("#suppr-mdp");
  if (!b || !champ || !champ.value) return;
  b.disabled = true; b.dataset.enCours = "1"; b.textContent = "Suppression en cours…"; m.textContent = "";
  const r = await supprimerCompte({
    reauthentifier: () => c.reauthentifier(champ.value), attendreEnvois: () => d.attendreEnvois(), lireServeur: () => d.lireServeur(),
    elevesAppareil, envoyer: ops => d.envoyerLot(ops),
    retirerMarque: () => { try { localStorage.removeItem(CLES.recue(uid)); } catch { /* stockage refusé */ } },
    supprimerUtilisateur: () => c.supprimerUtilisateur(),
    effacerAppareil: () => c.effacer("Ton compte et toutes ses données sont supprimés."), borne,
  });
  if (r.ok || g !== genEcrans) return;
  delete b.dataset.enCours; b.textContent = "Supprimer définitivement"; b.disabled = !champ.value;
  if (m.isConnected && $("#feuille").open) m.textContent = r.message;
  else toast(r.message); // m1 : feuille fermée pendant la séquence
}
// DC-65 : emailVerified n'est à jour qu'après reload ; Réglages se redessine si rien n'est en cours de saisie.
function rafraichirCompte() {
  if (!compte) return;
  const g = genEcrans;
  compte.rafraichir().then(change => {
    if (change && g === genEcrans && ui.onglet === "reglages" && !ui.sous.reglages && !differer()) rendre();
  }, () => {});
}

/* ---------- Entrée et sortie, appelées par app.js ---------- */
// marque : la classe a déjà été reçue sur cet appareil ; classeAssuree : création de la classe en cours (DC-36), ou null.
export async function demarrerEcrans({ donnees: d, mail, surDeconnexion, marque: dejaRecue = false, classeAssuree = null, compte: c = null }) {
  arreterEcrans();
  const g = genEcrans;
  donnees = d;
  compte = c;
  mailConnecte = String(mail ?? "");
  quandDeconnexion = surDeconnexion || null;
  marque = !!dejaRecue;
  assurer = classeAssuree ? "en-cours" : "aucune";
  report = lireReport(lireStockage(CLES.attente(d.uid)));
  tDebut = performance.now();
  minuteurLiaison = setInterval(majEtatSauvegarde, 1000);
  if (!ecouteursPoses) { installerEcouteurs(); ecouteursPoses = true; }
  appliquerTheme();
  const h = (location.hash || "").replace(/^#/, "");
  ui.onglet = ONGLETS.some(o => o.id === h) ? h : "eleves";
  historique.ecrire("replaceState", "liste");
  rendreOnglets();
  rendre();
  if (ui.onglet === "reglages") rafraichirCompte();
  // DC-36 (RD-7) : programme, abonnements et création de la classe partent ensemble.
  if (classeAssuree) classeAssuree.then((ok) => { if (g !== genEcrans) return; assurer = ok ? "reussie" : "echouee"; appliquerDocs(); });
  // DC-37 : le report des sessions passées tombe à 0 quand tout ce qui attendait à l'ouverture est arrivé au serveur.
  d.attendreEnvois().then(() => { if (g !== genEcrans) return; report = 0; sauverReport(); majEtatSauvegarde(); }, () => { /* compte changé */ });
  d.suivre({ classe: surClasse, eleves: surEleves, erreur: surErreurLecture });
  await chargerProgramme();
  if (g !== genEcrans) return; // déconnexion pendant le chargement
  programmePret = true;
  appliquerDocs();
}

// Déconnexion (DC-10) : plus d'abonnement, plus rien de la classe en mémoire ni à l'écran.
export function arreterEcrans() {
  genEcrans++;
  if (donnees) donnees.arreter();
  donnees = null;
  compte = null;
  clearTimeout(minuteurAttente);
  clearInterval(minuteurLiaison);
  enAttente = false; enVol = 0; erreurEcriture = ""; erreurLecture = "";
  docClasse = null; docsEleves = []; recu = deuxFaux(); repondu = deuxFaux(); dernierServeur = deuxFaux();
  dejaAJour = false; plancher = { classe: 0, eleves: 0 }; marque = false; assurer = "aucune"; programmePret = false; report = 0;
  tDebut = 0; tEnLigne = 0; tPremiereAttente = 0; etaitEnLigne = false; nPrecedent = 0; retardAffiche = false;
  attente = new Set(); attenteAffichee = "";
  ui.pret = false;
  ui.sous = { eleves: null, programme: null, mois: null, reglages: null };
  ui.scroll = {}; ui.recherche = ""; ui.rechercheChoix = "";
  ui.niveau = null; ui.choixNiveaux = new Set(); ui.ajoutNiveau = null;
  CATS = {}; CAT = CATALOGUE_VIDE;   // DC-10 : les catalogues portent les compétences ajoutées de la classe
  state = etatDepuisDocs(null, []);
  base = copie(state);
  mailConnecte = "";
  // Les feuilles se vident aussi ici : rien de la classe ne doit rester dans la page, même caché (DC-10).
  const f = $("#feuille");
  if (f && f.open) { f.dataset.silencieux = "1"; fermerFeuille(); }
  if (f) f.innerHTML = "";
  const c = $("#confirmation");
  if (c && c.open) { c.dataset.silencieux = "1"; c.close(); }
  if (c) c.innerHTML = "";
  masquerToast();
  const contenu = $("#contenu");
  // « Chargement… » plutôt qu'un écran vide pendant la création de la classe (app.js) ; rien de l'ancienne classe.
  if (contenu) { contenu.innerHTML = htmlVue(); contenu.dataset.vue = ""; }
  const zone = $("#bandeaux");
  if (zone) { zone.innerHTML = ""; zone.dataset.html = ""; }
  for (const id of ["#nom-classe", "#entete-annee"]) { const el = $(id); if (el) el.textContent = ""; }
}
