/*
 * workers.js
 * Shows one gardener's schedule, assignments and contact details from MySQL.
 */
(function () {
  'use strict';

  const esc = GardenUI.esc;
  const view = document.getElementById('worker-view');
  const picker = document.getElementById('worker-select');
  const pickerWrap = document.getElementById('picker');
  const SHOW_WORKER_PICKER = false;
  let workerId = GardenData.getCurrentWorkerId();
  let live;

  function detail(label, value) {
    return '<div><dt>' + esc(label) + '</dt><dd>' + esc(value || 'Not recorded') + '</dd></div>';
  }

  function contactList(worker, kind, values, fromProfile) {
    const label = kind === 'phone' ? 'Phone numbers' : 'Addresses';
    const removeAction = kind === 'phone' ? 'remove-phone' : 'remove-address';
    const list = values.length
      ? '<ul>' + values.map(function (value) {
          return '<li>' + esc(value) + (fromProfile ? '' :
            ' <button type="button" class="btn btn--small" data-contact-action="' + removeAction +
            '" data-value="' + esc(value) + '">Remove</button>') + '</li>';
        }).join('') + '</ul>'
      : '<p class="empty">No ' + (kind === 'phone' ? 'phone numbers' : 'addresses') + ' on file.</p>';
    const inputLabel = kind === 'phone' ? 'Add phone number' : 'Add address';
    const field = kind === 'phone'
      ? '<input name="value" type="tel" maxlength="20" required aria-label="' + inputLabel + '">'
      : '<input name="value" type="text" maxlength="200" required aria-label="' + inputLabel + '">';

    return '<section class="panel">' +
      '<header class="panel__head"><h2>' + label + '</h2></header>' +
      '<div class="panel__body">' + list +
        (fromProfile ? '<p class="muted">This address comes from the gardener profile.</p>' : '') +
        '<form data-contact-form="add-' + kind + '">' + field +
          '<button class="btn btn--small" type="submit">Add</button>' +
        '</form>' +
      '</div></section>';
  }

  function plotTable(worker) {
    if (!worker.plots.length) return '<p class="empty">No garden plots are assigned.</p>';
    return '<div class="table-wrap"><table class="table">' +
      '<thead><tr><th scope="col">Plot</th><th scope="col">Plant</th><th scope="col">Active seasons</th><th scope="col">Staffing</th></tr></thead><tbody>' +
      worker.plots.map(function (plot) {
        const plant = plot.plant ? plot.plant.colloquial_name : 'No plant assigned';
        const seasons = plot.active_seasons.join(', ') || 'Not recorded';
        const staffed = plot.gardeners_short
          ? 'Needs ' + plot.gardeners_short + ' more'
          : 'Fully staffed';
        return '<tr><th scope="row">' + esc(plot.garden_plot_id) + '</th><td>' + esc(plant) +
          '</td><td>' + esc(seasons) + '</td><td>' + esc(staffed) + '</td></tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  function plantList(worker) {
    if (!worker.plants.length) return '<p class="empty">No plants are assigned for care.</p>';
    return '<ul>' + worker.plants.map(function (plant) {
      return '<li>' + esc(plant.colloquial_name) +
        (plant.categories.length ? ' <span class="muted">(' + esc(plant.categories.join(', ')) + ')</span>' : '') +
        '</li>';
    }).join('') + '</ul>';
  }

  function render(worker) {
    if (!worker) {
      GardenUI.message(view, '<p>This gardener could not be found.</p>');
      return;
    }

    const stall = worker.stall
      ? worker.stall.vendor_name + ' (Stall ' + worker.stall.stall_number + '), ' + worker.stall.address
      : 'No market stall assigned';
    const watering = worker.watering
      ? worker.watering.frequency + ' times per week' +
        (worker.watering.plant_name ? ' for ' + worker.watering.plant_name : '')
      : 'No watering assignment';
    const amounts = worker.watering && worker.watering.amounts.length
      ? worker.watering.amounts.map(function (amount) {
          return Number(amount).toFixed(2) + ' ' + GardenData.UNITS.waterAmount;
        }).join(' or ')
      : 'Not recorded';

    document.getElementById('page-sub').textContent = worker.full_name + ' · Schedule, assignments and contact details';
    view.innerHTML =
      '<div class="layout">' +
        '<div class="stack">' +
          '<section class="panel">' +
            '<header class="panel__head"><h2>Weekly schedule</h2><p>As recorded in the database</p></header>' +
            '<div class="panel__body"><p>' + esc(worker.schedule || 'No schedule recorded') + '</p></div>' +
          '</section>' +
          '<section class="panel">' +
            '<header class="panel__head"><h2>Garden plot assignments</h2><p>' + worker.plots.length + ' assigned</p></header>' +
            '<div class="panel__body">' + plotTable(worker) + '</div>' +
          '</section>' +
          '<section class="panel">' +
            '<header class="panel__head"><h2>Plants cared for</h2></header>' +
            '<div class="panel__body">' + plantList(worker) + '</div>' +
          '</section>' +
        '</div>' +
        '<div class="stack">' +
          '<section class="panel panel--personal">' +
            '<header class="panel__head"><h2>Personal details</h2></header>' +
            '<div class="panel__body"><dl class="details">' +
              detail('Employee ID', worker.employee_id) +
              detail('Name', worker.full_name) +
              detail('Date of birth', worker.date_of_birth ? GardenUI.formatDate(worker.date_of_birth) : '') +
              detail('Salary', worker.salary == null ? '' : GardenUI.formatMoney(worker.salary, GardenData.UNITS.currency)) +
              detail('Assigned market stall', stall) +
              detail('Watering assignment', watering) +
              detail('Water amount per watering', amounts) +
            '</dl></div>' +
          '</section>' +
          contactList(worker, 'phone', worker.phones, false) +
          contactList(worker, 'address', worker.addresses, worker.addresses_from_profile) +
        '</div>' +
      '</div>';
  }

  async function populatePicker() {
    if (!SHOW_WORKER_PICKER) return;
    const workers = await GardenData.getWorkers();
    picker.innerHTML = workers.map(function (worker) {
      return '<option value="' + esc(worker.employee_id) + '">' + esc(worker.name) + '</option>';
    }).join('');
    picker.value = String(workerId);
    pickerWrap.hidden = false;
  }

  function isBusy() {
    const active = document.activeElement;
    return !!active && (view.contains(active) || picker.contains(active)) &&
      (active.matches('input') || active.matches('select'));
  }

  async function updateContact(action, value) {
    const methods = {
      'add-phone': GardenData.addPhone,
      'remove-phone': GardenData.removePhone,
      'add-address': GardenData.addAddress,
      'remove-address': GardenData.removeAddress
    };
    await methods[action](workerId, value);
    await live.reload();
  }

  view.addEventListener('submit', async function (event) {
    const form = event.target.closest('form[data-contact-form]');
    if (!form) return;
    event.preventDefault();
    const action = form.dataset.contactForm;
    const value = form.elements.value.value;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await updateContact(action, value);
      GardenUI.toast(action === 'add-phone' ? 'Phone number saved.' : 'Address saved.');
    } catch (err) {
      GardenUI.toast(err.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  view.addEventListener('click', async function (event) {
    const button = event.target.closest('button[data-contact-action]');
    if (!button) return;
    button.disabled = true;
    try {
      await updateContact(button.dataset.contactAction, button.dataset.value);
      GardenUI.toast(button.dataset.contactAction === 'remove-phone' ? 'Phone number removed.' : 'Address removed.');
    } catch (err) {
      button.disabled = false;
      GardenUI.toast(err.message, 'error');
    }
  });

  picker.addEventListener('change', function () {
    workerId = Number(picker.value);
    live.reload();
  });

  document.getElementById('print-btn').addEventListener('click', function () {
    window.print();
  });

  live = GardenUI.startLive({
    load: function () { return GardenData.getWorker(workerId); },
    render: render,
    isBusy: isBusy,
    onError: function (err) {
      GardenUI.message(view, '<p>The worker record could not be loaded.</p><p>' + esc(err.message) + '</p>');
    }
  });

  populatePicker().catch(function (err) {
    console.error(err);
    GardenUI.toast(err.message, 'error');
  });
})();
