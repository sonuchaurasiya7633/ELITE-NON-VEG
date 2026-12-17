const CACHE_NAME = 'elite-nonveg-storefront-v52';
const STATIC_CACHE = 'elite-nonveg-static-v52';
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled([
        cache.add(OFFLINE_URL),
        cache.add('/manifest.json'),
        cache.add('/icon-192.png?v=4'),
        cache.add('/icon-512.png?v=4'),
        cache.add('/legacy-home-body.html'),
      ])
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== STATIC_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Stale-while-revalidate for local static images, scripts, and legacy HTML -> near-instant repeat loads
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/images/') ||
      url.pathname.startsWith('/images/') ||
      url.pathname.startsWith('/image/') ||
      url.pathname.startsWith('/js/') ||
      url.pathname === '/legacy-home-body.html')
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cached = await caches.match(OFFLINE_URL);
        return cached || Response.error();
      })
    );
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const notif = payload.notification || payload;
  const title = notif.title || payload.title || 'Elite Nonveg';
  const body = notif.body || payload.body || 'Your fresh order update is ready!';
  const clickUrl =
    (payload.fcmOptions && payload.fcmOptions.link) ||
    (payload.data && payload.data.url) ||
    payload.url ||
    '/';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: notif.icon || '/icon-192.png?v=4',
      badge: '/icon-192.png?v=4',
      ...(notif.image ? { image: notif.image } : {}),
      data: { url: clickUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) return client.navigate(targetUrl);
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
