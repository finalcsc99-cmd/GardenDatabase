/*
 * markets.js
 * Shows each market stall with its inventory, live from MySQL, plus a
 * harvest-vs-stock table. Stock amounts can be edited and are saved to the database.
 * Filters: text search (vendor, product, plant), payment method, city.
 */
(function () {
  'use strict';

  const esc = GardenUI.esc;
  const fmt = GardenUI.formatNumber;
  const plural = GardenUI.plural;
  const EDITING = GardenData.EDITING;

  const grid = document.getElementById('stall-grid');
  const countEl = document.getElementById('result-count');
  const searchEl = document.getElementById('stall-search');
  const payEl = document.getElementById('stall-payment');
  const cityEl = document.getElementById('stall-city');
  const harvestPanel = document.getElementById('harvest-panel');
  const harvestRows = document.getElementById('harvest-rows');

  const state = { q: '', payment: 'all', city: 'all' };
  let stalls = [];
  let harvest = [];
  let controlsSignature = '';
  let live;

  /* ---------- Controls ---------- */

  function sortedUnique(list) {
    return Array.from(new Set(list)).sort(function (a, b) { return a.localeCompare(b); });
  }

  /** Rebuilds the payment and city menus only when their options have changed. */
  function refreshControls() {
    const payments = sortedUnique(stalls.flatMap(function (s) { return s.payment_methods; }));
    const cities = sortedUnique(stalls.map(function (s) { return s.city; }));

    const signature = JSON.stringify([payments, cities]);
    if (signature === controlsSignature) return;
    controlsSignature = signature;

    if (state.payment !== 'all' && payments.indexOf(state.payment) === -1) state.payment = 'all';
    if (state.city !== 'all' && cities.indexOf(state.city) === -1) state.city = 'all';

    payEl.innerHTML = '<option value="all">Any payment method</option>' + payments.map(function (p) {
      return '<option value="' + esc(p) + '">' + esc(p) + '</option>';
    }).join('');
    cityEl.innerHTML = '<option value="all">All cities</option>' + cities.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
    payEl.value = state.payment;
    cityEl.value = state.city;
  }

  function resetFilters() {
    state.q = '';
    state.payment = 'all';
    state.city = 'all';
    searchEl.value = '';
    payEl.value = 'all';
    cityEl.value = 'all';
    render();
  }

  /* ---------- Filtering ---------- */

  function itemMatches(item) {
    return !!state.q && item.product_name.toLowerCase().indexOf(state.q) !== -1;
  }

  function stallMatches(stall) {
    if (state.payment !== 'all' && stall.payment_methods.indexOf(state.payment) === -1) return false;
    if (state.city !== 'all' && stall.city !== state.city) return false;
    if (state.q) {
      const haystack = [
        stall.vendor_name,
        'stall ' + stall.stall_number,
        stall.inventory.map(function (i) { return i.product_name; }).join(' '),
        stall.listed_plants.join(' ')
      ].join(' ').toLowerCase();
      if (haystack.indexOf(state.q) === -1) return false;
    }
    return true;
  }

  /* ---------- Rendering ---------- */

  function stockCell(stall, item) {
    if (!EDITING.stock) return fmt(item.amount);
    return '<input class="edit-input" type="number" min="0" max="10000000" step="1" inputmode="numeric" ' +
      'value="' + esc(item.amount) + '" data-product="' + esc(item.product_id) + '" data-original="' + esc(item.amount) + '" ' +
      'data-name="' + esc(item.product_name) + '" ' +
      'aria-label="In stock: ' + esc(item.product_name) + ' at ' + esc(stall.vendor_name) + '">';
  }

  function inventoryTable(stall) {
    if (!stall.inventory.length) {
      return '<p class="empty-inventory">No inventory is recorded for this stall.</p>';
    }

    const rows = stall.inventory.map(function (item) {
      const hasHarvest = item.harvested_amount > 0;
      const pct = hasHarvest ? Math.min(100, Math.round(item.amount / item.harvested_amount * 100)) : null;
      const share = hasHarvest
        ? '<div class="share"><span class="share__bar" aria-hidden="true"><span data-pct="' + pct + '"></span></span>' +
          '<span class="share__pct">' + pct + '%</span></div>'
        : 'Not recorded';

      return '<tr' + (itemMatches(item) ? ' class="is-match"' : '') + '>' +
        '<th scope="row">' + esc(item.product_name) + '</th>' +
        '<td class="num">' + stockCell(stall, item) + '</td>' +
        '<td>' + share + '</td>' +
        '</tr>';
    }).join('');

    return '<div class="table-wrap"><table class="data-table">' +
      '<caption class="sr-only">Inventory at ' + esc(stall.vendor_name) + '</caption>' +
      '<thead><tr><th scope="col">Product</th><th scope="col" class="num">In stock</th><th scope="col">Share of harvest</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>';
  }

  function stallCard(stall) {
    const payments = stall.payment_methods.length
      ? '<span class="pay">' + stall.payment_methods.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') + '</span>'
      : 'Not recorded';

    return '' +
      '<article class="stall">' +
        '<div class="awning" aria-hidden="true"></div>' +
        '<div class="stall__body">' +
          '<header class="stall__head">' +
            '<h2 class="stall__name">' + esc(stall.vendor_name) + '</h2>' +
            '<p class="stall__no">Stall ' + esc(stall.stall_number) + '</p>' +
          '</header>' +
          '<address>' + esc(stall.street) + '<br>' + esc(stall.city) + ', ' + esc(stall.state) + ' ' + esc(stall.zip) + '</address>' +
          '<dl class="meta">' +
            '<div><dt>Payment</dt><dd>' + payments + '</dd></div>' +
            '<div><dt>Staffed by</dt><dd>' + esc(stall.staff.join(', ') || 'No one assigned') + '</dd></div>' +
            '<div><dt>Plants listed</dt><dd>' + esc(stall.listed_plants.join(', ') || 'None') + '</dd></div>' +
          '</dl>' +
          inventoryTable(stall) +
        '</div>' +
      '</article>';
  }

  function render() {
    const shown = stalls.filter(stallMatches);
    countEl.textContent = 'Showing ' + shown.length + ' of ' + stalls.length + ' ' + plural(stalls.length, 'stall', 'stalls');

    if (!stalls.length) {
      GardenUI.message(grid, '<p>There are no market stalls in the database yet.</p>');
      return;
    }

    if (!shown.length) {
      GardenUI.message(grid, '<p>No stalls match these filters.</p><button type="button" id="clear-filters">Clear filters</button>');
      document.getElementById('clear-filters').addEventListener('click', resetFilters);
      return;
    }

    grid.innerHTML = shown.map(stallCard).join('');
    grid.querySelectorAll('[data-pct]').forEach(function (bar) {
      bar.style.width = bar.dataset.pct + '%';
    });
  }

  function renderHarvest() {
    if (!harvest.length) {
      harvestPanel.hidden = true;
      return;
    }
    harvestRows.innerHTML = harvest.map(function (h) {
      return '<tr>' +
        '<th scope="row">' + esc(h.plant_product_name) + '</th>' +
        '<td class="num">' + fmt(h.harvested_amount) + '</td>' +
        '<td class="num">' + fmt(h.stocked_at_stalls) + '</td>' +
        '<td class="num">' + fmt(h.remaining) + '</td>' +
        '</tr>';
    }).join('');
    harvestPanel.hidden = false;
  }

  function onData(data) {
    stalls = data.stalls;
    harvest = data.harvest;
    refreshControls();
    renderHarvest();
    render();
  }

  function isBusy() {
    const a = document.activeElement;
    return !!a && grid.contains(a) && a.matches('input');
  }

  /* ---------- Events ---------- */

  searchEl.addEventListener('input', function () {
    state.q = searchEl.value.trim().toLowerCase();
    render();
  });
  payEl.addEventListener('change', function () {
    state.payment = payEl.value;
    render();
  });
  cityEl.addEventListener('change', function () {
    state.city = cityEl.value;
    render();
  });

  /* Saves a stock amount when the person finishes editing it (Enter or leaving the field). */
  grid.addEventListener('change', async function (e) {
    const input = e.target.closest('input[data-product]');
    if (!input) return;
    const original = input.dataset.original;
    try {
      const n = await GardenData.setStockAmount(Number(input.dataset.product), input.value);
      input.dataset.original = String(n);
      input.value = String(n);
      GardenUI.toast('Saved. ' + input.dataset.name + ': ' + fmt(n) + ' in stock.');
      live.refresh();
    } catch (err) {
      input.value = original;
      GardenUI.toast(err.message, 'error');
    }
  });

  grid.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('input[data-product]')) {
      e.preventDefault();
      e.target.blur();
    }
  });

  /* ---------- Start ---------- */

  live = GardenUI.startLive({
    load: GardenData.getMarkets,
    render: onData,
    isBusy: isBusy,
    statusEl: document.getElementById('live-status'),
    onError: function (err) {
      countEl.textContent = '';
      GardenUI.message(grid, '<p>The market stalls could not be loaded.</p><p>' + esc(err.message) + '</p>');
    }
  });
})();
