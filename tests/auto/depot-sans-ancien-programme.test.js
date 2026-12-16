// US-7 et DC-6 : le dépôt sera public, l'ancien programme GS repris d'un blog ne doit jamais y entrer,
// ni dans les fichiers suivis par Git, ni dans l'historique.
const { test } = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const RACINE = path.resolve(__dirname, "..", "..");
// Marques coupées en morceaux pour que ce fichier ne se signale pas lui-même.
const MARQUES = [["ali", "ssia"], ["lamaternelle", "pailletee"], ["maternelle ", "paillet"]].map(m => m.join(""));

function marquesTrouvees(texte) {
  const bas = texte.toLowerCase();
  return MARQUES.filter(m => bas.includes(m));
}

function git(...args) {
  return execFileSync("git", args, { cwd: RACINE, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

test("le détecteur repère une mention de l'ancien programme", () => {
  assert.deepStrictEqual(marquesTrouvees("Programmation : " + MARQUES[0].toUpperCase()), [MARQUES[0]]);
  assert.deepStrictEqual(marquesTrouvees("Compétences de GS, sans source extérieure"), []);
});

test("aucun fichier suivi par Git ne mentionne l'ancien programme", () => {
  const fichiers = git("ls-files", "-z").split("\0").filter(Boolean);
  assert.ok(fichiers.length > 0, "le dépôt ne suit aucun fichier");
  const fautifs = fichiers.filter(f => marquesTrouvees(fs.readFileSync(path.join(RACINE, f), "latin1")).length);
  assert.deepStrictEqual(fautifs, []);
});

test("l'historique Git ne contient pas l'ancien programme", () => {
  const historique = git("log", "--all", "-p", "--no-color");
  assert.ok(historique.length > 0, "le dépôt n'a aucun commit");
  assert.deepStrictEqual(marquesTrouvees(historique), []);
});
