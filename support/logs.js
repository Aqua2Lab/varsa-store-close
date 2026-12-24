/* Manager review of Store Support & Stocking shift reports. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var defaults = VARSA_SUPPORT_DEFAULTS;
  var storeApi = VARSA_SUPPORT_STORE;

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

  var state = { store: '', date: demo() ? '2026-12-24' : '', reports: [], error: '' };

  function photoFigure(label, photo, key) {
    var src = photo && photo.dataUrl ? photo.dataUrl : '';
    return '<figure><figcaption>' + h(label) + '</figcaption><img alt="' + h(label) + '" data-log-photo="' + h(key) + '" src="' + h(src) + '"></figure>';
  }
  function pairHtml(report, task) {
    var photos = (report.photos && report.photos[task.id]) || { before: [], after: [] };
    if (task.photo === 'none') return '';
    if (task.photo === 'after') {
      var after = (photos.after || [])[0];
      return after ? '<div class="pair" data-pair="' + h(task.id) + '">' + photoFigure('After', after, report.id + '-' + task.id + '-after-0') + '</div>' : '';
    }
    var befores = photos.before || [];
    var afters = photos.after || [];
    var n = Math.max(befores.length, afters.length, 1);
    var html = '';
    var i;
    for (i = 0; i < n; i++) {
      html += '<div class="pair" data-pair="' + h(task.id) + '">' +
        (befores[i] ? photoFigure('Before', befores[i], report.id + '-' + task.id + '-before-' + i) : '<figure><figcaption>Before</figcaption><p class="muted">No photo</p></figure>') +
        (afters[i] ? photoFigure('After', afters[i], report.id + '-' + task.id + '-after-' + i) : '<figure><figcaption>After</figcaption><p class="muted">No photo</p></figure>') +
        '</div>';
    }
    return html;
  }
  function render() {
    var filters = '<div class="filters">' +
      '<button type="button" data-store="" aria-pressed="' + (!state.store ? 'true' : 'false') + '">Both stores</button>' +
      defaults.STORES.map(function (name) {
        return '<button type="button" data-store="' + h(name) + '" aria-pressed="' + (state.store === name ? 'true' : 'false') + '">' + h(name) + '</button>';
      }).join('') + '</div>' +
      '<label for="log-date">Shift Date</label><input id="log-date" type="date" value="' + h(state.date) + '">';
    var body = (state.reports || []).map(function (report) {
      var tasks = (report.tasks || []).map(function (task) {
        var def = defaults.allTasks().filter(function (t) { return t.id === task.id; })[0] || task;
        return '<article class="task"><p><b>' + (task.done ? 'Done' : 'Open') + ':</b> ' + h(task.title) + '</p>' + pairHtml(report, def) + '</article>';
      }).join('');
      return '<section class="report" data-report="' + h(report.id) + '"><h2>' + h(report.name) + '</h2>' +
        '<p>' + h(report.role || defaults.ROLE_LABEL) + ' · ' + h(report.store) + ' · ' + h(report.date) + '</p>' +
        '<p class="counter">' + h(String(report.done)) + ' / ' + h(String(report.total)) + ' tasks done</p>' +
        '<p><b>Shift Notes / Supply Alerts:</b> ' + h(report.notes || 'None') + '</p>' + tasks + '</section>';
    }).join('') || '<p class="card">No Store Support & Stocking shift reports for this filter.</p>';
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div><p class="brand">Varsa Group</p><p class="user-line">Store Support Logs</p></div>' +
      '<a class="back" id="back" href="' + h(homeHref()) + '">Back</a></header>' +
      '<div class="wrap"><section class="card"><h1>Store Support Logs</h1><p class="muted">Submitted Store Support & Stocking shift checklists for Thomasville Chevron and Thomasville Outrun.</p>' +
      filters + '</section>' + (state.error ? '<div class="banner">' + h(state.error) + '</div>' : '') + body + '</div>';
    fillPhotos();
  }
  function fillPhotos() {
    (state.reports || []).forEach(function (report) {
      Object.keys(report.photos || {}).forEach(function (taskId) {
        ['before', 'after'].forEach(function (side) {
          ((report.photos[taskId] && report.photos[taskId][side]) || []).forEach(function (photo, i) {
            if (photo.dataUrl) return;
            storeApi.photoSrc(photo).then(function (src) {
              var img = document.querySelector('[data-log-photo="' + report.id + '-' + taskId + '-' + side + '-' + i + '"]');
              if (img && src) img.src = src;
            });
          });
        });
      });
    });
  }
  function load() {
    storeApi.list({ store: state.store, date: state.date }).then(function (res) {
      if (!res || !res.ok) {
        state.error = (res && res.error) || 'Could not load Store Support Logs.';
        state.reports = [];
      } else {
        state.error = '';
        state.reports = res.reports || [];
      }
      render();
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var store = ev.target.getAttribute('data-store');
    if (store != null && ev.target.tagName === 'BUTTON') {
      state.store = store;
      load();
    }
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    if (ev.target.id === 'log-date') {
      state.date = ev.target.value;
      load();
    }
  });

  load();
})();
