/* Manager and owner Post Update page with read tracking. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var api = VARSA_UPDATES;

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
    updates: [],
    reads: {},
    openId: '',
    error: '',
    flash: '',
    unavailable: false,
    busy: false,
    form: { title: '', message: '', store: 'Both', expires: api.defaultExpiry() }
  };

  function header() {
    return '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Post Update</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(managerHref()) + '">Back</a><a class="home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>';
  }
  function storeOptions() {
    return [
      ['Both', 'Both'],
      ['Thomasville Chevron', 'Chevron'],
      ['Thomasville Outrun', 'Outrun']
    ].map(function (pair) {
      return '<option value="' + h(pair[0]) + '"' + (state.form.store === pair[0] ? ' selected' : '') + '>' + h(pair[1]) + '</option>';
    }).join('');
  }
  function trackingHtml(id) {
    var pack = state.reads[id];
    if (!pack) return '<p class="muted">Loading who has read this…</p>';
    var rows = (pack.people || []).map(function (p) {
      var status = p.read
        ? '<span class="read-yes">Read · ' + h(api.formatWhen(p.readAt)) + '</span>'
        : '<span class="read-no">Not read</span>';
      return '<div class="person" data-person="' + h(p.email) + '"><span>' + h(p.name) + '</span>' + status + '</div>';
    }).join('') || '<p class="muted">No active employees for this store.</p>';
    return '<p class="meta" data-read-summary="' + h(id) + '"><b>' + h(pack.summary || ((pack.readCount || 0) + ' of ' + (pack.audienceCount || 0) + ' read')) + '</b></p>' + rows;
  }
  function updateCard(row) {
    var counts = (row.readCount != null && row.audienceCount != null)
      ? row.readCount + ' of ' + row.audienceCount + ' read'
      : '';
    var expired = row.expired ? ' · Expired' : '';
    return '<article class="posted" data-update="' + h(row.id) + '">' +
      '<div><b>' + h(row.title) + '</b> <span class="badge">' + h(row.storeLabel || api.storeLabel(row.store)) + '</span></div>' +
      '<p>' + h(row.message) + '</p>' +
      '<p class="meta">Posted by ' + h(row.author) + ' · ' + h(api.formatWhen(row.created)) + expired +
      (row.expires ? ' · Expires ' + h(row.expires) : '') + '</p>' +
      (counts ? '<p class="meta">' + h(counts) + '</p>' : '') +
      '<div class="row-actions">' +
      '<button class="btn secondary" type="button" data-track="' + h(row.id) + '">' + (state.openId === row.id ? 'Hide reads' : 'Read tracking') + '</button>' +
      '<button class="btn secondary" type="button" data-archive="' + h(row.id) + '">Archive</button>' +
      '<button class="btn danger" type="button" data-delete="' + h(row.id) + '">Delete</button>' +
      '</div>' +
      (state.openId === row.id ? '<div class="reads" data-reads="' + h(row.id) + '">' + trackingHtml(row.id) + '</div>' : '') +
      '</article>';
  }
  function render() {
    var body;
    if (state.unavailable) {
      body = '<p class="card" id="updates-unavailable">Updates unavailable</p>';
    } else {
      body = (state.updates || []).map(updateCard).join('') || '<p class="card">No posted updates.</p>';
    }
    document.getElementById('app').innerHTML =
      header() +
      '<div class="wrap">' +
      '<h1>Post Update</h1>' +
      '<p class="muted">Cashiers and Store Support see this on Home. Default expiry is 7 days.</p>' +
      (state.flash ? '<div class="flash">' + h(state.flash) + '</div>' : '') +
      (state.error ? '<div class="flash err" role="alert">' + h(state.error) + '</div>' : '') +
      '<form class="card" id="update-form">' +
      '<label for="upd-title">Title</label><input id="upd-title" maxlength="120" value="' + h(state.form.title) + '">' +
      '<label for="upd-message">Message</label><textarea id="upd-message">' + h(state.form.message) + '</textarea>' +
      '<label for="upd-store">Store</label><select id="upd-store">' + storeOptions() + '</select>' +
      '<label for="upd-expires">Expiry date (optional)</label><input id="upd-expires" type="date" value="' + h(state.form.expires) + '">' +
      '<button class="btn" id="upd-submit" type="submit"' + (state.busy ? ' disabled' : '') + '>Post update</button>' +
      '</form>' +
      '<h2>Posted updates</h2>' + body +
      '</div>';
  }
  function readForm() {
    state.form.title = ((document.getElementById('upd-title') || {}).value || '').trim();
    state.form.message = ((document.getElementById('upd-message') || {}).value || '').trim();
    state.form.store = ((document.getElementById('upd-store') || {}).value || 'Both');
    state.form.expires = ((document.getElementById('upd-expires') || {}).value || '');
  }
  function refresh() {
    return api.list(user).then(function (res) {
      if (api.isSetupError(res)) {
        state.unavailable = true;
        state.updates = [];
        render();
        return;
      }
      if (!res || !res.ok) {
        state.error = (res && res.error) || 'Could not load updates.';
        state.updates = [];
        render();
        return;
      }
      state.unavailable = false;
      state.error = '';
      state.updates = res.updates || [];
      render();
    });
  }
  function loadReads(id) {
    return api.reads(user, id).then(function (res) {
      if (!res || !res.ok) {
        state.error = (res && res.error) || 'Could not load read tracking.';
        render();
        return;
      }
      state.reads[id] = res;
      render();
    });
  }

  document.getElementById('app').addEventListener('submit', function (ev) {
    if (!ev.target || ev.target.id !== 'update-form') return;
    ev.preventDefault();
    readForm();
    state.busy = true;
    state.flash = '';
    state.error = '';
    render();
    api.postUpdate(user, state.form).then(function (res) {
      state.busy = false;
      if (!res || !res.ok) {
        state.error = api.isSetupError(res) ? 'Updates unavailable' : ((res && res.error) || 'Could not post that update.');
        render();
        return;
      }
      state.flash = 'Update posted.';
      state.form = { title: '', message: '', store: 'Both', expires: api.defaultExpiry() };
      return refresh().then(function () {
        if (res.update && res.update.id) {
          state.openId = res.update.id;
          return loadReads(res.update.id);
        }
      });
    });
  });
  document.getElementById('app').addEventListener('click', function (ev) {
    var t = ev.target.closest('button');
    if (!t) return;
    var track = t.getAttribute('data-track');
    if (track) {
      if (state.openId === track) { state.openId = ''; render(); return; }
      state.openId = track;
      render();
      loadReads(track);
      return;
    }
    var archiveId = t.getAttribute('data-archive');
    if (archiveId) {
      api.archive(user, archiveId, false).then(function (res) {
        if (!res || !res.ok) { state.error = (res && res.error) || 'Could not archive that update.'; render(); return; }
        state.flash = 'Update archived.';
        if (state.openId === archiveId) state.openId = '';
        refresh();
      });
      return;
    }
    var deleteId = t.getAttribute('data-delete');
    if (deleteId) {
      api.archive(user, deleteId, true).then(function (res) {
        if (!res || !res.ok) { state.error = (res && res.error) || 'Could not delete that update.'; render(); return; }
        state.flash = 'Update deleted.';
        if (state.openId === deleteId) state.openId = '';
        refresh();
      });
    }
  });

  refresh();
})();
