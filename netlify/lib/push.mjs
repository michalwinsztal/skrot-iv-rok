// Wspólne funkcje powiadomień: sprawdzanie hasła, zapis zgód, wysyłka.
// Zgody (subskrypcje) są w Netlify Blobs, nie w bazie Supabase.
import webpush from 'web-push';
import { getStore } from '@netlify/blobs';
import { env } from './drive.mjs';

// Te same publiczne wartości co w supabase-config.json (nie są tajne).
const SUPABASE_URL = 'https://anxwskypitkfksfcuoyf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_c0vzbs_X7Rjm_q0oC9SQ-g_qxCrZ0f8';

export const store = () => getStore({ name: 'bilapka-push', consistency: 'strong' });

// Zwraca 'editor', 'viewer' albo null. Hasła nigdzie nie zapisujemy.
export async function roleOf(pass) {
  if (!pass || typeof pass !== 'string' || pass.length > 200) return null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_pass`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p: pass })
  });
  if (!r.ok) return null;
  const role = await r.json();
  return role === 'editor' || role === 'viewer' ? role : null;
}

async function keyOf(endpoint) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return 'subs/' + [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function validSub(s) {
  return s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 &&
    s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' &&
    s.keys.p256dh.length < 200 && s.keys.auth.length < 100;
}

export async function addSub(sub) {
  await store().setJSON(await keyOf(sub.endpoint), { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, od: Date.now() });
}
export async function removeSub(endpoint) { await store().delete(await keyOf(endpoint)); }

export function vapidReady() {
  const pub = env('VAPID_PUBLIC_KEY'), priv = env('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return false;
  webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:bilapka@example.com', pub, priv);
  return true;
}

// Wysyła do wszystkich zgód; usuwa wygasłe (404/410). Zwraca liczby.
export async function sendAll(message) {
  const s = store();
  const { blobs } = await s.list({ prefix: 'subs/' });
  const payload = JSON.stringify(message);
  let sent = 0, removed = 0, failed = 0;
  await Promise.all(blobs.map(async ({ key }) => {
    const sub = await s.get(key, { type: 'json' });
    if (!sub) return;
    try { await webpush.sendNotification(sub, payload, { TTL: 86400, urgency: 'normal' }); sent++; }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { await s.delete(key); removed++; }
      else { failed++; console.log('push', e.statusCode || e.message); }
    }
  }));
  const ntfy = await ntfySend(message);
  return { sent, removed, failed, ntfy };
}

// Kanał dla telefonów bez usług Google (np. Huawei): aplikacja ntfy.
// Nazwa kanału tylko w zmiennej NTFY_TOPIC w Netlify (długa, losowa – działa jak hasło).
export async function ntfySend(m) {
  const topic = env('NTFY_TOPIC');
  if (!topic) return false;
  const site = env('URL') || 'https://bilapka.netlify.app';
  try {
    const r = await fetch('https://ntfy.sh/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, title: m.title || 'BilApka', message: m.body || ' ', click: new URL(m.url || '/', site).href, tags: ['bell'] })
    });
    return r.ok;
  } catch (e) { console.log('ntfy', e.message); return false; }
}

export const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

export const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
