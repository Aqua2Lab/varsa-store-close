/* Phone-first daily cashier checklist. Uses manager items when saved, otherwise built-in defaults. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var api = VARSA_CASHIER_CHECKLIST;
  var store = VARSA_OPS_STORE;

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function demo() { return qs('demo') === '1'; }
  function homeHref() { return demo() ? '../?demo=1' : '../'; }
  function todayISO() {
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }

  var session = loadSession();
  if (!session) {
    location.replace(homeHref());
    return;
  }

  function withLiveFallback(data) {
    var next = data || store.load();
    next.checklists = next.checklists || { start: [], end: [] };
    try {
      if (!localStorage.getItem(store.KEY)) next.checklists = { start: [], end: [] };
    } catch (e) {}
    return next;
  }

  var state = {
    data: withLiveFallback(store.load()),
    date: demo() ? '2026-12-02' : todayISO(),
    flash: ''
  };

  function items() { return api.resolveItems(state.data, session.user); }
  function key() { return api.progressKey(session.user.email, state.date); }
  function progress() {
    state.data.progress = state.data.progress || {};
    if (!state.data.progress[key()]) {
      state.data.progress[key()] = {
        items: {},
        startedAt: new Date().toISOString(),
        cashier: session.user.name,
        date: state.date,
        kind: 'cashier'
      };
    }
    state.data.progress[key()].items = state.data.progress[key()].items || {};
    return state.data.progress[key()];
  }
  function persist() { store.save(state.data); }

  function setDone(id, done) {
    var row = progress();
    row.items[id] = row.items[id] || {};
    row.items[id].done = !!done;
    row.items[id].at = new Date().toISOString();
    persist();
    render();
  }

  function taskRow(item, done) {
    return '<button type="button" class="task-row' + (done ? ' done' : '') + '" data-toggle="' + h(item.id) + '">' +
      '<span class="mark" aria-hidden="true">' + (done ? '✓' : '') + '</span>' +
      '<span><b>' + h(item.title) + '</b><small>' + h(item.section) + '</small></span></button>';
  }

  function render() {
    var list = items();
    var row = progress();
    var done = api.doneCount(list, row);
    var current = api.currentIndex(list, row);
    var pct = list.length ? Math.round((done / list.length) * 100) : 0;
    var currentItem = list[current];
    var completed = list.filter(function (item) { return row.items[item.id] && row.items[item.id].done; });
    var upcoming = list.filter(function (item, i) { return i !== current && !(row.items[item.id] && row.items[item.id].done); });
    var body;
    if (!list.length) {
      body = '<section class="card"><p>No checklist tasks are set up yet.</p></section>';
    } else if (!currentItem) {
      body = '<section class="card complete-card" id="checklist-complete"><h2>Daily checklist complete</h2>' +
        '<p class="muted">Every task is checked off. You can tap a finished task below if you need to undo it.</p></section>';
    } else {
      body = '<section class="card current-card" id="current-task" data-current="' + h(currentItem.id) + '">' +
        '<p class="step-label">Next task · ' + (current + 1) + ' of ' + list.length + '</p>' +
        '<h2>' + h(currentItem.title) + '</h2>' +
        '<p class="muted">' + h(currentItem.hint || currentItem.section) + '</p>' +
        '<button type="button" class="btn done-btn" id="mark-done" data-done="' + h(currentItem.id) + '">Mark done</button></section>';
    }
    var doneBlock = completed.length
      ? '<section class="section"><h2>Done</h2><div class="task-list" id="done-list">' + completed.map(function (item) { return taskRow(item, true); }).join('') + '</div></section>'
      : '';
    var nextBlock = upcoming.length
      ? '<section class="section"><h2>Coming up</h2><div class="task-list" id="upcoming-list">' + upcoming.map(function (item) { return taskRow(item, false); }).join('') + '</div></section>'
      : '';
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div class="identity"><p class="brand">Varsa Group</p><p class="user-line">Complete the Daily Checklist</p></div>' +
      '<div><a class="back" id="help" href="' + h(demo() ? '../tickets/?demo=1' : '../tickets/') + '">? Help</a> ' +
      '<a class="back" id="back" href="' + h(homeHref()) + '">Back</a></div></header>' +
      '<div class="wrap checklist-home">' +
      '<section class="card progress-card"><h1>Complete the Daily Checklist</h1>' +
      '<p class="muted">Thomasville Chevron and Thomasville Outrun. Work through one task at a time.</p>' +
      '<p class="progress-meta" id="progress-count">' + done + ' of ' + list.length + ' done</p>' +
      '<div class="progress-track" aria-hidden="true"><div class="progress-fill" id="progress-fill" style="width:' + pct + '%"></div></div></section>' +
      (state.flash ? '<div class="flash" id="flash">' + h(state.flash) + '</div>' : '') +
      body + doneBlock + nextBlock +
      '<p class="foot">Varsa Group · Thomasville Chevron · Thomasville Outrun</p></div>';
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var doneId = ev.target.getAttribute('data-done') || (ev.target.closest('[data-done]') && ev.target.closest('[data-done]').getAttribute('data-done'));
    if (doneId) { setDone(doneId, true); return; }
    var toggle = ev.target.closest('[data-toggle]');
    if (!toggle) return;
    var id = toggle.getAttribute('data-toggle');
    var row = progress();
    setDone(id, !(row.items[id] && row.items[id].done));
  });

  render();
  store.pull().then(function (data) {
    if (data) state.data = withLiveFallback(data);
    render();
  });
})();
