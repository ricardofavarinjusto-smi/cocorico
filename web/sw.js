// Service worker mínimo: permite instalar o app na tela inicial.
// Não guarda cache das páginas para que cada publicação nova apareça na hora.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
