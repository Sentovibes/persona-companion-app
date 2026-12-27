const CACHE_NAME = 'persona-companion-v698';

// Filled by the Download for offline button, kept across app updates
const OFFLINE_CACHE = 'persona-offline';

const PRECACHE_URLS = [
    './',
    './index.html',
    './styles.css?v=698',
    './app.js?v=698',
    './spoilers.js?v=698',
    './data/guides/spoiler_dates.json',
    './planner.js?v=698',
    './today-plan.js?v=698',
    './route-planner.js?v=698',
    './playthroughs.js?v=698',
    './social-stats.js?v=698',
    './dungeons.js?v=698',
    './fusion-list.js?v=698',
    './recap.js?v=698',
    './skill-planner.js?v=698',
    './build-planner.js?v=698',
    './party-planner.js?v=698',
    './shops.js?v=698',
    './filters.js?v=698',
    './a11y.js?v=698',
    './manifest.json',
    './icon.webp'
];

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) =>
            Promise.all(
                PRECACHE_URLS.map((url) =>
                    fetch(url, { cache: 'reload' })
                        .then((res) => (res && res.ok ? cache.put(url, res) : null))
                        .catch(() => null)
                )
            )
        )
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        const oldKeys = keys.filter((key) => key !== CACHE_NAME && key !== OFFLINE_CACHE);
        await Promise.all(oldKeys.map((key) => caches.delete(key)));
        await self.clients.claim();
    })());
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.endsWith('/sw.js')) {
        event.respondWith(fetch(req, { cache: 'no-store' }).catch(() => caches.match(req)));
        return;
    }

    // App shell & HTML/JS/CSS/JSON: always network-first (bypassing browser HTTP cache) when online,
    // falling back to Cache Storage only when offline.
    const isAlwaysFresh = req.mode === 'navigate' ||
        url.pathname.endsWith('/') ||
        url.pathname.endsWith('.html') ||
        url.pathname.endsWith('.js') ||
        url.pathname.endsWith('.css') ||
        url.pathname.endsWith('.json');

    if (isAlwaysFresh) {
        event.respondWith(
            fetch(req, { cache: 'no-cache' })
                .then((res) => {
                    if (res && res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                    }
                    return res;
                })
                .catch(() =>
                    caches.match(req)
                        .then((cached) => cached || caches.match(req, { ignoreSearch: true }))
                        .then((cached) => cached || (req.mode === 'navigate' ? caches.match('./index.html') : null))
                )
        );
        return;
    }

    // Images and static sprites: stale-while-revalidate when online, cached when offline
    event.respondWith(
        caches.open(CACHE_NAME).then((cache) =>
            cache.match(req).then((cached) => {
                const netFetch = fetch(req).then((res) => {
                    if (res && res.ok) cache.put(req, res.clone());
                    return res;
                }).catch(() => cached || caches.match(req));
                return cached || netFetch;
            })
        )
    );
});
