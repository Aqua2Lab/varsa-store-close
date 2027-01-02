/* Manager review of Store Support Daily Checklist reports, weekly assigned task, and Needs repair. */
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
  function todayISO() {
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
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
    weekDate: demo() ? '2026-12-24' : todayISO(),
    reports: [],
    repairs: [],
    settings: storeApi.settingsOf(),
    weeklyDraft: '',
    weeklyPick: '',
    weeklySaved: false,
    error: '',
    flash: ''
  };
  function handleAuth(res) {
    if (!storeApi.isAuthError(res)) return false;
    state.flash = '';
    state.error = storeApi.failMessage(res, 'Your sign-in expired. Please sign in again, then save.');
    render();
    setTimeout(function () { storeApi.goSignIn(); }, 800);
    return true;
  }
  function failSave(res, fallback) {
    state.flash = '';
    state.error = storeApi.failMessage(res, fallback);
    state.weeklySaved = false;
    if (handleAuth(res)) return;
    render();
  }

  function weekKey() { return defaults.weekStart(state.weekDate); }
  function currentWeekly() {
    return defaults.weeklyTaskFor(state.settings, state.weekDate);
  }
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
  function weeklyHtml() {
    var assigned = currentWeekly();
    var pick = state.weeklyPick || (defaults.WEEKLY_SUGGESTIONS.indexOf(assigned) >= 0 ? assigned : (assigned ? '__custom' : ''));
    var text = state.weeklyDraft || assigned;
    return '<section class="card" id="weekly-task-admin"><h2>Weekly assigned task</h2>' +
      '<p class="muted">Varun sets this each week. Calvin sees it read-only on the daily checklist. Thursday uses it for the 3rd-hour prep task.</p>' +
      '<label for="weekly-week">Week of</label><input id="weekly-week" type="date" value="' + h(state.weekDate) + '">' +
      '<p class="muted">Week starting ' + h(weekKey()) + '</p>' +
      '<label for="weekly-pick">Suggestion</label><select id="weekly-pick">' +
      '<option value="">Choose a suggestion</option>' +
      defaults.WEEKLY_SUGGESTIONS.map(function (item) {
        return '<option value="' + h(item) + '"' + (pick === item ? ' selected' : '') + '>' + h(item) + '</option>';
      }).join('') +
      '<option value="__custom"' + (pick === '__custom' ? ' selected' : '') + '>Free text</option></select>' +
      '<label for="weekly-text">Weekly assigned task</label>' +
      '<textarea id="weekly-text" placeholder="Type the task for this week">' + h(text) + '</textarea>' +
      '<p id="weekly-current"><b>Saved for this week:</b> ' + h(assigned || 'Not set yet') + '</p>' +
      (state.weeklyDraft && state.weeklyDraft !== assigned ? '<p id="weekly-unsaved" class="banner">Not saved</p>' : '') +
      '<button type="button" class="btn" id="save-weekly">Save weekly assigned task</button></section>';
  }
  function settingsHtml() {
    return '<section class="card" id="pump-settings"><h2>Pump count by store</h2><p class="muted">Kept for store records. The daily checklist asks Calvin to clean every pump, starting at #1.</p>' +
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
        return '<button type="button" data-store="' + h(name) + '" aria-pressed="' + (state.store === name ? 'true' : 'false') + '">' + h(defaults.storeShort(name)) + '</button>';
      }).join('') + '</div>' +
      '<label for="log-date">Shift Date</label><input id="log-date" type="date" value="' + h(state.date) + '">';
    var body = (state.reports || []).map(function (report) {
      var pct = report.pct != null ? report.pct : defaults.completionPct(report.done, report.total);
      var weekly = report.weeklyTask || defaults.weeklyTaskFor(state.settings, report.date);
      var tasks = (report.tasks || []).map(function (task) {
        return '<article class="task"><p><b>' + (task.done ? 'Done' : 'Open') + ':</b> ' + h(task.title) +
          (task.slot ? ' <span class="muted">' + h(task.slot) + '</span>' : '') +
          (task.weekly ? ' <span class="weekly">Day task</span>' : '') + '</p>' +
          (task.completedAt ? '<p class="muted">Completed ' + h(task.completedAt) + '</p>' : '') +
          (task.note ? '<p>Note: ' + h(task.note) + '</p>' : '') +
          (task.confirm && task.confirmed ? '<p class="ok">Wet-floor sign confirmed</p>' : '') +
          pairHtml(report, task) + '</article>';
      }).join('');
      return '<section class="report" data-report="' + h(report.id) + '"><h2>' + h(report.name) + '</h2>' +
        '<p>' + h(report.role || defaults.ROLE_LABEL) + ' · ' + h(defaults.storeShort(report.store) || report.store) + ' · ' + h(report.date) + ' · ' + h(defaults.dayLabel(report.date)) + '</p>' +
        '<p class="counter">' + h(String(report.done)) + ' / ' + h(String(report.total)) + ' tasks done · ' + h(String(pct)) + '%</p>' +
        '<p><b>Weekly assigned task:</b> ' + h(weekly || 'Not set') + '</p>' +
        '<p><b>Needs repair / Notes:</b> ' + h(report.notes || 'None') + '</p>' + tasks + '</section>';
    }).join('') || '<p class="card">No Store Support Daily Checklist reports for this filter.</p>';
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(demo() ? '../?demo=1' : '../') + '">Varsa Group</a></p><p class="user-line">Store Support Logs</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(homeHref()) + '">Back</a><a class="home" id="home" href="' + h(demo() ? '../?demo=1' : '../') + '">Home</a></div></header>' +
      '<div class="wrap"><section class="card"><h1>Store Support Logs</h1><p class="muted">Submitted Store Support daily checklist ticks, Before / After photos, weekly assigned task, and Needs repair / Notes for OutRun and Chevron.</p>' +
      filters + '</section>' +
      (state.error ? '<div class="banner">' + h(state.error) + '</div>' : '') +
      (state.flash ? '<div class="flash">' + h(state.flash) + '</div>' : '') +
      weeklyHtml() + settingsHtml() + repairsHtml() + body + '</div>';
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
      if (handleAuth(reports) || handleAuth(repairs) || handleAuth(settings)) return;
      if (!reports || !reports.ok) {
        state.error = (reports && reports.error) || 'Could not load Store Support Logs.';
        state.reports = [];
      } else {
        state.error = '';
        state.reports = reports.reports || [];
      }
      state.repairs = (repairs && repairs.ok && repairs.repairs) || [];
      if (settings && settings.ok && settings.settings) {
        state.settings = settings.settings;
      } else {
        state.settings = { pumpCounts: Object.assign({}, defaults.DEFAULT_PUMP_COUNTS), weeklyTasks: {} };
        state.error = storeApi.failMessage(settings, 'Could not load the weekly assigned task.');
      }
      state.weeklyDraft = currentWeekly();
      state.weeklySaved = true;
      render();
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var store = ev.target.getAttribute('data-store');
    if (store != null && ev.target.tagName === 'BUTTON') {
      state.store = store;
      load();
    }
    if (ev.target.id === 'save-weekly') {
      var textEl = document.getElementById('weekly-text');
      var text = textEl ? String(textEl.value || '').trim() : '';
      if (!text) {
        state.flash = 'Enter the weekly assigned task.';
        render();
        return;
      }
      var weeklyMap = Object.assign({}, (state.settings && state.settings.weeklyTasks) || {});
      weeklyMap[weekKey()] = text.slice(0, 500);
      state.weeklyDraft = text;
      storeApi.saveSettings({
        pumpCounts: (state.settings && state.settings.pumpCounts) || {},
        weeklyTasks: weeklyMap
      }).then(function (res) {
        if (!res || !res.ok || !res.settings) {
          failSave(res, 'Could not save the weekly assigned task.');
          return;
        }
        state.settings = res.settings;
        state.weeklyDraft = currentWeekly();
        state.weeklySaved = true;
        state.error = '';
        state.flash = 'Weekly assigned task saved for the week of ' + weekKey() + '.';
        render();
      });
    }
    if (ev.target.id === 'save-pumps') {
      var pumpCounts = {};
      defaults.STORES.forEach(function (name) {
        var input = document.querySelector('[data-pumps="' + name + '"]');
        pumpCounts[name] = input ? Number(input.value) : defaults.DEFAULT_PUMP_COUNTS[name];
      });
      storeApi.saveSettings({
        pumpCounts: pumpCounts,
        weeklyTasks: (state.settings && state.settings.weeklyTasks) || {}
      }).then(function (res) {
        if (!res || !res.ok || !res.settings) {
          failSave(res, 'Could not save pump counts.');
          return;
        }
        state.settings = res.settings;
        state.error = '';
        state.flash = 'Pump counts saved.';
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
      storeApi.saveRepair(item).then(function (res) {
        if (!res || !res.ok) {
          failSave(res, 'Could not update the Needs repair item.');
          return;
        }
        load();
      });
    }
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    if (ev.target.id === 'log-date') {
      state.date = ev.target.value;
      load();
    }
    if (ev.target.id === 'weekly-week') {
      state.weekDate = ev.target.value;
      state.weeklyDraft = defaults.weeklyTaskFor(state.settings, state.weekDate);
      state.weeklyPick = '';
      render();
    }
    if (ev.target.id === 'weekly-pick') {
      state.weeklyPick = ev.target.value;
      if (ev.target.value && ev.target.value !== '__custom') state.weeklyDraft = ev.target.value;
      render();
    }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    if (ev.target.id === 'weekly-text') {
      state.weeklyDraft = ev.target.value;
      state.weeklyPick = defaults.WEEKLY_SUGGESTIONS.indexOf(ev.target.value) >= 0 ? ev.target.value : '__custom';
      state.weeklySaved = state.weeklyDraft === currentWeekly();
    }
  });

  load();
})();
