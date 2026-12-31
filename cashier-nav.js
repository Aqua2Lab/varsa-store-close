/* Cashier and Store Support navigation: Home, parent sub-menu, and role-aware back links.
   Uses the same portal session key as home.js. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var MENU_IDS = { shift: 1, time: 1, store: 1, training: 1, pay: 1, performance: 1 };
  var PARENT_BY_PATH = {
    'cashier-tools/shift_checklist.html': 'shift',
    'cashier-tools/till_close.html': 'shift',
    'cashier-tools/void_nosale.html': 'shift',
    'training/cash-box-handover': 'shift',
    'training/cash-box-handover/': 'shift',
    'training/cash-box-handover/index.html': 'shift',
    'sales': 'shift',
    'sales/': 'shift',
    'sales/index.html': 'shift',
    'manager-tools/expenses.html': 'shift',
    'manager-tools/delivery_intake.html': 'store',
    'manager-tools/check_upload.html': 'store',
    'my-schedule': 'time',
    'my-schedule/': 'time',
    'my-schedule/index.html': 'time',
    'portal': 'time',
    'portal/': 'time',
    'portal/index.html': 'time',
    'scorecard': 'performance',
    'scorecard/': 'performance',
    'scorecard/index.html': 'performance',
    'feedback': 'performance',
    'feedback/': 'performance',
    'feedback/index.html': 'performance',
    'cashier-tools/btc-catalog.html': 'store',
    'orders': 'store',
    'orders/': 'store',
    'orders/index.html': 'store',
    'pricing': 'store',
    'pricing/': 'store',
    'pricing/index.html': 'store',
    'cashier-tools/supply_request.html': 'store',
    'cashier-tools/item_not_scanning.html': 'store',
    'cashier-tools/product_issue.html': 'store',
    'tickets': 'store',
    'tickets/': 'store',
    'tickets/index.html': 'store',
    'training': 'training',
    'training/': 'training',
    'training/index.html': 'training',
    'training/portal': 'training',
    'training/portal/': 'training',
    'training/portal/index.html': 'training',
    'training-videos': 'training',
    'training-videos/': 'training',
    'training-videos/index.html': 'training',
    'documents': 'pay',
    'documents/': 'pay',
    'documents/index.html': 'pay',
    'expenses': 'pay',
    'expenses/': 'pay',
    'expenses/index.html': 'pay',
    'support': 'shift',
    'support/': 'shift',
    'support/index.html': 'shift',
    'cashier-checklist': 'shift',
    'cashier-checklist/': 'shift',
    'cashier-checklist/index.html': 'shift'
  };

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

  function isLeader(role) {
    var value = role == null ? sessionRole() : String(role || '');
    return value === 'manager' || value === 'admin';
  }

  function isStaff(role) {
    var value = role == null ? sessionRole() : String(role || '');
    return value === 'cashier' || value === 'support';
  }

  function demo() {
    try {
      return /(?:\?|&)demo=1(?:&|$)/.test(location.search);
    } catch (e) {
      return false;
    }
  }

  function pathParts() {
    var path = '';
    try { path = String(location.pathname || ''); } catch (e) { path = ''; }
    return path.split('/').filter(Boolean);
  }

  function rootPrefix() {
    var parts = pathParts();
    if (parts.length && /\.html?$/i.test(parts[parts.length - 1])) parts = parts.slice(0, -1);
    if (!parts.length) return './';
    var out = '';
    var i;
    for (i = 0; i < parts.length; i++) out += '../';
    return out;
  }

  function homeHref() {
    var prefix = rootPrefix();
    return demo() ? prefix + '?demo=1' : prefix;
  }

  function menuHref(menuId, opts) {
    opts = opts || {};
    var id = MENU_IDS[menuId] ? menuId : 'shift';
    var prefix = opts.prefix != null ? opts.prefix : rootPrefix();
    var href = prefix + 'cashier-ops/?menu=' + encodeURIComponent(id);
    if (opts.demo != null ? opts.demo : demo()) href += '&demo=1';
    return href;
  }

  function normalizePath(pathname) {
    var path = String(pathname || '').split('?')[0].split('#')[0];
    path = path.replace(/^\/+/, '');
    if (!path || path === 'index.html') return '';
    return path;
  }

  function parentMenuForPath(pathname) {
    var path = normalizePath(pathname);
    if (PARENT_BY_PATH[path]) return PARENT_BY_PATH[path];
    if (path.slice(-1) === '/') {
      if (PARENT_BY_PATH[path.slice(0, -1)]) return PARENT_BY_PATH[path.slice(0, -1)];
    } else if (PARENT_BY_PATH[path + '/']) {
      return PARENT_BY_PATH[path + '/'];
    }
    if (/cash-box-handover/.test(path)) return 'shift';
    return '';
  }

  function parentHref(opts) {
    opts = opts || {};
    var menu = opts.menu || parentMenuForPath(opts.pathname || (typeof location !== 'undefined' ? location.pathname : ''));
    if (!menu) return homeHref();
    return menuHref(menu, opts);
  }

  function staffBackHref(menuId) {
    if (isLeader()) return homeHref();
    return menuHref(menuId);
  }

  function applyStaticNav() {
    if (!root.document) return;
    var home = document.getElementById('home');
    if (home) home.setAttribute('href', homeHref());
    var brand = document.querySelector('.brand-home');
    if (brand) brand.setAttribute('href', homeHref());
    var menu = parentMenuForPath(location.pathname);
    if (!menu) return;
    if (isLeader()) return;
    var backs = document.querySelectorAll('a.back');
    var i;
    for (i = 0; i < backs.length; i++) {
      if (backs[i].id === 'home') continue;
      if (backs[i].hasAttribute('data-manager-back') && isLeader()) continue;
      var current = backs[i].getAttribute('href') || '';
      if (current.charAt(0) === '#') continue;
      var href = staffBackHref(menu);
      backs[i].setAttribute('href', href);
      if (!isLeader()) {
        var label = menu === 'shift' ? '← My Shift' :
          menu === 'time' ? '← My Schedule & Hours' :
          menu === 'store' ? '← Store Tools' :
          menu === 'training' ? '← Training' :
          menu === 'performance' ? '← My Performance' :
          '← My Pay & Documents';
        if (/cashier tools/i.test(backs[i].textContent || '')) backs[i].textContent = label;
      }
    }
  }

  if (root.document) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyStaticNav);
    else applyStaticNav();
  }

  root.VARSA_CASHIER_NAV = {
    SESSION_KEY: SESSION_KEY,
    loadSession: loadSession,
    sessionRole: sessionRole,
    isLeader: isLeader,
    isStaff: isStaff,
    homeHref: homeHref,
    menuHref: menuHref,
    parentMenuForPath: parentMenuForPath,
    parentHref: parentHref,
    staffBackHref: staffBackHref,
    applyStaticNav: applyStaticNav,
    PARENT_BY_PATH: PARENT_BY_PATH
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VARSA_CASHIER_NAV;
})(typeof window !== 'undefined' ? window : global);
