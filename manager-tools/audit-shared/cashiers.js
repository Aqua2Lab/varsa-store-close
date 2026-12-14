/* Cashier scores for Varun and Sanchari. Uses the manager PIN. */
(function () {
  var ENV = window.AUDIT_ENV;
  var CL = window.AUDIT_CHECKLIST;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var pinKey = (ENV.storage || 'audit') + ':manager-pin';
  var state = {
    screen: 'pin', digits: '', pin: '', message: '', shake: false, retry: '',
    tab: 'daily', date: '', month: '', list: null, detail: null, zoom: ''
  };

  function $(id) { return document.getElementById(id); }

  function roleText(roles) {
    return (roles || []).map(function (role) { return role === 'current' || role === 'opening' ? 'Current' : 'Previous'; }).join(' + ');
  }

  function boot() {
    document.title = 'Cashier scores · ' + ENV.appName;
    $('brandName').textContent = ENV.appName;
    if (ENV.testMode) $('testBanner').hidden = false;
    var today = Fmt.ctParts(new Date()).date;
    state.date = today;
    state.month = today.slice(0, 7);
    AuditDB.open(ENV.storage).then(function () { return AuditSync.start(ENV); }).then(function () {
      AuditSync.warm();
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
      $('screen').addEventListener('click', onClick);
      $('screen').addEventListener('change', onChange);
      $('screen').addEventListener('error', function (event) {
        var img = event.target;
        if (!img || img.tagName !== 'IMG') return;
        var next = img.getAttribute('data-fallback');
        if (!next || img.getAttribute('data-fell') === '1') return;
        img.setAttribute('data-fell', '1');
        img.removeAttribute('data-fallback');
        img.src = next;
      }, true);
      var saved = sessionStorage.getItem(pinKey) || '';
      if (saved && AuditSync.getStatus().configured) {
        state.pin = saved;
        state.screen = 'skeleton';
        paint();
        loadList();
        return;
      }
      paint();
    });
  }

  function paint() {
    var html = state.screen === 'checking' ? waitHtml()
      : state.screen === 'skeleton' ? skeletonHtml()
      : state.screen === 'pin' ? pinHtml()
      : state.screen === 'detail' ? detailHtml()
      : state.tab === 'month' ? monthHtml()
      : dailyHtml();
    $('screen').innerHTML = html;
  }

  function waitHtml() {
    return '<div class="screen" data-screen="checking" style="align-items:center"><div class="lock">' + icon('lock') + '</div><div class="pin-title">Checking…</div><div class="spin" role="status" aria-label="Checking"></div></div>';
  }

  function skeletonHtml() {
    return '<div class="screen" data-screen="skeleton"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>';
  }

  function markPin() {
    var dots = document.querySelectorAll('#screen .dot');
    if (state.screen !== 'pin' || dots.length !== 6) return false;
    for (var i = 0; i < 6; i++) dots[i].className = 'dot' + (i < state.digits.length ? ' f' : '');
    var msg = document.querySelector('#screen .pin-msg');
    if (msg) msg.textContent = state.message || '';
    var go = document.querySelector('#screen [data-key="ok"]');
    if (go) go.className = state.digits.length >= 4 ? 'key go' : 'key go off';
    var pad = document.querySelector('#screen .pad');
    if (pad) pad.className = 'pad' + (state.shake ? ' shake' : '');
    return true;
  }

  function pinHtml() {
    if (!AuditSync.getStatus().configured) {
      return '<div class="screen" data-screen="pin"><div class="pin-title">Cashier scores</div><p class="muted">Not connected yet.</p></div>';
    }
    var pad = Fmt.pinPad(state.digits, icon('backspace'));
    return '<div class="screen" data-screen="pin" style="align-items:center"><div class="lock">' + icon('lock') + '</div>' +
      '<div class="pin-title">Cashier scores</div><p class="muted" style="text-align:center">Enter the management PIN</p><div class="dots">' + pad.dots + '</div>' +
      pinMessage() + '<div class="pad' + (state.shake ? ' shake' : '') + '">' + pad.keys + '</div>' +
      '<a class="back-link" href="review.html">‹ Back to review</a></div>';
  }

  function pinMessage() {
    if (state.retry) return '<button type="button" class="pin-msg" id="pinMsg" data-act="retry">Couldn\'t reach the server, tap to retry</button>';
    return '<p class="pin-msg" id="pinMsg">' + Fmt.esc(state.message) + '</p>';
  }

  function holdPin(res) {
    if (res && res.locked) {
      state.digits = '';
      state.pin = '';
      state.retry = '';
      state.shake = false;
      state.screen = 'pin';
      state.message = res.error || 'Too many tries. Please wait 10 minutes and try again.';
      paint();
      return true;
    }
    if (res && res.mustSetPin) {
      state.digits = '';
      state.pin = '';
      state.retry = '';
      state.shake = false;
      state.screen = 'pin';
      state.message = 'Set your PIN on the home screen first.';
      paint();
      return true;
    }
    return false;
  }

  function wrongPin() {
    state.pin = '';
    state.digits = '';
    state.retry = '';
    state.shake = true;
    state.message = 'That PIN is not right.';
    state.screen = 'pin';
    sessionStorage.removeItem(pinKey);
    paint();
  }

  function keepPin(which) {
    state.retry = which;
    state.shake = false;
    state.message = '';
    state.screen = 'pin';
    state.digits = state.pin || state.digits;
    paint();
  }

  function retryPin() {
    var which = state.retry;
    state.retry = '';
    state.message = '';
    state.screen = 'checking';
    paint();
    var pin = state.pin;
    setTimeout(function () {
      if (which === 'list') loadList();
      else authManager(pin);
    }, 0);
  }

  function authManager(pin) {
    AuditSync.read('checkAuth', { pin: pin }).then(function (res) {
      if (holdPin(res)) return;
      if (!res || !res.ok) {
        if (res && res.pin) wrongPin();
        else keepPin('auth');
        return;
      }
      sessionStorage.setItem(pinKey, pin);
      state.pin = pin;
      state.retry = '';
      state.screen = 'skeleton';
      paint();
      loadList();
    });
  }

  function loadList() {
    var params = { pin: state.pin };
    if (state.tab === 'month') {
      if (!/^\d{4}-\d{2}$/.test(state.month || '')) state.month = Fmt.ctParts(new Date()).date.slice(0, 7);
      params.month = state.month;
    } else params.date = state.date;
    return AuditSync.read('cashierScoresList', params).then(function (res) {
      if (holdPin(res)) return;
      if (!res || !res.ok) {
        if (res && res.pin) wrongPin();
        else keepPin('list');
        return;
      }
      state.list = res;
      state.screen = 'list';
      paint();
    });
  }

  function tabs() {
    return '<div class="tabs"><button type="button" data-act="tab" data-tab="daily"' + (state.tab === 'daily' ? ' class="on"' : '') + '>Daily</button>' +
      '<button type="button" data-act="tab" data-tab="month"' + (state.tab === 'month' ? ' class="on"' : '') + '>Monthly</button></div>';
  }

  function badge(score, band, label) {
    var color = band ? band.color : '#718096';
    var text = label || (score == null ? '–' : score + (band ? ' · ' + band.name : ''));
    return '<span class="pill" style="background:' + color + '22;color:' + color + '">' + Fmt.esc(text) + '</span>';
  }

  function dailyRows() {
    var list = state.list || { roster: [], shifts: [] };
    var names = (list.roster || []).slice();
    (list.shifts || []).forEach(function (row) {
      if (names.indexOf(row.name) === -1) names.push(row.name);
    });
    return names.map(function (name) {
      var shifts = (list.shifts || []).filter(function (row) { return row.name === name; });
      return { name: name, shifts: shifts };
    });
  }

  function dailyHtml() {
    var cards = dailyRows().map(function (person) {
      if (!person.shifts.length) {
        return '<div class="card" data-name="' + Fmt.esc(person.name) + '" style="padding:14px;margin-bottom:10px"><div class="row-between"><b>' + Fmt.esc(person.name) + '</b>' +
          '<span class="small" style="font-weight:800;color:#718096">No shift</span></div></div>';
      }
      return person.shifts.map(function (shift) {
        var pending = shift.status !== 'scored';
        var label = pending ? 'Review pending' : (shift.score == null ? '–' : '');
        return '<button class="card" type="button" data-act="open" data-name="' + Fmt.esc(person.name) + '" style="display:block;width:100%;text-align:left;padding:14px;margin-bottom:10px">' +
          '<div class="row-between"><b>' + Fmt.esc(person.name) + '</b>' +
          (pending ? '<span class="small" style="font-weight:800;color:#718096">Review pending</span>' : badge(shift.score, shift.band, label)) + '</div>' +
          '<div class="small muted" style="margin-top:4px">' + Fmt.esc(shift.store || '') + ' · ' + Fmt.esc(roleText(shift.roles)) + '</div></button>';
      }).join('');
    }).join('');
    return '<div class="screen" data-screen="daily"><h1 style="font-size:26px;margin:8px 0">Cashier scores</h1>' + tabs() +
      '<label class="field-lbl" for="scoreDate"><span>Date</span></label><input id="scoreDate" class="cmt" type="date" value="' + Fmt.esc(state.date) + '">' +
      cards + '<a class="back-link" href="review.html">‹ Back to review</a></div>';
  }

  function monthHtml() {
    var list = state.list || { cashiers: [] };
    var cards = (list.cashiers || []).map(function (person) {
      return '<button class="card" type="button" data-act="open" data-name="' + Fmt.esc(person.name) + '" style="display:block;width:100%;text-align:left;padding:14px;margin-bottom:10px">' +
        '<div class="row-between"><b>' + Fmt.esc(person.name) + '</b>' + badge(person.average, person.band) + '</div>' + spark(person.spark) + '</button>';
    }).join('');
    return '<div class="screen" data-screen="month"><h1 style="font-size:26px;margin:8px 0">Cashier scores</h1>' + tabs() +
      '<label class="field-lbl" for="scoreMonth"><span>Month</span></label><input id="scoreMonth" class="cmt" type="month" value="' + Fmt.esc(state.month) + '">' +
      cards + '<a class="back-link" href="review.html">‹ Back to review</a></div>';
  }

  function spark(points) {
    var html = '<div class="trend">';
    (points || []).forEach(function (point) {
      var band = Fmt.approvalBand(point.score);
      var height = point.score == null ? 4 : Math.max(6, Math.round(point.score / 100 * 28));
      html += '<div class="barcol"><span class="bar" style="height:' + height + 'px;background:' + (band ? band.color : '#718096') + '"></span><span class="day">' + Fmt.esc(Fmt.monthShort(point.month)) + '</span></div>';
    });
    return html + '</div>';
  }

  function openDetail(name) {
    return AuditSync.read('cashierScoreDetail', { pin: state.pin, name: name, month: state.month }).then(function (res) {
      if (!res || !res.ok) { state.message = 'Could not open that cashier.'; paint(); return; }
      state.detail = res;
      state.screen = 'detail';
      paint();
    });
  }

  function ring(score, band) {
    var color = band ? band.color : '#718096';
    var pct = score == null ? 0 : score;
    var circ = 2 * Math.PI * 46;
    var dash = (pct / 100) * circ;
    return '<div class="score-wrap"><svg class="ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="none" stroke="#e6ebf2" stroke-width="10"/>' +
      '<circle cx="60" cy="60" r="46" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="64" text-anchor="middle" font-size="28" font-weight="800" fill="' + color + '">' + (score == null ? '–' : score) + '</text></svg>' +
      '<div class="band-label" style="color:' + color + '">' + Fmt.esc(band ? band.name : '') + '</div></div>';
  }

  function detailHtml() {
    var detail = state.detail || { shifts: [], missed: [], counts: {} };
    var counts = detail.counts || {};
    var html = '<div class="screen" data-screen="detail" data-name="' + Fmt.esc(detail.name || '') + '"><button class="back-link" type="button" data-act="back">‹ Cashier scores</button>' +
      '<h1 style="font-size:24px;margin:8px 0">' + Fmt.esc(detail.name || '') + '</h1>' +
      ring(detail.average, detail.band) +
      '<div class="stats score-stats"><div class="stat" style="border-color:#48a36e"><b>' + (counts.great || 0) + '</b><span>Great</span></div>' +
      '<div class="stat" style="border-color:#e0a33a"><b>' + (counts.attention || 0) + '</b><span>Needs attention</span></div>' +
      '<div class="stat" style="border-color:#718096"><b>' + (counts.poor || 0) + '</b><span>Poor</span></div></div>' +
      '<div class="label">Recent shifts</div>';
    if (!(detail.shifts || []).length) html += '<div class="card" style="padding:14px">No finished shifts this month.</div>';
    (detail.shifts || []).forEach(function (shift, index) {
      html += '<div class="card" style="padding:12px;margin-bottom:8px" data-shift="' + index + '"><div class="row-between"><b>' + Fmt.esc(shift.store) + '</b>' + badge(shift.score, shift.band) + '</div>' +
        '<div class="small muted" style="margin-top:4px">' + Fmt.esc(Fmt.formatShort(shift.date)) + ' · ' + Fmt.esc(roleText(shift.roles)) + '</div>';
      (shift.lost || []).forEach(function (item) {
        html += '<div class="small" style="margin-top:4px">' + Fmt.esc(item.prompt) + ' · ' + Fmt.esc(Fmt.responsibleLabel(item.responsible)) + ' · ' + Fmt.esc(Fmt.pointsLostLabel(item.cost, item.critical)) + '</div>';
      });
      html += '<button class="back-link next" type="button" data-act="share" data-shift="' + index + '" style="text-align:left;padding-left:0">Share on WhatsApp</button></div>';
    });
    html += '<div class="label">Most missed</div>';
    if (!(detail.missed || []).length) html += '<div class="card" style="padding:14px">None this month.</div>';
    (detail.missed || []).forEach(function (item) {
      var photo = Fmt.photoSet([item.photo1, item.managerPhoto].filter(Boolean), item.prompt);
      html += '<div class="card" style="padding:12px;margin-bottom:8px"><b>' + Fmt.esc(item.prompt) + '</b> <span class="resp on">' + Fmt.esc(Fmt.responsibleLabel(item.responsible)) + '</span><div class="small muted" style="margin-top:4px">' +
        Fmt.esc(item.points + ' points · ' + item.times + ' times') + '</div>' +
        (item.reasons || item.details ? '<div class="small" style="margin-top:4px">' + Fmt.esc([item.reasons, item.details].filter(Boolean).join(' · ')) + '</div>' : '') +
        (photo ? '<div class="shots">' + photo + '</div>' : '<p class="no-photo">No photo taken</p>') + '</div>';
    });
    if (state.zoom) html += Fmt.zoomMarkup(state.zoom);
    return html + '</div>';
  }

  function shareShift(index) {
    var detail = state.detail;
    var shift = detail && detail.shifts && detail.shifts[index];
    if (!shift) return;
    var text = Fmt.cashierShareText({
      name: detail.name,
      store: shift.store,
      date: shift.date,
      score: shift.score,
      band: shift.band,
      ok: shift.ok,
      fixed: shift.fixed,
      notOk: shift.notOk,
      lost: shift.lost
    }, detail.average);
    if (navigator.share) navigator.share({ text: text }).catch(function () { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); });
    else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  function onClick(event) {
    var key = event.target.closest('[data-key]');
    if (key && state.screen === 'pin') {
      var keyName = key.getAttribute('data-key');
      var next = Fmt.pinEntry(state.digits, keyName);
      state.digits = next.digits;
      if (next.submit) {
        state.pin = state.digits;
        state.screen = 'checking';
        paint();
        var pin = state.pin;
        setTimeout(function () { authManager(pin); }, 0);
        return;
      }
      if (!markPin()) paint();
      return;
    }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var action = act.getAttribute('data-act');
    if (action === 'retry') { retryPin(); return; }
    if (action === 'tab') {
      state.tab = act.getAttribute('data-tab');
      state.screen = 'list';
      loadList();
      return;
    }
    if (action === 'open') {
      if (state.tab !== 'month') state.month = String(state.date || '').slice(0, 7);
      openDetail(act.getAttribute('data-name'));
      return;
    }
    if (action === 'back') { state.screen = 'list'; state.zoom = ''; loadList(); return; }
    if (action === 'share') { shareShift(Number(act.getAttribute('data-shift'))); return; }
    if (action === 'zoom') { state.zoom = act.getAttribute('data-src') || ''; paint(); return; }
    if (action === 'close-zoom') { state.zoom = ''; paint(); }
  }

  function onChange(event) {
    if (event.target.id === 'scoreDate') { state.date = event.target.value || state.date; loadList(); }
    if (event.target.id === 'scoreMonth') { state.month = event.target.value || state.month; loadList(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
