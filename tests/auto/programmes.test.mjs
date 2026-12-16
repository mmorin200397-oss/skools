// Tranche 4 : format des programmes PS, MS et GS (DC-50, US-7.2). Fichiers inventés seulement.
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { verifierProgramme } from "../../docs/js/logique.js";

const DOSSIER = new URL("../../docs/programmes/", import.meta.url);
const lire = (nom) => JSON.parse(readFileSync(new URL(nom, DOSSIER), "utf8"));
const FICHIERS = { PS: "ps-invente.json", MS: "ms-invente.json", GS: "gs-invente.json" };

const idsDe = (brut) => {
  const ids = [];
  for (const d of brut.domaines) {
    ids.push(d.id);
    for (const c of d.competences || []) ids.push(c.id);
    for (const s of d.sousDomaines || []) {
      ids.push(s.id);
      for (const c of s.competences) ids.push(c.id);
    }
  }
  return ids;
};
const competencesDe = (brut) => brut.domaines.flatMap(d => [...(d.competences || []), ...(d.sousDomaines || []).flatMap(s => s.competences)]);

const bon = () => ({
  programme: { titre: "Essai", note: "Inventé", niveau: "MS" },
  domaines: [
    { id: "ms-langage", nom: "Langage", court: "Langage", sousDomaines: [
      { id: "ms-langage-oral", nom: "À l'oral", competences: [{ id: "ms-langage-001", libelle: "Dire", periodes: [1, 2] }] },
    ] },
    { id: "ms-corps", nom: "Corps", court: "Corps", competences: [{ id: "ms-corps-001", libelle: "Courir", exemple: "Dans la cour" }] },
  ],
});

test("US-7.2 : un programme bien formé n'a aucun défaut", () => {
  assert.deepStrictEqual(verifierProgramme(bon(), "MS"), []);
});

test("US-7.2 : identifiant sans le préfixe du niveau, mal formé ou en double, refusé", () => {
  const p = bon();
  p.domaines[1].competences.push({ id: "gs-corps-002", libelle: "Sauter" });
  p.domaines[1].competences.push({ id: "ms-corps-1", libelle: "Lancer" });
  p.domaines[1].competences.push({ id: "ms-corps-001", libelle: "Doublon" });
  p.domaines[0].sousDomaines[0].competences.push({ id: "ms-corps-003", libelle: "Pas dans son domaine" });
  const d = verifierProgramme(p, "MS");
  assert.ok(d.some(x => x.includes("gs-corps-002")), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-corps-1")), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-corps-001") && /double/.test(x)), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-corps-003")), d.join("\n"));
});

test("US-7.2 : domaine, sous-domaine et en-tête mal formés, refusés", () => {
  const p = bon();
  p.programme.niveau = "GS";
  p.domaines[0].id = "ms-Langage";
  p.domaines[0].sousDomaines[0].id = "ms-autre-oral";
  delete p.domaines[1].nom;
  const d = verifierProgramme(p, "MS");
  assert.ok(d.some(x => /niveau/.test(x) && x.includes("GS")), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-Langage")), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-autre-oral")), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-corps") && /nom/.test(x)), d.join("\n"));
});

test("Choix 38 : le mot « perso » est réservé aux compétences ajoutées", () => {
  const p = bon();
  p.domaines.push({ id: "ms-perso", nom: "Perso", court: "Perso", competences: [{ id: "ms-perso-001", libelle: "X" }] });
  const d = verifierProgramme(p, "MS");
  assert.ok(d.some(x => x.includes("ms-perso")), d.join("\n"));
});

test("US-7.2 : libellé vide, périodes hors de 1 à 5, domaine sans compétence, refusés", () => {
  const p = bon();
  p.domaines[1].competences[0].libelle = "  ";
  p.domaines[0].sousDomaines[0].competences[0].periodes = [0, 6, 2.5];
  p.domaines.push({ id: "ms-vide", nom: "Vide", court: "Vide", competences: [] });
  const d = verifierProgramme(p, "MS");
  assert.ok(d.some(x => x.includes("ms-corps-001") && /libellé/.test(x)), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-langage-001") && /période/.test(x)), d.join("\n"));
  assert.ok(d.some(x => x.includes("ms-vide")), d.join("\n"));
});

test("US-7.2 : un fichier illisible donne un défaut, sans planter", () => {
  for (const brut of [null, "texte", { programme: {} }, { programme: { titre: "x", niveau: "MS" }, domaines: "non" }]) {
    assert.ok(verifierProgramme(brut, "MS").length > 0, JSON.stringify(brut));
  }
});

test("US-7.2 : les trois programmes de docs/programmes/ n'ont aucun défaut, et leur en-tête dit leur niveau", () => {
  assert.deepStrictEqual(readdirSync(DOSSIER).filter(n => n.endsWith(".json")).sort(), Object.values(FICHIERS).sort());
  for (const [niveau, nom] of Object.entries(FICHIERS)) {
    const brut = lire(nom);
    assert.deepStrictEqual(verifierProgramme(brut, niveau), [], nom);
    assert.strictEqual(brut.programme.niveau, niveau, nom);
  }
});

test("US-7.2 : aucun identifiant n'apparaît dans deux programmes", () => {
  const vus = new Map();
  for (const nom of Object.values(FICHIERS)) {
    for (const id of idsDe(lire(nom))) {
      assert.ok(!vus.has(id), `${id} dans ${nom} et ${vus.get(id)}`);
      vus.set(id, nom);
    }
  }
});

test("US-7.2 : les identifiants de gs-invente.json de la tranche 3 existent encore (jamais renumérotés)", () => {
  const figes = JSON.parse(readFileSync(new URL("jeux/ids-gs-invente-v2.json", import.meta.url), "utf8")).ids;
  assert.ok(figes.length >= 15);
  const actuels = new Set(competencesDe(lire(FICHIERS.GS)).map(c => c.id));
  for (const id of figes) assert.ok(actuels.has(id), id);
});
