// Skools, tranche 7 (DC-77) : calcule la version de l'appli et la liste des fichiers gardés pour le hors ligne,
// puis les réécrit dans sw.js et js/version.js. À lancer après tout changement dans docs/ :
//   node outils/version-sw.mjs            (docs/, liste lue par Git)
//   node outils/version-sw.mjs <dossier>  (copie d'essai hors Git, liste lue sur le disque)
// Ce n'est pas une compilation : les fichiers de l'appli sont servis tels quels.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, relative, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HORS_EMPREINTE = "js/version.js"; // il contient l'empreinte
// Ni sw.js (il porte la liste), ni l'outil d'essai, ni les fichiers cachés (.nojekyll).
const ecarte = (chemin) => chemin === "sw.js" || /(^|\/)(essai-|\.)/.test(chemin);

export function listerFichiers(dossier, { git = false } = {}) {
  let chemins;
  if (git) {
    // Lancé depuis le dossier, git donne les chemins relatifs à lui.
    chemins = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "."], { cwd: dossier, encoding: "utf8" })
      .split("\0").filter(Boolean)
      .filter((f) => existsSync(join(dossier, f))); // supprimé mais pas encore commité
  } else {
    chemins = readdirSync(dossier, { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile())
      .map((d) => relative(dossier, join(d.parentPath ?? d.path, d.name)).split(sep).join("/"));
  }
  return [...new Set(chemins)].filter((f) => !ecarte(f)).sort();
}

// SHA-256 de « chemin \n taille \n octets » pour chaque fichier, dans l'ordre de la liste ; 12 caractères hexadécimaux.
// Même calcul que calculerEmpreinte dans sw.js (testé).
export function empreinte(dossier, fichiers) {
  const h = createHash("sha256");
  for (const f of [...fichiers].sort()) {
    if (f === HORS_EMPREINTE) continue;
    const octets = readFileSync(join(dossier, f));
    h.update(`${f}\n${octets.length}\n`, "utf8");
    h.update(octets);
  }
  return h.digest("hex").slice(0, 12);
}

export function mettreAJour(dossier, { git = false } = {}) {
  const fichiers = listerFichiers(dossier, { git });
  const version = empreinte(dossier, fichiers);
  const cheminSw = join(dossier, "sw.js");
  const sw = readFileSync(cheminSw, "utf8");
  const liste = "const FICHIERS = [\n" + fichiers.map((f) => `  ${JSON.stringify(f)},\n`).join("") + "];";
  const nouveau = sw
    .replace(/^const VERSION = "[^"]*";/m, () => `const VERSION = "${version}";`)
    .replace(/^const FICHIERS = \[[\s\S]*?\];/m, () => liste); // fonction : un « $ » d'un nom de fichier reste tel quel
  if (!/^const VERSION = /m.test(sw) || !/^const FICHIERS = \[/m.test(sw)) throw new Error(cheminSw + " : VERSION ou FICHIERS introuvable.");
  writeFileSync(cheminSw, nouveau);
  writeFileSync(join(dossier, "js", "version.js"), `export const VERSION = "${version}";\n`);
  return { version, fichiers };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ici = dirname(fileURLToPath(import.meta.url));
  const dossier = process.argv[2] ? resolve(process.argv[2]) : join(ici, "..", "docs");
  const { version, fichiers } = mettreAJour(dossier, { git: !process.argv[2] });
  console.log(`Version ${version}, ${fichiers.length} fichiers, écrite dans ${join(dossier, "sw.js")} et js/version.js.`);
}
