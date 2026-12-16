// Tranche 4 : niveaux de la classe et des élèves (DC-47, DC-48, DC-52, DC-57). Données inventées.
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  etatDepuisDocs, ecrituresEntre, NIVEAUX_CLASSE, normaliserNiveaux, niveauEleve, niveauPerso, prefixePerso,
  nomClasseParDefaut, elevesDuNiveau, appliquerNiveaux, decocherNiveau, deplacerEtDecocher, classerEleve,
  elevesQuiReviennent,
} from "../../docs/js/logique.js";

const V2 = JSON.parse(readFileSync(new URL("./jeux/donnees-v2.json", import.meta.url), "utf8"));
const elevesV2 = () => V2.eleves.map(e => ({ ...JSON.parse(JSON.stringify(e)), creeLe: Date.parse(e.creeLe) }));

test("DC-47 : une classe de la tranche 3 (donnees-v2) se lit sans perte avec le nouveau code", () => {
  const etat = etatDepuisDocs(V2.classe, elevesV2());
  assert.strictEqual(etat.classe.niveaux, null, "la classe d'avant n'a pas de niveaux : écran du choix 29");
  assert.strictEqual(etat.classe.nom, "Les Hiboux");
  assert.deepStrictEqual(etat.eleves.map(e => [e.prenom, e.niveau, e.niveauEnLigne]), [["Arthur", null, null], ["Zoé", null, null]]);
  const zoe = etat.eleves.find(e => e.prenom === "Zoé").id;
  assert.deepStrictEqual(etat.evals[zoe], V2.eleves[0].evals);
  assert.deepStrictEqual(etat.planning, V2.classe.planning);
  assert.deepStrictEqual(etat.modifs, V2.classe.modifs);
  assert.deepStrictEqual(etat.masquees, V2.classe.masquees);
  assert.deepStrictEqual(etat.persos.map(p => [p.id, p.niveau, p.libelle]), [["perso_m4k2a1", "GS", "Dire une devinette au groupe"]]);
});

test("Choix 32 : la classe d'avant reçoit la GS seule : ses élèves sont lus en GS, sans rien écrire pour eux", () => {
  const avant = etatDepuisDocs(V2.classe, elevesV2());
  const apres = appliquerNiveaux(etatDepuisDocs(V2.classe, elevesV2()), ["GS"]);
  assert.deepStrictEqual(apres.eleves.map(e => e.niveau), ["GS", "GS"]);
  assert.deepStrictEqual(ecrituresEntre(avant, apres), [{ doc: "classe", champs: [{ chemin: ["niveaux"], valeur: ["GS"] }] }]);
});

test("US-6.1 : niveaux lus dans l'ordre PS, MS, GS ; inconnus et doublons ignorés ; vide ou abîmé = pas de niveaux", () => {
  assert.deepStrictEqual(normaliserNiveaux(["GS", "PS"]), ["PS", "GS"]);
  assert.deepStrictEqual(normaliserNiveaux(["GS", "CP", "GS", 3]), ["GS"]);
  for (const x of [undefined, null, [], ["CP"], "GS", { 0: "GS" }]) assert.strictEqual(normaliserNiveaux(x), null, JSON.stringify(x));
  assert.deepStrictEqual(NIVEAUX_CLASSE.map(n => n.id), ["PS", "MS", "GS"]);
  assert.deepStrictEqual(NIVEAUX_CLASSE.map(n => n.libelle), ["Petite section", "Moyenne section", "Grande section"]);
});

test("Choix 32 : niveau d'un élève, au seul niveau de la classe, ou « à classer » (null) dans une classe à plusieurs niveaux", () => {
  assert.strictEqual(niveauEleve("MS", ["MS", "GS"]), "MS");
  assert.strictEqual(niveauEleve(null, ["GS"]), "GS", "sans niveau, classe à un niveau");
  assert.strictEqual(niveauEleve("PS", ["GS"]), "GS", "niveau retiré de la classe, classe à un niveau");
  assert.strictEqual(niveauEleve(null, ["MS", "GS"]), null, "sans niveau, plusieurs niveaux : à classer");
  assert.strictEqual(niveauEleve("PS", ["MS", "GS"]), null, "niveau retiré de la classe, plusieurs niveaux : à classer");
  assert.strictEqual(niveauEleve("GS", null), null, "classe sans niveaux");
});

test("Choix 32 : le niveau lu en ligne est gardé tel quel s'il est connu, ignoré sinon", () => {
  const etat = etatDepuisDocs({ niveaux: ["MS", "GS"] }, [
    { id: "a", prenom: "Léa", creeLe: 1, niveau: "MS" },
    { id: "b", prenom: "Noé", creeLe: 2, niveau: "CP" },
    { id: "c", prenom: "Zia", creeLe: 3, niveau: "PS" },
  ]);
  assert.deepStrictEqual(etat.eleves.map(e => [e.id, e.niveau, e.niveauEnLigne]), [["a", "MS", "MS"], ["b", null, null], ["c", null, "PS"]]);
});

