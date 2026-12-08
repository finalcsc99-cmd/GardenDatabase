// api/_mysql.js - shared helpers for the live MySQL functions (api/query, api/health, api/reset).
// Files starting with "_" are not deployed as their own endpoints.
//
// Database: TiDB Cloud Starter (MySQL 8.0-compatible), garden_management_system.
// Two logins, both from Vercel env vars (hidden secrets):
//   MYSQL_RO_USER / MYSQL_RO_PASSWORD  SELECT-only. Used for everything a visitor does.
//   MYSQL_RW_USER / MYSQL_RW_PASSWORD  full access. Used only after the team passcode
//                                      (SHARED_DB_PASSCODE) is checked.
// Same request/response shape as server/app.py, so the pages work with either.
const crypto = require('node:crypto');
const tls = require('node:tls');
const mysql = require('mysql2/promise');

const DB = process.env.MYSQL_DATABASE || 'garden_management_system';

function config(rw) {
  return {
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT || 4000),
    user: rw ? process.env.MYSQL_RW_USER : process.env.MYSQL_RO_USER,
    password: rw ? process.env.MYSQL_RW_PASSWORD : process.env.MYSQL_RO_PASSWORD,
    database: DB,
    ssl: { minVersion: 'TLSv1.2', ca: tls.rootCertificates, rejectUnauthorized: true },
    multipleStatements: false,
    dateStrings: true,
    decimalNumbers: false,
    supportBigNumbers: true,
    connectTimeout: 10000,
  };
}

// Small per-instance pools; warm function instances reuse connections.
const pools = {};
function pool(rw) {
  const key = rw ? 'rw' : 'ro';
  if (!pools[key]) pools[key] = mysql.createPool({ ...config(rw), connectionLimit: 2, maxIdle: 2, idleTimeout: 60000, enableKeepAlive: true });
  return pools[key];
}

function passcodeOk(given) {
  const expected = process.env.SHARED_DB_PASSCODE || '';
  if (!expected || typeof given !== 'string' || !given) return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readJson(req, max = 200000) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > max) { reject(Object.assign(new Error('Request too large'), { status: 413 })); req.destroy(); } });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(Object.assign(new Error('Body must be JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

/**
 * Split a script into statements on ";" - but not on ";" inside 'strings', "strings",
 * `names` or comments. Comments (-- , #, /* *\/) are removed so that a statement
 * can't hide behind one. Handles several statements on one line.
 */
function splitSql(text) {
  const s = String(text).replace(/\r\n/g, '\n');
  const stmts = []; let cur = ''; let i = 0;
  const push = () => { const t = cur.trim(); if (t) stmts.push(t); cur = ''; };
  while (i < s.length) {
    const c = s[i], n = s[i + 1];
    if (c === "'" || c === '"' || c === '`') {           // quoted: copy up to the matching quote
      let j = i + 1;
      while (j < s.length) {
        if (s[j] === '\\' && c !== '`') { j += 2; continue; }
        if (s[j] === c) { if (s[j + 1] === c) { j += 2; continue; } break; }
        j++;
      }
      cur += s.slice(i, j + 1); i = j + 1; continue;
    }
    if ((c === '-' && n === '-' && /\s|$/.test(s[i + 2] || ' ')) || c === '#') {   // line comment
      while (i < s.length && s[i] !== '\n') i++;
      cur += ' '; continue;
    }
    if (c === '/' && n === '*') {                         // block comment
      const end = s.indexOf('*/', i + 2);
      i = end < 0 ? s.length : end + 2; cur += ' '; continue;
    }
    if (c === ';') { push(); i++; continue; }
    cur += c; i++;
  }
  push();
  return stmts;
}

/** Statements that only read. Everything else needs the passcode. */
const READ_ONLY = /^\s*(\(?\s*select|with|show|describe|desc|explain|use)\b/i;
const isRead = sql => READ_ONLY.test(sql) && !/\binto\s+(outfile|dumpfile)\b/i.test(sql);

function cell(v) {
  if (v === null || v === undefined) return null;
  if (Buffer.isBuffer(v)) return v.toString('utf8');
  if (typeof v === 'bigint') return v.toString();
  return v;
}

/** Run one statement; return { columns, values, rowcount } like server/app.py. */
async function runOne(conn, sql, params) {
  // The pages write "?" placeholders, which mysql2 understands directly.
  const [rows, fields] = params && params.length ? await conn.query(sql, params) : await conn.query(sql);
  if (Array.isArray(rows) && fields) {
    const columns = fields.map(f => f.name);
    const values = rows.map(r => columns.map(c => cell(r[c])));
    return { columns, values, rowcount: values.length };
  }
  return { columns: [], values: [], rowcount: rows && typeof rows.affectedRows === 'number' ? rows.affectedRows : 0 };
}

/** Clean up driver errors for the page: keep MySQL's message, drop internal detail. */
function friendlyError(err) {
  const msg = (err && (err.sqlMessage || err.message)) || 'Database error';
  if (/ER_ACCESS_DENIED|denied|privilege check/i.test(msg)) return 'Not allowed: ' + msg;
  return msg;
}

module.exports = { DB, pool, passcodeOk, sleep, json, readJson, splitSql, isRead, runOne, friendlyError };
