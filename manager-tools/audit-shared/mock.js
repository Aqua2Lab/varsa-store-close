/* Local stand-in for the Apps Script. Used only when the page is opened with ?mock=1
   and no real web app URL is configured. Nothing here is sent to Google.
   There is no PIN in this file. Tests set one with AUDIT_MOCK.setPin. */
(function (root) {
  if (!/(?:\?|&)mock=1(?:&|$)/.test(location.search)) return;
  var env = root.AUDIT_ENV || {};
  if (root.AuditFormat.isConfiguredUrl(env.webAppUrl) && !env.testMode) return;
  env.storage = (env.storage || 'varsa-audit') + '-mock';
  env.mock = true;

  var mem = { audits: {}, answers: {}, review: {}, pin: '', saves: 0 };
  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });
  var dbName = 'varsa-audit-mock-server-' + (env.id || 'app');
  var dbp = new Promise(function (resolve, reject) {
    var req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = function () {
      if (!req.result.objectStoreNames.contains('state')) req.result.createObjectStore('state');
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error); };
  });

  function load() {
    return dbp.then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction('state', 'readonly').objectStore('state').get('mem');
        req.onsuccess = function () {
          if (req.result) mem = req.result;
          if (!mem.audits) mem.audits = {};
          if (!mem.answers) mem.answers = {};
          if (!mem.review) mem.review = {};
          if (!mem.checks) mem.checks = {};
          if (!mem.checkAnswers) mem.checkAnswers = {};
          if (!mem.saves) mem.saves = 0;
          resolve();
        };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function persist() {
    return dbp.then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction('state', 'readwrite').objectStore('state').put(mem, 'mem');
        req.onsuccess = function () { resolve(); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function key(auditId, itemId) { return auditId + '|' + itemId; }

  function handleNow(payload) {
    payload = payload || {};
    if (payload.action === 'ping') return { ok: true, ready: true, app: 'Varsa Store Audit mock' };
    if (payload.action === 'carryover') return { ok: true, items: carryItems(payload.store) };
    if (payload.action === 'reviewList' || payload.action === 'review') {
      if (!mem.pin || String(payload.pin || '') !== String(mem.pin)) return { ok: false, error: 'PIN required', pin: true };
    }
    if (payload.action === 'reviewList') {
      return { ok: true, audits: auditsOn(payload.date), answers: answersForDate(payload.date), review: reviewForDate(payload.date), checks: checksNear(payload.date) };
    }
    if (payload.action === 'checkAuth' || payload.action === 'checkSource' || payload.action === 'checkResults' || payload.action === 'saveCheck' || payload.action === 'saveCheckAnswer') {
      if (!mem.managerPin || String(payload.pin || '') !== String(mem.managerPin)) return { ok: false, error: 'PIN required', pin: true };
    }
    if (payload.action === 'checkAuth') return { ok: true };
    if (payload.action === 'checkSource') return checkSource(payload);
    if (payload.action === 'checkResults') {
      return { ok: true, answers: Object.keys(mem.answers).map(function (id) { return mem.answers[id]; }).filter(function (row) { return row.auditId === payload.auditId; }) };
    }
    if (payload.action === 'saveCheck') {
      var check = payload.check || {};
      mem.checks[check.id] = root.AuditFormat.mergeAudit(mem.checks[check.id], check);
      mem.saves++;
      return persist().then(function () { return { ok: true }; });
    }
    if (payload.action === 'saveCheckAnswer') {
      var ck = (payload.check || {}).id + '|' + (payload.answer || {}).itemId;
      var incoming = Object.assign({}, payload.answer || {}, { checkId: payload.check.id, auditId: payload.check.auditId });
      if (payload.photo && payload.photo.dataUrl) incoming.photo1 = payload.photo.dataUrl;
      mem.checkAnswers[ck] = root.AuditFormat.mergeAnswer(mem.checkAnswers[ck], incoming);
      mem.saves++;
      return persist().then(function () { return { ok: true, photo1: mem.checkAnswers[ck].photo1 || '' }; });
    }
    if (payload.action === 'review') {
      var rk = key(payload.auditId, payload.itemId);
      mem.review[rk] = root.AuditFormat.mergeReview(mem.review[rk], {
        id: rk,
        auditId: payload.auditId,
        itemId: payload.itemId,
        store: payload.store,
        date: payload.date,
        actionName: payload.actionName,
        assignee: payload.assignee || '',
        comment: payload.comment || '',
        carryOver: payload.carryOver ? 'yes' : 'no',
        updatedAt: payload.updatedAt
      });
      mem.saves++;
      return persist().then(function () { return { ok: true }; });
    }
    if (payload.action === 'confirm') {
      if (payload.kind === 'review') {
        var row = mem.review[key(payload.auditId, payload.itemId)];
        return { ok: true, found: !!(row && row.updatedAt >= payload.updatedAt) };
      }
      var audit = mem.audits[payload.auditId];
      var foundAudit = audit && (!payload.updatedAt || audit.updatedAt >= payload.updatedAt);
      if (!payload.itemId) return { ok: true, found: !!foundAudit };
      var ans = mem.answers[key(payload.auditId, payload.itemId)];
      return { ok: true, found: !!(ans && ans.updatedAt >= payload.updatedAt), photo1: ans && ans.photo1, photo2: ans && ans.photo2 };
    }
    if (payload.action === 'save') {
      mem.saves++;
      if (payload.audit) mem.audits[payload.audit.id] = root.AuditFormat.mergeAudit(mem.audits[payload.audit.id], payload.audit);
      var photo1 = '';
      var photo2 = '';
      if (payload.answer) {
        var ak = key(payload.audit.id, payload.answer.itemId);
        var incoming = Object.assign({}, payload.answer, {
          auditId: payload.audit.id,
          store: payload.audit.store,
          date: payload.audit.date
        });
        if (payload.photo && payload.photo.dataUrl) {
          if (Number(payload.photo.slot) === 2) incoming.photo2 = payload.photo.dataUrl;
          else incoming.photo1 = payload.photo.dataUrl;
        }
        mem.answers[ak] = root.AuditFormat.mergeAnswer(mem.answers[ak], incoming);
        photo1 = mem.answers[ak].photo1 || '';
        photo2 = mem.answers[ak].photo2 || '';
      }
      return persist().then(function () {
        return { ok: true, photo1: photo1, photo2: photo2, updatedAt: payload.answer ? payload.answer.updatedAt : payload.audit.updatedAt };
      });
    }
    return { ok: false, error: 'Unknown action' };
  }

  function auditsOn(date) {
    return Object.keys(mem.audits).map(function (id) { return mem.audits[id]; }).filter(function (a) { return a.date === date; });
  }

  function answersForDate(date) {
    var ids = {};
    auditsOn(date).forEach(function (a) { ids[a.id] = true; });
    return Object.keys(mem.answers).map(function (k) { return mem.answers[k]; }).filter(function (a) { return ids[a.auditId]; });
  }

  function reviewForDate(date) {
    var ids = {};
    auditsOn(date).forEach(function (a) { ids[a.id] = true; });
    return Object.keys(mem.review).map(function (k) { return mem.review[k]; }).filter(function (r) { return ids[r.auditId]; });
  }

  function checksNear(date) {
    var checks = Object.keys(mem.checks).map(function (id) { return mem.checks[id]; }).filter(function (row) { return row.date === date; });
    var answers = Object.keys(mem.checkAnswers).map(function (id) { return mem.checkAnswers[id]; }).filter(function (row) {
      return checks.some(function (check) { return check.id === row.checkId; });
    });
    return { checks: checks, answers: answers };
  }

  function checkSource(payload) {
    var rows = Object.keys(mem.audits).map(function (id) { return mem.audits[id]; }).filter(function (row) {
      return row.store === payload.store && row.date === payload.date && row.status === 'complete';
    });
    rows.sort(function (a, b) { return (a.finishedAt || '') < (b.finishedAt || '') ? 1 : -1; });
    if (!rows.length) return { ok: true, audit: null, items: [] };
    var audit = rows[0];
    var items = Object.keys(mem.answers).map(function (id) { return mem.answers[id]; }).filter(function (row) {
      return row.auditId === audit.id && row.result;
    }).map(function (row) {
      return { itemId: row.itemId, prompt: row.prompt, section: row.section };
    });
    return { ok: true, audit: audit, items: items };
  }

  function carryItems(store) {
    var out = [];
    Object.keys(mem.review).forEach(function (k) {
      var row = mem.review[k];
      if (row.store !== store) return;
      if (row.actionName !== 'follow_up' && row.actionName !== 'assigned') return;
      if (row.carryOver === 'no') return;
      var answeredLater = Object.keys(mem.answers).some(function (ak) {
        var ans = mem.answers[ak];
        if (ans.sourceAuditId === row.auditId && ans.sourceItemId === row.itemId) return true;
        if (ans.itemId !== row.itemId) return false;
        var audit = mem.audits[ans.auditId];
        var source = mem.audits[row.auditId];
        return audit && source && audit.id !== source.id && audit.startedAt > (row.updatedAt || source.startedAt);
      });
      if (answeredLater) return;
      var sourceAnswer = mem.answers[key(row.auditId, row.itemId)] || {};
      out.push({
        auditId: row.auditId,
        itemId: row.itemId,
        store: row.store,
        prompt: sourceAnswer.prompt || row.itemId,
        section: sourceAnswer.section || '',
        note: sourceAnswer.note || '',
        comment: row.comment || '',
        assignee: row.assignee || '',
        actionName: row.actionName,
        photo1: sourceAnswer.photo1 || ''
      });
    });
    return out;
  }

  load().then(function () { readyResolve(); }, function () { readyResolve(); });

  root.AUDIT_MOCK = {
    ready: ready,
    setManagerPin: function (pin) {
      return ready.then(load).then(function () {
        mem.managerPin = String(pin);
        return persist();
      });
    },
    setPin: function (pin) {
      return ready.then(load).then(function () {
        mem.pin = String(pin);
        return persist();
      });
    },
    handle: function (payload) {
      return ready.then(load).then(function () { return handleNow(payload); });
    },
    counts: function () {
      return {
        answers: Object.keys(mem.answers).length,
        audits: Object.keys(mem.audits).length,
        review: Object.keys(mem.review).length,
        saves: mem.saves
      };
    }
  };
})(typeof self !== 'undefined' ? self : this);
