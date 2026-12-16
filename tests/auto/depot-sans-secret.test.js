// EG-5 et DC-16 : le dépôt sera public. Aucun secret dans les fichiers suivis par Git ou prêts à l'être,
// et aucun innerHTML dans le code de la page (tout texte s'affiche par textContent).
const { test } = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const RACINE = path.resolve(__dirname, "..", "..");

// Des valeurs de secrets, pas de simples mots : la bibliothèque Firebase cite « refresh_token » comme nom de champ.
const MOTIFS_DE_SECRET = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /"private_key"\s*:/,
  /"type"\s*:\s*"service_account"/,
  /client_secret["']?\s*[:=]\s*["'][^"']{8,}/,
  /refresh_token["']?\s*[:=]\s*["'][A-Za-z0-9._\/\-]{20,}/,
];
const NOMS_INTERDITS = [/(^|\/)\.env$/, /(^|\/)\.env\./, /debug\.log$/, /(^|\/)\.firebase\//];

function secretsTrouves(texte) {
  return MOTIFS_DE_SECRET.filter((m) => m.test(texte)).map(String);
}

// Fichiers suivis, et fichiers nouveaux non exclus par .gitignore (ceux qu'un « git add » ferait entrer).
function fichiersDuDepot() {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: RACINE, encoding: "utf8" })
    .split("\0").filter(Boolean).filter((f) => fs.existsSync(path.join(RACINE, f)));
}

// Exemples coupés en morceaux pour que ce fichier ne se signale pas lui-même.
const morceaux = (...m) => m.join("");

test("EG-5 : le détecteur repère une clé privée et un jeton, pas un simple nom de champ", () => {
  assert.strictEqual(secretsTrouves(morceaux('{"private_', 'key": "x"}')).length, 1);
  assert.strictEqual(secretsTrouves(morceaux("-----BEGIN RSA PRIVATE ", "KEY-----")).length, 1);
  assert.strictEqual(secretsTrouves(morceaux('"refresh_', 'token": "1//0gAbCdEfGhIjKlMnOpQrStUv"')).length, 1);
  assert.strictEqual(secretsTrouves('grant_type=refresh_token&refresh_token="+e').length, 0);
});

test("EG-5 : aucun fichier du dépôt ne contient de secret", () => {
  const fautifs = fichiersDuDepot().filter((f) => secretsTrouves(fs.readFileSync(path.join(RACINE, f), "latin1")).length);
  assert.deepStrictEqual(fautifs, []);
});

test("EG-5 : ni .env, ni journal de firebase-tools, ni cache .firebase dans le dépôt", () => {
  const fautifs = fichiersDuDepot().filter((f) => NOMS_INTERDITS.some((m) => m.test(f)));
  assert.deepStrictEqual(fautifs, []);
});

// DC-26 (tranche 2) : les écrans repris de l'ancienne version dessinent du HTML en texte, dans ecrans.js seulement,
// chaque texte passant par esc() (testé dans logique.test.mjs). Ailleurs, textContent seulement.
test("DC-16 et DC-26 : innerHTML et outerHTML seulement dans ecrans.js", () => {
  const dossier = path.join(RACINE, "docs", "js");
  const fichiers = fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => f.endsWith(".js")) : [];
  assert.ok(fichiers.includes("ecrans.js"), "docs/js/ecrans.js manque");
  const fautifs = fichiers.filter((f) => f !== "ecrans.js"
    && /\b(innerHTML|outerHTML|insertAdjacentHTML)\b/.test(fs.readFileSync(path.join(dossier, f), "utf8")));
  assert.deepStrictEqual(fautifs, []);
});
