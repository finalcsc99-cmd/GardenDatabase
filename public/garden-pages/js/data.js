/*
 * data.js
 *
 * Reads and writes the garden_management_system MySQL database through the
 * POST /api/query endpoint of server/app.py. The pages call the get helpers
 * to read and the write helpers to save changes.
 *
 * Every query uses "?" placeholders with a params list, which app.py passes to
 * MySQL as bound parameters. Table and column names below are fixed in this
 * file and are never built from user input.
 */
(function () {
  'use strict';

  /* Same-origin URL of the endpoint. Open the pages through the Flask server, e.g.
     http://localhost:5000/garden-pages/html/gardens.html, so this path resolves. */
  const API_URL = '/api/query';
  const PASS_KEY = 'gardendb-passcode';

  /* The schema does not say which units these numbers use. Change them here. */
  const UNITS = {
    elevation: 'm',
    precipitation: 'mm/yr',
    wateringFrequency: 'per week',
    waterAmount: 'L',
    currency: 'USD'
  };

  /* Turn editing off for a group by setting it to false (the controls then do not appear). */
  const EDITING = {
    stock: true,    /* Markets: change the amount in stock */
    plots: true,    /* Gardens: change the minimum gardeners a plot needs */
    contact: true   /* Workers: add and remove phone numbers and addresses */
  };

  /* app.py sends DECIMAL columns as strings. These become numbers. */
  const DECIMAL_COLUMNS = { salary: true, water_amount: true };

  const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

  /* ---------- Talking to the server ---------- */

  /*
   * Which database the pages use, decided once per page load:
   *   'mysql'   - server/app.py answered /api/health (local laptop with MySQL)
   *   'browser' - no server (e.g. the public Vercel site): browser-db.js runs the
   *               same SQL on an in-browser SQLite copy shared with /app.
   * Add ?mode=browser to the URL to force browser mode.
   */
  let modePromise = null;

  function detectMode() {
    if (modePromise) return modePromise;
    modePromise = (async function () {
      if (/[?&]mode=browser\b/.test(location.search) || !window.GardenBrowserDB) {
        return window.GardenBrowserDB ? 'browser' : 'mysql';
      }
      try {
        const ctl = new AbortController();
        const timer = setTimeout(function () { ctl.abort(); }, 2500);
        const res = await fetch('/api/health', { signal: ctl.signal, cache: 'no-store' });
        clearTimeout(timer);
        if (res.ok && /json/.test(res.headers.get('content-type') || '')) {
          const j = await res.json();
          if (j.ok) return 'mysql';
        }
      } catch (err) { /* no server */ }
      return 'browser';
    })();
    return modePromise;
  }

  async function sql(statement, params) {
    if ((await detectMode()) === 'browser') {
      return window.GardenBrowserDB.query(statement, params || null);
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      // Changes on the online database need the team passcode (asked once per tab, same as /app).
      const pass = sessionStorage.getItem(PASS_KEY);
      const headers = { 'Content-Type': 'application/json' };
      if (pass) headers['x-passcode'] = pass;
      let res;
      try {
        res = await fetch(API_URL, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify(params ? { sql: statement, params: params } : { sql: statement })
        });
      } catch (err) {
        throw new Error('Cannot reach the Garden Manager server. Start it with "python server/app.py" and open this page from http://localhost:5000.');
      }

      let data;
      try {
        data = await res.json();
      } catch (err) {
        throw new Error('The server sent an unexpected response (HTTP ' + res.status + '). Open this page from http://localhost:5000.');
      }

      if (res.status === 401 && data.needPasscode) {
        if (pass) sessionStorage.removeItem(PASS_KEY);
        if (pass && attempt) throw new Error('Wrong team passcode.');
        const p = window.prompt((pass ? 'That passcode was not accepted. ' : '') + 'Team passcode (needed to change the MySQL database):');
        if (!p) throw new Error('Cancelled: changing the database needs the team passcode.');
        sessionStorage.setItem(PASS_KEY, p);
        continue;
      }
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'The database returned an error.');
      }
      return data;
    }
    sessionStorage.removeItem(PASS_KEY);
    throw new Error('Wrong team passcode.');
  }

  function toRows(result) {
    return result.values.map(function (values) {
      const row = {};
      result.columns.forEach(function (column, i) {
        const v = values[i];
        row[column] = DECIMAL_COLUMNS[column] && v != null ? Number(v) : v;
      });
      return row;
    });
  }

  function check(name) {
    if (!IDENTIFIER.test(name)) throw new Error('Invalid table or column name: ' + name);
  }

  function selectFrom(table, columns, where) {
    check(table);
    (columns || []).forEach(check);
    let text = 'SELECT ' + (columns && columns.length ? columns.join(', ') : '*') + ' FROM ' + table;
    let params = null;
    if (where) {
      check(where.column);
      text += ' WHERE ' + where.column + ' = ?';
      params = [where.value];
    }
    return sql(text, params).then(toRows);
  }

  /** Loads several tables in parallel. spec = { TABLE: { columns: [...], where: { column, value } } } */
  async function load(spec) {
    const names = Object.keys(spec);
    const results = await Promise.all(names.map(function (name) {
      return selectFrom(name, spec[name].columns, spec[name].where);
    }));
    const T = {};
    names.forEach(function (name, i) { T[name] = results[i]; });
    return T;
  }

  /* ---------- Small helpers ---------- */

  const find = function (rows, key, value) { return rows.find(function (r) { return r[key] === value; }) || null; };
  const where = function (rows, key, value) { return rows.filter(function (r) { return r[key] === value; }); };
  const byNumber = function (key) { return function (a, b) { return a[key] - b[key]; }; };
  const byText = function (a, b) { return String(a).localeCompare(String(b)); };
  const shortName = function (g) { return g.first_name + ' ' + g.last_name; };
  const fullName = function (g) { return [g.first_name, g.middle_name, g.last_name].filter(Boolean).join(' '); };
  const stallAddress = function (s) { return s.street_num + ' ' + s.street_name + ', ' + s.city + ', ' + s.state + ' ' + s.zip; };

  function gardenerAddress(g) {
    return g.house_number + ' ' + g.street_name +
      (g.apartment_num ? ' Apt ' + g.apartment_num : '') + ', ' +
      g.city + ', ' + g.state + ' ' + g.zip_code;
  }

  /* ---------- Which tables each page needs ---------- */

  /* Names and schedules only. Salary, birth date and addresses are not loaded for other workers. */
  const GARDENER_PUBLIC = { columns: ['employee_id', 'first_name', 'last_name', 'schedule'] };

  const PLANT_TABLES = {
    PLANT: {},
    HARVEST: {},
    PLANT_CATEGORY: {},
    PLANT_SEASONS_GROWING: {},
    WATER_ALLOTMENT: {},
    WATER_ALLOTMENT_WATER_AMOUNT: {},
    CARETAKER: {},
    GARDENER: GARDENER_PUBLIC
  };

  const PLOT_TABLES = Object.assign({
    GARDEN_PLOT: {},
    GARDEN_PLOT_ACTIVE_SEASON: {},
    WORK_SCHEDULED: {}
  }, PLANT_TABLES);

  /* ---------- Joins (the same shapes the pages already use) ---------- */

  function plantDetail(T, plantId) {
    const p = find(T.PLANT, 'plant_ID', plantId);
    if (!p) return null;
    const harvest = find(T.HARVEST, 'plant_product_id', p.product_id);
    const allot = find(T.WATER_ALLOTMENT, 'p_ID', p.plant_ID);
    return {
      plant_ID: p.plant_ID,
      latin_name: p.latin_name,
      colloquial_name: p.colloquial_name,
      elevation: p.elevation,
      precipitation: p.precipitation,
      sunlight: p.sunlight,
      num_harvests: p.num_harvests,
      product: harvest
        ? { id: harvest.plant_product_id, name: harvest.plant_product_name, harvested_amount: harvest.harvested_amount }
        : null,
      categories: where(T.PLANT_CATEGORY, 'p_ID', p.plant_ID).map(function (r) { return r.category; }).sort(byText),
      growing_seasons: where(T.PLANT_SEASONS_GROWING, 'p_ID', p.plant_ID).map(function (r) { return r.seasons_growing; }).sort(byText),
      watering: allot
        ? {
            frequency: allot.watering_frequency,
            amounts: where(T.WATER_ALLOTMENT_WATER_AMOUNT, 'watering_frequency', allot.watering_frequency)
              .map(function (r) { return r.water_amount; })
              .sort(function (a, b) { return a - b; })
          }
        : null,
      caretakers: where(T.CARETAKER, 'p_ID', p.plant_ID)
        .map(function (c) { return find(T.GARDENER, 'employee_id', c.employee_id); })
        .filter(Boolean)
        .map(function (g) { return { employee_id: g.employee_id, name: shortName(g) }; })
        .sort(function (a, b) { return a.employee_id - b.employee_id; })
    };
  }

  function plotDetail(T, plot) {
    const crew = where(T.WORK_SCHEDULED, 'garden_plot_id', plot.garden_plot_id)
      .map(function (w) {
        const g = find(T.GARDENER, 'employee_id', w.employee_id);
        return g
          ? { employee_id: g.employee_id, name: shortName(g), schedule: g.schedule }
          : { employee_id: w.employee_id, name: 'Gardener ' + w.employee_id, schedule: '' };
      })
      .sort(function (a, b) { return a.employee_id - b.employee_id; });
    return {
      garden_plot_id: plot.garden_plot_id,
      minimum_gardeners_needed: plot.minimum_gardeners_needed,
      active_seasons: where(T.GARDEN_PLOT_ACTIVE_SEASON, 'garden_plot_id', plot.garden_plot_id).map(function (r) { return r.active_season; }).sort(byText),
      plant: plantDetail(T, plot.p_ID),
      crew: crew,
      gardeners_short: Math.max(0, plot.minimum_gardeners_needed - crew.length)
    };
  }

  /* ---------- Reading ---------- */

  /** Gardens page: every garden plot with its plant species. */
  async function getPlots() {
    const T = await load(PLOT_TABLES);
    return T.GARDEN_PLOT.slice().sort(byNumber('garden_plot_id')).map(function (plot) { return plotDetail(T, plot); });
  }

  /** Markets page: stalls with inventory, plus harvested vs stocked vs remaining. */
  async function getMarkets() {
    const T = await load({
      MARKET_STALLS: {},
      MARKET_STALLS_PAYMENT_METHOD: {},
      STALL_INVENTORY: {},
      HARVEST: {},
      LISTING: {},
      PLANT: { columns: ['plant_ID', 'colloquial_name'] },
      GARDENER: { columns: ['employee_id', 'first_name', 'last_name', 'stall_id'] }
    });

    const stalls = T.MARKET_STALLS.slice().sort(byNumber('stall_id')).map(function (s) {
      return {
        stall_id: s.stall_id,
        stall_number: s.stall_number,
        vendor_name: s.vendor_name,
        street: s.street_num + ' ' + s.street_name,
        city: s.city,
        state: s.state,
        zip: s.zip,
        address: stallAddress(s),
        payment_methods: where(T.MARKET_STALLS_PAYMENT_METHOD, 'stall_id', s.stall_id).map(function (r) { return r.payment_method; }).sort(byText),
        inventory: where(T.STALL_INVENTORY, 'stall_id', s.stall_id)
          .map(function (i) {
            const h = find(T.HARVEST, 'plant_product_id', i.product_id);
            return {
              product_id: i.product_id,
              product_name: i.product_name,
              amount: i.amount,
              harvested_amount: h ? h.harvested_amount : null
            };
          })
          .sort(function (a, b) { return byText(a.product_name, b.product_name); }),
        listed_plants: where(T.LISTING, 'stall_id', s.stall_id)
          .map(function (l) { return find(T.PLANT, 'plant_ID', l.p_ID); })
          .filter(Boolean)
          .map(function (p) { return p.colloquial_name; })
          .sort(byText),
        staff: where(T.GARDENER, 'stall_id', s.stall_id).sort(byNumber('employee_id')).map(shortName)
      };
    });

    const harvest = T.HARVEST.slice().sort(byNumber('plant_product_id')).map(function (h) {
      const stocked = where(T.STALL_INVENTORY, 'product_id', h.plant_product_id)
        .reduce(function (sum, i) { return sum + i.amount; }, 0);
      return {
        plant_product_id: h.plant_product_id,
        plant_product_name: h.plant_product_name,
        harvested_amount: h.harvested_amount,
        stocked_at_stalls: stocked,
        remaining: h.harvested_amount - stocked
      };
    });

    return { stalls: stalls, harvest: harvest };
  }

  /** Workers page picker (demo only): id and name of every gardener. */
  async function getWorkers() {
    const rows = await selectFrom('GARDENER', ['employee_id', 'first_name', 'last_name']);
    return rows.sort(byNumber('employee_id')).map(function (g) {
      return { employee_id: g.employee_id, name: shortName(g) };
    });
  }

  /**
   * Workers page: one gardener's personal details, schedule and assignments.
   * Only this worker's own row, phone numbers and addresses are requested.
   */
  async function getWorker(employeeId) {
    const own = { column: 'employee_id', value: employeeId };
    const results = await Promise.all([
      selectFrom('GARDENER', null, own),
      load(Object.assign({
        MARKET_STALLS: {},
        GARDENER_ADDRESS: { where: own },
        GARDENER_PHONE_NUMBER: { where: own }
      }, PLOT_TABLES))
    ]);

    const g = results[0][0];
    const T = results[1];
    if (!g) return null;

    const stall = g.stall_id != null ? find(T.MARKET_STALLS, 'stall_id', g.stall_id) : null;
    const allot = find(T.WATER_ALLOTMENT, 'watering_frequency', g.watering_frequency);
    const plant = allot ? find(T.PLANT, 'plant_ID', allot.p_ID) : null;
    const addresses = T.GARDENER_ADDRESS.map(function (r) { return r.address; }).sort(byText);

    return {
      employee_id: g.employee_id,
      first_name: g.first_name,
      middle_name: g.middle_name,
      last_name: g.last_name,
      name: shortName(g),
      full_name: fullName(g),
      date_of_birth: g.date_of_birth,
      salary: g.salary,
      schedule: g.schedule,
      phones: T.GARDENER_PHONE_NUMBER.map(function (r) { return r.phone_number; }).sort(byText),
      addresses: addresses.length ? addresses : [gardenerAddress(g)],
      addresses_from_profile: addresses.length === 0,
      stall: stall
        ? { vendor_name: stall.vendor_name, stall_number: stall.stall_number, address: stallAddress(stall) }
        : null,
      watering: allot
        ? {
            frequency: allot.watering_frequency,
            plant_name: plant ? plant.colloquial_name : null,
            amounts: where(T.WATER_ALLOTMENT_WATER_AMOUNT, 'watering_frequency', allot.watering_frequency)
              .map(function (r) { return r.water_amount; })
              .sort(function (a, b) { return a - b; })
          }
        : null,
      plots: where(T.WORK_SCHEDULED, 'employee_id', g.employee_id)
        .map(function (w) { return find(T.GARDEN_PLOT, 'garden_plot_id', w.garden_plot_id); })
        .filter(Boolean)
        .sort(byNumber('garden_plot_id'))
        .map(function (plot) { return plotDetail(T, plot); }),
      plants: where(T.CARETAKER, 'employee_id', g.employee_id)
        .map(function (c) { return plantDetail(T, c.p_ID); })
        .filter(Boolean)
        .sort(byNumber('plant_ID'))
    };
  }

  /** Workers page: whose record to show. Replace with the signed-in worker's id. */
  function getCurrentWorkerId() {
    return 1;
  }

  /* ---------- Writing ---------- */

  function wholeNumber(value, min, max, label) {
    const text = String(value).trim();
    if (!/^\d+$/.test(text)) throw new Error(label + ' must be a whole number.');
    const n = parseInt(text, 10);
    if (n < min || n > max) throw new Error(label + ' must be between ' + min + ' and ' + max + '.');
    return n;
  }

  function friendly(err, duplicateMessage) {
    if (/duplicate/i.test(err.message)) return new Error(duplicateMessage);
    return err;
  }

  /** Markets: set how many units a stall has in stock. Returns the saved number. */
  async function setStockAmount(productId, amount) {
    const n = wholeNumber(amount, 0, 10000000, 'Amount in stock');
    await sql('UPDATE STALL_INVENTORY SET amount = ? WHERE product_id = ?', [n, productId]);
    return n;
  }

  /** Gardens: set the minimum number of gardeners a plot needs. Returns the saved number. */
  async function setMinimumGardeners(plotId, count) {
    const n = wholeNumber(count, 0, 99, 'Minimum gardeners');
    await sql('UPDATE GARDEN_PLOT SET minimum_gardeners_needed = ? WHERE garden_plot_id = ?', [n, plotId]);
    return n;
  }

  function cleanText(value, max, label) {
    const text = String(value == null ? '' : value).trim();
    if (!text) throw new Error('Enter a ' + label + ' first.');
    if (text.length > max) throw new Error('The ' + label + ' can be at most ' + max + ' characters.');
    return text;
  }

  async function addPhone(employeeId, phone) {
    const text = cleanText(phone, 20, 'phone number');
    try {
      await sql('INSERT INTO GARDENER_PHONE_NUMBER (phone_number, employee_id) VALUES (?, ?)', [text, employeeId]);
    } catch (err) {
      throw friendly(err, 'That phone number is already on file.');
    }
    return text;
  }

  async function removePhone(employeeId, phone) {
    await sql('DELETE FROM GARDENER_PHONE_NUMBER WHERE phone_number = ? AND employee_id = ?', [phone, employeeId]);
  }

  async function addAddress(employeeId, address) {
    const text = cleanText(address, 200, 'address');
    try {
      await sql('INSERT INTO GARDENER_ADDRESS (address, employee_id) VALUES (?, ?)', [text, employeeId]);
    } catch (err) {
      throw friendly(err, 'That address is already on file.');
    }
    return text;
  }

  async function removeAddress(employeeId, address) {
    await sql('DELETE FROM GARDENER_ADDRESS WHERE address = ? AND employee_id = ?', [address, employeeId]);
  }

  window.GardenData = {
    getMode: detectMode,
    UNITS: UNITS,
    EDITING: EDITING,
    getPlots: getPlots,
    getMarkets: getMarkets,
    getWorkers: getWorkers,
    getWorker: getWorker,
    getCurrentWorkerId: getCurrentWorkerId,
    setStockAmount: setStockAmount,
    setMinimumGardeners: setMinimumGardeners,
    addPhone: addPhone,
    removePhone: removePhone,
    addAddress: addAddress,
    removeAddress: removeAddress
  };
})();
