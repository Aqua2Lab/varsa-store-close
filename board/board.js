(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession({ manager: true });
  if (!session) return;
  var data = store.load();
  var mode = 'draft';
  var storeName = ui.store();
  var employees = demoEmployees();
  function demoEmployees() {
    return [
      { name: 'Miracle McRae', email: 'miraclemcrae001@gmail.com', role: 'cashier', roleLabel: 'Cashier' },
      { name: 'Sabrina Williams', email: 'sabrinawilliams849@gmail.com', role: 'cashier', roleLabel: 'Cashier' },
      { name: 'Allison Watkins', email: 'allisonwatkins2394@gmail.com', role: 'cashier', roleLabel: 'Cashier' },
      { name: 'Calvin Rich', email: 'rich.x0423@gmail.com', role: 'support', roleLabel: 'Store Support & Stocking' },
      { name: 'Jonathan Cowan', email: 'danellj22@gmail.com', role: 'manager', roleLabel: 'Store Manager' }
    ];
  }
  function shifts() {
    var list = mode === 'live' ? data.shiftsLive : data.shiftsDraft;
    return (list || []).filter(function (s) { return s.store === storeName; });
  }
  function employeeOptions() {
    return '<option value="">Choose employee</option>' + employees.map(function (e) {
      return '<option value="' + ui.h(e.name) + '" data-email="' + ui.h(e.email || '') + '" data-role="' + ui.h(e.roleLabel || e.role || '') + '">' +
        ui.h(e.name) + ' · ' + ui.h(e.roleLabel || e.role || '') + '</option>';
    }).join('');
  }
  function render() {
    var list = shifts();
    var flags = rules.overlapPairs(list).length;
    var days = {};
    list.forEach(function (s) { (days[s.date] = days[s.date] || []).push(s); });
    var html = Object.keys(days).sort().map(function (date) {
      var rows = days[date];
      var overlap = rules.overlapPairs(rows).length;
      return '<section class="day' + (overlap ? ' overlap' : '') + '" data-date="' + ui.h(date) + '"><b>' + ui.h(date) + '</b> ' +
        (overlap ? '<span class="badge">2 STAFF OVERLAP</span>' : '<span class="ok">Covered</span>') +
        rows.map(function (s) {
          return '<div class="shift' + (overlap ? ' overlap' : '') + '" data-shift="' + ui.h(s.id) + '"><b>' + ui.h(s.name) + '</b>' +
            (s.roleLabel ? ' · ' + ui.h(s.roleLabel) : '') + ' · ' + ui.h(s.start) + '–' + ui.h(s.end) +
            (s.overlapReason ? ' · ' + ui.h(s.overlapReason) : '') +
            ((s.tasks || []).map(function (t) { return '<div class="lock">' + ui.h(t.title) + (t.locked ? ' · Locked' : '') + '</div>'; }).join('')) +
            '</div>';
        }).join('') + '</section>';
    }).join('');
    document.getElementById('app').innerHTML = ui.header('Scheduling Board', ui.href('../manager/')) +
      '<div class="wrap">' + ui.storeSwitcher(session.user.role) +
      '<div class="toolbar"><button type="button" data-mode="draft" aria-pressed="' + (mode === 'draft') + '">Draft Mode</button>' +
      '<button type="button" data-mode="live" aria-pressed="' + (mode === 'live') + '">Live View</button></div>' +
      '<p class="banner" id="overlap-count">' + flags + ' Overlap Flag' + (flags === 1 ? '' : 's') + '</p>' +
      (mode === 'draft' ? '<div class="toolbar"><button type="button" class="btn" id="publish">Publish to Live</button><button type="button" class="btn secondary" id="discard">Discard Draft</button></div>' : '<p class="muted">Live View shows the published schedule staff see.</p>') +
      (mode === 'draft' ? '<div class="card"><h2>Assign Shift</h2><label for="shift-employee">Employee</label><select id="shift-employee">' + employeeOptions() + '</select><label>Name</label><input id="shift-name" placeholder="Cashier or Store Support name"><label>Date</label><input id="shift-date" type="date" value="2026-12-28"><label>Start</label><input id="shift-start" type="time" value="14:00"><label>End</label><input id="shift-end" type="time" value="18:00"><label>Special task (optional, locks after assign)</label><input id="task-title" placeholder="Restock 20oz Coke in cooler room"><label class="check"><input id="task-photo" type="checkbox"> Require photo proof</label><div id="overlap-notice" class="banner" hidden></div><div class="pills" id="reason-pills" hidden></div><button type="button" class="btn" id="assign-shift">Assign Shift</button></div>' : '') +
      (html || '<p class="empty-gap card">No shifts yet. Assign the first shift.</p>') + '</div>';
  }
  function matchEmployee(name) {
    var key = String(name || '').trim().toLowerCase();
    for (var i = 0; i < employees.length; i++) if (String(employees[i].name || '').toLowerCase() === key) return employees[i];
    return null;
  }
  function draftShift() {
    var name = document.getElementById('shift-name').value.trim();
    var person = matchEmployee(name);
    return {
      id: store.uid('sh'),
      store: storeName,
      date: document.getElementById('shift-date').value,
      start: document.getElementById('shift-start').value,
      end: document.getElementById('shift-end').value,
      name: name,
      email: person ? person.email : '',
      role: person ? person.role : '',
      roleLabel: person ? (person.roleLabel || person.role) : '',
      assigned: false,
      overlapReason: '',
      tasks: []
    };
  }
  function loadEmployees() {
    if (session.demo) { employees = demoEmployees(); render(); return; }
    var url = (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || '';
    if (!url) { render(); return; }
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'opsEmployees', payload: { token: session.token } }) })
      .then(function (res) { return res.json(); })
      .then(function (res) {
        if (res && res.ok && res.employees) employees = res.employees;
        render();
      })
      .catch(function () { render(); });
  }
  document.getElementById('app').addEventListener('click', function (ev) {
    var st = ev.target.getAttribute('data-store');
    if (st) { ui.setStore(st); storeName = st; render(); return; }
    var md = ev.target.getAttribute('data-mode');
    if (md) { mode = md; render(); return; }
    var reason = ev.target.getAttribute('data-reason');
    if (reason) { document.getElementById('reason-pills').setAttribute('data-picked', reason); return; }
    if (ev.target.id === 'publish') { store.publish(data); data = store.load(); mode = 'live'; render(); return; }
    if (ev.target.id === 'discard') { store.discard(data); data = store.load(); render(); return; }
    if (ev.target.id === 'assign-shift') {
      var shift = draftShift();
      if (!shift.name) return;
      var title = document.getElementById('task-title').value.trim();
      if (title) shift.tasks.push({ id: store.uid('task'), title: title, photo: document.getElementById('task-photo').checked, locked: false });
      var clash = (data.shiftsDraft || []).filter(function (s) { return rules.overlaps(s, shift); })[0];
      var notice = document.getElementById('overlap-notice');
      var pills = document.getElementById('reason-pills');
      if (clash && !pills.getAttribute('data-picked')) {
        notice.hidden = false;
        notice.textContent = clash.name + ' is already scheduled ' + clash.start + '–' + clash.end + '. Choose an overlap reason.';
        pills.hidden = false;
        pills.innerHTML = rules.OVERLAP_REASONS.map(function (r) { return '<button type="button" data-reason="' + r + '">' + r + '</button>'; }).join('');
        return;
      }
      if (clash) shift.overlapReason = pills.getAttribute('data-picked');
      store.assignShift(data, shift);
      data = store.load();
      render();
    }
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    if (ev.target.id !== 'shift-employee') return;
    var name = document.getElementById('shift-name');
    if (name) name.value = ev.target.value;
  });
  loadEmployees();
})();
