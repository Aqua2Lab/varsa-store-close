(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession();
  if (!session) return;
  var manager = rules.canOpenManager(session.user.role);
  var data = store.load();
  function render() {
    var mine = data.sales.filter(function (s) { return manager || s.cashier === session.user.name; });
    var pending = data.sales.filter(function (s) { return s.status === 'Pending'; });
    document.getElementById('app').innerHTML = ui.header(manager ? 'Sales Validation' : 'High-Value Sales', manager ? ui.href('../manager/') : ui.cashierMenuHref('shift')) +
      '<div class="wrap">' + (manager ? ui.storeSwitcher(session.user.role) : '') +
      (manager ? '' : '<div class="card"><h1>Log Any High-Value Sale ($30+)</h1><p class="muted">Any item or basket above $30 qualifies.</p>' +
        '<label>Sale amount</label><input id="sale-amount" type="number" step="0.01" min="30.01">' +
        '<label>Receipt #</label><input id="sale-receipt"><label>Register time</label><input id="sale-time" type="time">' +
        '<label>What was sold</label><input id="sale-what"><button class="btn teal" id="save-sale" type="button">Submit Sale for Points</button><p id="sale-msg" class="muted"></p></div>') +
      (manager ? '<div class="card"><h1>Pending $30+ Sales</h1>' + (pending.map(function (s) {
        return '<div class="row" data-sale="' + ui.h(s.id) + '" data-employee-name="' + ui.h(s.cashier) + '"><b>$' + ui.h(s.amount) + ' · ' + ui.h(s.cashier) + '</b><div>Receipt ' + ui.h(s.receipt) + ' · ' + ui.h(s.registerTime) + '</div>' +
          '<button class="btn secondary" data-reject="' + ui.h(s.id) + '" type="button">Reject</button> <button class="btn teal" data-verify="' + ui.h(s.id) + '" type="button">Verify & Award Points</button></div>';
      }).join('') || '<p>No pending sales.</p>') + '</div>' : '') +
      '<div class="card"><h2>My Score</h2>' + mine.map(function (s) {
        return '<div class="row">$' + ui.h(s.amount) + ' · ' + ui.h(s.status) + ' · Receipt ' + ui.h(s.receipt) + '</div>';
      }).join('') + '<p><a class="btn secondary" href="' + ui.h(ui.href('../scorecard/')) + '">Monthly Scorecard</a></p></div></div>';
  }
  document.getElementById('app').addEventListener('click', function (ev) {
    if (ev.target.id === 'save-sale') {
      var sale = { amount: document.getElementById('sale-amount').value, receipt: document.getElementById('sale-receipt').value, registerTime: document.getElementById('sale-time').value };
      var check = rules.validateSale(sale);
      if (!check.ok) { document.getElementById('sale-msg').textContent = check.error; return; }
      data.sales.push({ id: store.uid('sale'), cashier: session.user.name, store: ui.store(), amount: Number(sale.amount), receipt: sale.receipt, registerTime: sale.registerTime, what: document.getElementById('sale-what').value, status: 'Pending' });
      store.save(data); render();
    }
    var verify = ev.target.getAttribute('data-verify');
    var reject = ev.target.getAttribute('data-reject');
    if (verify || reject) {
      data.sales.forEach(function (s) { if (s.id === (verify || reject)) s.status = verify ? 'Verified' : 'Rejected'; });
      store.save(data); render();
    }
  });
  render();
})();
