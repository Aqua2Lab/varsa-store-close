/* Cashier Audit read-only scores. A finished audit stays locked until a manager approval is finished. */
(function () {
  var ENV = window.AUDIT_ENV;
  var CL = window.AUDIT_CHECKLIST;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var pinKey = (ENV.storage || 'audit') + ':jonathan-pin';
  var state = {
    screen: 'pin', digits: '', pin: '', message: '', shake: false, retry: '',
    tab: 'daily', audits: [], month: '', detail: null, itemId: '', zoom: ''
  };

  function $(id) { return document.getElementById(id); }

  function boot() {
    document.title = 'My scores · ' + ENV.appName;
    $('brandName').textContent = ENV.appName;
    if (ENV.testMode) $('testBanner').hidden = false;
    state.month = Fmt.ctParts(new Date()).date.slice(0, 7);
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
        return openList();
      }
      paint();
    });
  }

  function paint() {
    var html = state.screen === 'checking' ? waitHtml()
      : state.screen === 'skeleton' ? skeletonHtml()
      : state.screen === 'pin' ? pinHtml()
      : state.screen === 'audit' ? auditHtml()
      : state.screen === 'item' ? itemHtml()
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
      return '<div class="screen" data-screen="pin"><div class="pin-title">My scores</div><p class="muted">Not connected yet.</p></div>';
    }
    var pad = Fmt.pinPad(state.digits, icon('backspace'));
    return '<div class="screen" data-screen="pin" style="align-items:center"><div class="lock">' + icon('lock') + '</div>' +
      '<div class="pin-title">My scores</div><p class="muted" style="text-align:center">Enter your PIN</p><div class="dots">' + pad.dots + '</div>' +
      pinMessage() + '<div class="pad' + (state.shake ? ' shake' : '') + '">' + pad.keys + '</div>' +
      '<a class="back-link" href="index.html">‹ Back to the audit</a></div>';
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
      if (which === 'list') openList();
      else authJonathan(pin);
    }, 0);
  }

  function authJonathan(pin) {
    AuditSync.read('myScoresAuth', { pin: pin }).then(function (res) {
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
      openList();
    });
  }

  function openList() {
    return AuditSync.read('myScoresList', { pin: state.pin }).then(function (res) {
      if (holdPin(res)) return;
      if (!res || !res.ok) {
        if (res && res.pin) wrongPin();
        else keepPin('list');
        return;
      }
      state.audits = res.audits || [];
      state.screen = 'list';
      state.message = '';
      sessionStorage.setItem(pinKey, state.pin);
      paint();
    });
  }

  function released() {
    return state.audits.filter(function (audit) { return audit.released; });
  }

  function decisionMap(audit) {
    var map = {};
    (audit.decisions || []).forEach(function (row) { map[row.itemId] = { decision: row.decision }; });
    return map;
  }

  function storePack(audit) {
    return Fmt.resolvedStoreScore(CL, audit, audit.answers || []);
  }

  function approvalPack(audit) {
    var items = (audit.answers || []).map(function (row) { return { id: row.itemId, prompt: row.prompt }; });
    return Fmt.resolvedApprovalScore(CL, audit.approval || {}, items, decisionMap(audit));
  }

  function tabs() {
    return '<div class="tabs"><button type="button" data-act="tab" data-tab="daily"' + (state.tab === 'daily' ? ' class="on"' : '') + '>Daily</button>' +
      '<button type="button" data-act="tab" data-tab="month"' + (state.tab === 'month' ? ' class="on"' : '') + '>Monthly</button></div>';
  }

  function ring(score, band, label) {
    var color = band ? band.color : Fmt.SCORE_GRAY;
    var pct = score == null ? 0 : score;
    var circ = 2 * Math.PI * 46;
    var dash = (pct / 100) * circ;
    return '<div class="score-wrap"><svg class="ring" viewBox="0 0 120 120" aria-label="' + Fmt.esc(label) + '"><circle cx="60" cy="60" r="46" fill="none" stroke="#e6ebf2" stroke-width="10"/>' +
      '<circle cx="60" cy="60" r="46" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="58" text-anchor="middle" font-size="28" font-weight="800" fill="' + color + '">' + (score == null ? '–' : score) + '</text>' +
      '<text x="60" y="76" text-anchor="middle" font-size="12" fill="#718096">' + Fmt.esc(label) + '</text></svg>' +
      '<div class="band-label" style="color:' + color + '">' + Fmt.esc(band ? band.name : '') + '</div></div>';
  }

  function dualTrend() {
    var html = '<div class="trend">';
    Fmt.recentDates(Fmt.ctParts(new Date()).date, 7).forEach(function (date) {
      var rows = released().filter(function (audit) { return Fmt.chicagoDay(audit.date) === date; });
      var store = Fmt.averageScore(rows.map(function (audit) { return storePack(audit).score; }));
      var approval = Fmt.averageScore(rows.map(function (audit) { return approvalPack(audit).score; }));
      var approvalBand = Fmt.approvalBand(approval);
      html += '<div class="barcol"><span class="barlab">' + (store == null ? '' : store) + '</span><span class="dual">' +
        '<i style="height:' + barHeight(store) + 'px;background:' + Fmt.SCORE_NAVY + '"></i>' +
        '<i style="height:' + barHeight(approval) + 'px;background:' + (approvalBand ? approvalBand.color : '#718096') + '"></i></span>' +
        '<span class="day">' + Fmt.esc(Fmt.weekdayShort(date)) + '</span></div>';
    });
    return html + '</div>';
  }

  function barHeight(score) {
    if (score == null) return 4;
    return Math.max(6, Math.round(Number(score) / 100 * 36));
  }

  function dailyHtml() {
    var cards = state.audits.map(function (audit) {
      var cashier = 'Cashier: ' + Fmt.cashierLabel(audit.cashier);
      if (!audit.released) {
        return '<div class="card lockcard" data-locked="1" data-id="' + Fmt.esc(audit.id) + '" style="padding:14px;margin-bottom:10px">' +
          '<div class="row-between"><b>' + Fmt.esc(audit.store) + '</b><span class="small muted">' + Fmt.esc(Fmt.formatShort(audit.date)) + '</span></div>' +
          '<div class="small muted" style="margin-top:4px">' + Fmt.esc(cashier) + '</div>' +
          '<div class="small" style="margin-top:8px;font-weight:800;color:#718096">Waiting for manager review</div></div>';
      }
      var store = storePack(audit);
      var approval = approvalPack(audit);
      return '<button class="card" type="button" data-act="open" data-id="' + Fmt.esc(audit.id) + '" style="display:block;width:100%;text-align:left;padding:14px;margin-bottom:10px">' +
        '<div class="row-between"><b>' + Fmt.esc(audit.store) + '</b><span class="small muted">' + Fmt.esc(Fmt.formatShort(audit.date)) + '</span></div>' +
        '<div class="small muted" style="margin-top:4px">' + Fmt.esc(Fmt.auditTimes(audit)) + '</div>' +
        '<div class="small muted">' + Fmt.esc(cashier) + '</div>' +
        scoreLine('Store score', store) + scoreLine('Approval score', approval) +
        '<div class="small" style="margin-top:6px;font-weight:800">Reviewed by ' + Fmt.esc(audit.approval.reviewer) + ', ' + Fmt.esc(Fmt.formatTime(audit.approval.finishedAt)) + '</div>' +
        '<div class="small" style="margin-top:8px;font-weight:800;color:#1f3a5f">View details</div></button>';
    }).join('');
    if (!state.audits.length) cards = '<div class="card" style="padding:14px">No audits yet.</div>';
    return '<div class="screen" data-screen="daily"><h1 style="font-size:26px;margin:8px 0">My scores</h1>' + tabs() + cards +
      '<div class="label">7-day trend</div><div class="small muted">Navy is the store score. The second bar is the approval score.</div>' + dualTrend() +
      '<a class="back-link" href="index.html">‹ Back to the audit</a></div>';
  }

  function scoreLine(label, pack) {
    var band = pack.band;
    var color = band ? band.color : Fmt.SCORE_GRAY;
    return '<div class="small" style="margin-top:6px;font-weight:800;color:' + color + '">' + Fmt.esc(label) + ' ' +
      (pack.score == null ? '–' : pack.score) + (band ? ' · ' + Fmt.esc(band.name) : '') + '</div>';
  }

  function monthAudits() {
    return released().filter(function (audit) { return Fmt.chicagoDay(audit.date).slice(0, 7) === state.month; });
  }

  function monthHtml() {
    var rows = monthAudits();
    var storeAvg = Fmt.averageScore(rows.map(function (audit) { return storePack(audit).score; }));
    var approvalAvg = Fmt.averageScore(rows.map(function (audit) { return approvalPack(audit).score; }));
    var html = '<div class="screen" data-screen="month" data-store-avg="' + (storeAvg == null ? '' : storeAvg) + '" data-approval-avg="' + (approvalAvg == null ? '' : approvalAvg) + '" data-reviewed="' + rows.length + '">' +
      '<h1 style="font-size:26px;margin:8px 0">My scores</h1>' + tabs() +
      '<label class="field-lbl" for="scoreMonth"><span>Month</span></label><input id="scoreMonth" class="cmt" type="month" value="' + Fmt.esc(state.month) + '">' +
      '<div class="pair-rings">' + ring(storeAvg, Fmt.approvalBand(storeAvg), 'Store') + ring(approvalAvg, Fmt.approvalBand(approvalAvg), 'Approval') + '</div>' +
      '<div class="stats score-stats"><div class="stat" style="border-color:#1f3a5f"><b style="color:#1f3a5f">' + rows.length + '</b><span>Reviewed</span></div></div>' +
      '<div class="label">Each day</div>' + monthBars(rows) +
      '<div class="label">Last 6 months</div>' + monthTrend() +
      '<div class="label">Most missed items</div>' + missedHtml(rows) +
      '<a class="back-link" href="index.html">‹ Back to the audit</a></div>';
    return html;
  }

  function monthBars(rows) {
    var html = '<div class="month-chart">';
    Fmt.monthDates(state.month).forEach(function (date) {
      var dayRows = rows.filter(function (audit) { return Fmt.chicagoDay(audit.date) === date; });
      var score = Fmt.averageScore(dayRows.map(function (audit) { return storePack(audit).score; }));
      var band = Fmt.approvalBand(score);
      var height = score == null ? 4 : Math.max(6, Math.round(score / 100 * 56));
      html += '<div class="barcol" title="' + Fmt.esc(date) + '"><span class="bar" style="height:' + height + 'px;background:' + (band ? band.color : '#718096') + '"></span></div>';
    });
    return html + '</div>';
  }

  function monthTrend() {
    var html = '<div class="trend">';
    Fmt.recentMonths(state.month, 6).forEach(function (ym) {
      var rows = released().filter(function (audit) { return Fmt.chicagoDay(audit.date).slice(0, 7) === ym; });
      var score = Fmt.averageScore(rows.map(function (audit) { return storePack(audit).score; }));
      var band = Fmt.approvalBand(score);
      var height = score == null ? 4 : Math.max(6, Math.round(score / 100 * 36));
      html += '<div class="barcol"><span class="barlab">' + (score == null ? '' : score) + '</span><span class="bar" style="height:' + height + 'px;background:' + (band ? band.color : '#718096') + '"></span><span class="day">' + Fmt.esc(Fmt.monthShort(ym)) + '</span></div>';
    });
    return html + '</div>';
  }

  function missedHtml(rows) {
    var missed = [];
    rows.forEach(function (audit) {
      storePack(audit).lost.forEach(function (row) {
        missed.push({ itemId: row.id, prompt: row.prompt, points: row.cost, notApproved: 0 });
      });
      (audit.decisions || []).forEach(function (row) {
        if (row.decision !== 'not_approved') return;
        var answer = (audit.answers || []).filter(function (item) { return item.itemId === row.itemId; })[0];
        missed.push({ itemId: row.itemId, prompt: answer ? answer.prompt : row.itemId, points: 0, notApproved: 1 });
      });
    });
    var top = Fmt.mostMissed(missed, 5);
    if (!top.length) return '<div class="card" style="padding:14px">None this month.</div>';
    return top.map(function (row) {
      return '<div class="card" style="padding:12px;margin-bottom:8px"><b>' + Fmt.esc(row.prompt) + '</b><div class="small muted" style="margin-top:4px">' +
        Fmt.esc(row.points + ' points lost · ' + row.notApproved + ' not approved') + '</div></div>';
    }).join('');
  }

  function openAudit(id) {
    var card = state.audits.filter(function (audit) { return audit.id === id; })[0];
    if (!card || !card.released) return;
    AuditSync.read('myScoresDetail', { pin: state.pin, auditId: id }).then(function (res) {
      if (!res || !res.ok) { state.message = res && res.locked ? 'Waiting for manager review' : 'Could not open that audit.'; paint(); return; }
      state.detail = res;
      state.screen = 'audit';
      paint();
    });
  }

  function auditHtml() {
    var detail = state.detail;
    var audit = detail.audit;
    var items = detail.items || [];
    var answers = items.map(function (item) { return { itemId: item.itemId, prompt: item.prompt, result: item.result }; });
    var decisions = {};
    items.forEach(function (item) { if (item.decision) decisions[item.itemId] = { decision: item.decision, reasons: reasonList(item.reasons), details: item.details || '' }; });
    var scoredAudit = Object.assign({}, audit, { answers: answers, decisions: items.map(function (item) { return { itemId: item.itemId, decision: item.decision }; }), approval: detail.approval });
    var store = storePack(scoredAudit);
    var approval = Fmt.resolvedApprovalScore(CL, detail.approval, answers.map(function (row) { return { id: row.itemId, prompt: row.prompt }; }), decisions);
    var ok = 0, notOk = 0, fixed = 0, declined = 0;
    items.forEach(function (item) {
      if (item.result === 'not_ok') notOk += 1;
      else if (item.result === 'fixed') fixed += 1;
      else if (item.result) ok += 1;
      if (item.decision === 'not_approved') declined += 1;
    });
    var html = '<div class="screen" data-screen="audit" data-id="' + Fmt.esc(audit.id) + '"><button class="back-link" type="button" data-act="back-list">‹ My scores</button>' +
      '<h1 style="font-size:24px;margin:8px 0">' + Fmt.esc(audit.store) + '</h1>' +
      '<div class="small muted">' + Fmt.esc(Fmt.formatDay(audit.date) + (Fmt.auditTimes(audit) ? ' · ' + Fmt.auditTimes(audit) : '')) + '</div>' +
      '<div class="small" style="font-weight:800;margin-top:4px">Previous shift: ' + Fmt.esc(Fmt.cashierLabel(audit.cashier)) + ' · Current: ' + Fmt.esc(Fmt.cashierLabel(audit.openingCashier)) + '</div>' +
      '<div class="pair-rings">' + ring(store.score, store.band, 'Store') + ring(approval.score, approval.band, 'Approval') + '</div>' +
      '<div class="stats score-stats"><div class="stat" style="border-color:#48a36e"><b>' + ok + '</b><span>OK</span></div>' +
      '<div class="stat" style="border-color:#e0a33a"><b>' + notOk + '</b><span>Not OK</span></div>' +
      '<div class="stat" style="border-color:#1f3a5f"><b>' + fixed + '</b><span>Fixed</span></div>' +
      '<div class="stat" style="border-color:#718096"><b>' + declined + '</b><span>Not approved</span></div></div>' +
      '<div class="small" style="margin-top:8px;font-weight:800">Reviewed by ' + Fmt.esc(detail.approval.reviewer) + ', ' + Fmt.esc(Fmt.formatTime(detail.approval.finishedAt)) + '</div>' +
      '<div class="label">Points lost</div>';
    if (!store.lost.length) html += '<div class="card" style="padding:14px">Nothing lost.</div>';
    store.lost.forEach(function (row) {
      var answer = items.filter(function (item) { return item.itemId === row.id; })[0];
      html += '<button class="lost" type="button" data-act="item" data-id="' + Fmt.esc(row.id) + '"><span class="t">' +
        Fmt.esc(row.prompt) + '<span class="n">' + Fmt.esc(Fmt.resultLabel(answer && answer.result)) + '</span></span><span class="cost">' +
        Fmt.esc(Fmt.pointsLostLabel(row.cost, row.critical)) + '</span></button>';
    });
    html += '<div class="label">Not approved by manager</div>';
    var declinedRows = items.filter(function (item) { return item.decision === 'not_approved'; });
    if (!declinedRows.length) html += '<div class="card" style="padding:14px">None.</div>';
    declinedRows.forEach(function (item) {
      html += '<button class="card" type="button" data-act="item" data-id="' + Fmt.esc(item.itemId) + '" style="display:block;width:100%;text-align:left;padding:12px;margin-bottom:8px"><b>' +
        Fmt.esc(item.prompt) + '</b><div style="margin-top:6px">' + reasonChips(item.reasons) + '</div>' +
        (item.details ? '<div class="small muted" style="margin-top:4px">' + Fmt.esc(item.details) + '</div>' : '') + '</button>';
    });
    return html + '</div>';
  }

  function reasonList(value) {
    if (!value) return [];
    if (Object.prototype.toString.call(value) === '[object Array]') return value;
    return String(value).split(' | ').filter(Boolean);
  }

  function reasonChips(value) {
    return reasonList(value).map(function (reason) { return '<span class="reason">' + Fmt.esc(reason) + '</span>'; }).join('');
  }

  function currentItem() {
    var items = (state.detail && state.detail.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i].itemId === state.itemId) return items[i];
    return null;
  }

  function itemHtml() {
    var item = currentItem();
    var detail = state.detail;
    if (!item || !detail) return '<div class="screen" data-screen="item"><button class="back-link" type="button" data-act="back-audit">‹ Audit</button></div>';
    var yours = Fmt.photoSet([item.photo1, item.photo2], 'Your photo');
    var manager = item.managerPhoto ? Fmt.photoSet([item.managerPhoto], 'Manager photo') : '';
    var html = '<div class="screen" data-screen="item" data-item="' + Fmt.esc(item.itemId) + '"><button class="back-link" type="button" data-act="back-audit">‹ Audit</button>' +
      '<h1 style="font-size:22px;margin:8px 0">' + Fmt.esc(item.prompt) + '</h1>' +
      '<div class="small muted">' + Fmt.esc(Fmt.resultLabel(item.result) || item.result) + ' · ' + Fmt.esc(Fmt.formatTime(item.updatedAt)) + '</div>' +
      (item.note ? '<div class="card" style="padding:12px;margin-top:8px">' + Fmt.esc(item.note) + '</div>' : '') +
      '<div class="pair" style="align-items:flex-start"><div style="flex:1"><div class="small" style="font-weight:800">Your photo</div>' +
      (yours ? '<div class="shots">' + yours + '</div>' : '<p class="no-photo">No photo taken</p>') + '</div><div style="flex:1"><div class="small" style="font-weight:800">Manager photo</div>' +
      (manager ? '<div class="shots">' + manager + '</div>' : '<p class="no-photo">No photo taken</p>') + '</div></div>' +
      '<div style="margin-top:10px">' + reasonChips(item.reasons) + '</div>' +
      (item.details ? '<div class="card" style="padding:12px;margin-top:8px">' + Fmt.esc(item.details) + '</div>' : '') +
      '<div class="small" style="margin-top:8px;font-weight:800">Reviewed by ' + Fmt.esc(detail.approval.reviewer) + ', ' + Fmt.esc(Fmt.formatTime(detail.approval.finishedAt)) + '</div>';
    if (item.ackedAt) html += '<div class="small" style="margin-top:12px;font-weight:800;color:#2E7D4F" data-seen="1">Seen</div>';
    else html += '<button class="btn navy" type="button" data-act="ack" style="margin-top:14px">Got it</button>';
    if (state.zoom) html += Fmt.zoomMarkup(state.zoom);
    return html + '</div>';
  }

  function ack(item) {
    var at = new Date().toISOString();
    item.ackedAt = at;
    paint();
    AuditSync.enqueue({
      dedupeKey: 'ack:' + state.detail.audit.id + ':' + item.itemId,
      kind: 'answer',
      payload: {
        action: 'myScoresAck',
        pin: state.pin,
        auditId: state.detail.audit.id,
        itemId: item.itemId,
        ackedAt: at,
        updatedAt: at
      }
    });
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
        setTimeout(function () { authJonathan(pin); }, 0);
        return;
      }
      if (!markPin()) paint();
      return;
    }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var action = act.getAttribute('data-act');
    if (action === 'retry') { retryPin(); return; }
    if (action === 'tab') { state.tab = act.getAttribute('data-tab'); state.screen = 'list'; paint(); return; }
    if (action === 'open') { openAudit(act.getAttribute('data-id')); return; }
    if (action === 'item') { state.itemId = act.getAttribute('data-id'); state.screen = 'item'; paint(); return; }
    if (action === 'back-list') { state.screen = 'list'; state.detail = null; paint(); return; }
    if (action === 'back-audit') { state.screen = 'audit'; state.zoom = ''; paint(); return; }
    if (action === 'zoom') { state.zoom = act.getAttribute('data-src') || ''; paint(); return; }
    if (action === 'close-zoom') { state.zoom = ''; paint(); return; }
    if (action === 'ack') { var item = currentItem(); if (item && !item.ackedAt) ack(item); }
  }

  function onChange(event) {
    if (event.target.id !== 'scoreMonth') return;
    state.month = event.target.value || state.month;
    paint();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
