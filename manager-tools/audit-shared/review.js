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
    fails: 0
  };
  var commentTimer = null;

  function $(id) { return document.getElementById(id); }

  function chrome() {
    var st = AuditSync.getStatus();
    var chip = Fmt.chipText(st, 'review');
    var el = $('saveChip');
    el.hidden = state.screen === 'pin' || (chip.tone === 'ok' && !st.pending);
    el.className = 'save' + (chip.tone === 'wait' ? ' wait' : '');
    el.innerHTML = icon('cloud') + ' ' + Fmt.esc(chip.text);
    var banner = $('offlineBanner');
    var text = Fmt.offlineBanner(st);
    banner.hidden = !text;
    banner.textContent = text || '';
  }

  function paint() {
    chrome();
    $('screen').innerHTML = state.screen === 'board' ? boardHtml() : pinHtml();
  }

  function pinHtml() {
    var st = AuditSync.getStatus();
    if (!st.configured) {
      return '<div class="screen" data-screen="pin" style="align-items:center;text-align:center">' +
        '<div class="lock">' + icon('lock') + '</div><div class="pin-title">Manager review</div>' +
        '<p class="muted" style="margin-top:10px">Not connected yet. Review opens once the sheet is connected.</p>' +
        '<div class="stack-bottom"><a class="back-link" href="index.html">‹ Back to audit</a></div></div>';
    }
    var dots = '';
    for (var i = 0; i < 4; i++) dots += '<div class="dot' + (i < state.digits.length ? ' f' : '') + '"></div>';
    var keys = '';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) {
      keys += '<button class="key" type="button" data-key="' + n + '">' + n + '</button>';
    });
    keys += '<span></span><button class="key" type="button" data-key="0">0</button>' +
      '<button class="key ghost" type="button" data-key="del" aria-label="Delete">' + icon('backspace') + '</button>';
    return '<div class="screen" data-screen="pin" style="align-items:center"><div class="lock">' + icon('lock') + '</div>' +
      '<div class="pin-title">Manager review</div><div class="muted" style="font-size:15px;margin-top:6px;text-align:center">Enter your 4-digit PIN to review<br>today\'s audits</div>' +
      '<div class="dots">' + dots + '</div><p class="pin-msg" id="pinMsg">' + Fmt.esc(state.message) + '</p>' +
      '<div class="pad' + (state.shake ? ' shake' : '') + '" id="pad">' + keys + '</div>' +
      '<div class="stack-bottom"><a class="back-link" href="index.html">‹ Back to audit</a></div></div>';
  }

  function auditsFor(store) {
    return state.audits.filter(function (a) { return a.store === store; }).sort(function (a, b) {
      return (a.startedAt || '') < (b.startedAt || '') ? 1 : -1;
    });
  }

  function latest(store) {
    return auditsFor(store)[0] || null;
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

  function photoSrc(answer) {
    var url = answer.photo1 || answer.photo2 || '';
    if (!url) return '';
    if (String(url).indexOf('data:') === 0) return url;
    return Fmt.driveThumb(url) || url;
  }

  function statusLine(audit) {
    if (!audit) return 'No audit yet';
    var store = Fmt.storeByName(CL, audit.store);
    var label = store ? store.deadlineLabel : audit.deadline;
    var deadline = audit.deadline || (store && store.deadline) || '12:00';
    if (audit.status === 'complete' || audit.finishedAt) {
      var st = Fmt.onTimeState(audit.finishedAt, audit.date, deadline);
      return 'Done · ' + Fmt.formatTime(audit.finishedAt) + ' · ' + Fmt.onTimeText(st, label);
    }
    var open = Fmt.onTimeState('', audit.date, deadline);
    var where = audit.currentItem ? audit.currentItem : ((audit.answered || 0) + ' of ' + (audit.total || 0));
    return 'In progress · ' + Fmt.onTimeText(open, label) + ' · ' + where;
  }

  function card(storeName) {
    var audit = latest(storeName);
    var on = state.store === storeName ? ' on' : '';
    var store = Fmt.storeByName(CL, storeName);
    var label = store ? store.deadlineLabel : '';
    var html = '<button class="scard' + on + '" type="button" data-store="' + Fmt.esc(storeName) + '"><h3>' + Fmt.esc(storeName) + '</h3>';
    if (!audit) {
      html += '<div style="margin-top:7px"><span class="pill prog">Not started</span></div><div class="small muted" style="margin-top:6px">Due ' + Fmt.esc(label) + '</div>';
    } else if (audit.status === 'complete' || audit.finishedAt) {
      var st = Fmt.onTimeState(audit.finishedAt, audit.date, audit.deadline || (store && store.deadline));
      html += '<div style="margin-top:7px"><span class="pill ' + (st === 'late' ? 'late' : 'done') + '">' + icon('check') + ' Done · ' + Fmt.esc(Fmt.formatTime(audit.finishedAt)) + '</span></div>' +
        '<div style="margin-top:6px;font-size:12.5px;font-weight:700;color:' + (st === 'late' ? '#8A5A00' : '#2E7D4F') + '">' + Fmt.esc(Fmt.onTimeText(st, label)) + '</div>' +
        '<div class="small muted" style="margin-top:2px">' + (audit.ok || 0) + ' OK · ' + (audit.issues || 0) + ' issues · ' + (audit.fixed || 0) + ' fixed</div>';
    } else {
      html += '<div style="margin-top:7px"><span class="pill prog">In progress</span></div>' +
        '<div style="margin-top:6px;font-size:12.5px;color:#8A5A00;font-weight:700">' + Fmt.esc(audit.currentItem || 'Started') + '</div>' +
        '<div class="small muted" style="margin-top:2px">Due ' + Fmt.esc(label) + ' · ' + (audit.answered || 0) + ' of ' + (audit.total || 0) + '</div>';
    }
    return html + '</button>';
  }

  function boardHtml() {
    var audit = latest(state.store);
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
    rows.forEach(function (answer) {
      var action = reviewFor(audit.id, answer.itemId);
      var src = photoSrc(answer);
      var note = answer.note || '';
      if (answer.tempF !== '' && answer.tempF != null) note = (note ? note + ' · ' : '') + answer.tempF + '°F';
      html += '<article class="prob" data-item="' + Fmt.esc(answer.itemId) + '"><div class="top"><div class="th">' +
        (src ? '<img alt="" src="' + Fmt.esc(src) + '">' : '') + '</div><div style="flex:1"><div class="row-between"><div style="font-size:14px;font-weight:800;line-height:1.25">' +
        Fmt.esc(answer.prompt || answer.itemId) + '</div><span class="badge' + (answer.result === 'fixed' ? ' fixed' : '') + '">' +
        Fmt.esc(Fmt.resultLabel(answer.tempFlag && answer.result !== 'fixed' ? 'not_ok' : answer.result)) + '</span></div>' +
        '<div class="small muted" style="margin-top:3px">' + Fmt.esc(CL.auditor.greetingName) + ': “' + Fmt.esc(note) + '”</div></div></div>' +
        '<div class="acts">' + actBtn('resolved', 'Resolved', action) + actBtn('follow_up', 'Follow up', action) + actBtn('assigned', 'Assign', action) + '</div>' +
        (action && action.actionName === 'assigned' ? assignSelect(action) : '') +
        '<input class="cmt" data-comment="' + Fmt.esc(answer.itemId) + '" placeholder="Add a comment…" value="' + Fmt.esc(action && action.comment || '') + '"></article>';
    });
    html += '<div class="stack-bottom"><button class="card toggle-row" type="button" data-act="carry"><div><div style="font-size:14px;font-weight:800">Carry over to tomorrow</div>' +
      '<div style="font-size:12px;color:#6B7887">Follow-up items show on the next audit</div></div><span class="toggle' + (state.carryOn ? ' on' : '') + '"><i></i></span></button>' +
      '<button class="btn navy" style="height:48px;font-size:16px;margin-top:9px" type="button" data-act="meeting">Meeting summary</button></div></div>';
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
    if (Date.now() < state.lockedUntil) return;
    if (key === 'del') state.digits = state.digits.slice(0, -1);
    else if (state.digits.length < 4) state.digits += key;
    state.shake = false;
    if (state.digits.length === 4) {
      paint();
      checkPin(state.digits);
      return;
    }
    paint();
  }

  function checkPin(value) {
    state.pin = value;
    AuditSync.read('reviewList', { pin: value, date: state.date }).then(function (res) {
      if (res && res.pin) {
        state.fails += 1;
        state.digits = '';
        state.pin = '';
        state.shake = true;
        state.message = state.fails >= 5 ? 'Wait a minute, then try again.' : 'That PIN is not right.';
        if (state.fails >= 5) state.lockedUntil = Date.now() + 60000;
        paint();
        return;
      }
      if (!res || !res.ok) {
        state.message = res && res.error === 'Offline' ? 'Offline. Try again when the signal is back.' : 'Not connected yet.';
        state.digits = '';
        paint();
        return;
      }
      state.fails = 0;
      sessionStorage.setItem(pinKey, value);
      applyList(res);
      state.screen = 'board';
      paint();
    });
  }

  function applyList(res) {
    state.audits = res.audits || [];
    state.answers = (res.answers || []).map(function (a) {
      if (typeof a.pumps === 'string') a.pumps = a.pumps ? a.pumps.split(',').map(function (n) { return n.trim(); }) : [];
      if (typeof a.doors === 'string') a.doors = a.doors ? a.doors.split(',').map(function (n) { return n.trim(); }) : [];
      return a;
    });
    state.review = res.review || [];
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

  function currentAudit() { return latest(state.store); }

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
      var audit = latest(store.name);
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
      if (audit) counts = (audit.ok || 0) + ' OK · ' + (audit.issues || 0) + ' issues · ' + (audit.fixed || 0) + ' fixed';
      return { store: store.name, statusLine: audit ? statusLine(audit) : 'No audit yet · Due ' + store.deadlineLabel, countsLine: counts, issues: issues };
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
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
      $('screen').addEventListener('click', onClick);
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
