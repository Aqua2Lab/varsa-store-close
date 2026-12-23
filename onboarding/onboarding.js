(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession();
  if (!session) return;
  var manager = rules.canOpenManager(session.user.role);
  var data = store.load();
  var forms = ['Form W-4', 'Employment Application', 'Direct Deposit Authorization', 'Form W-9', 'Form I-9 & Photo ID'];
  function mine() {
    var row = data.onboarding.filter(function (r) { return r.email === session.user.email; })[0];
    if (!row) {
      row = { email: session.user.email, name: session.user.name, forms: {} };
      forms.forEach(function (f) { row.forms[f] = { status: 'Not submitted', date: '' }; });
      data.onboarding.push(row);
      store.save(data);
    }
    return row;
  }
  function render() {
    if (manager) {
      document.getElementById('app').innerHTML = ui.header('Onboarding Tracker', ui.href('../manager/')) +
        '<div class="wrap">' + (data.onboarding.length ? '' : '<p class="card">No onboarding records yet.</p>') + data.onboarding.map(function (r) {
          var done = forms.filter(function (f) { return r.forms[f] && r.forms[f].status === 'Submitted'; }).length;
          return '<article class="card"><b>' + ui.h(r.name) + '</b><p>' + done + ' of ' + forms.length + ' Submitted</p></article>';
        }).join('') + '</div>';
      return;
    }
    var row = mine();
    document.getElementById('app').innerHTML = ui.header('Onboarding', ui.href('../cashier-ops/')) +
      '<div class="wrap"><div class="card"><h1>Complete & Submit Your Forms</h1><p class="muted">Forms already received stay Submitted.</p></div>' +
      forms.map(function (f) {
        var st = row.forms[f];
        return '<article class="card" data-form="' + ui.h(f) + '"><b>' + ui.h(f) + '</b><p>' + ui.h(st.status) + (st.date ? ' · ' + ui.h(st.date) : '') + '</p>' +
          (st.status === 'Submitted' ? '' : '<button class="btn" data-submit="' + ui.h(f) + '" type="button">Submit</button>') + '</article>';
      }).join('') + '</div>';
  }
  document.getElementById('app').addEventListener('click', function (ev) {
    var f = ev.target.getAttribute('data-submit');
    if (!f) return;
    var row = mine();
    row.forms[f] = { status: 'Submitted', date: new Date().toISOString().slice(0, 10) };
    store.save(data);
    render();
  });
  render();
})();
