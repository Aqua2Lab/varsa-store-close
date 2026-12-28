/* Manager approval. Varun or Sanchari review a finished Cashier Audit. They do not re-audit. */
(function () {
  var ENV = window.AUDIT_ENV;
  var CL = window.AUDIT_CHECKLIST;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var REASONS = ['Photo doesn\'t show it', 'Not actually done', 'Wrong item', 'Other'];
  var pinKey = (ENV.storage || 'audit') + ':manager-pin';
  var reviewerKey = (ENV.storage || 'audit') + ':reviewer';
  var state = {
    screen: 'pin', digits: '', pin: '', message: '', shake: false, fails: 0, lockedUntil: 0, retry: '', pickFor: '', editingReviewer: false,
    reviewer: '', audits: [], approvals: [], remoteItems: [],
    audit: null, items: [], index: 0, approval: null, decisions: {}, urls: {},
    sheet: false, confirmAll: false, zoom: '', scored: null, queueOpen: false, finishing: false
  };

  function $(id) { return document.getElementById(id); }
  function firstName(name) { return String(name || '').split(' ')[0]; }

  function numberFor(entry) {
    var id = entry && entry.itemId;
    if (!id) return 0;
    for (var i = 0; i < state.items.length; i++) if ((state.items[i].id || state.items[i].itemId) === id) return i + 1;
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

  function queueHost() {
    var host = document.getElementById('queueHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'queueHost';
      document.querySelector('.app').appendChild(host);
    }
    return host;
  }

  function paintQueue(st) {
    var host = queueHost();
    if (!state.queueOpen || !(st.pending || st.failed)) {
      host.innerHTML = '';
      if (!(st.pending || st.failed)) state.queueOpen = false;
      return;
    }
    host.innerHTML = Fmt.queueSheet(Fmt.queueLines(st.queue, numberFor));
  }

  function chrome() {
    var st = statusNow();
    var chip = Fmt.chipText(st, 'summary');
    var el = $('saveChip');
    el.hidden = state.screen === 'pin';
    el.className = 'save' + (chip.tone === 'wait' ? ' wait' : '') + (st.pending ? ' tap' : '');
    el.innerHTML = icon('cloud') + ' ' + Fmt.esc(chip.text);
    var banner = $('offlineBanner');
    var text = Fmt.offlineBanner(st);
    banner.hidden = !text;
    banner.textContent = text || '';
    var gate = Fmt.saveGate(st);
    var box = document.getElementById('saveGate');
    var finish = document.getElementById('finishBtn');
    if (box) box.innerHTML = gate.html;
    if (finish) finish.disabled = !gate.ready || state.finishing;
    paintQueue(st);
  }

  function itemNow() { return state.items[state.index] || null; }

  function normalizeItem(row) {
    var id = Fmt.itemKey(row);
    return {
      id: id,
      itemId: id,
      prompt: row.prompt || '',
      section: row.section || row.sectionTitle || '',
      result: row.result || '',
      note: row.note || '',
      photo1: row.photo1 || '',
      photo2: row.photo2 || '',
      responsible: row.responsible || '',
      updatedAt: row.updatedAt || ''
    };
  }

  function reasonList(value) {
    if (!value) return [];
    if (Object.prototype.toString.call(value) === '[object Array]') return value.slice();
    return String(value).split(' | ').filter(Boolean);
  }

  function decisionFor(item) {
    item = item || itemNow();
    var id = Fmt.itemKey(item);
    if (!id || !state.approval) return null;
    if (!state.decisions[id]) {
      state.decisions[id] = {
        id: state.approval.id + '|' + id,
        approvalId: state.approval.id,
        auditId: state.approval.auditId,
        itemId: id,
        decision: '',
        reasons: [],
        details: '',
        photo: '',
        photoId: '',
        updatedAt: '',
        queued: false
      };
    }
    return state.decisions[id];
  }

  function progress() {
    return Fmt.approvalProgress(state.items, state.decisions);
  }

  function approvalBody() {
    var scored = Fmt.approvalScore(CL, state.items, state.decisions);
    var body = {
      id: state.approval.id,
      auditId: state.approval.auditId,
      store: state.approval.store,
      date: state.approval.date,
      reviewer: state.approval.reviewer,
      startedAt: state.approval.startedAt,
      finishedAt: state.approval.finishedAt || '',
      status: state.approval.status,
      approvedCount: scored.approved,
      notApprovedCount: scored.notApprovedCount,
      updatedAt: state.approval.updatedAt
    };
    if (state.approval.status === 'complete') body.score = scored.score;
    return body;
  }

  function persist(item) {
    state.approval.updatedAt = new Date().toISOString();
    var decision = item ? decisionFor(item) : null;
    if (item && !decision) return Promise.reject(new Error('missing item'));
    var writes = [AuditDB.put('approvals', state.approval)];
    if (decision && decision.decision) {
      decision.updatedAt = decision.updatedAt || state.approval.updatedAt;
      writes.push(AuditDB.put('approvalItems', decision));
    }
    return Promise.all(writes).then(function () {
      return AuditSync.enqueue({
        dedupeKey: 'approval:' + state.approval.id,
        kind: 'answer',
        payload: { action: 'saveApproval', pin: state.pin, approval: approvalBody() }
      });
    }).then(function () {
      if (!decision || !decision.decision) return;
      return AuditSync.enqueue({
        dedupeKey: 'approvalitem:' + state.approval.id + ':' + decision.itemId,
        kind: 'answer',
        payload: {
          action: 'saveApprovalItem',
          pin: state.pin,
          approval: approvalBody(),
            item: {
            itemId: decision.itemId,
            prompt: item ? item.prompt : '',
            decision: decision.decision,
            reasons: decision.reasons,
            details: decision.details,
            updatedAt: decision.updatedAt
          }
        }
      }).then(function () {
        decision.queued = true;
      });
    }).then(function () {
      if (!decision || !decision.photoId || decision.photo) return;
      return AuditSync.enqueue({
        dedupeKey: 'approvalphoto:' + state.approval.id + ':' + decision.itemId,
        kind: 'photo',
        photoId: decision.photoId,
        slot: 1,
        payload: {
          action: 'saveApprovalItem',
          pin: state.pin,
          approval: approvalBody(),
          item: { itemId: decision.itemId, prompt: item ? item.prompt : '', updatedAt: decision.updatedAt },
          photo: { slot: 1 }
        }
      });
    });
  }

  function paint() {
    chrome();
    var html = state.screen === 'checking' ? waitHtml() : state.screen === 'skeleton' ? skeletonHtml() : state.screen === 'pin' ? pinHtml() : state.screen === 'list' ? listHtml() : state.screen === 'summary' ? summaryHtml() : itemHtml();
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
      return '<div class="screen" data-screen="pin"><div class="pin-title">Manager approval</div><p class="muted">Not connected yet.</p></div>';
    }
    var pad = Fmt.pinPad(state.digits, icon('backspace'));
    return '<div class="screen" data-screen="pin" style="align-items:center"><div class="lock">' + icon('lock') + '</div>' +
      '<div class="pin-title">Manager approval</div><p class="muted" style="text-align:center">Enter the management PIN</p><div class="dots">' + pad.dots + '</div>' +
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
    state.digits = '';
    state.pin = '';
    state.retry = '';
    state.shake = true;
    state.screen = 'pin';
    sessionStorage.removeItem(pinKey);
    state.message = 'That PIN is not right.';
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
      if (which === 'list') loadApprovals();
      else authManager(pin);
    }, 0);
  }

  function latestApproval(auditId) {
    var rows = state.approvals.filter(function (row) { return row.auditId === auditId; });
    rows.sort(function (a, b) { return (a.startedAt || '') < (b.startedAt || '') ? 1 : -1; });
    return rows[0] || null;
  }

  function statusLine(audit) {
    var approval = latestApproval(audit.id);
    if (!approval) return 'Not reviewed';
    if (approval.status === 'complete' || approval.finishedAt) {
      var score = approval.score === '' || approval.score == null ? '' : approval.score + '%';
      return 'Reviewed by ' + firstName(approval.reviewer) + (score ? ' · ' + score : '');
    }
    var done = state.remoteItems.filter(function (row) { return row.approvalId === approval.id && row.decision; }).length;
    return 'In review · ' + done + '/' + (audit.total || audit.answered || '');
  }

  function actionLabel(audit) {
    var approval = latestApproval(audit.id);
    if (!approval) return 'Review now';
    if (approval.status === 'complete' || approval.finishedAt) return 'View';
    return 'Continue review';
  }

  function rememberReviewer(name) {
    state.reviewer = name;
    try { sessionStorage.setItem(reviewerKey, name); } catch (err) { /* the choice still applies on this screen */ }
  }

  function stepOne() {
    var names = ['Varun Shah', 'Sanchari Shah'];
    if (state.reviewer && !state.editingReviewer) {
      return '<div class="step-card"><h2>Step 1: Select the manager reviewer</h2>' +
        '<div class="reviewing-as">Reviewing as ' + Fmt.esc(state.reviewer) + ' · <button type="button" data-act="change-reviewer">Change</button></div></div>';
    }
    var buttons = names.map(function (full) {
      var on = state.reviewer === full;
      return '<button class="step-person' + (on ? ' on' : '') + '" type="button" data-act="reviewer" data-name="' + Fmt.esc(full) + '">' +
        (on ? '<span aria-hidden="true">✓</span> ' : '') + Fmt.esc(full) + '</button>';
    }).join('');
    return '<div class="step-card"><h2>Step 1: Select the manager reviewer</h2>' + buttons + '</div>';
  }

  function listHtml() {
    var waiting = !state.reviewer;
    var cards = state.audits.map(function (audit) {
      var band = Fmt.scoreBand(audit.score === '' ? null : Number(audit.score));
      return '<div class="card audit-card" data-act="open" data-id="' + Fmt.esc(audit.id) + '" style="padding:14px;margin-bottom:10px">' +
        '<div class="row-between"><b>' + Fmt.esc(audit.store.replace('Thomasville ', '')) + '</b><span class="small muted">' + Fmt.esc(Fmt.formatShort(audit.date)) + '</span></div>' +
        '<div class="small muted" style="margin-top:4px">' + Fmt.esc(Fmt.auditTimes(audit)) +
        (audit.score !== '' && audit.score != null ? ' · Score ' + audit.score : '') + '</div>' +
        '<div class="small muted" style="margin-top:2px">Previous shift: ' + Fmt.esc(Fmt.cashierLabel(audit.cashier)) + ' · Current: ' + Fmt.esc(Fmt.cashierLabel(audit.openingCashier)) + '</div>' +
        '<div class="small" style="margin-top:6px;font-weight:800;color:' + (band ? band.color : Fmt.SCORE_GRAY) + '">' + Fmt.esc(statusLine(audit)) + '</div>' +
        '<button class="btn navy" type="button" data-act="open" data-id="' + Fmt.esc(audit.id) + '" style="margin-top:10px;height:44px">' + Fmt.esc(actionLabel(audit)) + '</button></div>';
    }).join('');
    if (!state.audits.length) cards = '<div class="card" style="padding:14px">No finished audits yet.</div>';
    return '<div class="screen" data-screen="list"><h1 style="font-size:26px;margin:8px 0">Manager approval</h1>' +
      '<p class="muted">Review the finished Cashier Audit. Mark each item approved or not approved.</p>' +
      (state.message ? '<p class="pin-msg">' + Fmt.esc(state.message) + '</p>' : '') +
      stepOne() +
      '<h2 class="step-two">Step 2: Pick an audit to review</h2>' +
      (waiting ? '<p class="step-wait">Select a reviewer in Step 1 first</p>' : '') +
      '<div class="audit-list' + (waiting ? ' waiting' : '') + '">' + cards + '</div>' +
      '<a class="btn outline" style="margin-top:12px" href="cashiers.html">Cashier scores</a>' +
      whoSheet() + '</div>';
  }

  function whoSheet() {
    if (!state.pickFor) return '';
    return '<div class="who-back" data-act="close-pick"></div><div class="who-sheet" role="dialog" aria-label="Who is reviewing?">' +
      '<h2>Who is reviewing?</h2>' +
      '<button class="btn navy" type="button" data-act="pick-reviewer" data-name="Varun Shah">Varun</button>' +
      '<button class="btn navy" type="button" data-act="pick-reviewer" data-name="Sanchari Shah">Sanchari</button></div>';
  }

  function itemHtml() {
    var item = itemNow();
    var decision = decisionFor(item);
    if (state.sheet) return sheetHtml(item, decision);
    var n = state.index + 1;
    var total = state.items.length || 1;
    var pct = Math.round((n / total) * 100);
    var badge = Fmt.resultLabel(item.result) || 'OK';
    var badgeCls = item.result === 'fixed' ? ' fixed' : item.result === 'photo' ? ' photo' : item.result === 'ok' ? ' ok' : '';
    var shots = Fmt.photoSet([item.photo1, item.photo2], 'Cashier Audit photo');
    var html = '<div class="screen" data-screen="item" data-item="' + Fmt.esc(item.id) + '">' +
      '<div class="sec"><h2>Item ' + n + ' of ' + total + '</h2><span>' + pct + '%</span></div>' +
      '<div class="track"><i style="width:' + pct + '%"></i></div>' +
      '<div class="small muted" style="margin-top:10px;font-weight:700">' + Fmt.esc(item.section || '') + '</div>' +
      '<div class="small muted">Previous shift: ' + Fmt.esc(Fmt.cashierLabel(state.audit && state.audit.cashier)) + ' · Current: ' + Fmt.esc(Fmt.cashierLabel(state.audit && state.audit.openingCashier)) + '</div>' +
      '<span class="resp on">' + Fmt.esc(Fmt.responsibleLabel(Fmt.responsibleValue(CL, item))) + '</span>' +
      '<h2 style="margin:6px 0 0;font-size:22px">' + Fmt.esc(item.prompt) + '</h2>' +
      '<div style="margin-top:10px"><span class="badge' + badgeCls + '">' + Fmt.esc(badge) + '</span></div>';
    if (shots) html += '<div class="shots">' + shots + '</div>';
    else html += '<p class="no-photo">No photo taken</p>';
    html += '<div class="small muted" style="margin-top:8px">Answered ' + Fmt.esc(Fmt.formatTime(item.updatedAt)) + '</div>';
    if (item.note) html += '<div class="card" style="padding:12px;margin-top:8px">' + Fmt.esc(item.note) + '</div>';
    if (state.message) html += '<p class="pin-msg">' + Fmt.esc(state.message) + '</p>';
    html += '<div class="answers"><button class="ans ok" type="button" data-act="approved">Approved</button>' +
      '<button class="ans fix" type="button" data-act="not">Not approved</button>' +
      '<button class="back-link" type="button" data-act="approve-ok">Approve all remaining OK items with photos</button>' +
      '<button class="back-link" type="button" data-act="back">‹ Back to previous item</button></div>';
    if (progress().complete) {
      var gate = Fmt.saveGate(statusNow());
      html += '<div id="saveGate">' + gate.html + '</div><button class="btn navy" type="button" id="finishBtn" data-act="finish"' +
        (gate.ready && !state.finishing ? '' : ' disabled') + '>Finish review</button>';
    }
    if (state.confirmAll) {
      html += '<div class="card" style="padding:14px;margin-top:12px"><b>Approve every remaining OK item that already has a photo?</b>' +
        '<div class="gap" style="margin-top:10px"><button class="btn green" type="button" data-act="confirm-yes">Approve them</button>' +
        '<button class="btn outline" type="button" data-act="confirm-no">Cancel</button></div></div>';
    }
    if (state.zoom) html += Fmt.zoomMarkup(state.zoom);
    return html + '</div>';
  }

  function sheetHtml(item, decision) {
    var chips = REASONS.map(function (reason) {
      var on = decision.reasons.indexOf(reason) !== -1;
      return '<button type="button" class="pn' + (on ? ' on' : '') + '" data-act="reason" data-reason="' + Fmt.esc(reason) + '" style="height:auto;padding:8px 10px;width:auto">' + Fmt.esc(reason) + '</button>';
    }).join('');
    var src = decision.photoId && state.urls[decision.photoId] ? state.urls[decision.photoId] : (decision.photo || '');
    return '<div class="screen" data-screen="sheet" data-item="' + Fmt.esc(item.id) + '"><h2 style="margin:8px 0">Not approved</h2>' +
      '<p class="muted">' + Fmt.esc(item.prompt) + '</p>' +
      '<div class="label">Reason</div><div style="display:flex;flex-wrap:wrap;gap:8px">' + chips + '</div>' +
      '<div class="field-lbl"><span>Details</span></div><div class="note"><textarea id="details">' + Fmt.esc(decision.details || '') + '</textarea></div>' +
      '<div class="field-lbl"><span>Photo (optional)</span></div>' +
      '<div class="photo-row"><button class="cam-btn" type="button" data-act="pick">' + icon('camera') + 'Take photo</button>' +
      '<button class="cam-btn" type="button" data-act="library">' + icon('photo') + 'Choose from library</button>' +
      (src ? '<div class="thumb"><img alt="Manager photo" src="' + Fmt.esc(src) + '"></div>' : '') + '</div>' +
      '<p class="pin-msg" id="sheetMsg"></p>' +
      '<div class="stack-bottom gap"><button class="btn navy" type="button" data-act="save-no">Save and next item</button>' +
      '<button class="btn outline" type="button" data-act="cancel-sheet">Cancel</button></div>' +
      '<input id="cam" class="hidden-file" type="file" accept="image/*" capture="environment">' +
      '<input id="lib" class="hidden-file" type="file" accept="image/*"></div>';
  }

  function summaryHtml() {
    var scored = Fmt.approvalScore(CL, state.items, state.decisions);
    var band = scored.band || { name: '', color: Fmt.SCORE_GRAY };
    var radius = 52;
    var circ = 2 * Math.PI * radius;
    var dash = ((scored.score || 0) / 100) * circ;
    var html = '<div class="screen" data-screen="summary" data-score="' + (scored.score == null ? '' : scored.score) + '">' +
      '<div class="store-chip">' + Fmt.esc(state.approval.store.replace('Thomasville ', '') + ' · ' + Fmt.formatShort(state.approval.date)) + '</div>' +
      '<div class="small" style="font-weight:800;margin-top:8px">Previous shift: ' + Fmt.esc(Fmt.cashierLabel(state.audit && state.audit.cashier)) + ' · Current: ' + Fmt.esc(Fmt.cashierLabel(state.audit && state.audit.openingCashier)) + '</div>' +
      '<div class="score-wrap"><svg class="ring" viewBox="0 0 120 120" aria-label="Approval score"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6ebf2" stroke-width="10"/>' +
      '<circle cx="60" cy="60" r="52" fill="none" stroke="' + band.color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="58" text-anchor="middle" font-size="32" font-weight="800" fill="' + band.color + '">' + (scored.score == null ? '–' : scored.score) + '</text>' +
      '<text x="60" y="76" text-anchor="middle" font-size="13" fill="#718096">/100</text></svg>' +
      '<div class="band-label" style="color:' + band.color + '">' + Fmt.esc(band.name) + '</div></div>' +
      '<div class="stats score-stats"><div class="stat" style="border-color:#48a36e"><b style="color:#48a36e">' + scored.approved + '</b><span>Approved</span></div>' +
      '<div class="stat" style="border-color:#718096"><b style="color:#718096">' + scored.notApprovedCount + '</b><span>Not approved</span></div>' +
      '<div class="stat" style="border-color:#1f3a5f"><b style="color:#1f3a5f" data-store-score="' + Fmt.esc(storeScoreText()) + '">' + Fmt.esc(storeScoreText()) + '</b><span>Store score</span></div></div>' +
      '<div class="small" style="margin-top:8px;font-weight:700">Reviewed by ' + Fmt.esc(state.approval.reviewer) + ' · ' + Fmt.esc(Fmt.formatTime(state.approval.finishedAt || state.approval.updatedAt)) + '</div>' +
      '<div class="label">Not approved</div>';
    if (!scored.notApproved.length) html += '<div class="card" style="padding:14px">None.</div>';
    scored.notApproved.forEach(function (row) {
      var reasons = [].concat(row.reasons || []);
      html += '<div class="card" style="padding:12px;margin-bottom:8px"><b>' + Fmt.esc(row.prompt) + '</b><div class="small muted" style="margin-top:4px">' +
        Fmt.esc(reasons.join(' · ') + (row.details ? ' · ' + row.details : '')) + '</div></div>';
    });
    html += '<div class="label">7-day approval</div>' + trendHtml();
    html += '<div class="stack-bottom gap"><button class="btn wa" type="button" data-act="share">Share on WhatsApp</button>' +
      '<button class="btn outline" type="button" data-act="approvals">Back to manager approvals</button></div></div>';
    return html;
  }

  function storeScoreNumber() {
    var audit = state.audit || {};
    var raw = audit.score;
    if (raw === '' || raw == null) {
      var id = audit.id || (state.approval && state.approval.auditId);
      var listed = (state.audits || []).filter(function (row) { return row.id === id; })[0];
      raw = listed ? listed.score : '';
    }
    if (raw === '' || raw == null || isNaN(Number(raw))) return null;
    return Number(raw);
  }

  function storeScoreText() {
    var score = storeScoreNumber();
    return score == null ? '–' : String(score);
  }

  function trendHtml() {
    var html = '<div class="trend">';
    var end = Fmt.chicagoDay(state.approval && state.approval.date);
    Fmt.recentDates(end, 7).forEach(function (date) {
      var rows = (state.approvals || []).filter(function (row) {
        return row.store === state.approval.store && Fmt.chicagoDay(row.date) === date && (row.status === 'complete' || row.finishedAt);
      });
      rows.sort(function (a, b) { return String(a.finishedAt || '') < String(b.finishedAt || '') ? 1 : -1; });
      var score = rows.length && rows[0].score !== '' && rows[0].score != null ? Number(rows[0].score) : (date === end ? state.scored && state.scored.score : null);
      var band = Fmt.approvalBand(score);
      var color = band ? band.color : '#718096';
      var height = score == null ? 4 : Math.max(6, Math.round(score / 100 * 36));
      html += '<div class="barcol"><span class="barlab">' + (score == null ? '' : score) + '</span><span class="bar" style="height:' + height + 'px;background:' + color + '"></span><span class="day">' + Fmt.esc(Fmt.weekdayShort(date)) + '</span></div>';
    });
    return html + '</div>';
  }

  function shareText() {
    var scored = Fmt.approvalScore(CL, state.items, state.decisions);
    var lines = [
      '*' + state.approval.store + '*',
      Fmt.formatDay(state.approval.date),
      '',
      'Approval: ' + scored.score + '/100 – ' + (scored.band ? scored.band.name : ''),
      'Reviewed by ' + state.approval.reviewer + ' · ' + Fmt.formatTime(state.approval.finishedAt || state.approval.updatedAt),
      scored.approved + ' approved · ' + scored.notApprovedCount + ' not approved',
      'Cashier Audit store score: ' + storeScoreText(),
      'Cashier on previous shift: ' + Fmt.cashierLabel(state.audit && state.audit.cashier),
      'Current cashier: ' + Fmt.cashierLabel(state.audit && state.audit.openingCashier)
    ];
    if (scored.notApproved.length) {
      lines.push('', '*Not approved*');
      scored.notApproved.forEach(function (row) {
        var reasons = [].concat(row.reasons || []).join(', ');
        lines.push('• ' + row.prompt + (reasons ? ' — ' + reasons : '') + (row.details ? ' — ' + row.details : ''));
      });
    }
    return lines.join('\n');
  }

  function openAudit(auditId) {
    if (!state.reviewer) { state.pickFor = auditId; state.message = ''; paint(); return; }
    AuditSync.read('approvalSource', { pin: state.pin, auditId: auditId }).then(function (res) {
      if (!res || !res.ok) { state.message = 'Could not open that audit.'; paint(); return; }
      state.audit = res.audit || {};
      var listed = (state.audits || []).filter(function (row) { return row.id === state.audit.id; })[0];
      if ((state.audit.score === '' || state.audit.score == null) && listed && listed.score !== '' && listed.score != null) state.audit.score = listed.score;
      state.message = '';
      state.decisions = {};
      state.items = (res.items || []).map(normalizeItem);
      var kept = {};
      (state.approvals || []).forEach(function (row) { if (row && row.id) kept[row.id] = row; });
      (res.approvals || []).forEach(function (row) { if (row && row.id) kept[row.id] = row; });
      var merged = Object.keys(kept).map(function (id) { return kept[id]; });
      if (merged.length) state.approvals = merged;
      var existing = (res.approvals || []).slice().sort(function (a, b) { return (a.startedAt || '') < (b.startedAt || '') ? 1 : -1; })[0];
      (res.decisions || []).forEach(function (row) {
        if (!existing || row.approvalId !== existing.id || !row.itemId) return;
        state.decisions[row.itemId] = {
          id: row.approvalId + '|' + row.itemId,
          approvalId: row.approvalId,
          auditId: row.auditId,
          itemId: row.itemId,
          decision: row.decision,
          reasons: reasonList(row.reasons),
          details: row.details || '',
          photo: row.photo || '',
          photoId: '',
          updatedAt: row.updatedAt || '',
          queued: true
        };
      });
      var prog = progress();
      if (existing && existing.status !== 'complete' && !existing.finishedAt) {
        state.approval = existing;
        if (prog.complete) {
          state.approval.status = 'complete';
          state.approval.finishedAt = existing.finishedAt || new Date().toISOString();
          state.scored = Fmt.approvalScore(CL, state.items, state.decisions);
          state.screen = 'summary';
          persist(null);
        } else {
          state.index = prog.openIndex < 0 ? 0 : prog.openIndex;
          state.screen = 'item';
        }
      } else if (existing && (existing.status === 'complete' || existing.finishedAt)) {
        state.approval = existing;
        state.screen = 'summary';
        state.scored = Fmt.approvalScore(CL, state.items, state.decisions);
      } else {
        state.approval = {
          id: Fmt.uid('apv'), auditId: state.audit.id, store: state.audit.store, date: state.audit.date,
          reviewer: state.reviewer, startedAt: new Date().toISOString(), finishedAt: '', status: 'in_progress', updatedAt: new Date().toISOString()
        };
        state.index = 0;
        state.screen = 'item';
        persist(null);
      }
      paint();
    });
  }

  function approve(item) {
    var decision = decisionFor(item);
    if (!decision) return Promise.reject(new Error('missing item'));
    decision.decision = 'approved';
    decision.reasons = [];
    decision.queued = false;
    decision.updatedAt = new Date().toISOString();
    return persist(item);
  }

  function onSaveError() {
    state.message = 'That decision is still on this item. It will retry when the phone can save it.';
    state.sheet = false;
    paint();
  }

  function finishReview() {
    if (state.finishing) return;
    if (!Fmt.saveGate(statusNow()).ready) return;
    if (!progress().complete) {
      state.screen = 'item';
      state.message = 'This review stays open until every item is saved.';
      paint();
      return;
    }
    state.finishing = true;
    state.approval.status = 'complete';
    state.approval.finishedAt = new Date().toISOString();
    state.scored = Fmt.approvalScore(CL, state.items, state.decisions);
    state.screen = 'summary';
    state.sheet = false;
    state.message = '';
    persist(null).then(function () {
      state.finishing = false;
      paint();
    }, function () {
      state.finishing = false;
      state.approval.status = 'in_progress';
      state.approval.finishedAt = '';
      state.screen = 'item';
      state.message = 'The score did not save. It will retry. This review stays open.';
      paint();
    });
  }

  function goNext() {
    state.sheet = false;
    state.confirmAll = false;
    var prog = progress();
    if (prog.complete) {
      state.message = '';
      paint();
      return;
    }
    var current = itemNow();
    if (current && !Fmt.decisionSaved(current, state.decisions)) {
      state.message = 'That decision is still on this item. This review stays open.';
      paint();
      return;
    }
    var next = state.index + 1;
    while (next < state.items.length && Fmt.decisionSaved(state.items[next], state.decisions)) next += 1;
    if (next < state.items.length) state.index = next;
    else if (prog.openIndex >= 0) state.index = prog.openIndex;
    state.message = '';
    paint();
  }

  function approveRemaining() {
    var jobs = [];
    state.items.forEach(function (item) {
      var ok = item.result === 'ok' || item.result === 'photo';
      if (ok && (item.photo1 || item.photo2) && !Fmt.decisionSaved(item, state.decisions)) jobs.push(item);
    });
    var chain = Promise.resolve();
    jobs.forEach(function (item) {
      chain = chain.then(function () { return approve(item); });
    });
    state.confirmAll = false;
    chain.then(goNext, onSaveError);
  }

  function onFile(file) {
    var item = itemNow();
    var decision = decisionFor(item);
    AuditPhotos.compressFile(file).then(function (out) {
      var id = Fmt.uid('pic');
      return AuditDB.put('photos', { id: id, blob: out.blob, auditId: state.approval.id, itemId: item.id }).then(function () {
        state.urls[id] = URL.createObjectURL(out.blob);
        decision.photoId = id;
        decision.updatedAt = new Date().toISOString();
        return persist(item);
      });
    }).then(paint);
  }

  function onClick(event) {
    var key = event.target.closest('[data-key]');
    if (key && state.screen === 'pin') {
      var keyName = key.getAttribute('data-key');
      var wasRetry = !!state.retry;
      state.retry = '';
      if (Date.now() < state.lockedUntil) return;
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
      if (wasRetry || !markPin()) paint();
      return;
    }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var action = act.getAttribute('data-act');
    if (action === 'retry') { retryPin(); return; }
    if (action === 'change-reviewer') { state.editingReviewer = true; paint(); return; }
    if (action === 'reviewer') { rememberReviewer(act.getAttribute('data-name')); state.editingReviewer = false; state.pickFor = ''; paint(); return; }
    if (action === 'close-pick') { state.pickFor = ''; paint(); return; }
    if (action === 'pick-reviewer') {
      rememberReviewer(act.getAttribute('data-name'));
      state.editingReviewer = false;
      var chosenId = state.pickFor;
      state.pickFor = '';
      if (chosenId) openAudit(chosenId);
      else paint();
      return;
    }
    if (action === 'open') { openAudit(act.getAttribute('data-id')); return; }
    if (action === 'approved') { approve(itemNow()).then(goNext, onSaveError); return; }
    if (action === 'not') { state.sheet = true; paint(); return; }
    if (action === 'reason') {
      var decision = decisionFor();
      var reason = act.getAttribute('data-reason');
      var at = decision.reasons.indexOf(reason);
      if (at === -1) decision.reasons.push(reason); else decision.reasons.splice(at, 1);
      paint();
      return;
    }
    if (action === 'save-no') {
      var row = decisionFor();
      row.details = ($('details') && $('details').value) || row.details || '';
      if (!row.reasons.length && !String(row.details).trim()) {
        var msg = $('sheetMsg');
        if (msg) msg.textContent = 'Pick a reason or write a detail.';
        return;
      }
      row.decision = 'not_approved';
      row.queued = false;
      row.updatedAt = new Date().toISOString();
      persist(itemNow()).then(goNext, onSaveError);
      return;
    }
    if (action === 'cancel-sheet') { state.sheet = false; paint(); return; }
    if (action === 'approvals') { state.screen = 'list'; state.sheet = false; state.message = ''; paint(); return; }
    if (action === 'back') {
      if (state.index === 0) { state.screen = 'list'; paint(); return; }
      state.index -= 1;
      state.sheet = false;
      paint();
      return;
    }
    if (action === 'see-queue') { state.queueOpen = true; chrome(); return; }
    if (action === 'retry-save') { AuditSync.retry(''); return; }
    if (action === 'finish') { finishReview(); return; }
    if (action === 'approve-ok') { state.confirmAll = true; paint(); return; }
    if (action === 'confirm-no') { state.confirmAll = false; paint(); return; }
    if (action === 'confirm-yes') { approveRemaining(); return; }
    if (action === 'zoom') { state.zoom = act.getAttribute('data-src'); paint(); return; }
    if (action === 'close-zoom') { state.zoom = ''; paint(); return; }
    if (action === 'pick') { var cam = $('cam'); if (cam) cam.click(); return; }
    if (action === 'library') { var lib = $('lib'); if (lib) lib.click(); return; }
    if (action === 'share') {
      var text = shareText();
      if (navigator.share) navigator.share({ text: text }).catch(function () { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); });
      else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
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
      loadApprovals();
    });
  }

  function loadApprovals() {
    AuditSync.read('approvalList', { pin: state.pin }).then(function (list) {
      if (holdPin(list)) return;
      if (!list || !list.ok) {
        if (list && list.pin) wrongPin();
        else keepPin('list');
        return;
      }
      state.audits = list.audits || [];
      state.approvals = list.approvals || [];
      state.remoteItems = list.items || [];
      state.screen = 'list';
      paint();
    });
  }

  function boot() {
    document.title = 'Manager approval · ' + ENV.appName;
    $('brandName').textContent = ENV.appName;
    if (ENV.testMode) $('testBanner').hidden = false;
    AuditDB.open(ENV.storage).then(function () { return AuditSync.start(ENV); }).then(function () {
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
      $('screen').addEventListener('input', function (event) {
        if (event.target.id === 'details') decisionFor().details = event.target.value;
      });
      $('screen').addEventListener('change', function (event) {
        if ((event.target.id === 'cam' || event.target.id === 'lib') && event.target.files && event.target.files[0]) onFile(event.target.files[0]);
      });
      var savedReviewer = '';
      try { savedReviewer = sessionStorage.getItem(reviewerKey) || ''; } catch (err) { savedReviewer = ''; }
      if (savedReviewer === 'Varun Shah' || savedReviewer === 'Sanchari Shah') state.reviewer = savedReviewer;
      var saved = sessionStorage.getItem(pinKey) || '';
      if (saved && AuditSync.getStatus().configured) {
        state.pin = saved;
        state.screen = 'skeleton';
        paint();
        loadApprovals();
        return;
      }
      paint();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
