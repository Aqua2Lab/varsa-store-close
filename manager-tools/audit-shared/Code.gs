/**
 * Varsa Group · Store Audit
 * One deployment for LIVE and a second deployment for TEST.
 * Do not paste this over the Cashier Tools script.
 *
 * Script properties (Project Settings → Script properties):
 *   SHEET_ID         spreadsheet id
 *   DRIVE_FOLDER_ID  photo folder id
 *   REVIEW_PIN       legacy review PIN, still accepted for Review
 *   MANAGER_PIN      temporary management PIN, until PIN_HASH_MANAGEMENT is set
 *   JONATHAN_PIN     temporary Jonathan PIN, until PIN_HASH_JONATHAN is set
 *   PIN_HASH_JONATHAN / PIN_HASH_MANAGEMENT   salted SHA-256, salt$hash
 *   PIN_SET_JONATHAN / PIN_SET_MANAGEMENT     true after that person chooses a PIN
 *
 * Deploy → Web app → Execute as Me → Anyone.
 * Paste the /exec URL into manager-tools/audit/env.js or audit-test/env.js.
 *
 * Tabs created on the spreadsheet: Audits, Answers, Review, Approvals, ApprovalItems, Acks.
 * Photos: Drive / store name / yyyy-mm-dd / auditId_itemId_slot.jpg
 * Saving the same audit id + item id updates that row. It does not add another.
 */
var AUDIT_TABS = {
  Audits: ['Audit ID', 'Store', 'Auditor', 'Date', 'Started', 'Finished', 'Status', 'Deadline', 'On Time', 'OK', 'Issues', 'Fixed', 'Answered', 'Total', 'Current Item', 'Score', 'Updated', 'Cashier', 'OpeningCashier'],
  Answers: ['Audit ID', 'Item ID', 'Store', 'Date', 'Section', 'Item', 'Result', 'Note', 'Pumps', 'Doors', 'Temp F', 'Temp Flag', 'Time In', 'Time Out', 'Photo 1', 'Photo 2', 'Source Audit', 'Source Item', 'Updated', 'Responsible'],
  Review: ['Audit ID', 'Item ID', 'Store', 'Date', 'Action', 'Assignee', 'Comment', 'Carry Over', 'Updated'],
  Approvals: ['Approval ID', 'Audit ID', 'Store', 'Audit Date', 'Reviewer', 'Started', 'Finished', 'Status', 'Score', 'Approved Count', 'Not Approved Count'],
  ApprovalItems: ['Approval ID', 'Audit ID', 'Item ID', 'Decision', 'Reasons', 'Details', 'Manager Photo URL', 'Timestamp'],
  Acks: ['Audit ID', 'Item ID', 'Acked At']
};

// Plain text columns. Sheets otherwise turns dates, deadlines, cooler times, and door lists into date values.
var TEXT_COLUMNS = {
  Audits: { 'Date': 'date', 'Started': 'stamp', 'Finished': 'stamp', 'Deadline': 'time', 'Updated': 'stamp', 'Cashier': 'text', 'OpeningCashier': 'text' },
  Answers: { 'Date': 'date', 'Pumps': 'list', 'Doors': 'list', 'Time In': 'time', 'Time Out': 'time', 'Updated': 'stamp', 'Responsible': 'text' },
  Review: { 'Date': 'date', 'Updated': 'stamp' },
  Approvals: { 'Audit Date': 'date', 'Started': 'stamp', 'Finished': 'stamp' },
  ApprovalItems: { 'Timestamp': 'stamp', 'Reasons': 'list' },
  Acks: { 'Acked At': 'stamp' }
};

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'ping' || !p.action) return out_(ping_(), p.callback);
    if (!ready_()) return out_({ ok: false, error: 'Not connected yet', ready: false }, p.callback);
    if (p.action === 'confirm') return out_(confirm_(p), p.callback);
    if (p.action === 'carryover') return out_({ ok: true, items: carryover_(p.store) }, p.callback);
    if (p.action === 'reviewAuth') return out_(authOk_(gatePin_(p, 'management', true)), p.callback);
    if (p.action === 'reviewList') {
      var reviewGate = openedPin_(p, 'management', true);
      if (reviewGate) return out_(reviewGate, p.callback);
      return out_(reviewList_(p.date), p.callback);
    }
    if (p.action === 'checkAuth') return out_(authOk_(gatePin_(p, 'management', false)), p.callback);
    if (p.action === 'approvalList' || p.action === 'approvalSource') {
      var approvalGate = openedPin_(p, 'management', false);
      if (approvalGate) return out_(approvalGate, p.callback);
      if (p.action === 'approvalList') return out_(approvalList_(), p.callback);
      return out_(approvalSource_(p), p.callback);
    }
    if (p.action === 'cashierScoresList' || p.action === 'cashierScoreDetail') {
      var cashierGate = openedPin_(p, 'management', false);
      if (cashierGate) return out_(cashierGate, p.callback);
      if (p.action === 'cashierScoresList') return out_(cashierScoresList_(p), p.callback);
      return out_(cashierScoreDetail_(p), p.callback);
    }
    if (p.action === 'myScoresAuth') return out_(authOk_(gatePin_(p, 'jonathan', false)), p.callback);
    if (p.action === 'myScoresList' || p.action === 'myScoresDetail') {
      var scoreGate = openedPin_(p, 'jonathan', false);
      if (scoreGate) return out_(scoreGate, p.callback);
      if (p.action === 'myScoresList') return out_(myScoresList_(), p.callback);
      return out_(myScoresDetail_(p), p.callback);
    }
    return out_({ ok: false, error: 'Unknown action' }, p.callback);
  } catch (err) {
    return out_({ ok: false, error: String(err) }, p.callback);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!ready_()) return json_({ ok: false, error: 'Not connected yet', ready: false });
    if (data.action === 'pinSet') return json_(pinSet_(data));
    if (data.action === 'pinChange') return json_(pinChange_(data));
    if (data.action === 'pinResetJonathan') return json_(pinResetJonathan_(data));
    if (data.action === 'save') return json_(save_(data));
    if (data.action === 'review') {
      var reviewGate = openedPin_(data, 'management', true);
      if (reviewGate) return json_(reviewGate);
      return json_(saveReview_(data));
    }
    if (data.action === 'saveApproval' || data.action === 'saveApprovalItem') {
      var approvalGate = openedPin_(data, 'management', false);
      if (approvalGate) return json_(approvalGate);
      if (data.action === 'saveApproval') return json_(saveApproval_(data));
      return json_(saveApprovalItem_(data));
    }
    if (data.action === 'myScoresAck') {
      var scoreGate = openedPin_(data, 'jonathan', false);
      if (scoreGate) return json_(scoreGate);
      return json_(myScoresAck_(data));
    }
    if (data.action === 'ping') return json_(ping_());
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function props_() {
  return PropertiesService.getScriptProperties();
}

function ready_() {
  var p = props_();
  return !!(p.getProperty('SHEET_ID') && p.getProperty('DRIVE_FOLDER_ID') && p.getProperty('REVIEW_PIN'));
}

function ping_() {
  var okSheet = false;
  if (props_().getProperty('SHEET_ID')) {
    sheet_('Audits');
    sheet_('Answers');
    sheet_('Review');
    okSheet = true;
  }
  return {
    ok: true,
    app: 'Varsa Store Audit',
    ready: ready_(),
    sheet: okSheet,
    time: new Date().toISOString()
  };
}

