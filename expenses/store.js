/* Personal expense reimbursements for Varsa Group store staff.
   Live rows go to PortalApi.gs (Cashier_Expenses + Drive receipts).
   Demo rows stay on this device so ?demo=1 can preview both screens. */
(function (root) {
  'use strict';

  var KEY = 'varsa.expenses.demo.v1';
  var STORES = ['Thomasville Chevron', 'Thomasville Outrun'];
  var STATUSES = ['Pending', 'Approved', 'Reimbursed'];

  function storeName(store) {
    var s = String(store || '');
    if (/outrun/i.test(s)) return 'Thomasville Outrun';
    if (/chevron/i.test(s)) return 'Thomasville Chevron';
    return '';
  }
  function money(n) {
    var v = Number(n);
    if (!isFinite(v)) return 0;
    return Math.round(v * 100) / 100;
  }
  function moneyLabel(n) {
    return '$' + money(n).toFixed(2);
  }
  function todayISO() {
    var d = new Date();
    var pad = function (x) { return (x < 10 ? '0' : '') + x; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function validateSubmit(payload) {
    payload = payload || {};
    var store = storeName(payload.store);
    var date = String(payload.date || '').slice(0, 10);
    var amount = money(payload.amount);
    var vendor = String(payload.vendor || '').trim();
    var details = String(payload.details || '').trim();
    if (!store) return { ok: false, error: 'Choose Thomasville Chevron or Thomasville Outrun.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Choose the purchase date.' };
    if (!(amount > 0)) return { ok: false, error: 'Enter a purchase amount greater than $0.' };
    if (!vendor) return { ok: false, error: 'Enter where the purchase was made.' };
    if (!details) return { ok: false, error: 'Describe what was bought and why.' };
    if (!payload.receiptId && !payload.dataUrl) return { ok: false, error: 'Add a photo of the receipt.' };
    return { ok: true, store: store, date: date, amount: amount, vendor: vendor, details: details };
  }
  function nextStatus(status) {
    if (status === 'Pending') return 'Approved';
    if (status === 'Approved') return 'Reimbursed';
    return '';
  }
  function canReview(user) {
    return !!(user && (user.role === 'manager' || user.role === 'admin'));
  }
  function demoReceipt(title, amount, vendor) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="560" viewBox="0 0 420 560">' +
      '<rect width="420" height="560" fill="#f7f4ea"/>' +
      '<rect x="18" y="18" width="384" height="524" fill="#fffef8" stroke="#d8d0b8"/>' +
      '<text x="210" y="70" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="#1F2A44">' + vendor + '</text>' +
      '<text x="210" y="98" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" fill="#5c6773">Thomasville, GA</text>' +
      '<line x1="48" y1="120" x2="372" y2="120" stroke="#d8d0b8"/>' +
      '<text x="48" y="160" font-family="system-ui,sans-serif" font-size="16" fill="#1F2A44">' + title + '</text>' +
      '<text x="372" y="160" text-anchor="end" font-family="system-ui,sans-serif" font-size="16" fill="#1F2A44">' + moneyLabel(amount) + '</text>' +
      '<line x1="48" y1="190" x2="372" y2="190" stroke="#d8d0b8"/>' +
      '<text x="48" y="230" font-family="system-ui,sans-serif" font-size="18" font-weight="700" fill="#1F2A44">TOTAL</text>' +
      '<text x="372" y="230" text-anchor="end" font-family="system-ui,sans-serif" font-size="18" font-weight="700" fill="#1F2A44">' + moneyLabel(amount) + '</text>' +
      '<text x="210" y="300" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" fill="#5c6773">Varsa Group store purchase</text>' +
      '<text x="210" y="500" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" fill="#8a8474">Receipt photo</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function demoSeed() {
    return [
      {
        id: 'exp-demo-1',
        store: 'Thomasville Chevron',
        date: '2026-12-26',
        amount: 18.47,
        vendor: 'Walmart',
        details: 'Glass cleaner and paper towels for the Chevron register counter.',
        email: 'miraclemcrae001@gmail.com',
        name: 'Miracle McRae',
        role: 'cashier',
        receiptId: 'demo-receipt-1',
        receiptName: 'walmart-chevron.jpg',
        dataUrl: demoReceipt('Glass cleaner + paper towels', 18.47, 'Walmart'),
        status: 'Pending',
        managerNote: '',
        submittedAt: '2026-12-26T16:12',
        updatedAt: '2026-12-26T16:12',
        updatedBy: ''
      },
      {
        id: 'exp-demo-2',
        store: 'Thomasville Chevron',
        date: '2026-12-22',
        amount: 6.29,
        vendor: 'Dollar General',
        details: 'Receipt paper roll for the Chevron POS printer.',
        email: 'miraclemcrae001@gmail.com',
        name: 'Miracle McRae',
        role: 'cashier',
        receiptId: 'demo-receipt-2',
        receiptName: 'dollar-general-paper.jpg',
        dataUrl: demoReceipt('POS receipt paper', 6.29, 'Dollar General'),
        status: 'Approved',
        managerNote: 'Approved for Friday payroll.',
        submittedAt: '2026-12-22T11:04',
        updatedAt: '2026-12-23T09:10',
        updatedBy: 'Jonathan Cowan'
      },
      {
        id: 'exp-demo-3',
        store: 'Thomasville Outrun',
        date: '2026-12-18',
        amount: 24.99,
        vendor: 'Ace Hardware',
        details: 'Replacement mop head and bucket for the Outrun restrooms.',
        email: 'myaevans23@icloud.com',
        name: 'Letavia Evans',
        role: 'cashier',
        receiptId: 'demo-receipt-3',
        receiptName: 'ace-hardware-mop.jpg',
        dataUrl: demoReceipt('Mop head and bucket', 24.99, 'Ace Hardware'),
        status: 'Reimbursed',
        managerNote: 'Paid with the 12/20 payroll.',
        submittedAt: '2026-12-18T19:40',
        updatedAt: '2026-12-20T14:02',
        updatedBy: 'Varun Shah'
      },
      {
        id: 'exp-demo-4',
        store: 'Thomasville Chevron',
        date: '2026-12-24',
        amount: 11.16,
        vendor: 'Dollar General',
        details: 'Trash bags for the Store Support evening walk.',
        email: 'rich.x0423@gmail.com',
        name: 'Calvin Rich',
        role: 'support',
        receiptId: 'demo-receipt-4',
        receiptName: 'dollar-general-bags.jpg',
        dataUrl: demoReceipt('Contractor trash bags', 11.16, 'Dollar General'),
        status: 'Pending',
        managerNote: '',
        submittedAt: '2026-12-24T20:05',
        updatedAt: '2026-12-24T20:05',
        updatedBy: ''
      }
    ];
  }
  function blank() { return { expenses: [] }; }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return blank();
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    return data;
  }
  function session() {
    try { return JSON.parse(localStorage.getItem('varsa.portal.session.v1') || 'null'); } catch (e) { return null; }
  }
  function demo() {
    var s = session();
    return !!(s && s.demo);
  }
  function token() {
    var s = session();
    if (!s || s.demo || !s.token) return '';
    return s.token;
  }
  function apiUrl() {
    try { return (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || ''; } catch (e) { return ''; }
  }
  function post(action, payload) {
    var url = apiUrl();
    if (!url || typeof fetch !== 'function') return Promise.resolve({ ok: false, error: 'The portal API URL is not set yet.' });
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }
  function seedDemo(data) {
    data = data || load();
    var seed = demoSeed();
    var have = {};
    (data.expenses || []).forEach(function (row) { have[row.id] = true; });
    seed.forEach(function (row) {
      if (!have[row.id]) data.expenses = (data.expenses || []).concat([row]);
    });
    return save(data);
  }
  function localList(user, filter) {
    var data = demo() ? seedDemo(load()) : load();
    filter = filter || {};
    var store = storeName(filter.store);
    var status = String(filter.status || '');
    return (data.expenses || []).filter(function (row) {
      if (!canReview(user) && String(row.email || '').toLowerCase() !== String((user && user.email) || '').toLowerCase()) return false;
      if (store && row.store !== store) return false;
      if (status && row.status !== status) return false;
      return true;
    }).sort(function (a, b) {
      return String(b.submittedAt || '') < String(a.submittedAt || '') ? -1 : 1;
    });
  }
  function uploadReceipt(dataUrl, store, date) {
    if (demo() || !token()) {
      return Promise.resolve({ ok: true, id: 'local-' + Date.now(), dataUrl: dataUrl });
    }
    return post('expensePhoto', { token: token(), store: store, date: date, dataUrl: dataUrl });
  }
  function submit(user, payload) {
    var check = validateSubmit(payload);
    if (!check.ok) return Promise.resolve(check);
    var row = {
      id: payload.id || ('exp-' + Date.now()),
      store: check.store,
      date: check.date,
      amount: check.amount,
      vendor: check.vendor,
      details: check.details,
      email: user.email,
      name: user.name,
      role: user.role || 'cashier',
      receiptId: payload.receiptId || '',
      receiptName: payload.receiptName || 'receipt.jpg',
      dataUrl: payload.dataUrl || '',
      status: 'Pending',
      managerNote: '',
      submittedAt: new Date().toISOString().slice(0, 16),
      updatedAt: new Date().toISOString().slice(0, 16),
      updatedBy: ''
    };
    if (demo() || !token()) {
      var data = demo() ? seedDemo(load()) : load();
      data.expenses = (data.expenses || []).concat([row]);
      save(data);
      return Promise.resolve({ ok: true, expense: row });
    }
    return post('expenseSubmit', {
      token: token(),
      store: row.store,
      date: row.date,
      amount: row.amount,
      vendor: row.vendor,
      details: row.details,
      receiptId: row.receiptId,
      receiptName: row.receiptName
    });
  }
  function list(user, filter) {
    if (demo() || !token()) return Promise.resolve({ ok: true, expenses: localList(user, filter) });
    return post('expenseList', {
      token: token(),
      store: (filter && filter.store) || '',
      status: (filter && filter.status) || '',
      mine: !canReview(user)
    });
  }
  function photo(fileId) {
    if (!fileId) return Promise.resolve({ ok: false, error: 'Receipt photo not found.' });
    if (demo() || !token() || String(fileId).indexOf('demo-') === 0 || String(fileId).indexOf('local-') === 0) {
      var rows = (demo() ? seedDemo(load()) : load()).expenses || [];
      var i;
      for (i = 0; i < rows.length; i++) {
        if (rows[i].receiptId === fileId && rows[i].dataUrl) {
          return Promise.resolve({ ok: true, fileId: fileId, mimeType: 'image/svg+xml', dataUrl: rows[i].dataUrl });
        }
      }
      return Promise.resolve({ ok: false, error: 'Receipt photo not found.' });
    }
    return post('expensePhotoGet', { token: token(), fileId: fileId }).then(function (res) {
      if (!res || !res.ok) return res;
      return {
        ok: true,
        fileId: res.fileId,
        mimeType: res.mimeType || 'image/jpeg',
        dataUrl: 'data:' + (res.mimeType || 'image/jpeg') + ';base64,' + res.base64
      };
    });
  }
  function update(user, id, status, note) {
    if (!canReview(user)) return Promise.resolve({ ok: false, error: 'Only a store manager or owner can update a reimbursement.' });
    if (STATUSES.indexOf(status) === -1) return Promise.resolve({ ok: false, error: 'Choose Pending, Approved, or Reimbursed.' });
    if (demo() || !token()) {
      var data = seedDemo(load());
      var found = null;
      data.expenses = (data.expenses || []).map(function (row) {
        if (row.id !== id) return row;
        found = row;
        row.status = status;
        row.managerNote = String(note || '').slice(0, 500);
        row.updatedAt = new Date().toISOString().slice(0, 16);
        row.updatedBy = user.name;
        return row;
      });
      if (!found) return Promise.resolve({ ok: false, error: 'That expense was not found.' });
      save(data);
      return Promise.resolve({ ok: true, expense: found });
    }
    return post('expenseUpdate', { token: token(), id: id, status: status, note: note || '' });
  }

  var API = {
    KEY: KEY,
    STORES: STORES,
    STATUSES: STATUSES,
    storeName: storeName,
    money: money,
    moneyLabel: moneyLabel,
    todayISO: todayISO,
    validateSubmit: validateSubmit,
    nextStatus: nextStatus,
    canReview: canReview,
    demoSeed: demoSeed,
    demoReceipt: demoReceipt,
    uploadReceipt: uploadReceipt,
    submit: submit,
    list: list,
    photo: photo,
    update: update
  };
  root.VARSA_EXPENSES = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);
