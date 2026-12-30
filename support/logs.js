/* Manager review of Store Support & Stocking shift reports and Needs repair. */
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

  var state = {
    store: '',
    date: demo() ? '2026-12-24' : '',
    reports: [],
    repairs: [],
    settings: storeApi.settingsOf(),
    error: '',
    flash: ''
  };

  function photoFigure(label, photo, key) {
    var src = photo && photo.dataUrl ? photo.dataUrl : '';
    return '<figure><figcaption>' + h(label) + '</figcaption><img alt="' + h(label) + '" data-log-photo="' + h(key) + '" src="' + h(src) + '"></figure>';
  }
  function pairHtml(report, task) {
    var photos = (report.photos && report.photos[task.id]) || { before: [], after: [] };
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
  function repairsHtml() {
    var rows = (state.repairs || []).map(function (item) {
      var photo = item.photo ? '<img alt="Repair photo" data-repair-photo="' + h(item.id) + '" src="' + h(item.photo.dataUrl || '') + '">' : '';
      var toggle = item.status === 'open'
        ? '<button type="button" class="btn secondary" data-resolve="' + h(item.id) + '">Mark resolved</button>'
        : '<button type="button" class="btn secondary" data-reopen="' + h(item.id) + '">Reopen</button>';
      return '<article class="repair" data-repair="' + h(item.id) + '"><p><b>' + h(item.status === 'resolved' ? 'Resolved' : 'Open') + ':</b> ' + h(item.text) + '</p>' +
        '<p class="muted">' + h(item.store) + ' · ' + h(item.name) + ' · ' + h(item.updatedAt || item.createdAt || '') + '</p>' + photo + toggle + '</article>';
    }).join('') || '<p class="muted">No Needs repair items for this filter.</p>';
    return '<section class="card" id="needs-repair"><h2>Needs repair</h2><p class="muted">Open and resolved items from Store Support. Visible to the owner and to Calvin Rich.</p>' + rows + '</section>';
  }
  function settingsHtml() {
    return '<section class="card" id="pump-settings"><h2>Pump count by store</h2><p class="muted">Each pump is numbered 1 to N on the Store Support checklist.</p>' +
      defaults.STORES.map(function (name) {
        var n = defaults.pumpCount(name, state.settings);
        return '<label for="pumps-' + h(name) + '">' + h(name) + '</label><input id="pumps-' + h(name) + '" data-pumps="' + h(name) + '" type="number" min="1" max="24" value="' + n + '">';
      }).join('') +
      '<button type="button" class="btn" id="save-pumps">Save pump counts</button></section>';
  }
  function render() {
    var filters = '<div class="filters">' +
      '<button type="button" data-store="" aria-pressed="' + (!state.store ? 'true' : 'false') + '">Both stores</button>' +
      defaults.STORES.map(function (name) {
        return '<button type="button" data-store="' + h(name) + '" aria-pressed="' + (state.store === name ? 'true' : 'false') + '">' + h(name) + '</button>';
      }).join('') + '</div>' +
      '<label for="log-date">Shift Date</label><input id="log-date" type="date" value="' + h(state.date) + '">';
    var body = (state.reports || []).map(function (report) {
      var pct = report.pct != null ? report.pct : defaults.completionPct(report.done, report.total);
      var tasks = (report.tasks || []).map(function (task) {
        return '<article class="task"><p><b>' + (task.done ? 'Done' : 'Open') + ':</b> ' + h(task.title) +
          (task.weekly ? ' <span class="weekly">Weekly</span>' : '') + '</p>' +
          (task.completedAt ? '<p class="muted">Completed ' + h(task.completedAt) + '</p>' : '') +
          (task.note ? '<p>Note: ' + h(task.note) + '</p>' : '') +
          (task.confirm && task.confirmed ? '<p class="ok">Wet-floor sign confirmed</p>' : '') +
          pairHtml(report, task) + '</article>';
      }).join('');
      return '<section class="report" data-report="' + h(report.id) + '"><h2>' + h(report.name) + '</h2>' +
        '<p>' + h(report.role || defaults.ROLE_LABEL) + ' · ' + h(report.store) + ' · ' + h(report.date) + '</p>' +
        '<p class="counter">' + h(String(report.done)) + ' / ' + h(String(report.total)) + ' tasks done · ' + h(String(pct)) + '%</p>' +
        '<p><b>Shift Notes / Supply Alerts:</b> ' + h(report.notes || 'None') + '</p>' + tasks + '</section>';
    }).join('') || '<p class="card">No Store Support & Stocking shift reports for this filter.</p>';
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(demo() ? '../?demo=1' : '../') + '">Varsa Group</a></p><p class="user-line">Store Support Logs</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(homeHref()) + '">Back</a><a class="home" id="home" href="' + h(demo() ? '../?demo=1' : '../') + '">Home</a></div></header>' +
      '<div class="wrap"><section class="card"><h1>Store Support Logs</h1><p class="muted">Submitted Store Support & Stocking task logs for Thomasville Chevron and Thomasville Outrun. Filter by date and store. Each task shows completion and Before / After photos.</p>' +
      filters + '</section>' +
      (state.error ? '<div class="banner">' + h(state.error) + '</div>' : '') +
      (state.flash ? '<div class="flash">' + h(state.flash) + '</div>' : '') +
      settingsHtml() + repairsHtml() + body + '</div>';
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
    (state.repairs || []).forEach(function (item) {
      if (!item.photo || item.photo.dataUrl) return;
      storeApi.photoSrc(item.photo).then(function (src) {
        var img = document.querySelector('[data-repair-photo="' + item.id + '"]');
        if (img && src) img.src = src;
      });
    });
  }
  function load() {
    Promise.all([
      storeApi.list({ store: state.store, date: state.date }),
      storeApi.listRepairs({ store: state.store }),
      storeApi.loadSettings()
    ]).then(function (rows) {
      var reports = rows[0], repairs = rows[1], settings = rows[2];
      if (!reports || !reports.ok) {
        state.error = (reports && reports.error) || 'Could not load Store Support Logs.';
        state.reports = [];
      } else {
        state.error = '';
        state.reports = reports.reports || [];
      }
      state.repairs = (repairs && repairs.repairs) || [];
      if (settings && settings.settings) state.settings = settings.settings;
      render();
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var store = ev.target.getAttribute('data-store');
    if (store != null && ev.target.tagName === 'BUTTON') {
      state.store = store;
      load();
    }
    if (ev.target.id === 'save-pumps') {
      var pumpCounts = {};
      defaults.STORES.forEach(function (name) {
        var input = document.querySelector('[data-pumps="' + name + '"]');
        pumpCounts[name] = input ? Number(input.value) : defaults.DEFAULT_PUMP_COUNTS[name];
      });
      storeApi.saveSettings({ pumpCounts: pumpCounts }).then(function (res) {
        state.flash = res && res.ok ? 'Pump counts saved.' : ((res && res.error) || 'Could not save pump counts.');
        if (res && res.settings) state.settings = res.settings;
        render();
      });
    }
    var resolve = ev.target.getAttribute('data-resolve');
    var reopen = ev.target.getAttribute('data-reopen');
    var id = resolve || reopen;
    if (id) {
      var item = (state.repairs || []).filter(function (r) { return r.id === id; })[0];
      if (!item) return;
      item.status = resolve ? 'resolved' : 'open';
      storeApi.saveRepair(item).then(load);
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
