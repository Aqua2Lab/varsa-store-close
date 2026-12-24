(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession({ manager: true });
  if (!session) return;
  var data = store.load();
  var storeName = ui.store();
  var date = todayISO();
  var record = loadRecord();
  var employees = [];
  var employeeNote = '';

  function todayISO() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function demoEmployees() {
    return [
      { empId: 'EMP-1001', name: 'Jonathan Cowan', email: 'danellj22@gmail.com', title: 'Store Manager', role: 'manager', status: 'Active' },
      { empId: 'EMP-1002', name: 'Felicity Moore', email: 'lissimone700@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1003', name: 'Porshia Robinson', email: 'porshia_robinson10@yahoo.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1004', name: 'Sabrina Williams', email: 'sabrinawilliams849@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1005', name: 'Miracle McRae', email: 'miraclemcrae001@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1006', name: 'Allison Watkins', email: 'allisonwatkins2394@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1007', name: 'Natilie Chapman', email: 'mrscrowellnatalie@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1008', name: 'Nicole McCall', email: 'mccalln8@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1009', name: 'Nicole Anderson', email: 'niccoleanderson@myyahoo.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1010', name: 'Latrice Boykin', email: 'triceboykin85@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1011', name: 'Freeda Woods', email: 'fredawoods992@gmail.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1019', name: 'Letavia Evans', email: 'myaevans23@icloud.com', title: 'Cashier', role: 'cashier', status: 'Active' }
    ];
  }
  function cashiers() {
    return (employees || []).filter(function (p) {
      var role = String(p.role || p.title || '').toLowerCase();
      return p.status !== 'Inactive' && (role === 'cashier' || role.indexOf('cashier') >= 0 || role === 'manager');
    });
  }
  function loadRecord() {
    var saved = rules.findDeposit(data.deposits, storeName, date);
    return saved ? JSON.parse(JSON.stringify(saved)) : rules.blankDeposit(storeName, date);
  }
  function moneyLabel(n) { return '$' + rules.money(n); }
  function shiftHtml(shift, index) {
    var tot = rules.shiftDepositTotals(shift);
    var options = cashiers().map(function (p) {
      return '<option value="' + ui.h(p.email) + '"' + (p.email === shift.email ? ' selected' : '') + '>' + ui.h(p.name) + '</option>';
    }).join('');
    var bills = rules.DEPOSIT_BILLS.map(function (bill) {
      var count = (shift.counts && shift.counts[bill.id]) || '';
      return '<div class="denom-row"><b>' + bill.label + '</b>' +
        '<input data-shift="' + index + '" data-bill="' + bill.id + '" type="number" min="0" step="1" inputmode="numeric" value="' + ui.h(count || '') + '" placeholder="Count">' +
        '<span class="amt" data-amt="' + index + '-' + bill.id + '">' + moneyLabel(rules.billAmount(count, bill.value)) + '</span></div>';
    }).join('');
    return '<section class="shift-card" data-shift-card="' + index + '">' +
      '<div class="day-head"><h2 data-shift-title="' + index + '">' + ui.h(rules.shiftCashierName(shift) || rules.shiftTimeLabel(shift) || ('Drop ' + (index + 1))) + '</h2>' +
      '<button type="button" class="btn secondary no-print" data-remove-shift="' + index + '">Remove Drop</button></div>' +
      '<label>Whose drop is it?</label><select data-shift="' + index + '" data-field="email" aria-label="Cashier"><option value="">Select cashier</option>' + options +
      '<option value="__other__"' + (shift.email === '__other__' ? ' selected' : '') + '>Other / custom</option></select>' +
      (shift.email === '__other__' ? '<label>Custom cashier name</label><input data-shift="' + index + '" data-field="customName" value="' + ui.h(shift.customName || '') + '">' : '') +
      '<div class="grid two"><div><label>Start Time</label><input data-shift="' + index + '" data-field="start" type="time" value="' + ui.h(shift.start || '') + '"></div>' +
      '<div><label>End Time</label><input data-shift="' + index + '" data-field="end" type="time" value="' + ui.h(shift.end || '') + '"></div></div>' +
      '<h3>Denominations &amp; Details</h3>' +
      bills +
      '<div class="denom-row"><b>Coins ($)</b><input data-shift="' + index + '" data-field="coins" type="number" min="0" step="0.01" inputmode="decimal" value="' + ui.h(shift.coins || '') + '" placeholder="Dollar amount $"><span class="amt" data-amt="' + index + '-coins">' + moneyLabel(shift.coins) + '</span></div>' +
      '<div class="denom-row"><b>Checks</b><input data-shift="' + index + '" data-field="checkCount" type="number" min="0" step="1" inputmode="numeric" value="' + ui.h(shift.checkCount || '') + '" placeholder="Number of checks"><span class="amt">count</span></div>' +
      '<div class="denom-row"><b>Checks $</b><input data-shift="' + index + '" data-field="checkAmount" type="number" min="0" step="0.01" inputmode="decimal" value="' + ui.h(shift.checkAmount || '') + '" placeholder="Dollar amount $"><span class="amt" data-amt="' + index + '-checks">' + moneyLabel(shift.checkAmount) + '</span></div>' +
      '<label>Deposit Bag #</label><input data-shift="' + index + '" data-field="bag" value="' + ui.h(shift.bag || '') + '">' +
      '<label>Status / note (optional)</label><input data-shift="' + index + '" data-field="note" value="' + ui.h(shift.note || '') + '" placeholder="Already deposited in bank, Delayed close, etc.">' +
      '<div class="shift-total" data-shift-total="' + index + '">Drop Total: ' + tot.count + ' · ' + moneyLabel(tot.amount) + '</div>' +
      '</section>';
  }
  function historyHtml() {
    var rows = rules.depositHistory(data.deposits, storeName).map(function (row) {
      var tot = rules.dayDepositTotals(row);
      return '<tr data-load-date="' + ui.h(row.date) + '" tabindex="0"><td><button type="button" data-load-date="' + ui.h(row.date) + '">' + ui.h(row.date) + '</button></td>' +
        '<td>' + moneyLabel(tot.amount) + '</td>' +
        '<td>' + (row.modisoft === '' || row.modisoft == null ? '—' : moneyLabel(row.modisoft)) + '</td>' +
        '<td>' + (tot.variance == null ? '—' : moneyLabel(tot.variance)) + '</td>' +
        '<td>' + moneyLabel(tot.bank) + '</td>' +
        '<td>' + (tot.signed ? 'Signed' : 'Open') + '</td></tr>';
    }).join('');
    return '<section class="card history-card" id="daily-history"><h2>Daily History</h2>' +
      '<table class="history-table"><thead><tr><th>Date</th><th>Store Total</th><th>Modisoft Cash Deposit</th><th>Variance</th><th>Bank Deposit Total</th><th>Sign-Off</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="6" class="muted">No saved deposits for this store yet.</td></tr>') +
      '</tbody></table></section>';
  }
  function summaryHtml() {
    var tot = rules.dayDepositTotals(record);
    var bills = rules.DEPOSIT_BILLS.map(function (bill) {
      return '<div>' + bill.label + ': ' + tot.bills[bill.id].count + ' · ' + moneyLabel(tot.bills[bill.id].amount) + '</div>';
    }).join('');
    return '<section class="card" id="day-summary"><h2>Daily Store Summary</h2>' +
      '<p class="ok" id="store-daily-total">Store Daily Total: ' + moneyLabel(tot.amount) + ' · ' + tot.count + ' items</p>' +
      '<div id="day-breakdown">' + bills + '<div>Coins: ' + moneyLabel(tot.coins) + '</div><div>Checks: ' + tot.checkCount + ' · ' + moneyLabel(tot.checkAmount) + '</div></div>' +
      '<div class="summary-grid"><div><label>Modisoft Cash Deposit ($)</label><input id="modisoft" type="number" min="0" step="0.01" value="' + ui.h(record.modisoft) + '">' +
      '<p id="variance-value" class="' + (tot.variance ? 'amber' : 'ok') + '">Variance: ' + (tot.variance == null ? '—' : moneyLabel(tot.variance)) + '</p></div>' +
      '<div><label>Carryover Added ($)</label><input id="carryover" type="number" min="0" step="0.01" value="' + ui.h(record.carryover) + '">' +
      '<label>Already Deposited ($)</label><input id="already-deposited" type="number" min="0" step="0.01" value="' + ui.h(record.alreadyDeposited) + '">' +
      '<p class="ok" id="bank-total">Bank Deposit Total: ' + moneyLabel(tot.bank) + '</p></div></div>' +
      '<div class="grid two"><div><label>Manager</label><input id="manager-name" value="' + ui.h(record.managerName) + '"><label>Manager Date</label><input id="manager-date" type="date" value="' + ui.h(record.managerDate) + '"></div>' +
      '<div><label>Verifier</label><input id="verifier-name" value="' + ui.h(record.verifierName) + '"><label>Verifier Date</label><input id="verifier-date" type="date" value="' + ui.h(record.verifierDate) + '"></div></div>' +
      '<label>Notes</label><textarea id="deposit-notes" rows="3" placeholder="Paid-outs, over/short explanation, carryover notes">' + ui.h(record.notes) + '</textarea>' +
      '<div class="toolbar no-print"><button type="button" class="btn teal" id="save-deposit">Save Daily Deposit</button>' +
      '<button type="button" class="btn secondary" id="print-sheet">Print Sheet</button></div>' +
      '<p id="save-msg" class="muted"></p></section>';
  }
  function render() {
    var meta = rules.depositStoreMeta(storeName);
    document.getElementById('app').innerHTML = ui.header('Daily Deposit', ui.href('../manager/')) +
      '<div class="wrap deposit-wrap">' + ui.storeSwitcher(session.user.role) +
      '<div class="print-only"><h1>Varsa Group Daily End-of-Day Cash Count</h1><p>' + ui.h(storeName) + ' · ' + ui.h(date) + ' · ' + ui.h(rules.weekdayName(date)) + '</p></div>' +
      '<section class="card"><h1>Daily Deposit</h1>' +
      '<p class="muted">Store: <b>' + ui.h(storeName) + '</b> · POS cash sales from ' + ui.h(meta.pos) + '</p>' +
      '<label for="business-date">Business Date</label><input id="business-date" type="date" value="' + ui.h(date) + '">' +
      '<p id="business-dow"><b>' + ui.h(rules.weekdayName(date)) + '</b></p>' +
      '<p class="muted">' + ui.h(meta.note) + '</p>' +
      '<p class="banner">Count only the cash being dropped or deposited by this cashier. Leave the till float in the register — do not include it in this table.</p>' +
      (employeeNote ? '<p class="banner">' + ui.h(employeeNote) + '</p>' : '') +
      '</section>' +
      '<div class="shift-grid" id="shift-grid">' + (record.shifts || []).map(shiftHtml).join('') + '</div>' +
      '<div class="toolbar no-print"><button type="button" class="btn" id="add-shift">+ Add Drop / Shift</button></div>' +
      summaryHtml() + historyHtml() + '</div>';
  }
  function readForm() {
    (record.shifts || []).forEach(function (shift, index) {
      var start = document.querySelector('[data-shift="' + index + '"][data-field="start"]');
      var end = document.querySelector('[data-shift="' + index + '"][data-field="end"]');
      var email = document.querySelector('[data-shift="' + index + '"][data-field="email"]');
      if (start) shift.start = start.value;
      if (end) shift.end = end.value;
      if (email) {
        shift.email = email.value;
        var person = cashiers().filter(function (p) { return p.email === email.value; })[0];
        shift.cashier = person ? person.name : (email.value === '__other__' ? '' : shift.cashier);
      }
      ['customName', 'coins', 'checkCount', 'checkAmount', 'bag', 'note'].forEach(function (field) {
        var el = document.querySelector('[data-shift="' + index + '"][data-field="' + field + '"]');
        if (el) shift[field] = el.value;
      });
      rules.DEPOSIT_BILLS.forEach(function (bill) {
        var el = document.querySelector('[data-shift="' + index + '"][data-bill="' + bill.id + '"]');
        if (el) shift.counts[bill.id] = el.value;
      });
    });
    record.modisoft = (document.getElementById('modisoft') || {}).value || '';
    record.carryover = (document.getElementById('carryover') || {}).value || '';
    record.alreadyDeposited = (document.getElementById('already-deposited') || {}).value || '';
    record.managerName = (document.getElementById('manager-name') || {}).value || '';
    record.managerDate = (document.getElementById('manager-date') || {}).value || '';
    record.verifierName = (document.getElementById('verifier-name') || {}).value || '';
    record.verifierDate = (document.getElementById('verifier-date') || {}).value || '';
    record.notes = (document.getElementById('deposit-notes') || {}).value || '';
    record.store = storeName;
    record.date = date;
    record.id = storeName + '|' + date;
  }
  function recalc() {
    readForm();
    (record.shifts || []).forEach(function (shift, index) {
      var tot = rules.shiftDepositTotals(shift);
      rules.DEPOSIT_BILLS.forEach(function (bill) {
        var el = document.querySelector('[data-amt="' + index + '-' + bill.id + '"]');
        if (el) el.textContent = moneyLabel(tot.bills[bill.id].amount);
      });
      var coins = document.querySelector('[data-amt="' + index + '-coins"]');
      var checks = document.querySelector('[data-amt="' + index + '-checks"]');
      var total = document.querySelector('[data-shift-total="' + index + '"]');
      var title = document.querySelector('[data-shift-title="' + index + '"]');
      if (coins) coins.textContent = moneyLabel(tot.coins);
      if (checks) checks.textContent = moneyLabel(tot.checkAmount);
      if (total) total.textContent = 'Drop Total: ' + tot.count + ' · ' + moneyLabel(tot.amount);
      if (title) title.textContent = rules.shiftCashierName(shift) || rules.shiftTimeLabel(shift) || ('Drop ' + (index + 1));
    });
    var day = rules.dayDepositTotals(record);
    var storeTotal = document.getElementById('store-daily-total');
    var variance = document.getElementById('variance-value');
    var bank = document.getElementById('bank-total');
    var breakdown = document.getElementById('day-breakdown');
    if (storeTotal) storeTotal.textContent = 'Store Daily Total: ' + moneyLabel(day.amount) + ' · ' + day.count + ' items';
    if (variance) {
      variance.className = day.variance ? 'amber' : 'ok';
      variance.textContent = 'Variance: ' + (day.variance == null ? '—' : moneyLabel(day.variance));
    }
    if (bank) bank.textContent = 'Bank Deposit Total: ' + moneyLabel(day.bank);
    if (breakdown) {
      breakdown.innerHTML = rules.DEPOSIT_BILLS.map(function (bill) {
        return '<div>' + bill.label + ': ' + day.bills[bill.id].count + ' · ' + moneyLabel(day.bills[bill.id].amount) + '</div>';
      }).join('') + '<div>Coins: ' + moneyLabel(day.coins) + '</div><div>Checks: ' + day.checkCount + ' · ' + moneyLabel(day.checkAmount) + '</div>';
    }
  }
  function loadPeople() {
    if (ui.demo() || session.demo) {
      employees = demoEmployees();
      employeeNote = '';
      return Promise.resolve();
    }
    return store.loadEmployees().then(function (list) {
      if (list && list.length) {
        employees = list;
        employeeNote = '';
      } else {
        employees = [];
        employeeNote = 'Employee Master could not be loaded. Redeploy PortalApi.gs, then reload this page.';
      }
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var st = ev.target.getAttribute('data-store');
    if (st) { ui.setStore(st); storeName = st; record = loadRecord(); render(); return; }
    if (ev.target.id === 'add-shift') {
      readForm();
      record.shifts.push(rules.blankDepositShift({ id: store.uid('dep') }));
      render();
      return;
    }
    var remove = ev.target.getAttribute('data-remove-shift');
    if (remove != null) {
      readForm();
      record.shifts.splice(Number(remove), 1);
      if (!record.shifts.length) record.shifts.push(rules.blankDepositShift({ id: store.uid('dep') }));
      render();
      return;
    }
    if (ev.target.id === 'save-deposit') {
      readForm();
      store.saveDeposit(data, record);
      data = store.load();
      record = loadRecord();
      render();
      var msg = document.getElementById('save-msg');
      if (msg) msg.textContent = 'Saved ' + storeName + ' · ' + date + '.';
      return;
    }
    if (ev.target.id === 'print-sheet') { readForm(); window.print(); return; }
    var loadRow = ev.target.closest ? ev.target.closest('[data-load-date]') : null;
    var loadDate = (loadRow && loadRow.getAttribute('data-load-date')) || ev.target.getAttribute('data-load-date');
    if (loadDate) { date = loadDate; record = loadRecord(); render(); }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    if (ev.target.id === 'business-date') {
      date = ev.target.value || todayISO();
      record = loadRecord();
      render();
      return;
    }
    if (ev.target.getAttribute('data-field') === 'email') {
      readForm();
      render();
      return;
    }
    recalc();
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    if (ev.target.getAttribute('data-field') === 'email') {
      readForm();
      render();
      return;
    }
    recalc();
  });

  employees = ui.demo() || session.demo ? demoEmployees() : [];
  render();
  store.pull().then(function (next) {
    data = next || store.load();
    if (!Array.isArray(data.deposits)) data.deposits = [];
    record = loadRecord();
    return loadPeople();
  }).then(function () { render(); });
})();
