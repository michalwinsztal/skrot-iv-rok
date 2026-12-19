// Wspólne liczenie plików w folderze Dysku Google (razem z podfolderami).
const FOLDER = 'application/vnd.google-apps.folder';
const MAX_DEPTH = 8;

async function listChildren(id, key, pageToken) {
  const q = encodeURIComponent(`'${id}' in parents and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=nextPageToken,files(id,mimeType)` +
    `&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${key}` +
    (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
  const r = await fetch(url);
  if (!r.ok) throw new Error('drive ' + r.status);
  return r.json();
}

export async function countFolder(rootId, key, budget) {
  let files = 0;
  const queue = [[rootId, 0]];
  const seen = new Set([rootId]);
  while (queue.length) {
    const [id, depth] = queue.shift();
    let token;
    do {
      if (budget.calls-- <= 0) throw new Error('limit');
      const data = await listChildren(id, key, token);
      for (const f of data.files || []) {
        if (f.mimeType === FOLDER) {
          if (depth + 1 <= MAX_DEPTH && !seen.has(f.id)) { seen.add(f.id); queue.push([f.id, depth + 1]); }
        } else files++;
      }
      token = data.nextPageToken;
    } while (token);
  }
  return files;
}

export function folderId(url) {
  const m = String(url || '').match(/\/folders\/([A-Za-z0-9_-]{10,})/) || String(url || '').match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : '';
}

export const env = (k) => (globalThis.Netlify?.env?.get?.(k)) || process.env[k];
