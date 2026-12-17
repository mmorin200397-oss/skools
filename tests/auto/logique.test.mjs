// Tranche 1 : fonctions pures de la page (sans réseau). DC-12, DC-13, DC-14, DC-17.
import { test } from "node:test";
import assert from "node:assert";
import {
  messageErreur, MESSAGE_PAR_DEFAUT, verifierPrenom, verifierInscription, choisirConfig,
} from "../../docs/js/logique.js";

const DEV = { projectId: "skools-dev-bf09c" };
const REEL = { projectId: "skools-reel" };

test("US-1.3 : mauvais mot de passe et mail inconnu donnent le même message", () => {
  for (const code of ["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password", "auth/invalid-login-credentials"]) {
    assert.strictEqual(messageErreur(code), "Mail ou mot de passe incorrect", code);
  }
});

test("US-1.2 : un mail déjà utilisé est refusé en français", () => {
  assert.match(messageErreur("auth/email-already-in-use"), /déjà utilisé/);
});

test("DC-17 : messages français pour le réseau, les essais répétés, le mail et le mot de passe refusé", () => {
  assert.strictEqual(messageErreur("auth/network-request-failed"), "Pas de connexion internet");
  assert.match(messageErreur("auth/too-many-requests"), /Trop d'essais/);
  assert.match(messageErreur("auth/invalid-email"), /mail/i);
  assert.match(messageErreur("auth/password-does-not-meet-requirements"), /8 caractères/);
  assert.match(messageErreur("auth/weak-password"), /8 caractères/);
});

test("DC-17 : une erreur inconnue donne le message français par défaut, jamais le texte de Firebase", () => {
  assert.strictEqual(messageErreur("auth/quelque-chose-de-nouveau"), MESSAGE_PAR_DEFAUT);
  assert.strictEqual(messageErreur(undefined), MESSAGE_PAR_DEFAUT);
  assert.strictEqual(MESSAGE_PAR_DEFAUT, "Une erreur est survenue, réessaie.");
});

test("US-1.1 : mot de passe de 8 caractères au moins, mail obligatoire", () => {
  assert.strictEqual(verifierInscription("zoe@example.com", "1234567"), "Le mot de passe doit faire 8 caractères au moins.");
  assert.strictEqual(verifierInscription("zoe@example.com", "12345678"), null);
  assert.strictEqual(verifierInscription("  ", "12345678"), "Indique ton adresse mail.");
});

test("US-3.3 : le prénom est obligatoire, sans espaces autour", () => {
  assert.deepStrictEqual(verifierPrenom("  Zoé  "), { prenom: "Zoé", erreur: null });
  assert.strictEqual(verifierPrenom("").erreur, "Indique le prénom de l'élève.");
  assert.strictEqual(verifierPrenom("    ").erreur, "Indique le prénom de l'élève.");
  assert.strictEqual(verifierPrenom(undefined).erreur, "Indique le prénom de l'élève.");
});

test("US-3.3 : 40 caractères au plus, comptés comme la règle de la base (un émoji compte pour deux, constaté le 2026-12-16)", () => {
  assert.strictEqual(verifierPrenom("é".repeat(40)).erreur, null);
  assert.strictEqual(verifierPrenom("é".repeat(41)).erreur, "40 caractères au plus.");
  assert.strictEqual(verifierPrenom("😀".repeat(20)).erreur, null);
  assert.strictEqual(verifierPrenom("😀".repeat(21)).erreur, "40 caractères au plus.");
});

test("DC-14 : le PC, le réseau local et tout autre hôte prennent le projet de dev", () => {
  for (const hote of ["localhost", "127.0.0.1", "192.168.1.20", "exemple.github.io", ""]) {
    assert.strictEqual(choisirConfig(hote, { dev: DEV, reel: REEL, hoteReel: "skools-exemple.github.io" }), DEV, hote);
  }
});

test("DC-14 : seul le nom d'hôte exact du site publié prend le projet réel, s'il est rempli", () => {
  assert.strictEqual(choisirConfig("skools-exemple.github.io", { dev: DEV, reel: REEL, hoteReel: "skools-exemple.github.io" }), REEL);
  assert.strictEqual(choisirConfig("skools-exemple.github.io", { dev: DEV, reel: null, hoteReel: "skools-exemple.github.io" }), DEV);
  assert.strictEqual(choisirConfig("skools-exemple.github.io", { dev: DEV, reel: REEL, hoteReel: null }), DEV);
});

// ---------- Tranche 2 : données en ligne (DC-22, DC-23, DC-26, DC-33) ----------
import { readFileSync } from "node:fs";
import {
  esc, nouvelleEvaluation, etatDepuisDocs, ecrituresEntre, verifierPrenoms, HISTORIQUE_MAX, champsEnPaires,
} from "../../docs/js/logique.js";

const V1 = JSON.parse(readFileSync(new URL("./jeux/donnees-v1.json", import.meta.url), "utf8"));
const elevesV1 = () => V1.eleves.map(e => ({ id: e.id, prenom: e.prenom, creeLe: Date.parse(e.creeLe) }));
const copieProfonde = x => JSON.parse(JSON.stringify(x));

test("DC-26 : esc échappe ses cinq caractères", () => {
  assert.strictEqual(esc(`<a href="x">L'été & co</a>`), "&lt;a href=&quot;x&quot;&gt;L&#39;été &amp; co&lt;/a&gt;");
  assert.strictEqual(esc(null), "");
  assert.strictEqual(esc(12), "12");
});

test("DC-22 : une classe et des élèves de la tranche 1 se lisent sans perte, élèves rangés par prénom puis date", () => {
  const etat = etatDepuisDocs(V1.classe, elevesV1());
  assert.deepStrictEqual(etat.eleves.map(e => e.prenom), ["Arthur", "élodie", "Zoe", "Zoé"]);
  assert.deepStrictEqual(etat.eleves.map(e => e.id), [V1.eleves[2].id, V1.eleves[1].id, V1.eleves[3].id, V1.eleves[0].id]);
  assert.deepStrictEqual(etat.evals, {});
  assert.deepStrictEqual(etat.planning, {});
  assert.deepStrictEqual(etat.persos, []);
  assert.deepStrictEqual(etat.modifs, {});
  assert.deepStrictEqual(etat.masquees, []);
  // Tranche 4 (DC-47, RD-7) : la classe d'avant n'a pas de niveaux (écran du choix 29), plus « GS » par défaut.
  assert.strictEqual(etat.classe.niveaux, null);
});

test("DC-22 : un élève en attente d'envoi (date vide) passe après ceux de même prénom", () => {
  const etat = etatDepuisDocs({}, [
    { id: "b", prenom: "Léa", creeLe: null },
    { id: "a", prenom: "lea", creeLe: 5 },
  ]);
  assert.deepStrictEqual(etat.eleves.map(e => e.id), ["a", "b"]);
});

test("DC-22 : une classe absente ou des champs abîmés sont ignorés sans planter", () => {
  const etat = etatDepuisDocs(null, [
    { id: "a", prenom: "Léa", creeLe: 1, evals: "abîmé" },
    { id: "b", prenom: "Noé", creeLe: 2, evals: { "gs-x-001": { n: "inconnu", d: 4, h: "non" }, "gs-x-002": null } },
  ]);
  assert.deepStrictEqual(etat.evals, { b: { "gs-x-001": { n: "", d: "", h: [] } } });
  const abime = etatDepuisDocs({ planning: [1], persos: ["x"], modifs: "x", masquees: { a: 1 }, classe: 4 }, []);
  assert.deepStrictEqual([abime.planning, abime.persos, abime.modifs, abime.masquees], [{}, [], {}, []]);
  // Tranche 4 (choix 37, RD-8) : le nom par défaut est calculé à l'affichage, l'état garde un nom vide.
  assert.strictEqual(abime.classe.nom, "");
});

test("DC-22 : réglages lus (mois, textes, compétences masquées) et compétences ajoutées rangées par identifiant", () => {
  const etat = etatDepuisDocs({
    classe: { nom: "GS des Lilas", annee: "2026-2027" },
    planning: { "gs-a-001": [10, 9, 10, 13], "gs-a-002": [] },
    modifs: { "gs-a-001": { libelle: "Texte changé" }, "gs-a-003": { libelle: "  " } },
    masquees: ["gs-a-004", "gs-a-004", 3],
    persos: {
      p_mabc2: { domaineId: "d1", sousDomaineId: null, libelle: "Deuxième ajoutée", exemple: "" },
      p_mabc1: { domaineId: "d1", sousDomaineId: "s1", libelle: "Première ajoutée", exemple: "Un exemple" },
      p_vide: { domaineId: "d1", libelle: "" },
    },
  }, []);
  assert.strictEqual(etat.classe.nom, "GS des Lilas");
  assert.strictEqual(etat.classe.annee, "2026-2027");
  assert.deepStrictEqual(etat.planning, { "gs-a-001": [9, 10], "gs-a-002": [] });
  assert.deepStrictEqual(etat.modifs, { "gs-a-001": { libelle: "Texte changé" } });
  assert.deepStrictEqual(etat.masquees, ["gs-a-004"]);
  assert.deepStrictEqual(etat.persos.map(p => p.id), ["p_mabc1", "p_mabc2"]);
  assert.deepStrictEqual(etat.persos[0], {
    id: "p_mabc1", domaineId: "d1", sousDomaineId: "s1", libelle: "Première ajoutée", court: "Première ajoutée",
    exemple: "Un exemple", niveau: "GS", // tranche 4 : un seul niveau, lu dans l'identifiant (choix 30 et 38)
  });
});

test("DC-22 : l'historique lu garde au plus 10 niveaux", () => {
  const h = Array.from({ length: 14 }, (_, i) => ({ n: "acquis", d: `2026-10-${String(i + 1).padStart(2, "0")}` }));
  const etat = etatDepuisDocs({}, [{ id: "a", prenom: "Léa", creeLe: 1, evals: { c: { n: "mieux", d: "2026-11-02", h } } }]);
  assert.strictEqual(etat.evals.a.c.h.length, HISTORIQUE_MAX);
  assert.strictEqual(HISTORIQUE_MAX, 10);
});

test("US-4 : une nouvelle note garde l'ancienne dans l'historique, une correction le même jour la remplace", () => {
  assert.deepStrictEqual(nouvelleEvaluation(null, "acquis", "2026-12-16"), { n: "acquis", d: "2026-12-16", h: [] });
  const hier = { n: "entrainement", d: "2026-12-15", h: [] };
  assert.deepStrictEqual(nouvelleEvaluation(hier, "acquis", "2026-12-16"),
    { n: "acquis", d: "2026-12-16", h: [{ n: "entrainement", d: "2026-12-15" }] });
  const ceMatin = { n: "mieux", d: "2026-12-16", h: [{ n: "entrainement", d: "2026-12-15" }] };
  assert.deepStrictEqual(nouvelleEvaluation(ceMatin, "acquis", "2026-12-16"),
    { n: "acquis", d: "2026-12-16", h: [{ n: "entrainement", d: "2026-12-15" }] });
  assert.strictEqual(nouvelleEvaluation(ceMatin, "mieux", "2026-12-17"), null, "même niveau : rien à écrire");
  assert.strictEqual(nouvelleEvaluation(null, "inconnu", "2026-12-16"), null);
});

test("US-4 : l'historique d'une note ne dépasse jamais 10 niveaux", () => {
  const h = Array.from({ length: 10 }, (_, i) => ({ n: "entrainement", d: `2026-10-${String(i + 1).padStart(2, "0")}` }));
  const r = nouvelleEvaluation({ n: "mieux", d: "2026-11-30", h }, "acquis", "2026-12-16");
  assert.strictEqual(r.h.length, 10);
  assert.deepStrictEqual(r.h[0], { n: "mieux", d: "2026-11-30" });
});

test("DC-33 : un prénom de liste trop long bloque l'ajout, les autres sont nettoyés", () => {
  assert.deepStrictEqual(verifierPrenoms("  Léa \nNoah\n\n  Inès  "), { prenoms: ["Léa", "Noah", "Inès"], erreur: null });
  assert.deepStrictEqual(verifierPrenoms("Léa, Noah; Inès").prenoms, ["Léa", "Noah", "Inès"]);
  assert.deepStrictEqual(verifierPrenoms("Léa\n" + "é".repeat(41)), { prenoms: [], erreur: `« ${"é".repeat(41)} » : 40 caractères au plus.` });
  assert.deepStrictEqual(verifierPrenoms("   "), { prenoms: [], erreur: null });
});

// Écritures d'un geste (DC-23, DC-33)
const base = () => etatDepuisDocs({ classe: { nom: "GS", annee: "2026-2027" }, planning: { "gs-a-001": [9] }, modifs: { "gs-a-002": { libelle: "Avant" } }, masquees: ["gs-a-003"],
  persos: { p_1: { domaineId: "d1", sousDomaineId: null, libelle: "Ajoutée", exemple: "" } } },
  [{ id: "e1", prenom: "Léa", creeLe: 1, evals: { "gs-a-001": { n: "acquis", d: "2026-12-01", h: [] }, p_1: { n: "mieux", d: "2026-12-01", h: [] } } },
   { id: "e2", prenom: "Noah", creeLe: 2 }]);

test("DC-23 : rien ne change, rien n'est écrit", () => {
  assert.deepStrictEqual(ecrituresEntre(base(), base()), []);
});

test("US-4.3 : une note écrit le seul champ evals.<cid> de l'élève", () => {
  const apres = base();
  apres.evals.e2 = { "gs-a-001": { n: "acquis", d: "2026-12-16", h: [] } };
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [
    { doc: "eleve", id: "e2", champs: [{ chemin: ["evals", "gs-a-001"], valeur: { n: "acquis", d: "2026-12-16", h: [] } }] },
  ]);
});

