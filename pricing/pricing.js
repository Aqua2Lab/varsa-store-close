(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession();
  if (!session) return;
  var manager = rules.canOpenManager(session.user.role);
  if (!manager) {
    location.replace(ui.href('../cashier-tools/item_not_scanning.html'));
    return;
  }
  var data = store.load();
  function render() {
    document.getElementById('app').innerHTML = ui.header('Pricing Tools', manager ? ui.href('../manager/') : ui.cashierMenuHref('store')) +
      '<div class="wrap">' + (manager ? ui.storeSwitcher(session.user.role) : '') +
      '<div class="card"><h2>Report Item Not Scanning</h2><label>Barcode</label><input id="scan-barcode"><label>Product name</label><input id="scan-name"><button class="btn" id="save-scan" type="button">Submit Not-Scanning Report</button></div>' +
      '<div class="card"><h2>Barcode Counting</h2><p><a class="btn secondary" href="https://aqua2lab.github.io/barcode-scanner/">Open barcode counting</a></p></div>' +
      (manager ? '<div class="card"><h2>Price Change Log</h2><label>Barcode</label><input id="price-barcode"><label>Item</label><input id="price-item"><label>Original price</label><input id="price-old"><label>New price</label><input id="price-new"><button class="btn" id="save-price" type="button">Log Price Change</button></div>' : '') +
      '<div class="card"><h2>Margin / rollback history</h2>' + data.prices.map(function (p) {
        return '<div class="row" data-price="' + ui.h(p.id) + '">' + ui.h(p.store) + ' · ' + ui.h(p.item) + ' · ' + ui.h(p.barcode) + ' · $' + ui.h(p.oldPrice) + ' → $' + ui.h(p.newPrice) +
          (manager ? ' <button type="button" class="btn secondary" data-rollback="' + ui.h(p.id) + '">Rollback</button>' : '') + '</div>';
      }).join('') + '</div></div>';
  }
  document.getElementById('app').addEventListener('click', function (ev) {
    if (ev.target.id === 'save-scan') {
      data.orders.push({ id: store.uid('scan'), item: document.getElementById('scan-name').value || document.getElementById('scan-barcode').value, store: ui.store(), cashier: session.user.name, status: 'Open', note: 'Not scanning', at: new Date().toISOString() });
      store.save(data); render();
    }
    if (ev.target.id === 'save-price') {
      data.prices.unshift({ id: store.uid('price'), store: ui.store(), barcode: document.getElementById('price-barcode').value, item: document.getElementById('price-item').value, oldPrice: document.getElementById('price-old').value, newPrice: document.getElementById('price-new').value, by: session.user.name });
      store.save(data); render();
    }
    var rb = ev.target.getAttribute('data-rollback');
    if (rb) {
      var row = data.prices.filter(function (p) { return p.id === rb; })[0];
      if (row) data.prices.unshift({ id: store.uid('price'), store: row.store, barcode: row.barcode, item: row.item, oldPrice: row.newPrice, newPrice: row.oldPrice, by: session.user.name, rollback: true });
      store.save(data); render();
    }
  });
  render();
})();