function lockMessage_() {
  return 'Too many tries. Please wait 10 minutes and try again.';
}

function pinCache_() {
  return CacheService.getScriptCache();
}

function pinLocked_(role) {
  return !!pinCache_().get('pin-lock-' + role);
}

function clearPinFails_(role) {
  var cache = pinCache_();
  cache.remove('pin-fail-' + role);
  cache.remove('pin-lock-' + role);
}

function notePinFail_(role) {
  var cache = pinCache_();
  var count = Number(cache.get('pin-fail-' + role) || '0') + 1;
  if (count >= 5) {
    cache.put('pin-lock-' + role, '1', 600);
    cache.remove('pin-fail-' + role);
    return true;
  }
  cache.put('pin-fail-' + role, String(count), 600);
  return false;
}

function bytesHex_(bytes) {
  return bytes.map(function (b) {
    var v = b < 0 ? b + 256 : b;
    var s = v.toString(16);
    return s.length === 1 ? '0' + s : s;
  }).join('');
}

function hashPin_(pin, salt) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(salt) + ':' + String(pin), Utilities.Charset.UTF_8);
  return bytesHex_(digest);
}

function hashMatches_(stored, pin) {
  var parts = String(stored || '').split('$');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  return hashPin_(pin, parts[0]) === parts[1];
}

function savePinHash_(role, pin) {
  var salt = '';
  var i;
  for (i = 0; i < 16; i++) salt += ('0' + Math.floor(Math.random() * 256).toString(16)).slice(-2);
  var hashKey = role === 'jonathan' ? 'PIN_HASH_JONATHAN' : 'PIN_HASH_MANAGEMENT';
  var setKey = role === 'jonathan' ? 'PIN_SET_JONATHAN' : 'PIN_SET_MANAGEMENT';
  var plainKey = role === 'jonathan' ? 'JONATHAN_PIN' : 'MANAGER_PIN';
  var props = props_();
  props.setProperty(hashKey, salt + '$' + hashPin_(pin, salt));
  props.setProperty(setKey, 'true');
  props.deleteProperty(plainKey);
}

function easyPin_(pin) {
  var text = String(pin || '');
  if (!/^\d{4,6}$/.test(text)) return false;
  if (/^(\d)\1+$/.test(text)) return true;
  var up = true;
  var down = true;
  var i;
  for (i = 1; i < text.length; i++) {
    var diff = Number(text.charAt(i)) - Number(text.charAt(i - 1));
    if (diff !== 1) up = false;
    if (diff !== -1) down = false;
  }
  if (up || down) return true;
  if (text.length % 2 === 0) {
    var half = text.length / 2;
    if (text.slice(0, half) === text.slice(half)) return true;
  }
  return false;
}

function pinProblem_(pin, previous) {
  var text = String(pin || '');
  if (!/^\d{4,6}$/.test(text)) return 'Use 4 to 6 digits.';
  if (previous && text === String(previous)) return 'Choose a different PIN from the one you use now.';
  if (easyPin_(text)) return 'Choose a PIN that isn\'t easy to guess.';
  return '';
}

function randomPin_() {
  var tries = 0;
  var pin = '7391';
  while (tries < 20) {
    pin = ('0000' + Math.floor(Math.random() * 10000)).slice(-4);
    if (!easyPin_(pin)) return pin;
    tries += 1;
  }
  return '7391';
}

function matchRolePin_(role, entered) {
  var hashKey = role === 'jonathan' ? 'PIN_HASH_JONATHAN' : 'PIN_HASH_MANAGEMENT';
  var plainKey = role === 'jonathan' ? 'JONATHAN_PIN' : 'MANAGER_PIN';
  var props = props_();
  var stored = props.getProperty(hashKey) || '';
  if (stored) {
    if (hashMatches_(stored, entered)) return { ok: true, temporary: false };
    return { ok: false };
  }
  var plain = props.getProperty(plainKey) || '';
  if (plain && String(entered) === String(plain)) return { ok: true, temporary: true };
  return { ok: false };
}

function gatePin_(data, role, allowReview) {
  if (pinLocked_(role)) return { ok: false, locked: true, error: lockMessage_() };
  var entered = String((data && data.pin) || '');
  if (!entered) return { ok: false, error: 'PIN required', pin: true };
  if (allowReview) {
    var review = props_().getProperty('REVIEW_PIN') || '';
    if (review && entered === String(review)) {
      clearPinFails_(role);
      return { ok: true, mustSetPin: false };
    }
  }
  var match = matchRolePin_(role, entered);
  if (!match.ok) {
    if (notePinFail_(role)) return { ok: false, locked: true, error: lockMessage_() };
    return { ok: false, error: 'PIN required', pin: true };
  }
  clearPinFails_(role);
  return { ok: true, mustSetPin: !!match.temporary };
}

function authOk_(gate) {
  if (!gate.ok) return gate;
  return { ok: true, mustSetPin: !!gate.mustSetPin };
}

function openedPin_(data, role, allowReview) {
  var gate = gatePin_(data, role, allowReview);
  if (!gate.ok) return gate;
  if (gate.mustSetPin) return { ok: false, mustSetPin: true, error: 'Set your PIN on the home screen first.' };
  return null;
}

function roleName_(data) {
  if (data && data.role === 'jonathan') return 'jonathan';
  if (data && data.role === 'management') return 'management';
  return '';
}

function pinSet_(data) {
  var role = roleName_(data);
  if (!role) return { ok: false, error: 'Missing role' };
  var gate = gatePin_(data, role, false);
  if (!gate.ok) return gate;
  var problem = pinProblem_(data.newPin, data.pin);
  if (problem) return { ok: false, error: problem };
  if (String(data.newPin || '') !== String(data.confirm || '')) return { ok: false, error: 'Those PINs don\'t match.' };
  savePinHash_(role, data.newPin);
  return { ok: true };
}

function pinChange_(data) {
  var role = roleName_(data);
  if (!role) return { ok: false, error: 'Missing role' };
  var current = String(data.currentPin || '');
  var gate = gatePin_({ pin: current }, role, false);
  if (!gate.ok) return gate;
  var problem = pinProblem_(data.newPin, current);
  if (problem) return { ok: false, error: problem };
  if (String(data.newPin || '') !== String(data.confirm || '')) return { ok: false, error: 'Those PINs don\'t match.' };
  savePinHash_(role, data.newPin);
  return { ok: true };
}

function pinResetJonathan_(data) {
  var gate = gatePin_(data, 'management', false);
  if (!gate.ok) return gate;
  if (gate.mustSetPin) return { ok: false, error: 'Set your management PIN first.' };
  var temp = randomPin_();
  var props = props_();
  props.deleteProperty('PIN_HASH_JONATHAN');
  props.setProperty('PIN_SET_JONATHAN', 'false');
  props.setProperty('JONATHAN_PIN', temp);
  clearPinFails_('jonathan');
  return { ok: true, temporaryPin: temp };
}

function ss_() {
  return SpreadsheetApp.openById(props_().getProperty('SHEET_ID'));
}

function sheet_(name) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  var headers = AUDIT_TABS[name];
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    textFormats_(sh, name);
    return sh;
  }
  var width = Math.max(sh.getLastColumn(), 1);
  var current = sh.getRange(1, 1, 1, width).getValues()[0].map(function (h) { return String(h || ''); });
  headers.forEach(function (header) {
    if (current.indexOf(header) === -1) {
      current.push(header);
      sh.getRange(1, current.length).setValue(header).setFontWeight('bold');
    }
  });
  if (sh.getFrozenRows() < 1) sh.setFrozenRows(1);
  textFormats_(sh, name);
  return sh;
}

