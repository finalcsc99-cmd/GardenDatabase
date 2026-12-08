// POST /api/query - run SQL on the live MySQL database.
// Body: { sql, params? }  Header for changes: x-passcode: <team passcode>
//
// Reads (SELECT / WITH / SHOW / DESCRIBE / EXPLAIN) run as the read-only user, no passcode needed.
// Anything else (INSERT, UPDATE, DELETE, CREATE, DROP, ...) needs the team passcode and runs
// as the full-access user. Even without this check, the read-only login can't change data.
const { pool, passcodeOk, sleep, json, readJson, splitSql, isRead, runOne, friendlyError } = require('./_mysql');

const MAX_STATEMENTS = 50;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { ok: false, error: 'Use POST' }); }
  if (!process.env.MYSQL_HOST) return json(res, 503, { ok: false, error: 'Live MySQL is not configured on this deployment.' });

  let body;
  try { body = await readJson(req); } catch (e) { return json(res, e.status || 400, { ok: false, error: e.message }); }
  const sql = String(body.sql || '').trim();
  const params = Array.isArray(body.params) ? body.params : [];
  if (!sql) return json(res, 400, { ok: false, error: 'No SQL given' });

  const stmts = params.length ? [sql.replace(/;\s*$/, '')] : splitSql(sql);
  if (!stmts.length) return json(res, 400, { ok: false, error: 'No SQL statements found' });
  if (stmts.length > MAX_STATEMENTS) return json(res, 400, { ok: false, error: 'Too many statements (max ' + MAX_STATEMENTS + ')' });

  const writes = stmts.some(s => !isRead(s));
  if (writes) {
    if (!passcodeOk(req.headers['x-passcode'])) {
      await sleep(1500);
      return json(res, 401, { ok: false, needPasscode: true, error: 'Changing the database needs the team passcode.' });
    }
  }

  let conn;
  try {
    conn = await pool(writes).getConnection();
    let result = null;
    for (const s of stmts) {
      if (/^\s*use\b/i.test(s)) continue;   // always garden_management_system
      result = await runOne(conn, s, params.length ? params : null);
    }
    return json(res, 200, { ok: true, statements: stmts.length, ...(result || { columns: [], values: [], rowcount: 0 }) });
  } catch (err) {
    return json(res, 400, { ok: false, error: friendlyError(err) });
  } finally {
    if (conn) conn.release();
  }
};
