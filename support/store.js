/* Store Support checklist drafts, submitted reports, pump counts, and Needs repair.
   Live photos go to Drive through PortalApi.gs. Demo photos stay on this device.
   Portal_Ops is never used for these reports, so sheet cells stay small. */
(function (root) {
  'use strict';

  var KEY = 'varsa.support.v1';
  var defaults = root.VARSA_SUPPORT_DEFAULTS || (typeof require === 'function' ? require('./defaults.js') : null);

  function blank() {
    return { drafts: {}, reports: [], repairs: [], settings: { pumpCounts: Object.assign({}, defaults.DEFAULT_PUMP_COUNTS) } };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (!data.drafts) data.drafts = {};
        if (!Array.isArray(data.reports)) data.reports = [];
        if (!Array.isArray(data.repairs)) data.repairs = [];
        if (!data.settings) data.settings = { pumpCounts: Object.assign({}, defaults.DEFAULT_PUMP_COUNTS) };
        if (!data.settings.pumpCounts) data.settings.pumpCounts = Object.assign({}, defaults.DEFAULT_PUMP_COUNTS);
        return data;
      }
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
  function settingsOf(data) {
    data = data || load();
    return data.settings || { pumpCounts: Object.assign({}, defaults.DEFAULT_PUMP_COUNTS) };
  }
  function seedDemo(data) {
    data = data || load();
    var report = defaults.demoReport(settingsOf(data));
    var exists = (data.reports || []).some(function (r) {
      return r.id === report.id || (r.email === report.email && r.date === report.date && r.store === report.store);
    });
    if (!exists) data.reports = (data.reports || []).concat([report]);
    var key = draftKey(report.email, report.store, report.date);
    if (!data.drafts[key]) data.drafts[key] = defaults.demoDraft(null, settingsOf(data));
    if (!(data.repairs || []).length) data.repairs = defaults.demoRepairs();
    return save(data);
  }
  function getDraft(user, store, date) {
    var data = demo() ? seedDemo(load()) : load();
    var key = draftKey(user && user.email, store, date);
    if (data.drafts[key]) return data.drafts[key];
    if (demo() && user && String(user.email).toLowerCase() === 'rich.x0423@gmail.com' && store === 'Thomasville Chevron' && date === '2026-12-24') {
      return defaults.demoDraft(user, settingsOf(data));
    }
    return defaults.blankDraft(user, store, date, settingsOf(data));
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
  function localRepairs(filter) {
    var data = demo() ? seedDemo(load()) : load();
    return (data.repairs || []).filter(function (r) {
      if (filter && filter.store && r.store !== filter.store) return false;
      if (filter && filter.status && r.status !== filter.status) return false;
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
    var settings = settingsOf();
    var check = defaults.validateDraft(draft, settings);
    if (!check.ok) {
      return Promise.resolve({ ok: false, error: check.missing[0] || 'Finish every task with Before and After photos.' });
    }
    var meta = defaults.metadataReport(draft, settings);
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
        pct: meta.pct,
        notes: meta.notes,
        tasks: meta.tasks,
        photos: draft.photos,
        confirms: draft.confirms,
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
  function loadSettings() {
    if (demo() || !token()) return Promise.resolve({ ok: true, settings: settingsOf(demo() ? seedDemo(load()) : load()) });
    return post('supportSettings', { token: token() }).then(function (res) {
      if (res && res.ok && res.settings) {
        var data = load();
        data.settings = res.settings;
        save(data);
        return res;
      }
      return { ok: true, settings: settingsOf() };
    });
  }
  function saveSettings(settings) {
    var data = load();
    data.settings = {
      pumpCounts: Object.assign({}, defaults.DEFAULT_PUMP_COUNTS, (settings && settings.pumpCounts) || {})
    };
    save(data);
    if (demo() || !token()) return Promise.resolve({ ok: true, settings: data.settings });
    return post('supportSettingsSave', { token: token(), settings: data.settings });
  }
  function listRepairs(filter) {
    if (demo() || !token()) return Promise.resolve({ ok: true, repairs: localRepairs(filter) });
    return post('supportRepairList', { token: token(), store: filter && filter.store, status: filter && filter.status });
  }
  function saveRepair(item) {
    var row = {
      id: item.id || ('repair-' + Date.now()),
      store: item.store,
      email: item.email,
      name: item.name,
      text: String(item.text || '').slice(0, 1000),
      photo: item.photo || null,
      status: item.status === 'resolved' ? 'resolved' : 'open',
      createdAt: item.createdAt || new Date().toISOString().slice(0, 16),
      updatedAt: new Date().toISOString().slice(0, 16)
    };
    if (!row.text) return Promise.resolve({ ok: false, error: 'Describe the repair.' });
    if (demo() || !token()) {
      var data = load();
      data.repairs = (data.repairs || []).filter(function (r) { return r.id !== row.id; }).concat([row]);
      save(data);
      return Promise.resolve({ ok: true, repair: row });
    }
    return post('supportRepairSave', {
      token: token(),
      repair: {
        id: row.id,
        store: row.store,
        text: row.text,
        photo: row.photo && row.photo.id ? { id: row.photo.id, name: row.photo.name || '' } : null,
        status: row.status
      }
    });
  }

  var API = {
    KEY: KEY,
    blank: blank,
    load: load,
    save: save,
    seedDemo: seedDemo,
    settingsOf: settingsOf,
    getDraft: getDraft,
    saveDraft: saveDraft,
    localReports: localReports,
    localRepairs: localRepairs,
    uploadPhoto: uploadPhoto,
    submit: submit,
    list: list,
    photoSrc: photoSrc,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    listRepairs: listRepairs,
    saveRepair: saveRepair
  };
  root.VARSA_SUPPORT_STORE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);