function headers_(sh) {
  var width = Math.max(sh.getLastColumn(), 1);
  return sh.getRange(1, 1, 1, width).getValues()[0].map(function (h) { return String(h || ''); });
}

function objects_(sh) {
  var headers = headers_(sh);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, headers.length).getValues();
  return values.map(function (line, index) {
    var row = { _row: index + 2 };
    headers.forEach(function (header, i) { row[header] = line[i]; });
    return row;
  });
}

function findRow_(sh, auditId, itemId) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var width = itemId == null ? 1 : 2;
  var values = sh.getRange(2, 1, last - 1, width).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    if (String(values[i][0]) !== String(auditId)) continue;
    if (width === 1 || String(values[i][1]) === String(itemId)) return i + 2;
  }
  return 0;
}

function textFormats_(sh, name) {
  var headers = headers_(sh);
  var spec = TEXT_COLUMNS[name] || {};
  Object.keys(spec).forEach(function (header) {
    var col = headers.indexOf(header);
    if (col < 0) return;
    sh.getRange(2, col + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
  });
}

function write_(sh, rowNumber, obj, tab) {
  var headers = headers_(sh);
  var row = rowNumber || sh.getLastRow() + 1;
  var spec = TEXT_COLUMNS[tab] || {};
  headers.forEach(function (header, i) {
    if (spec[header]) sh.getRange(row, i + 1).setNumberFormat('@');
  });
  var line = headers.map(function (header) {
    var value = obj[header];
    return value == null ? '' : value;
  });
  sh.getRange(row, 1, 1, headers.length).setValues([line]);
}

function isDate_(value) {
  return Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime());
}

function timeValue_(value) {
  if (isDate_(value)) return value.getTime();
  var parsed = Date.parse(text_(value));
  return isNaN(parsed) ? 0 : parsed;
}

function readCell_(value, kind) {
  if (value == null || value === '') return '';
  if (kind === 'date') {
    if (isDate_(value)) return Utilities.formatDate(value, 'America/Chicago', 'yyyy-MM-dd');
    var dated = text_(value).match(/^(\d{4}-\d{2}-\d{2})/);
    return dated ? dated[1] : text_(value);
  }
  if (kind === 'time') {
    if (isDate_(value)) return Utilities.formatDate(value, 'America/Chicago', 'HH:mm');
    var timed = text_(value).match(/(\d{1,2}):(\d{2})/);
    return timed ? ('0' + timed[1]).slice(-2) + ':' + timed[2] : text_(value);
  }
  if (kind === 'stamp') {
    if (isDate_(value)) return Utilities.formatDate(value, 'UTC', "yyyy-MM-dd'T'HH:mm:ss'Z'");
    return text_(value);
  }
  if (kind === 'list') {
    if (isDate_(value)) return Utilities.formatDate(value, 'America/Chicago', 'HH:mm');
    if (typeof value === 'number') return String(value);
    return text_(value);
  }
  return text_(value);
}

function newer_(existing, incoming) {
  var left = timeValue_(existing);
  var right = timeValue_(incoming);
  return !!(left && right && left > right);
}

function matchingRows_(sh, auditId, itemId) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var width = itemId == null ? 1 : 2;
  var values = sh.getRange(2, 1, last - 1, width).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]) !== String(auditId)) continue;
    if (width === 1 || String(values[i][1]) === String(itemId)) rows.push(i + 2);
  }
  return rows;
}

function rowObject_(sh, rowNumber) {
  var headers = headers_(sh);
  var line = sh.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
  var obj = { _row: rowNumber };
  headers.forEach(function (header, i) { obj[header] = line[i]; });
  return obj;
}

function setHeader_(sh, row, header, value) {
  var col = headers_(sh).indexOf(header);
  if (col < 0) return;
  var cell = sh.getRange(row, col + 1);
  cell.setNumberFormat('@');
  cell.setValue(value == null ? '' : value);
}

function keepOneRow_(sh, auditId, itemId) {
  var rows = matchingRows_(sh, auditId, itemId);
  if (!rows.length) return { row: 0, existing: null };
  var merged = {};
  rows.forEach(function (row) {
    var obj = rowObject_(sh, row);
    Object.keys(obj).forEach(function (key) {
      if (key === '_row') return;
      if (obj[key] !== '' && obj[key] != null) merged[key] = obj[key];
    });
  });
  var keep = rows[rows.length - 1];
  var removed = 0;
  for (var i = rows.length - 2; i >= 0; i--) {
    sh.deleteRow(rows[i]);
    removed++;
  }
  keep -= removed;
  merged._row = keep;
  return { row: keep, existing: merged };
}

function keepMatching_(sh, pairs) {
  var headers = headers_(sh);
  var last = sh.getLastRow();
  if (last < 2) return { row: 0, existing: null };
  var values = sh.getRange(2, 1, last - 1, headers.length).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    var ok = true;
    Object.keys(pairs).forEach(function (header) {
      var col = headers.indexOf(header);
      if (col < 0 || String(values[i][col]) !== String(pairs[header])) ok = false;
    });
    if (ok) rows.push(i + 2);
  }
  if (!rows.length) return { row: 0, existing: null };
  var merged = {};
  rows.forEach(function (row) {
    var obj = rowObject_(sh, row);
    Object.keys(obj).forEach(function (key) {
      if (key === '_row') return;
      if (obj[key] !== '' && obj[key] != null) merged[key] = obj[key];
    });
  });
  var keep = rows[rows.length - 1];
  var removed = 0;
  for (var n = rows.length - 2; n >= 0; n--) {
    sh.deleteRow(rows[n]);
    removed++;
  }
  keep -= removed;
  merged._row = keep;
  return { row: keep, existing: merged };
}

function partialAnswer_(answer) {
  if (!answer) return true;
  return answer.result == null && answer.prompt == null && answer.section == null && answer.note == null;
}