test("DC-23 : plusieurs mois changés dans un geste font une seule écriture de la classe, un mois revenu au défaut est retiré", () => {
  const apres = base();
  apres.planning["gs-a-005"] = [10];
  apres.planning["gs-a-006"] = [10, 11];
  delete apres.planning["gs-a-001"];
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [{ doc: "classe", champs: [
    { chemin: ["planning", "gs-a-001"], supprimer: true },
    { chemin: ["planning", "gs-a-005"], valeur: [10] },
    { chemin: ["planning", "gs-a-006"], valeur: [10, 11] },
  ] }]);
});

test("DC-23 : textes, nom de classe et compétences masquées", () => {
  const apres = base();
  apres.modifs = { "gs-a-007": { exemple: "Nouvel exemple" } };
  apres.classe.nom = "GS des Lilas";
  apres.masquees = ["gs-a-003", "gs-a-008"];
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [{ doc: "classe", champs: [
    { chemin: ["modifs", "gs-a-002"], supprimer: true },
    { chemin: ["modifs", "gs-a-007"], valeur: { exemple: "Nouvel exemple" } },
    { chemin: ["classe", "nom"], valeur: "GS des Lilas" },
    { chemin: ["masquees"], ajouter: ["gs-a-008"] },
  ] }]);
});

