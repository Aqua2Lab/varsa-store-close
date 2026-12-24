/* Store Support checklist drafts and submitted reports.
   Live photos go to Drive through PortalApi.gs. Demo photos stay on this device.
   Portal_Ops is never used for these reports, so sheet cells stay small. */
(function (root) {
  'use strict';

  var KEY = 'varsa.support.v1';
  var defaults = root.VARSA_SUPPORT_DEFAULTS || (typeof require === 'function' ? require('./defaults.js') : null);

  function blank() {
    return { drafts: {}, reports: [] };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return blank();
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    return data;
  }
  function session() {
    try { return JSON.parse(localStorage.getItem('varsa.portal.session.v1') || 'null'); } catch (e) { return null; }
  }
  function demo() {
    var s = session();
    return !!(s && s.demo);
  }
  function token() {
    var s = session();
    if (!s || s.demo || !s.token) return '';
    return s.token;
  }
  function apiUrl() {
    try { return (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || ''; } catch (e) { return ''; }
  }
  function post(action, payload) {
    var url = apiUrl();
    if (!url || typeof fetch !== 'function') return Promise.resolve({ ok: false, error: 'The portal API URL is not set yet.' });
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }
  function draftKey(email, store, date) {
    return [String(email || '').toLowerCase(), store || '', date || ''].join('|');
  }
  function seedDemo(data) {
    data = data || load();
    var report = defaults.demoReport();
    var exists = (data.reports || []).some(function (r) {
      return r.id === report.id || (r.email === report.email && r.date === report.date && r.store === report.store);
    });
    if (!exists) data.reports = (data.reports || []).concat([report]);
    var key = draftKey(report.email, report.store, report.date);
    if (!data.drafts[key]) data.drafts[key] = defaults.demoDraft();
    return save(data);
  }
  function getDraft(user, store, date) {
    var data = demo() ? seedDemo(load()) : load();
    var key = draftKey(user && user.email, store, date);
    if (data.drafts[key]) return data.drafts[key];
    if (demo() && user && String(user.email).toLowerCase() === 'rich.x0423@gmail.com' && store === 'Thomasville Chevron' && date === '2026-12-24') {
      return defaults.demoDraft(user);
    }
    return defaults.blankDraft(user, store, date);
  }
  function saveDraft(draft) {
    var data = load();
    data.drafts[draftKey(draft.email, draft.store, draft.date)] = draft;
    return save(data);
  }
  function localReports(filter) {
    var data = demo() ? seedDemo(load()) : load();
    return (data.reports || []).filter(function (r) {
      if (filter && filter.store && r.store !== filter.store) return false;
      if (filter && filter.date && r.date !== filter.date) return false;
      return true;
    });
  }
  function uploadPhoto(draft, taskId, side, dataUrl) {
    if (demo() || !token()) {
      return Promise.resolve({ ok: true, id: 'local-' + Date.now(), dataUrl: dataUrl });
    }
    return post('supportPhoto', {
      token: token(),
      store: draft.store,
      date: draft.date,
      taskId: taskId,
      side: side,
      dataUrl: dataUrl
    });
  }
  function submit(draft) {
    var meta = defaults.metadataReport(draft);
    if (demo() || !token()) {
      var data = load();
      var report = {
        id: 'local-' + Date.now(),
        store: draft.store,
        date: draft.date,
        email: draft.email,
        name: draft.name,
        role: defaults.ROLE_LABEL,
        done: meta.done,
        total: meta.total,
        notes: meta.notes,
        tasks: meta.tasks,
        photos: draft.photos,
        submittedAt: new Date().toISOString().slice(0, 16)
      };
      data.reports = (data.reports || []).filter(function (r) {
        return !(r.email === report.email && r.date === report.date && r.store === report.store);
      }).concat([report]);
      draft.submitted = true;
      data.drafts[draftKey(draft.email, draft.store, draft.date)] = draft;
      save(data);
      return Promise.resolve({ ok: true, report: report });
    }
    return post('supportSubmit', { token: token(), report: meta }).then(function (res) {
      if (res && res.ok) {
        draft.submitted = true;
        saveDraft(draft);
      }
      return res;
    });
  }
  function list(filter) {
    if (demo() || !token()) return Promise.resolve({ ok: true, reports: localReports(filter) });
    return post('supportList', { token: token(), store: filter && filter.store, date: filter && filter.date });
  }
  function photoSrc(photo) {
    if (!photo) return Promise.resolve('');
    if (photo.dataUrl) return Promise.resolve(photo.dataUrl);
    if (!photo.id || demo() || !token()) return Promise.resolve('');
    return post('supportPhotoGet', { token: token(), fileId: photo.id }).then(function (res) {
      if (!res || !res.ok || !res.base64) return '';
      return 'data:' + (res.mimeType || 'image/jpeg') + ';base64,' + res.base64;
    });
  }

  var API = {
    KEY: KEY,
    blank: blank,
    load: load,
    save: save,
    seedDemo: seedDemo,
    getDraft: getDraft,
    saveDraft: saveDraft,
    localReports: localReports,
    uploadPhoto: uploadPhoto,
    submit: submit,
    list: list,
    photoSrc: photoSrc
  };
  root.VARSA_SUPPORT_STORE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);
