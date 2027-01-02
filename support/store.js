/* Store Support checklist drafts, submitted reports, weekly assigned tasks, and Needs repair.
   Live photos go to Drive through PortalApi.gs. Demo photos stay on this device.
   Portal_Ops is never used for these reports, so sheet cells stay small. */
(function (root) {
  'use strict';

  var KEY = 'varsa.support.v1';
  var defaults = root.VARSA_SUPPORT_DEFAULTS || (typeof require === 'function' ? require('./defaults.js') : null);

  function blankSettings() {
    return {
      pumpCounts: Object.assign({}, defaults.DEFAULT_PUMP_COUNTS),
      weeklyTasks: {}
    };
  }
  function blank() {
    return { drafts: {}, reports: [], repairs: [], settings: blankSettings() };
  }
  function normalizeSettings(settings) {
    settings = settings || {};
    return {
      pumpCounts: Object.assign({}, defaults.DEFAULT_PUMP_COUNTS, settings.pumpCounts || {}),
      weeklyTasks: Object.assign({}, settings.weeklyTasks || {})
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (!data.drafts) data.drafts = {};
        if (!Array.isArray(data.reports)) data.reports = [];
        if (!Array.isArray(data.repairs)) data.repairs = [];
        data.settings = normalizeSettings(data.settings);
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
  function sessionLive() {
    var s = session();
    if (!s || s.demo || !s.token) return false;
    if (s.exp && Date.now() > s.exp) return false;
    return true;
  }
  function token() {
    return sessionLive() ? session().token : '';
  }
  function authError() {
    return { ok: false, unauthorized: true, error: 'Sign in again.' };
  }
  function isAuthError(res) {
    return !!(res && (res.unauthorized || /sign in again/i.test(String(res.error || ''))));
  }
  function failMessage(res, fallback) {
    if (isAuthError(res)) return 'Your sign-in expired. Please sign in again, then save.';
    return (res && res.error) || fallback || 'Could not save.';
  }
  function goSignIn() {
    try { localStorage.removeItem('varsa.portal.session.v1'); } catch (e) {}
    var next = '';
    try { next = location.pathname + location.search; } catch (e2) { next = ''; }
    var home = '../';
    try {
      if (typeof location !== 'undefined' && /[?&]demo=1(?:&|$)/.test(location.search || '')) home = '../?demo=1';
    } catch (e3) {}
    var join = home.indexOf('?') >= 0 ? '&' : '?';
    try { location.replace(home + (next ? join + 'next=' + encodeURIComponent(next) : '')); } catch (e4) {}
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
    return [String(email || '').toLowerCase(), date || ''].join('|');
  }
  function settingsOf(data) {
    data = data || load();
    return normalizeSettings(data.settings);
  }
  function seedDemo(data) {
    data = data || load();
    data.settings = normalizeSettings(Object.assign({}, defaults.demoSettings(), data.settings || {}));
    if (!data.settings.weeklyTasks['2026-12-21']) {
      data.settings.weeklyTasks['2026-12-21'] = defaults.demoSettings().weeklyTasks['2026-12-21'];
    }
    defaults.demoReports(settingsOf(data)).forEach(function (report) {
      var exists = (data.reports || []).some(function (r) {
        return r.id === report.id || (r.email === report.email && r.date === report.date && r.store === report.store);
      });
      if (!exists) data.reports = (data.reports || []).concat([report]);
    });
    var key = draftKey('rich.x0423@gmail.com', defaults.STORES[0], '2026-12-24');
    if (!data.drafts[key] || !data.drafts[key].stores) data.drafts[key] = defaults.demoDraft(null, settingsOf(data));
    if (!(data.repairs || []).length) data.repairs = defaults.demoRepairs();
    return save(data);
  }
  function getDraft(user, store, date) {
    var data = demo() ? seedDemo(load()) : load();
    var key = draftKey(user && user.email, store, date);
    if (data.drafts[key] && data.drafts[key].stores) return data.drafts[key];
    if (demo() && user && String(user.email).toLowerCase() === 'rich.x0423@gmail.com' && date === '2026-12-24') {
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
  function uploadPhoto(draft, taskId, side, dataUrl, store) {
    store = store || (draft && draft.store) || defaults.STORES[0];
    if (demo()) {
      return Promise.resolve({ ok: true, id: 'local-' + Date.now(), dataUrl: dataUrl });
    }
    if (!token()) return Promise.resolve(authError());
    return post('supportPhoto', {
      token: token(),
      store: store,
      date: draft.date,
      taskId: taskId,
      side: side,
      dataUrl: dataUrl
    });
  }
  function localReportFromMeta(draft, meta, photos, confirms) {
    return {
      id: 'local-' + meta.store + '-' + Date.now(),
      store: meta.store,
      date: draft.date,
      email: draft.email,
      name: draft.name,
      role: defaults.ROLE_LABEL,
      done: meta.done,
      total: meta.total,
      pct: meta.pct,
      notes: meta.notes,
      weeklyTask: meta.weeklyTask,
      tasks: meta.tasks,
      photos: photos,
      confirms: confirms,
      submittedAt: new Date().toISOString().slice(0, 16)
    };
  }
  function submit(draft) {
    var settings = settingsOf();
    draft.weeklyTask = defaults.weeklyTaskFor(settings, draft.date) || draft.weeklyTask || '';
    var check = defaults.validateDraft(draft, settings);
    if (!check.ok) {
      return Promise.resolve({ ok: false, error: check.missing[0] || 'Finish every task with Before and After photos.' });
    }
    var stores = draft.stores ? defaults.STORES : [draft.store];
    if (demo()) {
      var data = load();
      var saved = [];
      stores.forEach(function (store) {
        var meta = defaults.metadataReport(draft, settings, store);
        var state = defaults.storeState(draft, store);
        var report = localReportFromMeta(draft, meta, state.photos, state.confirms);
        data.reports = (data.reports || []).filter(function (r) {
          return !(r.email === report.email && r.date === report.date && r.store === report.store);
        }).concat([report]);
        saved.push(report);
      });
      draft.submitted = true;
      data.drafts[draftKey(draft.email, draft.store, draft.date)] = draft;
      save(data);
      return Promise.resolve({ ok: true, reports: saved, report: saved[0] });
    }
    if (!token()) return Promise.resolve(authError());
    var chain = Promise.resolve({ ok: true, reports: [] });
    stores.forEach(function (store) {
      chain = chain.then(function (prev) {
        if (!prev || !prev.ok) return prev;
        var meta = defaults.metadataReport(draft, settings, store);
        return post('supportSubmit', { token: token(), report: meta }).then(function (res) {
          if (res && res.ok) prev.reports.push(res.report);
          return res && res.ok ? prev : res;
        });
      });
    });
    return chain.then(function (res) {
      if (res && res.ok) {
        draft.submitted = true;
        saveDraft(draft);
      }
      return res;
    });
  }
  function list(filter) {
    if (demo()) return Promise.resolve({ ok: true, reports: localReports(filter) });
    if (!token()) return Promise.resolve(authError());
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
    if (demo()) return Promise.resolve({ ok: true, settings: settingsOf(seedDemo(load())) });
    if (!token()) return Promise.resolve(authError());
    return post('supportSettings', { token: token() }).then(function (res) {
      if (res && res.ok && res.settings) {
        var data = load();
        data.settings = normalizeSettings(res.settings);
        save(data);
        return { ok: true, settings: data.settings };
      }
      return {
        ok: false,
        unauthorized: isAuthError(res),
        error: (res && res.error) || 'Could not load Store Support settings.',
        settings: null
      };
    });
  }
  function saveSettings(settings) {
    var current = settingsOf();
    var next = {
      pumpCounts: Object.assign({}, current.pumpCounts, (settings && settings.pumpCounts) || {}),
      weeklyTasks: settings && settings.weeklyTasks
        ? Object.assign({}, settings.weeklyTasks)
        : Object.assign({}, current.weeklyTasks)
    };
    if (demo()) {
      var data = load();
      data.settings = next;
      save(data);
      return Promise.resolve({ ok: true, settings: data.settings });
    }
    if (!token()) return Promise.resolve(authError());
    return post('supportSettingsSave', { token: token(), settings: next }).then(function (res) {
      if (res && res.ok && res.settings) {
        var data = load();
        data.settings = normalizeSettings(res.settings);
        save(data);
        return { ok: true, settings: data.settings };
      }
      return {
        ok: false,
        unauthorized: isAuthError(res),
        error: (res && res.error) || 'Could not save Store Support settings.'
      };
    });
  }
  function listRepairs(filter) {
    if (demo()) return Promise.resolve({ ok: true, repairs: localRepairs(filter) });
    if (!token()) return Promise.resolve(authError());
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
    if (demo()) {
      var data = load();
      data.repairs = (data.repairs || []).filter(function (r) { return r.id !== row.id; }).concat([row]);
      save(data);
      return Promise.resolve({ ok: true, repair: row });
    }
    if (!token()) return Promise.resolve(authError());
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
    saveRepair: saveRepair,
    isAuthError: isAuthError,
    failMessage: failMessage,
    goSignIn: goSignIn,
    sessionLive: sessionLive
  };
  root.VARSA_SUPPORT_STORE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);
