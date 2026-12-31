/* Phone-first daily cashier checklist with sections, photos, and offline sync. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var STORE_KEY = 'varsa.portal.store';
  var api = VARSA_CASHIER_CHECKLIST;
  var ops = VARSA_OPS_STORE;
  var syncApi = CashierChecklistSync;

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
  function parentHref() {
    var nav = window.VARSA_CASHIER_NAV;
    if (nav && nav.isLeader && nav.isLeader()) return homeHref();
    return '../cashier-ops/?menu=shift' + (demo() ? '&demo=1' : '');
  }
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
  function savedStore() {
    try { return localStorage.getItem(STORE_KEY) || 'Thomasville Chevron'; } catch (e) { return 'Thomasville Chevron'; }
  }

  var session = loadSession();
  if (!session) {
    location.replace(homeHref());
    return;
  }

  function withLiveFallback(data) {
    var next = data || ops.load();
    next.checklists = next.checklists || { start: [], end: [] };
    try {
      if (!localStorage.getItem(ops.KEY)) next.checklists = { start: [], end: [] };
    } catch (e) {}
    return next;
  }

  var state = {
    data: withLiveFallback(ops.load()),
    date: demo() ? '2026-12-02' : todayISO(),
    store: savedStore(),
    draft: null,
    flash: '',
    pending: 0,
    photoUrls: {},
    busy: false
  };

  function items() { return api.resolveItems(state.data, session.user); }
  function progress() {
    state.draft = state.draft || { items: {} };
    state.draft.items = state.draft.items || {};
    return state.draft;
  }
  function itemState(id) {
    var row = progress();
    row.items[id] = row.items[id] || { done: false, notes: '', photos: {} };
    row.items[id].photos = row.items[id].photos || {};
    return row.items[id];
  }

  function persistAndQueue() {
    return syncApi.saveDraft(state.draft).then(function () {
      return syncApi.queueReport(state.draft, items());
    }).then(refreshStatus).then(function () {
      if (navigator.onLine) return syncApi.syncNow().then(refreshStatus);
    });
  }

  function refreshStatus() {
    return syncApi.pendingCount().then(function (n) {
      state.pending = n;
      var bar = document.getElementById('sync-bar');
      if (bar) bar.textContent = syncApi.statusText(n, navigator.onLine, syncApi.isSyncing());
    });
  }

  function setDone(id, done) {
    var item = items().filter(function (row) { return row.id === id; })[0];
    var st = itemState(id);
    if (done && item && !api.photosReady(item, st)) {
      state.flash = 'Take the Before and After photos before marking this task done.';
      render();
      return;
    }
    st.done = !!done;
    st.at = new Date().toISOString();
    state.flash = '';
    persistAndQueue().then(render);
  }

  function photoBlock(item, st, required) {
    var sides = ['before', 'after'];
    return '<div class="photo-grid">' + sides.map(function (side) {
      var photo = st.photos && st.photos[side];
      var src = photo && state.photoUrls[photo.id] ? state.photoUrls[photo.id] : '';
      var label = side === 'before' ? 'Before' : 'After';
      return '<div class="photo-side" data-photo-side="' + side + '">' +
        '<p class="photo-label">' + label + (required ? ' photo required' : ' photo optional') + '</p>' +
        (src ? '<img alt="' + label + ' photo" class="photo-preview" src="' + h(src) + '">' : '<div class="photo-empty">No photo yet</div>') +
        '<label class="file-btn">' + (src ? 'Retake' : 'Take ' + label) +
        '<input type="file" accept="image/*" capture="environment" data-photo-task="' + h(item.id) + '" data-photo-side="' + side + '"></label></div>';
    }).join('') + '</div>';
  }

  function taskRow(item, done) {
    return '<button type="button" class="task-row' + (done ? ' done' : '') + '" data-toggle="' + h(item.id) + '">' +
      '<span class="mark" aria-hidden="true">' + (done ? '✓' : '') + '</span>' +
      '<span><b>' + h(item.title) + '</b><small>' + h(item.section) + '</small></span></button>';
  }

  function fillPhotoUrls() {
    var jobs = [];
    Object.keys(state.photoUrls).forEach(function (id) {
      try { URL.revokeObjectURL(state.photoUrls[id]); } catch (e) {}
    });
    state.photoUrls = {};
    var row = progress();
    Object.keys(row.items || {}).forEach(function (taskId) {
      var photos = (row.items[taskId] && row.items[taskId].photos) || {};
      ['before', 'after'].forEach(function (side) {
        if (photos[side] && photos[side].id) {
          jobs.push(syncApi.photoUrl(photos[side].id).then(function (url) {
            if (url) state.photoUrls[photos[side].id] = url;
          }));
        }
      });
    });
    return Promise.all(jobs);
  }

  function render() {
    var list = items();
    var row = progress();
    var done = api.doneCount(list, row);
    var current = api.currentIndex(list, row);
    var pct = list.length ? Math.round((done / list.length) * 100) : 0;
    var currentItem = list[current];
    var section = api.sectionProgress(list, row, currentItem);
    var completed = list.filter(function (item) { return row.items[item.id] && row.items[item.id].done; });
    var upcoming = list.filter(function (item, i) {
      return i !== current && !(row.items[item.id] && row.items[item.id].done) && (!currentItem || item.section === currentItem.section);
    });
    var body;
    if (!list.length) {
      body = '<section class="card"><p>No checklist tasks are set up yet.</p></section>';
    } else if (!currentItem) {
      body = '<section class="card complete-card" id="checklist-complete"><h2>Daily checklist complete</h2>' +
        '<p class="muted">Every task is checked off. You can tap a finished task below if you need to undo it.</p></section>';
    } else {
      var st = itemState(currentItem.id);
      var required = api.photoMode(currentItem) === 'before-after';
      var ready = api.photosReady(currentItem, st);
      body = '<section class="card current-card" id="current-task" data-current="' + h(currentItem.id) + '">' +
        '<p class="step-label">Section ' + (section.sectionIndex + 1) + ' of ' + section.sectionCount + ' · ' + h(section.section) + '</p>' +
        '<p class="step-label">Next task · ' + (current + 1) + ' of ' + list.length + '</p>' +
        '<h2>' + h(currentItem.title) + '</h2>' +
        '<p class="muted">' + h(currentItem.hint || currentItem.section) + '</p>' +
        photoBlock(currentItem, st, required) +
        '<label for="task-notes">Notes</label><textarea id="task-notes" data-notes="' + h(currentItem.id) + '" placeholder="Optional note for the manager or next cashier">' + h(st.notes || '') + '</textarea>' +
        '<button type="button" class="btn done-btn" id="mark-done" data-done="' + h(currentItem.id) + '"' + (ready ? '' : ' disabled') + '>Mark done</button>' +
        (ready ? '' : '<p class="muted" id="photo-needed">Take Before and After photos to finish this task.</p>') +
        '</section>';
    }
    var doneBlock = completed.length
      ? '<section class="section"><h2>Done</h2><div class="task-list" id="done-list">' + completed.map(function (item) { return taskRow(item, true); }).join('') + '</div></section>'
      : '';
    var nextBlock = upcoming.length
      ? '<section class="section"><h2>Coming up in this section</h2><div class="task-list" id="upcoming-list">' + upcoming.map(function (item) { return taskRow(item, false); }).join('') + '</div></section>'
      : '';
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Complete the Daily Checklist</p></div>' +
      '<div class="top-actions"><a class="back" id="help" href="' + h(demo() ? '../tickets/?demo=1' : '../tickets/') + '">? Help</a> ' +
      '<a class="back" id="back" href="' + h(parentHref()) + '">Back</a>' +
      '<a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>' +
      '<div class="sync-bar" id="sync-wrap"><p id="sync-bar">' + h(syncApi.statusText(state.pending, navigator.onLine, syncApi.isSyncing())) + '</p>' +
      '<button type="button" class="sync-now" id="sync-now">Sync Now</button></div>' +
      '<div class="wrap checklist-home">' +
      '<section class="card progress-card"><h1>Complete the Daily Checklist</h1>' +
      '<p class="muted">Thomasville Chevron and Thomasville Outrun. Work through one task at a time.</p>' +
      '<div class="store-row">' +
      ['Thomasville Chevron', 'Thomasville Outrun'].map(function (name) {
        return '<button type="button" data-store="' + h(name) + '" aria-pressed="' + (state.store === name ? 'true' : 'false') + '">' + h(name) + '</button>';
      }).join('') + '</div>' +
      '<p class="progress-meta" id="section-count">Section ' + (section.sectionIndex + 1) + ' of ' + section.sectionCount + ' · ' + h(section.section) + ' · ' + section.done + ' of ' + section.total + '</p>' +
      '<p class="progress-meta" id="progress-count">' + done + ' of ' + list.length + ' done</p>' +
      '<div class="progress-track" aria-hidden="true"><div class="progress-fill" id="progress-fill" style="width:' + pct + '%"></div></div></section>' +
      (state.flash ? '<div class="flash" id="flash">' + h(state.flash) + '</div>' : '') +
      body + doneBlock + nextBlock +
      '<p class="foot">Varsa Group · Thomasville Chevron · Thomasville Outrun</p></div>';
  }

  function addPhoto(taskId, side, file) {
    if (!file || state.busy) return;
    state.busy = true;
    syncApi.savePhoto(state.draft, taskId, side, file).then(function () {
      return syncApi.queueReport(state.draft, items());
    }).then(function () {
      state.busy = false;
      return fillPhotoUrls();
    }).then(function () {
      render();
      if (navigator.onLine) return syncApi.syncNow().then(refreshStatus);
      return refreshStatus();
    }).catch(function (err) {
      state.busy = false;
      state.flash = err && err.message ? err.message : 'Could not save the photo.';
      render();
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    if (ev.target.id === 'sync-now') {
      refreshStatus();
      syncApi.syncNow().then(refreshStatus);
      return;
    }
    var storeBtn = ev.target.getAttribute('data-store');
    if (storeBtn) {
      state.store = storeBtn;
      try { localStorage.setItem(STORE_KEY, storeBtn); } catch (e) {}
      bootDraft().then(render);
      return;
    }
    var doneId = ev.target.getAttribute('data-done') || (ev.target.closest('[data-done]') && ev.target.closest('[data-done]').getAttribute('data-done'));
    if (doneId) { setDone(doneId, true); return; }
    var toggle = ev.target.closest('[data-toggle]');
    if (!toggle) return;
    var id = toggle.getAttribute('data-toggle');
    var st = itemState(id);
    setDone(id, !st.done);
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.type === 'file' && t.getAttribute('data-photo-task') && t.files && t.files[0]) {
      addPhoto(t.getAttribute('data-photo-task'), t.getAttribute('data-photo-side'), t.files[0]);
    }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    if (ev.target.id !== 'task-notes') return;
    var id = ev.target.getAttribute('data-notes');
    itemState(id).notes = ev.target.value;
    syncApi.saveDraft(state.draft);
  });

  function bootDraft() {
    return syncApi.loadDraft(session.user, state.store, state.date).then(function (draft) {
      state.draft = draft;
      return fillPhotoUrls();
    });
  }

  function startSyncWatch() {
    window.addEventListener('online', function () { syncApi.syncNow().then(refreshStatus); });
    window.addEventListener('offline', function () { refreshStatus(); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) syncApi.syncNow().then(refreshStatus);
    });
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  CashierChecklistDB.open().then(function () {
    return bootDraft();
  }).then(function () {
    render();
    startSyncWatch();
    return ops.pull();
  }).then(function (data) {
    if (data) state.data = withLiveFallback(data);
    return refreshStatus();
  }).then(function () {
    render();
    return syncApi.syncNow();
  }).then(refreshStatus).catch(function () {
    render();
  });
})();
