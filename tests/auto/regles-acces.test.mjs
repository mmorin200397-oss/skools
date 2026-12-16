// Tranche 1 : règles d'accès Firestore et comptes, prouvées sur le projet Firebase de DÉVELOPPEMENT
// (US-3.2, US-1.2, US-1.3, DC-12, DC-13, DC-20), par les API REST de Firebase, sans dépendance.
// Les règles testées sont celles envoyées sur le projet : lancer d'abord la commande de vérification
// de AGENTS.md, qui envoie firebase/firestore.rules puis lance les tests.
import { test, before, after } from "node:test";
import assert from "node:assert";
import { randomBytes } from "node:crypto";
import { CONFIG_DEV } from "../../docs/js/config.js";
import { lireSauvegarde, planImport, supprimerCompte, classeEnLigne, octets as octetsJson } from "../../docs/js/logique.js";

const PROJET_DE_DEV = "skools-dev-bf09c";
// Garde : ce test crée et supprime des comptes et des documents. Jamais ailleurs que sur le projet de dev.
if (CONFIG_DEV.projectId !== PROJET_DE_DEV) {
  throw new Error(`Refus : le test d'accès ne tourne que sur ${PROJET_DE_DEV}, pas sur ${CONFIG_DEV.projectId}`);
}

const CLE = CONFIG_DEV.apiKey;
const AUTH = "https://identitytoolkit.googleapis.com/v1/accounts";
const RACINE_DOCS = `projects/${PROJET_DE_DEV}/databases/(default)/documents`;
const BASE = `https://firestore.googleapis.com/v1/${RACINE_DOCS}`;

const unique = `${Date.now()}-${randomBytes(3).toString("hex")}`;
const motDePasse = () => randomBytes(15).toString("base64url"); // 20 caractères, tiré au hasard à chaque exécution
const comptes = []; // { mail, mdp, jeton, uid } : tous supprimés dans after()

// ---------- Outils REST ----------
async function appel(url, { methode = "GET", jeton, corps } = {}) {
  const entetes = { "content-type": "application/json" };
  if (jeton) entetes.authorization = `Bearer ${jeton}`;
  const r = await fetch(url, { method: methode, headers: entetes, body: corps ? JSON.stringify(corps) : undefined });
  let json = null;
  try { json = await r.json(); } catch { /* réponse vide */ }
  return { statut: r.status, json };
}

const auth = (action, corps) => appel(`${AUTH}:${action}?key=${CLE}`, { methode: "POST", corps });
const erreurAuth = (rep) => rep.json?.error?.message ?? "";

async function inscrire(nom) {
  const mail = `skools-test-${nom}-${unique}@example.com`;
  const mdp = motDePasse();
  const rep = await auth("signUp", { email: mail, password: mdp, returnSecureToken: true });
  assert.strictEqual(rep.statut, 200, `inscription de ${nom} : ${erreurAuth(rep)}`);
  const compte = { mail, mdp, jeton: rep.json.idToken, uid: rep.json.localId };
  comptes.push(compte);
  return compte;
}

const texte = (v) => ({ stringValue: v });
const nomComplet = (chemin) => `${RACINE_DOCS}/${chemin}`;

// Création comme le fera la page : document absent exigé, creeLe = heure du serveur.
function creer(chemin, champs, jeton, { avecCreeLe = true } = {}) {
  const ecriture = { update: { name: nomComplet(chemin), fields: champs }, currentDocument: { exists: false } };
  if (avecCreeLe) ecriture.updateTransforms = [{ fieldPath: "creeLe", setToServerValue: "REQUEST_TIME" }];
  return appel(`${BASE}:commit`, { methode: "POST", jeton, corps: { writes: [ecriture] } });
}

function modifier(chemin, champs, jeton) {
  const masque = Object.keys(champs).map((c) => `updateMask.fieldPaths=${encodeURIComponent(c)}`).join("&");
  return appel(`${BASE}/${chemin}?${masque}&currentDocument.exists=true`, { methode: "PATCH", jeton, corps: { fields: champs } });
}

const lire = (chemin, jeton) => appel(`${BASE}/${chemin}`, { jeton });
const supprimer = (chemin, jeton) => appel(`${BASE}/${chemin}`, { methode: "DELETE", jeton });
const requeteTousLesEleves = (jeton) =>
  appel(`${BASE}:runQuery`, { methode: "POST", jeton, corps: { structuredQuery: { from: [{ collectionId: "eleves", allDescendants: true }] } } });

// ---------- Données de A, préparées une fois ----------
let A, B;
const classeA = () => `instits/${A.uid}`;
const elevesA = () => `instits/${A.uid}/eleves`;
let eleveA; // chemin d'un élève de A

before(async () => {
  A = await inscrire("a");
  B = await inscrire("b");
});

after(async () => {
  // Nettoyage même si un test a échoué : documents d'abord, comptes ensuite.
  for (const c of comptes) {
    const liste = await lire(`instits/${c.uid}/eleves?pageSize=300`, c.jeton);
    for (const doc of liste.json?.documents ?? []) {
      await supprimer(doc.name.slice(RACINE_DOCS.length + 1), c.jeton);
    }
    await supprimer(`instits/${c.uid}`, c.jeton);
    // Chemins qu'une règle trop large aurait pu laisser écrire (refus attendu : 403 ou 404).
    await supprimer(`instits/${c.uid}/autres/x-${unique}`, c.jeton);
    await supprimer(`autres/x-${unique}`, c.jeton);
  }
  for (const c of comptes) {
    const rep = await auth("delete", { idToken: c.jeton });
    if (rep.statut !== 200) console.error(`Compte de test non supprimé (${c.mail}) : ${erreurAuth(rep)}`);
  }
});

