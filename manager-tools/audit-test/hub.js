/* Role sign-in for the audit hub. Jonathan and Management each see only their pages. */
(function () {
  var ENV = window.AUDIT_ENV;
  var Fmt = window.AuditFormat;
  var icon = window.AuditIcons;
  var prefix = (ENV.storage || 'audit');
  var roleKey = prefix + ':hub-role';
  var hubPinKey = prefix + ':hub-pin';
  var state = {
    screen: 'role', role: '', digits: '', pin: '', message: '', shake: false, retry: false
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

  function paint() {
    var html = state.screen === 'checking' ? waitHtml()
      : state.screen === 'menu' ? menuHtml()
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
      roleButton('jonathan', 'Jonathan') +
      roleButton('management', 'Management') +
      '</div></div>';
  }

  function pinHtml() {
    var dots = '';
    for (var i = 0; i < 4; i++) dots += '<div class="dot' + (i < state.digits.length ? ' f' : '') + '"></div>';
    var keys = '';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) {
      keys += '<button class="key" type="button" data-key="' + n + '">' + n + '</button>';
    });
    keys += '<span></span><button class="key" type="button" data-key="0">0</button>' +
      '<button class="key ghost" type="button" data-key="del" aria-label="Delete">' + icon('backspace') + '</button>';
    var msg = state.retry
      ? '<button type="button" class="pin-msg" id="pinMsg" data-act="retry">Couldn\'t reach the server, tap to retry</button>'
      : '<p class="pin-msg" id="pinMsg">' + Fmt.esc(state.message) + '</p>';
    return '<div class="screen" data-screen="pin" style="align-items:center">' +
      '<div class="step-card" style="width:100%"><h2>Step 1: Select your role</h2>' +
      roleButton('jonathan', 'Jonathan') + roleButton('management', 'Management') + '</div>' +
      '<h2 class="step-two">Step 2: Enter your PIN</h2>' +
      '<div class="dots">' + dots + '</div>' + msg +
      '<div class="pad' + (state.shake ? ' shake' : '') + '">' + keys + '</div></div>';
  }

  function waitHtml() {
    return '<div class="screen" data-screen="checking" style="align-items:center"><div class="pin-title">Checking…</div><div class="spin" role="status" aria-label="Checking"></div></div>';
  }

  function tile(file, title, sub) {
    return '<a class="hub-tile" href="' + pageHref(file) + '"><span><b>' + title + '</b><span>' + sub + '</span></span><span class="hub-go" aria-hidden="true">›</span></a>';
  }

  function menuHtml() {
    var management = state.role === 'management';
    var who = management ? 'Management' : 'Jonathan';
    var tiles = management
      ? tile('review.html', 'Review', "Jonathan's audit review") +
        tile('check.html', 'Manager approval', 'Varun and Sanchari') +
        tile('cashiers.html', 'Cashier scores', 'Varun and Sanchari')
      : tile('index.html', 'Start store audit', 'Jonathan') +
        tile('myscores.html', 'My scores', 'Jonathan');
    return '<div class="screen" data-screen="menu" data-role="' + state.role + '">' +
      '<h1 style="font-size:28px;margin:14px 0 0">Store audit</h1>' +
      '<div class="reviewing-as">Signed in as ' + who + ' · <button type="button" data-act="switch">Switch role</button></div>' +
      '<nav class="hub-list" aria-label="Audit">' + tiles + '</nav></div>';
  }

  function markPin() {
    var dots = document.querySelectorAll('#screen .dot');
    if (state.screen !== 'pin' || dots.length !== 4) return false;
    for (var i = 0; i < 4; i++) dots[i].className = 'dot' + (i < state.digits.length ? ' f' : '');
    var msg = document.querySelector('#screen .pin-msg');
    if (msg && !state.retry) msg.textContent = state.message || '';
    var pad = document.querySelector('#screen .pad');
    if (pad) pad.className = 'pad' + (state.shake ? ' shake' : '');
    return true;
  }

  function press(key) {
    if (state.screen === 'checking') return;
    var wasRetry = state.retry;
    state.retry = false;
    if (key === 'del') state.digits = state.digits.slice(0, -1);
    else if (state.digits.length < 4) state.digits += key;
    state.shake = false;
    state.message = '';
    if (state.digits.length === 4) {
      state.pin = state.digits;
      state.screen = 'checking';
      paint();
      var pin = state.pin;
      var role = state.role;
      setTimeout(function () { auth(role, pin); }, 0);
      return;
    }
    if (wasRetry || !markPin()) paint();
  }

  function wrongPin() {
    state.digits = '';
    state.pin = '';
    state.retry = false;
    state.shake = true;
    state.screen = 'pin';
    state.message = 'That PIN is not right.';
    paint();
  }

  function keepPin() {
    state.retry = true;
    state.shake = false;
    state.message = '';
    state.screen = 'pin';
    state.digits = state.pin || state.digits;
    paint();
  }

  function auth(role, pin) {
    var action = role === 'jonathan' ? 'myScoresAuth' : 'checkAuth';
    AuditSync.read(action, { pin: pin }).then(function (res) {
      if (!res || !res.ok) {
        if (res && res.pin) wrongPin();
        else keepPin();
        return;
      }
      state.role = role;
      state.pin = pin;
      state.digits = '';
      state.message = '';
      state.retry = false;
      state.screen = 'menu';
      saveSession(role, pin);
      paint();
    });
  }

  function onClick(event) {
    var key = event.target.closest('[data-key]');
    if (key && state.screen === 'pin') { press(key.getAttribute('data-key')); return; }
    var act = event.target.closest('[data-act]');
    if (!act) return;
    var action = act.getAttribute('data-act');
    if (action === 'role') {
      state.role = act.getAttribute('data-role');
      state.digits = '';
      state.pin = '';
      state.message = '';
      state.retry = false;
      state.shake = false;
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
    if (action === 'switch') {
      clearSession();
      state.role = '';
      state.pin = '';
      state.digits = '';
      state.message = '';
      state.retry = false;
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
