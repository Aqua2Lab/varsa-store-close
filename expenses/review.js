/* Manager and owner review of cashier personal expense reimbursements. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var api = VARSA_EXPENSES;

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function demo() { return qs('demo') === '1'; }
  function managerHref() { return demo() ? '../manager/?demo=1' : '../manager/'; }
  function homeHref() { return demo() ? '../?demo=1' : '../'; }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }

  var session = loadSession();
  if (!session) { location.replace(homeHref()); return; }
  if (!api.canReview(session.user)) { location.replace(homeHref()); return; }

  var user = session.user;
  var state = {
    store: '',
    status: '',
    expenses: [],
    thumbs: {},
    notes: {},
    error: '',
    flash: '',
    preview: '',
    busyId: ''
  };

  function header() {
    return '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Cashier Expense Reimbursements</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(managerHref()) + '">Back</a><a class="home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>';
  }
  function expenseCard(row) {
    var src = state.thumbs[row.receiptId] || row.dataUrl || '';
    var next = api.nextStatus(row.status);
    var note = state.notes[row.id] != null ? state.notes[row.id] : (row.managerNote || '');
    var action = next
      ? '<button class="btn" type="button" data-advance="' + h(row.id) + '" data-status="' + h(next) + '"' +
        (state.busyId === row.id ? ' disabled' : '') + '>' + (next === 'Approved' ? 'Approve' : 'Mark Reimbursed') + '</button>'
      : '';
    return '<article class="expense" data-expense="' + h(row.id) + '" data-store="' + h(row.store) + '" data-status="' + h(row.status) + '" data-employee-name="' + h(row.name) + '" data-employee-email="' + h(row.email) + '">' +
      '<div class="expense-top"><div><b>' + h(row.name) + '</b><p class="meta">' + h(row.date) + ' · ' + h(row.store) + ' · ' + h(row.vendor) + '</p></div>' +
      '<div><div class="amount">' + h(api.moneyLabel(row.amount)) + '</div><span class="badge ' + h(row.status) + '">' + h(row.status) + '</span></div></div>' +
      '<p>' + h(row.details) + '</p>' +
      '<p class="muted">Submitted by ' + h(row.name) + ' · ' + h(row.email) + '</p>' +
      (src ? '<img class="thumb" alt="Receipt photo" data-preview="' + h(row.id) + '" src="' + h(src) + '">' : '<p class="muted">Receipt photo missing</p>') +
      '<label for="note-' + h(row.id) + '">Manager note (optional)</label>' +
      '<textarea id="note-' + h(row.id) + '" data-note="' + h(row.id) + '">' + h(note) + '</textarea>' +
      '<div class="row-actions">' + action + '</div>' +
      '</article>';
  }
  function render() {
    var storeFilters = '<div class="filters" id="store-filters">' +
      '<button type="button" data-store="" aria-pressed="' + (!state.store ? 'true' : 'false') + '">Both stores</button>' +
      api.STORES.map(function (name) {
        return '<button type="button" data-store="' + h(name) + '" aria-pressed="' + (state.store === name ? 'true' : 'false') + '">' + h(name) + '</button>';
      }).join('') + '</div>';
    var statusFilters = '<div class="filters" id="status-filters">' +
      '<button type="button" data-status="" aria-pressed="' + (!state.status ? 'true' : 'false') + '">All statuses</button>' +
      api.STATUSES.map(function (name) {
        return '<button type="button" data-status="' + h(name) + '" aria-pressed="' + (state.status === name ? 'true' : 'false') + '">' + h(name) + '</button>';
      }).join('') + '</div>';
    var body = (state.expenses || []).map(expenseCard).join('') || '<p class="card">No cashier expense reimbursements for this filter.</p>';
    document.getElementById('app').innerHTML =
      header() +
      '<div class="wrap">' +
      '<h1>Cashier Expense Reimbursements</h1>' +
      '<p class="muted">Review out-of-pocket store purchases, open the receipt photo, and move each item from Pending to Approved to Reimbursed.</p>' +
      (state.flash ? '<div class="flash">' + h(state.flash) + '</div>' : '') +
      (state.error ? '<div class="flash err" role="alert">' + h(state.error) + '</div>' : '') +
      storeFilters + statusFilters + body +
      '</div>' +
      (state.preview ? '<div class="lightbox" id="lightbox"><img alt="Receipt photo" src="' + h(state.preview) + '"></div>' : '');
  }
  function loadThumbs(rows) {
    var jobs = (rows || []).map(function (row) {
      if (!row.receiptId) return Promise.resolve();
      if (row.dataUrl) { state.thumbs[row.receiptId] = row.dataUrl; return Promise.resolve(); }
      if (state.thumbs[row.receiptId]) return Promise.resolve();
      return api.photo(row.receiptId).then(function (res) {
        if (res && res.ok && res.dataUrl) state.thumbs[row.receiptId] = res.dataUrl;
      });
    });
    return Promise.all(jobs);
  }
  function refresh() {
    return api.list(user, { store: state.store, status: state.status }).then(function (res) {
      if (!res || !res.ok) {
        state.error = (res && /unknown action|not set up/i.test(res.error || ''))
          ? 'Personal expenses are being set up — check back shortly.'
          : ((res && res.error) || 'Could not load expense reimbursements.');
        state.expenses = [];
        render();
        return;
      }
      state.error = '';
      state.expenses = res.expenses || [];
      return loadThumbs(state.expenses).then(render);
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var t = ev.target.closest('button, img, .lightbox');
    if (!t) return;
    if (t.id === 'lightbox' || (t.closest && t.closest('#lightbox'))) { state.preview = ''; render(); return; }
    if (t.hasAttribute('data-store') && t.parentNode && t.parentNode.id === 'store-filters') {
      state.store = t.getAttribute('data-store') || '';
      refresh();
      return;
    }
    if (t.hasAttribute('data-status') && t.parentNode && t.parentNode.id === 'status-filters') {
      state.status = t.getAttribute('data-status') || '';
      refresh();
      return;
    }
    var previewId = t.getAttribute('data-preview');
    if (previewId) {
      var row = (state.expenses || []).filter(function (item) { return item.id === previewId; })[0];
      state.preview = (row && (state.thumbs[row.receiptId] || row.dataUrl)) || t.getAttribute('src') || '';
      render();
      return;
    }
    var id = t.getAttribute('data-advance');
    if (id) {
      var noteEl = document.querySelector('[data-note="' + id + '"]');
      var note = noteEl ? noteEl.value : '';
      state.notes[id] = note;
      state.busyId = id;
      api.update(user, id, t.getAttribute('data-status'), note).then(function (res) {
        state.busyId = '';
        if (!res || !res.ok) {
          state.error = (res && res.error) || 'Could not update that reimbursement.';
          render();
          return;
        }
        state.flash = 'Updated to ' + t.getAttribute('data-status') + '.';
        return refresh();
      });
    }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    var id = ev.target && ev.target.getAttribute('data-note');
    if (id) state.notes[id] = ev.target.value;
  });

  refresh();
})();
