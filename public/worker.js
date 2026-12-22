// L'ancienne version gardait les pages en cache pour toujours : après une mise à jour du site, elles
// demandaient des fichiers qui n'existent plus. Celle-ci vide ce cache et laisse le navigateur faire.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});
