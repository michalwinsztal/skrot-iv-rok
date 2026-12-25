// BilApka – obsługa powiadomień. Nie przechowuje strony (nie ma trybu offline).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(Promise.all([bump(), self.registration.showNotification(d.title || 'BilApka', {
    body: d.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: d.url || '/' },
    lang: 'pl'
  })]));
});

// Licznik nowych materiałów na ikonie aplikacji (zeruje go sama aplikacja po otwarciu Nowości).
async function bump() {
  try {
    const c = await caches.open('bilapka-licznik');
    const r = await c.match('/n');
    const n = (r ? parseInt(await r.text(), 10) || 0 : 0) + 1;
    await c.put('/n', new Response(String(n)));
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge(); // sama kropka, bez liczby
  } catch (e) {}
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin === self.location.origin) { await c.focus(); return c.navigate(url).catch(() => {}); }
    }
    return self.clients.openWindow(url);
  })());
});
