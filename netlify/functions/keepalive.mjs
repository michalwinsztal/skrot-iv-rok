// Raz dziennie „puka” do bazy, żeby darmowy projekt Supabase nie usnął z braku ruchu (np. w wakacje).
// Wklej tu TE SAME dwie wartości co w pliku supabase-config.json:
const SUPABASE_URL = 'https://anxwskypitkfksfcuoyf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_c0vzbs_X7Rjm_q0oC9SQ-g_qxCrZ0f8';

export default async () => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ping`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: '{}'
  });
  console.log('ping', r.status);
  return new Response('ok');
};

export const config = { schedule: '@daily' };
