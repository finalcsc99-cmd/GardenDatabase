// api/shared-db.js - the shared Garden database (Vercel Function + private Vercel Blob)
//
//   GET  /api/shared-db           -> latest shared SQLite file (404 if nobody has saved yet)
//   GET  /api/shared-db?info=1    -> JSON { exists, savedAt, size, versions }
//   POST /api/shared-db           -> save: body = SQLite file bytes; header x-passcode
//   POST /api/shared-db?undo=1    -> restore the previous saved version; header x-passcode
//
// Anyone can read; saving needs the team passcode (env SHARED_DB_PASSCODE).
// Storage: private Blob store "garden-shared-db" (auth via OIDC on Vercel).
//   shared/current.sqlite             the version everyone loads
//   shared/history/<timestamp>.sqlite earlier versions (newest 20 kept) for Undo
const crypto = require('node:crypto');
const { put, get, list, del } = require('@vercel/blob');

const CURRENT = 'shared/current.sqlite';
const HISTORY = 'shared/history/';
const KEEP = 20;
const MAX_BYTES = 2 * 1024 * 1024;            // the sample DB is ~100 KB
const SQLITE_MAGIC = Buffer.from('SQLite format 3\0', 'latin1');

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function passcodeOk(given) {
  const expected = process.env.SHARED_DB_PASSCODE || '';
  if (!expected || typeof given !== 'string' || !given) return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BYTES) { reject(Object.assign(new Error('Database file is too large (max 2 MB).'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const c of stream) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks);
}

async function readCurrent() {
  const r = await get(CURRENT, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return { bytes: await streamToBuffer(r.stream), blob: r.blob };
}

async function history() {
  const { blobs } = await list({ prefix: HISTORY, limit: 1000 });
  return blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
}

async function writeCurrent(bytes) {
  return put(CURRENT, bytes, {
    access: 'private', allowOverwrite: true, addRandomSuffix: false,
    contentType: 'application/vnd.sqlite3', cacheControlMaxAge: 60,
  });
}

async function archiveCurrent() {
  const cur = await readCurrent();
  if (!cur) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  await put(HISTORY + stamp + '.sqlite', cur.bytes, {
    access: 'private', addRandomSuffix: true, contentType: 'application/vnd.sqlite3',
  });
  const all = await history();
  const old = all.slice(KEEP).map(b => b.url);
  if (old.length) await del(old);
}

module.exports = async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET') {
      if (url.searchParams.has('info')) {
        const cur = await readCurrent();
        const versions = (await history()).length;
        return json(res, 200, cur
          ? { ok: true, exists: true, savedAt: cur.blob.uploadedAt, size: cur.bytes.length, versions }
          : { ok: true, exists: false, versions });
      }
      const cur = await readCurrent();
      if (!cur) return json(res, 404, { ok: false, error: 'Nobody has saved a shared version yet.' });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/vnd.sqlite3');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Saved-At', new Date(cur.blob.uploadedAt).toISOString());
      return res.end(cur.bytes);
    }

    if (req.method === 'POST') {
      if (!passcodeOk(req.headers['x-passcode'])) {
        await sleep(1500);   // slows down guessing
        return json(res, 401, { ok: false, error: 'Wrong team passcode.' });
      }

      if (url.searchParams.has('undo')) {
        const [prev] = await history();
        if (!prev) return json(res, 409, { ok: false, error: 'There is no earlier version to go back to.' });
        const r = await get(prev.url, { access: 'private', useCache: false });
        if (!r || r.statusCode !== 200) return json(res, 500, { ok: false, error: 'Could not read the earlier version.' });
        const bytes = await streamToBuffer(r.stream);
        const saved = await writeCurrent(bytes);
        await del(prev.url);
        return json(res, 200, { ok: true, restored: true, savedAt: saved.uploadedAt || new Date().toISOString(), size: bytes.length });
      }

      const bytes = await readBody(req);
      if (bytes.length < 512 || !bytes.subarray(0, 16).equals(SQLITE_MAGIC)) {
        return json(res, 400, { ok: false, error: 'That is not a SQLite database file.' });
      }
      await archiveCurrent();
      const saved = await writeCurrent(bytes);
      return json(res, 200, { ok: true, savedAt: saved.uploadedAt || new Date().toISOString(), size: bytes.length });
    }

    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('shared-db error:', err && err.message);
    return json(res, err.status || 500, { ok: false, error: err.status ? err.message : 'Server error while using the shared database.' });
  }
};
