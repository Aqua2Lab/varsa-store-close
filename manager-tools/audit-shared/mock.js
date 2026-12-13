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
          if (!mem.approvals) mem.approvals = {};
          if (!mem.approvalItems) mem.approvalItems = {};
          if (!mem.acks) mem.acks = {};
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
      return { ok: true, audits: auditsOn(payload.date), answers: answersForDate(payload.date), review: reviewForDate(payload.date), approvals: approvalsNear(payload.date) };
    }
    if (payload.action === 'checkAuth' || payload.action === 'approvalList' || payload.action === 'approvalSource' || payload.action === 'saveApproval' || payload.action === 'saveApprovalItem') {
      if (!mem.managerPin || String(payload.pin || '') !== String(mem.managerPin)) return { ok: false, error: 'PIN required', pin: true };
    }
    if (payload.action === 'myScoresAuth' || payload.action === 'myScoresList' || payload.action === 'myScoresDetail' || payload.action === 'myScoresAck') {
      if (!mem.jonathanPin || String(payload.pin || '') !== String(mem.jonathanPin)) return { ok: false, error: 'PIN required', pin: true };
    }
    if (payload.action === 'myScoresAuth') return { ok: true };
    if (payload.action === 'myScoresList') return myScoresList();
    if (payload.action === 'myScoresDetail') return myScoresDetail(payload);
    if (payload.action === 'myScoresAck') return myScoresAck(payload);
    if (payload.action === 'checkAuth') return { ok: true };
    if (payload.action === 'approvalList') return approvalList();
    if (payload.action === 'approvalSource') return approvalSource(payload);
    if (payload.action === 'saveApproval') {
      var approval = payload.approval || {};
      mem.approvals[approval.id] = root.AuditFormat.mergeAudit(mem.approvals[approval.id], approval);
      mem.saves++;
      return persist().then(function () { return { ok: true }; });
    }
    if (payload.action === 'saveApprovalItem') {
      var itemPayload = payload.item || {};
      if (!itemPayload.itemId) return { ok: false, error: 'Missing approval item' };
      if (mem.failApprovalItems) {
        mem.failApprovalItems -= 1;
        return persist().then(function () { return { ok: false, error: 'save failed' }; });
      }
      var ak = (payload.approval || {}).id + '|' + itemPayload.itemId;
      var incomingItem = Object.assign({}, itemPayload, { approvalId: payload.approval.id, auditId: payload.approval.auditId });
      if (payload.photo && payload.photo.dataUrl) incomingItem.photo = payload.photo.dataUrl;
      if (incomingItem.decision == null && mem.approvalItems[ak]) {
        incomingItem.decision = mem.approvalItems[ak].decision;
        incomingItem.reasons = mem.approvalItems[ak].reasons;
        incomingItem.details = mem.approvalItems[ak].details;
      }
      mem.approvalItems[ak] = Object.assign({}, mem.approvalItems[ak] || {}, incomingItem);
      mem.saves++;
      return persist().then(function () { return { ok: true, photo: mem.approvalItems[ak].photo || '' }; });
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
      if (payload.kind === 'myScoresAck') {
        var ackRow = mem.acks[key(payload.auditId, payload.itemId)];
        return { ok: true, found: !!(ackRow && ackRow.ackedAt >= (payload.updatedAt || '')) };
      }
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

  function approvalsNear(date) {
    var approvals = Object.keys(mem.approvals).map(function (id) { return mem.approvals[id]; }).filter(function (row) { return row.date === date; });
    var items = Object.keys(mem.approvalItems).map(function (id) { return mem.approvalItems[id]; }).filter(function (row) {
      return approvals.some(function (approval) { return approval.id === row.approvalId; });
    });
    return { approvals: approvals, items: items };
  }

  function finishedApproval(auditId) {
    var rows = Object.keys(mem.approvals).map(function (id) { return mem.approvals[id]; }).filter(function (row) {
      return row.auditId === auditId && root.AuditFormat.approvalFinished(row);
    });
    rows.sort(function (a, b) { return (a.finishedAt || a.startedAt || '') < (b.finishedAt || b.startedAt || '') ? 1 : -1; });
    return rows[0] || null;
  }

  function myScoresList() {
    var audits = Object.keys(mem.audits).map(function (id) { return mem.audits[id]; });
    audits.sort(function (a, b) { return (a.finishedAt || a.startedAt || '') < (b.finishedAt || b.startedAt || '') ? 1 : -1; });
    return {
      ok: true,
      audits: audits.map(function (audit) {
        var approval = finishedApproval(audit.id);
        var released = root.AuditFormat.scoresVisible(audit, approval);
        var card = {
          id: audit.id,
          store: audit.store,
          date: audit.date,
          finishedAt: audit.finishedAt || '',
          status: audit.status,
          cashier: audit.cashier || '',
          released: released
        };
        if (!released) return card;
        var answers = Object.keys(mem.answers).map(function (id) { return mem.answers[id]; }).filter(function (row) {
          return row.auditId === audit.id && row.result;
        });
        var decisions = Object.keys(mem.approvalItems).map(function (id) { return mem.approvalItems[id]; }).filter(function (row) {
          return row.approvalId === approval.id && row.decision;
        });
        card.deadline = audit.deadline || '';
        card.onTime = audit.onTime || '';
        card.ok = audit.ok;
        card.issues = audit.issues;
        card.fixed = audit.fixed;
        card.score = audit.score == null ? '' : audit.score;
        card.approval = { score: approval.score == null ? '' : approval.score, reviewer: approval.reviewer || '', finishedAt: approval.finishedAt || '' };
        card.answers = answers.map(function (row) {
          return { itemId: row.itemId, prompt: row.prompt || '', section: row.section || '', result: row.result };
        });
        card.decisions = decisions.map(function (row) { return { itemId: row.itemId, decision: row.decision }; });
        return card;
      })
    };
  }

  function myScoresDetail(payload) {
    var audit = mem.audits[payload.auditId];
    if (!audit) return { ok: false, error: 'Audit not found' };
    var approval = finishedApproval(audit.id);
    if (!root.AuditFormat.scoresVisible(audit, approval)) return { ok: false, locked: true, error: 'Waiting for manager review' };
    var decisions = {};
    Object.keys(mem.approvalItems).forEach(function (id) {
      var row = mem.approvalItems[id];
      if (row.approvalId === approval.id) decisions[row.itemId] = row;
    });
    var items = Object.keys(mem.answers).map(function (id) { return mem.answers[id]; }).filter(function (row) {
      return row.auditId === audit.id && row.result;
    }).map(function (row) {
      var decision = decisions[row.itemId];
      var declined = decision && decision.decision === 'not_approved';
      var reasons = decision && decision.reasons;
      if (Object.prototype.toString.call(reasons) === '[object Array]') reasons = reasons.join(' | ');
      return {
        itemId: row.itemId,
        prompt: row.prompt || '',
        section: row.section || '',
        result: row.result,
        note: row.note || '',
        updatedAt: row.updatedAt || '',
        photo1: row.photo1 || '',
        photo2: row.photo2 || '',
        decision: decision ? decision.decision : '',
        reasons: declined ? (reasons || '') : '',
        details: declined ? (decision.details || '') : '',
        managerPhoto: declined ? (decision.photo || '') : '',
        ackedAt: (mem.acks[key(audit.id, row.itemId)] || {}).ackedAt || ''
      };
    });
    return {
      ok: true,
      audit: {
        id: audit.id, store: audit.store, date: audit.date, finishedAt: audit.finishedAt || '',
        deadline: audit.deadline || '', onTime: audit.onTime || '', status: audit.status,
        ok: audit.ok, issues: audit.issues, fixed: audit.fixed,
        score: audit.score == null ? '' : audit.score, cashier: audit.cashier || ''
      },
      approval: { score: approval.score == null ? '' : approval.score, reviewer: approval.reviewer || '', finishedAt: approval.finishedAt || '' },
      items: items
    };
  }

  function myScoresAck(payload) {
    var audit = mem.audits[payload.auditId];
    if (!audit || !payload.itemId) return { ok: false, error: 'Missing item' };
    if (!root.AuditFormat.scoresVisible(audit, finishedApproval(audit.id))) return { ok: false, locked: true };
    var id = key(payload.auditId, payload.itemId);
    if (!mem.acks[id]) mem.acks[id] = { auditId: payload.auditId, itemId: payload.itemId, ackedAt: payload.ackedAt || new Date().toISOString() };
    mem.saves++;
    return persist().then(function () { return { ok: true, ackedAt: mem.acks[id].ackedAt }; });
  }

  function approvalList() {
    var audits = Object.keys(mem.audits).map(function (id) { return mem.audits[id]; }).filter(function (row) { return row.status === 'complete'; });
    audits.sort(function (a, b) { return (a.finishedAt || '') < (b.finishedAt || '') ? 1 : -1; });
    return {
      ok: true,
      audits: audits,
      approvals: Object.keys(mem.approvals).map(function (id) { return mem.approvals[id]; }),
      items: Object.keys(mem.approvalItems).map(function (id) { return mem.approvalItems[id]; })
    };
  }

  function approvalSource(payload) {
    var audit = mem.audits[payload.auditId];
    if (!audit || audit.status !== 'complete') return { ok: false, error: 'Audit not found' };
    var items = Object.keys(mem.answers).map(function (id) { return mem.answers[id]; }).filter(function (row) {
      return row.auditId === audit.id && row.result;
    }).map(function (row) {
      return {
        itemId: row.itemId,
        prompt: row.prompt || '',
        section: row.section || '',
        result: row.result,
        note: row.note || '',
        photo1: row.photo1 || '',
        photo2: row.photo2 || '',
        updatedAt: row.updatedAt || ''
      };
    });
    var approvals = Object.keys(mem.approvals).map(function (id) { return mem.approvals[id]; }).filter(function (row) { return row.auditId === audit.id; });
    var decisions = Object.keys(mem.approvalItems).map(function (id) { return mem.approvalItems[id]; }).filter(function (row) {
      return approvals.some(function (approval) { return approval.id === row.approvalId; });
    });
    return { ok: true, audit: audit, items: items, approvals: approvals, decisions: decisions };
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
    setFailApprovalItems: function (count) {
      return ready.then(load).then(function () {
        mem.failApprovalItems = count;
        return persist();
      });
    },
    setJonathanPin: function (pin) {
      return ready.then(load).then(function () {
        mem.jonathanPin = String(pin);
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
