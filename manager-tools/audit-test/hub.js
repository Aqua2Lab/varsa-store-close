/* Role sign-in for the audit hub. Cashier Audit and Management each choose their own PIN. */
(function () {
  var ENV = window.AUDIT_ENV;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var prefix = (ENV.storage || 'audit');
  var roleKey = prefix + ':hub-role';
  var hubPinKey = prefix + ':hub-pin';
  var LOCK_TEXT = 'Too many tries. Please wait 10 minutes and try again.';
  var state = {
    screen: 'role', role: '', digits: '', pin: '', message: '', shake: false, retry: false, locked: false,
    active: 'next', fields: { current: '', next: '', again: '' }, temporaryPin: ''
  };

  function $(id) { return document.getElementById(id); }

  function pageHref(file) {
    if (/(?:\?|&)mock=1(?:&|$)/.test(location.search)) return file + '?mock=1';
    return file;
  }

  function readStore(key) {
    try { return sessionStorage.getItem(key) || ''; } catch (err) { return ''; }
  }

  function writeStore(key, value) {
    try {
      if (value) sessionStorage.setItem(key, value);
      else sessionStorage.removeItem(key);
    } catch (err) { /* the signed-in menu still shows on this page */ }
  }

  function clearSession() {
    writeStore(roleKey, '');
    writeStore(hubPinKey, '');
    writeStore(prefix + ':jonathan-pin', '');
    writeStore(prefix + ':manager-pin', '');
    writeStore(prefix + ':review-pin', '');
  }

  function saveSession(role, pin) {
    writeStore(roleKey, role);
    writeStore(hubPinKey, pin);
    if (role === 'jonathan') {
      writeStore(prefix + ':jonathan-pin', pin);
      writeStore(prefix + ':manager-pin', '');
      writeStore(prefix + ':review-pin', '');
    } else {
      writeStore(prefix + ':manager-pin', pin);
      writeStore(prefix + ':review-pin', pin);
      writeStore(prefix + ':jonathan-pin', '');
    }
  }

  function blankFields() {
    state.fields = { current: '', next: '', again: '' };
    state.active = 'next';
    state.digits = '';
    state.message = '';
    state.shake = false;
    state.retry = false;
    state.locked = false;
  }

  function paint() {
    var html = state.screen === 'checking' ? waitHtml()
      : state.screen === 'menu' ? menuHtml()
      : state.screen === 'set' ? chooseHtml('set')
      : state.screen === 'change' ? chooseHtml('change')
      : state.screen === 'reset' ? resetHtml()
      : state.screen === 'reveal' ? revealHtml()
      : state.screen === 'pin' ? pinHtml()
      : roleHtml();
    $('screen').innerHTML = html;
  }

  function roleButton(role, label) {
    var on = state.role === role;
    return '<button class="step-person' + (on ? ' on' : '') + '" type="button" data-act="role" data-role="' + role + '">' +
      (on ? '<span aria-hidden="true">✓</span> ' : '') + label + '</button>';
  }

  function roleHtml() {
    return '<div class="screen" data-screen="role">' +
      '<h1 style="font-size:28px;margin:14px 0 0">Store audit</h1>' +
      '<div class="step-card"><h2>Step 1: Select your role</h2>' +
      roleButton('jonathan', 'Cashier Audit') +
      roleButton('management', 'Management') +
      '</div></div>';
  }

  function pinMessage() {
    if (state.retry) return '<button type="button" class="pin-msg" id="pinMsg" data-act="retry">Couldn\'t reach the server, tap to retry</button>';
    return '<p class="pin-msg" id="pinMsg">' + Fmt.esc(state.message) + '</p>';
  }

  function pinHtml() {
    var pad = Fmt.pinPad(state.digits, icon('backspace'));
    return '<div class="screen" data-screen="pin" data-locked="' + (state.locked ? '1' : '0') + '" style="align-items:center">' +
      '<div class="step-card" style="width:100%"><h2>Step 1: Select your role</h2>' +
      roleButton('jonathan', 'Cashier Audit') + roleButton('management', 'Management') + '</div>' +
      '<h2 class="step-two">Step 2: Enter your PIN</h2>' +
      '<div class="dots">' + pad.dots + '</div>' + pinMessage() +
      '<div class="pad' + (state.shake ? ' shake' : '') + '">' + pad.keys + '</div></div>';
  }

  function row(name, label) {
    var pad = Fmt.pinPad(state.fields[name] || '', '');
    return '<button class="pin-row' + (state.active === name ? ' on' : '') + '" type="button" data-act="field" data-field="' + name + '">' +
      '<b>' + label + '</b><div class="dots">' + pad.dots + '</div></button>';
  }

  function chooseHtml(kind) {
    var set = kind === 'set';
    var title = set ? 'Set your PIN' : 'Change PIN';
    var note = set
      ? 'Choose 4 to 6 digits. You will use this next time.'
      : 'Enter your current PIN, then a new one.';
    var rows = (set ? '' : row('current', 'Current PIN')) + row('next', 'New PIN') + row('again', 'Enter it again');
    var pad = Fmt.pinPad(state.fields[state.active] || '', icon('backspace'));
    return '<div class="screen" data-screen="' + kind + '">' +
      '<h1 style="font-size:28px;margin:8px 0 0">' + title + '</h1>' +
      '<p class="muted">' + note + '</p>' +
      '<div class="pin-rows">' + rows + '</div>' +
      pinMessage() +
      '<div class="pad compact' + (state.shake ? ' shake' : '') + '">' + pad.keys + '</div>' +
      '<button class="btn outline" type="button" data-act="cancel-pin" style="margin-top:12px">Cancel</button></div>';
  }

  function resetHtml() {
    var pad = Fmt.pinPad(state.digits, icon('backspace'));
    return '<div class="screen" data-screen="reset" style="align-items:center">' +
      '<h1 style="font-size:26px;margin:8px 0 0">Reset Cashier Audit PIN</h1>' +
      '<p class="muted" style="text-align:center">Enter the management PIN to create a temporary PIN for Cashier Audit.</p>' +
      '<div class="dots">' + pad.dots + '</div>' + pinMessage() +
      '<div class="pad compact' + (state.shake ? ' shake' : '') + '">' + pad.keys + '</div>' +
      '<button class="btn outline" type="button" data-act="cancel-pin" style="margin-top:12px">Cancel</button></div>';
  }

  function revealHtml() {
    return '<div class="screen" data-screen="reveal">' +
      '<h1 style="font-size:26px;margin:8px 0 0">Cashier Audit temporary PIN</h1>' +
      '<p class="muted">Shown once. Use this the next time you sign in, then choose a new PIN.</p>' +
      '<div class="temp-pin" data-temp="' + Fmt.esc(state.temporaryPin) + '">' + Fmt.esc(state.temporaryPin) + '</div>' +
      '<button class="btn navy" type="button" data-act="done-reset">Done</button></div>';
  }

  function waitHtml() {
    return '<div class="screen" data-screen="checking" style="align-items:center"><div class="pin-title">Checking…</div><div class="spin" role="status" aria-label="Checking"></div></div>';
  }

  function tile(file, title, sub) {
    return '<a class="hub-tile" href="' + pageHref(file) + '"><span><b>' + title + '</b><span>' + sub + '</span></span><span class="hub-go" aria-hidden="true">›</span></a>';
  }

  function actionTile(act, title, sub) {
    return '<button class="hub-tile" type="button" data-act="' + act + '"><span><b>' + title + '</b><span>' + sub + '</span></span><span class="hub-go" aria-hidden="true">›</span></button>';
  }

  function menuHtml() {
    var management = state.role === 'management';
    var who = management ? 'Management' : 'Cashier Audit';
    var tiles = management
      ? tile('review.html', 'Review', 'Cashier Audit review') +
        tile('check.html', 'Manager approval', 'Varun and Sanchari') +
        tile('cashiers.html', 'Cashier scores', 'Varun and Sanchari') +
        actionTile('change-pin', 'Change PIN', 'Choose a new management PIN') +
        actionTile('reset-jonathan', 'Reset Cashier Audit PIN', 'Create a temporary PIN')
      : tile('index.html', 'Start store audit', 'Cashier Audit') +
        tile('myscores.html', 'My scores', 'Cashier Audit') +
        actionTile('change-pin', 'Change PIN', 'Choose a new PIN');
    return '<div class="screen" data-screen="menu" data-role="' + state.role + '">' +
      '<h1 style="font-size:28px;margin:14px 0 0">Store audit</h1>' +
      '<div class="reviewing-as">Signed in as ' + who + ' · <button type="button" data-act="switch">Switch role</button></div>' +
      '<nav class="hub-list" aria-label="Audit">' + tiles + '</nav></div>';
  }

  function markPin() {
    var dots = document.querySelectorAll('#screen .dots .dot');
    if ((state.screen !== 'pin' && state.screen !== 'reset') || dots.length !== 6) return false;
    for (var i = 0; i < 6; i++) dots[i].className = 'dot' + (i < state.digits.length ? ' f' : '');
    var msg = document.querySelector('#screen .pin-msg');
    if (msg && !state.retry) msg.textContent = state.message || '';
    var go = document.querySelector('#screen [data-key="ok"]');
    if (go) go.className = state.digits.length >= 4 ? 'key go' : 'key go off';
    var pad = document.querySelector('#screen .pad');
    if (pad) pad.className = (state.screen === 'reset' ? 'pad compact' : 'pad') + (state.shake ? ' shake' : '');
    return true;
  }

  function markRows() {
    var rows = document.querySelectorAll('#screen .pin-row');
    if (!rows.length) return false;
    rows.forEach(function (row) {
      var name = row.getAttribute('data-field');
      var digits = state.fields[name] || '';
      row.className = 'pin-row' + (name === state.active ? ' on' : '');
      var dots = row.querySelectorAll('.dot');
      for (var i = 0; i < dots.length; i++) dots[i].className = 'dot' + (i < digits.length ? ' f' : '');
    });
    var go = document.querySelector('#screen [data-key="ok"]');
    if (go) go.className = (state.fields[state.active] || '').length >= 4 ? 'key go' : 'key go off';
    var msg = document.querySelector('#screen .pin-msg');
    if (msg && !state.retry) msg.textContent = state.message || '';
    return true;
  }

  function showLock(message) {
    state.locked = true;
    state.digits = '';
    state.retry = false;
    state.shake = false;
    state.message = message || LOCK_TEXT;
    state.screen = 'pin';
    paint();
  }

  function auth(role, pin) {
    var action = role === 'jonathan' ? 'myScoresAuth' : 'checkAuth';
    AuditSync.read(action, { pin: pin }).then(function (res) {
      if (res && res.locked) { showLock(res.error); return; }
      if (!res || !res.ok) {
        if (res && res.pin) {
          state.digits = '';
          state.pin = '';
          state.retry = false;
          state.shake = true;
          state.screen = 'pin';
          state.message = 'That PIN is not right.';
          paint();
        } else {
          state.retry = true;
          state.shake = false;
          state.message = '';
          state.screen = 'pin';
          state.digits = pin;
          paint();
        }
        return;
      }
      state.role = role;
      state.pin = pin;
      state.digits = '';
      state.message = '';
      state.retry = false;
      state.locked = false;
      if (res.mustSetPin) {
        blankFields();
        state.pin = pin;
        state.role = role;
        state.active = 'next';
        state.screen = 'set';
        paint();
        return;
      }
      saveSession(role, pin);
      state.screen = 'menu';
      paint();
    });
  }

  function submitFields() {
    var set = state.screen === 'set';
    var current = set ? state.pin : state.fields.current;
    var problem = Fmt.pinProblem(state.fields.next, current);
    if (!set && state.fields.current.length < 4) {
      state.message = 'Enter your current PIN.';
      state.active = 'current';
      paint();
      return;
    }
    if (problem) {
      state.message = problem;
      state.shake = true;
      state.active = 'next';
      state.fields.next = '';
      state.fields.again = '';
      paint();
      return;
    }
    if (state.fields.next !== state.fields.again) {
      state.message = 'Those PINs don\'t match.';
      state.shake = true;
      state.active = 'again';
      state.fields.again = '';
      paint();
      return;
    }
    state.screen = 'checking';
    state.message = '';
    paint();
    var body = set
      ? { action: 'pinSet', role: state.role, pin: state.pin, newPin: state.fields.next, confirm: state.fields.again }
      : { action: 'pinChange', role: state.role, currentPin: state.fields.current, newPin: state.fields.next, confirm: state.fields.again };
    var nextPin = state.fields.next;
    AuditSync.post(body).then(function (res) {
      if (res && res.locked) { showLock(res.error); return; }
      if (!res || !res.ok) {
        state.screen = set ? 'set' : 'change';
        state.message = (res && res.error) || 'Couldn\'t save that PIN. Try again.';
        state.shake = true;
        paint();
        return;
      }
      state.pin = nextPin;
      saveSession(state.role, nextPin);
      blankFields();
      state.screen = 'menu';
      paint();
    });
  }

  function advanceField() {
    var order = state.screen === 'set' ? ['next', 'again'] : ['current', 'next', 'again'];
    var at = order.indexOf(state.active);
    if (at < order.length - 1) {
      state.active = order[at + 1];
      if (!markRows()) paint();
      return;
    }
    submitFields();
  }

  function pressField(key) {
    var next = Fmt.pinEntry(state.fields[state.active], key);
    state.fields[state.active] = next.digits;
    state.message = '';
    state.shake = false;
    if (next.submit) { advanceField(); return; }
    if (!markRows()) paint();
  }

  function pressSingle(key, mode) {
    if (state.locked) return;
    var next = Fmt.pinEntry(state.digits, key);
    state.digits = next.digits;
    state.message = state.retry ? state.message : '';
    state.retry = false;
    state.shake = false;
    if (!next.submit) {
      if (!markPin()) paint();
      return;
    }
    var pin = state.digits;
    state.screen = 'checking';
    paint();
    setTimeout(function () {
      if (mode === 'reset') resetJonathan(pin);
      else auth(state.role, pin);
    }, 0);
  }

  function resetJonathan(pin) {
    AuditSync.post({ action: 'pinResetJonathan', pin: pin }).then(function (res) {
      if (res && res.locked) { showLock(res.error); return; }
      if (!res || !res.ok) {
        state.screen = 'reset';
        state.digits = '';
        state.shake = true;
        state.message = (res && (res.locked ? res.error : res.pin ? 'That PIN is not right.' : res.error)) || 'That PIN is not right.';
        paint();
        return;
      }
      state.temporaryPin = res.temporaryPin || '';
      state.digits = '';
      state.message = '';
      state.screen = 'reveal';
      paint();
    });
  }

  function onClick(event) {
    var key = event.target.closest('[data-key]');
    if (key && (state.screen === 'pin' || state.screen === 'reset')) {
      pressSingle(key.getAttribute('data-key'), state.screen === 'reset' ? 'reset' : 'sign');
      return;
    }
    if (key && (state.screen === 'set' || state.screen === 'change')) {
      pressField(key.getAttribute('data-key'));
      return;
    }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var action = act.getAttribute('data-act');
    if (action === 'field') {
      state.active = act.getAttribute('data-field');
      state.message = '';
      if (!markRows()) paint();
      return;
    }
    if (action === 'role') {
      state.role = act.getAttribute('data-role');
      blankFields();
      state.screen = 'pin';
      paint();
      return;
    }
    if (action === 'retry') {
      state.retry = false;
      state.screen = 'checking';
      paint();
      var pin = state.pin;
      var role = state.role;
      setTimeout(function () { auth(role, pin); }, 0);
      return;
    }
    if (action === 'change-pin') {
      blankFields();
      state.active = 'current';
      state.screen = 'change';
      paint();
      return;
    }
    if (action === 'reset-jonathan') {
      blankFields();
      state.digits = '';
      state.screen = 'reset';
      paint();
      return;
    }
    if (action === 'cancel-pin' || action === 'done-reset') {
      state.temporaryPin = '';
      state.message = '';
      state.screen = 'menu';
      paint();
      return;
    }
    if (action === 'switch') {
      clearSession();
      blankFields();
      state.role = '';
      state.pin = '';
      state.screen = 'role';
      paint();
    }
  }

  function boot() {
    if ($('brandName')) $('brandName').textContent = ENV.appName;
    if (ENV.testMode && $('testBanner')) $('testBanner').hidden = false;
    AuditDB.open(ENV.storage).then(function () { return AuditSync.start(ENV); }).then(function () {
      AuditSync.warm();
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
      $('screen').addEventListener('click', onClick);
      var savedRole = readStore(roleKey);
      var savedPin = readStore(hubPinKey);
      if ((savedRole === 'jonathan' || savedRole === 'management') && savedPin) {
        state.role = savedRole;
        state.pin = savedPin;
        state.screen = 'menu';
      }
      paint();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
