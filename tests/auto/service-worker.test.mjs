// Tranche 7 (DC-76 à DC-82, DC-85) : manifeste, service worker, version, page d'aide.
// sw.js est un script classique : il est chargé dans Node par vm, avec un « self », un « fetch » et des « caches » simulés.
import { test } from "node:test";
import assert from "node:assert";
import vm from "node:vm";
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { listerFichiers, empreinte, mettreAJour } from "../../outils/version-sw.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DOCS = join(RACINE, "docs");
const PORTEE = "https://exemple.github.io/skools/";
const texte = (f) => readFileSync(f, "utf8");
const SW = texte(join(DOCS, "sw.js"));
const RETRAIT = texte(join(RACINE, "outils", "sw-retrait.js"));
const COMMANDE = "Lance « node outils/version-sw.mjs » puis relance les tests.";

// Cache Storage simulé : nom de cache → (adresse → réponse).
function fauxCaches(initial = {}) {
  const store = new Map(Object.entries(initial).map(([n, e]) => [n, new Map(e)]));
  const ouvrir = (n) => {
    if (!store.has(n)) store.set(n, new Map());
    const m = store.get(n);
    return { put: async (k, r) => { m.set(String(k), r); }, match: async (k) => m.get(String(k)) };
  };
  return {
    store,
    has: async (n) => store.has(n),
    open: async (n) => ouvrir(n),
    delete: async (n) => store.delete(n),
    keys: async () => [...store.keys()],
    match: async (k, o = {}) => store.get(o.cacheName)?.get(String(k)),
  };
}

// Réseau simulé : sert les fichiers de docs/ sous PORTEE ; « remplacer » change la réponse d'un chemin.
function fauxFetch(remplacer = {}) {
  const appels = [];
  const f = async (url, options) => {
    appels.push({ url: String(url), options });
    const u = new URL(url);
    const chemin = u.pathname.slice(new URL(PORTEE).pathname.length);
    if (remplacer[chemin]) return remplacer[chemin]();
    return new Response(readFileSync(join(DOCS, chemin)), { status: 200, headers: { "content-type": "text/plain" } });
  };
  f.appels = appels;
  return f;
}

function chargerSw(code, { caches = fauxCaches(), fetch = fauxFetch() } = {}) {
  const ecouteurs = {};
  const journal = [];
  const self = {
    addEventListener: (type, f) => { ecouteurs[type] = f; },
    registration: { scope: PORTEE, unregister: async () => { journal.push("desinscrit"); return true; } },
    skipWaiting: async () => { journal.push("skipWaiting"); },
    clients: { claim: async () => { journal.push("claim"); } },
  };
  const ctx = vm.createContext({ self, fetch, caches, crypto: globalThis.crypto, Response, URL, TextEncoder, console });
  vm.runInContext(code, ctx);
  return { ctx, ecouteurs, journal, caches, fetch };
}
const api = (sw) => vm.runInContext("({ VERSION, FICHIERS, cleDuCache, cachesAEffacer, remplirCache, calculerEmpreinte })", sw.ctx);
// Événement simulé : renvoie la promesse passée à waitUntil ou respondWith.
function declencher(sw, type, extra = {}) {
  let attendue = null, reponse = null;
  const e = { ...extra, waitUntil: (p) => { attendue = p; }, respondWith: (p) => { reponse = p; } };
  sw.ecouteurs[type](e);
  return { attendue, reponse };
}

const estRetrait = SW === RETRAIT;
// Commit de secours (DC-82) : docs/sw.js est outils/sw-retrait.js, sans VERSION ni FICHIERS ; les tests du vrai sw.js sont suspendus.
const SUSPENDU = { skip: estRetrait && "commit de secours : sw.js est outils/sw-retrait.js (DC-82)" };
const testSw = (nom, f) => test(nom, SUSPENDU, f);

// ---------------------------------------------------------------- Version et liste des fichiers (DC-77)

testSw("US-2.3 (DC-77) : VERSION et FICHIERS de sw.js correspondent aux fichiers de docs/", () => {
  const { VERSION, FICHIERS } = api(chargerSw(SW));
  const attendus = listerFichiers(DOCS, { git: true });
  assert.deepStrictEqual(Array.from(FICHIERS), attendus, COMMANDE);
  assert.strictEqual(VERSION, empreinte(DOCS, attendus), COMMANDE);
  assert.match(VERSION, /^[0-9a-f]{12}$/);
});