function text_(value) {
  if (value == null) return '';
  if (Object.prototype.toString.call(value) === '[object Array]') value = value.join(', ');
  var s = String(value).replace(/\r/g, '').trim();
  if (s.length > 5000) s = s.slice(0, 5000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function save_(data) {
  var audit = data.audit || {};
  var answer = data.answer || null;
  if (!audit.id) return { ok: false, error: 'Missing audit id' };
  upsertAudit_(audit);
  var photo1 = '';
  var photo2 = '';
  if (answer && answer.itemId) {
    var saved = upsertAnswer_(audit, answer, data.photo || null);
    photo1 = saved.photo1;
    photo2 = saved.photo2;
  }
  return { ok: true, auditId: audit.id, itemId: answer && answer.itemId, photo1: photo1, photo2: photo2, updatedAt: answer ? answer.updatedAt : audit.updatedAt };
}

function upsertAudit_(audit) {
  var sh = sheet_('Audits');
  var kept = keepOneRow_(sh, audit.id, null);
  var existing = kept.existing;
  if (existing && newer_(existing.Updated, audit.updatedAt || '')) return;
  var finished = text_(audit.finishedAt || '');
  var score = '';
  if (String(audit.status || '') === 'complete' && audit.score != null && audit.score !== '') score = num_(audit.score);
  else if (existing && existing.Score != null && existing.Score !== '') score = existing.Score;
  write_(sh, kept.row, {
    'Audit ID': text_(audit.id),
    'Store': text_(audit.store),
    'Auditor': text_(audit.auditor),
    'Date': text_(audit.date),
    'Started': text_(audit.startedAt),
    'Finished': finished,
    'Status': text_(audit.status || 'in_progress'),
    'Deadline': (existing && text_(existing.Deadline)) || text_(audit.deadline),
    'On Time': (existing && text_(existing['On Time'])) || '',
    'OK': num_(audit.ok),
    'Issues': num_(audit.issues),
    'Fixed': num_(audit.fixed),
    'Answered': num_(audit.answered),
    'Total': num_(audit.total),
    'Current Item': text_(audit.currentItem),
    'Score': score,
    'Updated': text_(audit.updatedAt),
    'Cashier': text_(audit.cashier) || (existing ? text_(existing.Cashier) : ''),
    'OpeningCashier': text_(audit.openingCashier) || (existing ? text_(existing.OpeningCashier) : '')
  }, 'Audits');
}

function upsertAnswer_(audit, answer, photo) {
  var sh = sheet_('Answers');
  var kept = keepOneRow_(sh, audit.id, answer.itemId);
  var existing = kept.existing;
  var partial = partialAnswer_(answer);
  var stale = existing && newer_(existing.Updated, answer.updatedAt || '');
  var photo1 = existing ? text_(existing['Photo 1']) : '';
  var photo2 = existing ? text_(existing['Photo 2']) : '';
  if (photo && photo.dataUrl) {
    var slot = Number(photo.slot) === 2 ? 2 : 1;
    var url = savePhoto_(text_(audit.store), readCell_(audit.date, 'date'), text_(audit.id), text_(answer.itemId), slot, photo.dataUrl);
    if (url) {
      if (slot === 2) photo2 = url;
      else photo1 = url;
    }
  }
  if (existing && (partial || stale)) {
    if (photo1 !== text_(existing['Photo 1'])) setHeader_(sh, kept.row, 'Photo 1', photo1);
    if (photo2 !== text_(existing['Photo 2'])) setHeader_(sh, kept.row, 'Photo 2', photo2);
    return { photo1: photo1, photo2: photo2 };
  }
  write_(sh, kept.row, {
    'Audit ID': text_(audit.id),
    'Item ID': text_(answer.itemId),
    'Store': text_(audit.store),
    'Date': text_(audit.date),
    'Section': text_(answer.section),
    'Item': text_(answer.prompt),
    'Result': text_(answer.result),
    'Note': text_(answer.note),
    'Pumps': text_(answer.pumps),
    'Doors': text_(answer.doors),
    'Temp F': answer.tempF === '' || answer.tempF == null ? '' : num_(answer.tempF),
    'Temp Flag': answer.tempFlag ? 'yes' : '',
    'Time In': text_(answer.timeIn),
    'Time Out': text_(answer.timeOut),
    'Photo 1': photo1,
    'Photo 2': photo2,
    'Source Audit': text_(answer.sourceAuditId),
    'Source Item': text_(answer.sourceItemId),
    'Updated': text_(answer.updatedAt),
    'Responsible': knownResponsible_(answer.responsible) || text_(answer.responsible) || (existing ? text_(existing.Responsible) : '')
  }, 'Answers');
  return { photo1: photo1, photo2: photo2 };
}

function saveReview_(data) {
  var sh = sheet_('Review');
  var kept = keepOneRow_(sh, data.auditId, data.itemId);
  var existing = kept.existing;
  if (existing && newer_(existing.Updated, data.updatedAt || '')) return { ok: true, stale: true };
  write_(sh, kept.row, {
    'Audit ID': text_(data.auditId),
    'Item ID': text_(data.itemId),
    'Store': text_(data.store),
    'Date': text_(data.date),
    'Action': text_(data.actionName),
    'Assignee': text_(data.assignee),
    'Comment': text_(data.comment),
    'Carry Over': data.carryOver ? 'yes' : 'no',
    'Updated': text_(data.updatedAt)
  }, 'Review');
  return { ok: true };
}

function confirm_(p) {
  if (p.kind === 'myScoresAck') {
    var ack = objects_(sheet_('Acks')).filter(function (row) {
      return text_(row['Audit ID']) === text_(p.auditId) && text_(row['Item ID']) === text_(p.itemId);
    })[0];
    return { ok: true, found: !!(ack && timeValue_(ack['Acked At']) >= timeValue_(p.updatedAt || p.ackedAt || '')) };
  }
  if (p.kind === 'review') {
    var review = objects_(sheet_('Review')).filter(function (r) {
      return String(r['Audit ID']) === String(p.auditId) && String(r['Item ID']) === String(p.itemId);
    })[0];
    return { ok: true, found: !!(review && timeValue_(review.Updated) >= timeValue_(p.updatedAt || '')) };
  }
  var audits = objects_(sheet_('Audits'));
  var audit = audits.filter(function (r) { return String(r['Audit ID']) === String(p.auditId); })[0];
  if (!p.itemId) return { ok: true, found: !!(audit && timeValue_(audit.Updated) >= timeValue_(p.updatedAt || '')) };
  var answer = objects_(sheet_('Answers')).filter(function (r) {
    return String(r['Audit ID']) === String(p.auditId) && String(r['Item ID']) === String(p.itemId);
  })[0];
  return {
    ok: true,
    found: !!(answer && timeValue_(answer.Updated) >= timeValue_(p.updatedAt || '')),
    photo1: answer ? text_(answer['Photo 1']) : '',
    photo2: answer ? text_(answer['Photo 2']) : ''
  };
}

function reviewList_(date) {
  var want = readCell_(date, 'date');
  var all = objects_(sheet_('Audits'));
  var audits = all.filter(function (r) { return readCell_(r.Date, 'date') === want; });
  var ids = {};
  audits.forEach(function (r) { ids[String(r['Audit ID'])] = true; });
  var answers = objects_(sheet_('Answers')).filter(function (r) { return ids[String(r['Audit ID'])]; });
  var review = objects_(sheet_('Review')).filter(function (r) { return ids[String(r['Audit ID'])]; });
  return {
    ok: true,
    audits: audits.map(auditJson_),
    answers: answers.map(answerJson_),
    review: review.map(reviewJson_),
    history: history_(all, want),
    approvals: approvalsFor_(want)
  };
}

function approvalJson_(row) {
  return {
    id: text_(row['Approval ID']),
    auditId: text_(row['Audit ID']),
    store: text_(row.Store),
    date: readCell_(row['Audit Date'], 'date'),
    reviewer: text_(row.Reviewer),
    startedAt: readCell_(row.Started, 'stamp'),
    finishedAt: readCell_(row.Finished, 'stamp'),
    status: text_(row.Status),
    score: (row.Score === '' || row.Score == null) ? '' : num_(row.Score),
    approvedCount: num_(row['Approved Count']),
    notApprovedCount: num_(row['Not Approved Count'])
  };
}

function approvalItemJson_(row) {
  return {
    approvalId: text_(row['Approval ID']),
    auditId: text_(row['Audit ID']),
    itemId: text_(row['Item ID']),
    decision: text_(row.Decision),
    reasons: text_(row.Reasons),
    details: text_(row.Details),
    photo: text_(row['Manager Photo URL']),
    updatedAt: readCell_(row.Timestamp, 'stamp')
  };
}

function approvalsFor_(endDate) {
  var start = addDays_(endDate, -6);
  var approvals = objects_(sheet_('Approvals')).filter(function (row) {
    var day = readCell_(row['Audit Date'], 'date');
    return day >= start && day <= endDate;
  }).map(approvalJson_);
  var ids = {};
  approvals.forEach(function (row) { ids[row.id] = true; });
  var items = objects_(sheet_('ApprovalItems')).filter(function (row) {
    return ids[text_(row['Approval ID'])];
  }).map(approvalItemJson_);
  return { approvals: approvals, items: items };
}

function approvalList_() {
  var audits = objects_(sheet_('Audits')).filter(function (row) {
    return text_(row.Status) === 'complete';
  }).map(auditJson_);
  audits.sort(function (a, b) { return (a.finishedAt || '') < (b.finishedAt || '') ? 1 : -1; });
  return {
    ok: true,
    audits: audits,
    approvals: objects_(sheet_('Approvals')).map(approvalJson_),
    items: objects_(sheet_('ApprovalItems')).map(approvalItemJson_)
  };
}

function approvalSource_(p) {
  var rows = objects_(sheet_('Audits')).filter(function (row) {
    return text_(row['Audit ID']) === text_(p.auditId) && text_(row.Status) === 'complete';
  });
  if (!rows.length) return { ok: false, error: 'Audit not found' };
  var audit = auditJson_(rows[0]);
  var items = objects_(sheet_('Answers')).filter(function (row) {
    return text_(row['Audit ID']) === audit.id && text_(row.Result);
  }).map(function (row) {
    return {
      itemId: text_(row['Item ID']),
      prompt: text_(row.Item),
      section: text_(row.Section),
      result: text_(row.Result),
      note: text_(row.Note),
      photo1: text_(row['Photo 1']),
      photo2: text_(row['Photo 2']),
      responsible: text_(row.Responsible),
      updatedAt: readCell_(row.Updated, 'stamp')
    };
  });
  var approvals = objects_(sheet_('Approvals')).filter(function (row) {
    return text_(row['Audit ID']) === audit.id;
  }).map(approvalJson_);
  var ids = {};
  approvals.forEach(function (row) { ids[row.id] = true; });
  var decisions = objects_(sheet_('ApprovalItems')).filter(function (row) {
    return ids[text_(row['Approval ID'])];
  }).map(approvalItemJson_);
  return { ok: true, audit: audit, items: items, approvals: approvals, decisions: decisions };
}

function saveApproval_(data) {
  var approval = data.approval || {};
  if (!approval.id) return { ok: false, error: 'Missing approval id' };
  var sh = sheet_('Approvals');
  var kept = keepMatching_(sh, { 'Approval ID': approval.id });
  var existing = kept.existing;
  if (existing && newer_(existing.Finished || existing.Started, approval.updatedAt || '')) return { ok: true, stale: true };
  var score = '';
  if (String(approval.status || '') === 'complete' && approval.score != null && approval.score !== '') score = num_(approval.score);
  else if (existing && existing.Score != null && existing.Score !== '') score = existing.Score;
  write_(sh, kept.row, {
    'Approval ID': text_(approval.id),
    'Audit ID': text_(approval.auditId),
    'Store': text_(approval.store),
    'Audit Date': text_(approval.date),
    'Reviewer': text_(approval.reviewer),
    'Started': text_(approval.startedAt),
    'Finished': text_(approval.finishedAt),
    'Status': text_(approval.status || 'in_progress'),
    'Score': score,
    'Approved Count': num_(approval.approvedCount),
    'Not Approved Count': num_(approval.notApprovedCount)
  }, 'Approvals');
  return { ok: true };
}

function saveApprovalItem_(data) {
  var item = data.item || {};
  var approval = data.approval || {};
  if (!approval.id || !item.itemId) return { ok: false, error: 'Missing approval item' };
  var sh = sheet_('ApprovalItems');
  var kept = keepMatching_(sh, { 'Approval ID': approval.id, 'Item ID': item.itemId });
  var existing = kept.existing;
  var partial = item.decision == null && item.reasons == null && item.details == null;
  var stale = existing && newer_(existing.Timestamp, item.updatedAt || '');
  var photo = existing ? text_(existing['Manager Photo URL']) : '';
  if (data.photo && data.photo.dataUrl) {
    var url = savePhoto_(text_(approval.store), readCell_(approval.date, 'date'), text_(approval.auditId), text_(item.itemId), 1, data.photo.dataUrl, text_(approval.id));
    if (url) photo = url;
  }
  if (existing && (partial || stale)) {
    if (photo !== text_(existing['Manager Photo URL'])) setHeader_(sh, kept.row, 'Manager Photo URL', photo);
    return { ok: true, photo: photo };
  }
  var reasons = item.reasons;
  if (Object.prototype.toString.call(reasons) === '[object Array]') reasons = reasons.join(' | ');
  write_(sh, kept.row, {
    'Approval ID': text_(approval.id),
    'Audit ID': text_(approval.auditId),
    'Item ID': text_(item.itemId),
    'Decision': text_(item.decision),
    'Reasons': text_(reasons),
    'Details': text_(item.details),
    'Manager Photo URL': photo,
    'Timestamp': text_(item.updatedAt)
  }, 'ApprovalItems');
  return { ok: true, photo: photo };
}

function addDays_(iso, days) {
  var parts = String(iso || '').split('-');
  var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  d.setUTCDate(d.getUTCDate() + days);
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}

function history_(allAudits, endDate) {
  var start = addDays_(endDate, -6);
  var picked = allAudits.filter(function (r) {
    var day = readCell_(r.Date, 'date');
    return day >= start && day <= endDate;
  });
  var ids = {};
  picked.forEach(function (r) { ids[String(r['Audit ID'])] = true; });
  var answers = [];
  objects_(sheet_('Answers')).forEach(function (r) {
    if (!ids[String(r['Audit ID'])]) return;
    answers.push({
      auditId: text_(r['Audit ID']),
      itemId: text_(r['Item ID']),
      result: text_(r.Result),
      tempFlag: text_(r['Temp Flag']) === 'yes',
      prompt: text_(r.Item)
    });
  });
  return { audits: picked.map(auditJson_), answers: answers };
}

function carryover_(store) {
  var reviews = objects_(sheet_('Review')).filter(function (r) {
    if (text_(r.Store) !== text_(store)) return false;
    var action = text_(r.Action);
    if (action !== 'follow_up' && action !== 'assigned') return false;
    return text_(r['Carry Over']) !== 'no';
  });
  var answers = objects_(sheet_('Answers'));
  var audits = objects_(sheet_('Audits'));
  var auditById = {};
  audits.forEach(function (r) { auditById[String(r['Audit ID'])] = r; });
  return reviews.filter(function (review) {
    return !answers.some(function (answer) {
      if (text_(answer['Source Audit']) === text_(review['Audit ID']) && text_(answer['Source Item']) === text_(review['Item ID'])) return true;
      if (text_(answer['Item ID']) !== text_(review['Item ID'])) return false;
      var audit = auditById[String(answer['Audit ID'])];
      var source = auditById[String(review['Audit ID'])];
      return audit && source && text_(audit['Audit ID']) !== text_(source['Audit ID']) && timeValue_(audit.Started) > timeValue_(review.Updated || source.Started);
    });
  }).map(function (review) {
    var source = answers.filter(function (answer) {
      return text_(answer['Audit ID']) === text_(review['Audit ID']) && text_(answer['Item ID']) === text_(review['Item ID']);
    })[0] || {};
    return {
      auditId: text_(review['Audit ID']),
      itemId: text_(review['Item ID']),
      store: text_(review.Store),
      prompt: text_(source.Item || review['Item ID']),
      section: text_(source.Section),
      note: text_(source.Note),
      comment: text_(review.Comment),
      assignee: text_(review.Assignee),
      actionName: text_(review.Action),
      photo1: text_(source['Photo 1'])
    };
  });
}

function auditJson_(r) {
  return {
    id: text_(r['Audit ID']),
    store: text_(r.Store),
    auditor: text_(r.Auditor),
    date: readCell_(r.Date, 'date'),
    startedAt: readCell_(r.Started, 'stamp'),
    finishedAt: readCell_(r.Finished, 'stamp'),
    status: text_(r.Status),
    deadline: readCell_(r.Deadline, 'time'),
    onTime: text_(r['On Time']),
    ok: num_(r.OK),
    issues: num_(r.Issues),
    fixed: num_(r.Fixed),
    answered: num_(r.Answered),
    total: num_(r.Total),
    currentItem: text_(r['Current Item']),
    score: (r.Score === '' || r.Score == null) ? '' : num_(r.Score),
    cashier: text_(r.Cashier),
    openingCashier: text_(r.OpeningCashier),
    updatedAt: readCell_(r.Updated, 'stamp')
  };
}

function approvalRowFinished_(row) {
  var status = text_(row.Status);
  return status === 'complete' || status === 'finished' || !!text_(row.Finished);
}

function finishedApprovalFor_(auditId) {
  var rows = objects_(sheet_('Approvals')).filter(function (row) {
    return text_(row['Audit ID']) === text_(auditId) && approvalRowFinished_(row);
  });
  rows.sort(function (a, b) {
    return timeValue_(a.Finished || a.Started) < timeValue_(b.Finished || b.Started) ? 1 : -1;
  });
  return rows[0] || null;
}

function myScoresList_() {
  var audits = objects_(sheet_('Audits')).map(auditJson_);
  audits.sort(function (a, b) { return (a.finishedAt || a.startedAt || '') < (b.finishedAt || b.startedAt || '') ? 1 : -1; });
  var answers = objects_(sheet_('Answers'));
  var items = objects_(sheet_('ApprovalItems'));
  return {
    ok: true,
    audits: audits.map(function (audit) {
      var approval = finishedApprovalFor_(audit.id);
      var released = auditFinished_(audit) && !!approval;
      var card = {
        id: audit.id,
        store: audit.store,
        date: audit.date,
        finishedAt: audit.finishedAt,
        status: audit.status,
        cashier: audit.cashier || '',
        openingCashier: audit.openingCashier || '',
        released: released
      };
      if (!released) return card;
      card.deadline = audit.deadline;
      card.onTime = audit.onTime;
      card.ok = audit.ok;
      card.issues = audit.issues;
      card.fixed = audit.fixed;
      card.score = audit.score;
      card.approval = {
        score: approval.Score === '' || approval.Score == null ? '' : num_(approval.Score),
        reviewer: text_(approval.Reviewer),
        finishedAt: readCell_(approval.Finished, 'stamp')
      };
      card.answers = answers.filter(function (row) {
        return text_(row['Audit ID']) === audit.id && text_(row.Result);
      }).map(function (row) {
        return {
          itemId: text_(row['Item ID']),
          prompt: text_(row.Item),
          section: text_(row.Section),
          result: text_(row.Result)
        };
      });
      card.decisions = items.filter(function (row) {
        return text_(row['Approval ID']) === text_(approval['Approval ID']) && text_(row.Decision);
      }).map(function (row) {
        return { itemId: text_(row['Item ID']), decision: text_(row.Decision) };
      });
      return card;
    })
  };
}

function auditFinished_(audit) {
  var status = String(audit.status || '');
  return status === 'complete' || status === 'finished' || !!audit.finishedAt;
}

function myScoresDetail_(p) {
  var rows = objects_(sheet_('Audits')).filter(function (row) { return text_(row['Audit ID']) === text_(p.auditId); });
  if (!rows.length) return { ok: false, error: 'Audit not found' };
  var audit = auditJson_(rows[0]);
  var approval = finishedApprovalFor_(audit.id);
  if (!auditFinished_(audit) || !approval) return { ok: false, locked: true, error: 'Waiting for manager review' };
  var approvalId = text_(approval['Approval ID']);
  var decisions = {};
  objects_(sheet_('ApprovalItems')).forEach(function (row) {
    if (text_(row['Approval ID']) !== approvalId) return;
    decisions[text_(row['Item ID'])] = row;
  });
  var acks = {};
  objects_(sheet_('Acks')).forEach(function (row) {
    if (text_(row['Audit ID']) !== audit.id) return;
    acks[text_(row['Item ID'])] = readCell_(row['Acked At'], 'stamp');
  });
  var items = objects_(sheet_('Answers')).filter(function (row) {
    return text_(row['Audit ID']) === audit.id && text_(row.Result);
  }).map(function (row) {
    var itemId = text_(row['Item ID']);
    var decision = decisions[itemId];
    var declined = decision && text_(decision.Decision) === 'not_approved';
    return {
      itemId: itemId,
      prompt: text_(row.Item),
      section: text_(row.Section),
      result: text_(row.Result),
      note: text_(row.Note),
      updatedAt: readCell_(row.Updated, 'stamp'),
      photo1: text_(row['Photo 1']),
      photo2: text_(row['Photo 2']),
      decision: decision ? text_(decision.Decision) : '',
      reasons: declined ? text_(decision.Reasons) : '',
      details: declined ? text_(decision.Details) : '',
      managerPhoto: declined ? text_(decision['Manager Photo URL']) : '',
      ackedAt: acks[itemId] || ''
    };
  });
  return {
    ok: true,
    audit: {
      id: audit.id,
      store: audit.store,
      date: audit.date,
      finishedAt: audit.finishedAt,
      deadline: audit.deadline,
      onTime: audit.onTime,
      status: audit.status,
      ok: audit.ok,
      issues: audit.issues,
      fixed: audit.fixed,
      score: audit.score,
      cashier: audit.cashier || '',
      openingCashier: audit.openingCashier || ''
    },
    approval: {
      score: approval.Score === '' || approval.Score == null ? '' : num_(approval.Score),
      reviewer: text_(approval.Reviewer),
      finishedAt: readCell_(approval.Finished, 'stamp')
    },
    items: items
  };
}

function myScoresAck_(data) {
  if (!data.auditId || !data.itemId) return { ok: false, error: 'Missing item' };
  var rows = objects_(sheet_('Audits')).filter(function (row) { return text_(row['Audit ID']) === text_(data.auditId); });
  if (!rows.length) return { ok: false, error: 'Audit not found' };
  var audit = auditJson_(rows[0]);
  if (!auditFinished_(audit) || !finishedApprovalFor_(audit.id)) return { ok: false, locked: true, error: 'Waiting for manager review' };
  var sh = sheet_('Acks');
  var kept = keepMatching_(sh, { 'Audit ID': data.auditId, 'Item ID': data.itemId });
  var existing = kept.existing;
  var at = existing ? readCell_(existing['Acked At'], 'stamp') : text_(data.ackedAt || new Date().toISOString());
  if (!existing) {
    write_(sh, kept.row, {
      'Audit ID': text_(data.auditId),
      'Item ID': text_(data.itemId),
      'Acked At': at
    }, 'Acks');
  }
  return { ok: true, ackedAt: at };
}

function answerJson_(r) {
  return {
    auditId: text_(r['Audit ID']),
    itemId: text_(r['Item ID']),
    store: text_(r.Store),
    date: readCell_(r.Date, 'date'),
    section: text_(r.Section),
    prompt: text_(r.Item),
    result: text_(r.Result),
    note: text_(r.Note),
    pumps: readCell_(r.Pumps, 'list'),
    doors: readCell_(r.Doors, 'list'),
    tempF: r['Temp F'] === '' ? '' : r['Temp F'],
    tempFlag: text_(r['Temp Flag']) === 'yes',
    timeIn: readCell_(r['Time In'], 'time'),
    timeOut: readCell_(r['Time Out'], 'time'),
    photo1: text_(r['Photo 1']),
    photo2: text_(r['Photo 2']),
    responsible: text_(r.Responsible),
    sourceAuditId: text_(r['Source Audit']),
    sourceItemId: text_(r['Source Item']),
    updatedAt: text_(r.Updated)
  };
}

function reviewJson_(r) {
  return {
    auditId: text_(r['Audit ID']),
    itemId: text_(r['Item ID']),
    store: text_(r.Store),
    date: readCell_(r.Date, 'date'),
    actionName: text_(r.Action),
    assignee: text_(r.Assignee),
    comment: text_(r.Comment),
    carryOver: text_(r['Carry Over']),
    updatedAt: readCell_(r.Updated, 'stamp')
  };
}

function num_(value) {
  if (value === '' || value == null) return '';
  var n = Number(value);
  return isNaN(n) ? '' : n;
}

function onTime_(finishedIso, date, deadline) {
  if (!finishedIso) return '';
  var when = Utilities.formatDate(new Date(finishedIso), 'America/Chicago', 'yyyy-MM-dd HH:mm');
  var day = when.slice(0, 10);
  var hm = when.slice(11, 16);
  if (day !== date) return day > date ? 'Late' : 'On time';
  return hm <= deadline ? 'On time' : 'Late';
}

function savePhoto_(store, date, auditId, itemId, slot, dataUrl, namePrefix) {
  var match = String(dataUrl || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
  if (!match || !store || !date) return '';
  var folder = dateFolder_(store, date);
  var name = (namePrefix ? String(namePrefix) + '_' : '') + auditId + '_' + itemId + '_' + slot + '.jpg';
  var existing = folder.getFilesByName(name);
  while (existing.hasNext()) existing.next().setTrashed(true);
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(match[1]), 'image/jpeg', name));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) {}
  return file.getUrl();
}

