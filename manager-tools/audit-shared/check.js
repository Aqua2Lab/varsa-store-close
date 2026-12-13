/* Manager check. Varun or Sanchari re-walk Jonathan's audit. His answers stay hidden until the end. */
(function () {
  var ENV = window.AUDIT_ENV;
  var CL = window.AUDIT_CHECKLIST;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var state = {
    screen: 'pin', digits: '', pin: '', message: '', shake: false, fails: 0, lockedUntil: 0,
    checker: '', store: '', date: '', mode: '', audit: null, items: [], index: 0,
    check: null, answers: {}, urls: {}, facing: 'environment'
  };

  function $(id) { return document.getElementById(id); }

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
  function answerNow(item) {
    item = item || itemNow();
    if (!item) return null;
    var id = state.check.id + '|' + item.id;
    if (!state.answers[item.id]) {
      state.answers[item.id] = { id: id, checkId: state.check.id, auditId: state.check.auditId, itemId: item.id, result: '', note: '', photoIds: [], photo1: '', updatedAt: '' };
    }
    return state.answers[item.id];
  }

  function canAdvance(item, answer) {
    if (!item || !answer || !answer.result) return false;
    var photos = answer.photoIds || [];
    if ((item.kind === 'photo' || item.photo === 'required') && !photos.length) return false;
    if (item.kind === 'temp' && (answer.tempF === '' || answer.tempF == null || !photos.length)) return false;
    if (answer.result === 'ok') return true;
    if (!String(answer.note || '').trim()) return false;
    if (item.photo === 'issue' && !photos.length) return false;
    return true;
  }

  function bodyCheck() {
    var body = {
      id: state.check.id, auditId: state.check.auditId, store: state.check.store, date: state.check.date,
      checker: state.check.checker, mode: state.check.mode, startedAt: state.check.startedAt,
      finishedAt: state.check.finishedAt || '', status: state.check.status, updatedAt: state.check.updatedAt
    };
    if (state.check.status === 'complete' && state.check.accuracy != null) body.accuracy = state.check.accuracy;
    return body;
  }

  function persist(opts) {
    opts = opts || {};
    var item = itemNow();
    var answer = item ? answerNow(item) : null;
    if (answer && !answer.updatedAt) answer.updatedAt = new Date().toISOString();
    state.check.updatedAt = new Date().toISOString();
    var writes = [AuditDB.put('checks', state.check)];
    if (answer) writes.push(AuditDB.put('checkAnswers', answer));
    return Promise.all(writes).then(function () {
      return AuditSync.enqueue({
        dedupeKey: 'check:' + state.check.id,
        kind: 'answer',
        payload: { action: 'saveCheck', pin: state.pin, check: bodyCheck() }
      });
    }).then(function () {
      if (!answer) return;
      return AuditSync.enqueue({
        dedupeKey: 'checkans:' + state.check.id + ':' + answer.itemId,
        kind: 'answer',
        payload: { action: 'saveCheckAnswer', pin: state.pin, check: bodyCheck(), answer: { itemId: answer.itemId, result: answer.result, note: answer.note, updatedAt: answer.updatedAt } }
      });
    }).then(function () {
      if (!opts.photo || !answer) return;
      var photo = (answer.photoIds || [])[0];
      if (!photo) return;
      return AuditSync.enqueue({
        dedupeKey: 'checkphoto:' + state.check.id + ':' + answer.itemId,
        kind: 'photo',
        photoId: photo.id,
        slot: 1,
        payload: { action: 'saveCheckAnswer', pin: state.pin, check: bodyCheck(), answer: { itemId: answer.itemId, updatedAt: answer.updatedAt }, photo: { slot: 1 } }
      });
    });
  }

  function paint() {
    chrome();
    var html = state.screen === 'pin' ? pinHtml() : state.screen === 'setup' ? setupHtml() : state.screen === 'mode' ? modeHtml() : state.screen === 'summary' ? summaryHtml() : questionHtml();
    $('screen').innerHTML = html;
  }

  function pinHtml() {
    if (!AuditSync.getStatus().configured) {
      return '<div class="screen" data-screen="pin"><div class="pin-title">Manager check</div><p class="muted">Not connected yet.</p></div>';
    }
    var dots = '';
    for (var i = 0; i < 4; i++) dots += '<div class="dot' + (i < state.digits.length ? ' f' : '') + '"></div>';
    var keys = '';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) { keys += '<button class="key" type="button" data-key="' + n + '">' + n + '</button>'; });
    keys += '<span></span><button class="key" type="button" data-key="0">0</button><button class="key ghost" type="button" data-key="del" aria-label="Delete">' + icon('backspace') + '</button>';
    return '<div class="screen" data-screen="pin" style="align-items:center"><div class="lock">' + icon('lock') + '</div>' +
      '<div class="pin-title">Manager check</div><p class="muted" style="text-align:center">Enter the manager PIN<br>Varun and Sanchari only</p><div class="dots">' + dots + '</div>' +
      '<p class="pin-msg">' + Fmt.esc(state.message) + '</p><div class="pad' + (state.shake ? ' shake' : '') + '">' + keys + '</div>' +
      '<a class="back-link" href="index.html">‹ Back to audit</a></div>';
  }

  function setupHtml() {
    var names = CL.checkers.map(function (name) {
      return '<button class="card store' + (state.checker === name ? ' on' : '') + '" type="button" data-act="checker" data-name="' + Fmt.esc(name) + '"><b>' + Fmt.esc(name) + '</b></button>';
    }).join('');
    var stores = CL.stores.map(function (store) {
      return '<button class="card store' + (state.store === store.name ? ' on' : '') + '" type="button" data-act="store" data-store="' + Fmt.esc(store.name) + '"><b>' + Fmt.esc(store.name) + '</b></button>';
    }).join('');
    return '<div class="screen" data-screen="setup"><h1 style="font-size:26px;margin:8px 0">Manager check</h1>' +
      '<p class="muted">Check Jonathan\'s finished audit. His answers stay hidden until you are done.</p>' +
      '<div class="label">Who is checking</div>' + names +
      '<div class="label">Store</div>' + stores +
      '<div class="label">Date</div><input id="checkDate" type="date" value="' + Fmt.esc(state.date) + '" style="height:52px;border-radius:14px;border:1.5px solid #C9D3DF;padding:0 12px;font-size:16px">' +
      '<div class="stack-bottom"><button class="btn navy" type="button" id="loadAudit" data-act="load"' + (state.checker && state.store ? '' : ' disabled') + '>Load Jonathan\'s audit</button></div></div>';
  }

  function modeHtml() {
    return '<div class="screen" data-screen="mode"><div class="store-chip">' + Fmt.esc(state.audit.store + ' · ' + Fmt.formatShort(state.audit.date)) + '</div>' +
      '<h1 style="font-size:26px">How do you want to check?</h1><p class="muted">' + state.itemsAll.length + ' items in Jonathan\'s audit.</p>' +
      '<button class="btn navy" type="button" data-act="full" style="margin-top:16px">Full check</button>' +
      '<button class="btn outline" type="button" data-act="quick" style="margin-top:10px">Quick spot check · 10 items</button></div>';
  }

  function questionHtml() {
    var item = itemNow();
    var answer = answerNow(item);
    var n = state.index + 1;
    var total = state.items.length;
    var head = '<div class="screen" data-screen="question" data-item="' + Fmt.esc(item.id) + '" data-prompt="' + Fmt.esc(item.prompt) + '">' +
      '<div class="row-between"><span class="store-chip">' + Fmt.esc(state.check.checker) + '</span><span class="small muted">Question ' + n + ' of ' + total + '</span></div>' +
      '<h2 style="margin:10px 0 0">' + Fmt.esc(item.section ? item.section + ' · ' + item.prompt : item.prompt) + '</h2>';
    if (item.kind === 'photo' || item.photo === 'required' || item.kind === 'temp') return head + photoBlock(item, answer) + nav(item, answer) + '</div>';
    if (answer.result === 'not_ok' || answer.result === 'fixed') return head + follow(item, answer) + '</div>';
    return head + '<div class="answers">' + big('ok') + big('not_ok') + big('fixed') + '<button class="back-link" type="button" data-act="back">‹ Back</button></div></div>';
  }

  function big(kind) {
    var cls = kind === 'ok' ? 'ok' : kind === 'not_ok' ? 'nok' : 'fix';
    var label = kind === 'ok' ? 'OK' : kind === 'not_ok' ? 'Not OK' : 'Fixed';
    return '<button class="ans ' + cls + '" type="button" data-act="choose" data-result="' + kind + '">' + label + '</button>';
  }

  function follow(item, answer) {
    var src = thumb(answer);
    return '<div class="sel-row">' + sel('ok', answer) + sel('not_ok', answer) + sel('fixed', answer) + '</div>' +
      '<div class="field-lbl"><span>What did you find?</span></div><div class="note"><textarea id="note">' + Fmt.esc(answer.note || '') + '</textarea>' +
      '<button class="mic" type="button" data-act="mic" aria-label="Speak">' + icon('mic') + '</button></div>' +
      '<div class="photo-row" style="margin-top:12px"><button class="cam-btn" type="button" data-act="pick">' + icon('camera') + 'Add photo</button>' +
      (src ? '<div class="thumb"><img alt="" src="' + Fmt.esc(src) + '"></div>' : '') + '</div>' +
      nav(item, answer) + '<input id="cam" class="hidden-file" type="file" accept="image/*" capture="environment">';
  }

  function sel(kind, answer) {
    var cls = kind === 'ok' ? 'ok' : kind === 'not_ok' ? 'nok' : 'fix';
    var on = answer.result === kind ? ' on' : '';
    var label = kind === 'ok' ? 'OK' : kind === 'not_ok' ? 'Not OK' : 'Fixed';
    return '<button class="sel ' + cls + on + '" type="button" data-act="choose" data-result="' + kind + '">' + label + '</button>';
  }

  function photoBlock(item, answer) {
    var src = thumb(answer);
    var temp = item.kind === 'temp' ? '<input id="temp" type="number" inputmode="decimal" placeholder="°F" value="' + Fmt.esc(answer.tempF == null ? '' : answer.tempF) + '" style="height:58px;border-radius:16px;border:1.5px solid #C9D3DF;font-size:28px;font-weight:800;text-align:center;margin-top:12px">' : '';
    return temp + '<div class="vf">' + (src ? '<img alt="" src="' + Fmt.esc(src) + '">' : '') + '</div>' +
      '<div class="shutter-row"><button class="shutter" type="button" data-act="pick" aria-label="Take photo"></button></div>' +
      '<div class="hint">A photo is required on this step.</div><input id="cam" class="hidden-file" type="file" accept="image/*" capture="environment">';
  }

  function nav(item, answer) {
    return '<div class="stack-bottom"><button class="btn navy" id="nextBtn" type="button" data-act="next"' + (canAdvance(item, answer) ? '' : ' disabled') + '>Next ›</button>' +
      '<button class="back-link" type="button" data-act="back">‹ Back</button></div>';
  }

  function thumb(answer) {
    var photo = answer.photoIds && answer.photoIds[0];
    return photo && state.urls[photo.id] ? state.urls[photo.id] : '';
  }

  function summaryHtml() {
    var scored = state.scored || { score: null, band: null, mismatches: [] };
    var band = scored.band || { name: '', color: Fmt.SCORE_GRAY };
    var html = '<div class="screen" data-screen="summary" data-accuracy="' + (scored.score == null ? '' : scored.score) + '">' +
      '<div class="store-chip">' + Fmt.esc(state.check.checker + ' · ' + state.check.store) + '</div>' +
      '<div class="score-wrap"><div class="big-score" style="color:' + band.color + '">' + (scored.score == null ? '–' : scored.score) + '</div>' +
      '<div class="band-label" style="color:' + band.color + '">' + Fmt.esc(band.name) + '</div><div class="small" style="color:' + Fmt.SCORE_GRAY + '">Accuracy</div></div>' +
      '<div class="label">Mismatches (' + scored.mismatches.length + ')</div>';
    if (!scored.mismatches.length) html += '<div class="card" style="padding:14px">No mismatches.</div>';
    scored.mismatches.forEach(function (row) {
      html += '<div class="card" style="padding:12px;margin-bottom:8px"><b>' + Fmt.esc(row.prompt) + '</b>' +
        '<div class="small" style="margin-top:4px">Jonathan: ' + Fmt.esc(Fmt.resultLabel(row.jonathan)) + ' · You: ' + Fmt.esc(Fmt.resultLabel(row.manager)) + '</div>' +
        '<div class="small" style="color:' + Fmt.SCORE_NAVY + ';font-weight:800">' + Fmt.esc(row.kind === 'missed' ? 'Missed issue' : 'False alarm') + '</div></div>';
    });
    return html + '<a class="btn navy" style="margin-top:16px" href="review.html">Done</a></div>';
  }

  function choose(result) {
    var answer = answerNow();
    answer.result = result;
    answer.updatedAt = new Date().toISOString();
    if (result === 'ok' && itemNow().kind !== 'photo' && itemNow().kind !== 'temp' && itemNow().photo !== 'required') {
      persist().then(advance);
      return;
    }
    persist().then(paint);
  }

  function advance() {
    if (state.index < state.items.length - 1) {
      state.index += 1;
      state.check.cursor = state.index;
      AuditDB.put('checks', state.check).then(paint);
      return;
    }
    finish();
  }

  function finish() {
    AuditSync.read('checkResults', { pin: state.pin, auditId: state.check.auditId }).then(function (res) {
      var byId = {};
      ((res && res.answers) || []).forEach(function (row) { byId[row.itemId] = row; });
      var pairs = state.items.map(function (item) {
        var jon = byId[item.id] || {};
        var mine = state.answers[item.id] || {};
        return {
          itemId: item.id, prompt: item.prompt, section: item.section || '',
          jonathan: jon.result, manager: mine.result,
          jonathanNote: jon.note || '', managerNote: mine.note || '',
          jonathanPhoto: jon.photo1 || '', managerPhoto: mine.photo1 || ''
        };
      });
      state.scored = Fmt.accuracyScore(CL, pairs);
      state.check.status = 'complete';
      state.check.finishedAt = new Date().toISOString();
      state.check.accuracy = state.scored.score;
      state.check.updatedAt = state.check.finishedAt;
      state.screen = 'summary';
      persist().then(paint);
    });
  }

  function startMode(mode) {
    var items = state.itemsAll.slice();
    if (mode === 'quick') items = spot(items, 10);
    state.mode = mode;
    state.items = items;
    state.index = 0;
    state.answers = {};
    state.check = {
      id: Fmt.uid('chk'), auditId: state.audit.id, store: state.audit.store, date: state.audit.date,
      checker: state.checker, mode: mode, startedAt: new Date().toISOString(), finishedAt: '',
      status: 'in_progress', accuracy: '', cursor: 0, updatedAt: new Date().toISOString()
    };
    state.screen = 'question';
    persist().then(paint);
  }

  function spot(items, count) {
    var pool = [];
    items.forEach(function (item) {
      var weight = Fmt.itemWeight(CL, item.id);
      for (var i = 0; i < weight; i++) pool.push(item);
    });
    var chosen = [];
    var seen = {};
    var guard = 0;
    while (chosen.length < count && chosen.length < items.length && pool.length && guard < 400) {
      guard++;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      if (seen[pick.id]) continue;
      seen[pick.id] = true;
      chosen.push(pick);
    }
    return chosen;
  }

  function decorate(rows) {
    var weekday = Fmt.ctParts(state.date + 'T16:00:00Z').weekday;
    var local = {};
    Fmt.visibleItems(CL, state.store, weekday).forEach(function (item) { local[item.id] = item; });
    return rows.map(function (row) {
      var item = local[row.itemId];
      if (!item) {
        return { id: row.itemId, prompt: row.prompt, section: row.section || '', kind: 'check', photo: '', locator: '' };
      }
      return {
        id: item.id, prompt: item.prompt, section: row.section || Fmt.sectionHeading(item),
        kind: item.kind || 'check', photo: item.photo || '', locator: item.locator || '', locatorOptional: !!item.locatorOptional
      };
    });
  }

  function onFile(file) {
    if (!file) return;
    var item = itemNow();
    var answer = answerNow(item);
    AuditPhotos.compressFile(file).then(function (out) {
      var id = Fmt.uid('pic');
      return AuditDB.put('photos', { id: id, blob: out.blob, auditId: state.check.id, itemId: item.id }).then(function () {
        state.urls[id] = URL.createObjectURL(out.blob);
        answer.photoIds = [{ id: id, slot: 1 }];
        if (item.kind === 'photo' || item.photo === 'required') answer.result = answer.result || 'photo';
        answer.updatedAt = new Date().toISOString();
        return persist({ photo: 1 });
      });
    }).then(paint);
  }

  function onClick(event) {
    var key = event.target.closest('[data-key]');
    if (key && state.screen === 'pin') {
      var name = key.getAttribute('data-key');
      if (Date.now() < state.lockedUntil) return;
      if (name === 'del') state.digits = state.digits.slice(0, -1);
      else if (state.digits.length < 4) state.digits += name;
      if (state.digits.length === 4) {
        state.pin = state.digits;
        AuditSync.read('checkAuth', { pin: state.pin }).then(function (res) {
          if (res && res.pin) {
            state.fails += 1;
            state.digits = '';
            state.shake = true;
            state.message = 'That PIN is not right.';
            paint();
            return;
          }
          if (!res || !res.ok) { state.message = 'Not connected yet.'; state.digits = ''; paint(); return; }
          state.screen = 'setup';
          paint();
        });
        return;
      }
      paint();
      return;
    }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var action = act.getAttribute('data-act');
    if (action === 'checker') { state.checker = act.getAttribute('data-name'); paint(); return; }
    if (action === 'store') { state.store = act.getAttribute('data-store'); paint(); return; }
    if (action === 'load') {
      state.date = ($('checkDate') && $('checkDate').value) || state.date;
      AuditSync.read('checkSource', { pin: state.pin, store: state.store, date: state.date }).then(function (res) {
        if (!res || !res.ok) { state.message = 'Not connected yet.'; paint(); return; }
        if (!res.audit) { state.message = 'No finished audit for that store on that day.'; state.screen = 'setup'; paint(); return; }
        state.audit = res.audit;
        state.itemsAll = decorate(res.items || []);
        state.screen = 'mode';
        paint();
      });
      return;
    }
    if (action === 'full' || action === 'quick') { startMode(action === 'quick' ? 'quick' : 'full'); return; }
    if (action === 'choose') { choose(act.getAttribute('data-result')); return; }
    if (action === 'next') { if (canAdvance(itemNow(), answerNow())) persist().then(advance); return; }
    if (action === 'back') {
      if (state.index === 0) { state.screen = 'mode'; paint(); return; }
      state.index -= 1;
      paint();
      return;
    }
    if (action === 'pick') { var cam = $('cam'); if (cam) cam.click(); return; }
    if (action === 'mic') {
      var box = $('note');
      var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!box || !Rec) { if (box) box.focus(); return; }
      try {
        var rec = new Rec();
        rec.onresult = function (ev) { box.value = (box.value ? box.value + ' ' : '') + ev.results[0][0].transcript; box.dispatchEvent(new Event('input', { bubbles: true })); };
        rec.start();
      } catch (err) { box.focus(); }
    }
  }

  function onInput(event) {
    var item = itemNow();
    if (!item) return;
    var answer = answerNow(item);
    if (event.target.id === 'note') answer.note = event.target.value;
    if (event.target.id === 'temp') {
      answer.tempF = event.target.value === '' ? '' : Number(event.target.value);
      answer.result = answer.tempF === '' ? '' : (Fmt.tempFlag(answer.tempF, CL.cooler.min, CL.cooler.max) ? 'not_ok' : 'ok');
    }
    answer.updatedAt = new Date().toISOString();
    var next = $('nextBtn');
    if (next) next.disabled = !canAdvance(item, answer);
    clearTimeout(onInput.t);
    onInput.t = setTimeout(function () { persist(); }, 400);
  }

  function boot() {
    document.title = 'Manager check · ' + ENV.appName;
    $('brandName').textContent = ENV.appName;
    if (ENV.testMode) $('testBanner').hidden = false;
    state.date = Fmt.ctParts(new Date()).date;
    AuditDB.open(ENV.storage).then(function () { return AuditSync.start(ENV); }).then(function () {
      AuditSync.onStatus(chrome);
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
      $('screen').addEventListener('click', onClick);
      $('screen').addEventListener('input', onInput);
      $('screen').addEventListener('change', function (event) {
        if (event.target.id === 'cam' && event.target.files && event.target.files[0]) onFile(event.target.files[0]);
        if (event.target.id === 'checkDate') state.date = event.target.value;
      });
      paint();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
