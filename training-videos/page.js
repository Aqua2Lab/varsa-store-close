/* Training videos. Uses the same Employee Portal email, password, and session as hours. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var SESSION_MS = 12 * 60 * 60 * 1000;
  var DEMO_SALT = 'portal-demo-salt';
  var DEMO_PASSWORD = 'portal-demo';
  var DEMO_PASSWORD_HASH = 'd6b33d3b8361ca79bd5bc68de06fcca4f470dcea9bf9541fde12355c481f5b5e';
  var ADMIN_EMAILS = ['varun.shah@gmail.com', 'sancharighosh1980@gmail.com'];
  var LEADER_KEYS = ['manager', 'mgr', 'leader', 'owner', 'ceo', 'director'];
  var SUPPORT_KEYS = ['store support', 'stocking', 'maintenance', 'utility'];
  var catalog = root.VARSA_TRAINING_VIDEOS || {};
  var videos = catalog.VIDEOS || [];

  function emailKey(v) { return String(v || '').trim().toLowerCase(); }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function appConfig() {
    if (typeof PORTAL_CONFIG !== 'undefined') return PORTAL_CONFIG;
    return {};
  }
  function adminEmails() {
    return (appConfig().ADMIN_EMAILS || ADMIN_EMAILS).map(emailKey);
  }
  function isSupportTitle(role) {
    var s = String(role == null ? '' : role).trim().toLowerCase();
    if (!s) return false;
    if (s === 'support' || s === 'store support & stocking' || s === 'store support and stocking') return true;
    var i;
    for (i = 0; i < SUPPORT_KEYS.length; i++) if (s.indexOf(SUPPORT_KEYS[i]) !== -1) return true;
    return false;
  }
  function canonicalRole(role) {
    var s = String(role == null ? '' : role).trim().toLowerCase();
    if (!s) return '';
    var i;
    for (i = 0; i < LEADER_KEYS.length; i++) if (s.indexOf(LEADER_KEYS[i]) !== -1) return 'manager';
    if (s === 'cashier' || s === 'store closer' || s.indexOf('store closer') !== -1) return 'cashier';
    if (isSupportTitle(s)) return 'support';
    return '';
  }
  function portalRole(person) {
    var email = emailKey(person && person.email);
    if (adminEmails().indexOf(email) !== -1) return 'admin';
    var mapped = canonicalRole(person && (person.title || person.role));
    if (mapped === 'manager') return 'manager';
    if (mapped === 'support' || (person && person.role === 'support')) return 'support';
    return 'cashier';
  }
  function passwordMaterial(salt, password) { return String(salt) + ':' + String(password); }
  function sha256Hex(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return b.toString(16).padStart(2, '0');
      }).join('');
    });
  }
  function sameHex(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    var diff = 0, i;
    for (i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }
  function demoPeople() {
    return [
      { empId: 'EMP-1001', name: 'Jonathan Cowan', email: 'danellj22@gmail.com', title: 'Store Manager', store: 'Thomasville Chevron' },
      { empId: 'EMP-1002', name: 'Miracle McRae', email: 'miraclemcrae001@gmail.com', title: 'Cashier', store: 'Thomasville Chevron' },
      { empId: 'EMP-1020', name: 'Varun Shah', email: 'varun.shah@gmail.com', title: 'Service Delivery Leader', store: '' },
      { empId: 'EMP-1021', name: 'Sanchari Shah', email: 'sancharighosh1980@gmail.com', title: 'Sr Manager', store: '' },
      { empId: 'EMP-1019', name: 'Letavia Evans', email: 'myaevans23@icloud.com', title: 'Cashier', store: 'Thomasville Outrun' },
      { empId: 'EMP-1022', name: 'Calvin Rich', email: 'rich.x0423@gmail.com', title: 'Store Support & Stocking', store: 'Thomasville Chevron' }
    ].map(function (p) {
      p.role = portalRole(p);
      return p;
    });
  }

  var API = {
    SESSION_KEY: SESSION_KEY,
    portalRole: portalRole,
    driveFileId: catalog.driveFileId,
    playerKind: catalog.playerKind,
    playerSrc: catalog.playerSrc
  };
  root.VARSA_TRAINING_VIDEOS_PAGE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (!root.document) return;

  var state = {
    demo: qs('demo') === '1',
    user: null,
    token: '',
    loading: true,
    login: { email: '', error: '', showPassword: false }
  };

  function homeHref() { return state.demo ? '../?demo=1' : '../'; }
  function parentHref() {
    var nav = root.VARSA_CASHIER_NAV;
    if (nav && nav.isLeader && nav.isLeader()) return homeHref();
    return '../cashier-ops/?menu=training' + (state.demo ? '&demo=1' : '');
  }
  function hoursHref() { return state.demo ? '../portal/?demo=1#hours' : '../portal/#hours'; }
  function handoverHref() { return state.demo ? '../training/cash-box-handover/?demo=1' : '../training/cash-box-handover/'; }
  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || data.demo !== state.demo || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function saveSession() {
    try {
      if (!state.user) {
        localStorage.removeItem(SESSION_KEY);
        return;
      }
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        demo: state.demo,
        token: state.token,
        user: state.user,
        exp: Date.now() + SESSION_MS
      }));
    } catch (e) {}
  }
  function clearSession() {
    state.user = null;
    state.token = '';
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function applyUser(user, token) {
    state.user = {
      email: user.email,
      name: user.name,
      empId: user.empId || '',
      role: user.role || portalRole(user),
      title: user.title || '',
      store: user.store || ''
    };
    state.token = token || '';
    state.login.error = '';
    saveSession();
  }
  function postJson(action, payload) {
    var url = String((appConfig().WEB_APP_URL) || '').trim();
    if (!url) return Promise.resolve({ ok: false, error: 'The portal API URL is not set yet.' });
    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }
  function personByEmail(email) {
    var key = emailKey(email);
    var people = demoPeople();
    var i;
    for (i = 0; i < people.length; i++) if (emailKey(people[i].email) === key) return people[i];
    return null;
  }
  function brandHeader(extra) {
    return '<header class="topbar"><a class="brand-lockup" href="' + h(homeHref()) + '" style="color:inherit;text-decoration:none"><span class="mark" aria-hidden="true">V</span>' +
      '<div class="brand-copy"><p class="brand-title">Varsa Portal</p><p class="brand-sub">Thomasville</p></div></a>' +
      (extra || '<a class="back home" id="home" href="' + h(homeHref()) + '">Home</a>') + '</header>';
  }
  function passwordField() {
    var type = state.login.showPassword ? 'text' : 'password';
    return '<label for="login-password">Password</label><div class="password-row">' +
      '<input id="login-password" type="' + type + '" autocomplete="current-password">' +
      '<button type="button" class="toggle-pass" id="toggle-password">' + (state.login.showPassword ? 'Hide' : 'Show') + '</button></div>';
  }
  function renderLogin() {
    var err = state.login.error ? '<div class="flash" role="alert">' + h(state.login.error) + '</div>' : '';
    document.getElementById('app').innerHTML =
      brandHeader() +
      '<div class="auth-wrap">' +
      (state.demo ? '<div class="demo"><p><b>Demo.</b> Password portal-demo. Same Employee Portal accounts.</p></div>' : '') +
      '<form id="login-form"><h1>Sign in</h1>' +
      '<p class="auth-lead">Training Videos. Sign in with the same email and password you use to check your hours.</p>' +
      err +
      '<label for="login-email">Email</label><input id="login-email" type="email" autocomplete="username" value="' + h(state.login.email) + '">' +
      passwordField() +
      '<button class="btn" id="login-submit" type="submit">Sign in</button>' +
      '<p class="auth-links"><a href="' + h(homeHref()) + '">Create an account or reset password</a></p>' +
      '</form>' +
      '<p class="foot">Varsa Group · Chevron and Outrun · Thomasville, Alabama</p></div>';
  }
  function playerHtml(video) {
    var kind = catalog.playerKind ? catalog.playerKind(video) : 'video';
    var src = catalog.playerSrc ? catalog.playerSrc(video) : (video.file || video.url || '');
    if (!src) return '<p class="muted">This video is not available yet.</p>';
    if (kind === 'drive') {
      return '<div class="video-frame"><iframe src="' + h(src) + '" title="' + h(video.title) + '" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe></div>';
    }
    var poster = video.poster ? ' poster="' + h(video.poster) + '"' : '';
    return '<div class="video-frame"><video controls playsinline webkit-playsinline preload="metadata"' + poster + ' src="' + h(src) + '">Your phone can play this video from the player controls.</video></div>';
  }
  function noteHtml(text) {
    return text ? '<p class="video-note">' + h(text) + '</p>' : '';
  }
  function clipsOf(video) {
    if (catalog.clipsOf) return catalog.clipsOf(video);
    if (video && video.parts && video.parts.length) return video.parts;
    return video ? [video] : [];
  }
  function lessonBody(video) {
    var clips = clipsOf(video);
    if (clips.length < 2) return playerHtml(video) + noteHtml(video.note);
    return clips.map(function (clip) {
      return '<section class="video-part" data-part="' + h(clip.id || '') + '">' +
        (clip.title ? '<h3>' + h(clip.title) + '</h3>' : '') +
        playerHtml(clip) + noteHtml(clip.note) + '</section>';
    }).join('');
  }
  function renderList() {
    var cards = videos.map(function (video) {
      return '<article class="video-card" data-video="' + h(video.id) + '"><h2>' + h(video.title) + '</h2>' +
        '<p class="video-desc">' + h(video.description) + '</p>' + lessonBody(video) + '</article>';
    }).join('');
    document.getElementById('app').innerHTML =
      brandHeader('<div class="who"><a class="back" id="hours-link" href="' + h(hoursHref()) + '">My Hours</a><a class="back" id="back" href="' + h(parentHref()) + '">Back</a><a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div>') +
      '<div class="wrap cashier-home"><p class="user-line"><span class="user-name">' + h(state.user.name) + '</span></p>' +
      '<h1 class="videos-title">Training Videos</h1>' +
      '<p class="videos-lead">Watch each clip on your phone. Use the same sign-in as My Hours. Shift change: <a href="' + h(handoverHref()) + '">$300 Shift Handover Process (Cash Box)</a>.</p>' +
      (cards || '<p class="empty">No training videos yet.</p>') +
      '<p class="videos-home-link"><a href="' + h(parentHref()) + '">Back to Training</a></p></div>';
  }
  function render() {
    if (state.loading) {
      document.getElementById('app').innerHTML = '<p class="loading">Checking your sign-in…</p>';
      return;
    }
    if (!state.user) renderLogin();
    else renderList();
  }
  function finishLogin(res) {
    if (!res || !res.ok || !res.user) {
      var err = (res && res.error) || 'Sign in failed. Try again.';
      if (res && res.needsPassword) err = 'This email does not have a password yet. Create an account on the home page.';
      state.login.error = err;
      render();
      return;
    }
    applyUser(res.user, res.token);
    render();
  }
  function onSubmit(ev) {
    var form = ev.target;
    if (!form || form.id !== 'login-form') return;
    ev.preventDefault();
    var emailEl = document.getElementById('login-email');
    var email = emailEl ? emailEl.value.trim() : state.login.email;
    state.login.email = email;
    state.login.error = '';
    if (!email) { state.login.error = 'Enter your email.'; render(); return; }
    var password = (document.getElementById('login-password') || {}).value || '';
    if (!password) { state.login.error = 'Enter your password.'; render(); return; }
    if (state.demo) {
      var who = personByEmail(email);
      if (!who) { state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
      sha256Hex(passwordMaterial(DEMO_SALT, password)).then(function (hex) {
        if (!sameHex(hex, DEMO_PASSWORD_HASH) && password !== DEMO_PASSWORD) {
          state.login.error = 'That password does not match. Try again.';
          render();
          return;
        }
        applyUser(who, 'demo:' + who.email);
        render();
      });
      return;
    }
    postJson('login', { email: email, password: password }).then(finishLogin);
  }
  function onClick(ev) {
    var t = ev.target.closest('button');
    if (!t) return;
    if (t.id === 'toggle-password') {
      var emailField = document.getElementById('login-email');
      if (emailField) state.login.email = emailField.value.trim();
      state.login.showPassword = !state.login.showPassword;
      var pass = document.getElementById('login-password');
      if (pass) pass.type = state.login.showPassword ? 'text' : 'password';
      t.textContent = state.login.showPassword ? 'Hide' : 'Show';
    }
  }

  document.getElementById('app').addEventListener('click', onClick);
  document.getElementById('app').addEventListener('submit', onSubmit);

  var existing = loadSession();
  if (existing && existing.token && existing.user) {
    state.token = existing.token;
    if (state.demo) {
      applyUser(existing.user, existing.token);
      state.loading = false;
      render();
    } else {
      postJson('load', { token: existing.token }).then(function (res) {
        state.loading = false;
        if (!res || !res.ok || !res.user) { clearSession(); render(); return; }
        applyUser(res.user, res.token || existing.token);
        render();
      });
    }
  } else {
    state.loading = false;
    render();
  }
})(typeof window !== 'undefined' ? window : global);