function dateFolder_(store, date) {
  var root = DriveApp.getFolderById(props_().getProperty('DRIVE_FOLDER_ID'));
  return childFolder_(childFolder_(root, store), date);
}

function childFolder_(parent, name) {
  var found = parent.getFoldersByName(name);
  if (found.hasNext()) return found.next();
  return parent.createFolder(name);
}

var ACTIVE_CASHIERS = [
  'Allison Watkins',
  'Felicity Moore',
  'Latrice Boykin',
  'Letavia Evans',
  'Miracle McRae',
  'Natilie Chapman',
  'Nicole Anderson',
  'Nicole McCall',
  'Porshia Robinson',
  'Sabrina Williams'
];

var CASHIER_TAGS = {
  'outside-litter': 'prev',
  'cash-registers': 'prev',
  'cash-change': 'prev',
  'pumps-spills': 'prev',
  'pumps-paper': 'prev',
  'floor-clean': 'prev',
  'shelves-facing': 'prev',
  'price-tags': 'opening',
  'cooler-stocked': 'prev',
  'cooler-empty': 'prev',
  'cooler-ice': 'prev',
  'fountain-test': 'prev',
  'fountain-cups': 'prev',
  'fountain-clean': 'prev',
  'back-front': 'prev',
  'back-clean': 'prev',
  'cash-lockbox': 'opening'
};