// ---------- Comptes (US-1, DC-13) ----------
test("US-1.2 : un mail déjà utilisé est refusé par Firebase (EMAIL_EXISTS)", async () => {
  const rep = await auth("signUp", { email: A.mail, password: motDePasse(), returnSecureToken: true });
  assert.strictEqual(rep.statut, 400);
  assert.strictEqual(erreurAuth(rep), "EMAIL_EXISTS");
});

test("US-1.3 : mauvais mot de passe et mail inconnu donnent la même erreur", async () => {
  const mauvais = await auth("signInWithPassword", { email: A.mail, password: motDePasse(), returnSecureToken: true });
  const inconnu = await auth("signInWithPassword", { email: `skools-test-inconnu-${unique}@example.com`, password: motDePasse(), returnSecureToken: true });
  assert.strictEqual(mauvais.statut, 400);
  assert.strictEqual(erreurAuth(mauvais), "INVALID_LOGIN_CREDENTIALS");
  assert.strictEqual(erreurAuth(inconnu), erreurAuth(mauvais));
});

test("US-1.3 : le bon mot de passe connecte", async () => {
  const rep = await auth("signInWithPassword", { email: A.mail, password: A.mdp, returnSecureToken: true });
  assert.strictEqual(rep.statut, 200);
  assert.strictEqual(rep.json.localId, A.uid);
});

test("DC-13 : Firebase refuse un mot de passe de 7 caractères", async () => {
  const mail = `skools-test-court-${unique}@example.com`;
  const rep = await auth("signUp", { email: mail, password: "Ab3$xyz", returnSecureToken: true });
  if (rep.statut === 200) comptes.push({ mail, jeton: rep.json.idToken, uid: rep.json.localId });
  assert.strictEqual(rep.statut, 400, "compte créé avec 7 caractères : la règle de mot de passe n'est pas imposée");
  assert.match(erreurAuth(rep), /PASSWORD_DOES_NOT_MEET_REQUIREMENTS/);
});

// ---------- Contrôles positifs : A chez lui (US-3.1, DC-12) ----------
test("US-3.2 : B et un visiteur ne peuvent pas créer la classe de A à sa place", async () => {
  assert.strictEqual((await creer(classeA(), {}, B.jeton)).statut, 403);
  assert.strictEqual((await creer(classeA(), {}, null)).statut, 403);
});

test("DC-12 : A crée, lit et garde sa classe", async () => {
  const cree = await creer(classeA(), {}, A.jeton);
  assert.strictEqual(cree.statut, 200, JSON.stringify(cree.json));
  const lu = await lire(classeA(), A.jeton);
  assert.strictEqual(lu.statut, 200);
  assert.ok(lu.json.fields.creeLe.timestampValue, "creeLe posé par le serveur");
  // Réécrire la même date est permis ; la changer ou ajouter un champ inconnu ne l'est pas (DC-20).
  assert.strictEqual((await modifier(classeA(), { creeLe: lu.json.fields.creeLe }, A.jeton)).statut, 200);
  assert.strictEqual((await modifier(classeA(), { creeLe: { timestampValue: "2020-01-01T00:00:00Z" } }, A.jeton)).statut, 403);
  assert.strictEqual((await modifier(classeA(), { pirate: texte("x") }, A.jeton)).statut, 403);
});

test("DC-12 : A crée, liste, lit, modifie et supprime ses élèves", async () => {
  const cree = await creer(`${elevesA()}/zoe-${unique}`, { prenom: texte("Zoé") }, A.jeton);
  assert.strictEqual(cree.statut, 200, JSON.stringify(cree.json));
  eleveA = `${elevesA()}/zoe-${unique}`;
  const liste = await lire(elevesA(), A.jeton);
  assert.strictEqual(liste.statut, 200);
  assert.strictEqual(liste.json.documents.length, 1);
  assert.strictEqual((await lire(eleveA, A.jeton)).json.fields.prenom.stringValue, "Zoé");
  assert.strictEqual((await modifier(eleveA, { prenom: texte("Zoé-Lou") }, A.jeton)).statut, 200);
  const jetable = `${elevesA()}/jetable-${unique}`;
  assert.strictEqual((await creer(jetable, { prenom: texte("Tom") }, A.jeton)).statut, 200);
  assert.strictEqual((await supprimer(jetable, A.jeton)).statut, 200);
  assert.strictEqual((await lire(jetable, A.jeton)).statut, 404);
});

test("US-3.3 : le prénom de 40 caractères passe, 41, vide ou fait d'espaces est refusé par la base", async () => {
  const ok = (n, p) => creer(`${elevesA()}/${n}-${unique}`, { prenom: texte(p) }, A.jeton);
  assert.strictEqual((await ok("e40", "é".repeat(40))).statut, 200, "40 « é »");
  // La base compte un émoji pour deux caractères (constaté le 2026-12-16) ; la page compte de même.
  assert.strictEqual((await ok("emoji20", "😀".repeat(20))).statut, 200, "20 émojis");
  assert.strictEqual((await ok("emoji21", "😀".repeat(21))).statut, 403, "21 émojis");
  assert.strictEqual((await ok("e41", "é".repeat(41))).statut, 403, "41 « é »");
  assert.strictEqual((await ok("vide", "")).statut, 403, "vide");
  assert.strictEqual((await ok("espaces", "    ")).statut, 403, "espaces");
  assert.strictEqual((await modifier(eleveA, { prenom: texte("x".repeat(41)) }, A.jeton)).statut, 403, "modification à 41");
});

