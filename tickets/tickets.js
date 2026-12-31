(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession();
  if (!session) return;
  var manager = rules.canOpenManager(session.user.role);
  var data = store.load();
  var filter = 'All';
  function render() {
    var list = data.tickets.filter(function (t) {
      if (!manager && t.email !== session.user.email) return false;
      return filter === 'All' || t.category === filter;
    });
    document.getElementById('app').innerHTML = ui.header(manager ? 'Tickets' : 'Help & Requests', manager ? ui.href('../manager/') : ui.cashierMenuHref('store')) +
      '<div class="wrap">' + (manager ? '<div class="pills">' + ['All'].concat(rules.TICKET_CATEGORIES).map(function (c) {
        return '<button type="button" data-filter="' + c + '">' + c + '</button>';
      }).join('') + '</div>' : '<div class="card"><div class="pills" id="cats">' + rules.TICKET_CATEGORIES.map(function (c) {
        return '<button type="button" data-cat="' + c + '">' + c + '</button>';
      }).join('') + '</div><label>Details</label><textarea id="ticket-text"></textarea><div id="sched-fields" hidden><label>Dates / Shifts</label><input id="ticket-dates"><label>Preference</label><input id="ticket-pref"></div><button class="btn" id="save-ticket" type="button">Submit to Management</button></div>') +
      list.map(function (t) {
        return '<article class="card" data-ticket="' + ui.h(t.id) + '" data-employee-name="' + ui.h(t.name) + '" data-employee-email="' + ui.h(t.email) + '"><b>' + ui.h(t.category) + '</b> · ' + ui.h(t.status) + '<p>' + ui.h(t.text) + '</p>' +
          (manager && t.status !== 'Resolved' ? '<button class="btn secondary" data-progress="' + ui.h(t.id) + '" type="button">In Progress</button> <button class="btn teal" data-resolve="' + ui.h(t.id) + '" type="button">Resolve</button>' : '') + '</article>';
      }).join('') + '</div>';
  }
  var category = 'General';
  document.getElementById('app').addEventListener('click', function (ev) {
    var cat = ev.target.getAttribute('data-cat');
    if (cat) {
      category = cat;
      var box = document.getElementById('sched-fields');
      if (box) box.hidden = cat !== 'Scheduling';
    }
    var f = ev.target.getAttribute('data-filter');
    if (f) { filter = f; render(); }
    if (ev.target.id === 'save-ticket') {
      data.tickets.push({ id: store.uid('tkt'), category: category, text: document.getElementById('ticket-text').value, dates: (document.getElementById('ticket-dates') || {}).value || '', email: session.user.email, name: session.user.name, store: ui.store(), status: 'Open' });
      store.save(data); render();
    }
    var prog = ev.target.getAttribute('data-progress');
    var res = ev.target.getAttribute('data-resolve');
    if (prog || res) {
      data.tickets.forEach(function (t) { if (t.id === (prog || res)) t.status = res ? 'Resolved' : 'In Progress'; });
      store.save(data); render();
    }
  });
  render();
})();
