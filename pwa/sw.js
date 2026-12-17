// The Pages build prepends a content-versioned cache name and file list.
// Let active games finish before switching to a new version.
const prefix = 'shiny-burrows-mobile-';
self.addEventListener('install', event => {
    event.waitUntil(caches.open(version).then(cache => cache.addAll(files.map(path =>
        new Request(new URL(path, self.registration.scope), {cache:'reload'})
    ))));
});
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) {
            if (key.startsWith(prefix) && key !== version) await caches.delete(key);
        }
        await self.clients.claim();
    })());
});
self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
    const url = new URL(event.request.url);
    url.search = '';
    if (url.href === self.registration.scope) url.pathname += 'index.html';
    event.respondWith(caches.open(version).then(async cache => (await cache.match(url)) || fetch(event.request)));
});
