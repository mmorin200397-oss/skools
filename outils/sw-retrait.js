// Skools, tranche 7 (DC-82) : service worker de SECOURS, pour retirer le vrai des appareils.
// Mode d'emploi : copier ce fichier en docs/sw.js (à la place du vrai), commiter, publier. Effacer docs/sw.js ne suffirait
// pas : le navigateur garderait l'ancien, qui servirait son cache pour toujours. Celui-ci efface les caches de Skools
// (et eux seuls), puis se désinscrit : la page suivante se charge du réseau. Les données (Firestore) ne sont pas touchées.
// Pour ce commit-là, les tests du vrai sw.js sont suspendus (tests/auto/service-worker.test.mjs le voit).
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((noms) => Promise.all(noms.filter((n) => n.startsWith("skools-app-")).map((n) => caches.delete(n))))
    .then(() => self.registration.unregister()));
});