test("Choix 30 et 38 : le niveau d'une compétence ajoutée se lit dans son identifiant ; un ancien perso_ est en GS", () => {
  assert.strictEqual(niveauPerso("ms-perso-m4k2a1xyz"), "MS");
  assert.strictEqual(niveauPerso("ps-perso-m4k2a1xyz"), "PS");
  assert.strictEqual(niveauPerso("perso_m4k2a1xyz"), "GS");
  assert.strictEqual(niveauPerso("cp-perso-m4"), "GS");
  assert.strictEqual(prefixePerso("MS"), "ms-perso-");
});

test("Choix 38 : les compétences ajoutées restent rangées par date de création, préfixe de niveau ou non", () => {
  const etat = etatDepuisDocs({ persos: {
    "gs-perso-m4k3": { domaineId: "d", libelle: "Troisième" },
    "perso_m4k1": { domaineId: "d", libelle: "Première" },
    "ms-perso-m4k2": { domaineId: "d", libelle: "Deuxième" },
  } }, []);
  assert.deepStrictEqual(etat.persos.map(p => [p.id, p.niveau]), [["perso_m4k1", "GS"], ["ms-perso-m4k2", "MS"], ["gs-perso-m4k3", "GS"]]);
});

test("Choix 37 : nom de classe par défaut, nom vide gardé dans l'état", () => {
  assert.strictEqual(nomClasseParDefaut(["PS"]), "Petite section");
  assert.strictEqual(nomClasseParDefaut(["GS"]), "Grande section");
  assert.strictEqual(nomClasseParDefaut(["MS", "GS"]), "MS-GS");
  assert.strictEqual(nomClasseParDefaut(["PS", "MS", "GS"]), "PS-MS-GS");
  assert.strictEqual(nomClasseParDefaut(null), "Ma classe");
  assert.strictEqual(etatDepuisDocs({ niveaux: ["MS"] }, []).classe.nom, "");
});

// Classe MS-GS : Léa en MS, Noé en GS, Zia sans niveau (à classer). Notes de GS chez Noé.
const doubleNiveau = () => etatDepuisDocs({ classe: { nom: "Les Lilas" }, niveaux: ["MS", "GS"] }, [
  { id: "lea", prenom: "Léa", creeLe: 1, niveau: "MS", evals: { "ms-langage-001": { n: "acquis", d: "2026-12-01", h: [] } } },
  { id: "noe", prenom: "Noé", creeLe: 2, niveau: "GS", evals: { "gs-langage-001": { n: "mieux", d: "2026-12-01", h: [] } } },
  { id: "zia", prenom: "Zia", creeLe: 3 },
]);

test("US-6.3 : les élèves d'un écran sont ceux de son niveau, jamais un « à classer »", () => {
  const etat = doubleNiveau();
  assert.deepStrictEqual(elevesDuNiveau(etat.eleves, "MS").map(e => e.id), ["lea"]);
  assert.deepStrictEqual(elevesDuNiveau(etat.eleves, "GS").map(e => e.id), ["noe"]);
  assert.deepStrictEqual(elevesDuNiveau(etat.eleves, "PS"), []);
});

test("DC-48 : rien ne change, rien n'est écrit (classe à plusieurs niveaux, élève à classer)", () => {
  assert.deepStrictEqual(ecrituresEntre(doubleNiveau(), doubleNiveau()), []);
});

test("Choix 32 : classer un élève « à classer » écrit son seul niveau", () => {
  const apres = classerEleve(doubleNiveau(), "zia", "GS");
  assert.deepStrictEqual(apres.eleves.find(e => e.id === "zia"), { id: "zia", prenom: "Zia", niveau: "GS", niveauEnLigne: "GS" });
  assert.deepStrictEqual(ecrituresEntre(doubleNiveau(), apres), [{ doc: "eleve", id: "zia", champs: [{ chemin: ["niveau"], valeur: "GS" }] }]);
});

test("US-6.4 : changer le niveau d'un élève écrit son seul niveau, jamais ses évaluations", () => {
  const apres = classerEleve(doubleNiveau(), "noe", "MS");
  assert.deepStrictEqual(ecrituresEntre(doubleNiveau(), apres), [{ doc: "eleve", id: "noe", champs: [{ chemin: ["niveau"], valeur: "MS" }] }]);
  assert.deepStrictEqual(apres.evals.noe, doubleNiveau().evals.noe, "les notes de GS restent (choix 35)");
});

test("US-6.1 et choix 32 : ajouter un niveau n'écrit que la classe ; un élève lu au seul niveau devient « à classer », sans écriture", () => {
  const une = () => etatDepuisDocs({ niveaux: ["GS"] }, [{ id: "a", prenom: "Léa", creeLe: 1 }, { id: "b", prenom: "Noé", creeLe: 2, niveau: "GS" }]);
  assert.deepStrictEqual(une().eleves.map(e => e.niveau), ["GS", "GS"]);
  const apres = appliquerNiveaux(une(), ["MS", "GS"]);
  assert.deepStrictEqual(apres.eleves.map(e => e.niveau), [null, "GS"]);
  assert.deepStrictEqual(ecrituresEntre(une(), apres), [{ doc: "classe", champs: [{ chemin: ["niveaux"], valeur: ["MS", "GS"] }] }]);
});