test("DC-20 : la base refuse un champ inconnu, un prénom qui n'est pas un texte et un élève sans date du serveur", async () => {
  const c = (n, champs, o) => creer(`${elevesA()}/${n}-${unique}`, champs, A.jeton, o);
  assert.strictEqual((await c("pirate", { prenom: texte("Léo"), pirate: texte("x".repeat(1000)) })).statut, 403);
  assert.strictEqual((await c("nombre", { prenom: { integerValue: "7" } })).statut, 403);
  assert.strictEqual((await c("sansdate", { prenom: texte("Léo") }, { avecCreeLe: false })).statut, 403);
  assert.strictEqual((await c("fausse-date", { prenom: texte("Léo"), creeLe: { timestampValue: "2020-01-01T00:00:00Z" } }, { avecCreeLe: false })).statut, 403);
});

// ---------- Isolement : B et un visiteur chez A (US-3.2) ----------
for (const [qui, jeton] of [["B", () => B.jeton], ["un visiteur non connecté", () => null]]) {
  test(`US-3.2 : ${qui} ne lit rien chez A (403 exact, jamais 404)`, async () => {
    assert.ok(eleveA, "l'élève de A n'a pas été créé : pas de preuve d'isolement");
    assert.strictEqual((await lire(classeA(), jeton())).statut, 403, "lecture de la classe");
    assert.strictEqual((await lire(eleveA, jeton())).statut, 403, "lecture d'un élève");
    assert.strictEqual((await lire(elevesA(), jeton())).statut, 403, "liste des élèves");
    assert.strictEqual((await lire("instits", jeton())).statut, 403, "liste des classes");
    assert.strictEqual((await requeteTousLesEleves(jeton())).statut, 403, "requête sur tous les élèves");
  });

  test(`US-3.2 : ${qui} ne peut ni créer, ni modifier, ni supprimer chez A`, async () => {
    assert.ok(eleveA, "l'élève de A n'a pas été créé : pas de preuve d'isolement");
    assert.strictEqual((await creer(`${elevesA()}/intrus-${unique}`, { prenom: texte("Intrus") }, jeton())).statut, 403, "création d'un élève");
    assert.strictEqual((await modifier(eleveA, { prenom: texte("Piraté") }, jeton())).statut, 403, "modification d'un élève");
    assert.strictEqual((await modifier(classeA(), { creeLe: { timestampValue: "2020-01-01T00:00:00Z" } }, jeton())).statut, 403, "modification de la classe");
    assert.strictEqual((await supprimer(eleveA, jeton())).statut, 403, "suppression d'un élève");
    assert.strictEqual((await supprimer(classeA(), jeton())).statut, 403, "suppression de la classe");
    // Rien n'a bougé chez A.
    assert.strictEqual((await lire(eleveA, A.jeton)).json.fields.prenom.stringValue, "Zoé-Lou");
    assert.strictEqual((await lire(`${elevesA()}/intrus-${unique}`, A.jeton)).statut, 404);
    assert.strictEqual((await lire(classeA(), A.jeton)).statut, 200);
  });
}

// ---------- A hors de chez lui (règle trop large) ----------
test("DC-12 : A est refusé hors de sa classe et sur une requête de tous les élèves", async () => {
  assert.strictEqual((await creer(`autres/x-${unique}`, { prenom: texte("Léo") }, A.jeton)).statut, 403, "autre collection");
  assert.strictEqual((await creer(`instits/${B.uid}`, {}, A.jeton)).statut, 403, "classe de B");
  assert.strictEqual((await creer(`instits/${B.uid}/eleves/x-${unique}`, { prenom: texte("Léo") }, A.jeton)).statut, 403, "élève chez B");
  assert.strictEqual((await creer(`instits/${A.uid}/autres/x-${unique}`, { prenom: texte("Léo") }, A.jeton)).statut, 403, "autre sous-collection");
  assert.strictEqual((await lire("instits", A.jeton)).statut, 403, "liste de toutes les classes");
  assert.strictEqual((await requeteTousLesEleves(A.jeton)).statut, 403, "requête sur tous les élèves");
});

