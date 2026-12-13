/* Manager approval. Varun or Sanchari review Jonathan's finished audit. They do not re-audit. */
(function () {
  var ENV = window.AUDIT_ENV;
  var CL = window.AUDIT_CHECKLIST;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var REASONS = ['Photo doesn\'t show it', 'Not actually done', 'Wrong item', 'Other'];
  var state = {
    screen: 'pin', digits: '', pin: '', message: '', shake: false, fails: 0, lockedUntil: 0,
    reviewer: '', audits: [], approvals: [], remoteItems: [],
    audit: null, items: [], index: 0, approval: null, decisions: {}, urls: {},
    sheet: false, confirmAll: false, zoom: '', scored: null
  };

  function $(id) { return document.getElementById(id); }
  function firstName(name) { return String(name || '').split(' ')[0]; }

  function chrome() {
    var st = AuditSync.getStatus();
    var chip = Fmt.chipText(st, 'summary');
    var el = $('saveChip');
    el.hidden = state.screen === 'pin';
    el.className = 'save' + (chip.tone === 'wait' ? ' wait' : '');
    el.innerHTML = icon('cloud') + ' ' + Fmt.esc(chip.text);
    var banner = $('offlineBanner');
    var text = Fmt.offlineBanner(st);
    banner.hidden = !text;
    banner.textContent = text || '';
  }

  function itemNow() { return state.items[state.index] || null; }

  function decisionFor(item) {
    item = item || itemNow();
    if (!item || !state.approval) return null;
    if (!state.decisions[item.id]) {
      state.decisions[item.id] = {
        id: state.approval.id + '|' + item.id,
        approvalId: state.approval.id,
        auditId: state.approval.auditId,
        itemId: item.id,
        decision: '',
        reasons: [],
        details: '',
        photo: '',
        photoId: '',
        updatedAt: ''
      };
    }
    return state.decisions[item.id];
  }

  function decidedCount() {
    return state.items.filter(function (item) {
      var row = state.decisions[item.id];
      return row && row.decision;
    }).length;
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
    var writes = [AuditDB.put('approvals', state.approval)];
    var decision = item ? decisionFor(item) : null;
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
            decision: decision.decision,
            reasons: decision.reasons,
            details: decision.details,
            updatedAt: decision.updatedAt
          }
        }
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
          item: { itemId: decision.itemId, updatedAt: decision.updatedAt },
          photo: { slot: 1 }
        }
      });
    });
  }

  function paint() {
    chrome();
    var html = state.screen === 'pin' ? pinHtml() : state.screen === 'list' ? listHtml() : state.screen === 'summary' ? summaryHtml() : itemHtml();
    $('screen').innerHTML = html;
  }

  function pinHtml() {
    if (!AuditSync.getStatus().configured) {
      return '<div class="screen" data-screen="pin"><div class="pin-title">Manager approval</div><p class="muted">Not connected yet.</p></div>';
    }
    var dots = '';
    for (var i = 0; i < 4; i++) dots += '<div class="dot' + (i < state.digits.length ? ' f' : '') + '"></div>';
    var keys = '';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) { keys += '<button class="key" type="button" data-key="' + n + '">' + n + '</button>'; });
    keys += '<span></span><button class="key" type="button" data-key="0">0</button><button class="key ghost" type="button" data-key="del" aria-label="Delete">' + icon('backspace') + '</button>';
    return '<div class="screen" data-screen="pin" style="align-items:center"><div class="lock">' + icon('lock') + '</div>' +
      '<div class="pin-title">Manager approval</div><p class="muted" style="text-align:center">Enter the manager PIN<br>Varun and Sanchari</p><div class="dots">' + dots + '</div>' +
      '<p class="pin-msg">' + Fmt.esc(state.message) + '</p><div class="pad' + (state.shake ? ' shake' : '') + '">' + keys + '</div>' +
      '<a class="back-link" href="review.html">‹ Back to review</a></div>';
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

  function listHtml() {
    var people = ['Varun', 'Sanchari'].map(function (name) {
      var full = name === 'Varun' ? 'Varun Shah' : 'Sanchari Shah';
      return '<button class="card store' + (state.reviewer === full ? ' on' : '') + '" type="button" data-act="reviewer" data-name="' + Fmt.esc(full) + '"><b>' + name + '</b></button>';
    }).join('');
    var cards = state.audits.map(function (audit) {
      var band = Fmt.scoreBand(audit.score === '' ? null : Number(audit.score));
      return '<button class="card" type="button" data-act="open" data-id="' + Fmt.esc(audit.id) + '" style="display:block;width:100%;text-align:left;padding:14px;margin-bottom:10px">' +
        '<div class="row-between"><b>' + Fmt.esc(audit.store.replace('Thomasville ', '')) + '</b><span class="small muted">' + Fmt.esc(Fmt.formatShort(audit.date)) + '</span></div>' +
        '<div class="small muted" style="margin-top:4px">Finished ' + Fmt.esc(Fmt.formatTime(audit.finishedAt)) +
        (audit.score !== '' && audit.score != null ? ' · Score ' + audit.score : '') + '</div>' +
        '<div class="small" style="margin-top:6px;font-weight:800;color:' + (band ? band.color : Fmt.SCORE_GRAY) + '">' + Fmt.esc(statusLine(audit)) + '</div></button>';
    }).join('');
    if (!state.audits.length) cards = '<div class="card" style="padding:14px">No finished audits yet.</div>';
    return '<div class="screen" data-screen="list"><h1 style="font-size:26px;margin:8px 0">Manager approval</h1>' +
      '<p class="muted">Review Jonathan\'s finished audit. Mark each item approved or not approved.</p>' +
      (state.message ? '<p class="pin-msg">' + Fmt.esc(state.message) + '</p>' : '') +
      '<div class="label">Reviewer</div><div style="display:flex;gap:8px">' + people + '</div>' +
      '<div class="label">Finished audits</div>' + cards + '</div>';
  }

  function itemHtml() {
    var item = itemNow();
    var decision = decisionFor(item);
    if (state.sheet) return sheetHtml(item, decision);
    var n = state.index + 1;
    var total = state.items.length || 1;
    var pct = Math.round((n / total) * 100);
    var badge = item.result === 'fixed' ? 'Fixed' : item.result === 'not_ok' ? 'Not OK' : 'OK';
    var badgeCls = item.result === 'not_ok' ? '' : item.result === 'fixed' ? ' fixed' : '';
    var src = item.photo1 || item.photo2 || '';
    if (src && src.indexOf('data:') !== 0) src = Fmt.driveThumb(src) || src;
    var html = '<div class="screen" data-screen="item" data-item="' + Fmt.esc(item.id) + '">' +
      '<div class="sec"><h2>Item ' + n + ' of ' + total + '</h2><span>' + pct + '%</span></div>' +
      '<div class="track"><i style="width:' + pct + '%"></i></div>' +
      '<div class="small muted" style="margin-top:10px;font-weight:700">' + Fmt.esc(item.section || '') + '</div>' +
      '<h2 style="margin:6px 0 0;font-size:22px">' + Fmt.esc(item.prompt) + '</h2>' +
      '<div style="margin-top:10px"><span class="badge' + badgeCls + '">' + badge + '</span></div>';
    if (src) html += '<button type="button" data-act="zoom" data-src="' + Fmt.esc(item.photo1 || item.photo2) + '" style="border:0;padding:0;background:none;margin-top:12px"><img alt="Jonathan\'s photo" src="' + Fmt.esc(src) + '" style="width:100%;max-height:220px;object-fit:cover;border-radius:16px"></button>';
    html += '<div class="small muted" style="margin-top:8px">Answered ' + Fmt.esc(Fmt.formatTime(item.updatedAt)) + '</div>';
    if (item.note) html += '<div class="card" style="padding:12px;margin-top:8px">' + Fmt.esc(item.note) + '</div>';
    html += '<div class="answers"><button class="ans ok" type="button" data-act="approved">Approved</button>' +
      '<button class="ans fix" type="button" data-act="not">Not approved</button>' +
      '<button class="back-link" type="button" data-act="approve-ok">Approve all remaining OK items with photos</button>' +
      '<button class="back-link" type="button" data-act="back">‹ Back to previous item</button></div>';
    if (state.confirmAll) {
      html += '<div class="card" style="padding:14px;margin-top:12px"><b>Approve every remaining OK item that already has a photo?</b>' +
        '<div class="gap" style="margin-top:10px"><button class="btn green" type="button" data-act="confirm-yes">Approve them</button>' +
        '<button class="btn outline" type="button" data-act="confirm-no">Cancel</button></div></div>';
    }
    if (state.zoom) html += '<button type="button" data-act="close-zoom" style="position:fixed;inset:0;background:rgba(31,58,95,.92);border:0;z-index:20;display:flex;align-items:center;justify-content:center"><img alt="Photo" src="' + Fmt.esc(state.zoom.indexOf('data:') === 0 ? state.zoom : (Fmt.driveThumb(state.zoom) || state.zoom)) + '" style="max-width:92%;max-height:88%"></button>';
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
      '<div class="photo-row"><button class="cam-btn" type="button" data-act="pick">' + icon('camera') + 'Add photo</button>' +
      (src ? '<div class="thumb"><img alt="Manager photo" src="' + Fmt.esc(src) + '"></div>' : '') + '</div>' +
      '<p class="pin-msg" id="sheetMsg"></p>' +
      '<div class="stack-bottom gap"><button class="btn navy" type="button" data-act="save-no">Save and next item</button>' +
      '<button class="btn outline" type="button" data-act="cancel-sheet">Cancel</button></div>' +
      '<input id="cam" class="hidden-file" type="file" accept="image/*" capture="environment"></div>';
  }

  function summaryHtml() {
    var scored = Fmt.approvalScore(CL, state.items, state.decisions);
    var band = scored.band || { name: '', color: Fmt.SCORE_GRAY };
    var radius = 52;
    var circ = 2 * Math.PI * radius;
    var dash = ((scored.score || 0) / 100) * circ;
    var html = '<div class="screen" data-screen="summary" data-score="' + (scored.score == null ? '' : scored.score) + '">' +
      '<div class="store-chip">' + Fmt.esc(state.approval.store.replace('Thomasville ', '') + ' · ' + Fmt.formatShort(state.approval.date)) + '</div>' +
      '<div class="score-wrap"><svg class="ring" viewBox="0 0 120 120" aria-label="Approval score"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6ebf2" stroke-width="10"/>' +
      '<circle cx="60" cy="60" r="52" fill="none" stroke="' + band.color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="58" text-anchor="middle" font-size="32" font-weight="800" fill="' + band.color + '">' + (scored.score == null ? '–' : scored.score) + '</text>' +
      '<text x="60" y="76" text-anchor="middle" font-size="13" fill="#718096">/100</text></svg>' +
      '<div class="band-label" style="color:' + band.color + '">' + Fmt.esc(band.name) + '</div></div>' +
      '<div class="stats score-stats"><div class="stat" style="border-color:#48a36e"><b style="color:#48a36e">' + scored.approved + '</b><span>Approved</span></div>' +
      '<div class="stat" style="border-color:#718096"><b style="color:#718096">' + scored.notApprovedCount + '</b><span>Not approved</span></div>' +
      '<div class="stat" style="border-color:#1f3a5f"><b style="color:#1f3a5f">' + (state.audit.score === '' || state.audit.score == null ? '–' : state.audit.score) + '</b><span>Store score</span></div></div>' +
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
      '<a class="btn outline" href="review.html">Back to review</a></div></div>';
    return html;
  }

  function trendHtml() {
    var html = '<div class="trend">';
    Fmt.recentDates(state.approval.date, 7).forEach(function (date) {
      var rows = state.approvals.filter(function (row) {
        return row.store === state.approval.store && String(row.date).slice(0, 10) === date && (row.status === 'complete' || row.finishedAt);
      });
      var score = rows.length && rows[0].score !== '' && rows[0].score != null ? Number(rows[0].score) : (date === state.approval.date ? state.scored && state.scored.score : null);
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
      'Jonathan\'s store score: ' + (state.audit.score === '' || state.audit.score == null ? '–' : state.audit.score)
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
    if (!state.reviewer) { state.message = 'Choose Varun or Sanchari first.'; paint(); return; }
    AuditSync.read('approvalSource', { pin: state.pin, auditId: auditId }).then(function (res) {
      if (!res || !res.ok) { state.message = 'Could not open that audit.'; paint(); return; }
      state.audit = res.audit;
      state.decisions = {};
      state.items = (res.items || []).map(function (row) { return row; });
      state.approvals = res.approvals || state.approvals;
      var existing = (res.approvals || []).slice().sort(function (a, b) { return (a.startedAt || '') < (b.startedAt || '') ? 1 : -1; })[0];
      (res.decisions || []).forEach(function (row) {
        if (!existing || row.approvalId !== existing.id) return;
        state.decisions[row.itemId] = {
          id: row.approvalId + '|' + row.itemId,
          approvalId: row.approvalId,
          auditId: row.auditId,
          itemId: row.itemId,
          decision: row.decision,
          reasons: row.reasons ? String(row.reasons).split(' | ') : [],
          details: row.details || '',
          photo: row.photo || '',
          photoId: '',
          updatedAt: row.updatedAt || ''
        };
      });
      if (existing && existing.status !== 'complete' && !existing.finishedAt) {
        state.approval = existing;
        state.index = firstOpen();
        state.screen = 'item';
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

  function firstOpen() {
    for (var i = 0; i < state.items.length; i++) {
      var row = state.decisions[state.items[i].id];
      if (!row || !row.decision) return i;
    }
    return 0;
  }

  function approve(item) {
    var decision = decisionFor(item);
    decision.decision = 'approved';
    decision.reasons = [];
    decision.updatedAt = new Date().toISOString();
    return persist(item);
  }

  function goNext() {
    if (decidedCount() >= state.items.length) {
      state.approval.status = 'complete';
      state.approval.finishedAt = new Date().toISOString();
      state.scored = Fmt.approvalScore(CL, state.items, state.decisions);
      state.screen = 'summary';
      state.sheet = false;
      persist(null).then(paint);
      return;
    }
    if (state.index < state.items.length - 1) state.index += 1;
    else state.index = firstOpen();
    state.sheet = false;
    paint();
  }

  function approveRemaining() {
    var jobs = [];
    state.items.forEach(function (item) {
      var row = state.decisions[item.id];
      var ok = item.result === 'ok' || item.result === 'photo';
      if (ok && (item.photo1 || item.photo2) && (!row || !row.decision)) jobs.push(item);
    });
    var chain = Promise.resolve();
    jobs.forEach(function (item) {
      chain = chain.then(function () { return approve(item); });
    });
    state.confirmAll = false;
    chain.then(goNext);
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
      if (Date.now() < state.lockedUntil) return;
      if (keyName === 'del') state.digits = state.digits.slice(0, -1);
      else if (state.digits.length < 4) state.digits += keyName;
      if (state.digits.length === 4) {
        state.pin = state.digits;
        AuditSync.read('checkAuth', { pin: state.pin }).then(function (res) {
          if (res && res.pin) { state.digits = ''; state.shake = true; state.message = 'That PIN is not right.'; paint(); return; }
          if (!res || !res.ok) { state.message = 'Not connected yet.'; state.digits = ''; paint(); return; }
          return AuditSync.read('approvalList', { pin: state.pin }).then(function (list) {
            state.audits = (list && list.audits) || [];
            state.approvals = (list && list.approvals) || [];
            state.remoteItems = (list && list.items) || [];
            state.screen = 'list';
            paint();
          });
        });
        return;
      }
      paint();
      return;
    }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var action = act.getAttribute('data-act');
    if (action === 'reviewer') { state.reviewer = act.getAttribute('data-name'); paint(); return; }
    if (action === 'open') { openAudit(act.getAttribute('data-id')); return; }
    if (action === 'approved') { approve(itemNow()).then(goNext); return; }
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
      row.updatedAt = new Date().toISOString();
      persist(itemNow()).then(goNext);
      return;
    }
    if (action === 'cancel-sheet') { state.sheet = false; paint(); return; }
    if (action === 'back') {
      if (state.index === 0) { state.screen = 'list'; paint(); return; }
      state.index -= 1;
      state.sheet = false;
      paint();
      return;
    }
    if (action === 'approve-ok') { state.confirmAll = true; paint(); return; }
    if (action === 'confirm-no') { state.confirmAll = false; paint(); return; }
    if (action === 'confirm-yes') { approveRemaining(); return; }
    if (action === 'zoom') { state.zoom = act.getAttribute('data-src'); paint(); return; }
    if (action === 'close-zoom') { state.zoom = ''; paint(); return; }
    if (action === 'pick') { var cam = $('cam'); if (cam) cam.click(); return; }
    if (action === 'share') {
      var text = shareText();
      if (navigator.share) navigator.share({ text: text }).catch(function () { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); });
      else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
  }

  function boot() {
    document.title = 'Manager approval · ' + ENV.appName;
    $('brandName').textContent = ENV.appName;
    if (ENV.testMode) $('testBanner').hidden = false;
    AuditDB.open(ENV.storage).then(function () { return AuditSync.start(ENV); }).then(function () {
      AuditSync.onStatus(chrome);
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
      $('screen').addEventListener('click', onClick);
      $('screen').addEventListener('input', function (event) {
        if (event.target.id === 'details') decisionFor().details = event.target.value;
      });
      $('screen').addEventListener('change', function (event) {
        if (event.target.id === 'cam' && event.target.files && event.target.files[0]) onFile(event.target.files[0]);
      });
      paint();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