test("DC-33 : masquer et rétablir dans le même geste font deux écritures (une seule transformation par champ)", () => {
  const apres = base();
  apres.masquees = ["gs-a-009"];
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [
    { doc: "classe", champs: [{ chemin: ["masquees"], ajouter: ["gs-a-009"] }] },
    { doc: "classe", champs: [{ chemin: ["masquees"], retirer: ["gs-a-003"] }] },
  ]);
});

test("DC-33 : réafficher une compétence masquée retire son id, seul ou avec les autres champs de la classe", () => {
  const seul = base();
  seul.masquees = [];
  assert.deepStrictEqual(ecrituresEntre(base(), seul), [
    { doc: "classe", champs: [{ chemin: ["masquees"], retirer: ["gs-a-003"] }] },
  ]);
  const avecMois = base();
  avecMois.masquees = [];
  avecMois.planning["gs-a-003"] = [1];
  assert.deepStrictEqual(ecrituresEntre(base(), avecMois), [{ doc: "classe", champs: [
    { chemin: ["planning", "gs-a-003"], valeur: [1] },
    { chemin: ["masquees"], retirer: ["gs-a-003"] },
  ] }]);
});

test("DC-23 : une compétence ajoutée s'écrit seule, sans le texte court ni le niveau calculés à la lecture", () => {
  const apres = base();
  apres.persos = [...apres.persos, { id: "p_2", domaineId: "d2", sousDomaineId: "s2", libelle: "Nouvelle", court: "Nouvelle", exemple: "Ex", niveau: "GS" }];
  apres.planning.p_2 = [11];
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [{ doc: "classe", champs: [
    { chemin: ["planning", "p_2"], valeur: [11] },
    { chemin: ["persos", "p_2"], valeur: { domaineId: "d2", sousDomaineId: "s2", libelle: "Nouvelle", exemple: "Ex" } },
  ] }]);
});