// ---------- Tranche 2 : réglages et évaluations (DC-22, DC-23, DC-25, DC-31) ----------
// Valeur JS → valeur REST de Firestore.
function enRest(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === "string") return texte(v);
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enRest) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enRest(x)])) } };
}
// Chemin de champ REST : un segment qui n'est pas un simple identifiant va entre accents graves (`gs-a-001`).
const segment = (s) => (/^[A-Za-z_][A-Za-z_0-9]*$/.test(s) ? s : "`" + s.replace(/[`\\]/g, (c) => "\\" + c) + "`");
const SUPPRIMER = Symbol("supprimer");

// Comme updateDoc(ref, chemin1, valeur1, …) : seuls les champs nommés changent ; SUPPRIMER = deleteField().
function ecrireChamps(chemin, paires, jeton) {
  const champs = {};
  for (const [segments, v] of paires) {
    if (v === SUPPRIMER) continue;
    let ici = champs;
    segments.forEach((s, i) => {
      if (i === segments.length - 1) ici[s] = enRest(v);
      else ici = (ici[s] ??= { mapValue: { fields: {} } }).mapValue.fields;
    });
  }
  const ecriture = {
    update: { name: nomComplet(chemin), fields: champs },
    updateMask: { fieldPaths: paires.map(([segments]) => segments.map(segment).join(".")) },
    currentDocument: { exists: true },
  };
  return appel(`${BASE}:commit`, { methode: "POST", jeton, corps: { writes: [ecriture] } });
}

// Comme updateDoc(ref, "masquees", arrayUnion(...)) ou arrayRemove(...).
function transformerListe(chemin, champ, valeurs, jeton, { retirer = false } = {}) {
  const transformation = { fieldPath: champ, [retirer ? "removeAllFromArray" : "appendMissingElements"]: { values: valeurs.map(enRest) } };
  const ecriture = { transform: { document: nomComplet(chemin), fieldTransforms: [transformation] }, currentDocument: { exists: true } };
  return appel(`${BASE}:commit`, { methode: "POST", jeton, corps: { writes: [ecriture] } });
}

// Taille d'un document selon la formule de Firestore (cloud.google.com/firestore/docs/storage-size).
const octets = (s) => Buffer.byteLength(s, "utf8");
function tailleValeur(v) {
  if (v === null || typeof v === "boolean") return 1;
  if (typeof v === "number") return 8;
  if (typeof v === "string") return octets(v) + 1;
  if (Array.isArray(v)) return v.reduce((t, x) => t + tailleValeur(x), 0);
  return Object.entries(v).reduce((t, [k, x]) => t + octets(k) + 1 + tailleValeur(x), 0);
}
const tailleDocument = (chemin, champs, { avecCreeLe = true } = {}) =>
  chemin.split("/").reduce((t, s) => t + octets(s) + 1, 16) + tailleValeur(champs) + (avecCreeLe ? octets("creeLe") + 1 + 8 : 0) + 32;

const champsLus = async (chemin, jeton) => (await lire(chemin, jeton)).json?.fields ?? {};
const evalRest = (n, d) => ({ n, d, h: [] });
let classeNouvelle; // classe de D, avec tous les nouveaux champs
let eleveNote; // élève de D avec des évaluations

test("DC-25 : un élève de la tranche 1 reçoit des évaluations, écrites par chemin de champ (US-4.3)", async () => {
  assert.ok(eleveA, "l'élève de A n'existe pas");
  const rep = await ecrireChamps(eleveA, [[["evals", "gs-langage-001"], evalRest("acquis", "2026-12-16")]], A.jeton);
  assert.strictEqual(rep.statut, 200, JSON.stringify(rep.json));
  const f = await champsLus(eleveA, A.jeton);
  assert.strictEqual(f.evals.mapValue.fields["gs-langage-001"].mapValue.fields.n.stringValue, "acquis");
  assert.strictEqual(f.prenom.stringValue, "Zoé-Lou", "le prénom n'a pas bougé");
});

test("DC-25 : renommer un élève sans évaluations et écrire un mois sur une classe { creeLe } sont acceptés (RD-5)", async () => {
  const sansEvals = `${elevesA()}/sans-evals-${unique}`;
  assert.strictEqual((await creer(sansEvals, { prenom: texte("Inès") }, A.jeton)).statut, 200);
  assert.strictEqual((await ecrireChamps(sansEvals, [[["prenom"], "Inès B."]], A.jeton)).statut, 200);
  const rep = await ecrireChamps(classeA(), [[["planning", "gs-langage-002"], [10, 11]]], A.jeton);
  assert.strictEqual(rep.statut, 200, JSON.stringify(rep.json));
  const f = await champsLus(classeA(), A.jeton);
  assert.strictEqual(f.planning.mapValue.fields["gs-langage-002"].arrayValue.values.length, 2);
  assert.ok(f.creeLe.timestampValue, "creeLe gardé");
});

test("DC-33 : un mois revenu au choix par défaut est retiré (deleteField)", async () => {
  const rep = await ecrireChamps(classeA(), [[["planning", "gs-langage-002"], SUPPRIMER]], A.jeton);
  assert.strictEqual(rep.statut, 200, JSON.stringify(rep.json));
  const f = await champsLus(classeA(), A.jeton);
  assert.ok(!f.planning.mapValue.fields?.["gs-langage-002"], "le mois est retiré");
});

test("US-4.3 et RD-3 : deux appareils de A qui ajoutent, masquent et notent chacun une compétence gardent tout", async () => {
  const session2 = await auth("signInWithPassword", { email: A.mail, password: A.mdp, returnSecureToken: true });
  assert.strictEqual(session2.statut, 200);
  const jeton2 = session2.json.idToken;
  const perso = (libelle) => ({ domaineId: "d1", sousDomaineId: null, libelle, exemple: "" });
  // Chaque appareil écrit sans relire ce que l'autre vient d'écrire.
  assert.strictEqual((await ecrireChamps(classeA(), [[["persos", "p_1"], perso("Ajoutée sur la tablette")]], A.jeton)).statut, 200);
  assert.strictEqual((await ecrireChamps(classeA(), [[["persos", "p_2"], perso("Ajoutée sur le téléphone")]], jeton2)).statut, 200);
  assert.strictEqual((await transformerListe(classeA(), "masquees", ["gs-langage-003"], A.jeton)).statut, 200);
  assert.strictEqual((await transformerListe(classeA(), "masquees", ["gs-langage-004"], jeton2)).statut, 200);
  assert.strictEqual((await ecrireChamps(eleveA, [[["evals", "gs-langage-005"], evalRest("mieux", "2026-12-16")]], A.jeton)).statut, 200);
  assert.strictEqual((await ecrireChamps(eleveA, [[["evals", "gs-langage-006"], evalRest("acquis", "2026-12-16")]], jeton2)).statut, 200);
  const classe = await champsLus(classeA(), A.jeton);
  assert.deepStrictEqual(Object.keys(classe.persos.mapValue.fields).sort(), ["p_1", "p_2"]);
  assert.deepStrictEqual(classe.masquees.arrayValue.values.map((v) => v.stringValue).sort(), ["gs-langage-003", "gs-langage-004"]);
  const eleve = await champsLus(eleveA, A.jeton);
  assert.deepStrictEqual(Object.keys(eleve.evals.mapValue.fields).sort(), ["gs-langage-001", "gs-langage-005", "gs-langage-006"]);
  // Rétablir une compétence masquée (arrayRemove) laisse l'autre.
  assert.strictEqual((await transformerListe(classeA(), "masquees", ["gs-langage-003"], jeton2, { retirer: true })).statut, 200);
  const apres = await champsLus(classeA(), A.jeton);
  assert.deepStrictEqual(apres.masquees.arrayValue.values.map((v) => v.stringValue), ["gs-langage-004"]);
});

// Test de caractérisation (tranche 3) : il fige ce que les règles font déjà, il ne pouvait pas échouer avant le code.
test("US-4.4 : deux appareils de A notent la même compétence l'un après l'autre ; aucune erreur, la dernière note reste", async () => {
  const session2 = await auth("signInWithPassword", { email: A.mail, password: A.mdp, returnSecureToken: true });
  assert.strictEqual(session2.statut, 200);
  assert.strictEqual((await ecrireChamps(eleveA, [[["evals", "gs-langage-007"], evalRest("entrainement", "2026-12-16")]], A.jeton)).statut, 200);
  assert.strictEqual((await ecrireChamps(eleveA, [[["evals", "gs-langage-007"], evalRest("acquis", "2026-12-16")]], session2.json.idToken)).statut, 200);
  const eleve = await champsLus(eleveA, A.jeton);
  assert.strictEqual(eleve.evals.mapValue.fields["gs-langage-007"].mapValue.fields.n.stringValue, "acquis");
});

test("DC-25 : une classe avec tous les nouveaux champs est acceptée", async () => {
  const D = await inscrire("d");
  classeNouvelle = { chemin: `instits/${D.uid}`, jeton: D.jeton, uid: D.uid };
  assert.strictEqual((await creer(classeNouvelle.chemin, {}, D.jeton)).statut, 200);
  const rep = await ecrireChamps(classeNouvelle.chemin, [
    [["classe"], { nom: "x".repeat(80), annee: "2026-2027" }],
    [["planning"], { "gs-langage-001": [9, 10], "gs-langage-002": [] }],
    [["persos"], { p_1: { domaineId: "d1", sousDomaineId: "s1", libelle: "Ajoutée", exemple: "Ex" } }],
    [["modifs"], { "gs-langage-003": { libelle: "Texte changé", exemple: "" } }],
    [["masquees"], ["gs-langage-004"]],
  ], D.jeton);
  assert.strictEqual(rep.statut, 200, JSON.stringify(rep.json));
  eleveNote = `instits/${D.uid}/eleves/note-${unique}`;
  assert.strictEqual((await creer(eleveNote, { prenom: texte("Noé") }, D.jeton)).statut, 200);
  assert.strictEqual((await ecrireChamps(eleveNote, [[["evals", "gs-langage-001"], evalRest("acquis", "2026-12-16")]], D.jeton)).statut, 200);
});

test("EG-1 et RD-8 : un élève de 320 compétences à 10 niveaux d'historique est accepté et pèse moins de 500 Ko", async () => {
  assert.ok(classeNouvelle, "la classe de D n'existe pas");
  const h = Array.from({ length: 10 }, (_, i) => ({ n: "quelques-erreurs", d: `2026-11-${String(i + 10).padStart(2, "0")}` }));
  const evals = Object.fromEntries(Array.from({ length: 320 }, (_, i) =>
    [`gs-langage-${String(i + 1).padStart(3, "0")}`, { n: "quelques-erreurs", d: "2026-12-16", h }]));
  const chemin = `instits/${classeNouvelle.uid}/eleves/gros-${unique}`;
  assert.strictEqual((await creer(chemin, { prenom: texte("x".repeat(40)) }, classeNouvelle.jeton)).statut, 200);
  const rep = await ecrireChamps(chemin, [[["evals"], evals]], classeNouvelle.jeton);
  assert.strictEqual(rep.statut, 200, JSON.stringify(rep.json));
  const taille = tailleDocument(chemin, { prenom: "x".repeat(40), evals });
  console.log(`EG-1 : élève de 320 compétences à 10 niveaux d'historique = ${taille} octets`);
  assert.ok(taille < 500_000, `${taille} octets`);
});

test("DC-25 : champ inconnu, mauvais type et texte trop long refusés", async () => {
  assert.ok(classeNouvelle, "la classe de D n'existe pas");
  const { chemin, jeton } = classeNouvelle;
  const refus = async (paires, quoi, doc = chemin) => assert.strictEqual((await ecrireChamps(doc, paires, jeton)).statut, 403, quoi);
  await refus([[["pirate"], "x"]], "champ inconnu dans la classe");
  await refus([[["persos"], ["x"]]], "persos en liste");
  await refus([[["planning"], "x"]], "planning en texte");
  await refus([[["modifs"], 3]], "modifs en nombre");
  await refus([[["masquees"], { a: "x" }]], "masquees en table");
  await refus([[["classe"], "GS"]], "classe en texte");
  await refus([[["classe", "nom"], "x".repeat(81)]], "nom de classe de 81 caractères");
  await refus([[["classe", "annee"], "x".repeat(21)]], "année de 21 caractères");
  await refus([[["classe", "pirate"], "x"]], "champ inconnu dans classe");
  await refus([[["evals"], "abîmé"]], "evals en texte", eleveNote);
  await refus([[["pirate"], "x"]], "champ inconnu dans l'élève", eleveNote);
  await refus([[["creeLe"], "2020"]], "creeLe changé", eleveNote);
});

test("DC-25 : nombre d'entrées borné (1 000 évaluations, mois, textes et masquées, 200 compétences ajoutées)", async () => {
  assert.ok(classeNouvelle, "la classe de D n'existe pas");
  const { chemin, jeton } = classeNouvelle;
  const table = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`gs-x-${i}`, f(i)]));
  const statut = async (doc, paires) => (await ecrireChamps(doc, paires, jeton)).statut;
  assert.strictEqual(await statut(eleveNote, [[["evals"], table(1000, () => evalRest("acquis", "2026-12-16"))]]), 200, "1 000 évaluations");
  assert.strictEqual(await statut(eleveNote, [[["evals"], table(1001, () => evalRest("acquis", "2026-12-16"))]]), 403, "1 001 évaluations");
  assert.strictEqual(await statut(chemin, [[["planning"], table(1001, () => [9])]]), 403, "1 001 mois");
  assert.strictEqual(await statut(chemin, [[["modifs"], table(1001, () => ({ libelle: "x" }))]]), 403, "1 001 textes");
  assert.strictEqual(await statut(chemin, [[["masquees"], Array.from({ length: 1001 }, (_, i) => `gs-x-${i}`)]]), 403, "1 001 masquées");
  const persos = (n) => table(n, () => ({ domaineId: "d1", sousDomaineId: null, libelle: "x", exemple: "" }));
  assert.strictEqual(await statut(chemin, [[["persos"], persos(200)]]), 200, "200 compétences ajoutées");
  assert.strictEqual(await statut(chemin, [[["persos"], persos(201)]]), 403, "201 compétences ajoutées");
});

