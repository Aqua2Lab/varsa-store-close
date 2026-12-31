/* Manager review of cashier daily checklists and Before/After photos. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';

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
  function homeHref() { return demo() ? '../manager/?demo=1' : '../manager/'; }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }

  var session = loadSession();
  if (!session) { location.replace(demo() ? '../?demo=1' : '../'); return; }
  if (session.user.role !== 'manager' && session.user.role !== 'admin') {
    location.replace(demo() ? '../?demo=1' : '../');
    return;
  }

  var state = { store: '', date: demo() ? '2026-12-02' : '', reports: [], error: '' };

  function photoFigure(label, photo, key) {
    return '<figure><figcaption>' + h(label) + '</figcaption><img alt="' + h(label) + '" data-log-photo="' + h(key) + '" data-file-id="' + h((photo && photo.id) || '') + '" src=""></figure>';
  }
  function pairHtml(report, task) {
    var photos = task.photos || {};
    if (!photos.before && !photos.after) return '';
    return '<div class="pair" data-pair="' + h(task.id) + '">' +
      (photos.before ? photoFigure('Before', photos.before, report.id + '-' + task.id + '-before') : '<figure><figcaption>Before</figcaption><p class="muted">No photo</p></figure>') +
      (photos.after ? photoFigure('After', photos.after, report.id + '-' + task.id + '-after') : '<figure><figcaption>After</figcaption><p class="muted">No photo</p></figure>') +
      '</div>';
  }
  function render() {
    var filters = '<div class="store-row">' +
      '<button type="button" data-store="" aria-pressed="' + (!state.store ? 'true' : 'false') + '">Both stores</button>' +
      ['Thomasville Chevron', 'Thomasville Outrun'].map(function (name) {
        return '<button type="button" data-store="' + h(name) + '" aria-pressed="' + (state.store === name ? 'true' : 'false') + '">' + h(name) + '</button>';
      }).join('') + '</div>' +
      '<label for="log-date">Shift Date</label><input id="log-date" type="date" value="' + h(state.date) + '">';
    var body = (state.reports || []).map(function (report) {
      var tasks = (report.tasks || []).map(function (task) {
        return '<article class="task-row' + (task.done ? ' done' : '') + '"><span class="mark">' + (task.done ? '✓' : '') + '</span><span><b>' + h(task.title) + '</b><small>' + h(task.section || '') + (task.notes ? ' · ' + task.notes : '') + '</small>' + pairHtml(report, task) + '</span></article>';
      }).join('');
      return '<section class="card" data-report="' + h(report.id) + '" data-employee-name="' + h(report.name) + '" data-employee-email="' + h(report.email || '') + '"><h2>' + h(report.name) + '</h2>' +
        '<p>' + h(report.store) + ' · ' + h(report.date) + '</p>' +
        '<p class="progress-meta">' + h(String(report.done || 0)) + ' of ' + h(String(report.total || 0)) + ' done</p>' +
        '<div class="task-list">' + tasks + '</div></section>';
    }).join('') || '<p class="card">No cashier daily checklists for this filter.</p>';
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(demo() ? '../?demo=1' : '../') + '">Varsa Group</a></p><p class="user-line">Cashier Daily Checklist Logs</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(homeHref()) + '">Back</a><a class="home" id="home" href="' + h(demo() ? '../?demo=1' : '../') + '">Home</a></div></header>' +
      '<div class="wrap checklist-home"><section class="card">' + filters + '</section>' +
      (state.error ? '<div class="flash">' + h(state.error) + '</div>' : '') + body + '</div>';
    fillPhotos();
  }
  function fillPhotos() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-log-photo]'), function (img) {
      var id = img.getAttribute('data-file-id');
      if (!id) return;
      CashierChecklistSync.remotePhotoSrc(id).then(function (src) { if (src) img.src = src; });
    });
  }
  function load() {
    CashierChecklistSync.listReports({ store: state.store, date: state.date }).then(function (res) {
      state.reports = (res && res.reports) || [];
      state.error = res && res.ok === false ? (res.error || 'Could not load checklist logs.') : '';
      render();
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var store = ev.target.getAttribute('data-store');
    if (store == null) return;
    state.store = store;
    load();
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    if (ev.target.id !== 'log-date') return;
    state.date = ev.target.value;
    load();
  });

  CashierChecklistDB.open().then(load);
})();