test("DC-33 : supprimer une compétence ajoutée retire aussi ses notes chez chaque élève", () => {
  const apres = base();
  apres.persos = [];
  delete apres.evals.e1.p_1;
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [
    { doc: "classe", champs: [{ chemin: ["persos", "p_1"], supprimer: true }] },
    { doc: "eleve", id: "e1", champs: [{ chemin: ["evals", "p_1"], supprimer: true }] },
  ]);
});

test("DC-23 : élève ajouté, renommé, supprimé", () => {
  const apres = base();
  apres.eleves = apres.eleves.filter(e => e.id !== "e2");
  apres.eleves.find(e => e.id === "e1").prenom = "Léane";
  apres.eleves = [...apres.eleves, { id: "e_3", prenom: "Inès" }];
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [
    { doc: "eleve", id: "e1", champs: [{ chemin: ["prenom"], valeur: "Léane" }] },
    { doc: "eleve", id: "e2", supprimer: true },
    { doc: "eleve", id: "e_3", creer: { prenom: "Inès" } },
  ]);
});

test("DC-23 : supprimer un élève n'écrit pas ses notes à part (elles partent avec son document)", () => {
  const apres = base();
  apres.eleves = apres.eleves.filter(e => e.id !== "e1");
  delete apres.evals.e1;
  assert.deepStrictEqual(ecrituresEntre(base(), apres), [{ doc: "eleve", id: "e1", supprimer: true }]);
});

