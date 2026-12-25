// Ankieta rocznika: głosy zapisywane w Netlify Blobs (bez zmian w bazie Supabase).
// Głosować i oglądać wyniki może tylko zalogowana osoba (hasło rocznika lub edytora).
import { getStore } from '@netlify/blobs';
import { roleOf, json } from '../lib/push.mjs';

const store = () => getStore({ name: 'bilapka-ankiety', consistency: 'strong' });

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Tylko POST' }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: 'Zły format' }, 400); }
  const role = await roleOf(String(b.p || ''));
  if (!role) return json({ error: 'Brak dostępu' }, 403);

  const id = String(b.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 40);
  const n = Math.max(2, Math.min(12, parseInt(b.n, 10) || 2));
  const voter = String(b.voter || '').replace(/[^a-z0-9]/gi, '').slice(0, 64);
  if (!id || !voter) return json({ error: 'Brak danych' }, 400);

  const st = store();
  const data = (await st.get(id, { type: 'json' })) || { votes: {} };
  if (b.action === 'vote') {
    const opt = parseInt(b.opt, 10);
    if (!(opt >= 0 && opt < n)) return json({ error: 'Zła odpowiedź' }, 400);
    data.votes[voter] = opt;
    await st.setJSON(id, data);
  }
  const counts = Array(n).fill(0);
  for (const v of Object.values(data.votes)) if (v >= 0 && v < n) counts[v]++;
  const mine = Object.prototype.hasOwnProperty.call(data.votes, voter) ? data.votes[voter] : null;
  return json({ ok: true, counts, mine });
};
