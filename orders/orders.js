(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession();
  if (!session) return;
  var manager = rules.canOpenManager(session.user.role);
  var data = store.load();
  var filter = 'All';
  function render() {
    var list = data.orders.filter(function (o) {
      if (!manager && o.cashier !== session.user.name) return false;
      if (filter === 'Thomasville Chevron') return o.store === filter;
      if (filter === 'Thomasville Outrun') return o.store === filter;
      return true;
    });
    document.getElementById('app').innerHTML = ui.header('Order Requests', manager ? ui.href('../manager/') : ui.cashierMenuHref('store')) +
      '<div class="wrap">' + (manager ? '<div class="stores"><button type="button" data-filter="All">All Stores</button><button type="button" data-filter="Thomasville Chevron">Chevron</button><button type="button" data-filter="Thomasville Outrun">Outrun</button></div>' :
        '<div class="card"><label>Item</label><input id="order-item"><label>Note</label><input id="order-note"><button class="btn" id="save-order" type="button">Submit Order Request</button></div>') +
      list.map(function (o) {
        return '<article class="card" data-order="' + ui.h(o.id) + '" data-employee-name="' + ui.h(o.cashier) + '"><b>' + ui.h(o.item) + '</b><p class="muted">' + ui.h(o.store) + ' · ' + ui.h(o.cashier) + ' · ' + ui.h(o.status) + '</p>' +
          (manager && o.status !== 'Received' ? '<button class="btn teal" data-advance="' + ui.h(o.id) + '" type="button">Mark as ' + ui.h(rules.nextOrderStatus(o.status)) + '</button>' : '') + '</article>';
      }).join('') + '</div>';
  }
  document.getElementById('app').addEventListener('click', function (ev) {
    var f = ev.target.getAttribute('data-filter');
    if (f) { filter = f; render(); }
    if (ev.target.id === 'save-order') {
      data.orders.push({ id: store.uid('ord'), item: document.getElementById('order-item').value, note: document.getElementById('order-note').value, store: ui.store(), cashier: session.user.name, status: 'Open', at: new Date().toISOString() });
      store.save(data); render();
    }
    var adv = ev.target.getAttribute('data-advance');
    if (adv) {
      data.orders.forEach(function (o) { if (o.id === adv) o.status = rules.nextOrderStatus(o.status); });
      store.save(data); render();
    }
  });
  render();
})();
