// POST /api/reset - rebuild garden_management_system from the project's MySQL script.
// Needs the team passcode (header x-passcode). Runs public/files/Garden_Management_SQL_base.sql:
// DROP/CREATE SCHEMA, tables, sample data, indexes and views (the SELECT/SHOW/EXPLAIN
// lines in the script run too and are ignored). The DCL section at the end is skipped.
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const tls = require('node:tls');
const { passcodeOk, sleep, json, splitSql, friendlyError } = require('./_mysql');

const SCRIPT = path.join(process.cwd(), 'public', 'files', 'Garden_Management_SQL_base.sql');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { ok: false, error: 'Use POST' }); }
  if (!process.env.MYSQL_HOST) return json(res, 503, { ok: false, error: 'Live MySQL is not configured on this deployment.' });
  if (!passcodeOk(req.headers['x-passcode'])) {
    await sleep(1500);
    return json(res, 401, { ok: false, needPasscode: true, error: 'Resetting the database needs the team passcode.' });
  }

  let conn;
  try {
    // Stop before the DCL section: roles and users are created by hand, not by Reset.
    const stmts = splitSql(fs.readFileSync(SCRIPT, 'utf8').split('## Access control (DCL)')[0]);
    conn = await mysql.createConnection({
      host: process.env.MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 4000),
      user: process.env.MYSQL_RW_USER,
      password: process.env.MYSQL_RW_PASSWORD,
      ssl: { minVersion: 'TLSv1.2', ca: tls.rootCertificates, rejectUnauthorized: true },
      connectTimeout: 10000,
    });
    for (const s of stmts) await conn.query(s);
    return json(res, 200, { ok: true, statements: stmts.length });
  } catch (err) {
    return json(res, 500, { ok: false, error: friendlyError(err) });
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
};
