/* Opening walkthrough. Saves on the phone first, then syncs in the background. */
(function () {
  var ENV = window.AUDIT_ENV;
  var CL = window.AUDIT_CHECKLIST;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var state = {
    screen: 'home', audits: [], audit: null, items: [], answers: {}, index: 0, selected: '', urls: {},
    cashierChoice: '', cashierOther: '', openingChoice: '', openingOther: '', recentCashiers: [], editingCashier: false, editingOpening: false,
    queueOpen: false
  };
  var noteTimer = null;
  var busy = false;

  function $(id) { return document.getElementById(id); }
  function itemNow() { return state.items[state.index] || null; }
  function answerNow(item) {
    item = item || itemNow();
    if (!item) return null;
    if (!state.answers[item.id]) state.answers[item.id] = blank(item);
    return state.answers[item.id];
  }

  function blank(item) {
    return {
      id: Fmt.answerKey(state.audit.id, item.id),
      auditId: state.audit.id,
      itemId: item.id,
      result: '',
      note: '',
      pumps: [],
      doors: [],
      tempF: '',
      tempFlag: false,
      timeIn: '',
      timeOut: '',
      photoIds: [],
      photo1: '',
      photo2: '',
      sourceAuditId: item.sourceAuditId || '',
      sourceItemId: item.sourceItemId || '',
      responsible: '',
      section: Fmt.sectionHeading(item),
      prompt: item.prompt,
      updatedAt: ''
    };
  }

  function itemsFor(audit) {
    var parts = Fmt.ctParts(audit.startedAt);
    var base = Fmt.visibleItems(CL, audit.store, parts.weekday);
    var carry = (audit.carryItems || []).map(function (entry, i, arr) {
      return {
        id: entry.id,
        prompt: entry.prompt,
        detail: entry.detail || '',
        kind: 'check',
        photo: '',
        locator: '',
        carry: true,
        sourceAuditId: entry.sourceAuditId,
        sourceItemId: entry.sourceItemId,
        sectionId: 'carry',
        sectionTitle: 'Carry-over',
        sectionNumber: 0,
        sectionDetail: '',
        sectionIndex: i + 1,
        sectionCount: arr.length
      };
    });
    return carry.concat(base);
  }

  function hasPhoto(answer) {
    return !!(answer && ((answer.photoIds && answer.photoIds.length) || answer.photo1 || answer.photo2));
  }

  function hasNote(answer) {
    return !!String((answer && answer.note) || '').trim();
  }

  function locatorPicked(item, answer) {
    if (!item || !item.locator || item.locatorOptional) return true;
    var picked = item.locator === 'door' ? (answer && answer.doors) : (answer && answer.pumps);
    return !!(picked && picked.length);
  }

  function canAdvance(item, answer) {
    if (!item || !answer) return false;
    if (item.kind === 'photo') return hasPhoto(answer);
    if (item.kind === 'temp') {
      if (answer.tempF === '' || answer.tempF == null) return false;
      return hasPhoto(answer);
    }
    if (!answer.result) return false;
    if (item.photo === 'required' && !hasPhoto(answer)) return false;
    if (answer.result === 'ok') return true;
    if (!hasNote(answer) && !hasPhoto(answer)) return false;
    if (!locatorPicked(item, answer)) return false;
    return true;
  }

  function advanceHint(item, answer) {
    if (canAdvance(item, answer)) return '';
    if (!item || !answer) return 'Finish this question to continue.';
    if (item.kind === 'photo') return 'Add a photo to continue.';
    if (item.kind === 'temp') {
      if (answer.tempF === '' || answer.tempF == null) return 'Enter the cooler temperature to continue.';
      return 'Add a photo of the reading to continue.';
    }
    if (!answer.result) return 'Choose OK, Not OK, or Fixed to continue.';
    if (item.photo === 'required' && !hasPhoto(answer)) return 'Add a photo to continue.';
    var missing = [];
    if ((answer.result === 'not_ok' || answer.result === 'fixed') && !hasNote(answer) && !hasPhoto(answer)) {
      missing.push('Add a short note or photo');
    }
    if (!locatorPicked(item, answer)) {
      missing.push(item.locator === 'door' ? 'select the door #' : 'select the pump #');
    }
    if (!missing.length) return 'Finish this question to continue.';
    var text = missing.join(', and ');
    return text.charAt(0).toUpperCase() + text.slice(1) + ' to continue.';
  }

  function nextHintHtml(item, answer) {
    var text = advanceHint(item, answer);
    return '<div class="hint" id="nextHint"' + (text ? '' : ' hidden') + '>' + (text ? icon('alert') + ' ' + Fmt.esc(text) : '') + '</div>';
  }

  function refreshNextGate(item, answer) {
    var btn = $('nextBtn');
    if (btn) btn.disabled = !canAdvance(item, answer);
    var box = $('nextHint');
    if (!box) return;
    var text = advanceHint(item, answer);
    box.hidden = !text;
    box.innerHTML = text ? icon('alert') + ' ' + Fmt.esc(text) : '';
  }

  function recount() {
    var counts = Fmt.countsOf(state.items, state.answers);
    var item = itemNow();
    state.audit.ok = counts.ok;
    state.audit.issues = counts.issues;
    state.audit.fixed = counts.fixed;
    state.audit.answered = counts.answered;
    state.audit.total = counts.total;
    state.audit.cursor = state.index;
    state.audit.currentItem = item ? item.prompt : '';
    state.audit.updatedAt = new Date().toISOString();
    return counts;
  }

  function auditBody(audit) {
    var body = {
      id: audit.id, store: audit.store, auditor: audit.auditor, date: audit.date,
      startedAt: audit.startedAt, finishedAt: audit.finishedAt || '', status: audit.status,
      deadline: audit.deadline, ok: audit.ok || 0, issues: audit.issues || 0, fixed: audit.fixed || 0,
      answered: audit.answered || 0, total: audit.total || 0, currentItem: audit.currentItem || '',
      cashier: audit.cashier || '',
      openingCashier: audit.openingCashier || '',
      updatedAt: audit.updatedAt
    };
    if (audit.status === 'complete' && audit.score != null && audit.score !== '') body.score = audit.score;
    return body;
  }

  function viewAudit() {
    var copy = {};
    Object.keys(state.audit || {}).forEach(function (key) { copy[key] = state.audit[key]; });
    if (state.screen === 'summary' && !copy.finishedAt) {
      copy.finishedAt = new Date().toISOString();
      copy.status = 'complete';
    }
    return copy;
  }

  function currentScore() {
    return Fmt.scoreAudit(CL, state.items, state.answers, viewAudit());
  }

  function answerBody(item, answer) {
    return {
      itemId: item.id,
      section: Fmt.sectionHeading(item),
      prompt: item.prompt,
      result: answer.result || '',
      note: answer.note || '',
      pumps: answer.pumps || [],
      doors: answer.doors || [],
      tempF: answer.tempF === '' || answer.tempF == null ? '' : answer.tempF,
      tempFlag: !!answer.tempFlag,
      timeIn: answer.timeIn || '',
      timeOut: answer.timeOut || '',
      sourceAuditId: item.sourceAuditId || answer.sourceAuditId || '',
      sourceItemId: item.sourceItemId || answer.sourceItemId || '',
      responsible: shownResponsible(item, answer),
      updatedAt: answer.updatedAt
    };
  }

  function persist(opts) {
    opts = opts || {};
    var item = itemNow();
    if (!state.audit || !item) return AuditDB.put('audits', state.audit);
    var answer = answerNow(item);
    if (!answer.updatedAt) answer.updatedAt = new Date().toISOString();
    recount();
    return AuditDB.put('answers', answer).then(function () {
      return AuditDB.put('audits', state.audit);
    }).then(function () {
      return AuditSync.enqueue({
        dedupeKey: 'answer:' + state.audit.id + ':' + item.id,
        kind: 'answer',
        payload: { action: 'save', audit: auditBody(state.audit), answer: answerBody(item, answer) }
      });
    }).then(function () {
      if (!opts.photo) return;
      var photo = (answer.photoIds || []).filter(function (p) { return p.slot === opts.photo; })[0];
      if (!photo) return;
      return AuditSync.enqueue({
        dedupeKey: 'photo:' + state.audit.id + ':' + item.id + ':' + opts.photo,
        kind: 'photo',
        photoId: photo.id,
        slot: opts.photo,
        payload: {
          action: 'save',
          audit: auditBody(state.audit),
          answer: { itemId: item.id, prompt: item.prompt, updatedAt: answer.updatedAt },
          photo: { slot: opts.photo, label: photo.label || item.prompt || '' }
        }
      });
    });
  }

  function remember() {
    return AuditDB.meta('session', {
      screen: state.screen,
      auditId: state.audit ? state.audit.id : '',
      index: state.index
    });
  }

  function numberFor(entry) {
    var id = entry && entry.itemId;
    if (!id) return 0;
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return i + 1;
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
    var chip = Fmt.chipText(st, state.screen);
    var el = $('saveChip');
    var homeQuiet = state.screen === 'home' && chip.tone === 'ok';
    el.hidden = homeQuiet;
    $('avatar').hidden = !homeQuiet;
    el.className = 'save' + (chip.tone === 'wait' ? ' wait' : '') + (st.pending ? ' tap' : '');
    el.innerHTML = icon('cloud') + ' ' + Fmt.esc(chip.text);
    var banner = $('offlineBanner');
    var text = Fmt.offlineBanner(st);
    banner.hidden = !text;
    banner.innerHTML = text ? (icon('cloud') + '<span>' + Fmt.esc(text) + '</span>') : '';
    var gate = Fmt.saveGate(st);
    var box = document.getElementById('saveGate');
    var finish = document.getElementById('submitBtn');
    if (box) box.innerHTML = gate.html;
    if (finish) finish.disabled = !gate.ready || busy;
    paintQueue(st);
  }

  function paint() {
    chrome();
    var screen = $('screen');
    if (state.screen === 'home') {
      screen.innerHTML = homeHtml();
      return remember();
    }
    if (state.screen === 'summary') return hydrateIssues().then(function () {
      screen.innerHTML = summaryHtml();
      return remember();
    });
    return hydratePhotos(answerNow()).then(function () {
      screen.innerHTML = questionHtml();
      return remember();
    });
  }

  function hydratePhotos(answer) {
    var ids = (answer && answer.photoIds) || [];
    var chain = Promise.resolve();
    ids.forEach(function (photo) {
      chain = chain.then(function () {
        if (state.urls[photo.id]) return;
        return AuditDB.get('photos', photo.id).then(function (row) {
          if (row && row.blob) state.urls[photo.id] = URL.createObjectURL(row.blob);
        });
      });
    });
    return chain;
  }

  function hydrateIssues() {
    var chain = Promise.resolve();
    Fmt.issueLines(state.items, state.answers).forEach(function (issue) {
      chain = chain.then(function () { return hydratePhotos(state.answers[issue.itemId]); });
    });
    return chain;
  }

  function thumbSrc(answer) {
    var photo = answer && answer.photoIds && answer.photoIds[0];
    if (photo && state.urls[photo.id]) return state.urls[photo.id];
    var url = answer && (answer.photo1 || answer.photo2);
    if (!url) return '';
    if (String(url).indexOf('data:') === 0) return url;
    return Fmt.driveThumb(url) || url;
  }

  function homeHtml() {
    var now = new Date();
    var open = state.audits.filter(function (a) { return a.status === 'in_progress'; });
    var html = '<div class="screen" data-screen="home"><div class="hello"><div class="who">' +
      Fmt.esc(Fmt.greeting(now) + ', ' + CL.auditor.greetingName) + '</div><h1>' +
      Fmt.esc(Fmt.formatDay(now)) + '</h1><div class="muted small" style="margin-top:3px">Daily opening walkthrough</div></div>';
    open.forEach(function (audit) {
      var items = itemsFor(audit);
      var current = items[Math.min(audit.cursor || 0, items.length - 1)] || items[0];
      var pct = items.length ? Math.round(((audit.answered || 0) / items.length) * 100) : 0;
      html += '<button class="card resume" type="button" data-act="resume" data-id="' + Fmt.esc(audit.id) + '">' +
        '<div class="row-between"><span class="pill prog">In progress</span><span class="small muted">Started ' + Fmt.esc(Fmt.formatTime(audit.startedAt)) + '</span></div>' +
        '<h2>' + Fmt.esc(audit.store) + '</h2><p>Stopped at <b style="color:#1F3A5F">' + Fmt.esc(current ? (current.sectionTitle + ' ' + current.sectionIndex + '/' + current.sectionCount) : 'the start') +
        '</b> · ' + Fmt.esc(String(audit.answered || 0)) + ' of ' + Fmt.esc(String(items.length)) + ' answered</p>' +
        '<div class="track"><i style="width:' + pct + '%"></i></div>' +
        '<div class="btn navy slim">' + icon('play') + ' Resume in-progress audit</div></button>';
    });
    html += '<div class="label">Or start a new audit · pick a store</div>';
    CL.stores.forEach(function (store) {
      var today = Fmt.ctParts(now).date;
      var finished = state.audits.filter(function (a) {
        return a.store === store.name && a.status === 'complete' && a.date === today;
      }).sort(function (a, b) { return (a.finishedAt || '') < (b.finishedAt || '') ? 1 : -1; });
      var sub = 'Start any time';
      if (finished.length) sub = Fmt.auditTimes(finished[0]) + (finished.length > 1 ? ' · ' + finished.length + ' today' : '');
      var on = state.selected === store.name;
      html += '<button class="card store' + (on ? ' on' : '') + '" type="button" data-act="store" data-store="' + Fmt.esc(store.name) + '">' +
        '<span class="store-ic">' + icon('store') + '</span><span style="flex:1"><b>' + Fmt.esc(store.name) + '</b><span>' + Fmt.esc(sub) + '</span></span>' +
        icon('chevron') + '</button>';
    });
    if (state.selected) {
      html += cashierField('Cashier on previous shift', 'cashierPick', 'cashierOther', state.selected, state.cashierChoice, state.cashierOther);
      html += cashierField('Current cashier', 'openingPick', 'openingOther', state.selected, state.openingChoice, state.openingOther);
    }
    var startOff = !canStart();
    html += '<div class="stack-bottom"><button class="btn navy" type="button" id="startBtn" data-act="start"' + (startOff ? ' disabled' : '') + '>Start audit</button>' +
      '<a class="back-link" href="myscores.html">My scores</a>' +
      '<div class="foot-note">' + icon('cloud') + ' Every answer saves automatically as you go</div></div></div>';
    return html;
  }

  function canStart() {
    if (!state.selected) return false;
    return !!chosenCashier() && !!chosenOpening();
  }

  function chosenCashier() {
    if (state.cashierChoice === '__other') return String(state.cashierOther || '').trim();
    return String(state.cashierChoice || '').trim();
  }

  function chosenOpening() {
    if (state.openingChoice === '__other') return String(state.openingOther || '').trim();
    return String(state.openingChoice || '').trim();
  }

  function cashierField(label, selectId, otherId, storeName, choice, other) {
    var names = Fmt.cashiersFor(CL, storeName, state.recentCashiers);
    var html = '<div class="label">' + Fmt.esc(label) + '</div><select id="' + selectId + '" class="assign">' +
      '<option value="">Choose</option>';
    names.forEach(function (name) {
      html += '<option value="' + Fmt.esc(name) + '"' + (choice === name ? ' selected' : '') + '>' + Fmt.esc(name) + '</option>';
    });
    html += '<option value="__other"' + (choice === '__other' ? ' selected' : '') + '>Other</option></select>';
    html += '<input id="' + otherId + '" class="cmt" placeholder="Type the cashier\'s name"' + (choice === '__other' ? '' : ' hidden') + ' value="' + Fmt.esc(other || '') + '">';
    return html;
  }

  function rememberCashier(name) {
    var text = String(name || '').trim();
    if (!text) return Promise.resolve();
    var known = Fmt.cashiersFor(CL, state.selected || (state.audit && state.audit.store), []);
    if (known.indexOf(text) !== -1) return Promise.resolve();
    var recent = state.recentCashiers.filter(function (item) { return item !== text; });
    recent.unshift(text);
    state.recentCashiers = recent.slice(0, 8);
    return AuditDB.meta('recentCashiers', state.recentCashiers);
  }

  function saveOpening(name) {
    if (!state.audit || !name) return Promise.resolve();
    state.audit.openingCashier = name;
    state.audit.updatedAt = new Date().toISOString();
    return rememberCashier(name).then(function () {
      return AuditDB.put('audits', state.audit);
    }).then(function () {
      return AuditSync.enqueue({
        dedupeKey: 'audit:' + state.audit.id,
        kind: 'answer',
        payload: { action: 'save', audit: auditBody(state.audit), answer: null }
      });
    });
  }

  function saveCashier(name) {
    if (!state.audit || !name) return Promise.resolve();
    state.audit.cashier = name;
    state.audit.updatedAt = new Date().toISOString();
    return rememberCashier(name).then(function () {
      return AuditDB.put('audits', state.audit);
    }).then(function () {
      return AuditSync.enqueue({
        dedupeKey: 'audit:' + state.audit.id,
        kind: 'answer',
        payload: { action: 'save', audit: auditBody(state.audit), answer: null }
      });
    });
  }

  function progressHead(item) {
    var n = state.index + 1;
    var total = state.items.length || 1;
    var pct = Math.round((n / total) * 100);
    return '<div class="row-between" style="margin-top:4px"><span class="store-chip">' + Fmt.esc(state.audit.store) + '</span>' +
      '<span class="small muted">' + Fmt.esc(Fmt.formatShort(state.audit.date) + ' · started ' + Fmt.formatTime(state.audit.startedAt)) + '</span></div>' +
      '<div class="sec"><h2>' + Fmt.esc(Fmt.sectionHeading(item)) + '</h2><span>' + Fmt.esc(item.sectionTitle + ' ' + item.sectionIndex + ' of ' + item.sectionCount) + '</span></div>' +
      '<div class="track"><i style="width:' + pct + '%"></i></div>' +
      '<div class="qmeta"><span>Question ' + n + ' of ' + total + '</span><span>' + pct + '%</span></div>';
  }

  function questionHtml() {
    var item = itemNow();
    var answer = answerNow(item);
    if (item.kind === 'photo') return photoHtml(item, answer);
    if (item.kind === 'temp') return tempHtml(item, answer);
    if (answer.result === 'not_ok' || answer.result === 'fixed') return followHtml(item, answer);
    if (item.photo === 'required' && answer.result === 'ok') return followHtml(item, answer);
    var sub = item.detail || (item.sectionIndex === 1 ? item.sectionDetail : '');
    var offline = Fmt.offlineBanner(AuditSync.getStatus());
    var src = answer.result ? thumbSrc(answer) : '';
    return '<div class="screen" data-screen="question" data-ready="' + (state.audit.carryApplied ? '1' : '0') + '" data-item="' + Fmt.esc(item.id) + '" data-prompt="' + Fmt.esc(item.prompt) + '">' +
      progressHead(item) +
      '<div class="qcard"><div class="tag">' + (item.carry ? 'Follow-up' : 'Check') + '</div><h3>' + Fmt.esc(item.prompt) + '</h3>' +
      (sub ? '<div class="sub">' + Fmt.esc(sub) + '</div>' : '') +
      '<div class="hintbox' + (offline ? ' warn' : '') + '">' + Fmt.esc(offline || hint(item)) + '</div></div>' +
      (answer.note ? '<div class="card" style="padding:12px;margin-top:10px">' + Fmt.esc(answer.note) + '</div>' : '') +
      (src ? '<div class="thumb" style="margin-top:10px"><img alt="Saved photo" src="' + Fmt.esc(src) + '"></div>' : '') +
      responsibleChips(item, answer) +
      '<div class="answers">' + big('ok', answer) + big('not_ok', answer) + big('fixed', answer) +
      navRow() + '</div></div>';
  }

  function answerSaved(item) {
    if (!item) return false;
    return canAdvance(item, state.answers[item.id]);
  }

  function firstOpenIndex() {
    for (var i = 0; i < state.items.length; i++) {
      if (!answerSaved(state.items[i])) return i;
    }
    return state.items.length;
  }

  function forwardIndex() {
    var item = itemNow();
    if (!answerSaved(item)) return null;
    var dest = state.index + 1;
    if (dest > firstOpenIndex()) return null;
    if (dest > state.items.length) return null;
    return dest;
  }

  function shownResponsible(item, answer) {
    var saved = answer && Fmt.normalizeResponsible(answer.responsible);
    if (saved) return saved;
    return Fmt.defaultResponsible(item);
  }

  function responsibleChips(item, answer) {
    var current = shownResponsible(item, answer);
    function chip(value, label) {
      return '<button type="button" class="resp' + (current === value ? ' on' : '') + '" data-act="responsible" data-value="' + value + '">' + label + '</button>';
    }
    return '<div class="resp-row"><span>Responsible</span>' + chip('prev', 'Previous') + chip('current', 'Current') + chip('both', 'Both') + chip('support', 'Support Staff') + chip('none', 'None') + '</div>';
  }

  function photoInputs() {
    return '<input id="cam" class="hidden-file" type="file" accept="image/*" capture="environment">' +
      '<input id="lib" class="hidden-file" type="file" accept="image/*">';
  }

  function photoButtons(src, removable) {
    var thumb = '';
    if (src) {
      thumb = '<div class="thumb"><img alt="Attached photo" src="' + Fmt.esc(src) + '">' +
        (removable ? '<button class="x" type="button" data-act="clear-photo" aria-label="Remove photo">×</button>' : '') +
        '</div>';
    }
    return '<div class="photo-row">' +
      '<button class="cam-btn" type="button" data-act="pick">' + icon('camera') + (src ? 'Retake' : 'Take photo') + '</button>' +
      '<button class="cam-btn" type="button" data-act="library">' + icon('photo') + 'Choose from library</button>' +
      thumb + '</div>';
  }

  function navRow() {
    var next = forwardIndex() == null ? '' : '<button class="back-link next" type="button" data-act="forward">Next question ›</button>';
    return '<div class="qnav"><button class="back-link" type="button" data-act="back">‹ Back to previous question</button>' + next + '</div>';
  }

  function big(kind, answer) {
    var label = kind === 'ok' ? 'OK' : kind === 'not_ok' ? 'Not OK' : 'Fixed';
    var cls = kind === 'ok' ? 'ok' : kind === 'not_ok' ? 'nok' : 'fix';
    var glyph = kind === 'ok' ? 'check' : kind === 'not_ok' ? 'alert' : 'fixed';
    var on = answer && answer.result === kind ? ' on' : '';
    return '<button class="ans ' + cls + on + '" type="button" data-act="choose" data-result="' + kind + '"><span class="bub">' + icon(glyph) + '</span>' + label + '</button>';
  }

  function hint(item) {
    if (item.locator === 'pump') return "Tap one answer. If something is wrong, you'll be asked for a note, the pump # and a photo.";
    if (item.locator === 'door') return "Tap one answer. If something is wrong, you'll be asked for a note, the door # and a photo.";
    if (item.photo === 'required') return "Tap one answer, then add the required photo. Next unlocks once the photo is saved.";
    if (item.photo === 'issue') return "Tap one answer. If a shelf is empty or something still needs a photo, you'll be asked for a note or a photo.";
    return "Tap one answer. If something is wrong, you'll be asked for a note or a photo.";
  }

  function followHtml(item, answer) {
    var src = thumbSrc(answer);
    return '<div class="screen" data-screen="follow" data-ready="' + (state.audit.carryApplied ? '1' : '0') + '" data-item="' + Fmt.esc(item.id) + '" data-prompt="' + Fmt.esc(item.prompt) + '">' +
      '<div class="sec" style="margin-top:2px"><h2>' + Fmt.esc(Fmt.sectionHeading(item)) + '</h2><span>Question ' + (state.index + 1) + ' of ' + state.items.length + '</span></div>' +
      '<div class="track"><i style="width:' + Math.round(((state.index + 1) / state.items.length) * 100) + '%"></i></div>' +
      '<div class="qcard" style="padding:14px 16px"><h3 class="prompt" style="font-size:21px;margin:0">' + Fmt.esc(item.prompt) + '</h3>' +
      (item.detail ? '<div class="sub">' + Fmt.esc(item.detail) + '</div>' : '') + '</div>' +
      responsibleChips(item, answer) +
      '<div class="sel-row">' + sel('ok', 'OK', answer) + sel('not_ok', 'Not OK', answer) + sel('fixed', 'Fixed', answer) + '</div>' +
      '<div class="field-lbl"><span>What did you find? (tap mic to speak)</span></div>' +
      '<div class="note"><textarea id="note" rows="2" placeholder="What you found and what got fixed">' + Fmt.esc(answer.note || '') + '</textarea>' +
      '<button class="mic" type="button" data-act="mic" aria-label="Speak">' + icon('mic') + '</button></div>' +
      locatorHtml(item, answer) +
      '<div class="field-lbl"><span>Photo' + (item.photo === 'issue' || item.photo === 'required' ? '' : ' (optional)') + '</span><span class="muted">' + ((answer.photoIds || []).length ? '1 attached' : '') + '</span></div>' +
      photoButtons(src, true) +
      nextHintHtml(item, answer) +
      '<div class="stack-bottom"><button class="btn navy" type="button" id="nextBtn" data-act="next"' + (canAdvance(item, answer) ? '' : ' disabled') + '>Next ›</button>' +
      navRow() + '</div>' +
      photoInputs() + '</div>';
  }

  function sel(kind, label, answer) {
    var map = { ok: 'ok', not_ok: 'not_ok', fixed: 'fixed' };
    var cls = kind === 'ok' ? 'ok' : kind === 'not_ok' ? 'nok' : 'fix';
    var on = answer.result === map[kind] ? ' on' : '';
    return '<button class="sel ' + cls + on + '" type="button" data-act="choose" data-result="' + kind + '">' + Fmt.esc(label) + '</button>';
  }

  function locatorHtml(item, answer) {
    if (!item.locator) return '';
    var store = Fmt.storeByName(CL, state.audit.store);
    var count = Fmt.locatorCount(store, item.locator);
    var picked = item.locator === 'door' ? (answer.doors || []) : (answer.pumps || []);
    var label = item.locator === 'door' ? 'Door #' : 'Pump #';
    var optional = item.locatorOptional ? ' (optional)' : '';
    var html = '<div class="field-lbl"><span>' + label + optional + '</span><span class="muted">tap all that apply</span></div><div class="' + (item.locator === 'door' ? 'doors' : 'pumps') + '">';
    Fmt.numbers(count).forEach(function (n) {
      var on = picked.indexOf(n) !== -1 || picked.indexOf(String(n)) !== -1;
      html += '<button class="pn' + (on ? ' on' : '') + '" type="button" data-act="loc" data-n="' + n + '">' + n + '</button>';
    });
    return html + '</div>';
  }

  function photoHtml(item, answer) {
    var src = thumbSrc(answer);
    var ready = (answer.photoIds || []).length > 0;
    return '<div class="screen" data-screen="photo" data-ready="' + (state.audit.carryApplied ? '1' : '0') + '" data-item="' + Fmt.esc(item.id) + '" data-prompt="' + Fmt.esc(item.prompt) + '">' +
      '<div class="row-between"><span class="store-chip">' + Fmt.esc(state.audit.store) + '</span><span class="req">' + icon('camera') + ' Photo required</span></div>' +
      '<div class="sec"><h2>' + Fmt.esc(Fmt.sectionHeading(item)) + '</h2><span>' + Fmt.esc(item.sectionTitle + ' ' + item.sectionIndex + ' of ' + item.sectionCount) + '</span></div>' +
      '<div class="track"><i style="width:' + Math.round(((state.index + 1) / state.items.length) * 100) + '%"></i></div>' +
      '<div class="qmeta"><span>Question ' + (state.index + 1) + ' of ' + state.items.length + '</span><span>' + Math.round(((state.index + 1) / state.items.length) * 100) + '%</span></div>' +
      '<h3 class="prompt" style="margin-top:14px">' + Fmt.esc(item.prompt) + '</h3>' +
      (item.detail ? '<div class="sub">' + Fmt.esc(item.detail) + '</div>' : '') +
      '<div class="vf">' + (src ? '<img alt="Photo you added" src="' + Fmt.esc(src) + '">' : '') +
      '<div class="corner c1"></div><div class="corner c2"></div><div class="corner c3"></div><div class="corner c4"></div></div>' +
      '<div class="shutter-row"><button class="round-ic" type="button" data-act="library" aria-label="Choose a photo">' + icon('photo') + '</button>' +
      '<button class="shutter" type="button" data-act="pick" aria-label="Take photo"></button>' +
      '<button class="round-ic" type="button" data-act="flip" aria-label="Flip camera">' + icon('flip') + '</button></div>' +
      (item.locator ? locatorHtml(item, answer) : '') +
      responsibleChips(item, answer) +
      nextHintHtml(item, answer) +
      '<div style="margin-top:12px"><button class="btn navy" type="button" id="nextBtn" data-act="next"' + (ready ? '' : ' disabled') + '>Next ›</button></div>' +
      navRow() +
      photoInputs() + '</div>';
  }

  function tempHtml(item, answer) {
    var src = thumbSrc(answer);
    var ready = canAdvance(item, answer);
    var flag = answer.tempF === '' || answer.tempF == null ? '' :
      (answer.tempFlag ? '<div class="flag" id="tempFlag">Outside ' + CL.cooler.min + '–' + CL.cooler.max + '°F. This will show as an issue.</div>' :
        '<div class="flag good" id="tempFlag">In the ' + CL.cooler.min + '–' + CL.cooler.max + '°F range.</div>');
    return '<div class="screen" data-screen="temp" data-ready="' + (state.audit.carryApplied ? '1' : '0') + '" data-item="' + Fmt.esc(item.id) + '" data-prompt="' + Fmt.esc(item.prompt) + '">' +
      progressHead(item) +
      '<div class="qcard"><div class="tag">Cooler temperature</div><h3>' + Fmt.esc(item.prompt) + '</h3>' +
      '<div class="temp-row"><input id="temp" type="number" inputmode="decimal" step="0.1" min="0" max="120" placeholder="°F" value="' + Fmt.esc(answer.tempF === '' || answer.tempF == null ? '' : answer.tempF) + '" aria-label="Cooler temperature"></div>' +
      '<div id="flagBox">' + flag + '</div>' +
      '<div class="field-lbl"><span>Time in cooler</span></div><div class="times">' +
      '<input id="timeIn" type="time" aria-label="Time in" value="' + Fmt.esc(answer.timeIn || '') + '">' +
      '<input id="timeOut" type="time" aria-label="Time out" value="' + Fmt.esc(answer.timeOut || '') + '"></div></div>' +
      '<div class="field-lbl"><span>Photo of the temperature reading</span><span class="req">Photo required</span></div>' +
      photoButtons(src, false) +
      responsibleChips(item, answer) +
      nextHintHtml(item, answer) +
      '<div class="stack-bottom"><button class="btn navy" type="button" id="nextBtn" data-act="next"' + (ready ? '' : ' disabled') + '>Next ›</button>' +
      navRow() + '</div>' +
      photoInputs() + '</div>';
  }

  function ringHtml(scored) {
    var band = scored.band || { name: '', color: Fmt.SCORE_GRAY };
    var pct = scored.score == null ? 0 : scored.score;
    var radius = 52;
    var circ = 2 * Math.PI * radius;
    var dash = (pct / 100) * circ;
    return '<div class="score-wrap" data-score="' + (scored.score == null ? '' : scored.score) + '">' +
      '<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="Score ' + pct + ' out of 100">' +
      '<circle cx="60" cy="60" r="52" fill="none" stroke="#e6ebf2" stroke-width="10"/>' +
      '<circle cx="60" cy="60" r="52" fill="none" stroke="' + band.color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' +
      dash.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="58" text-anchor="middle" font-size="32" font-weight="800" fill="' + band.color + '">' + (scored.score == null ? '–' : scored.score) + '</text>' +
      '<text x="60" y="76" text-anchor="middle" font-size="13" fill="' + Fmt.SCORE_GRAY + '">/100</text></svg>' +
      '<div class="band-label" style="color:' + band.color + '">' + Fmt.esc(band.name || '') + '</div>' +
      '</div>';
  }

  function summaryHtml() {
    var view = viewAudit();
    var counts = Fmt.countsOf(state.items, state.answers);
    var scored = Fmt.scoreAudit(CL, state.items, state.answers, view);
    var savedCashier = Fmt.cashierLabel(state.audit.cashier) === 'Not recorded' ? '' : String(state.audit.cashier || '').trim();
    var savedOpening = Fmt.cashierLabel(state.audit.openingCashier) === 'Not recorded' ? '' : String(state.audit.openingCashier || '').trim();
    var names = Fmt.cashiersFor(CL, state.audit.store, state.recentCashiers);
    var custom = state.editingCashier || (savedCashier && names.indexOf(savedCashier) === -1);
    var customOpening = state.editingOpening || (savedOpening && names.indexOf(savedOpening) === -1);
    var html = '<div class="screen" data-screen="summary" data-ready="1" data-item="summary">' +
      '<div class="store-chip">' + Fmt.esc(state.audit.store + ' · ' + Fmt.formatShort(state.audit.date)) + '</div>' +
      '<div class="small" style="font-weight:800;margin-top:8px">' + Fmt.esc(Fmt.auditTimes(state.audit)) + '</div>' +
      '<div class="small" style="font-weight:800;margin-top:8px">Cashier on previous shift: ' + Fmt.esc(Fmt.cashierLabel(state.audit.cashier)) + '</div>' +
      cashierField('Cashier on previous shift', 'cashierEdit', 'cashierOtherEdit', state.audit.store, custom ? '__other' : savedCashier, state.editingCashier ? (state.cashierOther || '') : (custom ? savedCashier : '')) +
      '<div class="small" style="font-weight:800;margin-top:8px">Current cashier: ' + Fmt.esc(Fmt.cashierLabel(state.audit.openingCashier)) + '</div>' +
      cashierField('Current cashier', 'openingEdit', 'openingOtherEdit', state.audit.store, customOpening ? '__other' : savedOpening, state.editingOpening ? (state.openingOther || '') : (customOpening ? savedOpening : '')) +
      ringHtml(scored) +
      '<div class="stats score-stats">' +
      '<div class="stat" style="border-color:' + Fmt.SCORE_GREEN + '"><b style="color:' + Fmt.SCORE_GREEN + '">' + counts.ok + '</b><span>OK</span></div>' +
      '<div class="stat" style="border-color:' + Fmt.SCORE_GRAY + '"><b style="color:' + Fmt.SCORE_NAVY + '">' + counts.fixed + '</b><span>Fixed</span></div>' +
      '<div class="stat" style="border-color:' + Fmt.SCORE_AMBER + '"><b style="color:#9A6A08">' + counts.issues + '</b><span>Not OK</span></div></div>';
    html += '<div class="label">Points lost</div>';
    if (!scored.lost.length) html += '<div class="card" style="padding:14px;color:' + Fmt.SCORE_GRAY + '">Nothing lost.</div>';
    scored.lost.forEach(function (row) {
      html += '<button class="lost" type="button" data-act="jump" data-id="' + Fmt.esc(row.id) + '"><span class="t">' +
        Fmt.esc((row.section ? row.section + ' · ' : '') + row.prompt) + '</span><span class="cost">' +
        Fmt.esc(Fmt.pointsLostLabel(row.cost, row.critical)) + '</span></button>';
    });
    var gate = Fmt.saveGate(statusNow());
    html += '<div class="stack-bottom gap"><div id="saveGate">' + gate.html + '</div><button class="btn green" type="button" id="submitBtn" data-act="submit"' + (gate.ready && !busy ? '' : ' disabled') + '>' + icon('check') + ' Submit audit</button>' +
      '<button class="btn wa" type="button" data-act="share">' + icon('wa') + ' Share summary to WhatsApp</button>' +
      '<a class="btn outline" href="myscores.html">My scores</a>' +
      '<button class="back-link" type="button" data-act="back">‹ Back to questions</button></div></div>';
    return html;
  }

  function choose(result) {
    if (busy) return;
    var item = itemNow();
    var answer = answerNow(item);
    if (!Fmt.isResponsible(answer.responsible)) {
      answer.responsible = Fmt.defaultResponsible(item);
    } else {
      answer.responsible = Fmt.normalizeResponsible(answer.responsible);
    }
    answer.result = result;
    answer.updatedAt = new Date().toISOString();
    if (result === 'ok' && item.photo !== 'required') {
      busy = true;
      persist().then(function () { busy = false; advance(); });
      return;
    }
    persist().then(paint);
  }

  function advance() {
    if (state.index < state.items.length - 1) {
      state.index += 1;
      state.screen = 'question';
      state.audit.cursor = state.index;
      AuditDB.put('audits', state.audit).then(paint);
      return;
    }
    state.screen = 'summary';
    paint();
  }

  function back() {
    if (state.screen === 'summary') {
      state.screen = 'question';
      state.index = Math.max(0, state.items.length - 1);
      paint();
      return;
    }
    if (state.index === 0) { goHome(); return; }
    state.index -= 1;
    state.audit.cursor = state.index;
    AuditDB.put('audits', state.audit).then(paint);
  }

  function goHome() {
    state.screen = 'home';
    loadAudits().then(paint);
  }

  function goForward() {
    var dest = forwardIndex();
    if (dest == null) return;
    if (dest >= state.items.length) {
      state.screen = 'summary';
      paint();
      return;
    }
    state.index = dest;
    state.screen = 'question';
    state.audit.cursor = state.index;
    AuditDB.put('audits', state.audit).then(paint);
  }

  function next() {
    var item = itemNow();
    if (!canAdvance(item, answerNow(item))) return;
    if (busy) return;
    busy = true;
    persist().then(function () { busy = false; advance(); });
  }

  function onFile(file) {
    if (!file) return;
    var item = itemNow();
    var answer = answerNow(item);
    AuditPhotos.compressFile(file).then(function (out) {
      var id = Fmt.uid('pic');
      return AuditDB.put('photos', { id: id, blob: out.blob, auditId: state.audit.id, itemId: item.id, createdAt: new Date().toISOString() }).then(function () {
        state.urls[id] = URL.createObjectURL(out.blob);
        answer.photoIds = [{ id: id, slot: 1, label: item.prompt }];
        if (item.kind === 'photo') answer.result = 'photo';
        answer.updatedAt = new Date().toISOString();
        return persist({ photo: 1 });
      });
    }).then(paint).catch(function () { /* keep the question on screen */ });
  }

  function toggleLoc(n) {
    var item = itemNow();
    var answer = answerNow(item);
    var key = item.locator === 'door' ? 'doors' : 'pumps';
    var list = (answer[key] || []).map(Number);
    var at = list.indexOf(n);
    if (at === -1) list.push(n);
    else list.splice(at, 1);
    list.sort(function (a, b) { return a - b; });
    answer[key] = list;
    answer.updatedAt = new Date().toISOString();
    persist().then(paint);
  }

  function share() {
    var counts = Fmt.countsOf(state.items, state.answers);
    var text = Fmt.summaryText(viewAudit(), counts, Fmt.issueLines(state.items, state.answers), currentScore());
    shareText(text);
  }

  function shareText(text) {
    if (navigator.share) {
      navigator.share({ text: text }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
      });
      return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  function submit() {
    if (busy) return;
    if (!Fmt.saveGate(statusNow()).ready) return;
    busy = true;
    var button = $('submitBtn');
    if (button) button.disabled = true;
    state.audit.status = 'complete';
    state.audit.finishedAt = new Date().toISOString();
    state.audit.updatedAt = state.audit.finishedAt;
    recount();
    state.audit.status = 'complete';
    state.audit.finishedAt = state.audit.updatedAt;
    state.audit.score = Fmt.scoreAudit(CL, state.items, state.answers, state.audit).score;
    AuditDB.put('audits', state.audit).then(function () {
      return AuditSync.enqueue({
        dedupeKey: 'audit:' + state.audit.id,
        kind: 'answer',
        payload: { action: 'save', audit: auditBody(state.audit), answer: null }
      });
    }).then(function () {
      busy = false;
      state.audit = null;
      state.screen = 'home';
      return loadAudits();
    }).then(paint);
  }

  function startAudit(store) {
    var now = new Date().toISOString();
    var audit = {
      id: Fmt.uid('aud'),
      store: store.name,
      storeId: store.id,
      auditor: CL.auditor.name,
      date: Fmt.ctParts(now).date,
      startedAt: now,
      finishedAt: '',
      status: 'in_progress',
      cursor: 0,
      carryItems: [],
      carryApplied: false,
      ok: 0, issues: 0, fixed: 0, answered: 0, total: 0,
      currentItem: '',
      cashier: chosenCashier(),
      openingCashier: chosenOpening(),
      updatedAt: now
    };
    state.audit = audit;
    state.answers = {};
    state.items = itemsFor(audit);
    state.index = 0;
    state.screen = 'question';
    state.audit.total = state.items.length;
    return rememberCashier(audit.cashier).then(function () {
      return rememberCashier(audit.openingCashier);
    }).then(function () {
      return AuditDB.put('audits', audit);
    }).then(function () {
      return AuditSync.enqueue({
        dedupeKey: 'audit:' + audit.id,
        kind: 'answer',
        payload: { action: 'save', audit: auditBody(audit), answer: null }
      });
    }).then(paint).then(function () { return pullCarry(store.name); });
  }

  function pullCarry(storeName) {
    var cached = AuditDB.meta('carry:' + storeName);
    var live = AuditSync.read('carryover', { store: storeName }).then(function (res) {
      if (res && res.ok && res.items) {
        return AuditDB.meta('carry:' + storeName, res.items).then(function () { return res.items; });
      }
      return cached;
    });
    return live.then(function (items) { return applyCarry(items || []); });
  }

  function applyCarry(items) {
    if (!state.audit || state.audit.carryApplied || state.audit.status !== 'in_progress') return;
    var defs = items.map(function (entry) {
      var bits = [];
      if (entry.note) bits.push(entry.note);
      if (entry.comment) bits.push('From review: ' + entry.comment);
      if (entry.assignee) bits.push('Assigned to ' + entry.assignee);
      return {
        id: 'carry__' + entry.auditId + '__' + entry.itemId,
        prompt: entry.prompt,
        detail: bits.join(' · '),
        sourceAuditId: entry.auditId,
        sourceItemId: entry.itemId
      };
    });
    var answered = Object.keys(state.answers).some(function (id) { return state.answers[id].result; });
    state.audit.carryItems = defs;
    state.audit.carryApplied = true;
    state.items = itemsFor(state.audit);
    if (defs.length && !answered) state.index = 0;
    else if (defs.length) state.index += defs.length;
    state.audit.total = state.items.length;
    return AuditDB.put('audits', state.audit).then(paint);
  }

  function openAudit(audit) {
    state.audit = audit;
    state.items = itemsFor(audit);
    state.index = Math.min(audit.cursor || 0, Math.max(0, state.items.length - 1));
    state.answers = {};
    state.screen = 'question';
    return AuditDB.all('answers').then(function (rows) {
      rows.forEach(function (row) {
        if (row.auditId === audit.id) state.answers[row.itemId] = row;
      });
      return paint();
    });
  }

  function loadAudits() {
    return AuditDB.all('audits').then(function (rows) {
      state.audits = rows.sort(function (a, b) { return a.startedAt < b.startedAt ? 1 : -1; });
    });
  }

  function speak() {
    var box = $('note');
    if (!box) return;
    var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) { box.focus(); return; }
    try {
      var rec = new Rec();
      rec.lang = 'en-US';
      rec.onresult = function (event) {
        var said = event.results[0][0].transcript;
        box.value = (box.value ? box.value.replace(/\s+$/, '') + ' ' : '') + said;
        box.dispatchEvent(new Event('input', { bubbles: true }));
      };
      rec.start();
    } catch (err) {
      box.focus();
    }
  }

  function onClick(event) {
    var el = event.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'store') {
      state.selected = el.getAttribute('data-store');
      var allowed = Fmt.cashiersFor(CL, state.selected, state.recentCashiers);
      if (state.cashierChoice !== '__other' && allowed.indexOf(state.cashierChoice) === -1) state.cashierChoice = '';
      if (state.openingChoice !== '__other' && allowed.indexOf(state.openingChoice) === -1) state.openingChoice = '';
      paint();
      return;
    }
    if (act === 'start') {
      var store = Fmt.storeByName(CL, state.selected);
      if (store && canStart()) startAudit(store);
      return;
    }
    if (act === 'resume') {
      var id = el.getAttribute('data-id');
      var audit = state.audits.filter(function (a) { return a.id === id; })[0];
      if (audit) openAudit(audit);
      return;
    }
    if (act === 'responsible') {
      var picked = itemNow();
      var chosen = answerNow(picked);
      var nextRole = Fmt.normalizeResponsible(el.getAttribute('data-value'));
      if (!nextRole) return;
      chosen.responsible = nextRole;
      chosen.updatedAt = new Date().toISOString();
      if (chosen.result || (chosen.photoIds && chosen.photoIds.length)) persist().then(paint);
      else paint();
      return;
    }
    if (act === 'choose') { choose(el.getAttribute('data-result')); return; }
    if (act === 'next') { next(); return; }
    if (act === 'forward') { goForward(); return; }
    if (act === 'back') { back(); return; }
    if (act === 'mic') { speak(); return; }
    if (act === 'loc') { toggleLoc(Number(el.getAttribute('data-n'))); return; }
    if (act === 'pick') { var cam = $('cam'); if (cam) cam.click(); return; }
    if (act === 'library') { var lib = $('lib'); if (lib) lib.click(); return; }
    if (act === 'flip') {
      var input = $('cam');
      if (!input) return;
      input.setAttribute('capture', input.getAttribute('capture') === 'user' ? 'environment' : 'user');
      return;
    }
    if (act === 'clear-photo') {
      var answer = answerNow();
      answer.photoIds = [];
      answer.updatedAt = new Date().toISOString();
      if (itemNow().kind === 'photo') answer.result = '';
      persist().then(paint);
      return;
    }
    if (act === 'share') { share(); return; }
    if (act === 'see-queue') { state.queueOpen = true; chrome(); return; }
    if (act === 'retry-save') { AuditSync.retry(''); return; }
    if (act === 'submit') { submit(); return; }
    if (act === 'jump') {
      var itemId = el.getAttribute('data-id');
      var idx = state.items.findIndex(function (it) { return it.id === itemId; });
      if (idx >= 0) { state.index = idx; state.screen = 'question'; paint(); }
    }
  }

  function onInput(event) {
    if (event.target.id === 'cashierOther' || event.target.id === 'openingOther') {
      if (event.target.id === 'openingOther') state.openingOther = event.target.value;
      else state.cashierOther = event.target.value;
      var startBtn = $('startBtn');
      if (startBtn) startBtn.disabled = !canStart();
      return;
    }
    if (event.target.id === 'openingOtherEdit') {
      state.openingOther = event.target.value;
      var openingTyped = String(state.openingOther || '').trim();
      if (!openingTyped) return;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { saveOpening(openingTyped); }, 400);
      return;
    }
    if (event.target.id === 'cashierOtherEdit') {
      state.cashierOther = event.target.value;
      var typed = String(state.cashierOther || '').trim();
      if (!typed) return;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { saveCashier(typed); }, 400);
      return;
    }
    var item = itemNow();
    if (!item) return;
    var answer = answerNow(item);
    if (event.target.id === 'note') {
      answer.note = event.target.value;
      answer.updatedAt = new Date().toISOString();
      AuditDB.put('answers', answer);
      refreshNextGate(item, answer);
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { persist(); }, 400);
    }
    if (event.target.id === 'temp') {
      var raw = event.target.value;
      if (raw === '') {
        answer.tempF = '';
        answer.tempFlag = false;
        answer.result = '';
      } else {
        answer.tempF = Number(raw);
        answer.tempFlag = Fmt.tempFlag(answer.tempF, CL.cooler.min, CL.cooler.max);
        answer.result = answer.tempFlag ? 'not_ok' : 'ok';
      }
      answer.updatedAt = new Date().toISOString();
      var box = $('flagBox');
      if (box) {
        box.innerHTML = answer.tempF === '' ? '' : (answer.tempFlag
          ? '<div class="flag" id="tempFlag">Outside ' + CL.cooler.min + '–' + CL.cooler.max + '°F. This will show as an issue.</div>'
          : '<div class="flag good" id="tempFlag">In the ' + CL.cooler.min + '–' + CL.cooler.max + '°F range.</div>');
      }
      refreshNextGate(item, answer);
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { persist(); }, 400);
    }
    if (event.target.id === 'timeIn' || event.target.id === 'timeOut') {
      answer[event.target.id] = event.target.value;
      answer.updatedAt = new Date().toISOString();
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { persist(); }, 400);
    }
  }

  function prefetch() {
    CL.stores.forEach(function (store) {
      AuditSync.read('carryover', { store: store.name }).then(function (res) {
        if (res && res.ok) AuditDB.meta('carry:' + store.name, res.items || []);
      });
    });
  }

  function boot() {
    document.title = ENV.appName;
    $('brandName').textContent = ENV.appName;
    $('avatar').textContent = CL.auditor.short;
    if (ENV.testMode) $('testBanner').hidden = false;
    AuditDB.open(ENV.storage).then(function () {
      return AuditSync.start(ENV);
    }).then(loadAudits).then(function () {
      AuditSync.onStatus(chrome);
      prefetch();
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
      return AuditDB.meta('recentCashiers');
    }).then(function (recent) {
      state.recentCashiers = recent || [];
      return AuditDB.meta('session');
    }).then(function (session) {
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
      $('screen').addEventListener('input', onInput);
      $('screen').addEventListener('change', function (event) {
        if (event.target.id === 'cam' || event.target.id === 'lib') onFile(event.target.files && event.target.files[0]);
        if (event.target.id === 'cashierPick' || event.target.id === 'openingPick') {
          if (event.target.id === 'openingPick') {
            state.openingChoice = event.target.value;
            if (state.openingChoice !== '__other') state.openingOther = '';
          } else {
            state.cashierChoice = event.target.value;
            if (state.cashierChoice !== '__other') state.cashierOther = '';
          }
          paint();
        }
        if (event.target.id === 'cashierEdit') {
          if (event.target.value === '__other') { state.editingCashier = true; paint(); return; }
          state.editingCashier = false;
          if (event.target.value) saveCashier(event.target.value).then(paint);
        }
        if (event.target.id === 'openingEdit') {
          if (event.target.value === '__other') { state.editingOpening = true; paint(); return; }
          state.editingOpening = false;
          if (event.target.value) saveOpening(event.target.value).then(paint);
        }
      });
      $('homeBtn').addEventListener('click', goHome);
      if (session && session.screen && session.screen !== 'home' && session.auditId) {
        var audit = state.audits.filter(function (a) { return a.id === session.auditId && a.status === 'in_progress'; })[0];
        if (audit) {
          state.index = session.index || 0;
          return openAudit(audit).then(function () {
            if (session.screen === 'summary') { state.screen = 'summary'; return paint(); }
          });
        }
      }
      return paint();
    });
  }

  window.AuditApp = {
    shareText: function () {
      if (!state.audit) return '';
      return Fmt.summaryText(viewAudit(), Fmt.countsOf(state.items, state.answers), Fmt.issueLines(state.items, state.answers), currentScore());
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
