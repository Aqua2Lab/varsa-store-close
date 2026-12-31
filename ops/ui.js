/* Shared portal chrome: session, Help, Back, store switcher, role gate. */
(function (root) {
  'use strict';
  var SESSION_KEY = 'varsa.portal.session.v1';
  var IDLE_MS = 20 * 60 * 1000;
  var STORE_KEY = 'varsa.portal.store';

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function demo() { return qs('demo') === '1'; }
  function homeHref() { return demo() ? '../?demo=1' : '../'; }
  function href(path) { return demo() ? path + (path.indexOf('?') >= 0 ? '&' : '?') + 'demo=1' : path; }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function touch() {
    try { localStorage.setItem('varsa.portal.idle', String(Date.now())); } catch (e) {}
  }
  function idleExpired() {
    try {
      var last = Number(localStorage.getItem('varsa.portal.idle') || Date.now());
      return Date.now() - last > IDLE_MS;
    } catch (e) { return false; }
  }
  function signOut() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    location.replace(homeHref());
  }
  function store() {
    try { return localStorage.getItem(STORE_KEY) || 'Thomasville Chevron'; } catch (e) { return 'Thomasville Chevron'; }
  }
  function setStore(name) {
    try { localStorage.setItem(STORE_KEY, name); } catch (e) {}
  }
  function requireSession(opts) {
    var session = loadSession();
    if (!session || idleExpired()) {
      if (session) signOut();
      else location.replace(homeHref());
      return null;
    }
    touch();
    if (opts && opts.manager && !(session.user.role === 'manager' || session.user.role === 'admin')) {
      location.replace(homeHref());
      return null;
    }
    return session;
  }
  function cashierMenuHref(menuId) {
    return href('../cashier-ops/?menu=' + menuId);
  }
  function header(title, backHref) {
    var home = homeHref();
    var showBack = !!backHref;
    return '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(home) + '">Varsa Group</a></p><p class="user-line">' + h(title) + '</p></div>' +
      '<div class="toolbar"><a class="help" href="' + h(href('../tickets/')) + '">? Help</a>' +
      (showBack ? '<a class="back" id="back" href="' + h(backHref) + '">Back</a>' : '') +
      '<a class="home" id="home" href="' + h(home) + '">Home</a>' +
      '</div></header>';
  }
  function storeSwitcher(role) {
    if (role !== 'manager' && role !== 'admin') return '';
    var current = store();
    return '<div class="stores" id="store-switch">' +
      ['Thomasville Chevron', 'Thomasville Outrun'].map(function (name) {
        return '<button type="button" data-store="' + h(name) + '" aria-pressed="' + (current === name ? 'true' : 'false') + '">' + h(name) + '</button>';
      }).join('') + '</div>';
  }

  root.VARSA_OPS_UI = {
    h: h, qs: qs, demo: demo, homeHref: homeHref, href: href, loadSession: loadSession,
    requireSession: requireSession, header: header, cashierMenuHref: cashierMenuHref, store: store, setStore: setStore,
    storeSwitcher: storeSwitcher, signOut: signOut, touch: touch
  };
})(typeof window !== 'undefined' ? window : global);
