// Skools, tranche 7 : service worker (DC-76 à DC-79). Garde les fichiers de l'appli pour l'ouvrir sans réseau.
// VERSION et FICHIERS sont écrits par « node outils/version-sw.mjs » : ne pas les changer à la main (un test le vérifie).
// Firebase (Auth, Firestore) et toute autre adresse passent sans lui : rien de Firebase n'entre dans ce cache.
const VERSION = "ef386269342e";
const FICHIERS = [
  "aide.html",
  "css/skools.css",
  "donnees.html",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "icones/icone-apple-180.png",
  "icones/icone-maskable-512.png",
  "index.html",
  "js/app.js",
  "js/config.js",
  "js/donnees.js",
  "js/ecrans.js",
  "js/logique.js",
  "js/version.js",
  "manifest.webmanifest",
  "programmes/gs-invente.json",
  "programmes/ms-invente.json",
  "programmes/ps-invente.json",
  "vendor/firebase-13.5.1/firebase-app.js",
  "vendor/firebase-13.5.1/firebase-auth.js",
  "vendor/firebase-13.5.1/firebase-firestore.js",
];
const PREFIXE = "skools-app-";
const CACHE = PREFIXE + VERSION;
const HORS_EMPREINTE = "js/version.js"; // il contient l'empreinte

// Même calcul que outils/version-sw.mjs : SHA-256 de « chemin \n taille \n octets » par fichier, dans l'ordre ; 12 caractères.
async function calculerEmpreinte(entrees) {
  const morceaux = [];
  const code = new TextEncoder();
  for (const [chemin, octets] of [...entrees].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (chemin === HORS_EMPREINTE) continue;
    morceaux.push(code.encode(`${chemin}\n${octets.length}\n`), octets);
  }
  const tout = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0));
  let i = 0;
  for (const m of morceaux) { tout.set(m, i); i += m.length; }
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", tout));
  return Array.from(h, (o) => o.toString(16).padStart(2, "0")).join("").slice(0, 12);
}

// DC-78 : tout ou rien. Tout est reçu et vérifié en mémoire avant le premier rangement ; en cas d'échec, le cache n'est
// effacé que s'il n'existait pas avant (un sw.js changé seul garde le nom du cache en service).
async function remplirCache() {
  const portee = self.registration.scope;
  const existait = await caches.has(CACHE);
  try {
    const recus = await Promise.all(FICHIERS.map(async (chemin) => {
      const r = await fetch(new URL(chemin, portee).href + "?v=" + VERSION, { cache: "reload" });
      if (!r.ok || r.redirected) throw new Error(`${chemin} : réponse ${r.status}${r.redirected ? " redirigée" : ""}`);
      return { chemin, type: r.headers.get("content-type"), octets: new Uint8Array(await r.arrayBuffer()) };
    }));
    const calculee = await calculerEmpreinte(recus.map((f) => [f.chemin, f.octets]));
    if (calculee !== VERSION) throw new Error(`empreinte ${calculee} au lieu de ${VERSION} : fichiers de deux versions`);
    const cache = await caches.open(CACHE);
    // Seul le type est gardé : les octets sont déjà décompressés, le codage et la longueur du réseau seraient faux.
    for (const f of recus) {
      const headers = f.type ? { "content-type": f.type } : {};
      await cache.put(new URL(f.chemin, portee).href, new Response(f.octets, { status: 200, headers }));
    }
  } catch (e) {
    if (!existait) await caches.delete(CACHE);
    throw e;
  }
}

// DC-79 : adresse du cache pour une requête, ou null quand le service worker la laisse passer.
function cleDuCache(requete, portee) {
  if (requete.method !== "GET") return null;
  const url = new URL(requete.url);
  url.hash = "";
  if (requete.mode === "navigate") {
    url.search = "";
    if (url.pathname.endsWith("/")) url.pathname += "index.html";
  } else if (url.search) return null;
  return url.href.startsWith(portee) ? url.href : null;
}

const cachesAEffacer = (noms, garde) => noms.filter((n) => n.startsWith(PREFIXE) && n !== garde);

self.addEventListener("install", (e) => {
  e.waitUntil(remplirCache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((noms) => Promise.all(cachesAEffacer(noms, CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const cle = cleDuCache(e.request, self.registration.scope);
  if (!cle) return;
  e.respondWith(caches.match(cle, { cacheName: CACHE }).then((r) => r || fetch(e.request)));
});