// ---------- Tranche 4 : niveaux de la classe et des élèves (DC-49) ----------
let eleveNiveau; // élève de D créé avec un niveau
test("US-6.1 : niveaux de la classe acceptés (1 à 3, parmi PS, MS, GS, sans doublon), le reste refusé", async () => {
  assert.ok(classeNouvelle, "la classe de D n'existe pas");
  const { chemin, jeton } = classeNouvelle;
  const statut = async (v) => (await ecrireChamps(chemin, [[["niveaux"], v]], jeton)).statut;
  assert.strictEqual(await statut(["GS"]), 200, "GS");
  assert.strictEqual(await statut(["PS", "MS", "GS"]), 200, "PS, MS, GS");
  assert.strictEqual(await statut(["MS", "GS"]), 200, "MS, GS");
  for (const [v, quoi] of [[[], "liste vide"], [["PS", "MS", "GS", "GS"], "4 entrées"], [["GS", "GS"], "doublon"], [["CP"], "CP"],
    [["gs"], "minuscules"], ["GS", "texte au lieu de liste"], [[3], "nombre dans la liste"], [{ GS: true }, "table"]]) {
    assert.strictEqual(await statut(v), 403, quoi);
  }
  const f = await champsLus(chemin, jeton);
  assert.deepStrictEqual(f.niveaux.arrayValue.values.map(x => x.stringValue), ["MS", "GS"], "la dernière valeur acceptée reste");
});