test("DC-23 : relire ce qu'on vient d'écrire redonne le même état (aucune écriture en boucle)", () => {
  const apres = base();
  apres.evals.e2 = { "gs-a-001": nouvelleEvaluation(null, "acquis", "2026-12-16") };
  const relu = etatDepuisDocs(
    { classe: { nom: "GS", annee: "2026-2027" }, planning: apres.planning, modifs: apres.modifs, masquees: apres.masquees,
      persos: { p_1: { domaineId: "d1", sousDomaineId: null, libelle: "Ajoutée", exemple: "" } } },
    [{ id: "e1", prenom: "Léa", creeLe: 1, evals: copieProfonde(apres.evals.e1) }, { id: "e2", prenom: "Noah", creeLe: 2, evals: copieProfonde(apres.evals.e2) }]);
  assert.deepStrictEqual(relu, apres);
  assert.deepStrictEqual(ecrituresEntre(apres, relu), []);
});

test("DC-33 : chaque champ devient un chemin et une valeur Firestore (valeur, suppression, ajout et retrait de liste)", () => {
  const outils = {
    chemin: (...segments) => ({ chemin: segments }),
    supprimer: () => "SUPPRIMER",
    ajouter: (...ids) => ({ ajouter: ids }),
    retirer: (...ids) => ({ retirer: ids }),
  };
  assert.deepStrictEqual(champsEnPaires([
    { chemin: ["evals", "gs-a-001"], valeur: { n: "acquis" } },
    { chemin: ["planning", "gs-a-002"], supprimer: true },
    { chemin: ["masquees"], ajouter: ["gs-a-003", "gs-a-004"] },
    { chemin: ["masquees"], retirer: ["gs-a-005"] },
  ], outils), [
    { chemin: ["evals", "gs-a-001"] }, { n: "acquis" },
    { chemin: ["planning", "gs-a-002"] }, "SUPPRIMER",
    { chemin: ["masquees"] }, { ajouter: ["gs-a-003", "gs-a-004"] },
    { chemin: ["masquees"] }, { retirer: ["gs-a-005"] },
  ]);
});

// ---------- Tranche 3 : hors ligne (DC-36 à DC-40) ----------
import {
  peutOuvrir, doitMarquer, liaison, etatSauvegarde, texteAvantClasse, lireReport, compterAttente, envoiRetarde,
  suiteRefus, texteDeconnexion, clesAEffacer, messageEcriture, MESSAGE_PAR_DEFAUT as DEFAUT, existeAvecReessais,
  demarrageAppareil, CLES,
} from "../../docs/js/logique.js";

const ouverture = (x = {}) => ({
  programme: true, marque: false, serveur: { classe: false, eleves: false }, repondu: { classe: true, eleves: true },
  classePresente: true, assurer: "aucune", ...x,
});
const SERVEUR = { classe: true, eleves: true };

test("DC-36 : jamais avant le programme, même avec la classe reçue du serveur", () => {
  assert.strictEqual(peutOuvrir(ouverture({ programme: false, serveur: SERVEUR })), false);
  assert.strictEqual(peutOuvrir(ouverture({ programme: false, marque: true })), false);
});

test("DC-36 : un appareil neuf n'ouvre que par le serveur (RD-3 de la tranche 2)", () => {
  assert.strictEqual(peutOuvrir(ouverture()), false);
  assert.strictEqual(peutOuvrir(ouverture({ serveur: { classe: true, eleves: false } })), false);
  assert.strictEqual(peutOuvrir(ouverture({ serveur: SERVEUR })), true);
});

test("DC-36 : par le serveur sans document de classe, seulement si assurerClasse a échoué (bandeau), ou n'a pas été lancée", () => {
  assert.strictEqual(peutOuvrir(ouverture({ serveur: SERVEUR, classePresente: false, assurer: "en-cours" })), false);
  assert.strictEqual(peutOuvrir(ouverture({ serveur: SERVEUR, classePresente: false, assurer: "echouee" })), true);
  assert.strictEqual(peutOuvrir(ouverture({ serveur: SERVEUR, classePresente: false, assurer: "aucune" })), true);
});

test("DC-36 : à l'inscription, assurerClasse réussie avant l'arrivée du document : le verrou attend le document", () => {
  assert.strictEqual(peutOuvrir(ouverture({ serveur: SERVEUR, classePresente: false, assurer: "reussie" })), false);
  assert.strictEqual(peutOuvrir(ouverture({ serveur: SERVEUR, classePresente: true, assurer: "reussie" })), true);
});

