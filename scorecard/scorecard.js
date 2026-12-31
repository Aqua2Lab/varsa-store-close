(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession();
  if (!session) return;
  var data = store.load();
  var manager = rules.canOpenManager(session.user.role);
  var names = {};
  data.sales.forEach(function (s) { names[s.cashier] = 1; });
  data.orders.forEach(function (o) { names[o.cashier] = 1; });
  var audits = Object.keys(data.progress).map(function (k) {
    var row = data.progress[k] || {};
    return { cashier: row.cashier || session.user.name, status: row.status || 'Incomplete' };
  });
  audits.forEach(function (a) { names[a.cashier] = 1; });
  if (!manager) { names = {}; names[session.user.name] = 1; }
  var rows = Object.keys(names).map(function (name) {
    return rules.scorecardRow(name, data.sales, audits, data.orders);
  }).sort(function (a, b) { return b.points - a.points; });
  document.getElementById('app').innerHTML = ui.header('Monthly Scorecard', manager ? ui.href('../manager/') : ui.cashierMenuHref('performance')) +
    '<div class="wrap">' + (rows.length ? rows.map(function (r, i) {
      return '<article class="card" data-score="' + ui.h(r.name) + '"><b>' + (i + 1) + '. ' + ui.h(r.name) + '</b><p>' + r.points + ' pts · ' + r.onTimePct + '% on-time · ' + r.orders + ' orders</p></article>';
    }).join('') : '<p class="card">No scorecard activity yet.</p>') + '</div>';
})();