testSw("US-2.3 (DC-77) : js/version.js porte la même VERSION que sw.js", async () => {
  const { VERSION } = api(chargerSw(SW));
  const module = await import("../../docs/js/version.js?t=" + Date.now());
  assert.strictEqual(module.VERSION, VERSION, COMMANDE);
});

test("US-5.1 (DC-77) : la liste garde la page, la bibliothèque, les programmes et la version ; jamais sw.js ni l'outil d'essai", () => {
  const liste = listerFichiers(DOCS, { git: true });
  for (const f of ["index.html", "donnees.html", "aide.html", "manifest.webmanifest", "js/app.js", "js/version.js", "css/skools.css",
    "vendor/firebase-13.5.1/firebase-firestore.js", "programmes/gs-invente.json", "icones/icone-192.png"]) assert.ok(liste.includes(f), f);
  assert.ok(!liste.includes("sw.js"));
  assert.ok(!liste.some((f) => /(^|\/)(essai-|\.)/.test(f)), "ni essai-*, ni fichier caché");
  for (const f of liste) assert.ok(existsSync(join(DOCS, f)), f);
  // Contre-vérification indépendante de listerFichiers : git brut, moins sw.js, essai-* et fichiers cachés.
  const brut = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "."], { cwd: DOCS, encoding: "utf8" })
    .split("\0").filter(Boolean).filter((f) => f !== "sw.js" && !f.split("/").some((n) => n.startsWith("essai-") || n.startsWith(".")) && existsSync(join(DOCS, f)));
  assert.deepStrictEqual(liste, [...new Set(brut)].sort());
  assert.deepStrictEqual(liste, [...liste].sort());
});

testSw("US-2.3 (DC-78) : sw.js calcule la même empreinte que outils/version-sw.mjs", async () => {
  const liste = listerFichiers(DOCS, { git: true });
  const { calculerEmpreinte } = api(chargerSw(SW));
  const entrees = liste.map((f) => [f, new Uint8Array(readFileSync(join(DOCS, f)))]);
  assert.strictEqual(await calculerEmpreinte(entrees), empreinte(DOCS, liste));
});