test("US-6.2 : un élève créé avec un niveau est accepté ; un niveau inconnu est refusé ; sans niveau, toujours accepté", async () => {
  assert.ok(classeNouvelle, "la classe de D n'existe pas");
  const { chemin, jeton } = classeNouvelle;
  eleveNiveau = `${chemin}/eleves/niveau-${unique}`;
  const r = await creer(eleveNiveau, { prenom: texte("Inès"), niveau: texte("MS") }, jeton);
  assert.strictEqual(r.statut, 200, JSON.stringify(r.json));
  assert.strictEqual((await creer(`${chemin}/eleves/cp-${unique}`, { prenom: texte("Léo"), niveau: texte("CP") }, jeton)).statut, 403, "CP à la création");
  assert.strictEqual((await creer(`${chemin}/eleves/nombre-${unique}`, { prenom: texte("Léo"), niveau: { integerValue: "1" } }, jeton)).statut, 403, "nombre à la création");
  const sans = `${chemin}/eleves/sans-niveau-${unique}`;
  assert.strictEqual((await creer(sans, { prenom: texte("Noé") }, jeton)).statut, 200, "élève de la tranche 3, sans niveau");
  assert.strictEqual((await ecrireChamps(sans, [[["prenom"], "Noé B."]], jeton)).statut, 200, "le renommer reste permis");
});

test("US-6.4 : changer le niveau d'un élève noté écrit le seul niveau ; ses évaluations restent ; un niveau inconnu est refusé", async () => {
  assert.ok(eleveNote, "l'élève noté de D n'existe pas");
  const { jeton } = classeNouvelle;
  const avant = (await champsLus(eleveNote, jeton)).evals;
  assert.ok(avant && Object.keys(avant.mapValue.fields ?? {}).length > 0, "l'élève a des évaluations");
  assert.strictEqual((await ecrireChamps(eleveNote, [[["niveau"], "GS"]], jeton)).statut, 200, "GS");
  assert.strictEqual((await ecrireChamps(eleveNote, [[["niveau"], "MS"]], jeton)).statut, 200, "passe en MS");
  for (const [v, quoi] of [["CP", "CP"], ["", "vide"], [["MS"], "liste"], [2, "nombre"]]) {
    assert.strictEqual((await ecrireChamps(eleveNote, [[["niveau"], v]], jeton)).statut, 403, quoi);
  }
  const apres = await champsLus(eleveNote, jeton);
  assert.strictEqual(apres.niveau.stringValue, "MS");
  assert.deepStrictEqual(apres.evals, avant, "les évaluations n'ont pas bougé");
});

for (const [qui, jeton] of [["B", () => B.jeton], ["un visiteur non connecté", () => null]]) {
  test(`US-3.2 : ${qui} ne lit ni n'écrit les niveaux chez D (403)`, async () => {
    assert.ok(classeNouvelle && eleveNiveau, "les documents de D n'existent pas");
    assert.strictEqual((await lire(eleveNiveau, jeton())).statut, 403, "lecture d'un élève avec niveau");
    assert.strictEqual((await ecrireChamps(classeNouvelle.chemin, [[["niveaux"], ["PS"]]], jeton())).statut, 403, "écriture des niveaux de la classe");
    assert.strictEqual((await ecrireChamps(eleveNiveau, [[["niveau"], "GS"]], jeton())).statut, 403, "écriture du niveau d'un élève");
    assert.strictEqual((await creer(`${classeNouvelle.chemin}/eleves/intrus-${unique}`, { prenom: texte("Intrus"), niveau: texte("GS") }, jeton())).statut, 403, "création d'un élève");
  });
}

