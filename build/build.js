// Builds public/index.html from the original SQL files.
// - Parses the 16 search queries from Garden_Management_SQL_base.sql (working versions)
// - Runs each one (and the view samples) in SQLite via sql.js to pre-fill results
// - Writes a static page; the browser playground loads the same SQLite setup on demand
// Run: node build.js   (from this build/ folder)
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public');
const baseSql = fs.readFileSync(path.join(PUB, 'files/Garden_Management_SQL_base.sql'), 'utf8');
const setupSql = fs.readFileSync(path.join(__dirname, 'sqlite-setup.sql'), 'utf8');
fs.copyFileSync(path.join(__dirname, 'sqlite-setup.sql'), path.join(PUB, 'assets/sqlite-setup.sql'));

function section(start, end) {
  const a = baseSql.indexOf(start);
  const b = end ? baseSql.indexOf(end, a + 1) : baseSql.length;
  if (a < 0 || b < 0) throw new Error('Section not found: ' + start);
  return baseSql.slice(a, b);
}

// Schema = everything from "Creating Tables" up to "Adding data"
const schemaSql = section('## Creating Tables', '##==============\n## Adding data')
  .replace(/^## Creating Tables\n##=+\n/, '').trim();
const dataSql = section('## Adding data', '##==============\n## Search Queries')
  .replace(/^## Adding data\n##=+\n/, '').trim();
const indexSql = section('## Indexes', '##==============\n## Views')
  .replace(/^## Indexes\n##=+\n/, '').trim();
const viewSql = section('## Views').replace(/^## Views\n##=+\n/, '').trim();

// Queries
const qText = section('## Search Queries', '##==============\n## Indexes');
const queries = [];
const re = /^-- (\d+)\. (.+)$/gm;
let m; const marks = [];
while ((m = re.exec(qText))) marks.push({ n: +m[1], title: m[2].trim(), idx: m.index, end: re.lastIndex });
marks.forEach((mk, i) => {
  const body = qText.slice(mk.end, i + 1 < marks.length ? marks[i + 1].idx : qText.length);
  const lines = body.split('\n');
  const notes = []; const sqlLines = [];
  for (const l of lines) {
    if (/^\s*--/.test(l) && sqlLines.length === 0) notes.push(l.replace(/^\s*--\s?/, ''));
    else if (!/^#/.test(l)) sqlLines.push(l);
  }
  queries.push({ n: mk.n, title: mk.title, notes, sql: sqlLines.join('\n').trim() });
});
if (queries.length !== 16) throw new Error('Expected 16 queries, got ' + queries.length);

// Views: split into blocks with their comment
const views = [];
const vre = /-- (View \d+: .+)\n(CREATE OR REPLACE VIEW (\w+)[\s\S]*?;)/g;
while ((m = vre.exec(viewSql))) views.push({ title: m[1], name: m[3], sql: m[2] });
const viewSamples = [...viewSql.matchAll(/^SELECT \* FROM v_[^\n]*;$/gm)].map(x => x[0]);

(async () => {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.exec(setupSql);
  const run = (sql) => {
    const r = db.exec(sql);
    if (!r.length) return { columns: [], values: [] };
    return r[r.length - 1];
  };
  for (const q of queries) {
    q.result = run(q.sql);
    console.log(`Q${q.n}: ${q.result.values.length} row(s)`);
  }
  for (const v of views) {
    const s = viewSamples.find(x => x.includes(v.name)) || `SELECT * FROM ${v.name};`;
    v.sample = s; v.result = run(s);
    console.log(`${v.name}: ${v.result.values.length} row(s)`);
  }
  const tables = run("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").values.map(r => r[0]);
  const tableCounts = tables.map(t => [t, run(`SELECT COUNT(*) FROM ${t}`).values[0][0]]);

  const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = tpl
    .replace('{{SCHEMA_SQL}}', esc(schemaSql))
    .replace('{{DATA_SQL}}', esc(dataSql))
    .replace('{{INDEX_SQL}}', esc(indexSql))
    .replace('{{TABLE_COUNT}}', tables.length)
    .replace('{{QUERY_COUNT}}', queries.length)
    .replace('{{VIEW_COUNT}}', views.length)
    .replace('{{INDEX_COUNT}}', (indexSql.match(/CREATE INDEX/g) || []).length)
    .replace('{{DATA_JSON}}', JSON.stringify({ queries, views, tableCounts }).replace(/</g, '\\u003c'));
  fs.writeFileSync(path.join(PUB, 'index.html'), html);
  console.log('Wrote public/index.html');
})().catch(e => { console.error(e); process.exit(1); });