test("US-5.1 : un appareil marqué ouvre depuis le cache si la classe y est, liste d'élèves vide comprise", () => {
  assert.strictEqual(peutOuvrir(ouverture({ marque: true })), true);
});

test("DC-36 : un appareil marqué attend si la classe manque au cache ou si un abonnement n'a pas répondu", () => {
  assert.strictEqual(peutOuvrir(ouverture({ marque: true, classePresente: false })), false);
  assert.strictEqual(peutOuvrir(ouverture({ marque: true, repondu: { classe: true, eleves: false } })), false);
});

test("DC-36 (RD-1) : la marque n'est posée qu'avec les deux envois du serveur et le document de classe", () => {
  assert.strictEqual(doitMarquer({ serveur: SERVEUR, classePresente: true }), true);
  assert.strictEqual(doitMarquer({ serveur: SERVEUR, classePresente: false }), false);
  assert.strictEqual(doitMarquer({ serveur: { classe: true, eleves: false }, classePresente: true }), false);
});

test("DC-37 : en ligne quand le serveur a répondu, hors ligne si le navigateur le dit ou si le serveur ne répond plus", () => {
  const l = (x) => liaison({ navigateurEnLigne: true, aJour: false, dejaAJour: false, depuisMs: 0, ...x });
  assert.strictEqual(l({ aJour: true, dejaAJour: true }), "en-ligne");
  assert.strictEqual(l({ navigateurEnLigne: false, aJour: true, dejaAJour: true }), "hors-ligne");
  assert.strictEqual(l({ dejaAJour: true }), "hors-ligne");
});

test("DC-37 : sans réponse du serveur, « connexion » pendant 4 s puis hors ligne (wifi sans internet)", () => {
  const l = (depuisMs) => liaison({ navigateurEnLigne: true, aJour: false, dejaAJour: false, depuisMs });
  assert.strictEqual(l(3999), "connexion");
  assert.strictEqual(l(4000), "hors-ligne");
});

test("US-5.3 : textes de l'indicateur, singulier compris (choix 25)", () => {
  const e = (x) => etatSauvegarde({ pret: true, liaison: "en-ligne", n: 0, ...x });
  assert.deepStrictEqual(e({ pret: false }), { texte: "Connexion…", ok: false });
  assert.deepStrictEqual(e({ liaison: "connexion" }), { texte: "Connexion…", ok: false });
  assert.deepStrictEqual(e({ liaison: "hors-ligne" }), { texte: "Hors ligne : aucune modification en attente", ok: false });
  assert.deepStrictEqual(e({ liaison: "hors-ligne", n: 1 }), { texte: "Hors ligne : 1 modification en attente", ok: false });
  assert.deepStrictEqual(e({ liaison: "hors-ligne", n: 3 }), { texte: "Hors ligne : 3 modifications en attente", ok: false });
  assert.deepStrictEqual(e({ n: 2 }), { texte: "Enregistrement…", ok: false });
  assert.deepStrictEqual(e({}), { texte: "Tout est enregistré en ligne", ok: true });
});

test("DC-36 : un appareil neuf hors ligne dit que la classe viendra au retour du réseau", () => {
  assert.strictEqual(texteAvantClasse("hors-ligne"), "Hors ligne : ta classe s'affichera au retour du réseau.");
  assert.strictEqual(texteAvantClasse("connexion"), "Chargement…");
  assert.strictEqual(texteAvantClasse("en-ligne"), "Chargement…");
});

test("DC-37 (RD-5) : N = report + écritures de la session, jamais sous le nombre de documents en attente", () => {
  assert.strictEqual(compterAttente({ report: 3, promesses: 2, plancher: 1 }), 5);
  assert.strictEqual(compterAttente({ report: 0, promesses: 0, plancher: 2 }), 2);
  assert.strictEqual(compterAttente({ report: 0, promesses: 0, plancher: 0 }), 0);
});

test("DC-35 : un report stocké absent ou abîmé vaut 0 (appareil neuf)", () => {
  assert.strictEqual(lireReport("4"), 4);
  for (const v of [null, undefined, "", "abc", "-2", "2.5", "1e3", " 3"]) assert.strictEqual(lireReport(v), 0, String(v));
});

test("DC-39 : le bandeau de retard vient après plus de 20 s d'attente en ligne, comptées depuis le plus récent des deux départs", () => {
  const r = (x) => envoiRetarde({ liaison: "en-ligne", n: 1, tEnLigne: 0, tPremiereAttente: 0, maintenant: 0, ...x });
  assert.strictEqual(r({ maintenant: 20000 }), false);
  assert.strictEqual(r({ maintenant: 20001 }), true);
  assert.strictEqual(r({ tPremiereAttente: 15000, maintenant: 35000 }), false);
  assert.strictEqual(r({ tEnLigne: 15000, maintenant: 35001 }), true);
  assert.strictEqual(r({ maintenant: 60000, liaison: "hors-ligne" }), false);
  assert.strictEqual(r({ maintenant: 60000, n: 0 }), false);
});

