/*
 * browser-db.js
 * Lets the Gardens, Markets and Workers pages run without server/app.py.
 *
 * data.js always tries the Flask server first (GET /api/health). On the public
 * Vercel site there is no server, so data.js calls GardenBrowserDB.query()
 * instead. That runs the same SQL on an in-browser SQLite copy (sql.js), the
 * same copy the Garden Manager app at /app uses: both read and write
 * localStorage key 'gardendb-browser-v1'. A change made in /app shows up here
 * and the other way round, in the same browser.
 *
 * Nothing is sent anywhere. Each visitor has their own copy.
 */
(function () {
  'use strict';

  const KEY = 'gardendb-browser-v1';   /* shared with public/app.html */
  const ASSETS = '/assets/';           /* sql-wasm.js, sql-wasm.wasm, sqlite-setup.sql */
  let SQL = null;
  let db = null;
  let ready = null;
  let lastSaved = null;                /* the localStorage value our db matches */

  function b64enc(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }

  function b64dec(b) {
    const s = atob(b);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }

  function loadScript(src) {
    return new Promise(function (ok, bad) {
      const el = document.createElement('script');
      el.src = src;
      el.onload = ok;
      el.onerror = function () { bad(new Error('Could not load ' + src)); };
      document.head.appendChild(el);
    });
  }

  function openSaved(saved) {
    const next = new SQL.Database(b64dec(saved));
    next.exec('PRAGMA foreign_keys = ON;');
    if (db) db.close();
    db = next;
    lastSaved = saved;
  }

  function save() {
    try {
      lastSaved = b64enc(db.export());
      localStorage.setItem(KEY, lastSaved);
    } catch (err) {
      console.warn('Could not save the browser database', err);
    }
    db.exec('PRAGMA foreign_keys = ON;'); /* export() resets PRAGMAs */
  }

  async function open() {
    if (typeof initSqlJs === 'undefined') await loadScript(ASSETS + 'sql-wasm.js');
    SQL = await initSqlJs({ locateFile: function (f) { return ASSETS + f; } });
    const saved = localStorage.getItem(KEY);
    if (saved) {
      try { openSaved(saved); return; } catch (err) { localStorage.removeItem(KEY); }
    }
    const res = await fetch(ASSETS + 'sqlite-setup.sql');
    if (!res.ok) throw new Error('Could not load the sample database.');
    db = new SQL.Database();
    db.exec(await res.text());
    save();
  }

  /** Same result shape as POST /api/query: { ok, columns, values, rowcount }. */
  async function query(sql, params) {
    if (!ready) ready = open();
    await ready;

    /* Another tab (for example /app) may have changed the saved copy: pick that up first. */
    const saved = localStorage.getItem(KEY);
    if (saved && saved !== lastSaved) {
      try { openSaved(saved); } catch (err) { /* keep the copy we have */ }
    }

    const stmt = db.prepare(sql);
    try {
      if (params && params.length) stmt.bind(params);
      const columns = stmt.getColumnNames();
      const values = [];
      while (stmt.step()) values.push(stmt.get());
      if (columns.length) {
        return { ok: true, columns: columns, values: values, rowcount: values.length };
      }
      const changed = db.getRowsModified();
      save();
      return { ok: true, columns: [], values: [], rowcount: changed };
    } catch (err) {
      /* data.js looks for MySQL's "Duplicate entry" wording to show a friendly message. */
      if (/UNIQUE constraint failed/i.test(err.message)) throw new Error('Duplicate entry: ' + err.message);
      throw err;
    } finally {
      stmt.free();
    }
  }

  window.GardenBrowserDB = { query: query, KEY: KEY };
})();
