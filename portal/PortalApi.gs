/**
 * Varsa Group Employee & Manager Portal API. Version 12.
 * Deploy this file as its OWN Apps Script web app:
 *   New project at script.google.com, paste this file, then
 *   Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 * Copy the /exec URL into portal/config.js WEB_APP_URL.
 *
 * Do not paste this over manager-tools/Code.gs. That file stays the
 * Cashier Tools Intake deployment.
 *
 * Sheets:
 *   EMPLOYEE DataBase (Employee Roster) — active people, emails, titles
 *   Varsa Attendance - NGTeco Sync (Attendance) — clock hours, dated by clock-in
 *   Varsa Cashier Tools — Portal_Users, Portal_Sessions, Week_Configs,
 *     Week_Slots, Shift_Requests, Support_Checklists, Support_Repairs, Support_Settings,
 *     Cashier_Checklists, Cashier_Expenses, Updates, Update_Reads, Feedback, and approved shifts synced immediately into Schedule_Shifts
 *   Drive folder for Store Support & Stocking photos (created on first upload unless SUPPORT_PHOTOS_FOLDER_ID is set)
 *   Drive folder for cashier daily checklist photos (created on first upload unless CASHIER_PHOTOS_FOLDER_ID is set)
 *   Drive folder for cashier expense receipts (created on first upload unless CASHIER_EXPENSE_RECEIPTS_FOLDER_ID is set)
 *
 * Passwords live on the My Hours Users tab of Varsa Attendance - NGTeco Sync.
 * That tab stores PBKDF2-HMAC-SHA256 with an Iterations column (currently 10000)
 * and base64 salt and hash. Portal_Users is read-only fallback for an account
 * that has not signed in since this change. Portal_Sessions stay on Cashier Tools.
 * The five hard rules below match portal/portal.js and run again on every
 * submit, approval, and backup promotion.
 */

var STORES = ['Thomasville Chevron', 'Thomasville OutRun'];
var ADMIN_EMAILS = ['varun.shah@gmail.com', 'sancharighosh1980@gmail.com'];
var LEADER_KEYS = ['manager', 'mgr', 'leader', 'owner', 'ceo', 'director'];
var SUPPORT_KEYS = ['store support', 'stocking', 'maintenance', 'utility'];
var SUPPORT_ROLE_LABEL = 'Store Support & Stocking';
var PORTAL_API_VERSION = 12;
var SUPPORT_CHECKLIST_HEADERS = ['Id', 'Store', 'Shift Date', 'Email', 'Name', 'Role', 'Done', 'Total', 'Notes', 'Tasks JSON', 'Photos JSON', 'Submitted At', 'Weekly Task'];
var SUPPORT_REPAIR_HEADERS = ['Id', 'Store', 'Email', 'Name', 'Text', 'Photo JSON', 'Status', 'Created At', 'Updated At'];
var SUPPORT_SETTINGS_HEADERS = ['Key', 'Value'];
var CASHIER_CHECKLIST_HEADERS = ['Id', 'Store', 'Shift Date', 'Email', 'Name', 'Done', 'Total', 'Notes', 'Tasks JSON', 'Updated At'];
var CASHIER_EXPENSE_HEADERS = ['Id', 'Store', 'Purchase Date', 'Amount', 'Vendor', 'Details', 'Email', 'Name', 'Role', 'Receipt File Id', 'Receipt File Name', 'Status', 'Manager Note', 'Submitted At', 'Updated At', 'Updated By'];
var CASHIER_EXPENSE_STATUSES = ['Pending', 'Approved', 'Reimbursed'];
var UPDATE_HEADERS = ['Id', 'Created', 'Author', 'Title', 'Message', 'Store', 'Expires', 'Archived'];
var UPDATE_READ_HEADERS = ['Update Id', 'Email', 'Emp Id', 'Name', 'Read At'];
var UPDATE_STORES = ['Both', 'Thomasville Chevron', 'Thomasville Outrun'];
var FEEDBACK_HEADERS = ['Id', 'Created', 'Manager Email', 'Manager Name', 'Employee Email', 'Employee Name', 'Store', 'Ratings JSON', 'Comment', 'Related Type', 'Related Id', 'Related Label', 'Ack At'];
var FEEDBACK_RATINGS = ['Good', 'Needs improvement', 'Not observed'];
var FEEDBACK_CATEGORIES = ['cash', 'drops', 'checklist', 'clean', 'stock', 'service', 'punctual', 'rules', 'vendor'];
var MAX_SHEET_CELL = 45000;
var MAX_DAY_HOURS = 8;
var MAX_WEEK_HOURS = 40;
var MIN_REST_HOURS = 8;
var FIRST_WEEK = '2026-12-07';
var DEMO_NOW = '2026-12-02T15:00';
var DEMO_SALT = 'portal-demo-salt';
var DEMO_PASSWORD = 'portal-demo';
var DEMO_PASSWORD_HASH = 'd6b33d3b8361ca79bd5bc68de06fcca4f470dcea9bf9541fde12355c481f5b5e';
var HOURS_BANNER = 'Review your hours every Monday by 8:00 AM (payroll cutoff — no amendments after).';
var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var HOLD = { submitted: 1, approved: 1, proposed: 1 };
var STATUS_LABEL = {
  draft: 'Draft (Editable)',
  open: 'Open for Selection',
  review: 'Under Review',
  locked: 'Locked & Published',
  closed: 'Closed'
};
var TRANSITIONS = {
  draft: ['open', 'closed', 'review'],
  open: ['closed', 'draft', 'review', 'locked'],
  review: ['open', 'closed', 'locked'],
  locked: ['open', 'closed', 'review'],
  closed: ['open', 'draft', 'review', 'locked']
};
var PERMS = {
  cashier: { 'hours.self': 1, pick: 1, 'schedule.self': 1 },
  support: { 'hours.self': 1, 'schedule.self': 1 },
  manager: { 'hours.self': 1, pick: 1, 'schedule.self': 1, 'hours.team': 1, 'review.propose': 1, 'review.remove': 1, 'link.schedule': 1 },
  admin: { 'hours.self': 1, pick: 1, 'schedule.self': 1, 'hours.team': 1, 'review.propose': 1, 'review.remove': 1, 'link.schedule': 1, 'week.edit': 1, approve: 1, promote: 1, lock: 1, departments: 1 }
};
var DEFAULT_TEMPLATE = {
  'Thomasville Chevron': [
    { name: '6 AM-2 PM', start: '06:00', end: '14:00', managerOnly: false },
    { name: '2 PM-10 PM', start: '14:00', end: '22:00', managerOnly: false },
    { name: '10 PM-6 AM', start: '22:00', end: '06:00', managerOnly: false }
  ],
  'Thomasville OutRun': [
    { name: '5 AM-1 PM', start: '05:00', end: '13:00', managerOnly: false },
    { name: '12 PM-5 PM', start: '12:00', end: '17:00', managerOnly: false },
    { name: '5 PM-7 PM', start: '17:00', end: '19:00', managerOnly: true },
    { name: '7 PM-12 AM', start: '19:00', end: '00:00', managerOnly: false }
  ]
};

