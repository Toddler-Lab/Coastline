/* Cache only the public offline shell. Account data stays in localStorage. */
// Bump the version whenever a shell file changes: shell files are served cache-first.
const TICKET_SHELL = 'coastline-ticket-shell-v2';
const SHELL_FILES = ['/offline-tickets.html', '/offline-tickets.js'];
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(TICKET_SHELL)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('coastline-ticket-shell-') && name !== TICKET_SHELL)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== 'GET') return;
  if (SHELL_FILES.includes(url.pathname)) {
    event.respondWith(
      caches
        .open(TICKET_SHELL)
        .then(async (cache) => (await cache.match(url.pathname)) ?? fetch(event.request)),
    );
  } else if (event.request.mode === 'navigate' && /^\/trips(?:\/[^/]+)?\/?$/.test(url.pathname)) {
    event.respondWith(
      fetch(event.request).catch(
        async () => (await caches.match('/offline-tickets.html')) ?? Response.error(),
      ),
    );
  }
});
