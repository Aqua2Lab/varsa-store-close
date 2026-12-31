/* Manager Give Feedback form and per-employee history. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var api = VARSA_FEEDBACK;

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
  function managerHref() { return demo() ? '../manager/?demo=1' : '../manager/'; }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }

  var session = loadSession();
  if (!session) { location.replace(homeHref()); return; }
  if (!api.canManage(session.user)) { location.replace(homeHref()); return; }

  var user = session.user;
  var state = {
    employees: [],
    store: '',
    employeeEmail: qs('email'),
    employeeName: qs('name'),
    relatedType: qs('relatedType'),
    relatedId: qs('relatedId'),
    relatedLabel: qs('relatedLabel'),
    ratings: api.normalizeRatings({}),
    comment: '',
    history: [],
    error: '',
    flash: '',
    unavailable: false,
    busy: false
  };

  function header() {
    var back = /(?:\?|&)from=manager-view(?:&|$)/.test(location.search) ? managerHref() : managerHref();
    return '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Give Feedback</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(back) + '">Back</a><a class="home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>';
  }
  function filteredEmployees() {
    return (state.employees || []).filter(function (p) {
      if (!state.store) return true;
      return String(p.store || '') === state.store || (!p.store && state.store);
    });
  }
  function selected() {
    var email = api.emailKey(state.employeeEmail);
    var i;
    for (i = 0; i < state.employees.length; i++) {
      if (api.emailKey(state.employees[i].email) === email) return state.employees[i];
    }
    if (state.employeeName) return api.personByName(state.employeeName, state.employees);
    return null;
  }
  function historyHtml() {
    if (!selected()) return '<p class="muted">Pick an employee to see feedback history.</p>';
    if (!(state.history || []).length) return '<p class="muted">No feedback yet for this employee.</p>';
    return state.history.map(function (item) {
      return '<article class="card" data-history="' + h(item.id) + '"><b>' + h(api.formatWhen(item.created)) + '</b> · ' + h(item.managerName) +
        ' ' + (item.ackAt ? '<span class="badge ok">Acknowledged</span>' : '<span class="badge unread">Not acknowledged</span>') +
        (item.relatedLabel || item.relatedId ? '<p class="meta">Related: ' + h(item.relatedLabel || item.relatedId) + '</p>' : '') +
        (item.comment ? '<p>' + h(item.comment) + '</p>' : '') + '</article>';
    }).join('');
  }
  function render() {
    var person = selected();
    if (person) {
      state.employeeEmail = person.email;
      state.employeeName = person.name;
    }
    var related = state.relatedLabel || state.relatedId;
    document.getElementById('app').innerHTML = header() +
      '<div class="wrap"><h1>Give Feedback</h1>' +
      '<p class="muted">Walk through each area. Ratings are optional. Submit at least one rating or comment.</p>' +
      (state.flash ? '<div class="flash">' + h(state.flash) + '</div>' : '') +
      (state.error ? '<div class="flash err" role="alert">' + h(state.error) + '</div>' : '') +
      (state.unavailable ? '<p class="card">' + h(api.SETUP_MSG) + '</p>' : '') +
      '<section class="card"><label for="store-filter">Store</label>' +
      '<select id="store-filter"><option value="">Both stores</option><option>Thomasville Chevron</option><option>Thomasville Outrun</option></select>' +
      '<label for="employee">Employee</label><select id="employee"><option value="">Choose employee…</option>' +
      filteredEmployees().map(function (p) {
        return '<option value="' + h(p.email) + '"' + (api.emailKey(p.email) === api.emailKey(state.employeeEmail) ? ' selected' : '') + '>' +
          h(p.name) + (p.store ? ' · ' + h(p.store) : '') + '</option>';
      }).join('') + '</select>' +
      (related ? '<p class="meta" id="related-item">Related item: ' + h(related) + '</p>' : '') +
      '</section>' +
      api.CATEGORIES.map(function (cat) {
        var row = state.ratings[cat.id] || { rating: '', comment: '' };
        return '<section class="card rate-row" data-cat="' + h(cat.id) + '"><b>' + h(cat.name) + '</b>' +
          '<div class="chips">' + api.RATINGS.map(function (rating) {
            return '<button type="button" data-rate="' + h(cat.id) + '" data-value="' + h(rating) + '" aria-pressed="' + (row.rating === rating ? 'true' : 'false') + '">' + h(rating) + '</button>';
          }).join('') + '</div>' +
          '<label>Comment (optional)</label><textarea data-comment="' + h(cat.id) + '">' + h(row.comment) + '</textarea></section>';
      }).join('') +
      '<section class="card"><label for="overall">Overall comment</label><textarea id="overall">' + h(state.comment) + '</textarea>' +
      '<p><button class="btn" id="submit-feedback" type="button"' + (state.busy ? ' disabled' : '') + '>Submit feedback</button></p></section>' +
      '<section class="card" id="feedback-history"><h2>Feedback history</h2>' + historyHtml() + '</section></div>';
    var storeSel = document.getElementById('store-filter');
    if (storeSel) storeSel.value = state.store;
  }
  function loadHistory() {
    var person = selected();
    if (!person) { state.history = []; render(); return; }
    api.list(user, { employeeEmail: person.email }).then(function (res) {
      state.unavailable = !!(res && res.unavailable);
      state.history = (res && res.feedback) || [];
      render();
    });
  }

  document.getElementById('app').addEventListener('change', function (ev) {
    if (ev.target.id === 'store-filter') {
      state.store = ev.target.value;
      render();
    }
    if (ev.target.id === 'employee') {
      state.employeeEmail = ev.target.value;
      var person = selected();
      state.employeeName = person ? person.name : '';
      loadHistory();
    }
  });
  document.getElementById('app').addEventListener('click', function (ev) {
    var cat = ev.target.getAttribute('data-rate');
    if (cat) {
      var value = ev.target.getAttribute('data-value');
      var row = state.ratings[cat] || { rating: '', comment: '' };
      row.rating = row.rating === value ? '' : value;
      state.ratings[cat] = row;
      render();
      return;
    }
    if (ev.target.id !== 'submit-feedback') return;
    api.CATEGORIES.forEach(function (item) {
      var box = document.querySelector('[data-comment="' + item.id + '"]');
      if (box) state.ratings[item.id].comment = box.value;
    });
    var overall = document.getElementById('overall');
    state.comment = overall ? overall.value : '';
    var person = selected();
    if (!person) { state.error = 'Choose an employee.'; render(); return; }
    state.busy = true;
    state.error = '';
    render();
    api.give(user, {
      employeeEmail: person.email,
      employeeName: person.name,
      ratings: state.ratings,
      comment: state.comment,
      relatedType: state.relatedType,
      relatedId: state.relatedId,
      relatedLabel: state.relatedLabel
    }).then(function (res) {
      state.busy = false;
      if (!res || !res.ok) {
        state.unavailable = !!(res && res.unavailable);
        state.error = (res && res.error) || 'Could not save feedback.';
        render();
        return;
      }
      state.flash = 'Feedback sent to ' + person.name + '.';
      state.ratings = api.normalizeRatings({});
      state.comment = '';
      loadHistory();
    });
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    var cat = ev.target.getAttribute('data-comment');
    if (cat && state.ratings[cat]) state.ratings[cat].comment = ev.target.value;
    if (ev.target.id === 'overall') state.comment = ev.target.value;
  });

  api.employees().then(function (res) {
    state.employees = (res && res.employees) || api.staffPeople();
    if (!state.employeeEmail && state.employeeName) {
      var match = api.personByName(state.employeeName, state.employees);
      if (match) state.employeeEmail = match.email;
    }
    loadHistory();
  });
})();
