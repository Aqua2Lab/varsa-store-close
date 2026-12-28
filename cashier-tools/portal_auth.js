/* Shared Employee Portal login for cashier pages.
   Uses the same WEB_APP_URL, Portal_Users / Portal_Sessions actions, and
   localStorage session key as /portal/ and the cashier time viewer. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var SESSION_MS = 12 * 60 * 60 * 1000;

  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function demo() { return qs('demo') === '1'; }
  function appConfig() {
    if (typeof PORTAL_CONFIG !== 'undefined') return PORTAL_CONFIG;
    return {};
  }
  function apiUrl() {
    return String((appConfig().WEB_APP_URL) || '').trim();
  }
  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function saveSession(user, token) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        demo: demo(),
        token: token || '',
        user: user,
        exp: Date.now() + SESSION_MS
      }));
    } catch (e) {}
  }
  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function postJson(action, payload) {
    var url = apiUrl();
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
  function verifySession() {
    var existing = loadSession();
    if (!existing || !existing.token || !existing.user) return Promise.resolve(null);
    if (demo()) return Promise.resolve(existing);
    return postJson('load', { token: existing.token }).then(function (res) {
      if (!res || !res.ok || !res.user) {
        clearSession();
        return null;
      }
      saveSession(res.user, res.token || existing.token);
      return { demo: false, token: res.token || existing.token, user: res.user, exp: Date.now() + SESSION_MS };
    });
  }
  function lookup(email) {
    return postJson('lookup', { email: email });
  }
  function login(email, password) {
    return postJson('login', { email: email, password: password }).then(function (res) {
      if (res && res.ok && res.user) saveSession(res.user, res.token);
      return res;
    });
  }
  function register(email, password) {
    return postJson('register', { email: email, password: password }).then(function (res) {
      if (res && res.ok && res.user) saveSession(res.user, res.token);
      return res;
    });
  }

  root.VARSA_PORTAL_AUTH = {
    SESSION_KEY: SESSION_KEY,
    demo: demo,
    apiUrl: apiUrl,
    loadSession: loadSession,
    saveSession: saveSession,
    clearSession: clearSession,
    verifySession: verifySession,
    lookup: lookup,
    login: login,
    register: register
  };
})(typeof window !== 'undefined' ? window : global);
