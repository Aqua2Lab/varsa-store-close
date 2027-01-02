/* Varsa Group landing portal.
   Uses the same Employee Portal login, token, and localStorage session as /portal/.
   Session key: varsa.portal.session.v1 */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var GATE_KEY = 'varsa.gate';
  var DEMO_USERS_KEY = 'varsa.home.demo.users.v1';
  var SESSION_MS = 12 * 60 * 60 * 1000;
  var DEMO_SALT = 'portal-demo-salt';
  var DEMO_PASSWORD = 'portal-demo';
  var DEMO_PASSWORD_HASH = 'd6b33d3b8361ca79bd5bc68de06fcca4f470dcea9bf9541fde12355c481f5b5e';
  var LEADER_KEYS = ['manager', 'mgr', 'leader', 'owner', 'ceo', 'director'];
  var SUPPORT_KEYS = ['store support', 'stocking', 'maintenance', 'utility'];
  var ADMIN_EMAILS = ['varun.shah@gmail.com', 'sancharighosh1980@gmail.com'];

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

  var HOME = {
    SESSION_KEY: SESSION_KEY,
    portalRole: portalRole,
    canonicalRole: canonicalRole,
    passwordMaterial: passwordMaterial
  };
  root.VARSA_HOME_AUTH = HOME;
  if (typeof module !== 'undefined' && module.exports) module.exports = HOME;
  if (!root.document) return;

  var catalog = root.VARSA_HOME;
  var state = {
    demo: false,
    token: '',
    user: null,
    loading: true,
    tab: 'manager',
    q: '',
    login: { view: 'signin', email: '', password: '', error: '', notice: '', showPassword: false, resetReady: false, busy: false },
    demoUsers: [],
    updates: { status: 'idle', items: [], unread: 0 },
    managerUpdates: { status: 'idle', items: [] },
    schedule: { status: 'idle', todayLine: '', tomorrowLine: '' }
  };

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
  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || data.demo !== state.demo || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function clearSession() {
    state.user = null;
    state.token = '';
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    try { localStorage.removeItem(GATE_KEY); } catch (e) {}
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
  function defaultDemoUsers() {
    return demoPeople().filter(function (p) { return emailKey(p.email) !== 'myaevans23@icloud.com'; }).map(function (p) {
      return { email: p.email, salt: DEMO_SALT, hash: DEMO_PASSWORD_HASH };
    });
  }
  function loadDemoUsers() {
    try {
      var raw = localStorage.getItem(DEMO_USERS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return defaultDemoUsers();
  }
  function saveDemoUsers() {
    if (!state.demo) return;
    try { localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(state.demoUsers)); } catch (e) {}
  }
  function personByEmail(email) {
    var key = emailKey(email);
    var people = demoPeople();
    var i;
    for (i = 0; i < people.length; i++) if (emailKey(people[i].email) === key) return people[i];
    return null;
  }
  function userByEmail(email) {
    var key = emailKey(email);
    var users = state.demoUsers || [];
    var i;
    for (i = 0; i < users.length; i++) if (emailKey(users[i].email) === key) return users[i];
    return null;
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
    state.login.notice = '';
    state.tab = catalog.isLeader(state.user.role) ? 'manager' : 'cashier';
    saveSession();
  }
  function brandHeader(extra) {
    return '<header class="topbar"><div class="brand-lockup"><span class="mark" aria-hidden="true">V</span>' +
      '<div class="brand-copy"><p class="brand-title">Varsa Portal</p><p class="brand-sub">Thomasville</p></div></div>' +
      (extra || '') + '</header>';
  }
  function demoBar() {
    if (!state.demo) return '';
    return '<div class="demo"><p><b>Demo.</b> Password portal-demo. Same Employee Portal accounts.</p>' +
      '<div class="who">' +
      '<button type="button" class="btn secondary" data-demo="cashier">Cashier</button>' +
      '<button type="button" class="btn secondary" data-demo="support">Store Support & Stocking</button>' +
      '<button type="button" class="btn secondary" data-demo="manager">Store Manager</button>' +
      '<button type="button" class="btn secondary" data-demo="admin">Owner</button>' +
      '</div></div>';
  }
  function passwordField(id, label, autocomplete) {
    var type = state.login.showPassword ? 'text' : 'password';
    return '<label for="' + id + '">' + label + '</label><div class="password-row">' +
      '<input id="' + id + '" type="' + type + '" autocomplete="' + autocomplete + '" value="' + h(id === 'login-password' ? (state.login.password || '') : '') + '">' +
      '<button type="button" class="toggle-pass" id="toggle-password">' + (state.login.showPassword ? 'Hide' : 'Show') + '</button></div>';
  }
  function authBanner() {
    if (state.login.error) return '<div class="flash" role="alert">' + h(state.login.error) + '</div>';
    if (state.login.notice) return '<div class="flash ok" role="status">' + h(state.login.notice) + '</div>';
    return '';
  }
  function renderLogin() {
    var view = state.login.view || 'signin';
    var title = 'Sign in';
    var lead = 'Chevron and Outrun. Sign in to open your menu.';
    var fields = '<label for="login-email">Email</label><input id="login-email" type="email" autocomplete="username" value="' + h(state.login.email) + '">';
    var button = '<button class="btn" id="login-submit" type="submit"' + (state.login.busy ? ' disabled' : '') + '>' + (state.login.busy ? 'Signing in...' : 'Sign in') + '</button>';
    var links = '<div class="auth-links"><a href="#create" id="goto-create">Create an account</a><a href="#forgot" id="goto-forgot">Forgot password?</a></div>';
    if (view === 'create') {
      title = 'Create an account';
      lead = 'Use the email on the Varsa Group roster, then choose a password.';
      fields += passwordField('login-password', 'Password', 'new-password') +
        '<label for="login-password2">Confirm password</label><input id="login-password2" type="' + (state.login.showPassword ? 'text' : 'password') + '" autocomplete="new-password">';
      button = '<button class="btn" id="login-submit" type="submit"' + (state.login.busy ? ' disabled' : '') + '>' + (state.login.busy ? 'Creating account...' : 'Create account') + '</button>';
      links = '<div class="auth-links"><a href="#signin" id="goto-signin">Back to sign in</a></div>';
    } else if (view === 'forgot') {
      title = 'Forgot password?';
      lead = state.login.resetReady
        ? 'Enter the reset code from your email, then choose a new password.'
        : 'Enter your roster email. We will send a reset code if that account already has a password.';
      if (state.login.resetReady) {
        fields += '<label for="login-code">Reset code</label><input id="login-code" type="text" inputmode="text" autocomplete="one-time-code" placeholder="ABCD-EFGH">' +
          passwordField('login-password', 'New password', 'new-password') +
          '<label for="login-password2">Confirm password</label><input id="login-password2" type="' + (state.login.showPassword ? 'text' : 'password') + '" autocomplete="new-password">';
        button = '<button class="btn" id="login-submit" type="submit"' + (state.login.busy ? ' disabled' : '') + '>' + (state.login.busy ? 'Saving...' : 'Save new password') + '</button>';
      } else {
        button = '<button class="btn" id="login-submit" type="submit"' + (state.login.busy ? ' disabled' : '') + '>' + (state.login.busy ? 'Sending...' : 'Send reset code') + '</button>';
      }
      links = '<div class="auth-links"><a href="#signin" id="goto-signin">Back to sign in</a><a href="#create" id="goto-create">Create an account</a></div>';
    } else {
      fields += passwordField('login-password', 'Password', 'current-password');
    }
    document.getElementById('app').innerHTML =
      brandHeader() +
      '<div class="auth-wrap">' + demoBar() +
      '<form id="login-form"><h1>' + title + '</h1><p class="auth-lead">' + lead + '</p>' +
      authBanner() + fields + button + links + '</form>' +
      '<p class="foot">Varsa Group · Chevron and Outrun · Thomasville, Alabama</p></div>';
  }
  function matches(tool) {
    if (!state.q) return true;
    return (tool.name + ' ' + tool.description).toLowerCase().indexOf(state.q) !== -1;
  }
  function knownStore() {
    var user = state.user || {};
    var raw = user.store || user.homeStore || user.home_store || '';
    if (!raw) {
      try { raw = localStorage.getItem('vc_store') || ''; } catch (e) { raw = ''; }
    }
    return raw;
  }
  function resolvedHref(tool) {
    if (tool.id === 'item-photo-count' && catalog.itemPhotoHref) {
      return catalog.itemPhotoHref({
        store: knownStore(),
        counter: state.user && state.user.name
      });
    }
    return tool.href;
  }
  function toolHref(tool) {
    var href = resolvedHref(tool);
    if (!state.demo || tool.external || catalog.isHttpHref(href)) return href;
    if (href.indexOf('portal/') === 0) {
      return href.indexOf('?') >= 0 ? href.replace('?', '?demo=1&') : href.replace('portal/', 'portal/?demo=1').replace('?demo=1#', '?demo=1#');
    }
    if (href.indexOf('my-schedule/') === 0) return 'my-schedule/?demo=1';
    if (href.indexOf('training-videos/') === 0) return 'training-videos/?demo=1';
    if (href.indexOf('training/') === 0) return 'training/?demo=1';
    if (href.indexOf('documents/') === 0) return 'documents/?demo=1';
    if (href.indexOf('expenses/') === 0) return href.indexOf('?') >= 0 ? href + '&demo=1' : href + '?demo=1';
    if (href.indexOf('cashier-ops/') === 0) return href.indexOf('?') >= 0 ? href + '&demo=1' : href + '?demo=1';
    if (href.indexOf('cashier-checklist/') === 0) return href + (href.indexOf('?') >= 0 ? '&demo=1' : '?demo=1');
    if (href.indexOf('manager/') === 0) return 'manager/?demo=1';
    if (href.indexOf('updates/') === 0) return 'updates/?demo=1';
    if (href.indexOf('feedback/') === 0) return href.indexOf('?') >= 0 ? href + '&demo=1' : href + '?demo=1';
    if (href.indexOf('support/') === 0) return 'support/?demo=1';
    return href;
  }
  function toolCard(tool) {
    var extra = tool.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return '<a class="tool" data-tool="' + h(tool.id) + '" href="' + h(toolHref(tool)) + '"' + extra + '><b>' + h(tool.name) + '</b><small>' + h(tool.description) + '</small></a>';
  }
  function scheduleSnippet() {
    if (!state.schedule || state.schedule.status !== 'ready') return '';
    return '<p class="sched-snippet" id="sched-today">' + h(state.schedule.todayLine) + '</p>' +
      '<p class="sched-snippet" id="sched-tomorrow">' + h(state.schedule.tomorrowLine) + '</p>';
  }
  function managerUpdatesHref() {
    return state.demo ? 'updates/?demo=1' : 'updates/';
  }
  function managerUpdatesSection() {
    var api = root.VARSA_UPDATES;
    var pack = state.managerUpdates || {};
    if (pack.status !== 'ready' || !(pack.items || []).length) return '';
    var rows = pack.items.slice(0, 3).map(function (row) {
      var seen = (row.seen || []).map(function (p) {
        var when = api && api.formatWhen ? api.formatWhen(p.readAt) : (p.readAt || '');
        return '<button type="button" class="seen-name" data-seen-name="' + h(p.email || p.name) + '" title="' + h(when) + '">' +
          h(p.name) + '<span class="seen-time">' + h(when) + '</span></button>';
      }).join(', ') || 'none';
      var unseen = (row.unseen || []).map(function (p) { return h(p.name); }).join(', ') || 'none';
      var counts = (row.readCount != null && row.audienceCount != null)
        ? row.readCount + ' of ' + row.audienceCount + ' read'
        : '';
      return '<article class="mgr-update" data-manager-update="' + h(row.id) + '">' +
        '<div class="mgr-update-top"><b>' + h(row.title) + '</b>' +
        (counts ? '<span class="mgr-update-count">' + h(counts) + '</span>' : '') + '</div>' +
        '<p class="mgr-update-list"><span>Seen:</span> ' + seen + '</p>' +
        '<p class="mgr-update-list"><span>Not seen yet:</span> ' + unseen + '</p>' +
        '</article>';
    }).join('');
    return '<section class="updates-box manager-updates" id="manager-todays-updates">' +
      '<div class="updates-head"><h2 class="updates-title">Today\'s Updates</h2>' +
      '<a class="see-all" id="updates-see-all" href="' + h(managerUpdatesHref()) + '">See all</a></div>' +
      rows + '</section>';
  }
  function updatesSection() {
    var api = root.VARSA_UPDATES;
    var pack = state.updates || {};
    if (pack.status === 'hidden' || pack.status === 'idle' || pack.status === 'loading') {
      if (pack.status === 'loading') {
        return '<section class="updates-box" id="todays-updates"><div class="updates-head"><h2 class="updates-title">Today\'s Updates</h2></div><p class="updates-empty">Loading updates…</p></section>';
      }
      return '';
    }
    if (pack.status === 'unavailable') {
      return '<section class="updates-box" id="todays-updates"><div class="updates-head"><h2 class="updates-title">Today\'s Updates</h2></div><p class="updates-unavailable">Updates unavailable</p></section>';
    }
    var items = pack.items || [];
    var badge = pack.unread ? '<span class="updates-badge" id="updates-unread">' + h(String(pack.unread)) + '</span>' : '';
    var body;
    if (!items.length) {
      body = '<p class="updates-empty">No new updates</p>';
    } else {
      body = items.map(function (row) {
        var unread = !row.read;
        var status = unread
          ? '<p class="update-status unread">Not read</p><button type="button" class="btn" data-mark-read="' + h(row.id) + '">Mark as read</button>'
          : '<p class="update-status read">Read · ' + h(api && api.formatWhen ? api.formatWhen(row.readAt) : row.readAt) + '</p>';
        var storeBit = row.storeLabel && row.storeLabel !== 'Both' ? ' · ' + row.storeLabel : (row.store === 'Both' || row.storeLabel === 'Both' ? ' · Both' : '');
        return '<article class="update-card' + (unread ? ' unread' : '') + '" data-update="' + h(row.id) + '">' +
          '<b>' + h(row.title) + '</b>' +
          '<p>' + h(row.message) + '</p>' +
          '<p class="update-meta">Posted by ' + h(row.author) + ' · ' + h(api && api.formatWhen ? api.formatWhen(row.created) : row.created) + storeBit + '</p>' +
          status + '</article>';
      }).join('');
    }
    return '<section class="updates-box" id="todays-updates"><div class="updates-head"><h2 class="updates-title">Today\'s Updates</h2>' + badge + '</div>' + body + '</section>';
  }
  function dashHeader(user) {
    var help = catalog.isLeader(user.role) ? '' : '<a class="logout" id="help" href="' + (state.demo ? 'tickets/?demo=1' : 'tickets/') + '">? Help</a>';
    var snippet = catalog.isLeader(user.role) ? '' : scheduleSnippet();
    return brandHeader('<div class="who">' + help + '<button type="button" class="logout" id="logout">Sign out</button></div>') +
      '<div class="wrap" style="padding-top:14px"><p class="user-line"><span class="user-name">' + h(user.name) + '</span> <span class="role-badge">' + h(catalog.roleLabel(user)) + '</span></p>' + snippet + '</div>';
  }
  function renderMenuDash(role) {
    var menus = catalog.cashierHomeMenus ? catalog.cashierHomeMenus(role) : catalog.toolsFor(role);
    var cards = menus.map(function (tool, i) {
      var cls = i === 0 ? 'tool primary' : 'tool';
      return '<a class="' + cls + '" data-tool="' + h(tool.id) + '" data-menu="' + h(tool.menuId || '') + '" href="' + h(toolHref(tool)) + '"><b>' + h(tool.name) + '</b><small>' + h(tool.description) + '</small></a>';
    }).join('');
    document.getElementById('app').innerHTML =
      dashHeader(state.user) +
      '<div class="wrap cashier-home menu-home' + (role === 'support' ? ' support-home' : '') + '">' + (role === 'support' ? demoBar() : '') + updatesSection() + '<div class="cards">' + cards + '</div></div>';
  }
  function renderCashierDash() {
    renderMenuDash('cashier');
  }
  function renderSupportDash() {
    renderMenuDash('support');
  }
  function renderDash() {
    var user = state.user;
    if (user.role === 'support') {
      renderSupportDash();
      return;
    }
    if (!catalog.isLeader(user.role)) {
      renderCashierDash();
      return;
    }
    var groups = catalog.groupsFor(user.role);
    var tabs = '<div class="tabs" role="tablist" aria-label="Tool groups">' +
      '<button type="button" data-tab="manager" aria-pressed="' + (state.tab === 'manager' ? 'true' : 'false') + '">Manager Tools</button>' +
      '<button type="button" data-tab="cashier" aria-pressed="' + (state.tab === 'cashier' ? 'true' : 'false') + '">Store / Cashier Tools</button>' +
      '</div>';
    var shown = groups.filter(function (g) { return g.id === state.tab; });
    var body = shown.map(function (group) {
      var tools = group.tools.filter(matches);
      var cards = tools.map(toolCard).join('');
      return '<section class="section" data-group="' + h(group.id) + '"><h2>' + h(group.name) + '</h2>' +
        (cards ? '<div class="cards">' + cards + '</div>' : '<p class="empty">Nothing matches that search.</p>') +
        '</section>';
    }).join('');
    document.getElementById('app').innerHTML =
      dashHeader(user) +
      '<div class="wrap">' + demoBar() + managerUpdatesSection() +
      '<div class="hero-copy"><h1>Your tools</h1><p class="muted">Thomasville Chevron and Thomasville Outrun. One sign-in for manager tools and store tools.</p></div>' +
      tabs +
      '<label class="visually-hidden" for="q" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Search tools</label>' +
      '<input class="search" id="q" type="search" placeholder="Search tools" value="' + h(state.q) + '" autocomplete="off">' +
      body +
      '<p class="foot">Varsa Group · Chevron and Outrun · Thomasville, Alabama</p></div>';
  }
  function render() {
    if (state.loading) {
      document.getElementById('app').innerHTML = '<p class="loading">Checking your sign-in…</p>';
      return;
    }
    if (!state.user) renderLogin();
    else renderDash();
  }
  function loadManagerUpdates() {
    var api = root.VARSA_UPDATES;
    var user = state.user;
    if (!api || !user || !catalog.isLeader(user.role)) return;
    state.managerUpdates = { status: 'loading', items: [] };
    api.list(user).then(function (res) {
      if (!state.user || !catalog.isLeader(state.user.role)) return;
      if (!res || !res.ok || api.isSetupError(res)) {
        state.managerUpdates = { status: 'hidden', items: [] };
        renderDash();
        return;
      }
      var active = (res.updates || []).filter(function (row) {
        return row && !row.archived && !row.expired;
      }).sort(function (a, b) {
        return String(b.created || '') < String(a.created || '') ? -1 : 1;
      }).slice(0, 3);
      if (!active.length) {
        state.managerUpdates = { status: 'hidden', items: [] };
        renderDash();
        return;
      }
      return Promise.all(active.map(function (row) {
        return api.reads(user, row.id).then(function (pack) {
          var people = (pack && pack.ok && pack.people) || [];
          return {
            id: row.id,
            title: row.title,
            created: row.created,
            readCount: pack && pack.readCount != null ? pack.readCount : row.readCount,
            audienceCount: pack && pack.audienceCount != null ? pack.audienceCount : row.audienceCount,
            seen: people.filter(function (p) { return p.read; }),
            unseen: people.filter(function (p) { return !p.read; })
          };
        }).catch(function () {
          return {
            id: row.id,
            title: row.title,
            created: row.created,
            readCount: row.readCount,
            audienceCount: row.audienceCount,
            seen: [],
            unseen: []
          };
        });
      })).then(function (items) {
        if (!state.user || !catalog.isLeader(state.user.role)) return;
        state.managerUpdates = { status: 'ready', items: items };
        renderDash();
      });
    }).catch(function () {
      if (!state.user || !catalog.isLeader(state.user.role)) return;
      state.managerUpdates = { status: 'hidden', items: [] };
      renderDash();
    });
  }
  function loadHomeExtras() {
    var api = root.VARSA_UPDATES;
    var user = state.user;
    if (!api || !user) return;
    if (catalog.isLeader(user.role)) {
      loadManagerUpdates();
      return;
    }
    state.updates.status = 'loading';
    api.list(user).then(function (res) {
      if (!state.user || catalog.isLeader(state.user.role)) return;
      if (api.isSetupError(res)) {
        state.updates = { status: 'unavailable', items: [], unread: 0 };
      } else if (!res || !res.ok) {
        state.updates = { status: 'unavailable', items: [], unread: 0 };
      } else {
        var items = res.updates || [];
        state.updates = {
          status: items.length ? 'ready' : 'empty',
          items: items,
          unread: res.unread != null ? res.unread : items.filter(function (u) { return !u.read; }).length
        };
      }
      renderDash();
    });
    api.myShifts(user).then(function (res) {
      if (!state.user || catalog.isLeader(state.user.role)) return;
      if (!res || !res.ok || api.isSetupError(res)) {
        state.schedule = { status: 'hidden', todayLine: '', tomorrowLine: '' };
        renderDash();
        return;
      }
      var snippet = api.snippetFromShifts(res.shifts || [], res.today, res.tomorrow);
      state.schedule = { status: 'ready', todayLine: snippet.todayLine, tomorrowLine: snippet.tomorrowLine };
      renderDash();
    });
  }
  function lookupEmail(email) {
    if (state.demo) {
      var person = personByEmail(email);
      if (!person) return Promise.resolve({ ok: true, found: false });
      return Promise.resolve({ ok: true, found: true, hasPassword: !!userByEmail(person.email), name: person.name });
    }
    return postJson('lookup', { email: email });
  }
  function finishLogin(res) {
    if (!res || !res.ok) {
      var err = (res && res.error) || 'Sign in failed. Try again.';
      if (res && res.needsPassword) err = 'This email does not have a password yet. Use Create an account.';
      state.login.busy = false;
      state.login.error = err;
      state.login.notice = '';
      render();
      return;
    }
    state.login.busy = false;
    applyUser(res.user, res.token);
    goAfterLogin();
  }
  function safeNext() {
    var next = qs('next');
    if (!next || next.charAt(0) !== '/' || next.indexOf('//') !== -1 || next.indexOf(':') !== -1) return '';
    return next;
  }
  function goAfterLogin() {
    var next = safeNext();
    if (next) {
      if (state.demo && next.indexOf('demo=1') < 0) next += (next.indexOf('?') >= 0 ? '&' : '?') + 'demo=1';
      location.replace(next);
      return;
    }
    render();
    loadHomeExtras();
  }
  function emptyLogin(view) {
    return { view: view || 'signin', email: state.login.email || '', password: '', error: '', notice: '', showPassword: false, resetReady: false, busy: false };
  }
  function readLoginFields() {
    var emailEl = document.getElementById('login-email');
    var passEl = document.getElementById('login-password');
    if (emailEl) state.login.email = emailEl.value.trim();
    if (passEl) state.login.password = passEl.value;
  }
  function startLoginBusy() {
    state.login.busy = true;
    state.login.error = '';
    state.login.notice = '';
    render();
  }
  function saveDemoPassword(email, password) {
    return sha256Hex(passwordMaterial('reg-' + emailKey(email), password)).then(function (hex) {
      var existing = userByEmail(email);
      if (existing) {
        existing.salt = 'reg-' + emailKey(email);
        existing.hash = hex;
      } else {
        state.demoUsers.push({ email: email, salt: 'reg-' + emailKey(email), hash: hex });
      }
      saveDemoUsers();
    });
  }
  function onSubmit(ev) {
    var form = ev.target;
    if (!form || form.id !== 'login-form') return;
    ev.preventDefault();
    if (state.login.busy) return;
    readLoginFields();
    var email = state.login.email;
    state.login.error = '';
    state.login.notice = '';
    if (!email) { state.login.error = 'Enter your email.'; render(); return; }
    var password = state.login.password || '';
    var password2 = (document.getElementById('login-password2') || {}).value || '';
    var view = state.login.view || 'signin';

    if (view === 'create') {
      if (password.length < 8) { state.login.error = 'Use at least 8 characters.'; render(); return; }
      if (password !== password2) { state.login.error = 'Those passwords do not match.'; render(); return; }
      startLoginBusy();
      lookupEmail(email).then(function (res) {
        if (!res.ok) { state.login.busy = false; state.login.error = res.error; render(); return; }
        if (!res.found) { state.login.busy = false; state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
        if (res.hasPassword) { state.login.busy = false; state.login.error = 'That email already has a password. Sign in, or use Forgot password.'; render(); return; }
        if (state.demo) {
          saveDemoPassword(email, password).then(function () {
            var person = personByEmail(email);
            state.login.busy = false;
            applyUser(person, 'demo:' + person.email);
            goAfterLogin();
          });
          return;
        }
        postJson('register', { email: email, password: password }).then(finishLogin);
      });
      return;
    }

    if (view === 'forgot') {
      if (!state.login.resetReady) {
        startLoginBusy();
        lookupEmail(email).then(function (res) {
          if (!res.ok) { state.login.busy = false; state.login.error = res.error; render(); return; }
          if (!res.found) { state.login.busy = false; state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
          if (!res.hasPassword) {
            state.login.busy = false;
            state.login.view = 'create';
            state.login.notice = 'This email does not have a password yet. Create an account to get started.';
            render();
            return;
          }
          if (state.demo) {
            state.login.busy = false;
            state.login.resetReady = true;
            state.login.demoCode = '246800';
            state.login.notice = 'Demo reset code: 246800';
            render();
            return;
          }
          postJson('forgotPassword', { email: email }).then(function (forgot) {
            state.login.busy = false;
            if (!forgot || !forgot.ok) {
              var msg = (forgot && forgot.error) || 'The reset email could not be sent.';
              if (/unknown action/i.test(msg)) {
                msg = 'Ask an owner to reset your password from Employee Portal Admin. After that, use Create an account.';
              }
              state.login.error = msg;
              render();
              return;
            }
            state.login.resetReady = true;
            state.login.notice = forgot.message || 'Check your email for a reset code.';
            render();
          });
        });
        return;
      }
      var code = ((document.getElementById('login-code') || {}).value || '').trim();
      if (!/^(\d{6}|[A-Za-z0-9]{4}-?[A-Za-z0-9]{4})$/.test(code)) { state.login.error = 'Enter the reset code from your email.'; render(); return; }
      if (password.length < 8) { state.login.error = 'Use at least 8 characters.'; render(); return; }
      if (password !== password2) { state.login.error = 'Those passwords do not match.'; render(); return; }
      if (state.demo) {
        if (code !== state.login.demoCode) { state.login.error = 'That reset code does not match. Try again.'; render(); return; }
        startLoginBusy();
        saveDemoPassword(email, password).then(function () {
          var person = personByEmail(email);
          state.login.busy = false;
          applyUser(person, 'demo:' + person.email);
          goAfterLogin();
        });
        return;
      }
      startLoginBusy();
      postJson('resetPasswordWithCode', { email: email, code: code, password: password }).then(finishLogin);
      return;
    }

    if (!password) { state.login.error = 'Enter your password.'; render(); return; }
    startLoginBusy();
    if (state.demo) {
      var user = userByEmail(email);
      var who = personByEmail(email);
      if (!who) { state.login.busy = false; state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
      if (!user) { state.login.busy = false; state.login.error = 'This email does not have a password yet. Use Create an account.'; render(); return; }
      sha256Hex(passwordMaterial(user.salt, password)).then(function (hex) {
        if (!sameHex(hex, user.hash)) { state.login.busy = false; state.login.error = 'That password does not match. Try again.'; render(); return; }
        state.login.busy = false;
        applyUser(who, 'demo:' + who.email);
        goAfterLogin();
      });
      return;
    }
    postJson('login', { email: email, password: password }).then(finishLogin);
  }
  function onClick(ev) {
    var link = ev.target.closest('a');
    if (link && (link.id === 'goto-create' || link.id === 'goto-forgot' || link.id === 'goto-signin')) {
      ev.preventDefault();
      var emailEl = document.getElementById('login-email');
      if (emailEl) state.login.email = emailEl.value.trim();
      if (link.id === 'goto-create') state.login = emptyLogin('create');
      else if (link.id === 'goto-forgot') state.login = emptyLogin('forgot');
      else state.login = emptyLogin('signin');
      render();
      return;
    }
    var t = ev.target.closest('button');
    if (!t) return;
    if (t.id === 'login-submit') {
      var form = document.getElementById('login-form');
      if (form && typeof form.requestSubmit === 'function') {
        ev.preventDefault();
        form.requestSubmit();
      }
      return;
    }
    if (t.id === 'toggle-password') {
      readLoginFields();
      var emailField = document.getElementById('login-email');
      if (emailField) state.login.email = emailField.value.trim();
      state.login.showPassword = !state.login.showPassword;
      var pass = document.getElementById('login-password');
      var pass2 = document.getElementById('login-password2');
      var shown = state.login.showPassword;
      if (pass) pass.type = shown ? 'text' : 'password';
      if (pass2) pass2.type = shown ? 'text' : 'password';
      t.textContent = shown ? 'Hide' : 'Show';
      return;
    }
    if (t.id === 'logout') {
      clearSession();
      state.login = emptyLogin('signin');
      state.login.email = '';
      state.q = '';
      state.updates = { status: 'idle', items: [], unread: 0 };
      state.managerUpdates = { status: 'idle', items: [] };
      state.schedule = { status: 'idle', todayLine: '', tomorrowLine: '' };
      render();
      return;
    }
    var demoRole = t.getAttribute('data-demo');
    if (demoRole) {
      var email = demoRole === 'admin' ? 'varun.shah@gmail.com' : demoRole === 'manager' ? 'danellj22@gmail.com' : demoRole === 'support' ? 'rich.x0423@gmail.com' : 'miraclemcrae001@gmail.com';
      var person = personByEmail(email);
      if (person) { applyUser(person, 'demo:' + person.email); render(); loadHomeExtras(); }
      return;
    }
    var seenBtn = t.closest ? t.closest('[data-seen-name]') : null;
    if (!seenBtn && t.getAttribute && t.getAttribute('data-seen-name')) seenBtn = t;
    if (seenBtn) {
      seenBtn.classList.toggle('show-time');
      return;
    }
    var markId = t.getAttribute('data-mark-read');
    if (markId && root.VARSA_UPDATES && state.user) {
      t.disabled = true;
      root.VARSA_UPDATES.markRead(state.user, markId).then(function (res) {
        if (res && res.ok) loadHomeExtras();
        else { t.disabled = false; }
      });
      return;
    }
    var tab = t.getAttribute('data-tab');
    if (tab) { state.tab = tab; render(); }
  }
  function onInput(ev) {
    if (ev.target && (ev.target.id === 'login-email' || ev.target.id === 'login-password')) {
      readLoginFields();
      return;
    }
    if (ev.target && ev.target.id === 'q') {
      state.q = ev.target.value.trim().toLowerCase();
      var pos = ev.target.selectionStart;
      renderDash();
      var again = document.getElementById('q');
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} }
    }
  }

  function touchIdle() {
    try { localStorage.setItem('varsa.portal.idle', String(Date.now())); } catch (e) {}
  }
  function idleExpired() {
    try {
      var last = Number(localStorage.getItem('varsa.portal.idle') || 0);
      return last && Date.now() - last > 20 * 60 * 1000;
    } catch (e) { return false; }
  }

  document.getElementById('app').addEventListener('click', onClick);
  document.getElementById('app').addEventListener('submit', onSubmit);
  document.getElementById('app').addEventListener('input', onInput);
  document.addEventListener('click', touchIdle);
  document.addEventListener('keydown', touchIdle);

  state.demo = qs('demo') === '1';
  if (state.demo) state.demoUsers = loadDemoUsers();
  var existing = loadSession();
  if (existing && idleExpired()) { clearSession(); existing = null; }
  touchIdle();
  if (existing && existing.token) {
    state.token = existing.token;
    if (state.demo) {
      applyUser(existing.user, existing.token);
      state.loading = false;
      render();
      loadHomeExtras();
    } else {
      postJson('load', { token: existing.token }).then(function (res) {
        state.loading = false;
        if (!res.ok) { clearSession(); render(); return; }
        applyUser(res.user, res.token || existing.token);
        render();
        loadHomeExtras();
      });
    }
  } else {
    state.loading = false;
    render();
  }
})(typeof window !== 'undefined' ? window : global);
