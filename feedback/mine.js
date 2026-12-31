/* Cashier and Store Support My Feedback list. */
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
  function menuHref() { return demo() ? '../cashier-ops/?menu=performance&demo=1' : '../cashier-ops/?menu=performance'; }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }

  var session = loadSession();
  if (!session) { location.replace(homeHref()); return; }
  if (api.canManage(session.user)) { location.replace(demo() ? 'give.html?demo=1' : 'give.html'); return; }

  var user = session.user;
  var state = { items: [], unread: 0, error: '', flash: '', unavailable: false, busyId: '' };

  function header() {
    return '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">My Feedback</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(menuHref()) + '">← My Performance</a><a class="home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>';
  }
  function ratingLines(item) {
    return api.CATEGORIES.map(function (cat) {
      var row = (item.ratings && item.ratings[cat.id]) || {};
      if (!row.rating && !row.comment) return '';
      return '<p class="line"><b>' + h(cat.name) + '</b>' +
        (row.rating ? ' · ' + h(row.rating) : '') +
        (row.comment ? '<br><span class="muted">' + h(row.comment) + '</span>' : '') + '</p>';
    }).join('');
  }
  function card(item) {
    var related = item.relatedLabel || item.relatedId;
    return '<article class="card' + (item.unread ? ' unread' : '') + '" data-feedback="' + h(item.id) + '">' +
      '<div><b>' + h(item.managerName) + '</b> ' +
      (item.unread ? '<span class="badge unread">Unread</span>' : '<span class="badge ok">Acknowledged</span>') + '</div>' +
      '<p class="meta">' + h(api.formatWhen(item.created)) + (item.store ? ' · ' + h(item.store) : '') + '</p>' +
      (related ? '<p class="line">Related: ' + h(related) + '</p>' : '') +
      ratingLines(item) +
      (item.comment ? '<p class="line"><b>Overall comment</b><br>' + h(item.comment) + '</p>' : '') +
      (item.unread ? '<p><button class="btn" type="button" data-ack="' + h(item.id) + '"' + (state.busyId === item.id ? ' disabled' : '') + '>Acknowledge</button></p>' : '') +
      '</article>';
  }
  function render() {
    var body = state.unavailable
      ? '<p class="card">' + h(api.SETUP_MSG) + '</p>'
      : ((state.items || []).map(card).join('') || '<p class="card">No feedback yet.</p>');
    document.getElementById('app').innerHTML = header() +
      '<div class="wrap"><h1>My Feedback</h1>' +
      '<p class="muted">Notes managers left for you, newest first.' +
      (state.unread ? ' <span class="badge unread" id="unread-count">' + state.unread + ' unread</span>' : '') + '</p>' +
      (state.flash ? '<div class="flash">' + h(state.flash) + '</div>' : '') +
      (state.error ? '<div class="flash err" role="alert">' + h(state.error) + '</div>' : '') +
      body + '</div>';
  }
  function load() {
    api.mine(user).then(function (res) {
      state.unavailable = !!(res && res.unavailable);
      state.error = res && res.ok === false && !res.unavailable ? (res.error || 'Could not load feedback.') : '';
      state.items = (res && res.feedback) || [];
      state.unread = res && res.unread != null ? res.unread : state.items.filter(function (row) { return row.unread; }).length;
      render();
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var id = ev.target.getAttribute('data-ack');
    if (!id) return;
    state.busyId = id;
    render();
    api.ack(user, { id: id }).then(function (res) {
      state.busyId = '';
      if (!res || !res.ok) {
        state.error = (res && res.error) || 'Could not acknowledge that feedback.';
        render();
        return;
      }
      state.flash = 'Feedback acknowledged.';
      load();
    });
  });

  load();
})();