test("DC-40 : une note refusée sur un élève fait demander au serveur s'il existe encore", () => {
  const note = { doc: "eleve", id: "e1", champs: { "evals.c1": {} } };
  assert.strictEqual(suiteRefus(note), "demander");
  assert.strictEqual(suiteRefus(note, false), "supprime-ailleurs");
  assert.strictEqual(suiteRefus(note, true), "bandeau");
  assert.strictEqual(suiteRefus(note, null), "bandeau");
});

test("DC-40 (reprise 2) : une suppression, une création ou une écriture de la classe refusées donnent le bandeau", () => {
  assert.strictEqual(suiteRefus({ doc: "eleve", id: "e1", supprimer: true }), "bandeau");
  assert.strictEqual(suiteRefus({ doc: "eleve", id: "e1", supprimer: true }, false), "bandeau");
  assert.strictEqual(suiteRefus({ doc: "eleve", id: "e1", creer: { prenom: "Zoé" } }), "bandeau");
  assert.strictEqual(suiteRefus({ doc: "classe", champs: { nom: "x" } }), "bandeau");
});

test("DC-39 (reprise 1) : plus de message de quota ; un refus des règles garde son message", () => {
  assert.strictEqual(messageEcriture({ code: "permission-denied" }), "Modification refusée. Recharge la page.");
  assert.strictEqual(messageEcriture({ code: "resource-exhausted" }), DEFAUT);
  assert.strictEqual(messageEcriture(undefined), DEFAUT);
});

test("Choix 24 : la déconnexion prévient des modifications pas encore en ligne, au singulier comme au pluriel", () => {
  assert.strictEqual(texteDeconnexion(0), null);
  assert.strictEqual(texteDeconnexion(1), "1 modification n'est pas encore enregistrée en ligne. Si tu te déconnectes maintenant, elle sera perdue.");
  assert.strictEqual(texteDeconnexion(4), "4 modifications ne sont pas encore enregistrées en ligne. Si tu te déconnectes maintenant, elles seront perdues.");
});

test("DC-38 : la déconnexion retire toutes les clés skools: de l'appareil sauf le thème (choix 20)", () => {
  const cles = ["skools:theme", "skools:recue:A", "skools:attente:A", "skools:recue:B", "skools:effacer", "autre:cle"];
  assert.deepStrictEqual(clesAEffacer(cles).sort(), ["skools:attente:A", "skools:effacer", "skools:recue:A", "skools:recue:B"]);
});

// Choix 27 (revu après la relecture de sécurité) : une session coupée sans « Se déconnecter » efface l'appareil.
test("DC-38 : au démarrage, une déconnexion pas finie déconnecte puis efface", () => {
  assert.deepStrictEqual(demarrageAppareil({ drapeau: true, connecte: true, cles: ["skools:effacer"] }), { deconnecter: true, effacer: true });
  assert.deepStrictEqual(demarrageAppareil({ drapeau: true, connecte: false, cles: ["skools:effacer"] }), { deconnecter: false, effacer: true });
});

test("choix 27 : sans compte au démarrage, un appareil qui garde des données de Skools est effacé", () => {
  for (const cle of ["skools:recue:A", "skools:attente:A", CLES.ouverte]) {
    assert.deepStrictEqual(demarrageAppareil({ drapeau: false, connecte: false, cles: ["skools:theme", cle] }), { deconnecter: false, effacer: true }, cle);
  }
});

test("choix 27 : avec un compte connecté, le cache reste (ouverture hors ligne, US-5)", () => {
  const cles = ["skools:theme", "skools:recue:A", "skools:attente:A", CLES.ouverte];
  assert.deepStrictEqual(demarrageAppareil({ drapeau: false, connecte: true, cles }), { deconnecter: false, effacer: false });
});

test("choix 27 : sans compte ni donnée de Skools, rien n'est effacé (appareil neuf, autre onglet qui se connecte)", () => {
  for (const cles of [[], ["skools:theme"], ["autre:cle", "firestore_clients_x"]]) {
    assert.deepStrictEqual(demarrageAppareil({ drapeau: false, connecte: false, cles }), { deconnecter: false, effacer: false }, String(cles));
  }
});

test("choix 27 : la marque d'ouverture porte le préfixe effacé à la déconnexion", () => {
  assert.strictEqual(CLES.ouverte, "skools:ouverte");
  assert.deepStrictEqual(clesAEffacer([CLES.ouverte]), [CLES.ouverte]);
});

