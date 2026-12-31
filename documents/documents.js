/* Employee pay stubs and personal documents. Uses the shared portal session. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var SETUP_MSG = 'Documents are being set up — check back shortly.';

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function isSetupError(res) {
    var err = String((res && res.error) || '');
    return !res || res.ok === false && (/unknown action/i.test(err) || /not set up/i.test(err));
  }

  var API = { SETUP_MSG: SETUP_MSG, isSetupError: isSetupError, SESSION_KEY: SESSION_KEY };
  root.VARSA_DOCUMENTS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (!root.document) return;

  var match = root.VARSA_DOCS;
  var state = {
    demo: qs('demo') === '1',
    setup: qs('setup') === '1',
    user: null,
    token: '',
    payStubs: [],
    documents: [],
    loading: true,
    error: '',
    setupNeeded: false
  };

  function homeHref() { return state.demo ? '../?demo=1' : '../'; }
  function parentHref() {
    var nav = root.VARSA_CASHIER_NAV;
    if (nav && nav.isLeader && nav.isLeader()) return homeHref();
    return '../cashier-ops/?menu=pay' + (state.demo ? '&demo=1' : '');
  }
  function appConfig() {
    if (typeof PORTAL_CONFIG !== 'undefined') return PORTAL_CONFIG;
    return {};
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
  function postJson(action, payload) {
    var url = String((appConfig().WEB_APP_URL) || '').trim();
    if (!url) return Promise.resolve({ ok: false, error: 'Unknown action.' });
    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }
  function demoList(user) {
    var bits = String(user && user.name || '').trim().split(/\s+/);
    var lastFirst = bits.length > 1 ? bits[bits.length - 1] + '_' + bits[0] : 'Employee';
    return {
      ok: true,
      payStubs: match.sortNewest([
        {
          id: 'demo-stub-2',
          fileName: lastFirst + '_December_Week7.pdf',
          label: '2026-12-07 to 2026-12-13 · Paid 2026-12-13',
          end: '2026-12-13',
          mimeType: 'application/pdf'
        },
        {
          id: 'demo-stub-1',
          fileName: lastFirst + '_December_Week6.pdf',
          label: '2026-11-30 to 2026-12-06 · Paid 2026-12-06',
          end: '2026-12-06',
          mimeType: 'application/pdf'
        }
      ]),
      documents: [
        { id: 'demo-doc-1', fileName: 'Handbook acknowledgement.pdf', label: 'Personal document', mimeType: 'application/pdf' }
      ]
    };
  }
  function header() {
    return '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Pay Stubs &amp; Documents</p></div>' +
      '<div class="top-actions"><a class="back" id="back" href="' + h(parentHref()) + '">Back</a><a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>';
  }
  function docCard(item, kind) {
    return '<article class="doc-card" data-doc-id="' + h(item.id) + '" data-kind="' + h(kind) + '">' +
      '<b>' + h(item.label || item.fileName) + '</b>' +
      '<small>' + h(item.fileName) + '</small>' +
      '<div class="doc-actions">' +
      '<button type="button" class="btn" data-view="' + h(item.id) + '">View</button>' +
      '<button type="button" class="btn secondary" data-download="' + h(item.id) + '">Download</button>' +
      '</div></article>';
  }
  function render() {
    if (state.loading) {
      document.getElementById('app').innerHTML = header() + '<p class="loading">Loading your documents…</p>';
      return;
    }
    if (state.setupNeeded) {
      document.getElementById('app').innerHTML = header() +
        '<div class="wrap cashier-home"><h1 class="docs-title">Pay Stubs &amp; Documents</h1>' +
        '<p class="setup" id="setup-msg">' + h(SETUP_MSG) + '</p></div>';
      return;
    }
    if (state.error) {
      document.getElementById('app').innerHTML = header() +
        '<div class="wrap cashier-home"><p class="flash" role="alert">' + h(state.error) + '</p></div>';
      return;
    }
    var stubs = state.payStubs.map(function (item) { return docCard(item, 'paystub'); }).join('');
    var docs = state.documents.map(function (item) { return docCard(item, 'document'); }).join('');
    document.getElementById('app').innerHTML = header() +
      '<div class="wrap cashier-home"><h1 class="docs-title">Pay Stubs &amp; Documents</h1>' +
      '<section class="docs-group"><h2>Pay Stubs</h2>' + (stubs || '<p class="empty">No pay stubs yet.</p>') + '</section>' +
      '<section class="docs-group"><h2>Personal Documents</h2>' + (docs || '<p class="empty">No personal documents yet.</p>') + '</section>' +
      '</div>';
  }
  function bytesFromBase64(b64) {
    var raw = atob(b64);
    var out = new Uint8Array(raw.length);
    var i;
    for (i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function openBlob(file, download) {
    var blob = new Blob([bytesFromBase64(file.base64)], { type: file.mimeType || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    if (download) {
      var a = document.createElement('a');
      a.href = url;
      a.download = file.fileName || 'document';
      a.click();
    } else {
      window.open(url, '_blank', 'noopener');
    }
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  function fetchFile(fileId, download) {
    if (state.demo) {
      var text = 'Varsa Group sample document';
      openBlob({ base64: btoa(text), mimeType: 'application/pdf', fileName: 'sample.pdf' }, download);
      return;
    }
    postJson('downloadMyDocument', { token: state.token, fileId: fileId }).then(function (res) {
      if (isSetupError(res)) { state.setupNeeded = true; render(); return; }
      if (!res || !res.ok) {
        state.error = (res && res.error) || 'That document could not be opened.';
        render();
        return;
      }
      openBlob(res, download);
    });
  }

  document.getElementById('app').addEventListener('click', function (ev) {
    var view = ev.target.closest('[data-view]');
    var download = ev.target.closest('[data-download]');
    if (view) fetchFile(view.getAttribute('data-view'), false);
    if (download) fetchFile(download.getAttribute('data-download'), true);
  });

  var existing = loadSession();
  if (!existing || !existing.token || !existing.user) {
    location.replace(homeHref());
    return;
  }
  state.user = existing.user;
  state.token = existing.token;
  render();
  if (state.demo) {
    if (state.setup) {
      state.loading = false;
      state.setupNeeded = true;
      render();
      return;
    }
    var demo = demoList(state.user);
    state.payStubs = demo.payStubs;
    state.documents = demo.documents;
    state.loading = false;
    render();
    return;
  }
  postJson('listMyDocuments', { token: state.token }).then(function (res) {
    state.loading = false;
    if (isSetupError(res)) {
      state.setupNeeded = true;
      render();
      return;
    }
    if (!res || !res.ok) {
      state.error = (res && res.error) || 'Your documents could not be loaded.';
      render();
      return;
    }
    state.payStubs = match.sortNewest(res.payStubs || []);
    state.documents = res.documents || [];
    render();
  });
})(typeof window !== 'undefined' ? window : global);