for (const [qui, jeton] of [["B", () => B.jeton], ["un visiteur non connecté", () => null]]) {
  test(`US-3.2 : ${qui} ne lit ni n'écrit les nouveaux champs chez D (403)`, async () => {
    assert.ok(classeNouvelle && eleveNote, "les documents de D n'existent pas");
    assert.strictEqual((await lire(classeNouvelle.chemin, jeton())).statut, 403, "lecture de la classe");
    assert.strictEqual((await lire(eleveNote, jeton())).statut, 403, "lecture d'un élève noté");
    assert.strictEqual((await ecrireChamps(classeNouvelle.chemin, [[["planning", "gs-langage-001"], [9]]], jeton())).statut, 403, "écriture d'un mois");
    assert.strictEqual((await ecrireChamps(eleveNote, [[["evals", "gs-langage-002"], evalRest("acquis", "2026-12-16")]], jeton())).statut, 403, "écriture d'une note");
    assert.strictEqual((await transformerListe(classeNouvelle.chemin, "masquees", ["gs-langage-009"], jeton())).statut, 403, "masquer une compétence");
  });
}

test("DC-12 : A supprime sa classe", async () => {
  const c = await inscrire("c");
  assert.strictEqual((await creer(`instits/${c.uid}`, {}, c.jeton)).statut, 200);
  assert.strictEqual((await supprimer(`instits/${c.uid}`, c.jeton)).statut, 200);
  assert.strictEqual((await lire(`instits/${c.uid}`, c.jeton)).statut, 404);
});

// ---------- Tranche 6 : choix 46, import (EG-10), suppression du compte (US-8.2), mot de passe (US-1.4) ----------
// Écritures de logique.js (planImport, supprimerCompte) → écritures REST, comme les traduit donnees.js avec writeBatch.
function opEnRest(op, uid) {
  const classe = `instits/${uid}`;
  if (op.doc === "classe" && op.supprimer) return { delete: nomComplet(classe) };
  if (op.doc === "classe") {
    const r = op.remplacer;
    const champs = Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null).map(([k, v]) => [k, enRest(v)]));
    return { update: { name: nomComplet(classe), fields: champs }, updateMask: { fieldPaths: Object.keys(r) }, currentDocument: { exists: true } };
  }
  const chemin = `${classe}/eleves/${op.id}`;
  if (op.supprimer) return { delete: nomComplet(chemin) };
  return {
    update: { name: nomComplet(chemin), fields: Object.fromEntries(Object.entries(op.creer).map(([k, v]) => [k, enRest(v)])) },
    currentDocument: { exists: false }, updateTransforms: [{ fieldPath: "creeLe", setToServerValue: "REQUEST_TIME" }],
  };
}
const envoyerLot = (ops, compte) => appel(`${BASE}:commit`, { methode: "POST", jeton: compte.jeton, corps: { writes: ops.map((o) => opEnRest(o, compte.uid)) } });
async function idsEleves(compte) {
  const rep = await lire(`instits/${compte.uid}/eleves?pageSize=300&mask.fieldPaths=prenom`, compte.jeton);
  assert.strictEqual(rep.statut, 200);
  return (rep.json.documents ?? []).map((d) => d.name.split("/").pop());
}
const historique = Array.from({ length: 10 }, (_, i) => ({ n: "quelques-erreurs", d: `2026-11-${String(i + 10).padStart(2, "0")}` }));
const evalsDe = (n, longueurCle, h) => Object.fromEntries(Array.from({ length: n }, (_, i) =>
  [`gs-langage-${String(i + 1).padStart(4, "0")}`.padEnd(longueurCle, "x"), { n: "quelques-erreurs", d: "2026-12-16", h }]));
const fichierDe = (eleves, classe = {}) => JSON.stringify({ format: "skools-sauvegarde", version: 1, exporteLe: "2026-12-16T09:00:00.000Z",
  classe: { classe: { nom: "Les Hiboux", annee: "2026-2027" }, niveaux: ["GS"], planning: {}, persos: {}, modifs: {}, masquees: [], ...classe }, eleves });
let importe; // compte de l'essai d'import, repris par l'essai de suppression

test("Choix 46 : la base refuse de créer un élève tant que la classe n'existe pas, l'accepte ensuite", async () => {
  const E = await inscrire("e");
  assert.strictEqual((await creer(`instits/${E.uid}/eleves/sans-classe-${unique}`, { prenom: texte("Léo") }, E.jeton)).statut, 403);
  assert.strictEqual((await creer(`instits/${E.uid}`, {}, E.jeton)).statut, 200);
  assert.strictEqual((await creer(`instits/${E.uid}/eleves/avec-classe-${unique}`, { prenom: texte("Léo") }, E.jeton)).statut, 200);
});

test("EG-10 et EG-1 : import de 32 élèves au volume d'EG-1 par les lots de planImport ; classe relue identique au fichier", async () => {
  importe = await inscrire("import");
  assert.strictEqual((await creer(`instits/${importe.uid}`, {}, importe.jeton)).statut, 200);
  for (const p of ["Ancien1", "Ancien2"]) assert.strictEqual((await creer(`instits/${importe.uid}/eleves/${p}`, { prenom: texte(p) }, importe.jeton)).statut, 200);
  const evals = evalsDe(320, 15, historique);
  const { etat, erreur } = lireSauvegarde(fichierDe(Array.from({ length: 32 }, (_, i) => ({ prenom: `Élève ${i + 1}`, niveau: "GS", evals }))));
  assert.strictEqual(erreur, undefined);
  let n = 0;
  const plan = planImport((await idsEleves(importe)).map((id) => ({ id })), etat, () => `imp-${++n}-${unique}`);
  for (const lot of [...plan.phase1, ...plan.phase2]) {
    const rep = await envoyerLot(lot, importe);
    assert.strictEqual(rep.statut, 200, `lot de ${lot.length} écritures : ${JSON.stringify(rep.json).slice(0, 200)}`);
  }
  console.log(`EG-10 : import de 32 élèves EG-1 en ${plan.phase1.length} + ${plan.phase2.length} lots`);
  const ids = await idsEleves(importe);
  assert.strictEqual(ids.length, 32, "les anciens élèves sont partis, les 32 du fichier sont là");
  const un = await champsLus(`instits/${importe.uid}/eleves/${ids[0]}`, importe.jeton);
  assert.strictEqual(Object.keys(un.evals.mapValue.fields).length, 320);
  assert.strictEqual(un.niveau.stringValue, "GS");
  const classe = await champsLus(`instits/${importe.uid}`, importe.jeton);
  assert.deepStrictEqual(classe.niveaux.arrayValue.values.map((v) => v.stringValue), ["GS"]);
  assert.strictEqual(classe.classe.mapValue.fields.nom.stringValue, "Les Hiboux");
});

