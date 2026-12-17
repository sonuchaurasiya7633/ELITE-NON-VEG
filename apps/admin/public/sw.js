self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const notif = payload.notification || payload;
  const title = notif.title || 'Elite Admin Control Center';
  const body = notif.body || 'New order or operations update received.';
  const url = (payload.fcmOptions && payload.fcmOptions.link) || (payload.data && payload.data.url) || '/';

  const data = payload.data || {};
  const isNewOrder = ['ORDER_CREATED', 'ORDER_PAID'].includes(data.eventType);

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      data: { url },
      ...(isNewOrder
        ? // Long buzz, and it stays on the screen until somebody looks at it
          { vibrate: [700, 250, 700, 250, 700, 250, 1000], requireInteraction: true, tag: data.orderNumber || 'new-order', renotify: true }
        : { vibrate: [150, 80, 150] }),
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
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