testSw("US-2.3 (DC-77) : version-sw.mjs sur une copie hors Git réécrit sw.js et js/version.js", () => {
  const dossier = mkdtempSync(join(tmpdir(), "skools-sw-"));
  try {
    mkdirSync(join(dossier, "js"));
    mkdirSync(join(dossier, "sous"));
    writeFileSync(join(dossier, "sw.js"), SW);
    writeFileSync(join(dossier, "index.html"), "<p>a</p>\r\n");
    writeFileSync(join(dossier, "sous", "b.json"), "{}");
    writeFileSync(join(dossier, "sous", "prix$&.json"), "{}");
    writeFileSync(join(dossier, "js", "version.js"), "export const VERSION = \"000000000000\";\n");
    writeFileSync(join(dossier, "essai-hors-ligne-sw.js"), "// outil");
    writeFileSync(join(dossier, ".nojekyll"), "");
    const { version, fichiers } = mettreAJour(dossier, { git: false });
    assert.deepStrictEqual(fichiers, ["index.html", "js/version.js", "sous/b.json", "sous/prix$&.json"]);
    assert.strictEqual(version, empreinte(dossier, fichiers));
    const sw = api(chargerSw(texte(join(dossier, "sw.js"))));
    assert.strictEqual(sw.VERSION, version);
    assert.deepStrictEqual(Array.from(sw.FICHIERS), fichiers);
    assert.strictEqual(texte(join(dossier, "js", "version.js")), `export const VERSION = "${version}";\n`);
    // Les octets comptent tels quels : une fin de ligne changée change l'empreinte.
    writeFileSync(join(dossier, "index.html"), "<p>a</p>\n");
    assert.notStrictEqual(empreinte(dossier, fichiers), version);
    // js/version.js n'entre pas dans l'empreinte : il la contient.
    writeFileSync(join(dossier, "index.html"), "<p>a</p>\r\n");
    writeFileSync(join(dossier, "js", "version.js"), "autre");
    assert.strictEqual(empreinte(dossier, fichiers), version);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- Installation tout ou rien (DC-78)

const nomCache = (sw) => "skools-app-" + api(sw).VERSION;

testSw("US-5.1 (DC-78) : l'installation range chaque fichier sous son chemin propre, demandé sans cache avec ?v=", async () => {
  const sw = chargerSw(SW);
  const { VERSION, FICHIERS, remplirCache } = api(sw);
  await remplirCache();
  const cache = sw.caches.store.get(nomCache(sw));
  assert.deepStrictEqual([...cache.keys()].sort(), Array.from(FICHIERS).map((f) => PORTEE + f).sort());
  assert.strictEqual(sw.fetch.appels.length, FICHIERS.length);
  for (const { url, options } of sw.fetch.appels) {
    assert.ok(url.endsWith("?v=" + VERSION), url);
    assert.strictEqual(options.cache, "reload");
  }
  const page = await cache.get(PORTEE + "index.html").text();
  assert.strictEqual(page, texte(join(DOCS, "index.html")));
});

testSw("US-5.1 (DC-78) : l'événement install remplit le cache puis active sans attendre", async () => {
  const sw = chargerSw(SW);
  await declencher(sw, "install").attendue;
  assert.ok(sw.caches.store.has(nomCache(sw)));
  assert.ok(sw.journal.includes("skipWaiting"));
});

testSw("US-5.1 (DC-78) : la réponse rangée ne garde que le type, pas le codage ni la longueur de la réponse compressée", async () => {
  const compresse = (chemin) => () => new Response(readFileSync(join(DOCS, chemin)), { status: 200,
    headers: { "content-type": "text/javascript", "content-encoding": "gzip", "content-length": "12", "etag": "x" } });
  const sw = chargerSw(SW, { fetch: fauxFetch({ "js/app.js": compresse("js/app.js") }) });
  await api(sw).remplirCache();
  const r = sw.caches.store.get(nomCache(sw)).get(PORTEE + "js/app.js");
  assert.strictEqual(r.headers.get("content-type"), "text/javascript");
  for (const h of ["content-encoding", "content-length", "etag"]) assert.strictEqual(r.headers.get(h), null, h);
});

const pannes = {
  "un fichier absent (404)": () => new Response("introuvable", { status: 404 }),
  "une réponse redirigée": () => ({ ok: true, status: 200, redirected: true, headers: new Headers(), arrayBuffer: async () => new ArrayBuffer(0) }),
  "le réseau coupé": () => Promise.reject(new TypeError("Failed to fetch")),
  "un fichier d'une autre version (empreinte fausse)": () => new Response("/* autre version */", { status: 200 }),
};
for (const [cas, reponse] of Object.entries(pannes)) {
  testSw(`US-2.3 (DC-78) : installation ratée sur ${cas} : échec, cache effacé`, async () => {
    const sw = chargerSw(SW, { fetch: fauxFetch({ "js/ecrans.js": reponse }) });
    await assert.rejects(api(sw).remplirCache());
    assert.ok(!sw.caches.store.has(nomCache(sw)));
  });
}

testSw("US-5.1 (DC-78) : une installation ratée laisse intact un cache de même version déjà en service", async () => {
  const sw0 = chargerSw(SW);
  const nom = nomCache(sw0);
  const enService = new Response("page en service");
  const caches = fauxCaches({ [nom]: [[PORTEE + "index.html", enService]] });
  const sw = chargerSw(SW, { caches, fetch: fauxFetch({ "js/app.js": pannes["un fichier absent (404)"] }) });
  await assert.rejects(api(sw).remplirCache());
  assert.ok(caches.store.has(nom));
  assert.strictEqual(caches.store.get(nom).get(PORTEE + "index.html"), enService);
  assert.strictEqual(caches.store.get(nom).size, 1, "rien n'est rangé tant que tout n'est pas vérifié");
});

// ---------------------------------------------------------------- Réponses (DC-79) et ménage

testSw("US-5.1 (DC-79) : cleDuCache sert les fichiers de l'appli, lit « / » comme index.html pour une page", () => {
  const { cleDuCache } = api(chargerSw(SW));
  const req = (url, mode = "cors", method = "GET") => ({ url, mode, method });
  assert.strictEqual(cleDuCache(req(PORTEE + "js/app.js"), PORTEE), PORTEE + "js/app.js");
  assert.strictEqual(cleDuCache(req(PORTEE + "programmes/gs-invente.json"), PORTEE), PORTEE + "programmes/gs-invente.json");
  assert.strictEqual(cleDuCache(req(PORTEE, "navigate"), PORTEE), PORTEE + "index.html");
  assert.strictEqual(cleDuCache(req(PORTEE + "?source=pwa", "navigate"), PORTEE), PORTEE + "index.html");
  assert.strictEqual(cleDuCache(req(PORTEE + "aide.html?x=1", "navigate"), PORTEE), PORTEE + "aide.html");
  assert.strictEqual(cleDuCache(req(PORTEE + "aide.html#installer", "navigate"), PORTEE), PORTEE + "aide.html");
});

testSw("US-5.1 (DC-79) : cleDuCache laisse passer Firebase, les autres sites, les écritures et ce qui est hors portée", () => {
  const { cleDuCache } = api(chargerSw(SW));
  const req = (url, mode = "cors", method = "GET") => ({ url, mode, method });
  for (const url of [
    "https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel?x=1",
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=k",
    "https://securetoken.googleapis.com/v1/token",
    "https://exemple.github.io/autre-depot/index.html",
    "https://exemple.github.io/skools",
    "https://autre.github.io/skools/js/app.js",
  ]) assert.strictEqual(cleDuCache(req(url), PORTEE), null, url);
  assert.strictEqual(cleDuCache(req(PORTEE + "js/app.js", "cors", "POST"), PORTEE), null);
  assert.strictEqual(cleDuCache(req(PORTEE + "js/app.js?t=1"), PORTEE), null, "un fichier avec ?… va au réseau");
});

testSw("US-5.1 (DC-79) : l'événement fetch répond depuis le cache, et ne touche jamais à Firebase", async () => {
  const sw = chargerSw(SW);
  await api(sw).remplirCache();
  const appels = sw.fetch.appels.length;
  const { reponse } = declencher(sw, "fetch", { request: { url: PORTEE, mode: "navigate", method: "GET" } });
  assert.strictEqual(await (await reponse).text(), texte(join(DOCS, "index.html")));
  assert.strictEqual(sw.fetch.appels.length, appels, "pas de réseau");
  const firebase = declencher(sw, "fetch", { request: { url: "https://firestore.googleapis.com/x", mode: "cors", method: "GET" } });
  assert.strictEqual(firebase.reponse, null);
  const absent = declencher(sw, "fetch", { request: { url: PORTEE + "inconnu.txt", mode: "cors", method: "GET" } });
  await assert.rejects(absent.reponse, "un fichier absent du cache va au réseau");
});

testSw("US-2.3 (DC-78) : l'activation efface les autres caches skools-app- seulement, puis prend la main", async () => {
  const sw0 = chargerSw(SW);
  const garde = nomCache(sw0);
  assert.deepStrictEqual(Array.from(api(sw0).cachesAEffacer(["skools-app-aaa", garde, "essai-hors-ligne", "autre-site", "skools-app-bbb"], garde)),
    ["skools-app-aaa", "skools-app-bbb"]);
  const caches = fauxCaches({ "skools-app-ancien": [], [garde]: [], "essai-hors-ligne": [], "autre-site": [] });
  const sw = chargerSw(SW, { caches });
  await declencher(sw, "activate").attendue;
  assert.deepStrictEqual([...caches.store.keys()].sort(), [garde, "autre-site", "essai-hors-ligne"].sort());
  assert.ok(sw.journal.includes("claim"));
});

test("DC-82 : le service worker de secours efface les caches skools-app- et se désinscrit", async () => {
  const caches = fauxCaches({ "skools-app-a": [], "skools-app-b": [], "essai-hors-ligne": [], "autre-site": [] });
  const sw = chargerSw(RETRAIT, { caches });
  declencher(sw, "install");
  assert.ok(sw.journal.includes("skipWaiting"));
  await declencher(sw, "activate").attendue;
  assert.deepStrictEqual([...caches.store.keys()].sort(), ["autre-site", "essai-hors-ligne"]);
  assert.ok(sw.journal.includes("desinscrit"));
  assert.ok(!sw.ecouteurs.fetch, "il ne répond à rien");
});

// ---------------------------------------------------------------- Manifeste, icônes, pages (US-2.1, US-2.2)

function taillePng(fichier) {
  const o = readFileSync(fichier);
  assert.strictEqual(o.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", fichier + " n'est pas un PNG");
  return `${o.readUInt32BE(16)}x${o.readUInt32BE(20)}`;
}

test("US-2.2 (DC-76) : le manifeste ouvre Skools en plein écran, avec des chemins relatifs et des icônes justes", () => {
  const m = JSON.parse(texte(join(DOCS, "manifest.webmanifest")));
  assert.strictEqual(m.name, "Skools");
  assert.strictEqual(m.short_name, "Skools");
  assert.strictEqual(m.lang, "fr");
  assert.strictEqual(m.start_url, "./");
  assert.strictEqual(m.scope, "./");
  assert.strictEqual(m.display, "standalone");
  assert.match(m.theme_color, /^#[0-9A-Fa-f]{6}$/);
  assert.match(m.background_color, /^#[0-9A-Fa-f]{6}$/);
  const tailles = new Set();
  for (const i of m.icons) {
    assert.ok(!/^(\/|https?:)/.test(i.src), "chemin relatif : " + i.src);
    assert.strictEqual(i.type, "image/png");
    assert.strictEqual(taillePng(join(DOCS, i.src)), i.sizes, i.src);
    tailles.add(`${i.sizes} ${i.purpose || "any"}`);
  }
  for (const t of ["192x192 any", "512x512 any", "512x512 maskable"]) assert.ok(tailles.has(t), t);
  assert.strictEqual(taillePng(join(DOCS, "icones", "icone-apple-180.png")), "180x180");
});

test("US-2.2 (DC-76) : chaque page cite le manifeste, l'icône Apple et le mode plein écran d'iOS", () => {
  for (const page of ["index.html", "donnees.html", "aide.html"]) {
    const h = texte(join(DOCS, page));
    assert.match(h, /<link rel="manifest" href="manifest\.webmanifest">/, page);
    assert.match(h, /<link rel="apple-touch-icon" href="icones\/icone-apple-180\.png">/, page);
    assert.match(h, /<meta name="apple-mobile-web-app-capable" content="yes">/, page);
    assert.match(h, /<meta name="apple-mobile-web-app-title" content="Skools">/, page);
  }
});

test("US-2.1 (choix 53) : la page d'aide montre comment installer, sans script, et s'ouvre depuis la connexion et Réglages", () => {
  const h = texte(join(DOCS, "aide.html"));
  assert.ok(!/<script/i.test(h), "page fixe, sans script");
  for (const mot of ["Android", "Chrome", "iPhone", "iPad", "Safari", "Sur l'écran d'accueil", "Edge", "ordinateur",
    "ferme l'appli puis rouvre-la", "Tout est enregistré en ligne", "sans réseau"]) assert.ok(h.includes(mot), mot);
  assert.match(h, /<a class="retour" href="\.\/">/);
  assert.match(texte(join(DOCS, "index.html")), /href="aide\.html"/);
  assert.match(texte(join(DOCS, "js", "ecrans.js")), /href="aide\.html"/);
});

test("US-2.3 (choix 54) : Réglages affiche la version venue de js/version.js", () => {
  const e = texte(join(DOCS, "js", "ecrans.js"));
  assert.match(e, /import \{ VERSION \} from "\.\/version\.js";/);
  assert.match(e, /Skools, version 1 · \$\{esc\(VERSION\)\}/);
});

test("DC-77 : docs/.nojekyll publie les fichiers tels quels sur GitHub Pages", () => {
  assert.ok(existsSync(join(DOCS, ".nojekyll")));
  assert.match(texte(join(RACINE, ".gitattributes")), /^docs\/\*\* -text$/m);
});
