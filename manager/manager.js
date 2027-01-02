(function () {
  var ui = VARSA_OPS_UI, rules = VARSA_OPS_RULES;
  var session = ui.requireSession({ manager: true });
  if (!session) return;

  function viewHref(path) {
    var href = ui.href(path);
    if (path.indexOf('https://') === 0) return path;
    if (path.indexOf('../') === 0) {
      href += (href.indexOf('?') >= 0 ? '&' : '?') + 'from=manager-view';
    }
    return href;
  }

  var sections = [
    {
      id: 'shift',
      name: 'My Shift / Shift Reports',
      cards: [
        ['Daily Shift Checklist', 'Open the cashier checklist and review submitted shift checklists.', '../cashier-tools/shift_checklist.html'],
        ['Till Close', 'Open Till Close and review cashier till-close entries.', '../cashier-tools/till_close.html'],
        ['Void / No-Sale', 'Every void or drawer open, with the slip photo.', '../cashier-tools/void_nosale.html'],
        ['Cash Box Handover', 'The $300 extra-till handover guide cashiers use.', '../training/cash-box-handover/'],
        ['Sales Validation', 'Verify $30+ sales by receipt and register time.', '../sales/'],
        ['Expenses', 'Cashier store paid-outs, with receipt photos.', '../manager-tools/expenses.html'],
        ['Cashier Activity', 'Till closes, issues, supplies, and daily shift checklists.', '../manager-tools/cashier_activity.html'],
        ['Cashier Daily Checklist Logs', 'Review cashier daily checklists and before/after photos.', '../cashier-checklist/logs.html']
      ]
    },
    {
      id: 'store',
      name: 'Store Tools',
      cards: [
        ['Counting Tool', 'Open the same counting app cashiers use.', 'https://aqua2lab.github.io/barcode-scanner/'],
        ['BTC Catalog', 'Manager catalog with barcodes, search, and printable PDF.', '../manager-tools/btc-catalog.html'],
        ['Order Requests', 'Sunday ordering queue by store.', '../orders/'],
        ['Item Not Scanning', 'Won\'t-scan reports with photo, barcode, name, and store.', '../cashier-tools/item_not_scanning.html'],
        ['Supply Request', 'Bags, bands, cleaning supplies, and receipt paper.', '../cashier-tools/supply_request.html'],
        ['Tickets', 'Scheduling, HR, Salary, Equipment, and General.', '../tickets/'],
        ['Delivery Intake', 'Check the invoice while the vendor rep is still here.', '../manager-tools/delivery_intake.html'],
        ['Check Upload', 'Photo of a vendor check, with the amount and invoice it pays.', '../manager-tools/check_upload.html'],
        ['Pricing Tools', 'Not-scanning reports and price-change log.', '../pricing/']
      ]
    },
    {
      id: 'training',
      name: 'Training',
      cards: [
        ['Training lessons', 'Cash-handling and closing steps for each store.', '../training/'],
        ['Training Videos', 'Pump, slushie, coffee, and fountain cleaning clips.', '../training-videos/'],
        ['Counting App Training', 'How to count stock with the counting app.', 'https://aqua2lab.github.io/barcode-scanner/training.html'],
        ['Employee Portal Training', 'Spoken step-by-step player for every cashier screen, then a scored quiz.', '../training/portal/'],
        ['Cashier Employee Handbook', 'Handbook for cashiers at both stores.', 'https://docs.google.com/document/d/1vQjqLjGieR6AYwnJVMOlK54bCtEt9f-bYu_75o4cCnY/edit']
      ]
    },
    {
      id: 'pay',
      name: 'Pay & Documents',
      cards: [
        ['Pay Stubs & Documents', 'Your own pay stubs and personal files.', '../documents/'],
        ['Cashier Expense Reimbursements', 'Review cashier out-of-pocket purchases, receipt photos, and reimbursement status.', '../expenses/review.html']
      ]
    },
    {
      id: 'updates',
      name: 'Updates',
      cards: [
        ['Post Update', "Post Today's Updates and see who has read them.", '../updates/']
      ]
    },
    {
      id: 'performance',
      name: 'Team / Performance',
      cards: [
        ['Give Feedback', 'Rate a cashier or Store Support employee and leave a comment they can acknowledge.', '../feedback/give.html']
      ]
    },
    {
      id: 'manager',
      name: 'Manager tools',
      cards: [
        ['Scheduling Board', 'Weekly timeline, empty gaps, hours caps, and overlap flags.', '../board/'],
        ['Staff Schedule', 'Plan any week, month, or year, with the labor budget.', '../manager-tools/schedule.html'],
        ['Store Support Logs', 'Set the weekly assigned task and review Store Support ticks, Before/After photos, and Needs repair / Notes.', '../support/logs.html'],
        ['Daily Deposit', 'Cashier drops, denominations, Modisoft variance, and bank deposit.', '../deposit/'],
        ['Monthly Scorecard', '$30+ points, on-time audits, and order requests.', '../scorecard/'],
        ['Nightly Store Close', 'Fill or review the nightly store close.', '../store-close/'],
        ['Manager Tools', 'Reports, audits, payroll checks, and daily manager tools.', '../manager-tools/'],
        ['Checklist Editor', 'Add, edit, reorder, or pause checklist items.', '../checklists/'],
        ['Onboarding', 'Track new-hire forms for both stores.', '../onboarding/']
      ]
    }
  ];

  function cardHtml(card) {
    var external = /^https?:\/\//.test(card[2]);
    var extra = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return '<a class="card" data-manager-tool="' + ui.h(card[0]) + '" href="' + ui.h(viewHref(card[2])) + '"' + extra + '><b>' + ui.h(card[0]) + '</b><p class="muted">' + ui.h(card[1]) + '</p></a>';
  }

  document.getElementById('app').innerHTML = ui.header('Manager View', ui.homeHref()) +
    '<div class="wrap">' + ui.storeSwitcher(session.user.role) +
    '<div class="card"><h2>Set staff PIN</h2><p class="muted">Cashiers and Store Support & Stocking staff can sign in with a PIN.</p><label>Employee email</label><input id="pin-email"><label>PIN</label><input id="pin-value" inputmode="numeric"><button class="btn" id="set-pin" type="button">Save PIN</button><p id="pin-msg" class="muted"></p></div>' +
    sections.map(function (section) {
      return '<section class="manager-section" data-manager-section="' + ui.h(section.id) + '"><h2>' + ui.h(section.name) + '</h2><div class="grid two">' + section.cards.map(cardHtml).join('') + '</div></section>';
    }).join('') + '</div>';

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
