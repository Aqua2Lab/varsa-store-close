/* 2 PM review. The walkthrough pages do not link here. The PIN is checked by the backend. */
(function () {
  var ENV = window.AUDIT_ENV;
  var CL = window.AUDIT_CHECKLIST;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var pinKey = (ENV.storage || 'audit') + ':review-pin';
  var state = {
    screen: 'pin',
    digits: '',
    pin: '',
    date: '',
    audits: [],
    answers: [],
    review: [],
    store: '',
    carryOn: true,
    message: '',
    lockedUntil: 0,
    fails: 0,
    retry: '',
    zoom: '',
    queueOpen: false
  };
  var commentTimer = null;

  function $(id) { return document.getElementById(id); }

  function numberFor(entry) {
    var id = entry && entry.itemId;
    if (!id) return 0;
    var items = Fmt.visibleItems(CL, state.store || (CL.stores[0] && CL.stores[0].name), Fmt.ctParts(state.date || new Date()).weekday);
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return i + 1;
    return 0;
  }

  function statusNow() {
    var st = AuditSync.getStatus();
    var nums = [];
    (st.queue || []).forEach(function (entry) {
      var n = numberFor(entry);
      if (n && nums.indexOf(n) === -1) nums.push(n);
    });
    st.itemNumbers = nums;
    return st;
  }

  function paintQueue(st) {
    var host = document.getElementById('queueHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'queueHost';
      document.querySelector('.app').appendChild(host);
    }
    if (!state.queueOpen || !(st.pending || st.failed)) {
      host.innerHTML = '';
      if (!(st.pending || st.failed)) state.queueOpen = false;
      return;
    }
    host.innerHTML = Fmt.queueSheet(Fmt.queueLines(st.queue, numberFor));
  }

  function chrome() {
    var st = statusNow();
    var chip = Fmt.chipText(st, 'review');
    var el = $('saveChip');
    el.hidden = state.screen === 'pin' || (chip.tone === 'ok' && !st.pending);
    el.className = 'save' + (chip.tone === 'wait' ? ' wait' : '') + (st.pending ? ' tap' : '');
    el.innerHTML = icon('cloud') + ' ' + Fmt.esc(chip.text);
    var banner = $('offlineBanner');
    var text = Fmt.offlineBanner(st);
    banner.hidden = !text;
    banner.textContent = text || '';
    paintQueue(st);
  }

  function paint() {
    chrome();
    var html = state.screen === 'checking' ? waitHtml() : state.screen === 'skeleton' ? skeletonHtml() : state.screen === 'board' ? boardHtml() : pinHtml();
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
    var st = AuditSync.getStatus();
    if (!st.configured) {
      return '<div class="screen" data-screen="pin" style="align-items:center;text-align:center">' +
        '<div class="lock">' + icon('lock') + '</div><div class="pin-title">Manager review</div>' +
        '<p class="muted" style="margin-top:10px">Not connected yet. Review opens once the sheet is connected.</p>' +
        '<div class="stack-bottom"><a class="back-link" href="index.html">‹ Back to audit</a></div></div>';
    }
    var pad = Fmt.pinPad(state.digits, icon('backspace'));
    return '<div class="screen" data-screen="pin" style="align-items:center"><div class="lock">' + icon('lock') + '</div>' +
      '<div class="pin-title">Manager review</div><div class="muted" style="font-size:15px;margin-top:6px;text-align:center">Enter your PIN to review<br>today\'s audits</div>' +
      '<div class="dots">' + pad.dots + '</div>' + pinMessage() +
      '<div class="pad' + (state.shake ? ' shake' : '') + '" id="pad">' + pad.keys + '</div>' +
      '<div class="stack-bottom"><a class="back-link" href="index.html">‹ Back to audit</a></div></div>';
  }

  function pinMessage() {
    if (state.retry) return '<button type="button" class="pin-msg" id="pinMsg" data-act="retry">Couldn\'t reach the server, tap to retry</button>';
    return '<p class="pin-msg" id="pinMsg">' + Fmt.esc(state.message) + '</p>';
  }

  function holdPin(res) {
    if (res && res.locked) {
      state.fails = 0;
      state.lockedUntil = 0;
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
    state.fails += 1;
    state.digits = '';
    state.pin = '';
    state.retry = '';
    state.shake = true;
    state.screen = 'pin';
    sessionStorage.removeItem(pinKey);
    state.message = state.fails >= 5 ? 'Wait a minute, then try again.' : 'That PIN is not right.';
    if (state.fails >= 5) state.lockedUntil = Date.now() + 60000;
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
      if (which === 'list') loadReview();
      else authReview(pin);
    }, 0);
  }

  function auditsFor(store) {
    return state.audits.filter(function (a) { return a.store === store; }).sort(function (a, b) {
      return (a.startedAt || '') < (b.startedAt || '') ? 1 : -1;
    });
  }

  function finished(audit) {
    return !!(audit && (audit.status === 'complete' || audit.finishedAt));
  }

  function featured(store) {
    var list = auditsFor(store);
    var done = list.filter(finished);
    return done[0] || list[0] || null;
  }

  function alsoOpen(store, main) {
    if (!main) return false;
    return auditsFor(store).some(function (audit) { return audit.id !== main.id && !finished(audit); });
  }

  function answersFor(auditId) {
    var map = {};
    var items = [];
    (state.historyAnswers || []).concat(state.answers || []).forEach(function (answer) {
      if (!answer || answer.auditId !== auditId || map[answer.itemId]) return;
      map[answer.itemId] = answer;
      items.push({ id: answer.itemId, prompt: answer.prompt || answer.itemId, sectionTitle: answer.section || '', sectionNumber: 0 });
    });
    return { items: items, map: map };
  }

  function auditScore(audit) {
    if (!audit) return { score: null, band: null, soFar: true, late: false };
    if (finished(audit) && audit.score !== '' && audit.score != null && !isNaN(Number(audit.score))) {
      var stored = Number(audit.score);
      return { score: stored, band: Fmt.scoreBand(stored), soFar: false, late: false };
    }
    var pack = answersFor(audit.id);
    return Fmt.scoreAudit(CL, pack.items, pack.map, audit);
  }

  function dayScore(store, date) {
    var list = (state.historyAudits || []).filter(function (audit) {
      return audit.store === store && Fmt.chicagoDay(audit.date) === date;
    }).sort(function (a, b) { return (a.startedAt || '') < (b.startedAt || '') ? 1 : -1; });
    var audit = list.filter(finished)[0] || list[0];
    if (!audit) return null;
    return auditScore(audit).score;
  }

  function trendHtml(store) {
    var html = '<div class="trend" aria-label="Scores for the last 7 days">';
    Fmt.recentDates(state.date, 7).forEach(function (date) {
      var score = dayScore(store, date);
      var band = Fmt.scoreBand(score);
      var color = band ? band.color : Fmt.SCORE_GRAY;
      var height = score == null ? 4 : Math.max(6, Math.round((score / 100) * 36));
      html += '<div class="barcol"><span class="barlab">' + (score == null ? '' : score) + '</span>' +
        '<span class="bar" style="height:' + height + 'px;background:' + color + '"></span>' +
        '<span class="day">' + Fmt.esc(Fmt.weekdayShort(date)) + '</span></div>';
    });
    return html + '</div>';
  }

  function reviewFor(auditId, itemId) {
    var hits = state.review.filter(function (r) { return r.auditId === auditId && r.itemId === itemId; });
    hits.sort(function (a, b) { return (a.updatedAt || '') < (b.updatedAt || '') ? 1 : -1; });
    return hits[0] || null;
  }

  function problems(audit) {
    if (!audit) return [];
    return state.answers.filter(function (a) {
      return a.auditId === audit.id && (a.result === 'not_ok' || a.result === 'fixed' || a.tempFlag);
    }).sort(function (a, b) {
      var ar = a.result === 'fixed' ? 1 : 0;
      var br = b.result === 'fixed' ? 1 : 0;
      return ar - br;
    });
  }

  function side(who, result, note, photos) {
    var list = Object.prototype.toString.call(photos) === '[object Array]' ? photos : (photos ? [photos] : []);
    var shots = Fmt.photoSet(list, who + ' photo');
    return '<div style="flex:1"><div class="small" style="font-weight:800">' + Fmt.esc(who) + ' · ' + Fmt.esc(Fmt.resultLabel(result)) + '</div>' +
      (shots ? '<div class="shots">' + shots + '</div>' : '<p class="no-photo">No photo taken</p>') +
      (note ? '<div class="small muted" style="margin-top:4px">' + Fmt.esc(note) + '</div>' : '') + '</div>';
  }

  function thumbHtml(url) {
    var view = Fmt.photoView(url);
    if (!view) return '';
    return '<img alt="" src="' + Fmt.esc(view.src) + '"' + (view.fallback ? ' data-fallback="' + Fmt.esc(view.fallback) + '"' : '') + '>';
  }

  function statusLine(audit) {
    if (!audit) return 'No audit yet';
    var times = Fmt.auditTimes(audit);
    if (audit.status === 'complete' || audit.finishedAt) return 'Done · ' + times;
    var where = audit.currentItem ? audit.currentItem : ((audit.answered || 0) + ' of ' + (audit.total || 0));
    return 'In progress · ' + times + ' · ' + where;
  }

  function card(storeName) {
    var audit = featured(storeName);
    var on = state.store === storeName ? ' on' : '';
    var scored = audit ? auditScore(audit) : null;
    var band = scored && scored.band;
    var html = '<div class="scard' + on + '" data-store="' + Fmt.esc(storeName) + '"><div class="row-between"><h3>' + Fmt.esc(storeName) + '</h3>' +
      (band ? '<span class="pill" style="background:' + band.color + '22;color:' + band.color + '">' + Fmt.esc(band.name) + '</span>' : '') + '</div>';
    if (!audit) {
      html += '<div style="margin-top:7px"><span class="pill prog">Not started</span></div>';
    } else {
      html += '<div class="big-score" style="color:' + (band ? band.color : Fmt.SCORE_GRAY) + '">' + (scored.score == null ? '–' : scored.score) + '</div>';
      if (scored.soFar) html += '<div class="small" style="color:' + Fmt.SCORE_GRAY + ';font-weight:700">so far</div>';
      html += '<div class="small muted" style="margin-top:2px">' + (audit.ok || 0) + ' OK · ' + (audit.fixed || 0) + ' fixed · ' + (audit.issues || 0) + ' not OK</div>';
      html += '<div class="small muted" style="margin-top:2px">Previous shift: ' + Fmt.esc(Fmt.cashierLabel(audit.cashier)) + ' · Current: ' + Fmt.esc(Fmt.cashierLabel(audit.openingCashier)) + '</div>';
      auditsFor(storeName).forEach(function (row) {
        var times = Fmt.auditTimes(row);
        html += '<div class="small" style="margin-top:6px;font-weight:700">' + (finished(row) ? icon('check') + ' ' : '') + Fmt.esc(times || 'In progress') + '</div>';
      });
      if (alsoOpen(storeName, audit)) html += '<div class="small" style="margin-top:4px;color:#8A5A00;font-weight:700">Also in progress</div>';
    }
    var approval = approvalOn(storeName, state.date);
    if (approval) {
      var label = approval.status === 'complete' || approval.finishedAt
        ? 'Approval ' + (approval.score === '' || approval.score == null ? '–' : approval.score) + ' · ' + String(approval.reviewer || '').split(' ')[0]
        : 'In review';
      var tone = approval.score === '' || approval.score == null ? null : Fmt.approvalBand(Number(approval.score));
      html += '<div class="small" style="margin-top:6px;font-weight:800;color:' + (tone ? tone.color : Fmt.SCORE_GRAY) + '">' + Fmt.esc(label) + '</div>';
    } else if (audit) {
      html += '<div class="small" style="margin-top:6px;color:' + Fmt.SCORE_GRAY + '">Not reviewed</div>';
    }
    html += trendHtml(storeName);
    return html + '</div>';
  }

  function approvalOn(store, date) {
    var list = (state.approvals || []).filter(function (row) {
      return row.store === store && Fmt.chicagoDay(row.date) === Fmt.chicagoDay(date);
    });
    var done = list.filter(function (row) { return row.status === 'complete' || row.finishedAt; });
    return done[0] || list[0] || null;
  }

  function notApprovedFor(approval) {
    if (!approval) return [];
    return (state.approvalItems || []).filter(function (row) {
      return row.approvalId === approval.id && row.decision === 'not_approved';
    });
  }

  function boardHtml() {
    var audit = featured(state.store);
    var rows = problems(audit);
    var html = '<div class="screen" data-screen="review"><div class="review-head row-between"><div><h1>Review · 2 PM meeting</h1>' +
      '<div class="small muted">' + Fmt.esc(Fmt.formatShort(state.date) + ' · ' + CL.auditor.greetingName + "'s audits") + '</div></div>' +
      '<div class="row-between" style="gap:8px"><label class="round-ic datebtn" aria-label="Pick a date">' + icon('calendar') +
      '<input id="reviewDate" type="date" value="' + Fmt.esc(state.date) + '" style="position:absolute;opacity:0;width:36px;height:36px"></label>' +
      '<div class="avatar">' + Fmt.esc(CL.reviewer.short) + '</div></div></div>' +
      '<div class="cards-2" style="margin-top:8px">' + CL.stores.map(function (s) { return card(s.name); }).join('') + '</div>' +
      '<div class="row-between" style="margin:14px 2px 8px"><div class="label" style="margin:0">Problems first · ' + Fmt.esc(state.store.replace('Thomasville ', '')) + '</div>' +
      '<div class="small muted">' + rows.length + ' items</div></div>';
    if (!audit) html += '<div class="card" style="padding:14px">No audit for this store on this date.</div>';
    else if (!rows.length) html += '<div class="card" style="padding:14px">No problems on this audit.</div>';
    var storeApproval = approvalOn(state.store, state.date);
    var declined = notApprovedFor(storeApproval);
    if (declined.length) {
      html += '<div class="label">Not approved · ' + Fmt.esc(storeApproval.reviewer || '') + '</div>';
      declined.forEach(function (row) {
        var jon = null;
        (state.answers || []).forEach(function (answer) {
          if (answer.auditId === row.auditId && answer.itemId === row.itemId) jon = answer;
        });
        html += '<article class="prob"><b>' + Fmt.esc((jon && jon.prompt) || row.itemId) + '</b><div class="small muted" style="margin-top:4px">' +
          Fmt.esc(row.reasons || '') + (row.details ? ' · ' + Fmt.esc(row.details) : '') + '</div><div class="pair">' +
          side('Jonathan', jon && jon.result, jon && jon.note, jon ? [jon.photo1, jon.photo2] : []) +
          side('Manager', 'not_ok', row.details, [row.photo]) + '</div></article>';
      });
    }
    rows.forEach(function (answer) {
      var action = reviewFor(audit.id, answer.itemId);
      var thumb = thumbHtml(answer.photo1 || answer.photo2 || '');
      var shots = Fmt.photoSet([answer.photo1, answer.photo2], "Jonathan's photo");
      var note = answer.note || '';
      if (answer.tempF !== '' && answer.tempF != null) note = (note ? note + ' · ' : '') + answer.tempF + '°F';
      html += '<article class="prob" data-item="' + Fmt.esc(answer.itemId) + '"><div class="top"><div class="th">' +
        thumb + '</div><div style="flex:1"><div class="row-between"><div style="font-size:14px;font-weight:800;line-height:1.25">' +
        Fmt.esc(answer.prompt || answer.itemId) + '</div><span class="badge' + (answer.result === 'fixed' ? ' fixed' : answer.result === 'photo' ? ' photo' : '') + '">' +
        Fmt.esc(Fmt.resultLabel(answer.tempFlag && answer.result !== 'fixed' ? 'not_ok' : answer.result)) + '</span></div>' +
        '<div class="small muted" style="margin-top:3px">' + Fmt.esc(CL.auditor.greetingName) + ': “' + Fmt.esc(note) + '”</div>' +
        '<span class="resp on">' + Fmt.esc(Fmt.responsibleLabel(Fmt.responsibleValue(CL, answer))) + '</span></div></div>' +
        (shots ? '<div class="shots">' + shots + '</div>' : '') +
        '<div class="acts">' + actBtn('resolved', 'Resolved', action) + actBtn('follow_up', 'Follow up', action) + actBtn('assigned', 'Assign', action) + '</div>' +
        (action && action.actionName === 'assigned' ? assignSelect(action) : '') +
        '<input class="cmt" data-comment="' + Fmt.esc(answer.itemId) + '" placeholder="Add a comment…" value="' + Fmt.esc(action && action.comment || '') + '"></article>';
    });
    html += '<div class="stack-bottom"><button class="card toggle-row" type="button" data-act="carry"><div><div style="font-size:14px;font-weight:800">Carry over to tomorrow</div>' +
      '<div style="font-size:12px;color:#6B7887">Follow-up items show on the next audit</div></div><span class="toggle' + (state.carryOn ? ' on' : '') + '"><i></i></span></button>' +
      '<a class="btn outline" style="margin-top:9px" href="check.html">Manager approval</a>' +
      '<a class="btn outline" style="margin-top:9px" href="cashiers.html">Cashier scores</a>' +
      '<button class="btn navy" style="height:48px;font-size:16px;margin-top:9px" type="button" data-act="meeting">Meeting summary</button></div></div>';
    if (state.zoom) html += Fmt.zoomMarkup(state.zoom);
    return html;
  }

  function actBtn(name, label, action) {
    var on = action && action.actionName === name;
    var cls = name === 'resolved' ? 'on-ok' : name === 'follow_up' ? 'on-fu' : 'on-as';
    return '<button class="act' + (on ? ' ' + cls : '') + '" type="button" data-act="' + name + '">' +
      (name === 'resolved' && on ? icon('check') : '') + Fmt.esc(label) + '</button>';
  }

  function assignSelect(action) {
    var html = '<select class="assign" data-assign="1">';
    html += '<option value="">Assign to…</option>';
    CL.assignees.forEach(function (name) {
      html += '<option' + (action.assignee === name ? ' selected' : '') + '>' + Fmt.esc(name) + '</option>';
    });
    return html + '</select>';
  }

  function press(key) {
    if (state.screen === 'checking' || Date.now() < state.lockedUntil) return;
    var wasRetry = !!state.retry;
    state.retry = '';
    var next = Fmt.pinEntry(state.digits, key);
    state.digits = next.digits;
    state.shake = false;
    state.message = '';
    if (next.submit) {
      state.pin = state.digits;
      state.screen = 'checking';
      paint();
      var pin = state.pin;
      setTimeout(function () { authReview(pin); }, 0);
      return;
    }
    if (wasRetry || !markPin()) paint();
  }

  function authReview(pin) {
    AuditSync.read('reviewAuth', { pin: pin }).then(function (res) {
      if (holdPin(res)) return;
      if (!res || !res.ok) {
        if (res && res.pin) wrongPin();
        else keepPin('auth');
        return;
      }
      sessionStorage.setItem(pinKey, pin);
      state.screen = 'skeleton';
      paint();
      loadReview();
    });
  }

  function loadReview() {
    AuditSync.read('reviewList', { pin: state.pin, date: state.date }).then(function (res) {
      if (holdPin(res)) return;
      if (!res || !res.ok) {
        if (res && res.pin) wrongPin();
        else keepPin('list');
        return;
      }
      applyList(res);
      state.screen = 'board';
      paint();
    });
  }

  function checkPin(value) {
    state.pin = value;
    state.screen = 'skeleton';
    paint();
    loadReview();
  }

  function applyList(res) {
    state.audits = res.audits || [];
    state.answers = (res.answers || []).map(function (a) {
      if (typeof a.pumps === 'string') a.pumps = a.pumps ? a.pumps.split(',').map(function (n) { return n.trim(); }) : [];
      if (typeof a.doors === 'string') a.doors = a.doors ? a.doors.split(',').map(function (n) { return n.trim(); }) : [];
      return a;
    });
    state.review = res.review || [];
    state.historyAudits = (res.history && res.history.audits) || res.audits || [];
    state.historyAnswers = (res.history && res.history.answers) || res.answers || [];
    state.approvals = (res.approvals && res.approvals.approvals) || [];
    state.approvalItems = (res.approvals && res.approvals.items) || [];
    if (!state.store || !CL.stores.some(function (s) { return s.name === state.store; })) {
      var outrun = state.audits.some(function (a) { return a.store === 'Thomasville OutRun'; });
      var withWork = CL.stores.filter(function (s) { return latestWould(s.name); })[0];
      state.store = outrun ? 'Thomasville OutRun' : ((withWork && withWork.name) || CL.stores[0].name);
    }
  }

  function latestWould(store) {
    return state.audits.some(function (a) { return a.store === store; });
  }

  function loadDate() {
    if (!state.pin) return;
    AuditSync.read('reviewList', { pin: state.pin, date: state.date }).then(function (res) {
      if (res && res.ok) applyList(res);
      paint();
    });
  }

  function currentAudit() { return featured(state.store); }

  function saveReview(itemId, patch) {
    var audit = currentAudit();
    if (!audit) return;
    var prev = reviewFor(audit.id, itemId) || {};
    var row = {
      auditId: audit.id,
      itemId: itemId,
      store: audit.store,
      date: audit.date,
      actionName: patch.actionName != null ? patch.actionName : (prev.actionName || ''),
      assignee: patch.assignee != null ? patch.assignee : (prev.assignee || ''),
      comment: patch.comment != null ? patch.comment : (prev.comment || ''),
      updatedAt: new Date().toISOString()
    };
    row.carryOver = (row.actionName === 'follow_up' || row.actionName === 'assigned') && state.carryOn ? 'yes' : 'no';
    state.review = state.review.filter(function (r) { return !(r.auditId === row.auditId && r.itemId === row.itemId); });
    state.review.push(row);
    AuditSync.enqueue({
      dedupeKey: 'review:' + row.auditId + ':' + row.itemId,
      kind: 'review',
      payload: {
        action: 'review',
        pin: state.pin,
        auditId: row.auditId,
        itemId: row.itemId,
        store: row.store,
        date: row.date,
        actionName: row.actionName,
        assignee: row.assignee,
        comment: row.comment,
        carryOver: row.carryOver === 'yes',
        updatedAt: row.updatedAt
      }
    });
  }

  function meeting() {
    var blocks = CL.stores.map(function (store) {
      var audit = featured(store.name);
      var issues = audit ? problems(audit).map(function (answer) {
        var action = reviewFor(audit.id, answer.itemId);
        var review = '';
        if (action && action.actionName) {
          var name = action.actionName === 'follow_up' ? 'Follow up' : action.actionName === 'assigned' ? 'Assign' : 'Resolved';
          review = name + (action.assignee ? ' ' + action.assignee : '') + (action.comment ? ' — ' + action.comment : '');
        }
        return {
          prompt: answer.prompt || answer.itemId,
          result: answer.tempFlag && answer.result !== 'fixed' ? 'not_ok' : answer.result,
          note: answer.note || '',
          tempF: answer.tempF,
          pumps: answer.pumps || [],
          doors: answer.doors || [],
          review: review
        };
      }) : [];
      var counts = '';
      if (audit) {
        var scored = auditScore(audit);
        counts = (scored.score == null ? '–' : scored.score) + '/100' + (scored.band ? ' · ' + scored.band.name : '') +
          ' · ' + (audit.ok || 0) + ' OK · ' + (audit.issues || 0) + ' not OK · ' + (audit.fixed || 0) + ' fixed';
      }
      return { store: store.name, statusLine: audit ? statusLine(audit) : 'No audit yet', countsLine: counts, issues: issues };
    });
    var text = Fmt.meetingText(Fmt.formatDay(state.date), blocks);
    if (navigator.share) {
      navigator.share({ text: text }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
      });
      return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  function onClick(event) {
    var key = event.target.closest('[data-key]');
    if (key) { press(key.getAttribute('data-key')); return; }
    var storeBtn = event.target.closest('[data-store]');
    if (storeBtn && state.screen === 'board') { state.store = storeBtn.getAttribute('data-store'); paint(); return; }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var name = act.getAttribute('data-act');
    if (name === 'retry') { retryPin(); return; }
    if (name === 'carry') {
      state.carryOn = !state.carryOn;
      var audit = currentAudit();
      if (audit) {
        problems(audit).forEach(function (answer) {
          var action = reviewFor(audit.id, answer.itemId);
          if (action && (action.actionName === 'follow_up' || action.actionName === 'assigned')) saveReview(answer.itemId, {});
        });
      }
      paint();
      return;
    }
    if (name === 'zoom') { state.zoom = act.getAttribute('data-src') || ''; paint(); return; }
    if (name === 'close-zoom') { state.zoom = ''; paint(); return; }
    if (name === 'meeting') { meeting(); return; }
    if (name === 'resolved' || name === 'follow_up' || name === 'assigned') {
      var cardEl = act.closest('[data-item]');
      if (!cardEl) return;
      saveReview(cardEl.getAttribute('data-item'), { actionName: name });
      paint();
    }
  }

  function onInput(event) {
    if (event.target.id === 'reviewDate') return;
    var itemId = event.target.getAttribute('data-comment');
    if (!itemId) return;
    var value = event.target.value;
    clearTimeout(commentTimer);
    commentTimer = setTimeout(function () { saveReview(itemId, { comment: value }); }, 400);
  }

  function onChange(event) {
    if (event.target.id === 'reviewDate') {
      state.date = event.target.value;
      loadDate();
      return;
    }
    if (event.target.getAttribute('data-assign') != null) {
      var cardEl = event.target.closest('[data-item]');
      if (!cardEl) return;
      saveReview(cardEl.getAttribute('data-item'), { actionName: 'assigned', assignee: event.target.value });
    }
  }

  function boot() {
    document.title = 'Review · ' + ENV.appName;
    $('brandName').textContent = ENV.appName;
    if (ENV.testMode) $('testBanner').hidden = false;
    state.date = Fmt.ctParts(new Date()).date;
    AuditDB.open(ENV.storage).then(function () {
      return AuditSync.start(ENV);
    }).then(function () {
      AuditSync.onStatus(chrome);
      AuditSync.warm();
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
      $('screen').addEventListener('click', onClick);
      $('saveChip').addEventListener('click', function () {
        var st = AuditSync.getStatus();
        if (!st.pending && !st.failed) return;
        state.queueOpen = true;
        chrome();
      });
      document.querySelector('.app').addEventListener('click', function (event) {
        var act = event.target.closest('[data-act]');
        if (!act || event.target.closest('#screen')) return;
        var action = act.getAttribute('data-act');
        if (action === 'close-queue') { state.queueOpen = false; chrome(); return; }
        if (action === 'retry-queue') AuditSync.retry(act.getAttribute('data-id') || '');
      });
      $('screen').addEventListener('error', function (event) {
        var img = event.target;
        if (!img || img.tagName !== 'IMG') return;
        var next = img.getAttribute('data-fallback');
        if (!next || img.getAttribute('data-fell') === '1') return;
        img.setAttribute('data-fell', '1');
        img.removeAttribute('data-fallback');
        img.src = next;
      }, true);
      $('screen').addEventListener('input', onInput);
      $('screen').addEventListener('change', onChange);
      var saved = sessionStorage.getItem(pinKey) || '';
      if (saved && AuditSync.getStatus().configured) {
        state.pin = saved;
        state.digits = saved;
        checkPin(saved);
        return;
      }
      paint();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
