// Tranche 6 : page « Tes données » (US-8.1, EG-7, choix 28, 42, 46 ; DC-66). Page fixe, sans script.
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../../docs/donnees.html", import.meta.url), "utf8");
const texte = page.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ");
const contient = (...morceaux) => morceaux.forEach((m) => assert.ok(texte.includes(m), `manque : « ${m} »`));

test("US-8.1 et EG-7 : ce qui est gardé, et où", () => {
  contient("prénoms", "niveaux", "évaluations", "Paris", "États-Unis", "Firebase Authentication", "mot de passe");
});

test("Choix 42 : qui peut accéder aux données", () => {
  contient("administrateur", "console Firebase", "Google", "autres instits");
});

test("Choix 10, 27, 28 : la copie sur l'appareil, effacée à la déconnexion, et le cache effacé par le navigateur", () => {
  contient("Se déconnecter", "hors ligne", "navigateur");
});

test("US-8.1 et choix 46, 48 : comment tout supprimer, sa limite, la sauvegarde et les fichiers téléchargés", () => {
  contient("Supprimer mon compte", "une heure", "Télécharger mes données", "Importer une sauvegarde", "téléchargements");
});

test("DC-66 : page fixe sans script, avec un retour à Skools", () => {
  assert.ok(!/<script/i.test(page), "aucun script");
  assert.ok(!/\son[a-z]+\s*=/i.test(page), "aucun attribut d'événement");
  assert.match(page, /href="\.\/"/);
  assert.match(page, /<html lang="fr">/);
});

test("DC-66 : l'écran de connexion donne le lien vers « Tes données »", () => {
  assert.match(readFileSync(new URL("../../docs/index.html", import.meta.url), "utf8"), /href="donnees\.html"/);
});