function pad(n) { return (n < 10 ? '0' : '') + n; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function parseISO(s) {
  var p = String(s || '').split('-');
  return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1);
}
function toISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
function mondayOf(iso) {
  var d = parseISO(String(iso || '').slice(0, 10));
  var day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  return toISO(d);
}
function rangeDays(from, to) {
  var out = [], d = from, g = 0;
  if (!from || !to || from > to) return out;
  while (d <= to && g < 450) { out.push(d); d = addDays(d, 1); g++; }
  return out;
}
function prettyDate(iso) {
  var d = parseISO(iso);
  return DOW[d.getDay()] + ' ' + MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
}
function shortDate(iso) {
  var d = parseISO(iso);
  return DOW[d.getDay()] + ' ' + MON[d.getMonth()] + ' ' + d.getDate();
}
function toMin(t) {
  var m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(t || '').trim());
  if (!m) return null;
  var hh = +m[1], mm = +m[2];
  if (mm > 59) return null;
  if (hh === 24 && mm === 0) return 0;
  if (hh > 23) return null;
  return hh * 60 + mm;
}
function normTime(t) {
  var m = toMin(t);
  if (m == null) return '';
  return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
}
function minutesBetween(start, end) {
  var s = toMin(start), e = toMin(end);
  if (s == null || e == null || s === e) return 0;
  var d = e - s;
  if (d < 0) d += 1440;
  return d;
}
function shiftHours(start, end) { return minutesBetween(start, end) / 60; }
function fmtH(n) { return (Math.round(Number(n) * 10) / 10).toFixed(1); }
function fmtTime(t) {
  var m = toMin(t);
  if (m == null) return '';
  var h = Math.floor(m / 60), min = m % 60, ap = h < 12 ? 'AM' : 'PM';
  var h12 = h % 12;
  if (h12 === 0) h12 = 12;
  return h12 + ':' + pad(min) + ' ' + ap;
}
function normLocal(v) {
  var s = String(v || '').trim().replace(' ', 'T');
  var m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  return m ? m[1] + 'T' + m[2] : '';
}
function emailKey(v) { return String(v || '').trim().toLowerCase(); }
function isSupportTitle(role) {
  var s = String(role == null ? '' : role).trim().toLowerCase();
  if (!s) return false;
  if (s === 'support' || s === 'store support & stocking' || s === 'store support and stocking') return true;
  var i;
  for (i = 0; i < SUPPORT_KEYS.length; i++) if (s.indexOf(SUPPORT_KEYS[i]) !== -1) return true;
  return false;
}
function canonicalRole(role) {
  var s = String(role == null ? '' : role).trim().toLowerCase();
  if (!s) return '';
  var i;
  for (i = 0; i < LEADER_KEYS.length; i++) if (s.indexOf(LEADER_KEYS[i]) !== -1) return 'manager';
  if (s === 'cashier' || s === 'store closer' || s.indexOf('store closer') !== -1) return 'cashier';
  if (isSupportTitle(s)) return 'support';
  return '';
}
function portalRole(person) {
  var email = emailKey(person && person.email);
  var admins = adminEmails();
  if (admins.indexOf(email) !== -1) return 'admin';
  var mapped = canonicalRole(person && (person.title || person.role));
  if (mapped === 'manager') return 'manager';
  if (mapped === 'support' || (person && person.role === 'support')) return 'support';
  return 'cashier';
}
function hourlyRole(role) { return role === 'cashier' || role === 'support'; }
function ownHoursOnly(user) { return !!(user && hourlyRole(user.role)); }
function roleLabel_(person) {
  var role = person && person.role;
  if (role === 'admin') return 'Owner';
  if (role === 'manager') return 'Manager';
  if (role === 'support') return SUPPORT_ROLE_LABEL;
  return 'Cashier';
}
function adminEmails() {
  var cfg = appConfig();
  return (cfg.ADMIN_EMAILS || ADMIN_EMAILS).map(emailKey);
}
function appConfig() {
  return { ADMIN_EMAILS: ADMIN_EMAILS };
}
function can(role, action) { return !!(PERMS[role] && PERMS[role][action]); }
function passwordMaterial(salt, password) { return String(salt) + ':' + String(password); }
function intervalOf(date, start, end) {
  var s = toMin(start), e = toMin(end);
  var day = String(date || '').slice(0, 10);
  if (!day || s == null || e == null || s === e) return null;
  var base = parseISO(day).getTime();
  var a = base + s * 60000;
  var b = base + e * 60000;
  var overnight = false;
  if (b < a) { b += 86400000; overnight = true; }
  return {
    date: day, start: normTime(start), end: normTime(end),
    startMs: a, endMs: b, hours: (b - a) / 3600000, overnight: overnight
  };
}
function shiftLabel(shift) {
  var iv = intervalOf(shift.date, shift.start, shift.end);
  var end = fmtTime(shift.end) + (iv && iv.overnight ? ' next day' : '');
  return (shift.name || 'Shift') + ' at ' + (shift.store || 'the store') + ' (' + fmtTime(shift.start) + '–' + end + ')';
}
function sumDayHours(shifts, date) {
  var t = 0;
  (shifts || []).forEach(function (s) {
    if (!s || s.date !== date) return;
    t += shiftHours(s.start, s.end);
  });
  return t;
}
function sumWeekHours(shifts, weekStart) {
  var end = addDays(weekStart, 6), t = 0;
  (shifts || []).forEach(function (s) {
    if (!s || s.date < weekStart || s.date > end) return;
    t += shiftHours(s.start, s.end);
  });
  return t;
}
function validateAssignment(shift, held, person) {
  var violations = [];
  var role = person && person.role;
  var iv = intervalOf(shift.date, shift.start, shift.end);
  if (!iv) return { ok: false, violations: [{ code: 'bad_time', message: 'Enter a start and end time for this shift.' }] };
  var mine = (held || []).filter(function (s) { return s && s.id !== shift.id; });
  var day = iv.hours + sumDayHours(mine, shift.date);
  var week = iv.hours + sumWeekHours(mine, mondayOf(shift.date));
  if (hourlyRole(role) && day > MAX_DAY_HOURS + 1e-9) {
    violations.push({ code: 'day_cap', message: 'Max 8 hours/day. ' + prettyDate(shift.date) + ' would be ' + fmtH(day) + ' hours across Thomasville Chevron and Thomasville OutRun. The limit is 8.' });
  }
  if (hourlyRole(role) && week > MAX_WEEK_HOURS + 1e-9) {
    violations.push({ code: 'week_cap', message: 'Max 40 hours/week. This week would be ' + fmtH(week) + ' hours across both stores. The limit is 40.' });
  }
  mine.forEach(function (otherShift) {
    var other = intervalOf(otherShift.date, otherShift.start, otherShift.end);
    if (!other) return;
    if (iv.startMs < other.endMs && other.startMs < iv.endMs) {
      violations.push({ code: 'overlap', message: 'No overlapping shifts. ' + shiftLabel(shift) + ' overlaps ' + shiftLabel(otherShift) + '.' });
    } else {
      var gapMs = iv.startMs >= other.endMs ? iv.startMs - other.endMs : other.startMs - iv.endMs;
      if (gapMs >= 0 && gapMs < MIN_REST_HOURS * 3600000 - 1) {
        violations.push({ code: 'rest_gap', message: 'Minimum 8-hour rest. Only ' + fmtH(gapMs / 3600000) + ' hours between ' + shiftLabel(shift) + ' and ' + shiftLabel(otherShift) + '. Overnight end times count.' });
      }
    }
  });
  if (shift.managerOnly && hourlyRole(role)) {
    violations.push({ code: 'manager_only', message: role === 'support'
      ? ('Manager-only shift. ' + (shift.name || 'This shift') + ' at ' + shift.store + ' cannot be claimed by Store Support & Stocking.')
      : ('Manager-only shift. ' + (shift.name || 'This shift') + ' at ' + shift.store + ' cannot be claimed by a cashier.') });
  } else if (shift.cashierEligible === false && role === 'cashier') {
    violations.push({ code: 'not_eligible', message: 'Cashiers are not eligible for ' + (shift.name || 'this shift') + ' at ' + shift.store + '.' });
  }
  return { ok: violations.length === 0, violations: violations };
}
function shortHours(n) {
  var s = fmtH(n);
  return s.slice(-2) === '.0' ? s.slice(0, -2) : s;
}
function weekdayName(iso) {
  return DOW[parseISO(String(iso || '').slice(0, 10)).getDay()] || 'that day';
}
function friendlyReason(code, slot, held) {
  var day = slot ? weekdayName(slot.date) : 'that day';
  if (code === 'day_cap') {
    var already = slot ? sumDayHours(held || [], slot.date) : 0;
    if (already >= MAX_DAY_HOURS - 1e-9) return 'Already working ' + shortHours(already) + 'h on ' + day;
    var total = already + (slot ? shiftHours(slot.start, slot.end) : 0);
    return day + ' would be ' + shortHours(total) + 'h. Max is 8 hours a day.';
  }
  if (code === 'week_cap') return 'That would be over 40 hours this week.';
  if (code === 'overlap') return 'Overlaps a shift you already have.';
  if (code === 'rest_gap') return 'Need 8 hours of rest between shifts.';
  if (code === 'manager_only') return 'Managers only. Cashiers can\'t pick this shift.';
  if (code === 'not_eligible') return 'Cashiers can\'t pick this shift.';
  return 'This shift is not available.';
}
function indexBy(list, key) {
  var map = {};
  (list || []).forEach(function (item) { if (item && item[key] != null) map[item[key]] = item; });
  return map;
}
function isHold(r) { return !!(r && r.kind === 'primary' && HOLD[r.status]); }
function findReq(requests, id) {
  var i;
  for (i = 0; i < (requests || []).length; i++) if (requests[i].id === id) return requests[i];
  return null;
}
function activePrimary(requests, slotId) {
  var found = null;
  (requests || []).forEach(function (r) { if (r.slotId === slotId && isHold(r)) found = r; });
  return found;
}
function activeBackups(requests, slotId) {
  return (requests || []).filter(function (r) {
    return r.slotId === slotId && r.kind === 'backup' && (r.status === 'submitted' || r.status === 'proposed');
  }).sort(function (a, b) {
    if (a.submittedAt < b.submittedAt) return -1;
    if (a.submittedAt > b.submittedAt) return 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
function renumberBackups(requests, slotId) {
  activeBackups(requests, slotId).forEach(function (r, i) { r.position = i + 1; });
}
function heldShifts(requests, slots, email) {
  var byId = indexBy(slots, 'id');
  var out = [];
  (requests || []).forEach(function (r) {
    if (emailKey(r.email) !== emailKey(email) || !isHold(r)) return;
    if (byId[r.slotId]) out.push(byId[r.slotId]);
  });
  return out;
}
function ownActive(requests, email, slotId) {
  var found = null;
  (requests || []).forEach(function (r) {
    if (r.slotId !== slotId || emailKey(r.email) !== emailKey(email)) return;
    if (r.status === 'rejected' || r.status === 'dropped' || r.status === 'removed' || r.status === 'replaced') return;
    found = r;
  });
  return found;
}
function nextRequestId(requests) {
  var max = 1000;
  (requests || []).forEach(function (r) {
    var m = /^req-(\d+)$/.exec(r.id || '');
    if (m) max = Math.max(max, +m[1]);
  });
  return 'req-' + (max + 1);
}
function stamp(nowLocal, idx) {
  var base = normLocal(nowLocal) || DEMO_NOW;
  return base + ':' + pad(idx || 0);
}
function bookingAllows(week, nowLocal) {
  if (!week || week.status !== 'open') return false;
  var now = normLocal(nowLocal), open = normLocal(week.bookingOpen), close = normLocal(week.bookingClose);
  if (!now || !open || !close) return false;
  return now >= open && now <= close;
}
function weekIsPast(week, nowLocal) {
  var today = String(nowLocal || '').slice(0, 10);
  if (!week || !today) return false;
  return addDays(week.weekStart, 6) < today;
}
function upcomingWeekStart(nowLocal) {
  var today = String(nowLocal || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return FIRST_WEEK;
  var monday = mondayOf(today);
  if (parseISO(today).getDay() === 1) return monday;
  return addDays(monday, 7);
}
function fail(message, requests, extra) {
  var o = { ok: false, error: message, violations: [], requests: requests };
  if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
  return o;
}
function submitPicks(allSlots, requests, person, picks, week, nowLocal) {
  if (!person || !can(person.role, 'pick')) return fail('Your role cannot pick shifts.', requests);
  if (!week) return fail('Choose a week.', requests);
  if (week.status !== 'open') return fail('Picks are closed this week.', requests);
  if (!bookingAllows(week, nowLocal)) return fail('The booking window is closed.', requests);
  if (!picks || !picks.length) return fail('Select at least one shift.', requests);
  var byId = indexBy(allSlots, 'id');
  var next = clone(requests || []);
  var staged = [];
  var violations = [];
  var created = [];
  var end = addDays(week.weekStart, 6);
  picks.forEach(function (pick, idx) {
    var slot = byId[pick.slotId];
    if (!slot || slot.date < week.weekStart || slot.date > end) {
      violations.push({ code: 'missing', slotId: pick.slotId, message: 'That shift is not on this week.' });
      return;
    }
    var mode = pick.mode === 'backup' ? 'backup' : 'primary';
    var primary = activePrimary(next, slot.id);
    if (mode === 'primary' && primary) {
      violations.push({ code: 'taken', slotId: slot.id, message: slot.name + ' already has a primary cashier. Join the backup waitlist.' });
      return;
    }
    if (mode === 'backup' && !primary) {
      violations.push({ code: 'open', slotId: slot.id, message: slot.name + ' is open. Claim it as the primary cashier.' });
      return;
    }
    if (ownActive(next, person.email, slot.id)) {
      violations.push({ code: 'duplicate', slotId: slot.id, message: 'You already have a request on ' + slot.name + '.' });
      return;
    }
    var held = heldShifts(next, allSlots, person.email).concat(staged);
    var check = validateAssignment(slot, held, person);
    if (!check.ok) {
      check.violations.forEach(function (v) { violations.push({ code: v.code, slotId: slot.id, message: v.message }); });
      return;
    }
    var req = {
      id: nextRequestId(next.concat(created)),
      weekStart: week.weekStart,
      slotId: slot.id,
      email: person.email,
      name: person.name,
      role: person.role,
      kind: mode,
      position: mode === 'backup' ? activeBackups(next, slot.id).length + 1 : 0,
      status: 'submitted',
      proposedEmail: '',
      proposedName: '',
      proposedRole: '',
      managerNote: '',
      approverNote: '',
      submittedAt: stamp(nowLocal, idx),
      updatedAt: stamp(nowLocal, idx)
    };
    created.push(req);
    next.push(req);
    if (mode === 'primary') staged.push(slot);
  });
  if (violations.length) return { ok: false, error: violations[0].message, violations: violations, requests: requests };
  return { ok: true, violations: [], requests: next };
}
function dropPrimary(requests, person, slotId, week, nowLocal) {
  if (!week || week.status !== 'open' || !bookingAllows(week, nowLocal)) return fail('Picks can be dropped only during the open booking window.', requests);
  var next = clone(requests || []);
  var req = activePrimary(next, slotId);
  if (!req || emailKey(req.email) !== emailKey(person.email)) return fail('That shift is not your primary pick.', requests);
  req.status = 'dropped';
  req.updatedAt = stamp(nowLocal, 0);
  return { ok: true, requests: next };
}
function cancelPick(requests, person, slotId, week, nowLocal) {
  if (!person) return fail('Sign in to cancel a pick.', requests);
  if (!week || week.status !== 'open' || !bookingAllows(week, nowLocal)) return fail('You can cancel a pick only while picks are open.', requests);
  var next = clone(requests || []);
  var req = ownActive(next, person.email, slotId);
  if (!req) return fail('That is not your pick.', requests);
  var removedLive = req.status === 'approved' && req.kind === 'primary';
  req.status = 'dropped';
  req.updatedAt = stamp(nowLocal, 0);
  if (req.kind === 'backup') renumberBackups(next, slotId);
  return { ok: true, requests: next, weekStart: week.weekStart, removedLive: removedLive };
}
function removePrimary(requests, actor, slotId, nowLocal) {
  if (!actor || !can(actor.role, 'review.remove')) return fail('Only a manager or admin can remove a primary.', requests);
  var next = clone(requests || []);
  var req = activePrimary(next, slotId);
  if (!req) return fail('This shift has no primary cashier.', requests);
  req.status = 'removed';
  req.updatedAt = stamp(nowLocal, 0);
  return { ok: true, requests: next };
}
function promoteBackup(allSlots, requests, actor, slotId, nowLocal) {
  if (!actor || !can(actor.role, 'promote')) return fail('Only an admin can promote a backup.', requests);
  var next = clone(requests || []);
  var slot = indexBy(allSlots, 'id')[slotId];
  if (!slot) return fail('That shift was not found.', requests);
  var backups = activeBackups(next, slotId);
  if (!backups.length) return fail('There is no backup on the waitlist.', requests);
  var top = backups[0];
  var person = { email: top.email, name: top.name, role: top.role || 'cashier' };
  var held = heldShifts(next, allSlots, top.email).filter(function (s) { return s.id !== slotId; });
  var check = validateAssignment(slot, held, person);
  if (!check.ok) {
    return fail('Backup #1 ' + top.name + ' cannot be promoted. ' + check.violations[0].message, requests, { violations: check.violations });
  }
  var primary = activePrimary(next, slotId);
  if (primary) { primary.status = 'replaced'; primary.updatedAt = stamp(nowLocal, 0); }
  top.kind = 'primary';
  top.position = 0;
  top.status = 'approved';
  top.approverNote = 'Promoted from Backup #1';
  top.updatedAt = stamp(nowLocal, 0);
  renumberBackups(next, slotId);
  return { ok: true, requests: next, promoted: { email: top.email, name: top.name } };
}
function proposeEdit(allSlots, requests, actor, requestId, proposedPerson, note, nowLocal) {
  if (!actor || !can(actor.role, 'review.propose')) return fail('Only a manager or admin can propose an edit.', requests);
  var next = clone(requests || []);
  var req = findReq(next, requestId);
  if (!req || !isHold(req)) return fail('That submission is not an active primary.', requests);
  var slot = indexBy(allSlots, 'id')[req.slotId];
  if (!slot) return fail('That shift was not found.', requests);
  if (!proposedPerson || !proposedPerson.email) return fail('Choose an employee.', requests);
  if (emailKey(proposedPerson.email) === emailKey(req.email)) return fail('Choose a different employee.', requests);
  var held = heldShifts(next, allSlots, proposedPerson.email).filter(function (s) { return s.id !== slot.id; });
  var check = validateAssignment(slot, held, proposedPerson);
  if (!check.ok) return fail(check.violations[0].message, requests, { violations: check.violations });
  req.status = 'proposed';
  req.proposedEmail = proposedPerson.email;
  req.proposedName = proposedPerson.name;
  req.proposedRole = proposedPerson.role;
  req.managerNote = note || '';
  req.updatedAt = stamp(nowLocal, 0);
  return { ok: true, requests: next };
}
function decideRequest(allSlots, requests, actor, requestId, action, note, nowLocal) {
  if (!actor || !can(actor.role, 'approve')) return fail('Only an admin can approve or reject.', requests);
  var next = clone(requests || []);
  var req = findReq(next, requestId);
  if (!req) return fail('That request was not found.', requests);
  if (action === 'reject') {
    req.status = 'rejected';
    req.approverNote = note || '';
    req.updatedAt = stamp(nowLocal, 0);
    if (req.kind === 'backup') renumberBackups(next, req.slotId);
    return { ok: true, requests: next };
  }
  if (action !== 'approve') return fail('Choose approve or reject.', requests);
  if (req.kind === 'backup') return fail('Promote a backup from the waitlist so Backup #1 keeps priority.', requests);
  var slot = indexBy(allSlots, 'id')[req.slotId];
  if (!slot) return fail('That shift was not found.', requests);
  var email = req.proposedEmail || req.email;
  var name = req.proposedName || req.name;
  var role = req.proposedEmail ? (req.proposedRole || 'cashier') : (req.role || 'cashier');
  var person = { email: email, name: name, role: role };
  var held = heldShifts(next, allSlots, email).filter(function (s) { return s.id !== slot.id; });
  var check = validateAssignment(slot, held, person);
  if (!check.ok) return fail(check.violations[0].message, requests, { violations: check.violations });
  var other = activePrimary(next, slot.id);
  if (other && other.id !== req.id) return fail('This shift already has a primary.', requests);
  req.email = email;
  req.name = name;
  req.role = role;
  req.proposedEmail = '';
  req.proposedName = '';
  req.proposedRole = '';
  req.status = 'approved';
  req.kind = 'primary';
  req.position = 0;
  req.approverNote = note || '';
  req.updatedAt = stamp(nowLocal, 0);
  return { ok: true, requests: next };
}
function defaultBooking(weekStart) {
  return { bookingOpen: addDays(weekStart, -5) + 'T00:00', bookingClose: addDays(weekStart, -3) + 'T23:59' };
}
function buildDefaultSlots(weekStart) {
  var slots = [];
  rangeDays(weekStart, addDays(weekStart, 6)).forEach(function (date) {
    STORES.forEach(function (store) {
      DEFAULT_TEMPLATE[store].forEach(function (t) {
        slots.push({
          id: [weekStart, date, store, t.name].join('|'),
          date: date,
          store: store,
          name: t.name,
          start: t.start,
          end: t.end,
          managerOnly: !!t.managerOnly,
          cashierEligible: !t.managerOnly
        });
      });
    });
  });
  return slots;
}
function buildWeek(weekStart) {
  var monday = mondayOf(weekStart);
  var booking = defaultBooking(monday);
  return { weekStart: monday, status: 'open', bookingOpen: booking.bookingOpen, bookingClose: booking.bookingClose, slots: buildDefaultSlots(monday) };
}
function normalizeSlots(weekStart, slots) {
  var end = addDays(weekStart, 6), out = [], seen = {}, i;
  for (i = 0; i < (slots || []).length; i++) {
    var s = slots[i] || {};
    var store = String(s.store || '').trim();
    if (STORES.indexOf(store) === -1) return { ok: false, error: 'Choose Thomasville Chevron or Thomasville OutRun.' };
    var date = String(s.date || '').slice(0, 10);
    if (date < weekStart || date > end) return { ok: false, error: 'Shift dates have to stay inside this week.' };
    var name = String(s.name || '').trim();
    if (!name) return { ok: false, error: 'Every shift needs a name.' };
    var start = normTime(s.start), endT = normTime(s.end);
    if (!start || !endT || !intervalOf(date, start, endT)) return { ok: false, error: name + ' needs a real start and end time.' };
    var managerOnly = !!(s.managerOnly || s.manager_only);
    var cashierEligible = managerOnly ? false : !(s.cashierEligible === false || s.cashier_eligible === false);
    var id = String(s.id || [weekStart, date, store, name, start].join('|'));
    if (seen[id]) return { ok: false, error: 'Two shifts share the same id. Rename one of them.' };
    seen[id] = 1;
    out.push({ id: id, date: date, store: store, name: name, start: start, end: endT, managerOnly: managerOnly, cashierEligible: cashierEligible });
  }
  return { ok: true, slots: out };
}
function patchWeek(week, patch, role, nowLocal) {
  if (role !== 'admin') return { ok: false, error: 'Only an admin can edit the week setup.' };
  if (!week) return { ok: false, error: 'Choose a week.' };
  if (weekIsPast(week, nowLocal)) return { ok: false, error: 'Past weeks stay unchanged.' };
  var next = clone(week);
  if (patch.bookingOpen) next.bookingOpen = normLocal(patch.bookingOpen);
  if (patch.bookingClose) next.bookingClose = normLocal(patch.bookingClose);
  if (next.bookingOpen && next.bookingClose && next.bookingOpen > next.bookingClose) return { ok: false, error: 'The booking window must close after it opens.' };
  if (patch.slots) {
    var norm = normalizeSlots(week.weekStart, patch.slots);
    if (!norm.ok) return norm;
    next.slots = norm.slots;
  }
  if (patch.status && patch.status !== week.status) {
    var allowed = TRANSITIONS[week.status] || [];
    if (allowed.indexOf(patch.status) === -1) return { ok: false, error: 'That status change is not available from ' + (STATUS_LABEL[week.status] || week.status) + '.' };
    next.status = patch.status;
  }
  return { ok: true, week: next };
}
function resetWeek(week, requests, actor, opts, nowLocal) {
  if (!actor || actor.role !== 'admin') return fail('Only an admin can reset a week.', requests);
  if (!week) return fail('Choose a week.', requests);
  if (weekIsPast(week, nowLocal)) return fail('Past weeks stay unchanged.', requests);
  var next = clone(week);
  next.status = 'open';
  var reqs = clone(requests || []);
  var cleared = 0;
  if (opts && opts.clearPending) {
    reqs.forEach(function (r) {
      if (!r || r.weekStart !== week.weekStart) return;
      if (r.status === 'submitted' || r.status === 'proposed') {
        r.status = 'dropped';
        r.updatedAt = stamp(nowLocal, cleared);
        cleared++;
      }
    });
  }
  return { ok: true, week: next, requests: reqs, cleared: cleared };
}
function resetEmployeePassword(users, actor, email) {
  if (!actor || actor.role !== 'admin') return { ok: false, error: 'Only an admin can reset a password.', users: users || [] };
  var key = emailKey(email);
  var found = false;
  var next = (users || []).filter(function (u) {
    if (u && emailKey(u.email) === key) { found = true; return false; }
    return true;
  });
  if (!found) return { ok: false, error: 'That employee does not have a portal password yet.', users: users || [] };
  return { ok: true, users: next, email: email };
}
function weekShiftsForSync(week, requests) {
  var rows = [];
  ((week && week.slots) || []).forEach(function (slot) {
    var p = activePrimary(requests, slot.id);
    if (!p || p.status !== 'approved') return;
    rows.push({
      week_start: week.weekStart,
      date: slot.date,
      store: slot.store,
      shift_name: slot.name,
      start: slot.start,
      end: slot.end,
      employee: p.name,
      notes: 'Portal approved'
    });
  });
  return rows;
}
function punchesForWeek(punches, weekStart, email) {
  var end = addDays(weekStart, 6);
  return (punches || []).filter(function (p) {
    if (!p || p.date < weekStart || p.date > end) return false;
    if (email && emailKey(p.email) !== emailKey(email)) return false;
    return true;
  });
}
function weeklyTotals(punches) {
  var map = {};
  (punches || []).forEach(function (p) {
    var key = emailKey(p.email) || p.name;
    if (!map[key]) map[key] = { email: p.email || '', name: p.name, hours: 0, punches: [] };
    var hrs = parseFloat(p.hours);
    if (isFinite(hrs)) map[key].hours += hrs;
    map[key].punches.push(p);
  });
  return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
}
function csvCell(v) {
  var s = String(v == null ? '' : v);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function csvFromPunches(punches) {
  var lines = ['Name,Email,Store,Date,Clock In,Clock Out,Hours,Status'];
  (punches || []).forEach(function (p) {
    lines.push([p.name, p.email, p.store, p.date, p.clockIn, p.clockOut, p.hours, p.status].map(csvCell).join(','));
  });
  return lines.join('\n');
}

var EMPLOYEE_SHEET_ID = '10hCNWA-4w5rOBXqOB8X9iZ__ZqaL3_mhm8lfF8SIYqQ';
var ATTENDANCE_SHEET_ID = '1a3qZ7t5muaqRE9oOYxQT9QDYRMM29mZtDWd-6PWJXHs';
var CASHIER_TOOLS_SHEET_ID = '1K1bADx_bBnS2_Rfe8keggyUvmtMNxti1NXcagGuLJ3U';
var TZ = 'America/Chicago';
var SESSION_MS = 12 * 60 * 60 * 1000;
var USER_HEADERS = ['Email', 'Emp ID', 'Name', 'Salt', 'Password Hash', 'Failed', 'Locked Until', 'Created'];
var SESSION_HEADERS = ['Token Hash', 'Email', 'Expires'];
var WEEK_HEADERS = ['Week Start', 'Status', 'Booking Open', 'Booking Close', 'Updated At', 'Updated By'];
var SLOT_HEADERS = ['Week Start', 'Slot ID', 'Date', 'Store', 'Shift Name', 'Start', 'End', 'Manager Only', 'Cashier Eligible'];
var REQ_HEADERS = ['Request ID', 'Week Start', 'Slot ID', 'Email', 'Name', 'Role', 'Kind', 'Position', 'Status', 'Proposed Email', 'Proposed Name', 'Proposed Role', 'Manager Note', 'Approver Note', 'Submitted At', 'Updated At'];
var SHIFT_HEADERS = ['Week Start', 'Date', 'Store', 'Shift Name', 'Start', 'End', 'Employee', 'Notes'];

function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  var out = [];
  for (var i = 0; i < bytes.length; i++) {
    var v = bytes[i];
    if (v < 0) v += 256;
    var s = v.toString(16);
    out.push(s.length === 1 ? '0' + s : s);
  }
  return out.join('');
}
function sameHex_(a, b) {
  a = String(a || '');
  b = String(b || '');
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
var HOURS_PBKDF2_ITERATIONS = 10000;
var HOURS_PBKDF2_DKLEN = 32;
var HOURS_SALT_BYTES = 16;
var HOURS_LOGIN_MAX_FAILED = 8;
var HOURS_LOGIN_LOCK_MS = 15 * 60 * 1000;
var HOURS_RESET_TTL_MS = 20 * 60 * 1000;
var HOURS_RESET_MAX_ATTEMPTS = 8;
var HOURS_USER_HEADERS = ['Email', 'Emp ID', 'Name', 'NGTeco Person ID', 'Role', 'Salt', 'Password Hash', 'Iterations', 'Created', 'Last Login', 'Failed Attempts', 'Locked Until', 'Reset Hash', 'Reset Expires', 'Reset Attempts', 'Reset Sent At', 'Reset Send Count', 'Reset Window Start'];
function unsignedByte_(b) {
  b = Number(b) || 0;
  return b < 0 ? b + 256 : b;
}
function utf8Bytes_(text) {
  return Utilities.newBlob(String(text == null ? '' : text), 'text/plain').getBytes();
}
function hmacSha256Bytes_(keyBytes, valueBytes) {
  return Utilities.computeHmacSha256Signature(valueBytes, keyBytes);
}
function xorBytes_(a, b) {
  var out = [], i, n = Math.min(a.length, b.length);
  for (i = 0; i < n; i++) out.push((unsignedByte_(a[i]) ^ unsignedByte_(b[i])) - 256 > -129 ? ((unsignedByte_(a[i]) ^ unsignedByte_(b[i])) & 0xff) : 0);
  for (i = 0; i < out.length; i++) if (out[i] > 127) out[i] -= 256;
  return out;
}
function concatBytes_(a, b) {
  var out = [], i;
  for (i = 0; i < a.length; i++) out.push(a[i]);
  for (i = 0; i < b.length; i++) out.push(b[i]);
  return out;
}
function int32beBytes_(n) {
  n = n >>> 0;
  return [
    ((n >>> 24) & 0xff) - (((n >>> 24) & 0xff) > 127 ? 256 : 0),
    ((n >>> 16) & 0xff) - (((n >>> 16) & 0xff) > 127 ? 256 : 0),
    ((n >>> 8) & 0xff) - (((n >>> 8) & 0xff) > 127 ? 256 : 0),
    (n & 0xff) - ((n & 0xff) > 127 ? 256 : 0)
  ];
}
function bytesToBase64_(bytes) {
  return Utilities.base64Encode(bytes);
}
function base64ToBytes_(text) {
  return Utilities.base64Decode(String(text || '').replace(/\s+/g, ''));
}
function sameBytes_(a, b) {
  a = a || [];
  b = b || [];
  if (a.length !== b.length) return false;
  var diff = 0, i;
  for (i = 0; i < a.length; i++) diff |= unsignedByte_(a[i]) ^ unsignedByte_(b[i]);
  return diff === 0;
}
function pbkdf2Sha256_(password, saltBytes, iterations, dkLen) {
  iterations = Number(iterations) || HOURS_PBKDF2_ITERATIONS;
  dkLen = Number(dkLen) || HOURS_PBKDF2_DKLEN;
  var passwordBytes = typeof password === 'string' ? utf8Bytes_(password) : password;
  var blocks = Math.ceil(dkLen / 32);
  var out = [], block, i, j, u, t, saltBlock;
  for (block = 1; block <= blocks; block++) {
    saltBlock = concatBytes_(saltBytes, int32beBytes_(block));
    u = hmacSha256Bytes_(passwordBytes, saltBlock);
    t = u.slice();
    for (i = 1; i < iterations; i++) {
      u = hmacSha256Bytes_(passwordBytes, u);
      for (j = 0; j < t.length; j++) {
        var mixed = unsignedByte_(t[j]) ^ unsignedByte_(u[j]);
        t[j] = mixed > 127 ? mixed - 256 : mixed;
      }
    }
    out = concatBytes_(out, t);
  }
  return out.slice(0, dkLen);
}
function hoursHashPassword_(password, saltB64, iterations) {
  return bytesToBase64_(pbkdf2Sha256_(String(password || ''), base64ToBytes_(saltB64), iterations || HOURS_PBKDF2_ITERATIONS, HOURS_PBKDF2_DKLEN));
}
function hoursPasswordMatches_(password, saltB64, hashB64, iterations) {
  if (!saltB64 || !hashB64) return false;
  var expected, actual;
  try {
    expected = base64ToBytes_(hashB64);
    actual = pbkdf2Sha256_(String(password || ''), base64ToBytes_(saltB64), iterations || HOURS_PBKDF2_ITERATIONS, expected.length || HOURS_PBKDF2_DKLEN);
  } catch (e) {
    return false;
  }
  return sameBytes_(actual, expected);
}
function hoursRandomSaltB64_() {
  var seed = Utilities.getUuid() + ':' + Utilities.getUuid() + ':' + Date.now() + ':' + Math.random();
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed, Utilities.Charset.UTF_8);
  return bytesToBase64_(digest.slice(0, HOURS_SALT_BYTES));
}
function hoursNewPasswordRecord_(password) {
  var salt = hoursRandomSaltB64_();
  return {
    salt: salt,
    hash: hoursHashPassword_(password, salt, HOURS_PBKDF2_ITERATIONS),
    iterations: HOURS_PBKDF2_ITERATIONS
  };
}
function normalizeResetCode_(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
function hoursResetCode_() {
  var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var raw = '', i, digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + ':' + Math.random(), Utilities.Charset.UTF_8);
  for (i = 0; i < 8; i++) raw += alphabet.charAt(unsignedByte_(digest[i]) % alphabet.length);
  return raw.slice(0, 4) + '-' + raw.slice(4);
}
function hoursResetHash_(code) {
  return bytesToBase64_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, normalizeResetCode_(code), Utilities.Charset.UTF_8));
}
function nowLocal_() {
  return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm");
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function out_(o, cb) {
  if (cb && /^[A-Za-z_$][\w$]*$/.test(cb)) {
    return ContentService.createTextOutput(cb + '(' + JSON.stringify(o) + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return json_(o);
}
function ss_() { return SpreadsheetApp.openById(CASHIER_TOOLS_SHEET_ID); }
function ensureTab_(name, headers) {
  var sh = ss_().getSheetByName(name);
  if (!sh) {
    sh = ss_().insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function readObjects_(name, headers) {
  var sh = ensureTab_(name, headers);
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, headers.length).getValues().map(function (row) {
    var o = {};
    headers.forEach(function (key, i) { o[key] = row[i]; });
    return o;
  }).filter(function (o) { return String(o[headers[0]] == null ? '' : o[headers[0]]) !== ''; });
}
function writeObjects_(name, headers, rows) {
  var sh = ensureTab_(name, headers);
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, headers.length).clearContent();
  if (!rows.length) return;
  sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
}
function text_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  return s.charAt(0) === "'" ? s : "'" + s;
}
function untext_(v) { return String(v == null ? '' : v).replace(/^'/, '').trim(); }
function cellDate_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  }
  var s = untext_(v);
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  var m2 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m2) return m2[3] + '-' + ('0' + m2[1]).slice(-2) + '-' + ('0' + m2[2]).slice(-2);
  return '';
}
function cellTime_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) return Utilities.formatDate(v, TZ, 'HH:mm');
  return normTime(untext_(v));
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function rosterStore_(row, map) {
  var keys = ['Home Store', 'Store', 'Location', 'Work Store'];
  var i, idx;
  for (i = 0; i < keys.length; i++) {
    idx = map[keys[i]];
    if (idx != null && String(row[idx] || '').trim()) return String(row[idx]).trim();
  }
  return '';
}
function roster_() {
  var sh = SpreadsheetApp.openById(EMPLOYEE_SHEET_ID).getSheetByName('Employee Roster');
  if (!sh) return [];
  var values = sh.getDataRange().getDisplayValues();
  var header = -1, map = {}, r, c;
  for (r = 0; r < Math.min(values.length, 25); r++) {
    for (c = 0; c < values[r].length; c++) {
      if (String(values[r][c]).trim() === 'Email') { header = r; break; }
    }
    if (header >= 0) break;
  }
  if (header < 0) return [];
  values[header].forEach(function (cell, i) { map[String(cell).trim()] = i; });
  var out = [];
  for (r = header + 1; r < values.length; r++) {
    var row = values[r];
    var email = String(row[map.Email] || '').trim();
    var status = String(row[map.Status] || '').trim().toLowerCase();
    var name = String(row[map['Full Name']] || '').trim();
    if (!email || !name || status !== 'active') continue;
    var person = {
      empId: String(row[map['Employee ID']] || '').trim(),
      name: name,
      email: email,
      title: String(row[map.Role] || '').trim(),
      department: map.Department != null ? String(row[map.Department] || '').trim() : '',
      store: rosterStore_(row, map),
      status: 'Active',
      docsFolderId: docsFolderFromRow_(row, map)
    };
    person.role = portalRole(person);
    out.push(person);
  }
  out.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
  return out;
}
function personByEmail_(email) {
  var key = emailKey(email), people = roster_(), i;
  for (i = 0; i < people.length; i++) if (emailKey(people[i].email) === key) return people[i];
  return null;
}
function users_() {
  return readObjects_('Portal_Users', USER_HEADERS).map(function (r) {
    return {
      email: untext_(r.Email), empId: untext_(r['Emp ID']), name: untext_(r.Name),
      salt: untext_(r.Salt), hash: untext_(r['Password Hash']),
      failed: Number(r.Failed) || 0, lockedUntil: untext_(r['Locked Until']), created: untext_(r.Created)
    };
  });
}
function writeUsers_(users) {
  writeObjects_('Portal_Users', USER_HEADERS, users.map(function (u) {
    return [text_(u.email), text_(u.empId), text_(u.name), text_(u.salt), text_(u.hash), u.failed || 0, text_(u.lockedUntil || ''), text_(u.created || '')];
  }));
}
function userByEmail_(email) {
  var key = emailKey(email), users = users_(), i;
  for (i = 0; i < users.length; i++) if (emailKey(users[i].email) === key) return users[i];
  return null;
}
function hoursUsersSheet_() {
  return SpreadsheetApp.openById(ATTENDANCE_SHEET_ID).getSheetByName('Users');
}
function hoursHeaderMap_(headerRow) {
  var map = {}, i;
  for (i = 0; i < headerRow.length; i++) map[String(headerRow[i] || '').trim()] = i;
  return map;
}
function hoursCell_(row, map, name) {
  return map[name] == null ? '' : row[map[name]];
}
function hoursUsers_() {
  var sh = hoursUsersSheet_();
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getRange(1, 1, sh.getLastRow(), Math.max(sh.getLastColumn(), HOURS_USER_HEADERS.length)).getValues();
  var map = hoursHeaderMap_(values[0] || []);
  var out = [], r, row;
  for (r = 1; r < values.length; r++) {
    row = values[r];
    var email = untext_(hoursCell_(row, map, 'Email'));
    if (!email) continue;
    out.push({
      row: r + 1,
      email: email,
      empId: untext_(hoursCell_(row, map, 'Emp ID')),
      name: untext_(hoursCell_(row, map, 'Name')),
      ngtecoId: untext_(hoursCell_(row, map, 'NGTeco Person ID')),
      role: untext_(hoursCell_(row, map, 'Role')),
      salt: untext_(hoursCell_(row, map, 'Salt')),
      hash: untext_(hoursCell_(row, map, 'Password Hash')),
      iterations: Number(hoursCell_(row, map, 'Iterations')) || HOURS_PBKDF2_ITERATIONS,
      created: untext_(hoursCell_(row, map, 'Created')),
      lastLogin: untext_(hoursCell_(row, map, 'Last Login')),
      failed: Number(hoursCell_(row, map, 'Failed Attempts')) || 0,
      lockedUntil: untext_(hoursCell_(row, map, 'Locked Until')),
      resetHash: untext_(hoursCell_(row, map, 'Reset Hash')),
      resetExpires: untext_(hoursCell_(row, map, 'Reset Expires')),
      resetAttempts: Number(hoursCell_(row, map, 'Reset Attempts')) || 0,
      resetSentAt: untext_(hoursCell_(row, map, 'Reset Sent At')),
      resetSendCount: Number(hoursCell_(row, map, 'Reset Send Count')) || 0,
      resetWindowStart: untext_(hoursCell_(row, map, 'Reset Window Start'))
    });
  }
  return out;
}
function hoursUserByEmail_(email) {
  var key = emailKey(email), users = hoursUsers_(), i;
  for (i = 0; i < users.length; i++) if (emailKey(users[i].email) === key) return users[i];
  return null;
}
function hoursHasPassword_(user) {
  return !!(user && user.salt && user.hash);
}
function hoursEmployeeMeta_(email) {
  var sh = SpreadsheetApp.openById(ATTENDANCE_SHEET_ID).getSheetByName('Employees');
  var key = emailKey(email);
  if (!sh || sh.getLastRow() < 2) return null;
  var values = sh.getDataRange().getDisplayValues();
  var map = hoursHeaderMap_(values[0] || []);
  var r, row, foundEmail;
  for (r = 1; r < values.length; r++) {
    row = values[r];
    foundEmail = untext_(hoursCell_(row, map, 'Email'));
    if (emailKey(foundEmail) === key) {
      return {
        empId: untext_(hoursCell_(row, map, 'Emp ID')),
        name: untext_(hoursCell_(row, map, 'Full Name')) || untext_(hoursCell_(row, map, 'Name')),
        ngtecoId: untext_(hoursCell_(row, map, 'NGTeco Person ID'))
      };
    }
  }
  return null;
}
function hoursRoleFor_(person) {
  if (person && (person.role === 'admin' || person.role === 'manager')) return 'admin';
  return 'employee';
}
function hoursWriteUserRow_(user) {
  var sh = hoursUsersSheet_();
  if (!sh) throw new Error('The My Hours Users tab is missing.');
  var header = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), HOURS_USER_HEADERS.length)).getValues()[0];
  var map = hoursHeaderMap_(header);
  var width = Math.max(header.length, HOURS_USER_HEADERS.length);
  var row = [], i, name;
  if (user.row) {
    row = sh.getRange(user.row, 1, 1, width).getValues()[0];
  } else {
    for (i = 0; i < width; i++) row.push('');
  }
  function set(col, value) {
    if (map[col] == null) return;
    row[map[col]] = value;
  }
  set('Email', emailKey(user.email));
  set('Emp ID', user.empId || '');
  set('Name', user.name || '');
  set('NGTeco Person ID', user.ngtecoId || '');
  set('Role', user.role || 'employee');
  set('Salt', user.salt || '');
  set('Password Hash', user.hash || '');
  set('Iterations', user.iterations || HOURS_PBKDF2_ITERATIONS);
  set('Created', user.created || '');
  set('Last Login', user.lastLogin || '');
  set('Failed Attempts', user.failed || 0);
  set('Locked Until', user.lockedUntil || '');
  set('Reset Hash', user.resetHash || '');
  set('Reset Expires', user.resetExpires || '');
  set('Reset Attempts', user.resetAttempts || 0);
  set('Reset Sent At', user.resetSentAt || '');
  set('Reset Send Count', user.resetSendCount || 0);
  set('Reset Window Start', user.resetWindowStart || '');
  if (user.row) sh.getRange(user.row, 1, 1, width).setValues([row]);
  else sh.appendRow(row);
}
function hoursLocked_(user) {
  if (!user || !user.lockedUntil) return false;
  var until = new Date(user.lockedUntil).getTime();
  return isFinite(until) && until > Date.now();
}
function hoursNoteFailure_(user) {
  user.failed = (user.failed || 0) + 1;
  if (user.failed >= HOURS_LOGIN_MAX_FAILED) user.lockedUntil = new Date(Date.now() + HOURS_LOGIN_LOCK_MS).toISOString();
  hoursWriteUserRow_(user);
}
function hoursNoteSuccess_(user) {
  user.failed = 0;
  user.lockedUntil = '';
  user.lastLogin = new Date().toISOString();
  hoursWriteUserRow_(user);
}
function hoursUpsertPassword_(person, password, existing) {
  var meta = hoursEmployeeMeta_(person.email) || {};
  var record = hoursNewPasswordRecord_(password);
  var user = existing || {
    email: emailKey(person.email),
    created: new Date().toISOString(),
    failed: 0,
    lockedUntil: '',
    resetHash: '',
    resetExpires: '',
    resetAttempts: 0,
    resetSentAt: '',
    resetSendCount: 0,
    resetWindowStart: ''
  };
  user.email = emailKey(person.email);
  user.empId = person.empId || meta.empId || user.empId || '';
  user.name = person.name || meta.name || user.name || '';
  user.ngtecoId = meta.ngtecoId || user.ngtecoId || '';
  user.role = user.role || hoursRoleFor_(person);
  user.salt = record.salt;
  user.hash = record.hash;
  user.iterations = record.iterations;
  user.failed = 0;
  user.lockedUntil = '';
  user.resetHash = '';
  user.resetExpires = '';
  user.resetAttempts = 0;
  user.lastLogin = new Date().toISOString();
  if (!user.created) user.created = new Date().toISOString();
  hoursWriteUserRow_(user);
  return user;
}
function accountHasPassword_(email) {
  var hours = hoursUserByEmail_(email);
  if (hoursHasPassword_(hours)) return true;
  if (hours) return false;
  var portal = userByEmail_(email);
  return !!(portal && portal.hash);
}
function sessions_() {
  return readObjects_('Portal_Sessions', SESSION_HEADERS).map(function (r) {
    return { hash: untext_(r['Token Hash']), email: untext_(r.Email), expires: untext_(r.Expires) };
  });
}
function writeSessions_(rows) {
  writeObjects_('Portal_Sessions', SESSION_HEADERS, rows.map(function (s) {
    return [text_(s.hash), text_(s.email), text_(s.expires)];
  }));
}
function issueToken_(email) {
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var rows = sessions_().filter(function (s) {
    return emailKey(s.email) !== emailKey(email) && new Date(s.expires).getTime() > Date.now();
  });
  rows.push({ hash: sha256Hex_(token), email: email, expires: new Date(Date.now() + SESSION_MS).toISOString() });
  writeSessions_(rows);
  return token;
}
function userFromToken_(token) {
  if (!token) return null;
  var hash = sha256Hex_(String(token));
  var email = '';
  sessions_().forEach(function (s) {
    if (s.hash === hash && new Date(s.expires).getTime() > Date.now()) email = s.email;
  });
  return email ? personByEmail_(email) : null;
}
function slotsFromSheet_() {
  return readObjects_('Week_Slots', SLOT_HEADERS).map(function (r) {
    var managerOnly = String(r['Manager Only']).toLowerCase() === 'true' || r['Manager Only'] === true;
    var eligible = !(String(r['Cashier Eligible']).toLowerCase() === 'false' || r['Cashier Eligible'] === false);
    return {
      weekStart: cellDate_(r['Week Start']) || untext_(r['Week Start']).slice(0, 10),
      id: untext_(r['Slot ID']),
      date: cellDate_(r.Date) || untext_(r.Date).slice(0, 10),
      store: untext_(r.Store),
      name: untext_(r['Shift Name']),
      start: cellTime_(r.Start),
      end: cellTime_(r.End),
      managerOnly: managerOnly,
      cashierEligible: managerOnly ? false : eligible
    };
  }).filter(function (s) { return s.id && s.date && s.weekStart; });
}
function weeksFromSheet_() {
  var configs = readObjects_('Week_Configs', WEEK_HEADERS);
  var slots = slotsFromSheet_();
  if (!configs.length) return [buildWeek(FIRST_WEEK)];
  return configs.map(function (r) {
    var start = cellDate_(r['Week Start']) || untext_(r['Week Start']).slice(0, 10);
    return {
      weekStart: start,
      status: untext_(r.Status) || 'draft',
      bookingOpen: normLocal(untext_(r['Booking Open'])),
      bookingClose: normLocal(untext_(r['Booking Close'])),
      slots: slots.filter(function (s) { return s.weekStart === start; })
    };
  }).filter(function (w) { return w.weekStart; });
}
function requestsFromSheet_() {
  return readObjects_('Shift_Requests', REQ_HEADERS).map(function (r) {
    return {
      id: untext_(r['Request ID']),
      weekStart: cellDate_(r['Week Start']) || untext_(r['Week Start']).slice(0, 10),
      slotId: untext_(r['Slot ID']),
      email: untext_(r.Email),
      name: untext_(r.Name),
      role: untext_(r.Role) || 'cashier',
      kind: untext_(r.Kind) || 'primary',
      position: Number(r.Position) || 0,
      status: untext_(r.Status) || 'submitted',
      proposedEmail: untext_(r['Proposed Email']),
      proposedName: untext_(r['Proposed Name']),
      proposedRole: untext_(r['Proposed Role']),
      managerNote: untext_(r['Manager Note']),
      approverNote: untext_(r['Approver Note']),
      submittedAt: untext_(r['Submitted At']),
      updatedAt: untext_(r['Updated At'])
    };
  }).filter(function (r) { return r.id; });
}
function writeRequests_(requests) {
  writeObjects_('Shift_Requests', REQ_HEADERS, (requests || []).map(function (r) {
    return [text_(r.id), text_(r.weekStart), text_(r.slotId), text_(r.email), text_(r.name), text_(r.role), text_(r.kind), r.position || 0, text_(r.status), text_(r.proposedEmail), text_(r.proposedName), text_(r.proposedRole), text_(r.managerNote), text_(r.approverNote), text_(r.submittedAt), text_(r.updatedAt)];
  }));
}
function writeWeek_(week, actorEmail) {
  var configs = readObjects_('Week_Configs', WEEK_HEADERS).map(function (r) {
    return {
      weekStart: cellDate_(r['Week Start']) || untext_(r['Week Start']).slice(0, 10),
      status: untext_(r.Status) || 'draft',
      bookingOpen: normLocal(untext_(r['Booking Open'])),
      bookingClose: normLocal(untext_(r['Booking Close'])),
      updatedAt: untext_(r['Updated At']),
      updatedBy: untext_(r['Updated By'])
    };
  }).filter(function (w) { return w.weekStart && w.weekStart !== week.weekStart; });
  configs.push({
    weekStart: week.weekStart, status: week.status, bookingOpen: week.bookingOpen, bookingClose: week.bookingClose,
    updatedAt: new Date().toISOString(), updatedBy: actorEmail || ''
  });
  writeObjects_('Week_Configs', WEEK_HEADERS, configs.map(function (w) {
    return [text_(w.weekStart), text_(w.status), text_(w.bookingOpen), text_(w.bookingClose), text_(w.updatedAt), text_(w.updatedBy)];
  }));
  var keep = slotsFromSheet_().filter(function (s) { return s.weekStart !== week.weekStart; });
  var mine = (week.slots || []).map(function (s) {
    return {
      weekStart: week.weekStart, id: s.id, date: s.date, store: s.store, name: s.name, start: s.start, end: s.end,
      managerOnly: !!s.managerOnly, cashierEligible: !s.managerOnly && s.cashierEligible !== false
    };
  });
  writeObjects_('Week_Slots', SLOT_HEADERS, keep.concat(mine).map(function (s) {
    return [text_(s.weekStart), text_(s.id), text_(s.date), text_(s.store), text_(s.name), text_(s.start), text_(s.end), s.managerOnly ? 'true' : 'false', s.cashierEligible ? 'true' : 'false'];
  }));
}
function allSlots_(weeks) {
  var out = [];
  (weeks || []).forEach(function (w) { (w.slots || []).forEach(function (s) { out.push(s); }); });
  return out;
}
function weekBy_(weeks, start) {
  var monday = mondayOf(start);
  for (var i = 0; i < weeks.length; i++) if (weeks[i].weekStart === monday) return weeks[i];
  return null;
}
function fullStore_(s) {
  var t = String(s || '').toLowerCase();
  if (t.indexOf('out') !== -1) return 'Thomasville OutRun';
  if (t.indexOf('chev') !== -1) return 'Thomasville Chevron';
  return String(s || '').trim();
}
function attendanceEmailMap_() {
  var map = { byId: {}, byName: {} };
  roster_().forEach(function (p) {
    if (p.empId) map.byId[p.empId] = p;
    map.byName[String(p.name).toLowerCase()] = p;
  });
  var sh = SpreadsheetApp.openById(ATTENDANCE_SHEET_ID).getSheetByName('Employees');
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 5).getDisplayValues().forEach(function (r) {
      var id = String(r[0] || '').trim();
      var name = String(r[1] || '').trim();
      var email = String(r[4] || '').trim();
      if (email && id && !map.byId[id]) map.byId[id] = { empId: id, name: name, email: email, role: 'cashier', title: '' };
      if (email && name && !map.byName[name.toLowerCase()]) map.byName[name.toLowerCase()] = { empId: id, name: name, email: email, role: 'cashier', title: '' };
    });
  }
  return map;
}
function hours_(weekStart, emailFilter) {
  var sh = SpreadsheetApp.openById(ATTENDANCE_SHEET_ID).getSheetByName('Attendance');
  if (!sh || sh.getLastRow() < 2) return [];
  var map = attendanceEmailMap_();
  var end = weekStart ? addDays(weekStart, 6) : '';
  var out = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().forEach(function (r) {
    var date = cellDate_(r[0]);
    if (!date) return;
    if (weekStart && (date < weekStart || date > end)) return;
    var empId = String(r[2] || '').trim();
    var name = String(r[3] || '').trim();
    var person = map.byId[empId] || map.byName[name.toLowerCase()] || null;
    var email = person ? person.email : '';
    if (emailFilter && emailKey(email) !== emailKey(emailFilter)) return;
    var hrs = parseFloat(String(r[6] || '').replace(/[^0-9.\-]/g, ''));
    out.push({
      email: email,
      name: person && person.name ? person.name : name,
      date: date,
      store: fullStore_(r[1]),
      clockIn: String(r[4] || ''),
      clockOut: String(r[5] || ''),
      hours: isFinite(hrs) ? hrs : '',
      status: String(r[7] || '')
    });
  });
  return out;
}
function syncSchedule_(week, requests) {
  var rows = weekShiftsForSync(week, requests);
  var sh = ensureTab_('Schedule_Shifts', SHIFT_HEADERS);
  var owned = {};
  (week.slots || []).forEach(function (s) { owned[s.date + '|' + s.store + '|' + s.name] = 1; });
  var end = addDays(week.weekStart, 6);
  var last = sh.getLastRow();
  var keep = [];
  if (last >= 2) {
    sh.getRange(2, 1, last - 1, 8).getValues().forEach(function (r) {
      var date = cellDate_(r[1]);
      var key = date + '|' + untext_(r[2]) + '|' + untext_(r[3]);
      var notes = untext_(r[7]);
      var inWeek = date && date >= week.weekStart && date <= end;
      if (inWeek && (owned[key] || notes === 'Portal approved')) return;
      keep.push([
        text_(cellDate_(r[0]) || untext_(r[0])), text_(date), text_(untext_(r[2])), text_(untext_(r[3])),
        text_(cellTime_(r[4]) || untext_(r[4])), text_(cellTime_(r[5]) || untext_(r[5])), text_(untext_(r[6])), text_(untext_(r[7]))
      ]);
    });
  }
  rows.forEach(function (s) {
    keep.push([text_(s.week_start), text_(s.date), text_(s.store), text_(s.shift_name), text_(s.start), text_(s.end), text_(s.employee), text_(s.notes)]);
  });
  if (last > 1) sh.getRange(2, 1, last - 1, 8).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, 8).setValues(keep);
  return rows;
}
function syncDecision_(res, weeks, payload) {
  if (!res || !res.ok) return res;
  var start = (payload && payload.weekStart) || '';
  if (!start && payload && payload.requestId) {
    var req = findReq(res.requests || [], payload.requestId);
    if (req) start = req.weekStart;
  }
  if (!start && payload && payload.slotId) start = String(payload.slotId).split('|')[0];
  var week = start ? weekBy_(weeks, start) : null;
  if (!week) return res;
  res.week = week;
  res.shifts = syncSchedule_(week, res.requests || []);
  res.live = true;
  return res;
}
function resetPassword_(actor, email) {
  var person = personByEmail_(email);
  if (!person) return { ok: false, error: 'That email is not on the active Varsa Group roster.' };
  if (!actor || actor.role !== 'admin') return { ok: false, error: 'Only an admin can reset a password.' };
  var hours = hoursUserByEmail_(email);
  if (!hoursHasPassword_(hours) && !userByEmail_(email)) return { ok: false, error: 'That employee does not have a portal password yet.' };
  if (hours) {
    hours.salt = '';
    hours.hash = '';
    hours.failed = 0;
    hours.lockedUntil = '';
    hours.resetHash = '';
    hours.resetExpires = '';
    hours.resetAttempts = 0;
    hoursWriteUserRow_(hours);
  }
  writeSessions_(sessions_().filter(function (s) { return emailKey(s.email) !== emailKey(email); }));
  return { ok: true, email: person.email, name: person.name };
}
function publicPeople_() {
  return roster_().map(function (p) {
    return { empId: p.empId, name: p.name, email: p.email, title: p.title, department: p.department, role: p.role, store: p.store || '', status: p.status || 'Active' };
  });
}
function opsEmployees_(user) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can load the employee list.' };
  return {
    ok: true,
    employees: roster_().map(function (p) {
      return {
        empId: p.empId,
        name: p.name,
        email: p.email,
        title: p.title,
        role: p.role,
        roleLabel: roleLabel_(p),
        department: p.department,
        store: p.store || '',
        status: p.status || 'Active'
      };
    })
  };
}
function publishedMap_(weeks, requests) {
  var map = {};
  (weeks || []).forEach(function (w) {
    map[w.weekStart] = weekShiftsForSync(w, requests);
  });
  return map;
}
function publicBundle_(user, token) {
  var weeks = weeksFromSheet_();
  var requests = requestsFromSheet_();
  var weekStart = mondayOf(nowLocal_().slice(0, 10));
  return {
    ok: true,
    token: token || '',
    now: nowLocal_(),
    user: { email: user.email, name: user.name, empId: user.empId, role: user.role, title: user.title, store: user.store || '' },
    people: publicPeople_(),
    weeks: weeks,
    requests: requests,
    punches: hours_(weekStart, ownHoursOnly(user) ? user.email : ''),
    published: publishedMap_(weeks, requests),
    shiftsLive: myShiftsLive_(user)
  };
}
function lookup_(email) {
  var person = personByEmail_(email);
  if (!person) return { ok: true, found: false };
  return { ok: true, found: true, hasPassword: accountHasPassword_(email), name: person.name };
}
function register_(email, password) {
  var person = personByEmail_(email);
  if (!person) return { ok: false, error: 'That email is not on the active Varsa Group roster.' };
  if (accountHasPassword_(email)) return { ok: false, error: 'That email already has a password. Sign in.' };
  if (!password || String(password).length < 8) return { ok: false, error: 'Use at least 8 characters.' };
  hoursUpsertPassword_(person, password, hoursUserByEmail_(email));
  return publicBundle_(person, issueToken_(person.email));
}
function login_(email, password) {
  var person = personByEmail_(email);
  if (!person) return { ok: false, error: 'That email is not on the active Varsa Group roster.' };
  var hours = hoursUserByEmail_(email);
  if (hours && hoursHasPassword_(hours)) {
    if (hoursLocked_(hours)) return { ok: false, error: 'Too many tries. Wait a few minutes and try again.' };
    if (!hoursPasswordMatches_(password, hours.salt, hours.hash, hours.iterations)) {
      hoursNoteFailure_(hours);
      return { ok: false, error: 'That password does not match. Try again.' };
    }
    hoursNoteSuccess_(hours);
    return publicBundle_(person, issueToken_(person.email));
  }
  if (hours && !hoursHasPassword_(hours)) return { ok: false, error: 'Create a password the first time you sign in.', needsPassword: true };
  var user = userByEmail_(email);
  if (!user) return { ok: false, error: 'Create a password the first time you sign in.', needsPassword: true };
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) return { ok: false, error: 'Too many tries. Wait a few minutes and try again.' };
  if (!sameHex_(sha256Hex_(passwordMaterial(user.salt, password)), user.hash)) {
    return { ok: false, error: 'That password does not match. Try again.' };
  }
  hoursUpsertPassword_(person, password, null);
  return publicBundle_(person, issueToken_(person.email));
}
function resetStoreKey_(email) {
  return 'pwreset:' + emailKey(email);
}
function readReset_(email) {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty(resetStoreKey_(email));
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
function writeReset_(email, data) {
  PropertiesService.getScriptProperties().setProperty(resetStoreKey_(email), JSON.stringify(data || {}));
}
function clearReset_(email) {
  try { PropertiesService.getScriptProperties().deleteProperty(resetStoreKey_(email)); } catch (e) {}
}
function forgotPassword_(email) {
  var person = personByEmail_(email);
  if (!person) return { ok: false, error: 'That email is not on the active Varsa Group roster.' };
  if (!accountHasPassword_(email)) return { ok: false, error: 'This email does not have a password yet. Use Create an account.', needsPassword: true };
  var hours = hoursUserByEmail_(email);
  if (!hours) {
    var codeOnly = hoursResetCode_();
    writeReset_(email, {
      hoursCode: true,
      hash: hoursResetHash_(codeOnly),
      until: Date.now() + HOURS_RESET_TTL_MS,
      failed: 0
    });
    try {
      MailApp.sendEmail(
        person.email,
        'Your Varsa Hours reset code',
        'Someone asked to reset the Varsa Hours password for this email address.\n\nEnter this code:\n\n' + codeOnly + '\n\nIt expires in 20 minutes. If you did not ask, ignore this email. Your password stays the same.\n\n— Varsa Group, Thomasville\n'
      );
    } catch (err) {
      clearReset_(email);
      return { ok: false, error: 'The reset email could not be sent. Ask an owner to reset your password from Employee Portal Admin.' };
    }
    return { ok: true, sent: true, message: 'Check your email for a reset code.' };
  }
  var windowStart = hours.resetWindowStart ? new Date(hours.resetWindowStart).getTime() : 0;
  if (!windowStart || Date.now() - windowStart > 60 * 60 * 1000) {
    hours.resetWindowStart = new Date().toISOString();
    hours.resetSendCount = 0;
  }
  if ((hours.resetSendCount || 0) >= 5) return { ok: false, error: 'Too many reset emails. Wait and try again.' };
  var code = hoursResetCode_();
  hours.resetHash = hoursResetHash_(code);
  hours.resetExpires = new Date(Date.now() + HOURS_RESET_TTL_MS).toISOString();
  hours.resetAttempts = 0;
  hours.resetSentAt = new Date().toISOString();
  hours.resetSendCount = (hours.resetSendCount || 0) + 1;
  hoursWriteUserRow_(hours);
  try {
    MailApp.sendEmail(
      person.email,
      'Your Varsa Hours reset code',
      'Someone asked to reset the Varsa Hours password for this email address.\n\nEnter this code:\n\n' + code + '\n\nIt expires in 20 minutes. If you did not ask, ignore this email. Your password stays the same.\n\n— Varsa Group, Thomasville\n'
    );
  } catch (err) {
    hours.resetHash = '';
    hours.resetExpires = '';
    hoursWriteUserRow_(hours);
    return { ok: false, error: 'The reset email could not be sent. Ask an owner to reset your password from Employee Portal Admin.' };
  }
  return { ok: true, sent: true, message: 'Check your email for a reset code.' };
}
function resetPasswordWithCode_(email, code, password) {
  var person = personByEmail_(email);
  if (!person) return { ok: false, error: 'That email is not on the active Varsa Group roster.' };
  if (!password || String(password).length < 8) return { ok: false, error: 'Use at least 8 characters.' };
  var hours = hoursUserByEmail_(email);
  if (!hours) {
    var pending = readReset_(email);
    if (!pending || !pending.until || Date.now() > Number(pending.until)) {
      clearReset_(email);
      return { ok: false, error: 'That reset code has expired. Request a new one.' };
    }
    if ((pending.failed || 0) >= HOURS_RESET_MAX_ATTEMPTS) {
      clearReset_(email);
      return { ok: false, error: 'Too many tries. Request a new reset code.' };
    }
    var pendingExpected, pendingActual;
    try {
      pendingExpected = base64ToBytes_(pending.hash);
      pendingActual = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, normalizeResetCode_(code), Utilities.Charset.UTF_8);
    } catch (e) {
      pendingExpected = [];
      pendingActual = [1];
    }
    if (!sameBytes_(pendingActual, pendingExpected)) {
      pending.failed = (pending.failed || 0) + 1;
      writeReset_(email, pending);
      return { ok: false, error: 'That reset code does not match. Try again.' };
    }
    hoursUpsertPassword_(person, password, null);
    writeSessions_(sessions_().filter(function (s) { return emailKey(s.email) !== emailKey(email); }));
    clearReset_(email);
    return publicBundle_(person, issueToken_(person.email));
  }
  if (!hours || !hours.resetHash || !hours.resetExpires || Date.now() > new Date(hours.resetExpires).getTime()) {
    if (hours) {
      hours.resetHash = '';
      hours.resetExpires = '';
      hours.resetAttempts = 0;
      hoursWriteUserRow_(hours);
    }
    return { ok: false, error: 'That reset code has expired. Request a new one.' };
  }
  if ((hours.resetAttempts || 0) >= HOURS_RESET_MAX_ATTEMPTS) {
    hours.resetHash = '';
    hours.resetExpires = '';
    hoursWriteUserRow_(hours);
    return { ok: false, error: 'Too many tries. Request a new reset code.' };
  }
  var expected, actual;
  try {
    expected = base64ToBytes_(hours.resetHash);
    actual = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, normalizeResetCode_(code), Utilities.Charset.UTF_8);
  } catch (e) {
    expected = [];
    actual = [1];
  }
  if (!sameBytes_(actual, expected)) {
    hours.resetAttempts = (hours.resetAttempts || 0) + 1;
    hoursWriteUserRow_(hours);
    return { ok: false, error: 'That reset code does not match. Try again.' };
  }
  hoursUpsertPassword_(person, password, hours);
  writeSessions_(sessions_().filter(function (s) { return emailKey(s.email) !== emailKey(email); }));
  clearReset_(email);
  return publicBundle_(person, issueToken_(person.email));
}
function requireUser_(payload) {
  var user = userFromToken_(payload && payload.token);
  if (!user) return { ok: false, error: 'Sign in again.' };
  return user;
}
function canOpenManager_(user) {
  return user && (user.role === 'manager' || user.role === 'admin');
}
function opsSheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName('Portal_Ops');
  if (!sh) {
    sh = ss.insertSheet('Portal_Ops');
    sh.getRange(1, 1, 1, 2).setValues([['Key', 'JSON']]);
  }
  return sh;
}
var OPS_CHUNK_SIZE = 40000;
function emptyOps_() {
  return { checklists: { start: [], end: [] }, progress: {}, shiftsLive: [], shiftsDraft: [], sales: [], orders: [], prices: [], tickets: [], onboarding: [], deposits: [], pins: {}, publishedAt: '' };
}
function opsChunks_(json) {
  var text = String(json == null ? '' : json);
  var chunks = [];
  var i;
  for (i = 0; i < text.length; i += OPS_CHUNK_SIZE) chunks.push(text.slice(i, i + OPS_CHUNK_SIZE));
  if (!chunks.length) chunks.push('');
  return chunks;
}
function opsRawFromRows_(rows) {
  if (!rows || !rows.length) return '';
  var key0 = String(rows[0][0] == null ? '' : rows[0][0]).trim();
  if (key0 === 'ops') return String(rows[0][1] == null ? '' : rows[0][1]);
  var chunks = [];
  var i, key, match;
  for (i = 0; i < rows.length; i++) {
    key = String(rows[i][0] == null ? '' : rows[i][0]).trim();
    match = /^ops_(\d+)$/.exec(key);
    if (!match) continue;
    chunks[Number(match[1])] = String(rows[i][1] == null ? '' : rows[i][1]);
  }
  if (!chunks.length) return '';
  return chunks.join('');
}
function readOps_() {
  var sh = opsSheet_();
  var last = sh.getLastRow();
  var raw = '';
  if (last >= 2) raw = opsRawFromRows_(sh.getRange(2, 1, last - 1, 2).getValues());
  if (!raw) return emptyOps_();
  try { return JSON.parse(raw); } catch (e) { return emptyOps_(); }
}
function writeOps_(data) {
  var sh = opsSheet_();
  var chunks = opsChunks_(JSON.stringify(data));
  var rows = chunks.map(function (chunk, idx) { return ['ops_' + idx, chunk]; });
  var last = sh.getLastRow();
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
  if (last > rows.length + 1) sh.getRange(rows.length + 2, 1, last - rows.length - 1, 2).clearContent();
}
function publicOps_(user, data) {
  if (canOpenManager_(user)) return data;
  var mine = JSON.parse(JSON.stringify(data || {}));
  mine.shiftsDraft = [];
  mine.shiftsLive = (data.shiftsLive || []).filter(function (s) { return s.email === user.email || s.name === user.name; });
  mine.sales = (data.sales || []).filter(function (s) { return s.cashier === user.name; });
  mine.orders = (data.orders || []).filter(function (s) { return s.cashier === user.name; });
  mine.tickets = (data.tickets || []).filter(function (s) { return s.email === user.email; });
  mine.prices = data.prices || [];
  mine.onboarding = (data.onboarding || []).filter(function (s) { return s.email === user.email; });
  mine.deposits = [];
  mine.pins = {};
  return mine;
}
function opsLoad_(user) {
  return { ok: true, data: publicOps_(user, readOps_()) };
}
function lockedShift_(data, shiftId) {
  var list = (data.shiftsDraft || []).concat(data.shiftsLive || []);
  for (var i = 0; i < list.length; i++) if (list[i].id === shiftId && list[i].assigned) return list[i];
  return null;
}
function opsSave_(user, incoming) {
  var current = readOps_();
  if (canOpenManager_(user)) {
    var next = incoming || current;
    (next.shiftsDraft || []).forEach(function (shift) {
      if (!shift.assigned) return;
      var prev = lockedShift_(current, shift.id);
      if (prev) shift.tasks = prev.tasks;
      (shift.tasks || []).forEach(function (task) { task.locked = true; });
    });
    next.pins = current.pins || {};
    writeOps_(next);
    return { ok: true, data: next };
  }
  current.progress = current.progress || {};
  Object.keys(incoming.progress || {}).forEach(function (key) {
    if (key.indexOf(user.email) === 0) current.progress[key] = incoming.progress[key];
  });
  function mergeOwn(listName, pred) {
    var kept = (current[listName] || []).filter(function (row) { return !pred(row); });
    var mine = (incoming[listName] || []).filter(pred);
    current[listName] = kept.concat(mine);
  }
  mergeOwn('sales', function (row) { return row.cashier === user.name; });
  mergeOwn('orders', function (row) { return row.cashier === user.name; });
  mergeOwn('tickets', function (row) { return row.email === user.email; });
  mergeOwn('onboarding', function (row) { return row.email === user.email; });
  writeOps_(current);
  return { ok: true, data: publicOps_(user, current) };
}
function opsSetPin_(user, email, pin) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can set a staff PIN.' };
  var person = personByEmail_(email);
  if (!person || !hourlyRole(person.role)) return { ok: false, error: 'Set PINs for active cashiers and Store Support & Stocking staff only.' };
  if (!/^\d{4,8}$/.test(String(pin || ''))) return { ok: false, error: 'Use a PIN of 4 to 8 digits.' };
  var data = readOps_();
  data.pins = data.pins || {};
  var salt = Utilities.getUuid();
  data.pins[emailKey(email)] = { salt: salt, hash: sha256Hex_(passwordMaterial(salt, pin)), failed: 0, lockedUntil: '' };
  writeOps_(data);
  return { ok: true };
}
function loginPin_(email, pin) {
  var person = personByEmail_(email);
  if (!person) return { ok: false, error: 'That email is not on the active Varsa Group roster.' };
  if (person.role === 'manager' || person.role === 'admin') return { ok: false, error: 'Managers and owners sign in with a password.' };
  if (!hourlyRole(person.role)) return { ok: false, error: 'This account signs in with a password.' };
  var data = readOps_();
  data.pins = data.pins || {};
  var row = data.pins[emailKey(email)];
  if (!row) return { ok: false, error: 'No PIN is set yet. Sign in with your password, or ask a manager to set your PIN.' };
  if (row.lockedUntil && new Date(row.lockedUntil).getTime() > Date.now()) return { ok: false, error: 'Too many tries. Wait a few minutes and try again.' };
  if (!sameHex_(sha256Hex_(passwordMaterial(row.salt, pin)), row.hash)) {
    row.failed = (row.failed || 0) + 1;
    if (row.failed >= 5) row.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    writeOps_(data);
    return { ok: false, error: 'That PIN does not match. Try again.' };
  }
  row.failed = 0;
  row.lockedUntil = '';
  writeOps_(data);
  return publicBundle_(person, issueToken_(person.email));
}
var PAY_STUBS_FOLDER_ID = '1pyDqCV6ZeJXVn-OyqU8AR32jAuImqyDe';
var MAX_DOC_BYTES = 10 * 1024 * 1024;
function docsFolderFromRow_(row, map) {
  var keys = ['DocsFolderId', 'Documents Folder', 'Documents Folder ID'];
  var i;
  for (i = 0; i < keys.length; i++) {
    if (map[keys[i]] != null) {
      var value = String(row[map[keys[i]]] || '').trim();
      if (value) return value;
    }
  }
  return '';
}
function scriptProp_(name) {
  try { return String(PropertiesService.getScriptProperties().getProperty(name) || '').trim(); } catch (e) { return ''; }
}
function payStubsFolderId_() {
  return scriptProp_('PAY_STUBS_FOLDER_ID') || PAY_STUBS_FOLDER_ID;
}
function employeeDocsRootId_() {
  return scriptProp_('EMPLOYEE_DOCS_FOLDER_ID');
}
// Personal employee documents are not kept in one folder per person in Drive.
// I-9 forms are flat files named I-9_Last_First.pdf in I-9 Forms > "Blank – to complete".
// Onboarding uploads (W-4, ID photos) are in "Varsa Group Onboarding" subfolders named
// "<date> <Last> <First> <code>". Offer letters are First_Last_Offer_Letter.pdf in 06 Hiring & HR.
var I9_DOCS_FOLDER_ID = '1c5uoI-eNCCd_B35GXzokGcFn6x3inxeI';
var ONBOARDING_FOLDER_ID = '1Pj0sQJfl1fAHEbLBIGrZTWUbZEV7YBbZ';
var HIRING_FOLDER_ID = '1bzF9UINBxpwBctHL-BEPOBFBC67lYxPl';
function personalDocFolderIds_() {
  var extra = scriptProp_('EMPLOYEE_PERSONAL_DOCS_FOLDER_IDS');
  if (extra) return extra.split(/[,\s]+/).filter(Boolean);
  return [I9_DOCS_FOLDER_ID, ONBOARDING_FOLDER_ID, HIRING_FOLDER_ID];
}
function normalizeName_(value) {
  return String(value || '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}
function nameParts_(fullName) {
  var parts = normalizeName_(fullName).split(' ').filter(Boolean);
  if (parts.length < 2) return { first: parts[0] || '', last: '' };
  return { first: parts[0], last: parts[parts.length - 1] };
}
function fileBase_(fileName) {
  return String(fileName || '').replace(/\.[^.]+$/, '');
}
function nameTokens_(fileName) {
  return fileBase_(fileName).split(/[_\s-]+/).filter(Boolean).map(normalizeName_);
}
function paystubPeriod_(fileName, folderName) {
  var file = String(fileName || '');
  var folder = String(folderName || '');
  var dated = /^(\d{4}-\d{2}-\d{2})_to_(\d{4}-\d{2}-\d{2})_/i.exec(file);
  if (dated) return { start: dated[1], end: dated[2], label: dated[1] + ' to ' + dated[2] };
  var week = /Week\s+(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2})(?:\s+\(Paid\s+(\d{4}-\d{2}-\d{2})\))?/i.exec(folder);
  if (week) {
    return { start: week[1], end: week[2], paid: week[3] || '', label: week[1] + ' to ' + week[2] + (week[3] ? ' · Paid ' + week[3] : '') };
  }
  return { start: '', end: '', label: folder || fileBase_(file) };
}
function paystubMatches_(fileName, fullName) {
  var person = nameParts_(fullName);
  if (!person.first || !person.last) return false;
  var base = fileBase_(fileName);
  var dated = /^\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}_Paystub_([^_]+)_([^_.]+)$/i.exec(base);
  if (dated) return normalizeName_(dated[1]) === person.last && normalizeName_(dated[2]) === person.first;
  var parts = nameTokens_(fileName);
  if (parts.length < 2) return false;
  return parts[0] === person.last && parts[1] === person.first;
}
function folderMatchesEmployee_(folderName, person) {
  var folder = normalizeName_(folderName);
  var full = normalizeName_(person && person.name);
  var empId = normalizeName_(person && person.empId);
  if (!folder) return false;
  if (full && folder === full) return true;
  if (empId && folder === empId) return true;
  return false;
}
// Folder named with the employee's first and last name plus other words,
// e.g. "2026-12-24 Rich Calvin 0bddc5a9". Test folders never match.
function folderBelongsToEmployee_(folderName, person) {
  if (folderMatchesEmployee_(folderName, person)) return true;
  var raw = String(folderName || '');
  if (/\btest\b/i.test(raw)) return false;
  var who = nameParts_(person && person.name);
  if (!who.first || !who.last || who.first === who.last) return false;
  var parts = normalizeName_(raw).split(' ').filter(Boolean);
  return parts.indexOf(who.first) >= 0 && parts.indexOf(who.last) >= 0;
}
// A personal document file whose name carries the employee's name as Last_First or First_Last,
// e.g. I-9_Chapman_Natalie.pdf, Calvin_Rich_W-4_2026_and_2027_Signed.pdf.
function personalDocMatches_(fileName, fullName) {
  var who = nameParts_(fullName);
  if (!who.first || !who.last) return false;
  var parts = nameTokens_(fileName);
  var i;
  for (i = 0; i + 1 < parts.length; i++) {
    if (parts[i] === who.last && parts[i + 1] === who.first) return true;
    if (who.first !== who.last && parts[i] === who.first && parts[i + 1] === who.last) return true;
  }
  return false;
}
// Walk a shared folder. Files inside a subfolder that belongs to this employee are all theirs.
// Other files are included only when the file name itself carries this employee's name.
function collectPersonalDocs_(folder, user, insideOwnFolder, add, documents) {
  var files = folder.getFiles();
  while (files.hasNext()) {
    var file = files.next();
    var name = file.getName();
    if (/^\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}_Paystub_/i.test(name)) continue;
    if (insideOwnFolder || personalDocMatches_(name, user.name)) {
      add(documents, publicDoc_(file, { kind: 'document', label: name }));
    }
  }
  var subs = folder.getFolders();
  while (subs.hasNext()) {
    var sub = subs.next();
    var own = insideOwnFolder || folderBelongsToEmployee_(sub.getName(), user);
    collectPersonalDocs_(sub, user, own, add, documents);
  }
}
function publicDoc_(file, extra) {
  var item = {
    id: file.getId(),
    fileName: file.getName(),
    mimeType: file.getMimeType() || 'application/octet-stream',
    size: file.getSize()
  };
  if (extra) Object.keys(extra).forEach(function (k) { item[k] = extra[k]; });
  return item;
}
function listFolderFiles_(folder, visit) {
  var files = folder.getFiles();
  while (files.hasNext()) visit(files.next(), folder.getName());
  var folders = folder.getFolders();
  while (folders.hasNext()) listFolderFiles_(folders.next(), visit);
}
function allowedDocs_(user) {
  var payStubs = [];
  var documents = [];
  var seen = {};
  function add(list, item) {
    if (!item || !item.id || seen[item.id]) return;
    seen[item.id] = 1;
    list.push(item);
  }
  function collectStubs_(folderId) {
    var stubRoot = DriveApp.getFolderById(folderId);
    listFolderFiles_(stubRoot, function (file, folderName) {
      if (!paystubMatches_(file.getName(), user.name)) return;
      var period = paystubPeriod_(file.getName(), folderName);
      add(payStubs, publicDoc_(file, { kind: 'paystub', label: period.label, start: period.start, end: period.end, paid: period.paid || '' }));
    });
  }
  var stubFolderId = payStubsFolderId_();
  try {
    collectStubs_(stubFolderId);
  } catch (e) {
    console.error('allowedDocs_ pay stubs folder ' + stubFolderId + ': ' + (e && e.message ? e.message : e));
  }
  // If a script property points somewhere that fails or holds none of this person's stubs,
  // still read the known Pay Stubs folder.
  if (!payStubs.length && stubFolderId !== PAY_STUBS_FOLDER_ID) {
    try { collectStubs_(PAY_STUBS_FOLDER_ID); } catch (e0) {
      console.error('allowedDocs_ fallback Pay Stubs folder ' + PAY_STUBS_FOLDER_ID + ': ' + (e0 && e0.message ? e0.message : e0));
    }
  }
  var folderIds = [];
  if (user.docsFolderId) folderIds.push(user.docsFolderId);
  var rootId = employeeDocsRootId_();
  if (rootId) {
    try {
      var root = DriveApp.getFolderById(rootId);
      var subs = root.getFolders();
      while (subs.hasNext()) {
        var sub = subs.next();
        if (folderMatchesEmployee_(sub.getName(), user)) folderIds.push(sub.getId());
      }
    } catch (e2) {
      console.error('allowedDocs_ employee docs root ' + rootId + ': ' + (e2 && e2.message ? e2.message : e2));
    }
  }
  folderIds.forEach(function (id) {
    try {
      listFolderFiles_(DriveApp.getFolderById(id), function (file) {
        add(documents, publicDoc_(file, { kind: 'document', label: file.getName() }));
      });
    } catch (e3) {
      console.error('allowedDocs_ employee docs folder ' + id + ': ' + (e3 && e3.message ? e3.message : e3));
    }
  });
  personalDocFolderIds_().forEach(function (id) {
    if (!id || folderIds.indexOf(id) >= 0) return;
    try {
      collectPersonalDocs_(DriveApp.getFolderById(id), user, false, add, documents);
    } catch (e4) {
      console.error('allowedDocs_ personal docs folder ' + id + ': ' + (e4 && e4.message ? e4.message : e4));
    }
  });
  payStubs.sort(function (a, b) {
    var ae = a.end || a.start || '';
    var be = b.end || b.start || '';
    if (ae !== be) return ae < be ? 1 : -1;
    return String(a.fileName || '') < String(b.fileName || '') ? -1 : 1;
  });
  return { payStubs: payStubs, documents: documents, all: payStubs.concat(documents) };
}
function listMyDocuments_(user) {
  var allowed = allowedDocs_(user);
  return { ok: true, payStubs: allowed.payStubs, documents: allowed.documents };
}
function canDownload_(allowed, fileId, size) {
  var id = String(fileId || '');
  var i, file = null;
  for (i = 0; i < (allowed || []).length; i++) if (String(allowed[i].id) === id) file = allowed[i];
  if (!file) return { ok: false, unauthorized: true, code: 403, error: 'That document is not available for this sign-in.' };
  if (size != null && Number(size) > MAX_DOC_BYTES) return { ok: false, error: 'That file is too large to open here.' };
  return { ok: true, file: file };
}
function downloadMyDocument_(user, fileId) {
  var allowed = allowedDocs_(user).all;
  var check = canDownload_(allowed, fileId);
  if (!check.ok) return check;
  var file;
  try { file = DriveApp.getFileById(String(fileId)); } catch (e) {
    return { ok: false, unauthorized: true, code: 403, error: 'That document is not available for this sign-in.' };
  }
  var again = canDownload_(allowed, file.getId(), file.getSize());
  if (!again.ok) return again;
  var blob = file.getBlob();
  return {
    ok: true,
    fileId: file.getId(),
    fileName: file.getName(),
    mimeType: file.getMimeType() || blob.getContentType() || 'application/octet-stream',
    base64: Utilities.base64Encode(blob.getBytes())
  };
}
function supportFolder_() {
  var id = scriptProp_('SUPPORT_PHOTOS_FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  var folders = DriveApp.getFoldersByName('Varsa Group Store Support Photos');
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder('Varsa Group Store Support Photos');
}
function supportStoreName_(store) {
  var s = String(store || '');
  if (/outrun/i.test(s)) return 'Thomasville Outrun';
  if (/chevron/i.test(s)) return 'Thomasville Chevron';
  return '';
}
function cellSafe_(value, label) {
  var s = String(value == null ? '' : value);
  if (s.length > MAX_SHEET_CELL) throw new Error((label || 'Checklist data') + ' is too large for one sheet cell. Photos must stay in Drive.');
  if (/data:image\//i.test(s)) throw new Error('Photo files must be saved to Drive, not inside a sheet cell.');
  return s;
}
function supportPhoto_(user, payload) {
  if (!(user.role === 'support' || canOpenManager_(user))) return { ok: false, error: 'Only Store Support & Stocking staff can upload checklist photos.' };
  var match = String((payload && payload.dataUrl) || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/);
  if (!match) return { ok: false, error: 'Upload a compressed JPEG photo.' };
  var bytes = Utilities.base64Decode(match[1]);
  if (bytes.length > 450000) return { ok: false, error: 'That photo is too large. Take it again.' };
  var store = supportStoreName_(payload.store) || 'Store';
  var name = [payload.date || nowLocal_().slice(0, 10), store, user.name, payload.taskId || 'task', payload.side || 'photo', Date.now()].join('_').replace(/[^\w.\-]+/g, '_') + '.jpg';
  var file = supportFolder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
  return { ok: true, id: file.getId(), name: file.getName() };
}
function supportPhotoGet_(user, fileId) {
  var id = String(fileId || '');
  if (!id) return { ok: false, error: 'Photo not found.' };
  var reports = supportReports_();
  var allowed = canOpenManager_(user);
  var i, j, photos, sides, list;
  if (!allowed) {
    for (i = 0; i < reports.length; i++) {
      if (emailKey(reports[i].email) !== emailKey(user.email)) continue;
      photos = reports[i].photos || {};
      for (var taskId in photos) {
        sides = photos[taskId] || {};
        list = (sides.before || []).concat(sides.after || []);
        for (j = 0; j < list.length; j++) if (String(list[j].id) === id) allowed = true;
      }
    }
    supportRepairs_().forEach(function (item) {
      if (item.photo && String(item.photo.id) === id && (canOpenManager_(user) || emailKey(item.email) === emailKey(user.email) || user.role === 'support')) allowed = true;
    });
  }
  if (!allowed) return { ok: false, unauthorized: true, code: 403, error: 'That photo is not available for this sign-in.' };
  var file;
  try { file = DriveApp.getFileById(id); } catch (e) {
    return { ok: false, error: 'Photo not found.' };
  }
  var blob = file.getBlob();
  return {
    ok: true,
    fileId: file.getId(),
    mimeType: file.getMimeType() || 'image/jpeg',
    base64: Utilities.base64Encode(blob.getBytes())
  };
}
function ensureSupportChecklistHeaders_() {
  var sh = ensureTab_('Support_Checklists', SUPPORT_CHECKLIST_HEADERS);
  var lastCol = Math.max(sh.getLastColumn(), 1);
  if (lastCol < SUPPORT_CHECKLIST_HEADERS.length) {
    sh.getRange(1, 1, 1, SUPPORT_CHECKLIST_HEADERS.length).setValues([SUPPORT_CHECKLIST_HEADERS]).setFontWeight('bold');
  }
  return sh;
}
function supportReports_() {
  ensureSupportChecklistHeaders_();
  return readObjects_('Support_Checklists', SUPPORT_CHECKLIST_HEADERS).map(function (r) {
    var tasks = [];
    var photos = {};
    try { tasks = JSON.parse(untext_(r['Tasks JSON']) || '[]'); } catch (e) { tasks = []; }
    try { photos = JSON.parse(untext_(r['Photos JSON']) || '{}'); } catch (e2) { photos = {}; }
    return {
      id: untext_(r.Id),
      store: untext_(r.Store),
      date: cellDate_(r['Shift Date']) || untext_(r['Shift Date']),
      email: untext_(r.Email),
      name: untext_(r.Name),
      role: untext_(r.Role) || SUPPORT_ROLE_LABEL,
      done: Number(r.Done) || 0,
      total: Number(r.Total) || 0,
      pct: (Number(r.Total) || 0) ? Math.round((Number(r.Done) || 0) * 100 / (Number(r.Total) || 0)) : 0,
      notes: untext_(r.Notes),
      weeklyTask: untext_(r['Weekly Task']),
      tasks: tasks,
      photos: photos,
      submittedAt: untext_(r['Submitted At'])
    };
  });
}
function writeSupportReports_(rows) {
  ensureSupportChecklistHeaders_();
  writeObjects_('Support_Checklists', SUPPORT_CHECKLIST_HEADERS, rows.map(function (r) {
    return [
      text_(r.id), text_(r.store), text_(r.date), text_(r.email), text_(r.name), text_(r.role),
      r.done || 0, r.total || 0, cellSafe_(r.notes || '', 'Shift notes'),
      cellSafe_(JSON.stringify(r.tasks || []), 'Checklist tasks'),
      cellSafe_(JSON.stringify(r.photos || {}), 'Checklist photos'),
      text_(r.submittedAt),
      cellSafe_(r.weeklyTask || '', 'Weekly assigned task')
    ];
  }));
}
function supportSubmit_(user, report) {
  if (user.role !== 'support') return { ok: false, error: 'Only Store Support & Stocking staff can submit a shift checklist.' };
  report = report || {};
  var store = supportStoreName_(report.store);
  var date = String(report.date || '').slice(0, 10);
  if (!store) return { ok: false, error: 'Choose Thomasville Chevron or Thomasville Outrun.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Choose the shift date.' };
  var photos = report.photos || {};
  var packed = JSON.stringify(photos);
  if (/data:image\//i.test(packed)) return { ok: false, error: 'Photo files must be saved to Drive, not inside the checklist.' };
  var tasks = (report.tasks || []).map(function (t) {
    return {
      id: t.id,
      title: t.title,
      section: t.section,
      done: !!t.done,
      note: String(t.note || '').slice(0, 500),
      completedAt: t.completedAt || '',
      weekly: !!t.weekly,
      confirm: t.confirm || '',
      confirmed: !!t.confirmed
    };
  });
  var i, photoRow;
  for (i = 0; i < tasks.length; i++) {
    if (!tasks[i].done) return { ok: false, error: (tasks[i].title || 'A task') + ' is still open.' };
    photoRow = photos[tasks[i].id] || {};
    if (!(photoRow.before && photoRow.before.length)) return { ok: false, error: (tasks[i].title || 'A task') + ' needs a Before photo.' };
    if (!(photoRow.after && photoRow.after.length)) return { ok: false, error: (tasks[i].title || 'A task') + ' needs an After photo.' };
    if (tasks[i].confirm && !tasks[i].confirmed) return { ok: false, error: 'Confirm the wet-floor sign before submitting.' };
  }
  var done = tasks.filter(function (t) { return t.done; }).length;
  var row = {
    id: report.id || ('sup-' + Utilities.getUuid()),
    store: store,
    date: date,
    email: user.email,
    name: user.name,
    role: SUPPORT_ROLE_LABEL,
    done: done,
    total: tasks.length,
    pct: tasks.length ? Math.round(done * 100 / tasks.length) : 0,
    notes: String(report.notes || '').slice(0, 2000),
    weeklyTask: String(report.weeklyTask || '').slice(0, 500),
    tasks: tasks,
    photos: photos,
    submittedAt: nowLocal_()
  };
  var rows = supportReports_().filter(function (r) {
    return !(emailKey(r.email) === emailKey(user.email) && r.date === date && r.store === store);
  });
  rows.push(row);
  writeSupportReports_(rows);
  return { ok: true, report: row };
}
function expenseFolder_() {
  var id = scriptProp_('CASHIER_EXPENSE_RECEIPTS_FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  var folders = DriveApp.getFoldersByName('Varsa Group Cashier Expense Receipts');
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder('Varsa Group Cashier Expense Receipts');
}
function expenseStoreName_(store) {
  var s = String(store || '');
  if (/outrun/i.test(s)) return 'Thomasville Outrun';
  if (/chevron/i.test(s)) return 'Thomasville Chevron';
  return '';
}
function expenseAmount_(value) {
  var n = Number(value);
  if (!isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}
function expenseRows_() {
  return readObjects_('Cashier_Expenses', CASHIER_EXPENSE_HEADERS).map(function (r) {
    return {
      id: untext_(r.Id),
      store: expenseStoreName_(untext_(r.Store)) || untext_(r.Store),
      date: cellDate_(r['Purchase Date']) || untext_(r['Purchase Date']),
      amount: expenseAmount_(r.Amount),
      vendor: untext_(r.Vendor),
      details: untext_(r.Details),
      email: untext_(r.Email),
      name: untext_(r.Name),
      role: untext_(r.Role),
      receiptId: untext_(r['Receipt File Id']),
      receiptName: untext_(r['Receipt File Name']),
      status: untext_(r.Status) || 'Pending',
      managerNote: untext_(r['Manager Note']),
      submittedAt: untext_(r['Submitted At']),
      updatedAt: untext_(r['Updated At']),
      updatedBy: untext_(r['Updated By'])
    };
  });
}
function writeExpenseRows_(rows) {
  writeObjects_('Cashier_Expenses', CASHIER_EXPENSE_HEADERS, rows.map(function (r) {
    return [
      text_(r.id), text_(r.store), text_(r.date), r.amount || 0, text_(r.vendor),
      cellSafe_(r.details || '', 'Expense details'), text_(r.email), text_(r.name), text_(r.role),
      text_(r.receiptId), text_(r.receiptName), text_(r.status || 'Pending'),
      cellSafe_(r.managerNote || '', 'Manager note'), text_(r.submittedAt), text_(r.updatedAt), text_(r.updatedBy)
    ];
  }));
}
function expensePhoto_(user, payload) {
  if (!user) return { ok: false, error: 'Sign in again.' };
  var match = String((payload && payload.dataUrl) || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/);
  if (!match) return { ok: false, error: 'Upload a compressed JPEG photo of the receipt.' };
  var bytes = Utilities.base64Decode(match[1]);
  if (bytes.length > 450000) return { ok: false, error: 'That receipt photo is too large. Take it again.' };
  var store = expenseStoreName_(payload.store) || 'Store';
  var name = [payload.date || nowLocal_().slice(0, 10), store, user.name, 'receipt', Date.now()].join('_').replace(/[^\w.\-]+/g, '_') + '.jpg';
  var file = expenseFolder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
  return { ok: true, id: file.getId(), name: file.getName() };
}
function expensePhotoGet_(user, fileId) {
  var id = String(fileId || '');
  if (!id) return { ok: false, error: 'Receipt photo not found.' };
  var allowed = canOpenManager_(user);
  if (!allowed) {
    expenseRows_().forEach(function (row) {
      if (emailKey(row.email) === emailKey(user.email) && String(row.receiptId) === id) allowed = true;
    });
  }
  if (!allowed) return { ok: false, unauthorized: true, code: 403, error: 'That receipt photo is not available for this sign-in.' };
  var file;
  try { file = DriveApp.getFileById(id); } catch (e) {
    return { ok: false, error: 'Receipt photo not found.' };
  }
  var blob = file.getBlob();
  return {
    ok: true,
    fileId: file.getId(),
    mimeType: file.getMimeType() || 'image/jpeg',
    base64: Utilities.base64Encode(blob.getBytes())
  };
}
function expenseSubmit_(user, payload) {
  payload = payload || {};
  var store = expenseStoreName_(payload.store);
  var date = String(payload.date || '').slice(0, 10);
  var amount = expenseAmount_(payload.amount);
  var vendor = String(payload.vendor || '').trim().slice(0, 120);
  var details = String(payload.details || '').trim().slice(0, 2000);
  var receiptId = String(payload.receiptId || '').trim();
  if (!store) return { ok: false, error: 'Choose Thomasville Chevron or Thomasville Outrun.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Choose the purchase date.' };
  if (!(amount > 0)) return { ok: false, error: 'Enter a purchase amount greater than $0.' };
  if (!vendor) return { ok: false, error: 'Enter where the purchase was made.' };
  if (!details) return { ok: false, error: 'Describe what was bought and why.' };
  if (!receiptId) return { ok: false, error: 'Add a photo of the receipt.' };
  var now = nowLocal_();
  var row = {
    id: 'exp-' + Utilities.getUuid(),
    store: store,
    date: date,
    amount: amount,
    vendor: vendor,
    details: details,
    email: user.email,
    name: user.name,
    role: user.role || 'cashier',
    receiptId: receiptId,
    receiptName: String(payload.receiptName || 'receipt.jpg').slice(0, 180),
    status: 'Pending',
    managerNote: '',
    submittedAt: now,
    updatedAt: now,
    updatedBy: ''
  };
  var rows = expenseRows_();
  rows.push(row);
  writeExpenseRows_(rows);
  return { ok: true, expense: row };
}
function expenseList_(user, payload) {
  payload = payload || {};
  var store = expenseStoreName_(payload.store);
  var status = String(payload.status || '');
  var mine = payload.mine === true || payload.mine === 'true' || !canOpenManager_(user);
  var rows = expenseRows_().filter(function (r) {
    if (mine && emailKey(r.email) !== emailKey(user.email)) return false;
    if (store && r.store !== store) return false;
    if (status && r.status !== status) return false;
    return true;
  });
  rows.sort(function (a, b) { return String(b.submittedAt || '') < String(a.submittedAt || '') ? -1 : 1; });
  return { ok: true, expenses: rows };
}
function expenseUpdate_(user, payload) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a store manager or owner can update a reimbursement.' };
  payload = payload || {};
  var id = String(payload.id || '');
  var status = String(payload.status || '');
  if (!id) return { ok: false, error: 'Choose an expense to update.' };
  if (CASHIER_EXPENSE_STATUSES.indexOf(status) === -1) return { ok: false, error: 'Choose Pending, Approved, or Reimbursed.' };
  var found = null;
  var rows = expenseRows_().map(function (row) {
    if (row.id !== id) return row;
    found = row;
    row.status = status;
    row.managerNote = String(payload.note || '').slice(0, 500);
    row.updatedAt = nowLocal_();
    row.updatedBy = user.name;
    return row;
  });
  if (!found) return { ok: false, error: 'That expense was not found.' };
  writeExpenseRows_(rows);
  return { ok: true, expense: found };
}
function cashierFolder_() {
  var id = scriptProp_('CASHIER_PHOTOS_FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  var folders = DriveApp.getFoldersByName('Varsa Group Cashier Checklist Photos');
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder('Varsa Group Cashier Checklist Photos');
}
function cashierPhotoName_(clientPhotoId) {
  return String(clientPhotoId || 'photo').replace(/[^\w.\-]+/g, '_') + '.jpg';
}
function cashierPhoto_(user, payload) {
  if (!(user.role === 'cashier' || canOpenManager_(user))) return { ok: false, error: 'Only cashiers can upload daily checklist photos.' };
  var match = String((payload && payload.dataUrl) || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/);
  if (!match) return { ok: false, error: 'Upload a compressed JPEG photo.' };
  var bytes = Utilities.base64Decode(match[1]);
  if (bytes.length > 450000) return { ok: false, error: 'That photo is too large. Take it again.' };
  var folder = cashierFolder_();
  var name = cashierPhotoName_(payload.clientPhotoId || [payload.date, payload.taskId, payload.side, user.email].join('_'));
  var existing = folder.getFilesByName(name);
  if (existing.hasNext()) {
    var found = existing.next();
    return { ok: true, id: found.getId(), name: found.getName(), reused: true };
  }
  var file = folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
  file.setDescription(emailKey(user.email));
  return { ok: true, id: file.getId(), name: file.getName() };
}
function cashierReports_() {
  return readObjects_('Cashier_Checklists', CASHIER_CHECKLIST_HEADERS).map(function (r) {
    var tasks = [];
    try { tasks = JSON.parse(untext_(r['Tasks JSON']) || '[]'); } catch (e) { tasks = []; }
    return {
      id: untext_(r.Id),
      store: untext_(r.Store),
      date: cellDate_(r['Shift Date']) || untext_(r['Shift Date']),
      email: untext_(r.Email),
      name: untext_(r.Name),
      done: Number(r.Done) || 0,
      total: Number(r.Total) || 0,
      notes: untext_(r.Notes),
      tasks: tasks,
      updatedAt: untext_(r['Updated At'])
    };
  });
}
function writeCashierReports_(rows) {
  writeObjects_('Cashier_Checklists', CASHIER_CHECKLIST_HEADERS, rows.map(function (r) {
    return [
      text_(r.id), text_(r.store), text_(r.date), text_(r.email), text_(r.name),
      r.done || 0, r.total || 0, cellSafe_(r.notes || '', 'Checklist notes'),
      cellSafe_(JSON.stringify(r.tasks || []), 'Checklist tasks'),
      text_(r.updatedAt)
    ];
  }));
}
function cashierPhotoGet_(user, fileId) {
  var id = String(fileId || '');
  if (!id) return { ok: false, error: 'Photo not found.' };
  var allowed = canOpenManager_(user);
  var reports = cashierReports_();
  var i, j, tasks, photos;
  if (!allowed) {
    for (i = 0; i < reports.length; i++) {
      if (emailKey(reports[i].email) !== emailKey(user.email)) continue;
      tasks = reports[i].tasks || [];
      for (j = 0; j < tasks.length; j++) {
        photos = tasks[j].photos || {};
        if ((photos.before && String(photos.before.id) === id) || (photos.after && String(photos.after.id) === id)) allowed = true;
      }
    }
  }
  var file;
  try { file = DriveApp.getFileById(id); } catch (e) {
    return { ok: false, error: 'Photo not found.' };
  }
  if (!allowed && emailKey(file.getDescription() || '') === emailKey(user.email)) allowed = true;
  if (!allowed) return { ok: false, unauthorized: true, code: 403, error: 'That photo is not available for this sign-in.' };
  var blob = file.getBlob();
  return {
    ok: true,
    fileId: file.getId(),
    mimeType: file.getMimeType() || 'image/jpeg',
    base64: Utilities.base64Encode(blob.getBytes())
  };
}
function cashierSync_(user, report) {
  if (!(user.role === 'cashier' || canOpenManager_(user))) return { ok: false, error: 'Only cashiers can sync a daily checklist.' };
  report = report || {};
  var store = supportStoreName_(report.store);
  var date = String(report.date || '').slice(0, 10);
  if (!store) return { ok: false, error: 'Choose Thomasville Chevron or Thomasville Outrun.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Choose the shift date.' };
  var tasks = (report.tasks || []).map(function (t) {
    var photos = t.photos || {};
    var packed = JSON.stringify(photos);
    if (/data:image\//i.test(packed)) photos = {};
    return {
      id: t.id,
      title: t.title,
      section: t.section,
      done: !!t.done,
      notes: String(t.notes || '').slice(0, 500),
      photos: {
        before: photos.before && photos.before.id ? { id: photos.before.id } : null,
        after: photos.after && photos.after.id ? { id: photos.after.id } : null
      }
    };
  });
  if ((report.tasks || []).some(function (t) { return /data:image\//i.test(JSON.stringify((t && t.photos) || {})); })) {
    return { ok: false, error: 'Photo files must be saved to Drive, not inside the checklist.' };
  }
  var row = {
    id: report.id || [emailKey(user.email), date, store].join('|'),
    store: store,
    date: date,
    email: user.email,
    name: user.name,
    done: tasks.filter(function (t) { return t.done; }).length,
    total: tasks.length,
    notes: String(report.notes || '').slice(0, 2000),
    tasks: tasks,
    updatedAt: nowLocal_()
  };
  var rows = cashierReports_().filter(function (r) {
    return !(emailKey(r.email) === emailKey(user.email) && r.date === date && r.store === store);
  });
  rows.push(row);
  writeCashierReports_(rows);
  return { ok: true, report: row };
}
function cashierList_(user, payload) {
  payload = payload || {};
  var store = supportStoreName_(payload.store);
  var date = String(payload.date || '').slice(0, 10);
  var rows = cashierReports_().filter(function (r) {
    if (!canOpenManager_(user) && emailKey(r.email) !== emailKey(user.email)) return false;
    if (store && r.store !== store) return false;
    if (date && r.date !== date) return false;
    return true;
  });
  rows.sort(function (a, b) { return String(b.updatedAt || '') < String(a.updatedAt || '') ? -1 : 1; });
  return { ok: true, reports: rows };
}
function supportList_(user, payload) {
  payload = payload || {};
  var store = supportStoreName_(payload.store);
  var date = String(payload.date || '').slice(0, 10);
  var rows = supportReports_().filter(function (r) {
    if (!canOpenManager_(user) && emailKey(r.email) !== emailKey(user.email)) return false;
    if (store && r.store !== store) return false;
    if (date && r.date !== date) return false;
    return true;
  });
  rows.sort(function (a, b) { return String(b.submittedAt || '') < String(a.submittedAt || '') ? -1 : 1; });
  return { ok: true, reports: rows };
}
function supportRepairs_() {
  return readObjects_('Support_Repairs', SUPPORT_REPAIR_HEADERS).map(function (r) {
    var photo = null;
    try { photo = JSON.parse(untext_(r['Photo JSON']) || 'null'); } catch (e) { photo = null; }
    return {
      id: untext_(r.Id),
      store: untext_(r.Store),
      email: untext_(r.Email),
      name: untext_(r.Name),
      text: untext_(r.Text),
      photo: photo,
      status: untext_(r.Status) === 'resolved' ? 'resolved' : 'open',
      createdAt: untext_(r['Created At']),
      updatedAt: untext_(r['Updated At'])
    };
  });
}
function writeSupportRepairs_(rows) {
  writeObjects_('Support_Repairs', SUPPORT_REPAIR_HEADERS, rows.map(function (r) {
    return [
      text_(r.id), text_(r.store), text_(r.email), text_(r.name), cellSafe_(r.text || '', 'Repair text'),
      cellSafe_(JSON.stringify(r.photo || null), 'Repair photo'), text_(r.status), text_(r.createdAt), text_(r.updatedAt)
    ];
  }));
}
function supportRepairList_(user, payload) {
  payload = payload || {};
  if (!(user.role === 'support' || canOpenManager_(user))) return { ok: false, error: 'Needs repair is for Store Support and managers.' };
  var store = supportStoreName_(payload.store);
  var status = String(payload.status || '');
  var rows = supportRepairs_().filter(function (r) {
    if (store && r.store !== store) return false;
    if (status && r.status !== status) return false;
    return true;
  });
  rows.sort(function (a, b) { return String(b.updatedAt || '') < String(a.updatedAt || '') ? -1 : 1; });
  return { ok: true, repairs: rows };
}
function supportRepairSave_(user, repair) {
  if (!(user.role === 'support' || canOpenManager_(user))) return { ok: false, error: 'Needs repair is for Store Support and managers.' };
  repair = repair || {};
  var store = supportStoreName_(repair.store);
  var text = String(repair.text || '').trim().slice(0, 1000);
  if (!store) return { ok: false, error: 'Choose Thomasville Chevron or Thomasville Outrun.' };
  if (!text) return { ok: false, error: 'Describe the repair.' };
  var photo = repair.photo && repair.photo.id ? { id: String(repair.photo.id), name: String(repair.photo.name || '') } : null;
  if (photo && /data:image\//i.test(JSON.stringify(photo))) return { ok: false, error: 'Photo files must be saved to Drive, not inside the repair list.' };
  var rows = supportRepairs_();
  var id = String(repair.id || ('repair-' + Utilities.getUuid()));
  var existing = null, i;
  for (i = 0; i < rows.length; i++) if (rows[i].id === id) existing = rows[i];
  var row = {
    id: id,
    store: store,
    email: existing ? existing.email : user.email,
    name: existing ? existing.name : user.name,
    text: text,
    photo: photo || (existing && existing.photo) || null,
    status: repair.status === 'resolved' ? 'resolved' : 'open',
    createdAt: existing ? existing.createdAt : nowLocal_(),
    updatedAt: nowLocal_()
  };
  rows = rows.filter(function (r) { return r.id !== id; });
  rows.push(row);
  writeSupportRepairs_(rows);
  return { ok: true, repair: row };
}
function supportSettingsRead_() {
  var pumpCounts = { 'Thomasville Chevron': 8, 'Thomasville Outrun': 4 };
  var weeklyTasks = {};
  readObjects_('Support_Settings', SUPPORT_SETTINGS_HEADERS).forEach(function (r) {
    var key = untext_(r.Key);
    var value = untext_(r.Value);
    if (key === 'pumpCounts') {
      try { pumpCounts = JSON.parse(value || '{}'); } catch (e) {}
    }
    if (key === 'weeklyTasks') {
      try { weeklyTasks = JSON.parse(value || '{}'); } catch (e2) { weeklyTasks = {}; }
    }
  });
  return { pumpCounts: pumpCounts, weeklyTasks: weeklyTasks };
}
function supportSettings_(user) {
  if (!(user.role === 'support' || canOpenManager_(user))) return { ok: false, error: 'Store Support settings are for Store Support and managers.' };
  return { ok: true, settings: supportSettingsRead_() };
}
function supportSettingsSave_(user, settings) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can change Store Support settings.' };
  settings = settings || {};
  var current = supportSettingsRead_();
  var pumpCounts = settings.pumpCounts || current.pumpCounts;
  var weeklyTasks = current.weeklyTasks || {};
  if (settings.weeklyTasks && typeof settings.weeklyTasks === 'object') {
    Object.keys(settings.weeklyTasks).forEach(function (week) {
      var text = String(settings.weeklyTasks[week] || '').trim().slice(0, 500);
      if (text) weeklyTasks[week] = text;
      else delete weeklyTasks[week];
    });
  }
  writeObjects_('Support_Settings', SUPPORT_SETTINGS_HEADERS, [
    [text_('pumpCounts'), cellSafe_(JSON.stringify(pumpCounts), 'Pump counts')],
    [text_('weeklyTasks'), cellSafe_(JSON.stringify(weeklyTasks), 'Weekly assigned tasks')]
  ]);
  return { ok: true, settings: supportSettingsRead_() };
}
function updateStoreName_(store) {
  var s = String(store || '').trim();
  if (!s || /^both$/i.test(s) || /both stores/i.test(s)) return 'Both';
  if (/outrun/i.test(s)) return 'Thomasville Outrun';
  if (/chevron/i.test(s)) return 'Thomasville Chevron';
  return '';
}
function updateStoreLabel_(store) {
  var name = updateStoreName_(store);
  if (name === 'Thomasville Chevron') return 'Chevron';
  if (name === 'Thomasville Outrun') return 'Outrun';
  return name || 'Both';
}
function todayCt_() {
  return nowLocal_().slice(0, 10);
}
function defaultUpdateExpiry_() {
  return addDays(todayCt_(), 7);
}
function updateExpired_(row) {
  var expires = String((row && row.expires) || '').slice(0, 10);
  return !!(expires && expires < todayCt_());
}
function updateRows_() {
  return readObjects_('Updates', UPDATE_HEADERS).map(function (r) {
    return {
      id: untext_(r.Id),
      created: untext_(r.Created),
      author: untext_(r.Author),
      title: untext_(r.Title),
      message: untext_(r.Message),
      store: updateStoreName_(untext_(r.Store)) || untext_(r.Store) || 'Both',
      expires: cellDate_(r.Expires) || untext_(r.Expires).slice(0, 10),
      archived: String(untext_(r.Archived)).toLowerCase() === 'true' || r.Archived === true
    };
  }).filter(function (r) { return r.id; });
}
function writeUpdateRows_(rows) {
  writeObjects_('Updates', UPDATE_HEADERS, (rows || []).map(function (r) {
    return [
      text_(r.id), text_(r.created), text_(r.author), text_(r.title),
      cellSafe_(r.message || '', 'Update message'), text_(r.store), text_(r.expires),
      text_(r.archived ? 'true' : 'false')
    ];
  }));
}
function updateReadRows_() {
  return readObjects_('Update_Reads', UPDATE_READ_HEADERS).map(function (r) {
    return {
      updateId: untext_(r['Update Id']),
      email: untext_(r.Email),
      empId: untext_(r['Emp Id']),
      name: untext_(r.Name),
      readAt: untext_(r['Read At'])
    };
  }).filter(function (r) { return r.updateId && r.email; });
}
function writeUpdateReadRows_(rows) {
  writeObjects_('Update_Reads', UPDATE_READ_HEADERS, (rows || []).map(function (r) {
    return [text_(r.updateId), text_(r.email), text_(r.empId), text_(r.name), text_(r.readAt)];
  }));
}
function updateVisibleTo_(row, user) {
  if (!row || row.archived || updateExpired_(row)) return false;
  var store = updateStoreName_(row.store) || 'Both';
  if (store === 'Both') return true;
  var empStore = supportStoreName_(user && user.store);
  return !!empStore && store === empStore;
}
function updateAudience_(store) {
  var target = updateStoreName_(store) || 'Both';
  return roster_().filter(function (p) {
    if (target === 'Both') return true;
    return supportStoreName_(p.store) === target;
  });
}
function readFor_(reads, updateId, email) {
  var key = emailKey(email), i;
  for (i = 0; i < (reads || []).length; i++) {
    if (reads[i].updateId === updateId && emailKey(reads[i].email) === key) return reads[i];
  }
  return null;
}
function publicUpdate_(row, user, reads) {
  var mine = readFor_(reads, row.id, user && user.email);
  return {
    id: row.id,
    created: row.created,
    author: row.author,
    title: row.title,
    message: row.message,
    store: row.store,
    storeLabel: updateStoreLabel_(row.store),
    expires: row.expires,
    archived: !!row.archived,
    expired: updateExpired_(row),
    read: !!mine,
    readAt: mine ? mine.readAt : ''
  };
}
function updatesList_(user) {
  var reads = updateReadRows_();
  var manager = canOpenManager_(user);
  var rows = updateRows_().filter(function (r) {
    if (r.archived) return false;
    if (manager) return true;
    return updateVisibleTo_(r, user);
  });
  rows.sort(function (a, b) { return String(b.created || '') < String(a.created || '') ? -1 : 1; });
  var updates = rows.map(function (row) {
    var item = publicUpdate_(row, user, reads);
    if (manager) {
      var audience = updateAudience_(row.store);
      var readCount = 0;
      audience.forEach(function (p) { if (readFor_(reads, row.id, p.email)) readCount++; });
      item.readCount = readCount;
      item.audienceCount = audience.length;
    }
    return item;
  });
  var unread = updates.filter(function (u) { return !u.read && !u.expired; }).length;
  return { ok: true, updates: updates, unread: unread, now: nowLocal_() };
}
function updateMarkRead_(user, payload) {
  payload = payload || {};
  var id = String(payload.id || payload.updateId || '').trim();
  if (!id) return { ok: false, error: 'Choose an update to mark as read.' };
  var row = null;
  updateRows_().forEach(function (r) { if (r.id === id) row = r; });
  if (!row || row.archived) return { ok: false, error: 'That update is no longer available.' };
  if (!canOpenManager_(user) && !updateVisibleTo_(row, user)) {
    return { ok: false, error: 'That update is not for your store.' };
  }
  var reads = updateReadRows_();
  var existing = readFor_(reads, id, user.email);
  if (existing) return { ok: true, update: publicUpdate_(row, user, reads), readAt: existing.readAt };
  var readAt = nowLocal_();
  reads.push({
    updateId: id,
    email: user.email,
    empId: user.empId || '',
    name: user.name || '',
    readAt: readAt
  });
  writeUpdateReadRows_(reads);
  return { ok: true, update: publicUpdate_(row, user, reads), readAt: readAt };
}
function updatePost_(user, payload) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can post an update.' };
  payload = payload || {};
  var title = String(payload.title || '').trim().slice(0, 120);
  var message = String(payload.message || '').trim().slice(0, 4000);
  var store = updateStoreName_(payload.store);
  var expires = String(payload.expires || '').slice(0, 10);
  if (!title) return { ok: false, error: 'Enter a title.' };
  if (!message) return { ok: false, error: 'Enter a message.' };
  if (!store) return { ok: false, error: 'Choose Both, Chevron, or Outrun.' };
  if (!expires) expires = defaultUpdateExpiry_();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expires)) return { ok: false, error: 'Choose an expiry date.' };
  var row = {
    id: 'upd-' + Utilities.getUuid(),
    created: nowLocal_(),
    author: user.name || user.email,
    title: title,
    message: message,
    store: store,
    expires: expires,
    archived: false
  };
  var rows = updateRows_();
  rows.push(row);
  writeUpdateRows_(rows);
  return { ok: true, update: publicUpdate_(row, user, updateReadRows_()) };
}
function updateArchive_(user, payload) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can archive an update.' };
  payload = payload || {};
  var id = String(payload.id || payload.updateId || '').trim();
  if (!id) return { ok: false, error: 'Choose an update to archive.' };
  var found = null;
  var remove = payload.delete === true || payload.delete === 'true' || payload.remove === true;
  var rows = updateRows_();
  if (remove) {
    var kept = rows.filter(function (r) {
      if (r.id === id) { found = r; return false; }
      return true;
    });
    if (!found) return { ok: false, error: 'That update was not found.' };
    writeUpdateRows_(kept);
    writeUpdateReadRows_(updateReadRows_().filter(function (r) { return r.updateId !== id; }));
    return { ok: true, deleted: true, id: id };
  }
  rows = rows.map(function (r) {
    if (r.id !== id) return r;
    found = r;
    r.archived = true;
    return r;
  });
  if (!found) return { ok: false, error: 'That update was not found.' };
  writeUpdateRows_(rows);
  return { ok: true, archived: true, id: id };
}
function updateReads_(user, payload) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can see who read an update.' };
  payload = payload || {};
  var id = String(payload.id || payload.updateId || '').trim();
  if (!id) return { ok: false, error: 'Choose an update.' };
  var row = null;
  updateRows_().forEach(function (r) { if (r.id === id) row = r; });
  if (!row) return { ok: false, error: 'That update was not found.' };
  var reads = updateReadRows_();
  var people = updateAudience_(row.store).map(function (p) {
    var mine = readFor_(reads, id, p.email);
    return {
      empId: p.empId || '',
      email: p.email,
      name: p.name,
      store: p.store || '',
      role: p.role,
      title: p.title || '',
      read: !!mine,
      readAt: mine ? mine.readAt : ''
    };
  });
  var readCount = people.filter(function (p) { return p.read; }).length;
  return {
    ok: true,
    update: publicUpdate_(row, user, reads),
    people: people,
    readCount: readCount,
    audienceCount: people.length,
    summary: readCount + ' of ' + people.length + ' read'
  };
}
function shiftMatchesUser_(shift, user) {
  if (!shift || !user) return false;
  var email = emailKey(user.email);
  var shiftEmail = emailKey(shift.email);
  if (email && shiftEmail) return shiftEmail === email;
  var name = String(user.name || '').trim().toLowerCase();
  var shiftName = String(shift.name || shift.employee || '').trim().toLowerCase();
  return !!(name && shiftName && name === shiftName);
}
function publicLiveShift_(s) {
  return {
    id: s.id || '',
    date: String(s.date || '').slice(0, 10),
    store: supportStoreName_(s.store) || String(s.store || ''),
    start: normTime(s.start) || String(s.start || ''),
    end: normTime(s.end) || String(s.end || ''),
    name: s.name || '',
    email: s.email || '',
    hours: s.hours == null ? '' : s.hours
  };
}
function sortLiveShifts_(live) {
  live.sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return String(a.start || '') < String(b.start || '') ? -1 : 1;
  });
  return live;
}
function myShiftsToday_(user) {
  var today = todayCt_();
  var tomorrow = addDays(today, 1);
  var live = (readOps_().shiftsLive || []).filter(function (s) {
    if (!shiftMatchesUser_(s, user)) return false;
    var date = String(s.date || '').slice(0, 10);
    return date === today || date === tomorrow;
  }).map(publicLiveShift_);
  return {
    ok: true,
    today: today,
    tomorrow: tomorrow,
    now: nowLocal_(),
    timezone: TZ,
    shifts: sortLiveShifts_(live)
  };
}
function myShiftsLive_(user) {
  var today = todayCt_();
  var weekStart = mondayOf(today);
  var email = emailKey(user && user.email);
  var live = (readOps_().shiftsLive || []).filter(function (s) {
    if (!email || emailKey(s && s.email) !== email) return false;
    var date = String((s && s.date) || '').slice(0, 10);
    return !!date && date >= weekStart;
  }).map(publicLiveShift_);
  return sortLiveShifts_(live);
}
function feedbackEmail_(v) {
  return String(v || '').trim().toLowerCase();
}
function rosterPersonByEmail_(email) {
  var key = feedbackEmail_(email);
  var found = null;
  roster_().forEach(function (p) {
    if (feedbackEmail_(p.email) === key) found = p;
  });
  return found;
}
function feedbackRatings_(raw) {
  var src = raw;
  if (typeof src === 'string') {
    try { src = JSON.parse(src || '{}'); } catch (e) { src = {}; }
  }
  src = src || {};
  var out = {};
  FEEDBACK_CATEGORIES.forEach(function (id) {
    var row = src[id] || {};
    var rating = String(row.rating || '').trim();
    if (FEEDBACK_RATINGS.indexOf(rating) < 0) rating = '';
    out[id] = { rating: rating, comment: String(row.comment || '').trim().slice(0, 1000) };
  });
  return out;
}
function feedbackHasContent_(ratings, comment) {
  if (String(comment || '').trim()) return true;
  var i;
  for (i = 0; i < FEEDBACK_CATEGORIES.length; i++) {
    var row = ratings[FEEDBACK_CATEGORIES[i]] || {};
    if (row.rating || String(row.comment || '').trim()) return true;
  }
  return false;
}
function feedbackRows_() {
  return readObjects_('Feedback', FEEDBACK_HEADERS).map(function (r) {
    return {
      id: untext_(r.Id),
      created: untext_(r.Created),
      managerEmail: untext_(r['Manager Email']),
      managerName: untext_(r['Manager Name']),
      employeeEmail: untext_(r['Employee Email']),
      employeeName: untext_(r['Employee Name']),
      store: untext_(r.Store),
      ratings: feedbackRatings_(untext_(r['Ratings JSON'])),
      comment: untext_(r.Comment),
      relatedType: untext_(r['Related Type']),
      relatedId: untext_(r['Related Id']),
      relatedLabel: untext_(r['Related Label']),
      ackAt: untext_(r['Ack At'])
    };
  });
}
function writeFeedbackRows_(rows) {
  writeObjects_('Feedback', FEEDBACK_HEADERS, (rows || []).map(function (row) {
    return [
      text_(row.id),
      text_(row.created),
      text_(row.managerEmail),
      text_(row.managerName),
      text_(row.employeeEmail),
      text_(row.employeeName),
      text_(row.store),
      cellSafe_(JSON.stringify(row.ratings || {}), 'Feedback ratings'),
      cellSafe_(row.comment || '', 'Feedback comment'),
      text_(row.relatedType),
      text_(row.relatedId),
      text_(row.relatedLabel),
      text_(row.ackAt)
    ];
  }));
}
function publicFeedback_(row) {
  return {
    id: row.id,
    created: row.created,
    managerEmail: row.managerEmail,
    managerName: row.managerName,
    employeeEmail: row.employeeEmail,
    employeeName: row.employeeName,
    store: row.store,
    ratings: row.ratings,
    comment: row.comment,
    relatedType: row.relatedType,
    relatedId: row.relatedId,
    relatedLabel: row.relatedLabel,
    ackAt: row.ackAt || '',
    unread: !row.ackAt
  };
}
function sortFeedback_(rows) {
  return rows.slice().sort(function (a, b) {
    return String(b.created || '') < String(a.created || '') ? -1 : 1;
  });
}
function feedbackGive_(user, payload) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can give feedback.' };
  payload = payload || {};
  var person = rosterPersonByEmail_(payload.employeeEmail);
  if (!person) return { ok: false, error: 'Choose an active cashier or Store Support employee.' };
  if (!(person.role === 'cashier' || person.role === 'support')) {
    return { ok: false, error: 'Choose an active cashier or Store Support employee.' };
  }
  var ratings = feedbackRatings_(payload.ratings);
  var comment = String(payload.comment || '').trim().slice(0, 4000);
  if (!feedbackHasContent_(ratings, comment)) return { ok: false, error: 'Add at least one rating or comment.' };
  var row = {
    id: 'fb-' + Utilities.getUuid(),
    created: nowLocal_(),
    managerEmail: user.email,
    managerName: user.name || user.email,
    employeeEmail: person.email,
    employeeName: person.name,
    store: person.store || '',
    ratings: ratings,
    comment: comment,
    relatedType: String(payload.relatedType || '').trim().slice(0, 80),
    relatedId: String(payload.relatedId || '').trim().slice(0, 120),
    relatedLabel: String(payload.relatedLabel || '').trim().slice(0, 200),
    ackAt: ''
  };
  var rows = feedbackRows_();
  rows.push(row);
  writeFeedbackRows_(rows);
  return { ok: true, feedback: publicFeedback_(row) };
}
function feedbackMine_(user) {
  var items = sortFeedback_(feedbackRows_().filter(function (row) {
    return feedbackEmail_(row.employeeEmail) === feedbackEmail_(user.email);
  })).map(publicFeedback_);
  return { ok: true, feedback: items, unread: items.filter(function (row) { return row.unread; }).length };
}
function feedbackAck_(user, payload) {
  payload = payload || {};
  var id = String(payload.id || '').trim();
  if (!id) return { ok: false, error: 'Choose a feedback item to acknowledge.' };
  var rows = feedbackRows_();
  var found = null;
  rows.forEach(function (row) { if (row.id === id) found = row; });
  if (!found) return { ok: false, error: 'That feedback is no longer available.' };
  if (feedbackEmail_(found.employeeEmail) !== feedbackEmail_(user.email)) {
    return { ok: false, error: 'You can acknowledge only your own feedback.' };
  }
  if (!found.ackAt) found.ackAt = nowLocal_();
  writeFeedbackRows_(rows);
  return { ok: true, feedback: publicFeedback_(found), ackAt: found.ackAt };
}
function feedbackList_(user, payload) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can review feedback history.' };
  payload = payload || {};
  var email = feedbackEmail_(payload.employeeEmail);
  var items = sortFeedback_(feedbackRows_().filter(function (row) {
    return !email || feedbackEmail_(row.employeeEmail) === email;
  })).map(publicFeedback_);
  return { ok: true, feedback: items };
}
function saveRequests_(res) {
  if (res && res.ok && res.requests) writeRequests_(res.requests);
  return res;
}
function handle_(action, payload) {
  payload = payload || {};
  try {
    if (action === 'ping') return { ok: true, app: 'Varsa Group Portal', portal: true, version: PORTAL_API_VERSION };
    if (action === 'lookup') return lookup_(payload.email);
    if (action === 'register') return withLock_(function () { return register_(payload.email, payload.password); });
    if (action === 'login') return withLock_(function () { return login_(payload.email, payload.password); });
    if (action === 'loginPin') return withLock_(function () { return loginPin_(payload.email, payload.pin); });
    if (action === 'forgotPassword') return withLock_(function () { return forgotPassword_(payload.email); });
    if (action === 'resetPasswordWithCode') return withLock_(function () { return resetPasswordWithCode_(payload.email, payload.code, payload.password); });
    var user = requireUser_(payload);
    if (user && user.ok === false) return user;
    if (action === 'load') return publicBundle_(user, payload.token);
    if (action === 'listMyDocuments') return listMyDocuments_(user);
    if (action === 'downloadMyDocument') return downloadMyDocument_(user, payload.fileId);
    if (action === 'opsLoad') return opsLoad_(user);
    if (action === 'opsSave') return withLock_(function () { return opsSave_(user, payload.data || {}); });
    if (action === 'opsEmployees') return opsEmployees_(user);
    if (action === 'opsSetPin') return withLock_(function () { return opsSetPin_(user, payload.email, payload.pin); });
    if (action === 'supportPhoto') return withLock_(function () { return supportPhoto_(user, payload); });
    if (action === 'supportPhotoGet') return supportPhotoGet_(user, payload.fileId);
    if (action === 'supportSubmit') return withLock_(function () { return supportSubmit_(user, payload.report || payload); });
    if (action === 'supportList') return supportList_(user, payload);
    if (action === 'supportRepairList') return supportRepairList_(user, payload);
    if (action === 'supportRepairSave') return withLock_(function () { return supportRepairSave_(user, payload.repair || payload); });
    if (action === 'supportSettings') return supportSettings_(user);
    if (action === 'supportSettingsSave') return withLock_(function () { return supportSettingsSave_(user, payload.settings || payload); });
    if (action === 'cashierPhoto') return withLock_(function () { return cashierPhoto_(user, payload); });
    if (action === 'cashierPhotoGet') return cashierPhotoGet_(user, payload.fileId);
    if (action === 'cashierSync') return withLock_(function () { return cashierSync_(user, payload.report || payload); });
    if (action === 'cashierList') return cashierList_(user, payload);
    if (action === 'expensePhoto') return withLock_(function () { return expensePhoto_(user, payload); });
    if (action === 'expensePhotoGet') return expensePhotoGet_(user, payload.fileId);
    if (action === 'expenseSubmit') return withLock_(function () { return expenseSubmit_(user, payload); });
    if (action === 'expenseList') return expenseList_(user, payload);
    if (action === 'expenseUpdate') return withLock_(function () { return expenseUpdate_(user, payload); });
    if (action === 'updatesList') return updatesList_(user);
    if (action === 'updateMarkRead') return withLock_(function () { return updateMarkRead_(user, payload); });
    if (action === 'updatePost') return withLock_(function () { return updatePost_(user, payload); });
    if (action === 'updateArchive') return withLock_(function () { return updateArchive_(user, payload); });
    if (action === 'updateReads') return updateReads_(user, payload);
    if (action === 'myShiftsToday') return myShiftsToday_(user);
    if (action === 'feedbackGive') return withLock_(function () { return feedbackGive_(user, payload); });
    if (action === 'feedbackMine') return feedbackMine_(user);
    if (action === 'feedbackAck') return withLock_(function () { return feedbackAck_(user, payload); });
    if (action === 'feedbackList') return feedbackList_(user, payload);
    if (action === 'syncBtcCatalog') return withLock_(function () { return syncBtcCatalog_(user); });
    if (action === 'btcCatalogStatus') return btcCatalogStatus_(user);
    if (action === 'hours') {
      var email = ownHoursOnly(user) ? user.email : '';
      return { ok: true, punches: hours_(payload.weekStart || mondayOf(nowLocal_().slice(0, 10)), email) };
    }
    if (action === 'submit' || action === 'drop' || action === 'cancel' || action === 'remove' || action === 'promote' || action === 'propose' || action === 'approve' || action === 'reject') {
      return withLock_(function () {
        var weeks = weeksFromSheet_();
        var requests = requestsFromSheet_();
        var slots = allSlots_(weeks);
        var now = nowLocal_();
        var res;
        if (action === 'submit') res = submitPicks(slots, requests, user, payload.picks || [], weekBy_(weeks, payload.weekStart), now);
        else if (action === 'drop') res = dropPrimary(requests, user, payload.slotId, weekBy_(weeks, payload.weekStart), now);
        else if (action === 'cancel') res = cancelPick(requests, user, payload.slotId, weekBy_(weeks, payload.weekStart), now);
        else if (action === 'remove') res = removePrimary(requests, user, payload.slotId, now);
        else if (action === 'promote') res = promoteBackup(slots, requests, user, payload.slotId, now);
        else if (action === 'propose') res = proposeEdit(slots, requests, user, payload.requestId, personByEmail_(payload.email), payload.note, now);
        else res = decideRequest(slots, requests, user, payload.requestId, action === 'approve' ? 'approve' : 'reject', payload.note || '', now);
        return syncDecision_(saveRequests_(res), weeks, payload);
      });
    }
    if (action === 'resetWeek') {
      if (user.role !== 'admin') return { ok: false, error: 'Only an admin can reset a week.' };
      return withLock_(function () {
        var weeks = weeksFromSheet_();
        var requests = requestsFromSheet_();
        var target = weekBy_(weeks, payload.weekStart) || buildWeek(payload.weekStart);
        var saved = resetWeek(target, requests, user, { clearPending: payload.clearPending === true || payload.clearPending === 'true' }, nowLocal_());
        if (!saved.ok) return saved;
        writeWeek_(saved.week, user.email);
        writeRequests_(saved.requests);
        var shifts = syncSchedule_(saved.week, saved.requests);
        return { ok: true, week: saved.week, requests: saved.requests, shifts: shifts, cleared: saved.cleared, live: true, now: nowLocal_() };
      });
    }
    if (action === 'resetPassword') {
      if (user.role !== 'admin') return { ok: false, error: 'Only an admin can reset a password.' };
      return withLock_(function () { return resetPassword_(user, payload.email); });
    }
    if (action === 'saveWeek' || action === 'setStatus') {
      if (user.role !== 'admin') return { ok: false, error: 'Only an admin can edit the week setup.' };
      return withLock_(function () {
        var weeks = weeksFromSheet_();
        var target = weekBy_(weeks, payload.weekStart) || buildWeek(payload.weekStart);
        var patch = action === 'setStatus'
          ? { status: payload.status, bookingOpen: payload.bookingOpen, bookingClose: payload.bookingClose }
          : (payload.patch || {});
        var saved = patchWeek(target, patch, user.role, nowLocal_());
        if (!saved.ok) return saved;
        writeWeek_(saved.week, user.email);
        var shifts = syncSchedule_(saved.week, requestsFromSheet_());
        return { ok: true, week: saved.week, shifts: shifts, live: true, now: nowLocal_() };
      });
    }
    return { ok: false, error: 'Unknown action.' };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}
function btcProp_(name) {
  return scriptProp_(name);
}
function setBtcProp_(name, value) {
  try { PropertiesService.getScriptProperties().setProperty(name, String(value == null ? '' : value)); } catch (e) {}
}
function hmacHex_(secret, text) {
  var raw = Utilities.computeHmacSha256Signature(String(text || ''), String(secret || ''));
  return raw.map(function (b) {
    var n = (b < 0 ? b + 256 : b).toString(16);
    return n.length === 1 ? '0' + n : n;
  }).join('');
}
function btcCatalogStatus_(user) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can check the BTC catalog sync.' };
  var webhook = btcProp_('BTC_SYNC_WEBHOOK_URL');
  return {
    ok: true,
    configured: !!webhook,
    status: btcProp_('BTC_SYNC_STATUS') || 'idle',
    message: btcProp_('BTC_SYNC_MESSAGE') || '',
    lastSynced: btcProp_('BTC_SYNC_AT') || '',
    itemCount: Number(btcProp_('BTC_SYNC_COUNT') || 0) || 0,
    jsonUrl: btcProp_('BTC_CATALOG_JSON_URL') || '',
    error: btcProp_('BTC_SYNC_ERROR') || ''
  };
}
function syncBtcCatalog_(user) {
  if (!canOpenManager_(user)) return { ok: false, error: 'Only a manager or owner can sync the BTC catalog.' };
  var webhook = btcProp_('BTC_SYNC_WEBHOOK_URL');
  var secret = btcProp_('BTC_SYNC_WEBHOOK_SECRET');
  var jsonUrl = btcProp_('BTC_CATALOG_JSON_URL');
  if (!webhook) {
    return {
      ok: false,
      configured: false,
      error: 'ZiiZii sync is not connected yet. In this Apps Script project open Project Settings > Script Properties and add BTC_SYNC_WEBHOOK_URL. Also add BTC_SYNC_WEBHOOK_SECRET so the webhook can verify the request. Optional: BTC_CATALOG_JSON_URL if a live catalog JSON file is published after each rebuild.'
    };
  }
  if (!secret) {
    return {
      ok: false,
      configured: false,
      error: 'BTC_SYNC_WEBHOOK_URL is set, but BTC_SYNC_WEBHOOK_SECRET is missing. Add the shared secret in Script Properties so the portal can send a signed sync request.'
    };
  }
  var requestedAt = nowLocal_();
  var body = {
    action: 'syncBtcCatalog',
    source: 'varsa-portal',
    requestedAt: requestedAt,
    requestedBy: user.email,
    requestedName: user.name || ''
  };
  var payload = JSON.stringify(body);
  var signature = hmacHex_(secret, payload);
  setBtcProp_('BTC_SYNC_STATUS', 'running');
  setBtcProp_('BTC_SYNC_MESSAGE', 'Sync requested — pulling latest catalog from ZiiZii...');
  setBtcProp_('BTC_SYNC_ERROR', '');
  try {
    var response = UrlFetchApp.fetch(webhook, {
      method: 'post',
      contentType: 'application/json',
      payload: payload,
      muteHttpExceptions: true,
      headers: {
        'Authorization': 'Bearer ' + secret,
        'X-Hub-Signature-256': 'sha256=' + signature
      }
    });
    var code = response.getResponseCode();
    var text = response.getContentText() || '';
    var parsed = {};
    try { parsed = JSON.parse(text); } catch (e) { parsed = {}; }
    if (code < 200 || code >= 300) {
      setBtcProp_('BTC_SYNC_STATUS', 'error');
      setBtcProp_('BTC_SYNC_ERROR', 'The ZiiZii sync webhook returned HTTP ' + code + '.');
      return { ok: false, configured: true, error: 'The ZiiZii sync webhook returned HTTP ' + code + '.' };
    }
    if (parsed.status === 'done' || parsed.ok === true) {
      setBtcProp_('BTC_SYNC_STATUS', parsed.status === 'running' ? 'running' : 'done');
    }
    if (parsed.itemCount) setBtcProp_('BTC_SYNC_COUNT', parsed.itemCount);
    if (parsed.lastSynced) setBtcProp_('BTC_SYNC_AT', parsed.lastSynced);
    else setBtcProp_('BTC_SYNC_AT', requestedAt);
    if (parsed.jsonUrl) jsonUrl = parsed.jsonUrl;
    return {
      ok: true,
      configured: true,
      status: btcProp_('BTC_SYNC_STATUS') || 'running',
      message: parsed.message || 'Sync requested — pulling latest catalog from ZiiZii...',
      jsonUrl: jsonUrl,
      lastSynced: btcProp_('BTC_SYNC_AT'),
      itemCount: Number(btcProp_('BTC_SYNC_COUNT') || 0) || 0
    };
  } catch (err) {
    setBtcProp_('BTC_SYNC_STATUS', 'error');
    setBtcProp_('BTC_SYNC_ERROR', String(err && err.message ? err.message : err));
    return { ok: false, configured: true, error: 'The portal could not reach the ZiiZii sync webhook.' };
  }
}
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!p.action) return json_({ ok: true, app: 'Varsa Group Portal', portal: true });
  var payload = {};
  if (p.payload) {
    try { payload = JSON.parse(p.payload); } catch (err) { payload = {}; }
  }
  ['token', 'email', 'weekStart', 'slotId', 'requestId', 'status'].forEach(function (key) {
    if (p[key] && payload[key] == null) payload[key] = p[key];
  });
  return out_(handle_(p.action, payload), p.callback);
}
function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { body = {}; }
  return json_(handle_(body.action, body.payload || {}));
}
/** Run from the Apps Script editor as the owner to re-authorize Drive access. */
function authorizeDrive() {
  var name = DriveApp.getFolderById(PAY_STUBS_FOLDER_ID).getName();
  console.log(name);
  return name;
}
/** Run once from the editor to create the portal tabs. */
function setupPortal() {
  ensureTab_('Portal_Users', USER_HEADERS);
  ensureTab_('Portal_Sessions', SESSION_HEADERS);
  ensureTab_('Week_Configs', WEEK_HEADERS);
  ensureTab_('Week_Slots', SLOT_HEADERS);
  ensureTab_('Shift_Requests', REQ_HEADERS);
  ensureTab_('Schedule_Shifts', SHIFT_HEADERS);
  ensureSupportChecklistHeaders_();
  ensureTab_('Support_Repairs', SUPPORT_REPAIR_HEADERS);
  ensureTab_('Support_Settings', SUPPORT_SETTINGS_HEADERS);
  ensureTab_('Cashier_Checklists', CASHIER_CHECKLIST_HEADERS);
  ensureTab_('Cashier_Expenses', CASHIER_EXPENSE_HEADERS);
  ensureTab_('Updates', UPDATE_HEADERS);
  ensureTab_('Update_Reads', UPDATE_READ_HEADERS);
  ensureTab_('Feedback', FEEDBACK_HEADERS);
}
