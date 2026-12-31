/* Cashier training. Uses the shared Employee Portal session. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var catalog = root.VARSA_TRAINING || {};
  var modules = catalog.MODULES || [];
  var guides = catalog.GUIDES || [];

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function moduleById(id) {
    var i;
    for (i = 0; i < modules.length; i++) if (modules[i].id === id) return modules[i];
    return null;
  }
  function hasHub() {
    return modules.length + guides.length > 1;
  }

  if (!root.document) return;

  var state = {
    demo: qs('demo') === '1',
    user: null,
    moduleId: (location.hash || '').replace(/^#/, ''),
    store: 'chevron'
  };

  function homeHref() { return state.demo ? '../?demo=1' : '../'; }
  function parentHref() {
    var nav = root.VARSA_CASHIER_NAV;
    if (nav && nav.isLeader && nav.isLeader()) return homeHref();
    return '../cashier-ops/?menu=training' + (state.demo ? '&demo=1' : '');
  }
  function videosHref() { return state.demo ? '../training-videos/?demo=1' : '../training-videos/'; }
  function guideHref(guide) {
    var href = guide.href || '';
    if (/^https?:\/\//i.test(href)) return href;
    if (state.demo) return href + (href.indexOf('?') >= 0 ? '&demo=1' : '?demo=1');
    return href;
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
  function showingList() {
    return hasHub() && (!state.moduleId || state.moduleId === 'list' || !moduleById(state.moduleId));
  }
  function header(title) {
    var backHome = showingList() || !hasHub();
    var home = '<a class="back home" id="home" href="' + h(homeHref()) + '">Home</a>';
    var back = backHome
      ? '<div class="top-actions"><a class="back" id="back" href="' + h(parentHref()) + '">Back</a>' + home + '</div>'
      : '<div class="top-actions"><a class="back" id="back" href="#list">Back</a>' + home + '</div>';
    return '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">' + h(title) + '</p></div>' +
      back + '</header>';
  }
  function renderList() {
    function guideCard(guide) {
      var extra = guide.external ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a class="tool" data-guide="' + h(guide.id) + '" href="' + h(guideHref(guide)) + '"' + extra + '><b>' + h(guide.title) + '</b><small>' + h(guide.description) + '</small></a>';
    }
    var mandatory = guides.filter(function (guide) { return guide.mandatory; }).map(guideCard).join('');
    var guideCards = guides.filter(function (guide) { return !guide.mandatory; }).map(guideCard).join('');
    var cards = modules.map(function (mod) {
      return '<a class="tool" data-module="' + h(mod.id) + '" href="#' + h(mod.id) + '"><b>' + h(mod.title) + '</b><small>' + h(mod.description) + '</small></a>';
    }).join('');
    document.getElementById('app').innerHTML =
      header('Training') +
      '<div class="wrap cashier-home"><h1 class="train-title">Training</h1>' +
      (mandatory ? '<section class="section" data-group="mandatory"><h2>Mandatory Training</h2><div class="cards">' + mandatory + '</div></section>' : '') +
      '<p class="train-intro"><a href="' + h(videosHref()) + '">Training Videos</a> — pump receipt paper, slushie mixing, coffee machine cleaning, and fountain nozzle cleaning.</p>' +
      '<div class="cards">' + (guideCards + cards || '<p class="empty">No training modules yet.</p>') + '</div></div>';
  }
  function renderModule(mod) {
    var store = mod.stores[state.store] || mod.stores.chevron;
    var sections = (store.sections || []).map(function (section) {
      var steps = (section.steps || []).map(function (step) {
        return '<article class="step-card" data-step="' + h(section.id + '-' + step.n) + '"><span class="step-num">' + h(step.n) + '</span><p>' + step.text + '</p></article>';
      }).join('');
      return '<section class="step-section" data-section="' + h(section.id) + '"><h2>' + h(section.title) + '</h2>' + steps + '</section>';
    }).join('');
    document.getElementById('app').innerHTML =
      header(mod.title) +
      '<div class="wrap cashier-home">' +
      '<h1 class="train-title">' + h(store.title) + '</h1>' +
      '<p class="train-intro">' + h(mod.intro) + '</p>' +
      '<p class="train-intro"><a href="' + h(videosHref()) + '">Training Videos</a></p>' +
      '<div class="store-toggle" role="tablist" aria-label="Store">' +
      '<button type="button" data-store="chevron" aria-pressed="' + (state.store === 'chevron' ? 'true' : 'false') + '">Thomasville Chevron</button>' +
      '<button type="button" data-store="outrun" aria-pressed="' + (state.store === 'outrun' ? 'true' : 'false') + '">Thomasville Outrun</button>' +
      '</div>' +
      '<p class="store-meta">' + h(store.name) + ' · ' + h(store.register) + '</p>' +
      sections +
      '</div>';
  }
  function render() {
    if (state.moduleId === 'list') state.moduleId = '';
    if (!hasHub() && !state.moduleId && modules.length === 1) state.moduleId = modules[0].id;
    var mod = moduleById(state.moduleId);
    if (mod) renderModule(mod);
    else renderList();
  }

  var existing = loadSession();
  if (!existing || !existing.token || !existing.user) {
    location.replace(homeHref());
    return;
  }
  state.user = existing.user;
  document.getElementById('app').addEventListener('click', function (ev) {
    var storeBtn = ev.target.closest('[data-store]');
    if (storeBtn) {
      state.store = storeBtn.getAttribute('data-store');
      render();
      return;
    }
    var back = ev.target.closest('#back');
    if (back && hasHub() && state.moduleId && state.moduleId !== 'list') {
      ev.preventDefault();
      state.moduleId = '';
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
      render();
    }
  });
  window.addEventListener('hashchange', function () {
    state.moduleId = (location.hash || '').replace(/^#/, '');
    render();
  });
  render();
})(typeof window !== 'undefined' ? window : global);
