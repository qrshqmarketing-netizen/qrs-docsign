import 'server-only';
import { mkdir, readFile, readdir, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';

// Where documents and their PDF files are kept. Two backends with the same functions:
// - Supabase (when SUPABASE_URL and SUPABASE_SECRET_KEY are set): the table `docsign_documents` (id, data jsonb, updated_at) and the private
//   Storage bucket `docsign` (the migration in supabase/migrations). This is the one to use when the app is deployed, because a hosting platform's file
//   system doesn't keep files between requests.
// - Local files (otherwise): .data/docs/<id>.json and .data/files/<name>, for running on this computer. .data is git-ignored.
// A document is one JSON object (see lib/documents.js); files are the uploaded original and the signed final PDF.

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = process.env.SUPABASE_BUCKET || 'docsign';
export const STORE_KIND = SUPABASE_URL && SUPABASE_KEY ? 'supabase' : 'local';

// ---------- Local files ----------
const ROOT = path.join(process.cwd(), '.data');
const DOCS = path.join(ROOT, 'docs');
const FILES = path.join(ROOT, 'files');
const safe = (name) => {
  if (!/^[A-Za-z0-9_-]+(\.[a-z]+)?$/.test(name)) throw new Error('Bad name');
  return name;
};

const local = {
  async get(id) {
    try {
      return JSON.parse(await readFile(path.join(DOCS, safe(id) + '.json'), 'utf8'));
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  },
  async save(doc) {
    await mkdir(DOCS, { recursive: true });
    const file = path.join(DOCS, safe(doc.id) + '.json');
    const tmp = file + '.tmp';
    await writeFile(tmp, JSON.stringify(doc, null, 1));
    await rename(tmp, file); // never leave a half-written document
    return doc;
  },
  async list() {
    let names = [];
    try {
      names = await readdir(DOCS);
    } catch (e) {
      if (e.code === 'ENOENT') return [];
      throw e;
    }
    const docs = await Promise.all(names.filter((n) => n.endsWith('.json')).map((n) => local.get(n.slice(0, -5))));
    return docs.filter(Boolean);
  },
  async putFile(name, bytes) {
    await mkdir(FILES, { recursive: true });
    await writeFile(path.join(FILES, safe(name)), bytes);
  },
  async getFile(name) {
    try {
      return new Uint8Array(await readFile(path.join(FILES, safe(name))));
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  },
};

// ---------- Supabase (REST, no client library) ----------
const headers = (extra = {}) => ({ apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, ...extra });
async function ok(res, what) {
  if (res.ok) return res;
  const text = await res.text().catch(() => '');
  throw new Error(`${what} failed (${res.status}): ${text.slice(0, 200)}`);
}

const supabase = {
  async get(id) {
    const res = await ok(await fetch(`${SUPABASE_URL}/rest/v1/docsign_documents?id=eq.${encodeURIComponent(safe(id))}&select=data`, { headers: headers(), cache: 'no-store' }), 'Reading a document');
    const rows = await res.json();
    return rows[0]?.data || null;
  },
  async save(doc) {
    await ok(
      await fetch(`${SUPABASE_URL}/rest/v1/docsign_documents?on_conflict=id`, {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({ id: doc.id, data: doc, updated_at: new Date().toISOString() }),
        cache: 'no-store',
      }),
      'Saving a document'
    );
    return doc;
  },
  async list() {
    const res = await ok(await fetch(`${SUPABASE_URL}/rest/v1/docsign_documents?select=data&order=updated_at.desc&limit=500`, { headers: headers(), cache: 'no-store' }), 'Listing documents');
    return (await res.json()).map((r) => r.data);
  },
  async putFile(name, bytes) {
    await ok(
      await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${safe(name)}`, {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/pdf', 'x-upsert': 'true' }),
        body: bytes,
        cache: 'no-store',
      }),
      'Uploading a file'
    );
  },
  async getFile(name) {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${safe(name)}`, { headers: headers(), cache: 'no-store' });
    if (res.status === 404 || res.status === 400) return null;
    await ok(res, 'Reading a file');
    return new Uint8Array(await res.arrayBuffer());
  },
};

const backend = STORE_KIND === 'supabase' ? supabase : local;
export const getDoc = (id) => backend.get(id);
export const saveDoc = (doc) => backend.save(doc);
export const listDocs = () => backend.list();
export const putFile = (name, bytes) => backend.putFile(name, bytes);
export const getFile = (name) => backend.getFile(name);
