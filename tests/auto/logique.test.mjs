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
