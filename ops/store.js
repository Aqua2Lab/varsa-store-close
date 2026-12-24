/* Local operations store with optional PortalApi sync. Works before Apps Script redeploy. */
(function (root) {
  'use strict';

  var KEY = 'varsa.ops.v1';
  var rules = root.VARSA_OPS_RULES || (typeof require === 'function' ? require('./rules.js') : null);
  var defaults = root.VARSA_OPS_DEFAULTS || (typeof require === 'function' ? require('./defaults.js') : null);

  function blank() {
    return {
      checklists: { start: (defaults && defaults.START) || [], end: (defaults && defaults.END) || [] },
      progress: {},
      shiftsLive: [],
      shiftsDraft: [],
      sales: [],
      orders: [],
      prices: [],
      tickets: [],
      onboarding: [],
      deposits: [],
      publishedAt: '',
      draftSavedAt: '',
      draftDirty: false
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (!data.shiftsDraft || !data.shiftsDraft.length) data.shiftsDraft = (data.shiftsLive || []).slice();
        if (!Array.isArray(data.deposits)) data.deposits = [];
        if (typeof data.draftSavedAt !== 'string') data.draftSavedAt = '';
        if (typeof data.draftDirty !== 'boolean') data.draftDirty = false;
        return data;
      }
    } catch (e) {}
    return blank();
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    push(data);
    return data;
  }
  function sessionToken() {
    try {
      var session = JSON.parse(localStorage.getItem('varsa.portal.session.v1') || 'null');
      if (!session || session.demo || !session.token) return '';
      return session.token;
    } catch (e) { return ''; }
  }
  function apiUrl() {
    try { return (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || ''; } catch (e) { return ''; }
  }
  function post(action, payload) {
    var url = apiUrl();
    if (!url || typeof fetch !== 'function') return Promise.resolve(null);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: action, payload: payload }) })
      .then(function (res) { return res.json(); })
      .catch(function () { return null; });
  }
  function push(data) {
    var token = sessionToken();
    if (!token) return;
    post('opsSave', { token: token, data: data });
  }
  function pull() {
    var token = sessionToken();
    if (!token) return Promise.resolve(load());
    return post('opsLoad', { token: token }).then(function (res) {
      if (res && res.ok && res.data) {
        try { localStorage.setItem(KEY, JSON.stringify(res.data)); } catch (e) {}
        return res.data;
      }
      return load();
    });
  }
  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function markDraftDirty(data) {
    data.draftDirty = true;
    return data;
  }
  function saveDraft(data) {
    data.draftDirty = false;
    data.draftSavedAt = new Date().toISOString();
    return save(data);
  }
  function publish(data) {
    data.shiftsLive = JSON.parse(JSON.stringify(data.shiftsDraft || []));
    data.publishedAt = new Date().toISOString();
    data.draftDirty = false;
    data.draftSavedAt = data.draftSavedAt || data.publishedAt;
    return save(data);
  }
  function discard(data) {
    data.shiftsDraft = JSON.parse(JSON.stringify(data.shiftsLive || []));
    data.draftDirty = false;
    return save(data);
  }
  function assignShift(data, shift) {
    var locked = rules.lockTasksOnAssign(shift);
    data.shiftsDraft = (data.shiftsDraft || []).filter(function (s) { return s.id !== locked.id; });
    data.shiftsDraft.push(locked);
    markDraftDirty(data);
    return save(data);
  }
  function removeShift(data, id) {
    data.shiftsDraft = (data.shiftsDraft || []).filter(function (s) { return s.id !== id; });
    markDraftDirty(data);
    return save(data);
  }
  function normalizeEmployee(person) {
    if (!person || !person.name) return null;
    return {
      empId: person.empId || '',
      name: String(person.name).trim(),
      email: String(person.email || '').trim(),
      title: person.title || person.role || '',
      role: person.role || '',
      department: person.department || '',
      store: person.store || person.homeStore || '',
      status: person.status || 'Active'
    };
  }
  function loadEmployees() {
    var token = sessionToken();
    if (!token) return Promise.resolve(null);
    return post('opsEmployees', { token: token }).then(function (res) {
      if (res && res.ok && Array.isArray(res.employees)) {
        return res.employees.map(normalizeEmployee).filter(Boolean);
      }
      return post('load', { token: token }).then(function (bundle) {
        var people = bundle && bundle.people;
        if (!Array.isArray(people)) return null;
        return people.map(normalizeEmployee).filter(Boolean);
      });
    });
  }
  function saveDeposit(data, record) {
    var next = JSON.parse(JSON.stringify(record || {}));
    next.savedAt = new Date().toISOString();
    data.deposits = (data.deposits || []).filter(function (row) {
      return !(row.store === next.store && row.date === next.date);
    });
    data.deposits.push(next);
    return save(data);
  }
  function updateTask(data, shiftId, taskId, patch) {
    var shift = (data.shiftsDraft || []).filter(function (s) { return s.id === shiftId; })[0];
    if (!shift || !rules.canEditSpecialTask(shift)) return { ok: false, error: 'This special task is locked because the shift is assigned.' };
    shift.tasks = (shift.tasks || []).map(function (task) {
      if (task.id !== taskId) return task;
      return Object.assign({}, task, patch || {});
    }).filter(function (task) { return !patch || !patch.remove || task.id !== taskId; });
    save(data);
    return { ok: true, shift: shift };
  }

  var API = { KEY: KEY, blank: blank, load: load, save: save, pull: pull, uid: uid, publish: publish, discard: discard, saveDraft: saveDraft, markDraftDirty: markDraftDirty, assignShift: assignShift, removeShift: removeShift, updateTask: updateTask, loadEmployees: loadEmployees, normalizeEmployee: normalizeEmployee, saveDeposit: saveDeposit };
  root.VARSA_OPS_STORE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
