(function () {
  var ui = VARSA_OPS_UI, rules = VARSA_OPS_RULES;
  var session = ui.requireSession({ manager: true });
  if (!session) return;
  var cards = [
    ['Post Update', "Post Today's Updates and see who has read them.", '../updates/'],
    ['Scheduling Board', 'Weekly timeline, empty gaps, hours caps, and overlap flags.', '../board/'],
    ['Store Support Logs', 'Review Store Support task logs, completion %, Before/After photos, and Needs repair.', '../support/logs.html'],
    ['Cashier Daily Checklist Logs', 'Review cashier daily checklists and before/after photos.', '../cashier-checklist/logs.html'],
    ['Cashier Expense Reimbursements', 'Review cashier out-of-pocket purchases, receipt photos, and reimbursement status.', '../expenses/review.html'],
    ['Daily Deposit', 'Cashier drops, denominations, Modisoft variance, and bank deposit.', '../deposit/'],
    ['Sales Validation', 'Verify $30+ sales by receipt and register time.', '../sales/'],
    ['Monthly Scorecard', '$30+ points, on-time audits, and order requests.', '../scorecard/'],
    ['Order Requests', 'Sunday ordering queue by store.', '../orders/'],
    ['Pricing Tools', 'Not-scanning reports and price-change log.', '../pricing/'],
    ['Tickets', 'Scheduling, HR, Salary, Equipment, and General.', '../tickets/'],
    ['Checklist Editor', 'Add, edit, reorder, or pause checklist items.', '../checklists/'],
    ['Onboarding', 'Track new-hire forms for both stores.', '../onboarding/']
  ];
  document.getElementById('app').innerHTML = ui.header('Manager View', ui.homeHref()) +
    '<div class="wrap">' + ui.storeSwitcher(session.user.role) +
    '<div class="card"><h2>Set staff PIN</h2><p class="muted">Cashiers and Store Support & Stocking staff can sign in with a PIN.</p><label>Employee email</label><input id="pin-email"><label>PIN</label><input id="pin-value" inputmode="numeric"><button class="btn" id="set-pin" type="button">Save PIN</button><p id="pin-msg" class="muted"></p></div>' +
    '<div class="grid two">' + cards.map(function (c) {
      return '<a class="card" data-manager-tool="' + ui.h(c[0]) + '" href="' + ui.h(ui.href(c[2])) + '"><b>' + ui.h(c[0]) + '</b><p class="muted">' + ui.h(c[1]) + '</p></a>';
    }).join('') + '</div></div>';
  document.getElementById('app').addEventListener('click', function (ev) {
    var st = ev.target.getAttribute('data-store');
    if (st) { ui.setStore(st); location.reload(); }
    if (ev.target.id === 'set-pin') {
      var email = document.getElementById('pin-email').value;
      var pin = document.getElementById('pin-value').value;
      var msg = document.getElementById('pin-msg');
      if (session.demo) { msg.textContent = 'Demo staff PIN is 2468.'; return; }
      var url = (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || '';
      fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'opsSetPin', payload: { token: session.token, email: email, pin: pin } }) })
        .then(function (res) { return res.json(); })
        .then(function (res) { msg.textContent = res && res.ok ? 'PIN saved.' : ((res && res.error) || 'PIN will save after the portal API is redeployed.'); })
        .catch(function () { msg.textContent = 'PIN will save after the portal API is redeployed.'; });
    }
  });
})();
