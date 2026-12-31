/* Cashier / staff personal expense reimbursement form and history. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var api = VARSA_EXPENSES;
  var photosApi = ExpensePhotos;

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
  function homeHref() { return demo() ? '../?demo=1' : '../'; }
  function parentHref() {
    var nav = window.VARSA_CASHIER_NAV;
    if (nav && nav.isLeader && nav.isLeader()) return homeHref();
    return '../cashier-ops/?menu=pay' + (demo() ? '&demo=1' : '');
  }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }

  var session = loadSession();
  if (!session) { location.replace(homeHref()); return; }

  var user = session.user;
  var homeStore = api.storeName(user.store) || 'Thomasville Chevron';
  var state = {
    store: homeStore,
    date: demo() ? '2026-12-28' : api.todayISO(),
    amount: '',
    vendor: '',
    details: '',
    dataUrl: '',
    fileName: '',
    expenses: [],
    thumbs: {},
    flash: '',
    error: '',
    busy: false,
    preview: ''
  };

  function header() {
    return '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Personal Expense Reimbursement</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(parentHref()) + '">Back</a><a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>';
  }
  function expenseCard(row) {
    var src = state.thumbs[row.receiptId] || row.dataUrl || '';
    return '<article class="expense" data-expense="' + h(row.id) + '">' +
      '<div class="expense-top"><div><b>' + h(row.vendor) + '</b><p class="meta">' + h(row.date) + ' · ' + h(row.store) + '</p></div>' +
      '<div><div class="amount">' + h(api.moneyLabel(row.amount)) + '</div><span class="badge ' + h(row.status) + '">' + h(row.status) + '</span></div></div>' +
      '<p>' + h(row.details) + '</p>' +
      (src ? '<img class="thumb" alt="Receipt photo" data-preview="' + h(row.id) + '" src="' + h(src) + '">' : '<p class="muted">Receipt photo</p>') +
      (row.managerNote ? '<p class="muted">Manager note: ' + h(row.managerNote) + '</p>' : '') +
      '</article>';
  }
  function render() {
    var photoBlock = state.dataUrl
      ? '<div class="preview"><img id="receipt-preview" alt="Receipt preview" src="' + h(state.dataUrl) + '"></div>' +
        '<div class="photo-actions"><button class="btn secondary" id="retake" type="button">Retake</button>' +
        '<button class="btn secondary" id="remove-photo" type="button">Remove</button></div>'
      : '<label class="file-btn">Take or upload receipt photo<input id="receipt-file" type="file" accept="image/*" capture="environment"></label>';
    var history = (state.expenses || []).map(expenseCard).join('') || '<p class="card muted">No personal expenses submitted yet.</p>';
    var flash = state.flash ? '<div class="flash" id="flash">' + h(state.flash) + '</div>' : '';
    var err = state.error ? '<div class="flash err" id="form-error" role="alert">' + h(state.error) + '</div>' : '';
    document.getElementById('app').innerHTML =
      header() +
      '<div class="wrap">' +
      '<h1>Submit Personal Expense</h1>' +
      '<p class="muted">Use this when you paid out of pocket for a Thomasville Chevron or Thomasville Outrun purchase. Attach the receipt photo and the amount.</p>' +
      flash +
      '<form class="card" id="expense-form">' +
      '<div class="two"><div><label for="store">Store</label><select id="store">' +
      api.STORES.map(function (name) {
        return '<option value="' + h(name) + '"' + (state.store === name ? ' selected' : '') + '>' + h(name) + '</option>';
      }).join('') + '</select></div>' +
      '<div><label for="purchase-date">Purchase Date</label><input id="purchase-date" type="date" value="' + h(state.date) + '"></div></div>' +
      '<label for="amount">Purchase Amount ($)</label><input id="amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" value="' + h(state.amount) + '">' +
      '<label for="vendor">Where Bought / Vendor</label><input id="vendor" type="text" placeholder="Walmart, Dollar General, hardware store" value="' + h(state.vendor) + '">' +
      '<label for="details">Details / What Was Bought</label><textarea id="details" placeholder="What was bought and why the store needed it">' + h(state.details) + '</textarea>' +
      '<label>Receipt Photo</label>' + photoBlock +
      '<p class="submitted-by" id="submitted-by">Submitted By: ' + h(user.name) + ' · ' + h(user.email) + '</p>' +
      err +
      '<button class="btn" id="submit-expense" type="submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'Submitting…' : 'Submit expense') + '</button>' +
      '</form>' +
      '<h2>My Submitted Expenses</h2>' + history +
      '</div>' +
      (state.preview ? '<div class="lightbox" id="lightbox"><img alt="Receipt photo" src="' + h(state.preview) + '"></div>' : '');
  }
  function readForm() {
    state.store = (document.getElementById('store') || {}).value || state.store;
    state.date = (document.getElementById('purchase-date') || {}).value || state.date;
    state.amount = (document.getElementById('amount') || {}).value || '';
    state.vendor = (document.getElementById('vendor') || {}).value || '';
    state.details = (document.getElementById('details') || {}).value || '';
  }
  function loadThumbs(rows) {
    var jobs = (rows || []).map(function (row) {
      if (!row.receiptId || state.thumbs[row.receiptId] || row.dataUrl) {
        if (row.dataUrl) state.thumbs[row.receiptId] = row.dataUrl;
        return Promise.resolve();
      }
      return api.photo(row.receiptId).then(function (res) {
        if (res && res.ok && res.dataUrl) state.thumbs[row.receiptId] = res.dataUrl;
      });
    });
    return Promise.all(jobs);
  }
  function refresh() {
    return api.list(user, {}).then(function (res) {
      if (res && res.ok === false && /unknown action|not set up/i.test(res.error || '')) {
        state.error = 'Personal expenses are being set up — check back shortly.';
        state.expenses = [];
        return;
      }
      state.expenses = (res && res.expenses) || [];
      return loadThumbs(state.expenses);
    }).then(render);
  }
  function onFile(file) {
    if (!file) return;
    state.error = '';
    photosApi.compressFile(file).then(function (out) {
      return photosApi.blobToDataUrl(out.blob);
    }).then(function (dataUrl) {
      state.dataUrl = dataUrl;
      state.fileName = 'receipt.jpg';
      render();
    }).catch(function () {
      state.error = 'Could not read that receipt photo. Try another picture.';
      render();
    });
  }

  document.getElementById('app').addEventListener('submit', function (ev) {
    if (!ev.target || ev.target.id !== 'expense-form') return;
    ev.preventDefault();
    readForm();
    var check = api.validateSubmit({
      store: state.store, date: state.date, amount: state.amount, vendor: state.vendor,
      details: state.details, dataUrl: state.dataUrl
    });
    if (!check.ok) { state.error = check.error; render(); return; }
    state.busy = true;
    state.error = '';
    render();
    api.uploadReceipt(state.dataUrl, check.store, check.date).then(function (up) {
      if (!up || !up.ok) throw new Error((up && up.error) || 'Could not save the receipt photo.');
      return api.submit(user, {
        store: check.store,
        date: check.date,
        amount: check.amount,
        vendor: check.vendor,
        details: check.details,
        receiptId: up.id,
        receiptName: up.name || state.fileName || 'receipt.jpg',
        dataUrl: state.dataUrl
      });
    }).then(function (res) {
      state.busy = false;
      if (!res || !res.ok) {
        state.error = (res && res.error) || 'The expense could not be submitted. Try again.';
        render();
        return;
      }
      state.amount = '';
      state.vendor = '';
      state.details = '';
      state.dataUrl = '';
      state.fileName = '';
      state.flash = 'Expense submitted. A manager will review it for reimbursement.';
      return refresh();
    }).catch(function (err) {
      state.busy = false;
      state.error = (err && err.message) || 'The expense could not be submitted. Try again.';
      render();
    });
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    if (ev.target && ev.target.id === 'receipt-file') onFile(ev.target.files && ev.target.files[0]);
  });
  document.getElementById('app').addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.id === 'retake') {
      readForm();
      state.dataUrl = '';
      render();
      var input = document.getElementById('receipt-file');
      if (input) input.click();
      return;
    }
    if (t.id === 'remove-photo') {
      readForm();
      state.dataUrl = '';
      state.fileName = '';
      render();
      return;
    }
    if (t.id === 'lightbox' || (t.closest && t.closest('#lightbox'))) { state.preview = ''; render(); return; }
    var previewId = t.getAttribute && t.getAttribute('data-preview');
    if (previewId) {
      var row = (state.expenses || []).filter(function (item) { return item.id === previewId; })[0];
      state.preview = (row && (state.thumbs[row.receiptId] || row.dataUrl)) || t.getAttribute('src') || '';
      render();
    }
  });

  refresh();
})();