test("Choix 31 : décocher le dernier niveau est refusé ; un niveau sans élève se décoche ; un niveau avec élèves demande où les passer", () => {
  const etat = doubleNiveau();
  assert.deepStrictEqual(decocherNiveau(etatDepuisDocs({ niveaux: ["GS"] }, []), "GS"), { refus: "Ta classe a au moins un niveau." });
  assert.deepStrictEqual(decocherNiveau(etat, "PS"), { eleves: [], restants: ["MS", "GS"] });
  assert.deepStrictEqual(decocherNiveau(etat, "MS"), { eleves: ["lea"], restants: ["GS"] });
});

test("Choix 31 : décocher la MS et passer ses élèves en GS : la classe et le niveau de chaque élève déplacé, jamais evals ; l'élève à classer est lu en GS sans écriture", () => {
  const apres = deplacerEtDecocher(doubleNiveau(), "MS", "GS");
  assert.deepStrictEqual(apres.classe.niveaux, ["GS"]);
  assert.deepStrictEqual(apres.eleves.map(e => [e.id, e.niveau]), [["lea", "GS"], ["noe", "GS"], ["zia", "GS"]]);
  assert.deepStrictEqual(ecrituresEntre(doubleNiveau(), apres), [
    { doc: "classe", champs: [{ chemin: ["niveaux"], valeur: ["GS"] }] },
    { doc: "eleve", id: "lea", champs: [{ chemin: ["niveau"], valeur: "GS" }] },
  ]);
  assert.deepStrictEqual(apres.evals.lea, doubleNiveau().evals.lea, "les notes de MS restent (choix 35)");
});

test("US-3.3 et choix 33 : un élève créé s'écrit avec son niveau", () => {
  const apres = doubleNiveau();
  apres.eleves = [...apres.eleves, { id: "ines", prenom: "Inès", niveau: "MS", niveauEnLigne: "MS" }];
  assert.deepStrictEqual(ecrituresEntre(doubleNiveau(), apres), [{ doc: "eleve", id: "ines", creer: { prenom: "Inès", niveau: "MS" } }]);
});

test("Choix 38 : une compétence ajoutée s'écrit sous son identifiant de niveau, sans champ de niveau", () => {
  const apres = doubleNiveau();
  apres.persos = [...apres.persos, { id: "ms-perso-m4k9", domaineId: "ms-langage", sousDomaineId: null, libelle: "Chanter", court: "Chanter", exemple: "", niveau: "MS" }];
  assert.deepStrictEqual(ecrituresEntre(doubleNiveau(), apres), [{ doc: "classe", champs: [
    { chemin: ["persos", "ms-perso-m4k9"], valeur: { domaineId: "ms-langage", sousDomaineId: null, libelle: "Chanter", exemple: "" } },
  ] }]);
});

test("DC-48 : relire ce qu'on vient d'écrire redonne le même état (niveaux de la classe et des élèves)", () => {
  const apres = classerEleve(deplacerEtDecocher(doubleNiveau(), "MS", "GS"), "noe", "GS");
  const relu = etatDepuisDocs({ classe: { nom: "Les Lilas" }, niveaux: ["GS"] }, [
    { id: "lea", prenom: "Léa", creeLe: 1, niveau: "GS", evals: doubleNiveau().evals.lea },
    { id: "noe", prenom: "Noé", creeLe: 2, niveau: "GS", evals: doubleNiveau().evals.noe },
    { id: "zia", prenom: "Zia", creeLe: 3 },
  ]);
  assert.deepStrictEqual(relu, apres);
  assert.deepStrictEqual(ecrituresEntre(apres, relu), []);
});

test("Choix 39 : recocher un niveau : les élèves enregistrés à ce niveau y reviennent, et l'écran peut les compter", () => {
  const docs = [{ id: "a", prenom: "Léa", creeLe: 1, niveau: "PS" }, { id: "b", prenom: "Noé", creeLe: 2, niveau: "GS" }, { id: "c", prenom: "Ana", creeLe: 3 }];
  const deux = etatDepuisDocs({ niveaux: ["MS", "GS"] }, docs);
  assert.deepStrictEqual(elevesQuiReviennent(deux, "PS").map(e => e.prenom), ["Léa"], "Léa, enregistrée en PS, est « à classer »");
  assert.deepStrictEqual(elevesQuiReviennent(deux, "MS"), [], "personne n'est enregistré en MS");
  const une = etatDepuisDocs({ niveaux: ["GS"] }, docs);
  assert.deepStrictEqual(elevesQuiReviennent(une, "PS").map(e => e.prenom), ["Léa"], "Léa est lue en GS, seul niveau de la classe");
  assert.strictEqual(appliquerNiveaux(une, ["PS", "GS"]).eleves.find(e => e.id === "a").niveau, "PS");
});
