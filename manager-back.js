/* Show manager back links only for a signed-in manager or owner.
   Uses the same portal session key as the Home button and home.js. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';

  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function sessionRole() {
    var session = loadSession();
    return session && session.user ? String(session.user.role || '') : '';
  }

  function isLeader() {
    var role = sessionRole();
    return role === 'manager' || role === 'admin';
  }

  function apply() {
    if (!root.document) return;
    var nodes = document.querySelectorAll('[data-manager-back]');
    var show = isLeader();
    var i;
    for (i = 0; i < nodes.length; i++) {
      if (show) {
        nodes[i].hidden = false;
        nodes[i].removeAttribute('hidden');
        var shown = nodes[i].getAttribute('data-manager-back-display');
        nodes[i].style.display = shown || '';
      } else {
        if (nodes[i].style.display && nodes[i].style.display !== 'none') {
          nodes[i].setAttribute('data-manager-back-display', nodes[i].style.display);
        }
        nodes[i].hidden = true;
        nodes[i].setAttribute('hidden', '');
        nodes[i].style.display = 'none';
      }
    }
  }

  if (root.document) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
    else apply();
  }

  root.VARSA_MANAGER_BACK = {
    SESSION_KEY: SESSION_KEY,
    loadSession: loadSession,
    sessionRole: sessionRole,
    isLeader: isLeader,
    apply: apply
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VARSA_MANAGER_BACK;
})(typeof window !== 'undefined' ? window : global);