test("DC-60 : les bornes de l'import sont acceptées par la base (élève maximal seul, classe juste sous 1 000 000 octets)", async () => {
  assert.ok(importe, "l'essai d'import n'a pas tourné");
  const max = lireSauvegarde(fichierDe([{ prenom: "x".repeat(40), niveau: "GS", evals: evalsDe(1000, 100, historique) }])).etat;
  const lotMax = planImport([], max, () => `max-${unique}`).phase2;
  assert.strictEqual(lotMax.length, 1);
  assert.strictEqual((await envoyerLot(lotMax[0], importe)).statut, 200, "élève maximal");
  const modifs = (k) => Object.fromEntries(Array.from({ length: k }, (_, i) => [`gs-x-${String(i).padStart(4, "0")}`, { libelle: "l".repeat(400), exemple: "e".repeat(1500) }]));
  // La plus grosse classe que lireSauvegarde accepte encore (sous 1 000 000 octets).
  const lue = (k) => lireSauvegarde(fichierDe([], { modifs: modifs(k) })).etat;
  let k = 470;
  while (lue(k + 1)) k++;
  const etat = lue(k);
  console.log(`DC-60 : classe de ${octetsJson(classeEnLigne(etat))} octets (${k} textes)`);
  const lotClasse = planImport([], etat, () => "x").phase1.at(-1);
  const rep = await envoyerLot(lotClasse, importe);
  assert.strictEqual(rep.statut, 200, JSON.stringify(rep.json).slice(0, 200));
});

test("US-8.2 : la suite de supprimerCompte, par REST, ne laisse aucun document ; l'ancien jeton ne crée plus rien ; la connexion échoue", async () => {
  assert.ok(importe, "l'essai d'import n'a pas tourné");
  const compte = importe;
  const r = await supprimerCompte({
    reauthentifier: async () => { assert.strictEqual((await auth("signInWithPassword", { email: compte.mail, password: compte.mdp, returnSecureToken: true })).statut, 200); },
    attendreEnvois: async () => {},
    lireServeur: async () => ({ classeExiste: (await lire(`instits/${compte.uid}`, compte.jeton)).statut === 200, eleves: (await idsEleves(compte)).map((id) => ({ id })) }),
    elevesAppareil: () => [],
    envoyer: async (ops) => { const rep = await envoyerLot(ops, compte); if (rep.statut !== 200) throw new Error(JSON.stringify(rep.json)); },
    retirerMarque: () => {},
    supprimerUtilisateur: async () => { assert.strictEqual((await auth("delete", { idToken: compte.jeton })).statut, 200); },
    effacerAppareil: () => {},
    borne: (p) => p,
  });
  assert.deepStrictEqual(r, { ok: true });
  comptes.splice(comptes.indexOf(compte), 1); // déjà supprimé
  // DC-63 : lu avec l'ancien jeton, avant tout autre appel.
  assert.deepStrictEqual(await idsEleves(compte), [], "plus aucun élève");
  assert.strictEqual((await lire(`instits/${compte.uid}`, compte.jeton)).statut, 404, "plus de classe");
  assert.strictEqual((await creer(`instits/${compte.uid}/eleves/apres-${unique}`, { prenom: texte("Léo") }, compte.jeton)).statut, 403, "choix 46");
  const connexion = await auth("signInWithPassword", { email: compte.mail, password: compte.mdp, returnSecureToken: true });
  assert.strictEqual(connexion.statut, 400, "connexion refusée");
});

test("US-1.4 : après un nouveau mot de passe, la connexion marche avec lui, la classe est retrouvée, l'ancien est refusé", async () => {
  const G = await inscrire("g");
  assert.strictEqual((await creer(`instits/${G.uid}`, {}, G.jeton)).statut, 200);
  const nouveau = motDePasse();
  const change = await auth("update", { idToken: G.jeton, password: nouveau, returnSecureToken: true });
  assert.strictEqual(change.statut, 200, erreurAuth(change));
  const ancien = G.mdp;
  G.mdp = nouveau;
  G.jeton = change.json.idToken;
  const connexion = await auth("signInWithPassword", { email: G.mail, password: nouveau, returnSecureToken: true });
  assert.strictEqual(connexion.statut, 200);
  assert.strictEqual((await lire(`instits/${G.uid}`, connexion.json.idToken)).statut, 200, "classe retrouvée");
  assert.strictEqual((await auth("signInWithPassword", { email: G.mail, password: ancien, returnSecureToken: true })).statut, 400);
});

test("US-1.4 et choix 44 : mot de passe oublié pour un mail inconnu : réponse sans erreur (rien ne dit que le compte n'existe pas)", async () => {
  const rep = await auth("sendOobCode", { requestType: "PASSWORD_RESET", email: `skools-test-inconnu-${unique}@example.com` });
  assert.strictEqual(rep.statut, 200, erreurAuth(rep));
});
