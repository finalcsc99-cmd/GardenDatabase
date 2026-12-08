// GET /api/health - tells the pages that a live MySQL database is available.
// Same response as server/app.py: { ok, engine, version, database, user, host }.
const { pool, json, friendlyError } = require('./_mysql');

module.exports = async function handler(req, res) {
  if (!process.env.MYSQL_HOST) return json(res, 503, { ok: false, error: 'Live MySQL is not configured on this deployment.' });
  try {
    const [rows] = await pool(false).query('SELECT VERSION() AS version, DATABASE() AS db');
    return json(res, 200, {
      ok: true,
      engine: 'MySQL',
      version: rows[0].version,
      database: rows[0].db,
      user: 'read-only (team passcode to edit)',
      host: 'TiDB Cloud (MySQL-compatible)',
      online: true,
      writeNeedsPasscode: true,
    });
  } catch (err) {
    console.error('health:', err && err.code);
    return json(res, 500, { ok: false, error: friendlyError(err) });
  }
};
