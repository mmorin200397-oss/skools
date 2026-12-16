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

// DC-31 et RD-7 (tranche 2) : en plus des marques, aucun libellé complet de 25 caractères ou plus de l'ancien programme.
// Le fichier de référence n'existe que sur le PC (ancienne-version/, hors Git) : s'il manque, le test échoue, il ne passe jamais à vide.
const REFERENCE = path.join(RACINE, "ancienne-version", "sources", "programme-" + MARQUES[0] + ".json");

function libellesAnciens() {
  assert.ok(fs.existsSync(REFERENCE), `fichier de référence absent (${path.relative(RACINE, REFERENCE)}) : contrôle des libellés impossible`);
  const brut = JSON.parse(fs.readFileSync(REFERENCE, "utf8"));
  const libelles = new Set();
  const parcourir = (x) => {
    if (Array.isArray(x)) x.forEach(parcourir);
    else if (x && typeof x === "object") {
      for (const [cle, v] of Object.entries(x)) {
        if (["libelle", "court", "exemple"].includes(cle) && typeof v === "string" && v.trim().length >= 25) libelles.add(v.trim().toLowerCase());
        else parcourir(v);
      }
    }
  };
  parcourir(brut.domaines);
  return [...libelles];
}

const libellesTrouves = (texte, libelles) => { const bas = texte.toLowerCase(); return libelles.filter((l) => bas.includes(l)); };

test("RD-7 : le détecteur repère un libellé repris mot pour mot", () => {
  const libelles = libellesAnciens();
  assert.ok(libelles.length > 50, `seulement ${libelles.length} libellés lus dans la référence`);
  assert.deepStrictEqual(libellesTrouves(`x ${libelles[0].toUpperCase()} y`, libelles), [libelles[0]]);
  assert.deepStrictEqual(libellesTrouves("Compétence écrite de zéro pour Skools, sans reprise.", libelles), []);
});

test("RD-7 : aucun fichier suivi par Git ne reprend un libellé de l'ancien programme", () => {
  const libelles = libellesAnciens();
  const fichiers = git("ls-files", "-z").split("\0").filter(Boolean);
  const fautifs = fichiers.filter((f) => libellesTrouves(fs.readFileSync(path.join(RACINE, f), "utf8"), libelles).length);
  assert.deepStrictEqual(fautifs, []);
});

test("RD-7 : l'historique Git ne reprend aucun libellé de l'ancien programme", () => {
  assert.deepStrictEqual(libellesTrouves(git("log", "--all", "-p", "--no-color"), libellesAnciens()), []);
});

test("l'historique Git ne contient pas l'ancien programme", () => {
  const historique = git("log", "--all", "-p", "--no-color");
  assert.ok(historique.length > 0, "le dépôt n'a aucun commit");
  assert.deepStrictEqual(marquesTrouvees(historique), []);
});
