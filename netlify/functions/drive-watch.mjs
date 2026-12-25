// Raz dziennie wieczorem sprawdza foldery przedmiotów na Dysku Google.
// Jeśli w którymś przybyło plików, wysyła powiadomienie do osób, które je włączyły.
// Listę folderów zapisuje BilApka, gdy otwiera ją edytor (akcja „folders” w notify).
import { countFolder, env } from '../lib/drive.mjs';
import { store, vapidReady, sendAll } from '../lib/push.mjs';

const odm = (n) => n === 1 ? 'plik' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'pliki' : 'plików';

export default async () => {
  const key = env('DRIVE_API_KEY');
  if (!key) { console.log('drive-watch: brak DRIVE_API_KEY'); return new Response('brak klucza'); }
  const s = store();
  const foldery = (await s.get('foldery', { type: 'json' })) || {};
  const before = (await s.get('liczby', { type: 'json' })) || {};
  const now = {}, budget = { calls: 400 }, nowe = [];
  for (const [name, id] of Object.entries(foldery)) {
    try { now[id] = await countFolder(id, key, budget); } catch (e) { console.log('drive-watch', name, e.message); continue; }
    if (typeof before[id] === 'number' && now[id] > before[id]) nowe.push([name, now[id] - before[id]]);
  }
  await s.setJSON('liczby', Object.assign({}, before, now));
  // Nowe pliki na Dysku: domyślnie bez wyskakującego powiadomienia (w aplikacji pojawia się czerwona kropka).
  // Żeby znów wysyłać powiadomienia, ustaw w Netlify zmienną DRIVE_PUSH=1.
  if (nowe.length && vapidReady() && env('DRIVE_PUSH') === '1') {
    const body = nowe.map(([n, d]) => `${n} (+${d} ${odm(d)})`).join(', ');
    const r = await sendAll({ title: nowe.length === 1 ? `Nowe pliki w folderze: ${nowe[0][0]}` : 'Nowe pliki na Dysku', body, url: '/#skrot' });
    console.log('drive-watch wysłano', JSON.stringify(r));
  }
  return new Response('ok');
};

// 19:00 UTC = 20:00 w Polsce zimą (21:00 latem).
export const config = { schedule: '0 19 * * *' };