var CASHIER_CRITICAL = {
  'cash-change': 1,
  'cash-lockbox': 1,
  'pumps-working': 1,
  'pumps-spills': 1,
  'pumps-paper': 1,
  'floor-atm': 1,
  'cooler-temp': 1,
  'fountain-co2': 1,
  'office-order': 1,
  'office-checks': 1,
  'office-keys': 1,
  'after-report': 1,
  'vendor-sign': 1
};

function cashierBand_(score) {
  if (score == null || score === '' || isNaN(Number(score))) return null;
  var n = Number(score);
  if (n >= 90) return { name: 'Great', color: '#48a36e' };
  if (n >= 75) return { name: 'Needs attention', color: '#e0a33a' };
  return { name: 'Poor', color: '#718096' };
}

function cashierIdsFor_(roles) {
  var ids = [];
  var seen = {};
  Object.keys(CASHIER_TAGS).forEach(function (id) {
    var tag = CASHIER_TAGS[id];
    var hit = false;
    (roles || []).forEach(function (role) {
      if (tag === role || tag === 'both') hit = true;
    });
    if (hit && !seen[id]) {
      seen[id] = true;
      ids.push(id);
    }
  });
  return ids;
}

function cashierPeople_(audit) {
  var map = {};
  function add(name, role) {
    var textName = text_(name);
    if (!textName) return;
    if (!map[textName]) map[textName] = { name: textName, roles: [] };
    if (map[textName].roles.indexOf(role) === -1) map[textName].roles.push(role);
  }
  add(audit.cashier, 'prev');
  add(audit.openingCashier, 'current');
  return Object.keys(map).map(function (key) { return map[key]; });
}