// Trouvé à la vérification dans le navigateur : au retour du réseau, le refus arrive avant que Firestore se dise en ligne.
test("DC-40 : une lecture sur le serveur en échec est refaite une fois en ligne, jusqu'à une réponse ou 20 essais", async () => {
  const fausse = (reponses, enLigne) => {
    const appels = { lire: 0, attendre: 0 };
    const r = existeAvecReessais({
      lire: async () => reponses[Math.min(appels.lire++, reponses.length - 1)],
      enLigne: () => enLigne(appels.attendre), attendre: async () => { appels.attendre++; },
    });
    return r.then((existe) => ({ existe, ...appels }));
  };
  assert.deepStrictEqual(await fausse([false], () => true), { existe: false, lire: 1, attendre: 0 });
  // Hors ligne pendant 2 attentes, puis en ligne : relue une seule fois, réponse « absent ».
  assert.deepStrictEqual(await fausse([null, false], (n) => n >= 3), { existe: false, lire: 2, attendre: 3 });
  // Jamais en ligne : aucune relecture, « inconnu » après 20 attentes.
  assert.deepStrictEqual(await fausse([null], () => false), { existe: null, lire: 1, attendre: 20 });
});

// ANO-1 du testeur (tranche 3) : « Annuler » sur la déconnexion, puis « Supprimer » sur un élève, déconnectait.
// La fenêtre de confirmation attendait l'événement « close », qui peut tarder ou manquer : l'ancienne demande restait
// ouverte et prenait la réponse suivante. La réponse est donc prise au clic, et une demande nouvelle clôt l'ancienne.
import { creerGuichet } from "../../docs/js/logique.js";

const demande = (guichet) => {
  let reponse;
  const repondre = guichet.ouvrir((v) => { reponse = v; });
  return { repondre, lue: () => reponse };
};

test("ANO-1 : une confirmation reçoit une seule réponse, la première", () => {
  const g = creerGuichet();
  const a = demande(g);
  assert.strictEqual(a.lue(), undefined);
  a.repondre(false);
  a.repondre(true);
  assert.strictEqual(a.lue(), false);
});

test("ANO-1 : une confirmation nouvelle répond « non » à celle restée ouverte, qui ne prend plus la réponse suivante", () => {
  const g = creerGuichet();
  const deconnexion = demande(g);
  const suppression = demande(g);
  assert.strictEqual(deconnexion.lue(), false);
  suppression.repondre(true);
  deconnexion.repondre(true); // fermeture tardive de l'ancienne fenêtre
  assert.strictEqual(suppression.lue(), true);
  assert.strictEqual(deconnexion.lue(), false);
});

test("ANO-1 : après une réponse, la demande suivante est indépendante", () => {
  const g = creerGuichet();
  const a = demande(g);
  a.repondre(false);
  const b = demande(g);
  assert.strictEqual(b.lue(), undefined);
  b.repondre(true);
  assert.strictEqual(a.lue(), false);
  assert.strictEqual(b.lue(), true);
});

// Tranche 7, DC-80 : service worker inscrit partout sauf sur le PC, où seul le port d'essai 3234 l'a.
import { inscrireServiceWorker, estLeServiceWorker } from "../../docs/js/logique.js";

test("US-2.3 (DC-80) : service worker inscrit sur le site publié et le réseau local", () => {
  assert.strictEqual(inscrireServiceWorker("maxou.github.io", ""), true);
  assert.strictEqual(inscrireServiceWorker("192.168.1.20", "3232"), true);
});

test("US-2.3 (DC-80) : sur le PC, seulement sur le port d'essai 3234", () => {
  for (const hote of ["localhost", "127.0.0.1", "[::1]"]) {
    assert.strictEqual(inscrireServiceWorker(hote, "3234"), true, hote);
    for (const port of ["3231", "3232", "3233", ""]) assert.strictEqual(inscrireServiceWorker(hote, port), false, hote + ":" + port);
  }
});

test("US-2.3 (DC-80) : seul sw.js est reconnu comme le service worker de Skools, pas l'outil d'essai", () => {
  assert.strictEqual(estLeServiceWorker("http://127.0.0.1:3232/sw.js"), true);
  assert.strictEqual(estLeServiceWorker("https://maxou.github.io/skools/sw.js"), true);
  assert.strictEqual(estLeServiceWorker("http://127.0.0.1:3232/essai-hors-ligne-sw.js"), false);
  assert.strictEqual(estLeServiceWorker("http://127.0.0.1:3232/sw.js.bak"), false);
  assert.strictEqual(estLeServiceWorker(""), false);
});
