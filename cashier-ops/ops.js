/* Cashier operational tools. Uses the shared portal session. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  if (!root.document) return;

  var catalog = root.VARSA_HOME;
  var state = { demo: false, user: null };

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function homeHref() { return state.demo ? '../?demo=1' : '../'; }
  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || data.demo !== state.demo || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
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
    if (tool.external || (catalog.isHttpHref && catalog.isHttpHref(href))) return href;
    if (href.indexOf('../') === 0) return href;
    href = '../' + href;
    if (!state.demo) return href;
    if (href.indexOf('../portal/') === 0) {
      return href.indexOf('?') >= 0 ? href.replace('?', '?demo=1&') : href.replace('../portal/', '../portal/?demo=1').replace('?demo=1#', '?demo=1#');
    }
    if (href.indexOf('?') >= 0) return href + '&demo=1';
    return href + '?demo=1';
  }
  function render() {
    var tools = catalog.cashierOpsTools();
    var cards = tools.map(function (tool) {
      var extra = tool.external ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a class="tool" data-tool="' + h(tool.id) + '" href="' + h(toolHref(tool)) + '"' + extra + '><b>' + h(tool.name) + '</b><small>' + h(tool.description) + '</small></a>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Cashier Tools</p></div>' +
      '<div class="top-actions"><a class="back" id="help" href="' + h(state.demo ? '../tickets/?demo=1' : '../tickets/') + '">? Help</a> <a class="back home" id="back" href="' + h(homeHref()) + '">Home</a></div></header>' +
      '<div class="wrap cashier-home"><h1 class="page-title">Cashier Tools</h1><div class="cards">' + cards + '</div></div>';
  }

  state.demo = qs('demo') === '1';
  var existing = loadSession();
  if (!existing || !existing.token || !existing.user) {
    location.replace(homeHref());
    return;
  }
  state.user = existing.user;
  render();
})(typeof window !== 'undefined' ? window : global);