function knownResponsible_(value) {
  var saved = text_(value).toLowerCase().replace(/\s+/g, ' ');
  if (saved === 'prev' || saved === 'previous') return 'prev';
  if (saved === 'current' || saved === 'opening') return 'current';
  if (saved === 'both') return 'both';
  if (saved === 'support' || saved === 'support staff') return 'support';
  if (saved === 'none') return 'none';
  return '';
}

function responsibleOf_(answer, itemId) {
  var saved = knownResponsible_(answer && answer.responsible);
  if (saved) return saved;
  var tag = CASHIER_TAGS[itemId];
  if (tag === 'opening' || tag === 'current') return 'current';
  if (tag === 'both') return 'both';
  return 'prev';
}

function scoreSubset_(answersById, decisionsById) {
  var earned = 0;
  var possible = 0;
  var lost = [];
  var ok = 0;
  var fixed = 0;
  var notOk = 0;
  Object.keys(answersById).forEach(function (id) {
    var answer = answersById[id];
    if (!answer || !text_(answer.result)) return;
    var weight = CASHIER_CRITICAL[id] ? 3 : 1;
    var decision = decisionsById[id];
    var notApproved = !!(decision && text_(decision.decision) === 'not_approved');
    var got = weight;
    var effective = text_(answer.result) === 'not_ok' ? 'not_ok' : text_(answer.result) === 'fixed' ? 'fixed' : 'ok';
    if (notApproved || text_(answer.result) === 'not_ok') {
      got = 0;
      effective = 'not_ok';
    } else if (text_(answer.result) === 'fixed') {
      got = weight / 2;
    }
    earned += got;
    possible += weight;
    if (effective === 'not_ok') notOk += 1;
    else if (effective === 'fixed') fixed += 1;
    else ok += 1;
    if (got < weight) {
      lost.push({
        id: id,
        prompt: text_(answer.prompt || answer.item || id),
        result: effective,
        cost: weight - got,
        critical: weight === 3,
        note: text_(answer.note),
        photo1: text_(answer.photo1),
        notApproved: notApproved,
        reasons: notApproved ? text_(decision.reasons) : '',
        details: notApproved ? text_(decision.details) : '',
        managerPhoto: notApproved ? text_(decision.managerPhoto || decision.photo) : '',
        responsible: responsibleOf_(answer, id)
      });
    }
  });
  var score = possible ? Math.round((earned / possible) * 100) : null;
  return {
    score: score,
    band: cashierBand_(score),
    ok: ok,
    fixed: fixed,
    notOk: notOk,
    possible: possible,
    lost: lost
  };
}

