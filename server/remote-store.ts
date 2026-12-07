const STORAGE_URL = process.env.MERSAD_STORAGE_URL;
const STORAGE_TOKEN = process.env.MERSAD_STORAGE_TOKEN;

function storageHeaders() {
  if (!STORAGE_URL || !STORAGE_TOKEN) throw new Error('MERSAD storage is not configured.');
  return { Authorization: `Bearer ${STORAGE_TOKEN}`, 'Content-Type': 'application/json' };
}

export async function loadRemoteState(): Promise<unknown> {
  const response = await fetch(STORAGE_URL!, { method: 'GET', headers: storageHeaders(), cache: 'no-store' });
  if (!response.ok) throw new Error(`MERSAD database read failed (${response.status}).`);
  return response.json();
}

export async function saveRemoteState(state: unknown): Promise<void> {
  const response = await fetch(STORAGE_URL!, {
    method: 'POST',
    headers: storageHeaders(),
    body: JSON.stringify(state),
  });
  if (!response.ok) throw new Error(`MERSAD database write failed (${response.status}).`);
}
