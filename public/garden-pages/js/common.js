/*
 * common.js
 * Helpers shared by the gardens, markets and workers pages, including the
 * live-update loop that keeps each page in step with the MySQL database.
 */
(function () {
  'use strict';

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /** Escape text before putting it into an HTML string. Use it on every value from the database. */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) { return ESCAPES[c]; });
  }

  /** "1990-04-12" becomes "April 12, 1990" without shifting the day across time zones. */
  function formatDate(iso) {
    const parts = String(iso || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return String(iso || '');
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  function formatNumber(n) {
    return Number(n).toLocaleString('en-US');
  }

  function formatMoney(n, currency) {
    return Number(n).toLocaleString('en-US', { style: 'currency', currency: currency || 'USD' });
  }

  function plural(n, one, many) {
    return n === 1 ? one : many;
  }

  /** Show a message in place of content, for load errors and empty states. */
  function message(container, html) {
    container.innerHTML = '<div class="state-message">' + html + '</div>';
  }

  /** A short message in the corner, for "Saved" and for errors. kind is "error" for problems. */
  function toast(text, kind) {
    let region = document.getElementById('toast-region');
    if (!region) {
      region = document.createElement('div');
      region.id = 'toast-region';
      region.className = 'toast-region';
      region.setAttribute('aria-live', 'polite');
      document.body.appendChild(region);
    }
    const el = document.createElement('p');
    el.className = 'toast' + (kind === 'error' ? ' toast--error' : '');
    if (kind === 'error') el.setAttribute('role', 'alert');
    el.textContent = text;
    region.appendChild(el);
    setTimeout(function () { el.remove(); }, kind === 'error' ? 7000 : 3000);
  }

  /**
   * Keeps a page in step with the database.
   *
   *   load()    returns the page's data (a promise)
   *   render()  draws the data; called only when it changed
   *   isBusy()  optional; return true while the person is typing so the page is not redrawn under them
   *   onError() optional; called once if the very first load fails
   *   statusEl  optional element that shows "Live" or the connection problem
   *
   * It checks every few seconds while the tab is visible, checks again when
   * the tab becomes visible, and returns { refresh, reload }.
   */
  function startLive(opts) {
    const interval = opts.interval || 4000;
    const statusEl = opts.statusEl || null;
    let lastJSON = null;
    let loading = false;
    let queuedRun = false;
    let queuedForce = false;
    let errorShown = false;

    function setStatus(state, text) {
      if (!statusEl) return;
      statusEl.dataset.state = state;
      statusEl.textContent = text;
    }

    async function tick(force) {
      if (loading) {
        queuedRun = true;
        queuedForce = queuedForce || !!force;
        return;
      }
      loading = true;
      try {
        const data = await opts.load();
        const json = JSON.stringify(data);
        errorShown = false;
        const mode = window.GardenData && GardenData.getMode ? await GardenData.getMode() : 'mysql';
        setStatus('ok', (mode === 'browser'
          ? 'Your browser copy of the database (shared with the Garden Manager app). Last checked '
          : 'Live from MySQL. Last checked ') + new Date().toLocaleTimeString('en-US'));
        if (force || json !== lastJSON) {
          if (force || !(opts.isBusy && opts.isBusy())) {
            lastJSON = json;
            opts.render(data);
          }
        }
      } catch (err) {
        console.error(err);
        setStatus('error', err.message || 'Cannot reach the database.');
        if (lastJSON === null && !errorShown && opts.onError) {
          errorShown = true;
          opts.onError(err);
        }
      } finally {
        loading = false;
        if (queuedRun) {
          const f = queuedForce;
          queuedRun = false;
          queuedForce = false;
          tick(f);
        }
      }
    }

    function loop() {
      setTimeout(async function () {
        if (!document.hidden) await tick(false);
        loop();
      }, interval);
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tick(false);
    });

    setStatus('connecting', 'Connecting to the database...');
    tick(true).then(loop);

    return {
      refresh: function () { return tick(false); },
      reload: function () { return tick(true); }
    };
  }

  window.GardenUI = {
    esc: esc,
    formatDate: formatDate,
    formatNumber: formatNumber,
    formatMoney: formatMoney,
    plural: plural,
    message: message,
    toast: toast,
    startLive: startLive
  };
})();
