(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE, rules = VARSA_OPS_RULES;
  var session = ui.requireSession({ manager: true });
  if (!session) return;
  var data = store.load();
  var mode = 'draft';
  var storeName = ui.store();
  var weekStart = rules.mondayOf(ui.demo() ? '2026-12-28' : todayISO());
  var employees = [];
  var employeeNote = '';
  var modal = null;
  var COLORS = ['#1d4ed8', '#0f766e', '#6d28d9', '#1F2A44', '#0369a1', '#0e7490', '#4338ca', '#b45309'];

  function todayISO() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function shifts() {
    var list = mode === 'live' ? data.shiftsLive : data.shiftsDraft;
    return (list || []).filter(function (s) { return s.store === storeName; });
  }
  function weekShifts() {
    var days = rules.weekDates(weekStart);
    return shifts().filter(function (s) { return days.indexOf(s.date) >= 0; });
  }
  function allWeekShifts() {
    var list = mode === 'live' ? data.shiftsLive : data.shiftsDraft;
    var days = rules.weekDates(weekStart);
    return (list || []).filter(function (s) { return days.indexOf(s.date) >= 0; });
  }
  function colorFor(name) {
    var s = String(name || ''), n = 0, i;
    for (i = 0; i < s.length; i++) n = (n + s.charCodeAt(i) * (i + 1)) % COLORS.length;
    return COLORS[n];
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
      { empId: 'EMP-1019', name: 'Letavia Evans', email: 'myaevans23@icloud.com', title: 'Cashier', role: 'cashier', status: 'Active' },
      { empId: 'EMP-1022', name: 'Calvin Rich', email: 'rich.x0423@gmail.com', title: 'Store Support & Stocking', role: 'support', status: 'Active' }
    ];
  }
  function cashiers() {
    return (employees || []).filter(function (p) {
      var role = String(p.role || p.title || '').toLowerCase();
      return p.status !== 'Inactive' && (role === 'cashier' || role.indexOf('cashier') >= 0 || role === 'manager' || role === 'support' || role.indexOf('support') >= 0 || role.indexOf('stocking') >= 0 || role.indexOf('maintenance') >= 0 || role.indexOf('utility') >= 0);
    });
  }
  function roleLabel(person) {
    if (person && person.roleLabel) return person.roleLabel;
    var role = String((person && (person.role || person.title)) || '').toLowerCase();
    if (role === 'support' || role.indexOf('support') >= 0 || role.indexOf('stocking') >= 0 || role.indexOf('maintenance') >= 0 || role.indexOf('utility') >= 0) return 'Store Support & Stocking';
    if (role === 'manager' || role.indexOf('manager') >= 0) return 'Store Manager';
    return 'Cashier';
  }
  function personByEmail(email) {
    return cashiers().filter(function (p) { return p.email === email; })[0] || null;
  }
  function axisTicks(win) {
    var ticks = [], m = win.start;
    var step = (win.end - win.start) >= 1440 ? 240 : 180;
    while (m <= win.end) {
      ticks.push(rules.fmtTime(m).replace(':00', ''));
      m += step;
    }
    if (ticks[ticks.length - 1] !== rules.fmtTime(win.end).replace(':00', '')) ticks.push(rules.fmtTime(win.end).replace(':00', ''));
    return ticks;
  }
  function blockStyle(startMin, endMin, win) {
    var span = win.end - win.start;
    var left = ((startMin - win.start) / span) * 100;
    var width = ((endMin - startMin) / span) * 100;
    return 'left:' + Math.max(0, left) + '%;width:' + Math.max(width, 4) + '%';
  }
  function shiftMins(shift, win) {
    var clipped = rules.clipInterval(shift.start, shift.end, win);
    if (!clipped) return null;
    return { start: clipped[0], end: clipped[1] };
  }
  function capHtml() {
    var scheduled = rules.storeWeekHours(weekShifts(), storeName, weekStart);
    var cap = rules.storeWeekCap(storeName);
    var overStore = scheduled > cap;
    var rows = cashiers().map(function (p) {
      var hrs = rules.employeeWeekHours(allWeekShifts(), p, weekStart);
      return '<tr data-employee-hours="' + ui.h(p.email) + '"><td>' + ui.h(p.name) + '</td><td class="' + (hrs > rules.WEEKLY_CAP ? 'over' : '') + '">' +
        rules.fmtHours(hrs) + 'h / ' + rules.WEEKLY_CAP + 'h' + (hrs > rules.WEEKLY_CAP ? ' · over cap' : '') + '</td></tr>';
    }).join('');
    return '<div class="cap-grid" id="hours-caps">' +
      '<section class="cap-card" id="store-cap"><h2>Store Weekly Hours Cap</h2>' +
      '<p class="' + (overStore ? 'amber' : 'ok') + '" id="store-cap-value">' + rules.fmtHours(scheduled) + ' / ' + rules.fmtHours(cap) + ' hrs scheduled</p>' +
      '<p class="muted">' + ui.h(storeName) + ' · ' + ui.h(rules.storeWindow(storeName).label) + '</p></section>' +
      '<section class="cap-card" id="employee-caps"><h2>Per-Employee Weekly Hours vs 40h Cap</h2>' +
      '<table class="hours-table"><thead><tr><th>Employee</th><th>This week</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="2" class="muted">Employee Master list is loading.</td></tr>') +
      '</tbody></table></section></div>';
  }
  function dayHtml(date) {
    var list = weekShifts().filter(function (s) { return s.date === date; });
    var cover = rules.coverageGaps(list, storeName, date);
    var win = cover.window;
    var lanes = rules.laneShifts(list);
    var overlap = rules.overlapPairs(list).length;
    var blocks = '';
    cover.gaps.forEach(function (gap) {
      blocks += '<button type="button" class="block empty" data-gap="' + ui.h(date + '|' + gap.start + '|' + gap.end) + '" style="' + blockStyle(gap.startMin, gap.endMin, win) + '">' +
        'EMPTY<small>' + ui.h(rules.fmtTime(gap.start) + '–' + rules.fmtTime(gap.end) + (mode === 'draft' ? ' · Click to assign' : '')) + '</small></button>';
    });
    lanes.forEach(function (lane, laneIndex) {
      lane.forEach(function (s) {
        var mins = shiftMins(s, win);
        if (!mins) return;
        blocks += '<button type="button" class="block' + (laneIndex ? ' lane-1' : '') + '" data-shift="' + ui.h(s.id) + '" style="' + blockStyle(mins.start, mins.end, win) + ';background:' + colorFor(s.name) + '">' +
          ui.h(s.name) + '<small>' + ui.h(rules.fmtTime(s.start) + '–' + rules.fmtTime(s.end) + ' (' + rules.fmtHours(rules.shiftHours(s.start, s.end)) + 'h)') +
          (s.overlapReason ? ' · ' + ui.h(s.overlapReason) : '') + '</small></button>';
      });
    });
    var unfilled = cover.unfilled > 0
      ? rules.fmtHours(cover.unfilled) + ' hrs unfilled: ' + cover.gaps.map(function (g) {
        return rules.fmtTime(g.start) + '–' + rules.fmtTime(g.end) + ' (' + rules.fmtHours(g.hours) + 'h)';
      }).join(', ')
      : '0 hrs unfilled — Full store timeline covered';
    return '<section class="day-row' + (overlap ? ' overlap' : '') + '" data-date="' + ui.h(date) + '">' +
      '<div class="day-head"><div><b>' + ui.h(rules.prettyDay(date)) + '</b>' +
      (overlap ? ' <span class="badge">2 STAFF OVERLAP</span>' : '') + '</div>' +
      '<span class="muted">' + rules.fmtHours(cover.filled) + ' / ' + rules.fmtHours(win.hours) + ' hrs filled</span></div>' +
      '<div class="track-wrap"><div class="track' + (lanes.length > 1 ? ' lane-2' : '') + '">' + blocks + '</div></div>' +
      '<div class="day-sum"><span class="' + (cover.unfilled ? 'amber' : 'ok') + '">' + ui.h(unfilled) + '</span>' +
      '<span>' + rules.fmtHours(cover.filled) + ' / ' + rules.fmtHours(win.hours) + ' hrs filled</span></div></section>';
  }
  function optionLabel(person, exceptId) {
    var hrs = rules.employeeWeekHours(allWeekShifts(), person, weekStart, exceptId);
    return person.name + ' · ' + roleLabel(person) + ' — ' + rules.fmtHours(hrs) + 'h / ' + rules.WEEKLY_CAP + 'h';
  }
  function modalHtml() {
    if (!modal) return '';
    var editing = modal.kind === 'edit';
    var locked = editing && modal.assigned;
    var people = cashiers();
    var search = String(modal.search || '').toLowerCase();
    var options = people.filter(function (p) {
      return !search || p.name.toLowerCase().indexOf(search) >= 0;
    }).map(function (p) {
      return '<option value="' + ui.h(p.email) + '"' + (p.email === modal.email ? ' selected' : '') + '>' + ui.h(optionLabel(p, editing ? modal.shiftId : '')) + '</option>';
    }).join('');
    var reasons = rules.OVERLAP_REASONS.map(function (r) {
      return '<button type="button" data-reason="' + r + '" aria-pressed="' + (modal.overlapReason === r ? 'true' : 'false') + '">' + r + '</button>';
    }).join('');
    return '<div class="modal-back" id="shift-modal"><div class="modal" role="dialog" aria-labelledby="modal-title">' +
      '<h2 id="modal-title">' + (editing ? 'Edit Shift' : modal.kind === 'overlap' ? 'Add Overlapping Cashier' : 'Fill Empty Gap') + '</h2>' +
      '<p class="muted">' + ui.h(storeName) + ' · Pre-filled from the tapped block</p>' +
      '<label for="emp-search">Find employee</label><input id="emp-search" value="' + ui.h(modal.search || '') + '" placeholder="Search Employee Master">' +
      '<label for="shift-employee">Employee Name</label><select id="shift-employee"><option value="">Select / Type</option>' + options + '</select>' +
      '<div class="grid two"><div><label for="shift-date">Start Date</label><input id="shift-date" type="date" value="' + ui.h(modal.date) + '"></div>' +
      '<div><label for="shift-end-date">End Date (optional multi-day)</label><input id="shift-end-date" type="date" value="' + ui.h(modal.endDate || modal.date) + '"></div></div>' +
      '<div class="grid two"><div><label for="shift-start">Start Time</label><input id="shift-start" type="time" value="' + ui.h(modal.start) + '"></div>' +
      '<div><label for="shift-end">End Time</label><input id="shift-end" type="time" value="' + ui.h(modal.end) + '"></div></div>' +
      (locked
        ? '<p class="locked-task">' + ui.h((modal.taskTitle || 'No special task') + (modal.taskTitle ? ' · Locked' : '')) + '</p>'
        : '<label for="task-title">Special task (optional, locks after assign)</label><input id="task-title" value="' + ui.h(modal.taskTitle || '') + '" placeholder="Restock 20oz Coke in cooler room"><label class="check"><input id="task-photo" type="checkbox"' + (modal.taskPhoto ? ' checked' : '') + '> Require photo proof</label>') +
      '<div id="overlap-notice" class="banner"' + (modal.needReason ? '' : ' hidden') + '>' + ui.h(modal.overlapText || 'Choose an overlap reason.') + '</div>' +
      '<div class="pills" id="reason-pills"' + (modal.needReason || modal.overlapReason ? '' : ' hidden') + '>' + reasons + '</div>' +
      '<div id="cap-preview" class="preview"></div><div id="gap-remain" class="remain" hidden></div>' +
      '<p id="modal-error" class="amber" hidden></p>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn secondary" id="modal-cancel">Cancel</button>' +
      (editing ? '<button type="button" class="btn secondary" id="remove-shift">Remove Shift</button><button type="button" class="btn secondary" id="add-overlap">Add overlapping cashier</button>' : '') +
      '<button type="button" class="btn teal" id="assign-shift">' + (editing ? 'Save Shift' : 'Assign Shift') + '</button>' +
      '</div></div></div>';
  }
  function render() {
    var flags = rules.overlapPairs(weekShifts()).length;
    var win = rules.storeWindow(storeName);
    var days = rules.weekDates(weekStart);
    document.getElementById('app').innerHTML = ui.header('Scheduling Board', ui.href('../manager/')) +
      '<div class="wrap board-wrap">' + ui.storeSwitcher(session.user.role) +
      '<div class="week-nav"><button type="button" id="prev-week">← Previous week</button><b id="week-label">' + ui.h(storeName) + ' · ' + ui.h(rules.weekLabel(weekStart)) + '</b><button type="button" id="next-week">Next week →</button></div>' +
      '<div class="toolbar"><button type="button" data-mode="draft" aria-pressed="' + (mode === 'draft') + '">Draft Mode</button>' +
      '<button type="button" data-mode="live" aria-pressed="' + (mode === 'live') + '">Live View</button></div>' +
      '<p class="banner" id="overlap-count">' + flags + ' Overlap Flag' + (flags === 1 ? '' : 's') + '</p>' +
      (mode === 'draft' ? '<div class="toolbar"><button type="button" class="btn" id="publish">Publish to Live</button><button type="button" class="btn secondary" id="discard">Discard Draft</button></div>' : '<p class="muted">Live View shows the published schedule cashiers see.</p>') +
      (employeeNote ? '<p class="banner" id="employee-note">' + ui.h(employeeNote) + '</p>' : '') +
      capHtml() +
      '<div class="axis" id="time-axis">' + axisTicks(win).map(function (t) { return '<span>' + ui.h(t) + '</span>'; }).join('') + '</div>' +
      '<div id="week-grid">' + days.map(dayHtml).join('') + '</div></div>' +
      modalHtml();
    updatePreview();
  }
  function readModal() {
    if (!modal) return;
    var emp = document.getElementById('shift-employee');
    var person = emp ? personByEmail(emp.value) : null;
    modal.email = emp ? emp.value : modal.email;
    modal.name = person ? person.name : '';
    modal.date = (document.getElementById('shift-date') || {}).value || modal.date;
    modal.endDate = (document.getElementById('shift-end-date') || {}).value || modal.date;
    modal.start = (document.getElementById('shift-start') || {}).value || modal.start;
    modal.end = (document.getElementById('shift-end') || {}).value || modal.end;
    modal.search = (document.getElementById('emp-search') || {}).value || '';
    if (document.getElementById('task-title')) modal.taskTitle = document.getElementById('task-title').value;
    if (document.getElementById('task-photo')) modal.taskPhoto = document.getElementById('task-photo').checked;
  }
  function updatePreview() {
    if (!modal) return;
    readModal();
    var preview = document.getElementById('cap-preview');
    var remain = document.getElementById('gap-remain');
    if (!preview) return;
    var hours = rules.shiftHours(modal.start, modal.end);
    if (!hours && modal.gap && modal.start === modal.gap.start && modal.end === modal.gap.end) hours = modal.gap.hours;
    var person = personByEmail(modal.email);
    var current = person ? rules.employeeWeekHours(allWeekShifts(), person, weekStart, modal.kind === 'edit' ? modal.shiftId : '') : 0;
    var next = current + hours;
    if (!person) {
      preview.className = 'preview';
      preview.textContent = 'Shift Duration: ' + rules.fmtHours(hours) + ' hrs. Pick a cashier from Employee Master.';
    } else if (next > rules.WEEKLY_CAP) {
      preview.className = 'preview warn';
      preview.textContent = 'Shift Duration: ' + rules.fmtHours(hours) + ' hrs · ' + person.name + ' Total updates from ' + rules.fmtHours(current) + 'h → ' + rules.fmtHours(next) + 'h (over 40h cap)';
    } else {
      preview.className = 'preview';
      preview.textContent = 'Shift Duration: ' + rules.fmtHours(hours) + ' hrs · ' + person.name + ' Total updates from ' + rules.fmtHours(current) + 'h → ' + rules.fmtHours(next) + 'h (under 40h cap)';
    }
    if (remain && modal.gap) {
      var leftover = rules.remainingGap(modal.gap, modal.start, modal.end, rules.storeWindow(storeName)) || [];
      if (leftover.length) {
        remain.hidden = false;
        remain.textContent = 'Remaining Gap: ' + leftover.map(function (g) {
          return rules.fmtTime(g.start) + ' – ' + rules.fmtTime(g.end) + ' (' + rules.fmtHours(g.hours) + ' hrs)';
        }).join(', ') + ' will stay EMPTY so you can assign it separately.';
      } else remain.hidden = true;
    }
  }
  function openGap(token) {
    if (mode !== 'draft') return;
    var parts = String(token || '').split('|');
    var cover = rules.coverageGaps(weekShifts().filter(function (s) { return s.date === parts[0]; }), storeName, parts[0]);
    var gap = cover.gaps.filter(function (g) { return g.start === parts[1] && g.end === parts[2]; })[0] || { start: parts[1], end: parts[2], startMin: rules.toMin(parts[1]), endMin: rules.toMin(parts[2]) };
    modal = { kind: 'gap', date: parts[0], endDate: parts[0], start: parts[1], end: parts[2] === '00:00' ? '00:00' : parts[2], email: '', name: '', search: '', overlapReason: '', taskTitle: '', taskPhoto: false, gap: gap, needReason: false };
    render();
  }
  function openShift(id) {
    var shift = weekShifts().filter(function (s) { return s.id === id; })[0];
    if (!shift) return;
    if (mode !== 'draft') return;
    var task = (shift.tasks || [])[0] || {};
    modal = {
      kind: 'edit', shiftId: shift.id, assigned: !!shift.assigned, date: shift.date, endDate: shift.date,
      start: shift.start, end: shift.end, email: shift.email || '', name: shift.name, search: '',
      overlapReason: shift.overlapReason || '', taskTitle: task.title || '', taskPhoto: !!task.photo, needReason: false
    };
    if (!modal.email) {
      var match = cashiers().filter(function (p) { return p.name === shift.name; })[0];
      if (match) modal.email = match.email;
    }
    render();
  }
  function clashFor(shift) {
    return (data.shiftsDraft || []).filter(function (s) { return s.id !== shift.id && rules.overlaps(s, shift); })[0];
  }
  function saveModal() {
    readModal();
    var err = document.getElementById('modal-error');
    if (!modal.name) { if (err) { err.hidden = false; err.textContent = 'Choose an employee from Employee Master.'; } return; }
    var dates = rules.datesBetween(modal.date, modal.endDate || modal.date);
    var i, shift, clash;
    for (i = 0; i < dates.length; i++) {
      shift = {
        id: modal.kind === 'edit' && i === 0 ? modal.shiftId : store.uid('sh'),
        store: storeName,
        date: dates[i],
        start: modal.start,
        end: modal.end,
        name: modal.name,
        email: modal.email,
        assigned: false,
        overlapReason: modal.overlapReason || '',
        tasks: []
      };
      if (modal.taskTitle && !(modal.kind === 'edit' && modal.assigned)) {
        shift.tasks.push({ id: store.uid('task'), title: modal.taskTitle, photo: !!modal.taskPhoto, locked: false });
      } else if (modal.kind === 'edit' && modal.assigned) {
        var prev = (data.shiftsDraft || []).filter(function (s) { return s.id === modal.shiftId; })[0];
        shift.tasks = prev && prev.tasks ? prev.tasks : [];
      }
      clash = clashFor(shift);
      if (clash && !modal.overlapReason) {
        modal.needReason = true;
        modal.overlapText = clash.name + ' is already scheduled ' + clash.start + '–' + clash.end + '. Choose an overlap reason.';
        render();
        return;
      }
      if (clash) shift.overlapReason = modal.overlapReason;
      store.assignShift(data, shift);
      data = store.load();
    }
    modal = null;
    render();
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
    var st = ev.target.getAttribute('data-store') || (ev.target.closest && ev.target.closest('[data-store]') && ev.target.closest('[data-store]').getAttribute('data-store'));
    if (st) { ui.setStore(st); storeName = st; modal = null; render(); return; }
    var md = ev.target.getAttribute('data-mode');
    if (md) { mode = md; modal = null; render(); return; }
    if (ev.target.id === 'prev-week') { weekStart = rules.addDays(weekStart, -7); modal = null; render(); return; }
    if (ev.target.id === 'next-week') { weekStart = rules.addDays(weekStart, 7); modal = null; render(); return; }
    if (ev.target.id === 'publish') { store.publish(data); data = store.load(); mode = 'live'; modal = null; render(); return; }
    if (ev.target.id === 'discard') { store.discard(data); data = store.load(); modal = null; render(); return; }
    if (ev.target.id === 'modal-cancel' || ev.target.id === 'shift-modal') { modal = null; render(); return; }
    var gapBtn = ev.target.closest ? ev.target.closest('[data-gap]') : null;
    if (gapBtn) { openGap(gapBtn.getAttribute('data-gap')); return; }
    var shiftBtn = ev.target.closest ? ev.target.closest('[data-shift]') : null;
    if (shiftBtn) { openShift(shiftBtn.getAttribute('data-shift')); return; }
    var reason = ev.target.getAttribute('data-reason');
    if (reason && modal) { readModal(); modal.overlapReason = reason; modal.needReason = true; render(); return; }
    if (ev.target.id === 'assign-shift') { saveModal(); return; }
    if (ev.target.id === 'remove-shift' && modal && modal.shiftId) {
      store.removeShift(data, modal.shiftId);
      data = store.load();
      modal = null;
      render();
      return;
    }
    if (ev.target.id === 'add-overlap' && modal) {
      readModal();
      modal = { kind: 'overlap', date: modal.date, endDate: modal.date, start: modal.start, end: modal.end, email: '', name: '', search: '', overlapReason: '', taskTitle: '', taskPhoto: false, needReason: true, overlapText: 'Choose an overlap reason for the second cashier.' };
      render();
    }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    if (!modal) return;
    if (ev.target.id === 'emp-search') {
      modal.search = ev.target.value;
      var keep = modal.email;
      render();
      var search = document.getElementById('emp-search');
      if (search) { search.focus(); search.value = modal.search; }
      modal.email = keep;
      updatePreview();
      return;
    }
    updatePreview();
  });
  document.getElementById('app').addEventListener('change', function () { updatePreview(); });

  employees = ui.demo() || session.demo ? demoEmployees() : [];
  render();
  store.pull().then(function (next) {
    data = next || store.load();
    return loadPeople();
  }).then(function () { render(); });
})();
