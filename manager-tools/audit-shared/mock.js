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
  var failReads = { action: '', left: 0 };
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
          if (!mem.pinFails) mem.pinFails = {};
          if (!mem.pinLock) mem.pinLock = {};
          if (mem.jonathanSet == null) mem.jonathanSet = true;
          if (mem.managerSet == null) mem.managerSet = true;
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

  function reviewPinOk(pin) {
    var entered = String(pin || '');
    if (!entered) return false;
    if (mem.pin && entered === String(mem.pin)) return true;
    if (mem.managerPin && entered === String(mem.managerPin)) return true;
    return false;
  }

  var LOCK_MESSAGE = 'Too many tries. Please wait 10 minutes and try again.';

  function acceptPin(role, pin, allowReview) {
    if (!mem.pinFails) mem.pinFails = {};
    if (!mem.pinLock) mem.pinLock = {};
    var until = Number(mem.pinLock[role] || 0);
    if (until && Date.now() < until) return Promise.resolve({ ok: false, locked: true, error: LOCK_MESSAGE });
    var entered = String(pin || '');
    if (!entered) return Promise.resolve({ ok: false, error: 'PIN required', pin: true });
    var ok = false;
    var temporary = false;
    if (allowReview && mem.pin && entered === String(mem.pin)) ok = true;
    else {
      var expected = role === 'jonathan' ? mem.jonathanPin : mem.managerPin;
      var setFlag = role === 'jonathan' ? mem.jonathanSet : mem.managerSet;
      if (expected && entered === String(expected)) {
        ok = true;
        temporary = !setFlag;
      }
    }
    if (!ok) {
      mem.pinFails[role] = Number(mem.pinFails[role] || 0) + 1;
      var locked = mem.pinFails[role] >= 5;
      if (locked) {
        mem.pinLock[role] = Date.now() + 10 * 60 * 1000;
        mem.pinFails[role] = 0;
      }
      return persist().then(function () {
        if (locked) return { ok: false, locked: true, error: LOCK_MESSAGE };
        return { ok: false, error: 'PIN required', pin: true };
      });
    }
    var hadFail = Number(mem.pinFails[role] || 0) > 0;
    mem.pinFails[role] = 0;
    var result = { ok: true, mustSetPin: temporary };
    if (!hadFail) return Promise.resolve(result);
    return persist().then(function () { return result; });
  }

  function continuePin(role, pin, allowReview, allowTemporary) {
    return acceptPin(role, pin, allowReview).then(function (gate) {
      if (!gate.ok) return gate;
      if (gate.mustSetPin && !allowTemporary) return { ok: false, mustSetPin: true, error: 'Set your PIN on the home screen first.' };
      return gate;
    });
  }

  function randomTemp() {
    var pin = String(1000 + Math.floor(Math.random() * 9000));
    if (root.AuditFormat.easyPin(pin)) return randomTemp();
    return pin;
  }

  function pinAdmin(payload) {
    if (payload.action === 'pinResetJonathan') {
      return acceptPin('management', payload.pin, false).then(function (gate) {
        if (!gate.ok) return gate;
        if (gate.mustSetPin) return { ok: false, error: 'Set your management PIN first.' };
        var temp = mem.forceTemp || randomTemp();
        mem.jonathanPin = temp;
        mem.jonathanSet = false;
        mem.forceTemp = '';
        if (!mem.pinLock) mem.pinLock = {};
        if (!mem.pinFails) mem.pinFails = {};
        mem.pinLock.jonathan = 0;
        mem.pinFails.jonathan = 0;
        return persist().then(function () { return { ok: true, temporaryPin: temp }; });
      });
    }
    var role = payload.role === 'jonathan' ? 'jonathan' : payload.role === 'management' ? 'management' : '';
    if (!role) return Promise.resolve({ ok: false, error: 'Missing role' });
    var current = payload.action === 'pinChange' ? payload.currentPin : payload.pin;
    return acceptPin(role, current, false).then(function (gate) {
      if (!gate.ok) return gate;
      var problem = root.AuditFormat.pinProblem(payload.newPin, current);
      if (problem) return { ok: false, error: problem };
      if (String(payload.newPin || '') !== String(payload.confirm || '')) return { ok: false, error: 'Those PINs don\'t match.' };
      if (role === 'jonathan') {
        mem.jonathanPin = String(payload.newPin);
        mem.jonathanSet = true;
      } else {
        mem.managerPin = String(payload.newPin);
        mem.managerSet = true;
      }
      return persist().then(function () { return { ok: true }; });
    });
  }

  function handleNow(payload) {
    payload = payload || {};
    if (payload.action === 'ping') return { ok: true, ready: true, app: 'Varsa Store Audit mock' };
    if (payload.action === 'carryover') return { ok: true, items: carryItems(payload.store) };
    if (payload.action === 'pinSet' || payload.action === 'pinChange' || payload.action === 'pinResetJonathan') return pinAdmin(payload);
    if (payload.action === 'reviewAuth') {
      return continuePin('management', payload.pin, true, true).then(function (gate) {
        if (!gate.ok) return gate;
        return { ok: true, mustSetPin: !!gate.mustSetPin };
      });
    }
    if (payload.action === 'reviewList') {
      return continuePin('management', payload.pin, true, false).then(function (gate) {
        if (!gate.ok) return gate;
        return { ok: true, audits: auditsOn(payload.date), answers: answersForDate(payload.date), review: reviewForDate(payload.date), approvals: approvalsNear(payload.date) };
      });
    }
    if (payload.action === 'review') {
      return continuePin('management', payload.pin, true, false).then(function (gate) {
        if (!gate.ok) return gate;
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
      });
    }
    if (payload.action === 'checkAuth') {
      return continuePin('management', payload.pin, false, true).then(function (gate) {
        if (!gate.ok) return gate;
        return { ok: true, mustSetPin: !!gate.mustSetPin };
      });
    }
    if (payload.action === 'approvalList') {
      return continuePin('management', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        return approvalList();
      });
    }
    if (payload.action === 'approvalSource') {
      return continuePin('management', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        return approvalSource(payload);
      });
    }
    if (payload.action === 'cashierScoresList') {
      return continuePin('management', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        return cashierScoresList(payload);
      });
    }
    if (payload.action === 'cashierScoreDetail') {
      return continuePin('management', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        return cashierScoreDetail(payload);
      });
    }
    if (payload.action === 'myScoresAuth') {
      return continuePin('jonathan', payload.pin, false, true).then(function (gate) {
        if (!gate.ok) return gate;
        return { ok: true, mustSetPin: !!gate.mustSetPin };
      });
    }
    if (payload.action === 'myScoresList') {
      return continuePin('jonathan', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        return myScoresList();
      });
    }
    if (payload.action === 'myScoresDetail') {
      return continuePin('jonathan', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        return myScoresDetail(payload);
      });
    }
    if (payload.action === 'myScoresAck') {
      return continuePin('jonathan', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        return myScoresAck(payload);
      });
    }
    if (payload.action === 'saveApproval') {
      return continuePin('management', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
        var approval = payload.approval || {};
        mem.approvals[approval.id] = root.AuditFormat.mergeAudit(mem.approvals[approval.id], approval);
        mem.saves++;
        return persist().then(function () { return { ok: true }; });
      });
    }
    if (payload.action === 'saveApprovalItem') {
      return continuePin('management', payload.pin, false, false).then(function (gate) {
        if (!gate.ok) return gate;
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
      });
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

  function rosterNames() {
    var store = (root.AUDIT_CHECKLIST.stores || [])[0] || {};
    return (store.cashiers || []).slice();
  }

  function monthKey(iso) {
    return root.AuditFormat.chicagoDay(iso).slice(0, 7);
  }

  function recentMonthKeys(ym) {
    var parts = String(ym || '').split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    if (!(year >= 2000) || !(month >= 1) || month > 12) {
      var now = new Date();
      year = now.getUTCFullYear();
      month = now.getUTCMonth() + 1;
    }
    var out = [];
    for (var i = 5; i >= 0; i--) {
      var y = year;
      var m = month - i;
      while (m < 1) { m += 12; y -= 1; }
      out.push(String(y) + '-' + (m < 10 ? '0' : '') + m);
    }
    return out;
  }

  function averageNumbers(values) {
    var nums = [];
    (values || []).forEach(function (value) {
      if (value == null || value === '' || isNaN(Number(value))) return;
      nums.push(Number(value));
    });
    if (!nums.length) return null;
    var sum = 0;
    nums.forEach(function (n) { sum += n; });
    return Math.round(sum / nums.length);
  }

  function shiftRows(audits) {
    var rows = [];
    audits.forEach(function (audit) {
      var approval = finishedApproval(audit.id);
      var released = root.AuditFormat.scoresVisible(audit, approval);
      var answers = Object.keys(mem.answers).map(function (id) { return mem.answers[id]; }).filter(function (row) {
        return row.auditId === audit.id && row.result;
      });
      var decisions = [];
      if (released && approval) {
        decisions = Object.keys(mem.approvalItems).map(function (id) { return mem.approvalItems[id]; }).filter(function (row) {
          return row.approvalId === approval.id && row.decision;
        }).map(function (row) {
          return { itemId: row.itemId, decision: row.decision, reasons: row.reasons, details: row.details, managerPhoto: row.photo || '' };
        });
      }
      var scoredPeople = released ? root.AuditFormat.scoreAuditCashiers(root.AUDIT_CHECKLIST, audit, answers, decisions) : root.AuditFormat.cashierPeople(audit);
      scoredPeople.forEach(function (person) {
        rows.push({
          name: person.name,
          auditId: audit.id,
          store: audit.store,
          date: audit.date,
          roles: person.roles,
          status: released ? 'scored' : 'pending',
          score: released ? person.score : null,
          band: released ? person.band : null,
          ok: released ? person.ok : 0,
          fixed: released ? person.fixed : 0,
          notOk: released ? person.notOk : 0,
          lost: released ? person.lost : []
        });
      });
    });
    return rows;
  }

  function cashierScoresList(payload) {
    var audits = Object.keys(mem.audits).map(function (id) { return mem.audits[id]; });
    var date = String(payload.date || '').slice(0, 10);
    var month = String(payload.month || '').slice(0, 7);
    if (date) {
      return {
        ok: true,
        mode: 'date',
        date: date,
        roster: rosterNames(),
        shifts: shiftRows(audits.filter(function (audit) { return root.AuditFormat.chicagoDay(audit.date) === date; }))
      };
    }
    var months = recentMonthKeys(month);
    var shifts = shiftRows(audits.filter(function (audit) { return months.indexOf(monthKey(audit.date)) !== -1; })).filter(function (row) {
      return row.status === 'scored' && row.score != null;
    });
    var names = {};
    rosterNames().forEach(function (name) { names[name] = true; });
    shifts.forEach(function (row) { names[row.name] = true; });
    var roster = rosterNames();
    var cashiers = Object.keys(names).map(function (name) {
      var spark = months.map(function (key) {
        var mine = shifts.filter(function (row) { return row.name === name && monthKey(row.date) === key; });
        return { month: key, score: averageNumbers(mine.map(function (row) { return row.score; })) };
      });
      var current = spark.filter(function (point) { return point.month === month; })[0];
      var average = current ? current.score : null;
      return { name: name, average: average, band: root.AuditFormat.approvalBand(average), spark: spark };
    });
    cashiers.sort(function (a, b) {
      var ar = roster.indexOf(a.name);
      var br = roster.indexOf(b.name);
      if (ar === -1) ar = 999;
      if (br === -1) br = 999;
      return ar - br;
    });
    return { ok: true, mode: 'month', month: month, months: months, roster: roster, cashiers: cashiers };
  }

  function cashierScoreDetail(payload) {
    var name = String(payload.name || '');
    var month = String(payload.month || '').slice(0, 7);
    var audits = Object.keys(mem.audits).map(function (id) { return mem.audits[id]; }).filter(function (audit) {
      return monthKey(audit.date) === month;
    });
    var shifts = shiftRows(audits).filter(function (row) { return row.name === name && row.status === 'scored'; });
    shifts.sort(function (a, b) { return String(a.date) < String(b.date) ? 1 : -1; });
    var counts = { great: 0, attention: 0, poor: 0 };
    var missedMap = {};
    shifts.forEach(function (row) {
      if (row.band && row.band.name === 'Great') counts.great += 1;
      else if (row.band && row.band.name === 'Needs attention') counts.attention += 1;
      else if (row.band) counts.poor += 1;
      (row.lost || []).forEach(function (item) {
        if (!missedMap[item.id]) missedMap[item.id] = { id: item.id, prompt: item.prompt, points: 0, times: 0, photo1: '', managerPhoto: '', details: '', reasons: '' };
        var bucket = missedMap[item.id];
        bucket.points += item.cost;
        bucket.times += 1;
        if (item.photo1) bucket.photo1 = item.photo1;
        if (item.managerPhoto) bucket.managerPhoto = item.managerPhoto;
        if (item.details) bucket.details = item.details;
        if (item.reasons) bucket.reasons = item.reasons;
      });
    });
    var missed = Object.keys(missedMap).map(function (id) { return missedMap[id]; });
    missed.sort(function (a, b) { return b.points - a.points; });
    var average = averageNumbers(shifts.map(function (row) { return row.score; }));
    return { ok: true, name: name, month: month, average: average, band: root.AuditFormat.approvalBand(average), counts: counts, shifts: shifts, missed: missed.slice(0, 8) };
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
          openingCashier: audit.openingCashier || '',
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
        score: audit.score == null ? '' : audit.score, cashier: audit.cashier || '', openingCashier: audit.openingCashier || ''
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
        mem.managerSet = true;
        return persist();
      });
    },
    setTemporaryPin: function (role, pin) {
      return ready.then(load).then(function () {
        if (role === 'jonathan') {
          mem.jonathanPin = String(pin);
          mem.jonathanSet = false;
        } else {
          mem.managerPin = String(pin);
          mem.managerSet = false;
        }
        return persist();
      });
    },
    setForceTemp: function (pin) {
      return ready.then(load).then(function () {
        mem.forceTemp = String(pin || '');
        return persist();
      });
    },
    setFailReads: function (action, count) {
      failReads.action = action;
      failReads.left = count;
      return Promise.resolve();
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
        mem.jonathanSet = true;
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
      return ready.then(load).then(function () {
        if (failReads.left > 0 && payload && payload.action === failReads.action) {
          failReads.left -= 1;
          return Promise.reject(new Error('offline'));
        }
        return handleNow(payload);
      });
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
