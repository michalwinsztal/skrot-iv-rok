// Liczy pliki w folderach przedmiotów na Dysku Google (razem z podfolderami).
// Wywołanie: /.netlify/functions/drive-count?ids=ID1,ID2,...
// Odpowiedź: { "ID1": 14, "ID2": 3, ... } – folder, którego nie da się odczytać, ma wartość null.
//
// Klucz Google API NIE jest w kodzie. Ustaw go w Netlify:
// Site configuration → Environment variables → DRIVE_API_KEY
// Foldery muszą być udostępnione jako „Każdy, kto ma link”.

import { countFolder, env } from '../lib/drive.mjs';

const MAX_IDS = 40;          // ile folderów naraz
const MAX_CALLS = 300;       // ile zapytań do Google na jedno wywołanie (bezpiecznik)

export default async (req) => {
  const key = env('DRIVE_API_KEY');
  const json = (body, status = 200, cache = true) => new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cache ? 'public, max-age=600' : 'no-store',
      'Netlify-CDN-Cache-Control': cache ? 'public, s-maxage=600, stale-while-revalidate=3600' : 'no-store'
    }
  });
  if (!key) return json({ error: 'Brak klucza DRIVE_API_KEY w ustawieniach Netlify' }, 503, false);

  const ids = [...new Set((new URL(req.url).searchParams.get('ids') || '')
    .split(',').map(s => s.trim()).filter(s => /^[A-Za-z0-9_-]{10,100}$/.test(s)))].slice(0, MAX_IDS);
  if (!ids.length) return json({}, 200, false);

  const budget = { calls: MAX_CALLS };
  const out = {};
  for (const id of ids) {
    try { out[id] = await countFolder(id, key, budget); }
    catch (e) { console.log('drive-count', id, e.message); out[id] = null; }
  }
  return json(out);
};