function answersForAudit_(auditId) {
  var map = {};
  objects_(sheet_('Answers')).forEach(function (row) {
    if (text_(row['Audit ID']) !== text_(auditId) || !text_(row.Result)) return;
    map[text_(row['Item ID'])] = {
      result: text_(row.Result),
      prompt: text_(row.Item),
      note: text_(row.Note),
      photo1: text_(row['Photo 1']),
      responsible: text_(row.Responsible)
    };
  });
  return map;
}

function decisionsForAudit_(auditId) {
  var approval = finishedApprovalFor_(auditId);
  var map = {};
  if (!approval) return map;
  var approvalId = text_(approval['Approval ID']);
  objects_(sheet_('ApprovalItems')).forEach(function (row) {
    if (text_(row['Approval ID']) !== approvalId) return;
    map[text_(row['Item ID'])] = {
      decision: text_(row.Decision),
      reasons: text_(row.Reasons),
      details: text_(row.Details),
      managerPhoto: text_(row['Manager Photo URL'])
    };
  });
  return map;
}

function scoreNamed_(name, audit, answersById, decisionsById) {
  var subset = {};
  Object.keys(answersById || {}).forEach(function (id) {
    var answer = answersById[id];
    var role = responsibleOf_(answer, id);
    var hit = false;
    if ((role === 'prev' || role === 'both') && text_(audit.cashier) === name) hit = true;
    if ((role === 'current' || role === 'both') && text_(audit.openingCashier) === name) hit = true;
    if (hit) subset[id] = answer;
  });
  return scoreSubset_(subset, decisionsById);
}

function shiftRows_(audits) {
  var rows = [];
  audits.forEach(function (audit) {
    var released = auditFinished_(audit) && !!finishedApprovalFor_(audit.id);
    var answers = released ? answersForAudit_(audit.id) : {};
    var decisions = released ? decisionsForAudit_(audit.id) : {};
    cashierPeople_(audit).forEach(function (person) {
      var scored = released ? scoreNamed_(person.name, audit, answers, decisions) : null;
      rows.push({
        name: person.name,
        auditId: audit.id,
        store: audit.store,
        date: audit.date,
        roles: person.roles,
        status: released ? 'scored' : 'pending',
        score: scored ? scored.score : null,
        band: scored ? scored.band : null,
        ok: scored ? scored.ok : 0,
        fixed: scored ? scored.fixed : 0,
        notOk: scored ? scored.notOk : 0,
        lost: scored ? scored.lost : []
      });
    });
  });
  return rows;
}

function monthKey_(iso) {
  return String(iso || '').slice(0, 7);
}

function recentMonthKeys_(ym) {
  var parts = String(ym || '').split('-');
  var year = Number(parts[0]);
  var month = Number(parts[1]);
  if (!(year >= 2000) || !(month >= 1) || month > 12) {
    var now = Utilities.formatDate(new Date(), 'America/Chicago', 'yyyy-MM').split('-');
    year = Number(now[0]);
    month = Number(now[1]);
  }
  var out = [];
  var i;
  for (i = 5; i >= 0; i--) {
    var y = year;
    var m = month - i;
    while (m < 1) { m += 12; y -= 1; }
    out.push(String(y) + '-' + (m < 10 ? '0' : '') + m);
  }
  return out;
}

function averageNumbers_(values) {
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

function cashierScoresList_(p) {
  var wantDate = text_(p.date).slice(0, 10);
  var wantMonth = text_(p.month).slice(0, 7);
  var audits = objects_(sheet_('Audits')).map(auditJson_);
  if (wantDate) {
    var dayAudits = audits.filter(function (audit) { return String(audit.date).slice(0, 10) === wantDate; });
    return { ok: true, mode: 'date', date: wantDate, roster: ACTIVE_CASHIERS.slice(), shifts: shiftRows_(dayAudits) };
  }
  var months = recentMonthKeys_(wantMonth);
  var windowAudits = audits.filter(function (audit) {
    var key = monthKey_(audit.date);
    return months.indexOf(key) !== -1;
  });
  var shifts = shiftRows_(windowAudits).filter(function (row) { return row.status === 'scored' && row.score != null; });
  var names = {};
  ACTIVE_CASHIERS.forEach(function (name) { names[name] = true; });
  shifts.forEach(function (row) { names[row.name] = true; });
  var cashiers = Object.keys(names).map(function (name) {
    var spark = months.map(function (month) {
      var mine = shifts.filter(function (row) { return row.name === name && monthKey_(row.date) === month; });
      return { month: month, score: averageNumbers_(mine.map(function (row) { return row.score; })) };
    });
    var current = spark.filter(function (point) { return point.month === wantMonth; })[0];
    var average = current ? current.score : null;
    return { name: name, average: average, band: cashierBand_(average), spark: spark };
  });
  cashiers.sort(function (a, b) {
    var ar = ACTIVE_CASHIERS.indexOf(a.name);
    var br = ACTIVE_CASHIERS.indexOf(b.name);
    if (ar === -1) ar = 999;
    if (br === -1) br = 999;
    if (ar !== br) return ar - br;
    return a.name < b.name ? -1 : 1;
  });
  return { ok: true, mode: 'month', month: wantMonth, months: months, roster: ACTIVE_CASHIERS.slice(), cashiers: cashiers };
}

function cashierScoreDetail_(p) {
  var name = text_(p.name);
  var month = text_(p.month).slice(0, 7);
  if (!name || !month) return { ok: false, error: 'Missing cashier' };
  var audits = objects_(sheet_('Audits')).map(auditJson_).filter(function (audit) {
    return monthKey_(audit.date) === month;
  });
  var shifts = shiftRows_(audits).filter(function (row) { return row.name === name && row.status === 'scored'; });
  shifts.sort(function (a, b) { return String(a.date) < String(b.date) ? 1 : -1; });
  var counts = { great: 0, attention: 0, poor: 0 };
  shifts.forEach(function (row) {
    if (!row.band) return;
    if (row.band.name === 'Great') counts.great += 1;
    else if (row.band.name === 'Needs attention') counts.attention += 1;
    else counts.poor += 1;
  });
  var missedMap = {};
  shifts.forEach(function (row) {
    (row.lost || []).forEach(function (item) {
      if (!missedMap[item.id]) {
        missedMap[item.id] = {
          id: item.id,
          prompt: item.prompt,
          points: 0,
          times: 0,
          photo1: '',
          managerPhoto: '',
          details: '',
          reasons: ''
        };
      }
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
  var average = averageNumbers_(shifts.map(function (row) { return row.score; }));
  return {
    ok: true,
    name: name,
    month: month,
    average: average,
    band: cashierBand_(average),
    counts: counts,
    shifts: shifts,
    missed: missed.slice(0, 8)
  };
}

function out_(obj, callback) {
  if (callback && /^[A-Za-z_$][\w$]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + JSON.stringify(obj) + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return json_(obj);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
