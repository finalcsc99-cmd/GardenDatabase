/*
 * gardens.js
 * Shows each garden plot with the plant species growing in it, live from MySQL.
 * Filters: text search, garden area, active season, plant type.
 * Editing: the minimum number of gardeners a plot needs.
 */
(function () {
  'use strict';

  const esc = GardenUI.esc;
  const plural = GardenUI.plural;
  const U = GardenData.UNITS;
  const EDITING = GardenData.EDITING;

  const grid = document.getElementById('plot-grid');
  const countEl = document.getElementById('result-count');
  const searchEl = document.getElementById('plot-search');
  const areaEl = document.getElementById('plot-area');
  const seasonBox = document.getElementById('season-chips');
  const categoryBox = document.getElementById('category-chips');

  const SEASON_ORDER = ['Spring', 'Summer', 'Fall', 'Autumn', 'Winter'];
  const state = { q: '', area: 'all', season: 'all', category: 'all' };
  const openPlots = new Set();
  let plots = [];
  let controlsSignature = '';
  let refocusPlot = null;
  let live;

  const LEAF_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19C5 10 10 5 20 4c0 10-5 15-15 15Z" fill="currentColor"/>' +
    '<path d="M5 19 14 10" stroke="#f4f7ef" stroke-width="1.5" fill="none"/></svg>';

  /* ---------- Controls ---------- */

  function unique(list) {
    return Array.from(new Set(list));
  }

  function sortSeasons(list) {
    return list.slice().sort(function (a, b) {
      const ia = SEASON_ORDER.indexOf(a);
      const ib = SEASON_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });
  }

  function chipsHtml(values, key) {
    return ['all'].concat(values).map(function (v) {
      return '<button type="button" class="chip" data-value="' + esc(v) + '" aria-pressed="' + (state[key] === v) + '">' +
        esc(v === 'all' ? 'All' : v) + '</button>';
    }).join('');
  }

  function syncPressed() {
    [[seasonBox, 'season'], [categoryBox, 'category']].forEach(function (pair) {
      pair[0].querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.value === state[pair[1]]));
      });
    });
  }

  /** Rebuilds the filter options only when the set of seasons, types or areas has changed. */
  function refreshControls() {
    const seasons = sortSeasons(unique(plots.flatMap(function (p) { return p.active_seasons; })));
    const categories = unique(plots.flatMap(function (p) { return p.plant ? p.plant.categories : []; })).sort();
    const areas = plots.map(function (p) { return String(p.garden_plot_id); });

    const signature = JSON.stringify([seasons, categories, areas]);
    if (signature === controlsSignature) return;
    controlsSignature = signature;

    if (state.season !== 'all' && seasons.indexOf(state.season) === -1) state.season = 'all';
    if (state.category !== 'all' && categories.indexOf(state.category) === -1) state.category = 'all';
    if (state.area !== 'all' && areas.indexOf(state.area) === -1) state.area = 'all';

    seasonBox.innerHTML = chipsHtml(seasons, 'season');
    categoryBox.innerHTML = chipsHtml(categories, 'category');
    areaEl.innerHTML = '<option value="all">All areas</option>' + areas.map(function (id) {
      return '<option value="' + esc(id) + '">Plot ' + esc(id) + '</option>';
    }).join('');
    areaEl.value = state.area;
  }

  function onChipClick(key) {
    return function (e) {
      const btn = e.target.closest('button[data-value]');
      if (!btn) return;
      state[key] = btn.dataset.value;
      syncPressed();
      render();
    };
  }

  function resetFilters() {
    state.q = '';
    state.area = 'all';
    state.season = 'all';
    state.category = 'all';
    searchEl.value = '';
    areaEl.value = 'all';
    syncPressed();
    render();
  }

  /* ---------- Filtering ---------- */

  function matches(plot) {
    const plant = plot.plant;
    if (state.area !== 'all' && String(plot.garden_plot_id) !== state.area) return false;
    if (state.season !== 'all' && plot.active_seasons.indexOf(state.season) === -1) return false;
    if (state.category !== 'all' && !(plant && plant.categories.indexOf(state.category) !== -1)) return false;
    if (state.q) {
      const haystack = [
        'plot ' + plot.garden_plot_id,
        plant ? plant.colloquial_name : '',
        plant ? plant.latin_name : '',
        plant ? plant.categories.join(' ') : ''
      ].join(' ').toLowerCase();
      if (haystack.indexOf(state.q) === -1) return false;
    }
    return true;
  }

  /* ---------- Rendering ---------- */

  function tags(list) {
    return '<span class="tags">' + list.map(function (t) {
      return '<span class="tag">' + esc(t) + '</span>';
    }).join('') + '</span>';
  }

  function wateringText(w) {
    if (!w) return 'Not recorded';
    let text = w.frequency + ' ' + U.wateringFrequency;
    if (w.amounts.length) {
      text += ', ' + w.amounts.map(function (a) { return Number(a).toFixed(2) + ' ' + U.waterAmount; }).join(' or ') + ' each';
    }
    return text;
  }

  function staffingStatus(plot) {
    if (plot.gardeners_short > 0) {
      return '<p class="status status--short">Needs ' + plot.gardeners_short + ' more ' +
        plural(plot.gardeners_short, 'gardener', 'gardeners') + '</p>';
    }
    return '<p class="status status--full">Fully staffed</p>';
  }

  function minimumEditor(plot) {
    if (!EDITING.plots) return '';
    const id = esc(plot.garden_plot_id);
    return '<div class="edit-row">' +
      '<label for="min-' + id + '">Minimum gardeners needed</label>' +
      '<span class="edit-row__controls">' +
        '<input class="edit-input" id="min-' + id + '" type="number" min="0" max="99" step="1" inputmode="numeric" ' +
          'value="' + esc(plot.minimum_gardeners_needed) + '" data-min-for="' + id + '">' +
        '<button type="button" class="mini-btn" data-action="save-min" data-plot="' + id + '">Save</button>' +
      '</span></div>';
  }

  function plotCard(plot) {
    const p = plot.plant;
    if (!p) {
      return '<article class="plot"><div class="plot__top"><span class="plot__area">' + LEAF_ICON + 'Plot ' +
        esc(plot.garden_plot_id) + '</span></div><h2 class="plot__name">No plant assigned</h2></article>';
    }

    const crew = plot.crew.length
      ? '<ul>' + plot.crew.map(function (c) {
          return '<li>' + esc(c.name) + (c.schedule ? ' <span class="muted">' + esc(c.schedule) + '</span>' : '') + '</li>';
        }).join('') + '</ul>'
      : 'No gardeners scheduled';

    const caretakers = p.caretakers.length
      ? p.caretakers.map(function (c) { return esc(c.name); }).join(', ')
      : 'None assigned';

    const product = p.product
      ? esc(p.product.name) + ' <span class="muted">(' + GardenUI.formatNumber(p.product.harvested_amount) + ' harvested)</span>'
      : 'None recorded';

    return '' +
      '<article class="plot">' +
        '<div class="plot__top">' +
          '<span class="plot__area">' + LEAF_ICON + 'Plot ' + esc(plot.garden_plot_id) + '</span>' +
          tags(plot.active_seasons) +
        '</div>' +
        '<h2 class="plot__name">' + esc(p.colloquial_name) + '</h2>' +
        '<p class="plot__latin">' + esc(p.latin_name) + '</p>' +
        '<p class="plot__type">' + esc(p.categories.join(', ') || 'Uncategorized') + '</p>' +
        '<dl class="facts">' +
          '<div><dt>Sunlight</dt><dd>' + esc(p.sunlight) + '</dd></div>' +
          '<div><dt>Grows in</dt><dd>' + esc(p.growing_seasons.join(', ') || 'Not recorded') + '</dd></div>' +
          '<div><dt>Elevation</dt><dd>' + esc(p.elevation) + ' ' + esc(U.elevation) + '</dd></div>' +
          '<div><dt>Precipitation</dt><dd>' + esc(p.precipitation) + ' ' + esc(U.precipitation) + '</dd></div>' +
          '<div><dt>Harvests</dt><dd>' + esc(p.num_harvests) + '</dd></div>' +
        '</dl>' +
        staffingStatus(plot) +
        '<details data-plot="' + esc(plot.garden_plot_id) + '"' + (openPlots.has(String(plot.garden_plot_id)) ? ' open' : '') + '>' +
          '<summary>Care and crew</summary>' +
          '<dl class="care">' +
            '<div><dt>Watering</dt><dd>' + esc(wateringText(p.watering)) + '</dd></div>' +
            '<div><dt>Harvest product</dt><dd>' + product + '</dd></div>' +
            '<div><dt>Caretakers</dt><dd>' + caretakers + '</dd></div>' +
            '<div><dt>Crew (' + plot.crew.length + ' of ' + esc(plot.minimum_gardeners_needed) + ' needed)</dt><dd>' + crew + '</dd></div>' +
          '</dl>' +
          minimumEditor(plot) +
        '</details>' +
      '</article>';
  }

  function render() {
    const shown = plots.filter(matches);
    countEl.textContent = 'Showing ' + shown.length + ' of ' + plots.length + ' garden ' + plural(plots.length, 'area', 'areas');

    if (!plots.length) {
      GardenUI.message(grid, '<p>There are no garden plots in the database yet.</p>');
      return;
    }

    if (!shown.length) {
      GardenUI.message(grid, '<p>No garden areas match these filters.</p><button type="button" class="chip" id="clear-filters">Clear filters</button>');
      document.getElementById('clear-filters').addEventListener('click', resetFilters);
      return;
    }

    grid.innerHTML = shown.map(plotCard).join('');

    if (refocusPlot !== null) {
      const input = grid.querySelector('input[data-min-for="' + refocusPlot + '"]');
      if (input) input.focus();
      refocusPlot = null;
    }
  }

  function onData(data) {
    plots = data;
    refreshControls();
    render();
  }

  /* ---------- Saving ---------- */

  async function saveMinimum(plotId) {
    const input = grid.querySelector('input[data-min-for="' + plotId + '"]');
    if (!input) return;
    try {
      const n = await GardenData.setMinimumGardeners(plotId, input.value);
      GardenUI.toast('Saved. Plot ' + plotId + ' needs at least ' + n + ' ' + plural(n, 'gardener', 'gardeners') + '.');
      refocusPlot = plotId;
      await live.reload();
    } catch (err) {
      GardenUI.toast(err.message, 'error');
    }
  }

  function isBusy() {
    const a = document.activeElement;
    return !!a && grid.contains(a) && a.matches('input');
  }

  /* ---------- Events ---------- */

  seasonBox.addEventListener('click', onChipClick('season'));
  categoryBox.addEventListener('click', onChipClick('category'));

  searchEl.addEventListener('input', function () {
    state.q = searchEl.value.trim().toLowerCase();
    render();
  });

  areaEl.addEventListener('change', function () {
    state.area = areaEl.value;
    render();
  });

  /* Remember which "Care and crew" sections are open so a live update does not close them. */
  grid.addEventListener('toggle', function (e) {
    const d = e.target;
    if (!d.matches || !d.matches('details[data-plot]')) return;
    if (d.open) openPlots.add(d.dataset.plot); else openPlots.delete(d.dataset.plot);
  }, true);

  grid.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-action="save-min"]');
    if (btn) saveMinimum(btn.dataset.plot);
  });

  grid.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    const input = e.target.closest('input[data-min-for]');
    if (input) {
      e.preventDefault();
      saveMinimum(input.dataset.minFor);
    }
  });

  /* ---------- Start ---------- */

  live = GardenUI.startLive({
    load: GardenData.getPlots,
    render: onData,
    isBusy: isBusy,
    statusEl: document.getElementById('live-status'),
    onError: function (err) {
      countEl.textContent = '';
      GardenUI.message(grid, '<p>The garden areas could not be loaded.</p><p>' + esc(err.message) + '</p>');
    }
  });
})();
