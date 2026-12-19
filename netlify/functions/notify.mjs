// Powiadomienia BilApki.
// GET  /.netlify/functions/notify                    → { key: publiczny klucz VAPID }
// POST /.netlify/functions/notify  { action, p, ... }
//   subscribe   { p, sub }          – zapis zgody (zalogowany użytkownik)
//   unsubscribe { sub:{endpoint} }  – wypisanie
//   send        { p, title, body, url } – wysyłka do wszystkich (tylko edytor)
//   folders     { p, foldery:{nazwa:link} } – lista folderów do wieczornego sprawdzania (tylko edytor)
// Klucze VAPID są w zmiennych Netlify: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT.
import { roleOf, validSub, addSub, removeSub, vapidReady, sendAll, json, clip, store } from '../lib/push.mjs';
import { env, folderId } from '../lib/drive.mjs';

export default async (req) => {
  if (req.method === 'GET') {
    const key = env('VAPID_PUBLIC_KEY');
    return key ? json({ key }) : json({ error: 'Powiadomienia nie są jeszcze skonfigurowane' }, 503);
  }
  if (req.method !== 'POST') return json({ error: 'Zła metoda' }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: 'Złe dane' }, 400); }

  if (b.action === 'unsubscribe') {
    if (b.sub && typeof b.sub.endpoint === 'string') await removeSub(b.sub.endpoint);
    return json({ ok: true });
  }

  const role = await roleOf(b.p);
  if (!role) return json({ error: 'Brak dostępu' }, 403);

  if (b.action === 'subscribe') {
    if (!validSub(b.sub)) return json({ error: 'Złe dane zgody' }, 400);
    await addSub(b.sub);
    return json({ ok: true });
  }

  if (b.action === 'ntfy') return json({ ok: true, topic: env('NTFY_TOPIC') || null });

  if (role !== 'editor') return json({ error: 'Tylko dla edytora' }, 403);

  if (b.action === 'send') {
    if (!vapidReady()) return json({ error: 'Brak kluczy VAPID w Netlify' }, 503);
    const url = /^\/(#[A-Za-z0-9_-]*)?$/.test(b.url || '') ? b.url : '/';
    const r = await sendAll({ title: clip(b.title, 80) || 'BilApka', body: clip(b.body, 180), url });
    return json({ ok: true, ...r });
  }

  if (b.action === 'folders') {
    const out = {};
    for (const [name, link] of Object.entries(b.foldery || {}).slice(0, 40)) {
      const id = folderId(link);
      if (id) out[clip(name, 80)] = id;
    }
    await store().setJSON('foldery', out);
    return json({ ok: true, n: Object.keys(out).length });
  }

  return json({ error: 'Nieznana akcja' }, 400);
};
