// Tranche 1 : règles d'accès Firestore et comptes, prouvées sur le projet Firebase de DÉVELOPPEMENT
// (US-3.2, US-1.2, US-1.3, DC-12, DC-13, DC-20), par les API REST de Firebase, sans dépendance.
// Les règles testées sont celles envoyées sur le projet : lancer d'abord la commande de vérification
// de AGENTS.md, qui envoie firebase/firestore.rules puis lance les tests.
import { test, before, after } from "node:test";
import assert from "node:assert";
import { randomBytes } from "node:crypto";
import { CONFIG_DEV } from "../../docs/js/config.js";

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

test("DC-12 : A supprime sa classe", async () => {
  const c = await inscrire("c");
  assert.strictEqual((await creer(`instits/${c.uid}`, {}, c.jeton)).statut, 200);
  assert.strictEqual((await supprimer(`instits/${c.uid}`, c.jeton)).statut, 200);
  assert.strictEqual((await lire(`instits/${c.uid}`, c.jeton)).statut, 404);
});
