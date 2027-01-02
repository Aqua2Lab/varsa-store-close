/* Cashier and Store Support sub-menus. Uses the shared portal session. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  if (!root.document) return;

  var catalog = root.VARSA_HOME;
  var state = { demo: false, user: null, menuId: '' };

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
  function cashierTool(tool) {
    if (tool && tool.id === 'pricing-tools') {
      return {
        id: 'item-not-scanning',
        name: 'Item Not Scanning',
        description: "Item won't scan? Add photo, barcode and name.",
        href: 'cashier-tools/item_not_scanning.html',
        group: tool.group
      };
    }
    return tool;
  }
  function toolCard(tool) {
    var extra = tool.external ? ' target="_blank" rel="' + h(tool.rel || 'noopener noreferrer') + '"' : '';
    var main = '<a class="tool-main" href="' + h(toolHref(tool)) + '"' + extra + '><b>' + h(tool.name) + '</b><small>' + h(tool.description) + '</small></a>';
    if (tool.helpHref) {
      return '<div class="tool tool-with-help" data-tool="' + h(tool.id) + '">' + main +
        '<a class="tool-help" data-help="' + h(tool.id) + '" href="' + h(tool.helpHref) + '" target="_blank" rel="noopener noreferrer">' + h(tool.helpLabel || 'Help') + '</a></div>';
    }
    return '<a class="tool" data-tool="' + h(tool.id) + '" href="' + h(toolHref(tool)) + '"' + extra + '><b>' + h(tool.name) + '</b><small>' + h(tool.description) + '</small></a>';
  }
  function vendorTools() {
    return [
      { id: 'delivery-intake', name: 'Delivery Intake', description: 'Check the invoice while the vendor rep is still here.', href: 'manager-tools/delivery_intake.html', group: 'cashier' },
      { id: 'check-upload', name: 'Check Upload', description: 'Photo of a vendor check, with the amount and invoice it pays.', href: 'manager-tools/check_upload.html', group: 'cashier' }
    ];
  }
  function render() {
    var role = state.user && state.user.role === 'support' ? 'support' : 'cashier';
    var menu = catalog.cashierMenu ? catalog.cashierMenu(state.menuId, role) : null;
    if (!menu) {
      location.replace(homeHref());
      return;
    }
    var mandatoryIds = { 'counting-app-training': 1, 'employee-portal-training': 1 };
    var mandatory = menu.id === 'training' ? menu.tools.filter(function (tool) { return mandatoryIds[tool.id]; }) : [];
    var rest = menu.id === 'training' ? menu.tools.filter(function (tool) { return !mandatoryIds[tool.id]; }) : menu.tools;
    var cards = rest.map(cashierTool).map(toolCard).join('');
    var vendor = menu.id === 'store'
      ? '<section class="section" data-group="vendor"><h2>Vendor Deliveries</h2><div class="cards">' + vendorTools().map(toolCard).join('') + '</div></section>'
      : '';
    var mandatoryHtml = mandatory.length
      ? '<section class="section" data-group="mandatory"><h2>Mandatory Training</h2><div class="cards">' + mandatory.map(cashierTool).map(toolCard).join('') + '</div></section>'
      : '';
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">' + h(menu.name) + '</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(homeHref()) + '">Back</a><a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>' +
      '<div class="wrap cashier-home"><h1 class="page-title">' + h(menu.name) + '</h1>' + mandatoryHtml + '<div class="cards">' + cards + '</div>' + vendor + '</div>';
  }

  state.demo = qs('demo') === '1';
  state.menuId = qs('menu');
  var existing = loadSession();
  if (!existing || !existing.token || !existing.user) {
    location.replace(homeHref());
    return;
  }
  state.user = existing.user;
  if (!state.menuId) {
    location.replace(homeHref());
    return;
  }
  render();
})(typeof window !== 'undefined' ? window : global);
