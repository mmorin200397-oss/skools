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
  assert.strictEqual(etat.classe.niveau, "GS");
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
  assert.strictEqual(abime.classe.nom, "Grande section");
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
    exemple: "Un exemple", niveaux: ["GS"],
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
  apres.persos = [...apres.persos, { id: "p_2", domaineId: "d2", sousDomaineId: "s2", libelle: "Nouvelle", court: "Nouvelle", exemple: "Ex", niveaux: ["GS"] }];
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
