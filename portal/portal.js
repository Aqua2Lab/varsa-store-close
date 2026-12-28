/* Varsa Group employee portal.
   Cashiers pick shifts. Admins approve or decline in one tap.
   An approval is written to Schedule_Shifts immediately.
   Pure rules are on VARSA_PORTAL so node tests and PortalApi.gs stay aligned.
   Overnight shifts are dated by the clock-in day. */
(function (root) {
  'use strict';

  var STORES = ['Thomasville Chevron', 'Thomasville OutRun'];
  var ADMIN_EMAILS = ['varun.shah@gmail.com', 'sancharighosh1980@gmail.com'];
  var LEADER_KEYS = ['manager', 'mgr', 'leader', 'owner', 'ceo', 'director'];
  var SUPPORT_KEYS = ['store support', 'stocking', 'maintenance', 'utility'];
  var SUPPORT_ROLE_LABEL = 'Store Support & Stocking';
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
    if (s === 'cashier') return 'cashier';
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
  function adminEmails() {
    var cfg = appConfig();
    return (cfg.ADMIN_EMAILS || ADMIN_EMAILS).map(emailKey);
  }
  function appConfig() {
    if (typeof PORTAL_CONFIG !== 'undefined') return PORTAL_CONFIG;
    if (root && root.PORTAL_CONFIG) return root.PORTAL_CONFIG;
    return {};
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
  function rosterPeople() {
    return [
      { empId: 'EMP-1001', name: 'Jonathan Cowan', email: 'danellj22@gmail.com', title: 'Store Manager', department: 'Operations' },
      { empId: 'EMP-1002', name: 'Felicity Moore', email: 'lissimone700@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1003', name: 'Porshia Robinson', email: 'porshia_robinson10@yahoo.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1004', name: 'Sabrina Williams', email: 'sabrinawilliams849@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1005', name: 'Miracle McRae', email: 'miraclemcrae001@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1006', name: 'Allison Watkins', email: 'allisonwatkins2394@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1007', name: 'Natilie Chapman', email: 'mrscrowellnatalie@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1008', name: 'Nicole McCall', email: 'mccalln8@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1009', name: 'Nicole Anderson', email: 'niccoleanderson@myyahoo.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1010', name: 'Latrice Boykin', email: 'triceboykin85@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1011', name: 'Freeda Woods', email: 'fredawoods992@gmail.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1019', name: 'Letavia Evans', email: 'myaevans23@icloud.com', title: 'Cashier', department: 'Customer Service' },
      { empId: 'EMP-1022', name: 'Calvin Rich', email: 'rich.x0423@gmail.com', title: 'Store Support & Stocking', department: 'Operations' },
      { empId: 'EMP-1020', name: 'Varun Shah', email: 'varun.shah@gmail.com', title: 'Service Delivery Leader', department: 'Operations' },
      { empId: 'EMP-1021', name: 'Sanchari Shah', email: 'sancharighosh1980@gmail.com', title: 'Sr Manager', department: 'Operations' }
    ].map(function (p) {
      p.role = portalRole(p);
      return p;
    });
  }
  function punch(email, name, date, store, clockIn, clockOut, hours, status) {
    return { email: email, name: name, date: date, store: store, clockIn: clockIn, clockOut: clockOut, hours: hours, status: status };
  }
  function seedDemoDb() {
    var people = rosterPeople();
    var byEmail = {};
    people.forEach(function (p) { byEmail[emailKey(p.email)] = p; });
    var users = people.filter(function (p) { return emailKey(p.email) !== 'myaevans23@icloud.com'; }).map(function (p) {
      return { email: p.email, salt: DEMO_SALT, hash: DEMO_PASSWORD_HASH, failed: 0, lockedUntil: '' };
    });
    var current = buildWeek(FIRST_WEEK);
    current.status = 'open';
    var next = buildWeek('2026-12-14');
    var past = buildWeek('2026-11-23');
    past.status = 'locked';
    var db = { people: people, users: users, weeks: [past, current, next], requests: [], punches: [], published: {} };
    function addReq(email, slotId, kind, status, at, position) {
      var person = byEmail[emailKey(email)];
      db.requests.push({
        id: 'req-' + (1000 + db.requests.length + 1),
        weekStart: slotId.split('|')[0],
        slotId: slotId,
        email: person.email,
        name: person.name,
        role: person.role,
        kind: kind,
        position: position || 0,
        status: status,
        proposedEmail: '',
        proposedName: '',
        proposedRole: '',
        managerNote: '',
        approverNote: '',
        submittedAt: at,
        updatedAt: at
      });
    }
    function slot(date, store, name) { return [FIRST_WEEK, date, store, name].join('|'); }
    var chev = 'Thomasville Chevron', out = 'Thomasville OutRun';
    ['2026-12-07', '2026-12-08'].forEach(function (date) {
      addReq('miraclemcrae001@gmail.com', slot(date, chev, '6 AM-2 PM'), 'primary', 'approved', date + 'T12:00:00', 0);
    });
    ['2026-12-09', '2026-12-10'].forEach(function (date) {
      addReq('miraclemcrae001@gmail.com', slot(date, chev, '6 AM-2 PM'), 'primary', 'submitted', date + 'T12:00:00', 0);
    });
    addReq('allisonwatkins2394@gmail.com', slot('2026-12-07', out, '5 AM-1 PM'), 'primary', 'submitted', '2026-12-02T14:00:00', 0);
    addReq('allisonwatkins2394@gmail.com', slot('2026-12-08', chev, '10 PM-6 AM'), 'primary', 'submitted', '2026-12-02T14:05:00', 0);
    addReq('lissimone700@gmail.com', slot('2026-12-12', out, '12 PM-5 PM'), 'primary', 'submitted', '2026-12-02T14:10:00', 0);
    addReq('triceboykin85@gmail.com', slot('2026-12-12', out, '12 PM-5 PM'), 'backup', 'submitted', '2026-12-02T14:20:00', 1);
    addReq('porshia_robinson10@yahoo.com', slot('2026-12-12', out, '12 PM-5 PM'), 'backup', 'submitted', '2026-12-02T14:30:00', 2);
    ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].forEach(function (date) {
      addReq('danellj22@gmail.com', slot(date, out, '5 PM-7 PM'), 'primary', 'approved', date + 'T16:00:00', 0);
    });
    db.punches = [
      punch('miraclemcrae001@gmail.com', 'Miracle McRae', '2026-11-30', chev, '6:00 AM', '2:00 PM', 8, 'OK'),
      punch('miraclemcrae001@gmail.com', 'Miracle McRae', '2026-12-01', chev, '6:02 AM', '2:05 PM', 8.05, 'OK'),
      punch('miraclemcrae001@gmail.com', 'Miracle McRae', '2026-12-02', chev, '5:58 AM', '1:30 PM', 7.53, 'OK'),
      punch('allisonwatkins2394@gmail.com', 'Allison Watkins', '2026-11-30', out, '5:00 AM', '1:00 PM', 8, 'OK'),
      punch('allisonwatkins2394@gmail.com', 'Allison Watkins', '2026-12-01', chev, '10:00 PM', '6:00 AM next day', 8, 'OK - overnight'),
      punch('lissimone700@gmail.com', 'Felicity Moore', '2026-11-30', out, '12:00 PM', '5:00 PM', 5, 'OK'),
      punch('lissimone700@gmail.com', 'Felicity Moore', '2026-12-01', out, '12:00 PM', '5:00 PM', 5, 'OK'),
      punch('triceboykin85@gmail.com', 'Latrice Boykin', '2026-11-30', chev, '2:00 PM', '10:00 PM', 8, 'OK'),
      punch('mccalln8@gmail.com', 'Nicole McCall', '2026-11-29', chev, '10:00 PM', '6:00 AM next day', 8, 'OK - overnight'),
      punch('danellj22@gmail.com', 'Jonathan Cowan', '2026-12-01', out, '5:00 PM', '7:00 PM', 2, 'OK'),
      punch('varun.shah@gmail.com', 'Varun Shah', '2026-12-01', chev, '9:00 AM', '3:30 PM', 6.5, 'OK'),
      punch('porshia_robinson10@yahoo.com', 'Porshia Robinson', '2026-12-02', chev, '2:00 PM', '', '', 'Missing logout'),
      punch('rich.x0423@gmail.com', 'Calvin Rich', '2026-12-01', chev, '8:02 AM', '2:04 PM', 6.03, 'OK'),
      punch('rich.x0423@gmail.com', 'Calvin Rich', '2026-12-02', out, '7:58 AM', '2:01 PM', 6.05, 'OK')
    ];
    db.published[past.weekStart] = weekShiftsForSync(past, []);
    db.published[current.weekStart] = weekShiftsForSync(current, db.requests);
    return db;
  }

  root.VARSA_PORTAL = {
    STORES: STORES, ADMIN_EMAILS: ADMIN_EMAILS, DEFAULT_TEMPLATE: DEFAULT_TEMPLATE,
    MAX_DAY_HOURS: MAX_DAY_HOURS, MAX_WEEK_HOURS: MAX_WEEK_HOURS, MIN_REST_HOURS: MIN_REST_HOURS,
    FIRST_WEEK: FIRST_WEEK, DEMO_NOW: DEMO_NOW, DEMO_SALT: DEMO_SALT, DEMO_PASSWORD: DEMO_PASSWORD,
    DEMO_PASSWORD_HASH: DEMO_PASSWORD_HASH, HOURS_BANNER: HOURS_BANNER, STATUS_LABEL: STATUS_LABEL,
    canonicalRole: canonicalRole, portalRole: portalRole, isSupportTitle: isSupportTitle, hourlyRole: hourlyRole, ownHoursOnly: ownHoursOnly, can: can, passwordMaterial: passwordMaterial,
    mondayOf: mondayOf, addDays: addDays, toISO: toISO, parseISO: parseISO, rangeDays: rangeDays,
    toMin: toMin, normTime: normTime, minutesBetween: minutesBetween, shiftHours: shiftHours,
    intervalOf: intervalOf, shiftLabel: shiftLabel, fmtH: fmtH, fmtTime: fmtTime, prettyDate: prettyDate,
    sumDayHours: sumDayHours, sumWeekHours: sumWeekHours, validateAssignment: validateAssignment,
    heldShifts: heldShifts, activePrimary: activePrimary, activeBackups: activeBackups,
    submitPicks: submitPicks, dropPrimary: dropPrimary, cancelPick: cancelPick, removePrimary: removePrimary,
    promoteBackup: promoteBackup, proposeEdit: proposeEdit, decideRequest: decideRequest,
    buildWeek: buildWeek, buildDefaultSlots: buildDefaultSlots, patchWeek: patchWeek,
    resetWeek: resetWeek, resetEmployeePassword: resetEmployeePassword,
    weekShiftsForSync: weekShiftsForSync, bookingAllows: bookingAllows, defaultBooking: defaultBooking,
    friendlyReason: friendlyReason, upcomingWeekStart: upcomingWeekStart, shortHours: shortHours,
    punchesForWeek: punchesForWeek, weeklyTotals: weeklyTotals, csvFromPunches: csvFromPunches,
    seedDemoDb: seedDemoDb, rosterPeople: rosterPeople, clone: clone, emailKey: emailKey
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VARSA_PORTAL;
  if (!root.document) return;

  var P = root.VARSA_PORTAL;
  var DEMO_KEY = 'varsa.portal.demo.v1';
  var SESSION_KEY = 'varsa.portal.session.v1';
  var FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var state = {
    demo: false, now: DEMO_NOW, token: '', user: null, db: null, view: 'pick',
    weekStart: FIRST_WEEK, hoursWeek: '', storeFilter: 'all',
    login: { view: 'signin', email: '', error: '', notice: '', showPassword: false, resetReady: false },
    flash: null, resetOpen: false, dialog: '', overviewOpen: true
  };

  function h(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function localToday() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function personByEmail(db, email) {
    var key = emailKey(email), i, people = (db && db.people) || [];
    for (i = 0; i < people.length; i++) if (emailKey(people[i].email) === key) return people[i];
    return null;
  }
  function userByEmail(db, email) {
    var key = emailKey(email), i, users = (db && db.users) || [];
    for (i = 0; i < users.length; i++) if (emailKey(users[i].email) === key) return users[i];
    return null;
  }
  function allSlots() {
    var out = [];
    ((state.db && state.db.weeks) || []).forEach(function (w) { (w.slots || []).forEach(function (s) { out.push(s); }); });
    return out;
  }
  function weekByStart(start) {
    var monday = P.mondayOf(start);
    var weeks = (state.db && state.db.weeks) || [], i;
    for (i = 0; i < weeks.length; i++) if (weeks[i].weekStart === monday) return weeks[i];
    return null;
  }
  function ensureWeek(start) {
    var monday = P.mondayOf(start);
    var found = weekByStart(monday);
    if (found) return found;
    var week = P.buildWeek(monday);
    state.db.weeks.push(week);
    state.db.weeks.sort(function (a, b) { return a.weekStart < b.weekStart ? -1 : 1; });
    saveDemo();
    return week;
  }
  function saveDemo() {
    if (!state.demo) return;
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(state.db)); } catch (e) {}
  }
  function loadDemo() {
    try {
      var raw = localStorage.getItem(DEMO_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return P.seedDemoDb();
  }
  function saveSession() {
    try {
      if (!state.user) { localStorage.removeItem(SESSION_KEY); return; }
      localStorage.setItem(SESSION_KEY, JSON.stringify({ demo: state.demo, token: state.token, user: state.user, exp: Date.now() + 12 * 3600000 }));
    } catch (e) {}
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
  function sha256Hex(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function sameHex(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    var diff = 0, i;
    for (i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }
  function postJson(action, payload) {
    var url = String((appConfig().WEB_APP_URL) || '').trim();
    if (!url) return Promise.resolve({ ok: false, error: 'The portal API URL is not set yet. Open this page with ?demo=1 to use every screen on this device.' });
    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }
  function applyBundle(res) {
    state.user = res.user;
    state.token = res.token || state.token;
    state.now = res.now || state.now;
    state.db = {
      people: res.people || [],
      users: [],
      weeks: res.weeks || [],
      requests: res.requests || [],
      punches: res.punches || [],
      published: res.published || {}
    };
    if (!state.hoursWeek) state.hoursWeek = P.mondayOf(String(state.now).slice(0, 10));
    if (!allowedView(state.view)) state.view = defaultView(state.user.role);
    saveSession();
  }
  function publishDemo(weekStart) {
    if (!state.db || !weekStart) return [];
    var week = weekByStart(weekStart);
    if (!week) return [];
    state.db.published = state.db.published || {};
    var shifts = P.weekShiftsForSync(week, state.db.requests);
    state.db.published[week.weekStart] = shifts;
    return shifts;
  }
  function remember(res, weekStart) {
    if (!res || !res.ok || !state.db) return res;
    if (res.requests) state.db.requests = res.requests;
    if (res.week) {
      var found = false;
      state.db.weeks = (state.db.weeks || []).map(function (w) {
        if (w.weekStart === res.week.weekStart) { found = true; return res.week; }
        return w;
      });
      if (!found) state.db.weeks.push(res.week);
    }
    var start = weekStart || (res.week && res.week.weekStart) || '';
    if (start) res.shifts = publishDemo(start);
    saveDemo();
    return res;
  }
  function demoResult(action, payload) {
    var db = state.db;
    var now = state.now;
    payload = payload || {};
    if (action === 'lookup') {
      var person = personByEmail(db, payload.email);
      if (!person) return { ok: true, found: false };
      return { ok: true, found: true, hasPassword: !!userByEmail(db, person.email), name: person.name };
    }
    if (action === 'hours') {
      var list = P.punchesForWeek(db.punches, payload.weekStart || state.hoursWeek, state.user && P.ownHoursOnly(state.user) ? state.user.email : '');
      return { ok: true, punches: list };
    }
    if (action === 'submit') {
      return remember(P.submitPicks(allSlots(), db.requests, state.user, payload.picks, weekByStart(payload.weekStart), now), payload.weekStart);
    }
    if (action === 'drop') {
      return remember(P.dropPrimary(db.requests, state.user, payload.slotId, weekByStart(payload.weekStart), now), payload.weekStart);
    }
    if (action === 'cancel') {
      return remember(P.cancelPick(db.requests, state.user, payload.slotId, weekByStart(payload.weekStart), now), payload.weekStart);
    }
    if (action === 'remove') {
      return remember(P.removePrimary(db.requests, state.user, payload.slotId, now), String(payload.slotId || '').split('|')[0]);
    }
    if (action === 'promote') {
      return remember(P.promoteBackup(allSlots(), db.requests, state.user, payload.slotId, now), String(payload.slotId || '').split('|')[0]);
    }
    if (action === 'propose') {
      return remember(P.proposeEdit(allSlots(), db.requests, state.user, payload.requestId, personByEmail(db, payload.email), payload.note, now), payload.weekStart || state.weekStart);
    }
    if (action === 'approve' || action === 'reject') {
      var decided = P.decideRequest(allSlots(), db.requests, state.user, payload.requestId, action === 'approve' ? 'approve' : 'reject', payload.note || '', now);
      return remember(decided, payload.weekStart || state.weekStart);
    }
    if (action === 'saveWeek' || action === 'setStatus') {
      var target = weekByStart(payload.weekStart) || ensureWeek(payload.weekStart);
      var patch = action === 'setStatus' ? { status: payload.status, bookingOpen: payload.bookingOpen, bookingClose: payload.bookingClose } : (payload.patch || {});
      var saved = P.patchWeek(target, patch, state.user.role, now);
      if (!saved.ok) return saved;
      return remember(saved, saved.week.weekStart);
    }
    if (action === 'resetWeek') {
      var week = weekByStart(payload.weekStart) || ensureWeek(payload.weekStart);
      var reset = P.resetWeek(week, db.requests, state.user, { clearPending: !!payload.clearPending }, now);
      return remember(reset, payload.weekStart);
    }
    if (action === 'resetPassword') {
      var cleared = P.resetEmployeePassword(db.users, state.user, payload.email);
      if (!cleared.ok) return cleared;
      db.users = cleared.users;
      saveDemo();
      var who = personByEmail(db, payload.email);
      return { ok: true, email: payload.email, name: who ? who.name : payload.email };
    }
    if (action === 'forgotPassword') {
      var resetPerson = personByEmail(db, payload.email);
      if (!resetPerson) return { ok: false, error: 'That email is not on the active Varsa Group roster.' };
      if (!userByEmail(db, payload.email)) return { ok: false, error: 'This email does not have a password yet. Use Create an account.', needsPassword: true };
      state.login.demoCode = '246800';
      return { ok: true, sent: true, message: 'Demo reset code: 246800' };
    }
    return { ok: false, error: 'Unknown action.' };
  }
  function absorb(res) {
    if (!res || !res.ok || state.demo || !state.db) return res;
    if (res.week) {
      var found = false;
      state.db.weeks = (state.db.weeks || []).map(function (w) {
        if (w.weekStart === res.week.weekStart) { found = true; return res.week; }
        return w;
      });
      if (!found) state.db.weeks.push(res.week);
    }
    if (res.requests) state.db.requests = res.requests;
    if (res.shifts && res.week) {
      state.db.published = state.db.published || {};
      state.db.published[res.week.weekStart] = res.shifts;
    }
    return res;
  }
  function call(action, payload) {
    payload = payload || {};
    if (state.demo) return Promise.resolve(demoResult(action, payload));
    payload.token = state.token || '';
    return postJson(action, payload).then(absorb);
  }
  function defaultView(role) {
    if (role === 'admin') return 'approve';
    if (role === 'manager') return 'team';
    if (role === 'support') return 'hours';
    return 'pick';
  }
  function signIn(person) {
    state.user = { email: person.email, name: person.name, empId: person.empId, role: person.role, title: person.title };
    state.token = state.demo ? 'demo:' + person.email : state.token;
    state.login.error = '';
    state.view = defaultView(person.role);
    state.dialog = '';
    state.resetOpen = false;
    state.flash = null;
    if (!state.hoursWeek) state.hoursWeek = P.mondayOf(String(state.now).slice(0, 10));
    saveSession();
    render();
  }
  function pendingCount() {
    var start = state.weekStart;
    return ((state.db && state.db.requests) || []).filter(function (r) {
      return r.weekStart === start && r.kind === 'primary' && (r.status === 'submitted' || r.status === 'proposed');
    }).length;
  }
  function viewsFor(role) {
    if (role === 'cashier') {
      return [
        { id: 'pick', label: 'Pick Shifts' },
        { id: 'schedule', label: 'My Schedule' },
        { id: 'hours', label: 'My Hours' }
      ];
    }
    if (role === 'support') {
      return [
        { id: 'schedule', label: 'My Schedule' },
        { id: 'hours', label: 'My Hours' }
      ];
    }
    if (role === 'manager') {
      return [
        { id: 'team', label: 'Team Hours' },
        { id: 'review', label: 'Review' },
        { id: 'hours', label: 'My Hours' }
      ];
    }
    return [
      { id: 'approve', label: 'Approve Picks (' + pendingCount() + ')' },
      { id: 'team', label: 'Team Hours' },
      { id: 'departments', label: 'Departments' }
    ];
  }
  function allowedView(view) {
    if (!state.user) return false;
    var views = viewsFor(state.user.role), i;
    for (i = 0; i < views.length; i++) if (views[i].id === view) return true;
    return false;
  }
  function roleName(role) { return role === 'admin' ? 'Admin' : role === 'manager' ? 'Manager' : role === 'support' ? 'Store Support & Stocking' : 'Cashier'; }
  function storeShort(store) {
    var s = String(store || '');
    if (s.indexOf('OutRun') >= 0) return 'OutRun';
    if (s.indexOf('Chevron') >= 0) return 'Chevron';
    return s;
  }
  function fmtClock(t) {
    var m = toMin(t);
    if (m == null) return '';
    var hh = Math.floor(m / 60), min = m % 60, ap = hh < 12 ? 'AM' : 'PM';
    var h12 = hh % 12;
    if (h12 === 0) h12 = 12;
    if (min === 0) return h12 + ' ' + ap;
    return h12 + ':' + pad(min) + ' ' + ap;
  }
  function shiftLine(slot) {
    var iv = P.intervalOf(slot.date, slot.start, slot.end);
    var end = fmtClock(slot.end) + (iv && iv.overnight ? ' next day' : '');
    return fmtClock(slot.start) + ' – ' + end + ' · ' + storeShort(slot.store) + ' · ' + shortHours(P.shiftHours(slot.start, slot.end)) + 'h';
  }
  function dayTitle(iso) {
    var d = parseISO(iso);
    return FULL[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate();
  }
  function scheduleUrl() { return (appConfig().SCHEDULE_URL) || '../manager-tools/schedule.html'; }
  function homeUrl() { return state.demo ? '../?demo=1' : '../'; }
  function demoBar() {
    if (!state.demo) return '';
    var people = (state.db && state.db.people) || [];
    var opts = people.map(function (p) {
      var sel = state.user && emailKey(state.user.email) === emailKey(p.email) ? ' selected' : '';
      return '<option value="' + h(p.email) + '"' + sel + '>' + h(p.name) + ' · ' + h(roleName(p.role)) + '</option>';
    }).join('');
    return '<div class="demo"><p><b>Demo.</b> Wed Dec 2, 2026, 3:00 PM. Password portal-demo.</p>' +
      '<div class="who"><button type="button" class="btn secondary" data-demo-role="cashier">Cashier</button>' +
      '<button type="button" class="btn secondary" data-demo-role="support">Store Support & Stocking</button>' +
      '<button type="button" class="btn secondary" data-demo-role="manager">Store Manager</button>' +
      '<button type="button" class="btn secondary" data-demo-role="admin">Admin</button>' +
      '<select id="demo-person" aria-label="Demo employee">' + opts + '</select></div></div>';
  }
  function flashHtml() {
    if (!state.flash) return '';
    return '<div class="flash ' + h(state.flash.kind || '') + '" id="flash" role="status">' + h(state.flash.text) + '</div>';
  }
  function setFlash(kind, text) { state.flash = text ? { kind: kind, text: text } : null; }
  function peopleOptions(selected) {
    return (state.db.people || []).map(function (p) {
      return '<option value="' + h(p.email) + '"' + (emailKey(selected) === emailKey(p.email) ? ' selected' : '') + '>' + h(p.name) + '</option>';
    }).join('');
  }
  function dialogHtml() {
    if (state.dialog === 'week') {
      return '<div class="modal-back" id="confirm-reset-week"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="reset-week-title">' +
        '<h2 id="reset-week-title">Reset Week</h2>' +
        '<p>This re-opens the week so employees can pick shifts again. Approved shifts stay on the live schedule.</p>' +
        '<label class="check" for="clear-pending"><input type="checkbox" id="clear-pending"> Also clear pending picks for this week</label>' +
        '<div class="decision"><button type="button" class="btn" id="confirm-reset-week-go">Reset Week</button><button type="button" class="btn secondary" id="cancel-dialog">Cancel</button></div></div></div>';
    }
    if (state.dialog === 'password') {
      return '<div class="modal-back" id="confirm-reset-password"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="reset-password-title">' +
        '<h2 id="reset-password-title">Reset Employee Password</h2>' +
        '<p>This clears their saved password. They choose a new one the next time they sign in.</p>' +
        '<label for="reset-password-email">Employee</label><select id="reset-password-email">' + peopleOptions('') + '</select>' +
        '<div class="decision"><button type="button" class="btn" id="confirm-reset-password-go">Reset Password</button><button type="button" class="btn secondary" id="cancel-dialog">Cancel</button></div></div></div>';
    }
    return '';
  }
  function shell(body) {
    var views = viewsFor(state.user.role);
    var nav = views.map(function (v) {
      return '<button type="button" data-view="' + v.id + '" aria-pressed="' + (state.view === v.id ? 'true' : 'false') + '">' + h(v.label) + '</button>';
    }).join('');
    document.getElementById('app').innerHTML = '<header class="topbar"><div class="identity"><p class="brand"><a href="' + homeUrl() + '" style="color:inherit;text-decoration:none">Varsa Group</a></p><p class="user-line"><span class="user-name">' + h(state.user.name) + '</span> <span class="role-badge">' + h(roleName(state.user.role)) + '</span></p></div><button type="button" class="logout" id="logout">Log out</button></header>' +
      '<div class="wrap">' + demoBar() + '<nav class="nav" aria-label="Portal">' + nav + '</nav>' + flashHtml() + body +
      '<p class="foot"><a href="' + homeUrl() + '">Varsa Group home</a> · Thomasville Chevron · Thomasville Outrun</p></div>' + dialogHtml();
  }
  function weekNav() {
    var week = ensureWeek(state.weekStart);
    state.weekStart = week.weekStart;
    var label = shortDate(week.weekStart) + ' – ' + shortDate(P.addDays(week.weekStart, 6)) + ', ' + week.weekStart.slice(0, 4);
    return '<div class="week-nav"><button type="button" class="btn secondary" id="week-prev">Previous</button><strong id="week-label">' + h(label) + '</strong><button type="button" class="btn secondary" id="week-next">Next</button></div>';
  }
  function renderLogin() {
    var view = state.login.view || 'signin';
    var type = state.login.showPassword ? 'text' : 'password';
    var title = 'Sign in';
    var lead = 'Chevron and Outrun. Sign in with your email and password.';
    var fields = '<label for="login-email">Email</label><input id="login-email" type="email" autocomplete="username" value="' + h(state.login.email) + '">';
    var button = '<button class="btn big" id="login-submit" type="submit">Sign in</button>';
    var links = '<p class="muted" style="display:flex;justify-content:space-between;gap:12px;margin-top:14px"><a href="#create" id="goto-create">Create an account</a><a href="#forgot" id="goto-forgot">Forgot password?</a></p>';
    if (view === 'create') {
      title = 'Create an account';
      lead = 'Use the email on the Varsa Group roster, then choose a password.';
      fields += '<label for="login-password">Password</label><div class="row"><input id="login-password" type="' + type + '" autocomplete="new-password"><button type="button" class="btn secondary" id="toggle-password">' + (state.login.showPassword ? 'Hide' : 'Show') + '</button></div>' +
        '<label for="login-password2">Confirm password</label><input id="login-password2" type="' + type + '" autocomplete="new-password">';
      button = '<button class="btn big" id="login-submit" type="submit">Create account</button>';
      links = '<p class="muted" style="margin-top:14px"><a href="#signin" id="goto-signin">Back to sign in</a></p>';
    } else if (view === 'forgot') {
      title = 'Forgot password?';
      lead = state.login.resetReady ? 'Enter the 6-digit code from your email, then choose a new password.' : 'Enter your roster email to get a reset code.';
      if (state.login.resetReady) {
        fields += '<label for="login-code">Reset code</label><input id="login-code" type="text" inputmode="numeric" autocomplete="one-time-code">' +
          '<label for="login-password">New password</label><div class="row"><input id="login-password" type="' + type + '" autocomplete="new-password"><button type="button" class="btn secondary" id="toggle-password">' + (state.login.showPassword ? 'Hide' : 'Show') + '</button></div>' +
          '<label for="login-password2">Confirm password</label><input id="login-password2" type="' + type + '" autocomplete="new-password">';
        button = '<button class="btn big" id="login-submit" type="submit">Save new password</button>';
      } else {
        button = '<button class="btn big" id="login-submit" type="submit">Send reset code</button>';
      }
      links = '<p class="muted" style="display:flex;justify-content:space-between;gap:12px;margin-top:14px"><a href="#signin" id="goto-signin">Back to sign in</a><a href="#create" id="goto-create">Create an account</a></p>';
    } else {
      fields += '<label for="login-password">Password</label><div class="row"><input id="login-password" type="' + type + '" autocomplete="current-password"><button type="button" class="btn secondary" id="toggle-password">' + (state.login.showPassword ? 'Hide' : 'Show') + '</button></div>';
    }
    var err = state.login.error ? '<div class="flash warn" role="alert">' + h(state.login.error) + '</div>' : '';
    var notice = !state.login.error && state.login.notice ? '<div class="flash ok" role="status">' + h(state.login.notice) + '</div>' : '';
    document.getElementById('app').innerHTML = '<header class="topbar"><div class="identity"><p class="brand"><a href="' + homeUrl() + '" style="color:inherit;text-decoration:none">Varsa Group</a></p><p class="user-line">Employee Portal</p></div></header><div class="wrap">' +
      demoBar() + '<form class="card" id="login-form"><h1>' + title + '</h1><p class="muted">' + lead + '</p>' + err + notice + fields + button + links + '</form>' +
      '<p class="foot">Varsa Group · Chevron and Outrun · Thomasville, Alabama</p></div>';
  }
  function renderHours() {
    var week = state.hoursWeek || P.mondayOf(String(state.now).slice(0, 10));
    state.hoursWeek = week;
    var punches = P.punchesForWeek(state.db.punches, week, state.user.email);
    var total = 0;
    punches.forEach(function (p) { var n = parseFloat(p.hours); if (isFinite(n)) total += n; });
    var byDay = {};
    punches.forEach(function (p) { (byDay[p.date] = byDay[p.date] || []).push(p); });
    var days = P.rangeDays(week, P.addDays(week, 6)).map(function (date) {
      var rows = (byDay[date] || []).map(function (p) {
        var missing = String(p.status).indexOf('Missing') >= 0;
        return '<article class="slot punch"><div class="slot-top"><p class="shift-line">' + h(storeShort(p.store) || p.store) + '</p><span class="pill ' + (missing ? 'amber' : 'ok') + '">' + h(p.status || 'OK') + '</span></div><p>In ' + h(p.clockIn || '—') + ' · Out ' + h(p.clockOut || '—') + '</p><p><b>' + (p.hours === '' || p.hours == null ? 'Hours pending' : shortHours(p.hours) + 'h') + '</b></p></article>';
      }).join('');
      return '<section class="day"><h3>' + h(dayTitle(date)) + '</h3>' + (rows || '<p class="muted">No punches.</p>') + '</section>';
    }).join('');
    shell('<div class="banner" id="hours-banner">' + h(P.HOURS_BANNER) + '</div>' +
      '<section class="card"><div class="week-nav"><button type="button" class="btn secondary" id="hours-prev">Previous</button><h2 id="hours-label">' + h(shortDate(week) + ' – ' + shortDate(P.addDays(week, 6))) + '</h2><button type="button" class="btn secondary" id="hours-next">Next</button></div>' +
      '<p class="muted">Monday through Sunday. An overnight shift stays on the day you clocked in.</p><p class="total" id="week-total">' + fmtH(total) + ' h</p><p class="muted">Total this week</p>' + days + '</section>');
  }
  function selectedHours(week) {
    var end = P.addDays(week.weekStart, 6);
    var held = P.heldShifts(state.db.requests, allSlots(), state.user.email).filter(function (s) {
      return s.date >= week.weekStart && s.date <= end;
    });
    return P.sumWeekHours(held, week.weekStart);
  }
  function picksOpen(week) { return !!(week && week.status === 'open' && P.bookingAllows(week, state.now)); }
  function closedReason(week) {
    if (!week || week.status !== 'open') return 'Picks are closed this week.';
    var openDay = String(week.bookingOpen || '').slice(0, 10);
    var closeDay = String(week.bookingClose || '').slice(0, 10);
    if (openDay && closeDay) return 'Picks open ' + shortDate(openDay) + ' through ' + shortDate(closeDay) + '.';
    return 'Picks are closed this week.';
  }
  function renderPick() {
    var week = ensureWeek(state.weekStart);
    var hours = selectedHours(week);
    var pct = Math.min(100, (hours / P.MAX_WEEK_HOURS) * 100);
    var open = picksOpen(week);
    var held = P.heldShifts(state.db.requests, allSlots(), state.user.email);
    var days = P.rangeDays(week.weekStart, P.addDays(week.weekStart, 6)).map(function (date) {
      var cards = (week.slots || []).filter(function (s) {
        if (s.date !== date) return false;
        if (state.storeFilter === 'all') return true;
        return storeShort(s.store) === state.storeFilter;
      }).map(function (slot) {
        var issues = P.validateAssignment(slot, held, state.user);
        var primary = P.activePrimary(state.db.requests, slot.id);
        var mine = ownActive(state.db.requests, state.user.email, slot.id);
        var backups = P.activeBackups(state.db.requests, slot.id);
        var badge = 'Open', badgeCls = 'blue';
        if (mine && mine.kind === 'primary' && mine.status === 'approved') { badge = 'Approved ✓'; badgeCls = 'ok'; }
        else if (mine && mine.kind === 'primary') { badge = 'You Picked (Pending)'; badgeCls = 'amber'; }
        else if (mine && mine.kind === 'backup') { badge = 'Backup #' + mine.position; badgeCls = 'amber'; }
        else if (primary) { badge = 'Taken by ' + primary.name; badgeCls = primary.status === 'approved' ? 'ok' : 'amber'; }
        var label = 'Pick Shift', attr = '', disabled = false, reason = '', codes = '';
        if (mine) {
          label = 'Cancel Pick';
          if (open) attr = ' data-cancel="' + h(slot.id) + '"';
          else { disabled = true; reason = closedReason(week); }
        } else if (!open) {
          label = primary ? 'Join Backup' : 'Pick Shift';
          disabled = true;
          reason = closedReason(week);
        } else if (!issues.ok) {
          label = primary ? 'Join Backup' : 'Pick Shift';
          disabled = true;
          reason = issues.violations.map(function (v) { return P.friendlyReason(v.code, slot, held); }).join(' · ');
          codes = issues.violations.map(function (v) { return v.code; }).join(' ');
        } else if (!primary) {
          attr = ' data-pick="' + h(slot.id) + '"';
        } else {
          label = 'Join Backup';
          attr = ' data-join-waitlist="' + h(slot.id) + '"';
        }
        var guard = reason ? '<p class="guard"' + (codes ? ' data-guard-codes="' + h(codes) + '"' : '') + '>' + h(reason) + '</p>' : '';
        var wait = backups.length ? '<p class="backup-line">Backup #' + backups[0].position + ' ' + h(backups[0].name) + (backups.length > 1 ? ' · +' + (backups.length - 1) + ' more' : '') + '</p>' : '';
        return '<article class="slot" data-slot-id="' + h(slot.id) + '" data-date="' + h(slot.date) + '" data-slot-name="' + h(slot.name) + '" data-store="' + h(slot.store) + '"><div class="slot-top"><p class="shift-line">' + h(shiftLine(slot)) + '</p><span class="pill ' + badgeCls + '">' + h(badge) + '</span></div>' + wait + guard + '<button type="button" class="btn big"' + (disabled ? ' disabled' : '') + attr + '>' + h(label) + '</button></article>';
      }).join('');
      if (!cards) return '';
      return '<section class="day"><h3>' + h(dayTitle(date)) + '</h3>' + cards + '</section>';
    }).join('');
    var filters = [['all', 'All Stores'], ['Chevron', 'Chevron'], ['OutRun', 'OutRun']].map(function (o) {
      return '<button type="button" data-store-filter="' + o[0] + '" aria-pressed="' + (state.storeFilter === o[0] ? 'true' : 'false') + '">' + o[1] + '</button>';
    }).join('');
    shell(weekNav() + '<div class="nav filters" aria-label="Store">' + filters + '</div>' +
      '<div class="hours-bar" id="hours-bar" data-hours="' + fmtH(hours) + '" data-max="40"><strong>Selected: ' + shortHours(hours) + 'h / 40h max</strong><div class="track" aria-hidden="true"><div class="fill' + (hours > 40 ? ' over' : '') + '" style="width:' + pct + '%"></div></div></div>' +
      '<div id="pick-list">' + (days || '<p class="card">No shifts for that store this week.</p>') + '</div>');
  }
  function renderSchedule() {
    var today = String(state.now || '').slice(0, 10);
    var byId = indexBy(allSlots(), 'id');
    var mine = (state.db.requests || []).filter(function (r) {
      if (emailKey(r.email) !== emailKey(state.user.email)) return false;
      if (r.status === 'rejected' || r.status === 'dropped' || r.status === 'removed' || r.status === 'replaced') return false;
      var slot = byId[r.slotId];
      if (!slot || (today && slot.date < today)) return false;
      if (r.kind === 'backup') return r.status === 'submitted' || r.status === 'proposed';
      return r.status === 'approved' || r.status === 'submitted' || r.status === 'proposed';
    }).sort(function (a, b) {
      var sa = byId[a.slotId], sb = byId[b.slotId];
      if (sa.date !== sb.date) return sa.date < sb.date ? -1 : 1;
      return sa.start < sb.start ? -1 : sa.start > sb.start ? 1 : 0;
    });
    function block(title, list) {
      var rows = list.map(function (r) {
        var slot = byId[r.slotId];
        var tag = r.status === 'approved' ? 'Approved' : (r.kind === 'backup' ? 'Pending · Backup #' + r.position : 'Pending');
        return '<article class="slot"><div class="slot-top"><p class="shift-line">' + h(shiftLine(slot)) + '</p><span class="pill ' + (r.status === 'approved' ? 'ok' : 'amber') + '">' + h(tag) + '</span></div><p>' + h(prettyDate(slot.date)) + '</p></article>';
      }).join('');
      return '<h2>' + title + '</h2>' + (rows || '<p class="muted">None yet.</p>');
    }
    var approved = mine.filter(function (r) { return r.status === 'approved' && r.kind === 'primary'; });
    var pending = mine.filter(function (r) { return !(r.status === 'approved' && r.kind === 'primary'); });
    shell('<section class="card"><h2>My Schedule</h2><p class="muted">Your upcoming approved and pending shifts.</p>' + block('Approved', approved) + block('Pending', pending) + '</section>');
  }
  function renderTeam() {
    var week = state.hoursWeek || P.mondayOf(String(state.now).slice(0, 10));
    state.hoursWeek = week;
    var punches = P.punchesForWeek(state.db.punches, week, '');
    var totals = P.weeklyTotals(punches);
    var rows = totals.map(function (t) {
      return '<tr data-employee="' + h(t.name) + '"><td>' + h(t.name) + '</td><td>' + fmtH(t.hours) + '</td><td>' + t.punches.length + '</td></tr>';
    }).join('');
    shell('<div class="banner" id="hours-banner">' + h(P.HOURS_BANNER) + '</div><section class="card"><div class="week-nav"><button type="button" class="btn secondary" id="hours-prev">Previous</button><h2 id="hours-label">' + h(shortDate(week) + ' – ' + shortDate(P.addDays(week, 6))) + '</h2><button type="button" class="btn secondary" id="hours-next">Next</button></div>' +
      '<p class="muted">Clock hours for the whole team. Overnight punches stay on the clock-in day.</p><div class="row"><button type="button" class="btn" id="export-csv">Export CSV</button><a class="btn secondary" href="' + h(scheduleUrl()) + '">Staff Schedule</a></div>' +
      '<table id="team-hours"><thead><tr><th>Employee</th><th>Hours</th><th>Punches</th></tr></thead><tbody>' + (rows || '<tr><td colspan="3">No punches this week.</td></tr>') + '</tbody></table></section>');
  }
  function renderReview() {
    var week = ensureWeek(state.weekStart);
    var byId = indexBy(week.slots, 'id');
    var cards = (state.db.requests || []).filter(function (r) {
      return r.weekStart === week.weekStart && r.kind === 'primary' && (r.status === 'submitted' || r.status === 'proposed' || r.status === 'approved');
    }).map(function (r) {
      var slot = byId[r.slotId];
      if (!slot) return '';
      var proposal = r.proposedName ? '<p>Proposed: <b>' + h(r.proposedName) + '</b>' + (r.managerNote ? ' · ' + h(r.managerNote) : '') + '</p>' : '';
      return '<article class="pick-card" data-request-card data-request-id="' + h(r.id) + '" data-slot-name="' + h(slot.name) + '"><div class="slot-top"><h3>' + h(shortDate(slot.date)) + ' · ' + h(shiftLine(slot)) + '</h3><span class="pill ' + (r.status === 'approved' ? 'ok' : 'amber') + '">' + h(r.status) + '</span></div><p>Primary: <b>' + h(r.name) + '</b></p>' + proposal +
        '<label>Propose a different employee</label><select data-propose-email>' + peopleOptions(r.proposedEmail) + '</select>' +
        '<label>Note</label><textarea data-propose-note placeholder="Why this change"></textarea>' +
        '<div class="row"><button type="button" class="btn" data-propose="' + h(r.id) + '">Propose edit</button><button type="button" class="btn secondary" data-remove="' + h(slot.id) + '">Remove primary</button></div></article>';
    }).join('');
    shell(weekNav() + '<section class="card"><h2>Review</h2><p class="muted">Propose a change. The owner approves or declines it, and approved shifts go on the Staff Schedule right away.</p><p><a class="btn secondary" href="' + h(scheduleUrl()) + '">Staff Schedule</a></p>' + (cards || '<p>No picks this week.</p>') + '</section>');
  }
  function hoursAside(email, week, slotId) {
    var end = P.addDays(week.weekStart, 6);
    var held = P.heldShifts(state.db.requests, allSlots(), email).filter(function (s) {
      return s.id !== slotId && s.date >= week.weekStart && s.date <= end;
    });
    return P.sumWeekHours(held, week.weekStart);
  }
  function renderApprove() {
    var week = ensureWeek(state.weekStart);
    var past = weekIsPast(week, state.now);
    var open = week.status === 'open';
    var dis = past ? ' disabled' : '';
    var accepting = '<div class="accept" id="accepting-picks" data-open="' + (open ? 'true' : 'false') + '"><span>Accepting Picks</span><div class="seg"><button type="button" id="picks-open" data-accepting="open" aria-pressed="' + (open ? 'true' : 'false') + '"' + dis + '>Open</button><button type="button" id="picks-closed" data-accepting="closed" aria-pressed="' + (!open ? 'true' : 'false') + '"' + dis + '>Closed</button></div></div>';
    var byId = indexBy(week.slots, 'id');
    var pending = (state.db.requests || []).filter(function (r) {
      return r.weekStart === week.weekStart && r.kind === 'primary' && (r.status === 'submitted' || r.status === 'proposed');
    }).sort(function (a, b) {
      var sa = byId[a.slotId], sb = byId[b.slotId];
      if (!sa || !sb) return 0;
      if (sa.date !== sb.date) return sa.date < sb.date ? -1 : 1;
      return sa.start < sb.start ? -1 : 1;
    });
    var cards = pending.map(function (r) {
      var slot = byId[r.slotId];
      if (!slot) return '';
      var personEmail = r.proposedEmail || r.email;
      var personName = r.proposedName || r.name;
      var add = P.shiftHours(slot.start, slot.end);
      var already = hoursAside(personEmail, week, slot.id);
      var math = shortHours(already) + 'h + ' + shortHours(add) + 'h = ' + shortHours(already + add) + 'h / 40h';
      var from = r.proposedName ? '<p class="muted">Picked by ' + h(r.name) + (r.managerNote ? ' · ' + h(r.managerNote) : '') + '</p>' : '';
      return '<article class="pick-card" data-request-card data-request-id="' + h(r.id) + '" data-slot-name="' + h(slot.name) + '"><h3>' + h(personName) + '</h3>' + from +
        '<p class="hours-math">' + h(math) + '</p><p class="shift-line">' + h(shiftLine(slot)) + '</p><p>' + h(prettyDate(slot.date)) + '</p>' +
        '<div class="decision"><button type="button" class="btn approve" data-approve="' + h(r.id) + '">Approve</button><button type="button" class="btn decline" data-decline="' + h(r.id) + '">Decline</button></div></article>';
    }).join('');
    var backupCards = (week.slots || []).filter(function (s) { return P.activeBackups(state.db.requests, s.id).length; }).map(function (slot) {
      var backups = P.activeBackups(state.db.requests, slot.id);
      var primary = P.activePrimary(state.db.requests, slot.id);
      var line = backups.map(function (b, i) { return '<p class="backup-line">Backup #' + (i + 1) + ' ' + h(b.name) + '</p>'; }).join('');
      return '<article class="pick-card" data-backup-card data-slot-name="' + h(slot.name) + '"><h3>' + h(shiftLine(slot)) + '</h3><p>' + h(prettyDate(slot.date)) + (primary ? ' · Primary: ' + h(primary.name) : '') + '</p>' + line + '<button type="button" class="btn big" data-promote="' + h(slot.id) + '">Promote Backup</button></article>';
    }).join('');
    var live = P.weekShiftsForSync(week, state.db.requests);
    var overview = '';
    if (state.overviewOpen) {
      var grid = P.rangeDays(week.weekStart, P.addDays(week.weekStart, 6)).map(function (date) {
        var stores = P.STORES.map(function (store) {
          var lines = (week.slots || []).filter(function (s) { return s.date === date && s.store === store; }).map(function (slot) {
            var primary = P.activePrimary(state.db.requests, slot.id);
            var who = 'Open', cls = 'is-open';
            if (primary && primary.status === 'approved') { who = primary.name; cls = 'is-approved'; }
            else if (primary) { who = primary.name; cls = 'is-pending'; }
            return '<p class="ov-shift ' + cls + '" data-slot-name="' + h(slot.name) + '" data-date="' + h(slot.date) + '" data-store="' + h(slot.store) + '"><b>' + h(fmtClock(slot.start)) + '–' + h(fmtClock(slot.end)) + '</b><span>' + h(who) + '</span></p>';
          }).join('');
          return '<h4>' + h(storeShort(store)) + '</h4>' + (lines || '<p class="muted">No shifts</p>');
        }).join('');
        return '<article class="ov-day"><h3>' + h(DOW[parseISO(date).getDay()] + ' ' + parseISO(date).getDate()) + '</h3>' + stores + '</article>';
      }).join('');
      overview = '<section class="card" id="week-overview" data-employees="' + h(live.map(function (s) { return s.employee; }).join('|')) + '"><h2>Week Overview</h2><p class="muted">Green names are approved and on the live Staff Schedule. Amber names are still waiting.</p><div class="overview">' + grid + '</div></section>';
    }
    var editor = '';
    if (!past) {
      var lines = (week.slots || []).map(function (s) {
        return '<div class="mini-slot" data-slot-name="' + h(s.name) + '" data-date="' + h(s.date) + '"><span>' + h(shortDate(s.date)) + ' · ' + h(storeShort(s.store)) + ' · ' + h(s.name) + '</span><button type="button" class="btn secondary" data-remove-slot-id="' + h(s.id) + '">Remove</button></div>';
      }).join('');
      editor = '<details class="drawer" id="edit-shifts"><summary id="edit-shifts-toggle">Edit Shifts &amp; Hours</summary><div class="drawer-body">' +
        '<p class="muted">Changes apply to this week only. Employees can pick as soon as Accepting Picks is Open.</p>' +
        '<div class="split"><div><label for="booking-open">Booking opens</label><input id="booking-open" type="datetime-local" value="' + h(week.bookingOpen) + '"></div><div><label for="booking-close">Booking closes</label><input id="booking-close" type="datetime-local" value="' + h(week.bookingClose) + '"></div></div>' +
        '<button type="button" class="btn secondary" id="save-booking">Save booking dates</button>' +
        '<h3>Add a shift</h3><div class="split"><div><label for="new-store">Store</label><select id="new-store"><option>Thomasville Chevron</option><option>Thomasville OutRun</option></select></div><div><label for="new-date">Date</label><input id="new-date" type="date" value="' + h(week.weekStart) + '"></div></div>' +
        '<label for="new-name">Shift name</label><input id="new-name" placeholder="Extra cover"><div class="split"><div><label for="new-start">Start</label><input id="new-start" type="time" value="09:00"></div><div><label for="new-end">End</label><input id="new-end" type="time" value="13:00"></div></div>' +
        '<label class="check"><input id="new-manager" type="checkbox"> Manager only</label>' +
        '<button type="button" class="btn" id="add-slot">Add shift</button><div class="mini-list">' + lines + '</div></div></details>';
    }
    var resetPanel = state.resetOpen ? '<section class="card" id="reset-panel"><h2>Reset</h2><p class="muted">Re-open a closed week, or clear a password so someone can sign in again.</p><div class="row"><button type="button" class="btn" id="reset-week"' + dis + '>Reset Week</button><button type="button" class="btn secondary" id="reset-password">Reset Employee Password</button></div></section>' : '';
    shell(weekNav() + '<section class="card controls">' + accepting + '<div class="row"><button type="button" class="btn secondary" id="reset-menu">Reset</button><a class="btn secondary" href="' + h(scheduleUrl()) + '">Staff Schedule</a><button type="button" class="btn secondary" id="toggle-overview" aria-pressed="' + (state.overviewOpen ? 'true' : 'false') + '">' + (state.overviewOpen ? 'Hide Week Overview' : 'Show Week Overview') + '</button></div></section>' +
      resetPanel + '<section class="card" id="approvals"><h2>Waiting for you</h2>' + (cards || '<p class="caught-up">No picks waiting. You\'re caught up.</p>') + '</section>' +
      (backupCards ? '<section class="card" id="backup-lists"><h2>Backup lists</h2><p class="muted">Promote Backup puts Backup #1 on the shift and on the live schedule.</p>' + backupCards + '</section>' : '') +
      overview + editor);
  }
  function renderDepartments() {
    var groups = (appConfig().DEPARTMENTS || []).map(function (g) {
      var links = (g.links || []).map(function (link) {
        return '<a href="' + h(link.url) + '" target="_blank" rel="noopener">' + h(link.name) + '<small>Opens the ' + h(g.name) + ' tool</small></a>';
      }).join('');
      return '<section class="card dept"><h2>' + h(g.name) + '</h2>' + links + '</section>';
    }).join('');
    shell(groups || '<p class="card">Department links are not configured.</p>');
  }
  function render() {
    if (!state.user) { renderLogin(); return; }
    if (state.view === 'admin') state.view = 'approve';
    if (!allowedView(state.view)) state.view = defaultView(state.user.role);
    if (state.view === 'pick') renderPick();
    else if (state.view === 'schedule') renderSchedule();
    else if (state.view === 'team') renderTeam();
    else if (state.view === 'review') renderReview();
    else if (state.view === 'approve') renderApprove();
    else if (state.view === 'departments') renderDepartments();
    else renderHours();
  }
  function goto(view) { state.view = view; state.flash = null; state.dialog = ''; if (history.replaceState) history.replaceState(null, '', '#' + view); render(); }
  function done(res, okText) {
    setFlash(res && res.ok ? 'ok' : 'warn', res && res.ok ? okText : (res && res.error ? res.error : 'Something went wrong.'));
    render();
  }
  function onClick(ev) {
    var t = ev.target.closest('button');
    if (!t) return;
    if (t.id === 'logout') { state.user = null; state.token = ''; state.dialog = ''; saveSession(); render(); return; }
    if (t.id === 'toggle-password') {
      var emailField = document.getElementById('login-email');
      if (emailField) state.login.email = emailField.value.trim();
      state.login.showPassword = !state.login.showPassword;
      render();
      return;
    }
    if (t.id === 'cancel-dialog') { state.dialog = ''; render(); return; }
    var roleBtn = t.getAttribute('data-demo-role');
    if (roleBtn) {
      var email = roleBtn === 'admin' ? 'varun.shah@gmail.com' : roleBtn === 'manager' ? 'danellj22@gmail.com' : roleBtn === 'support' ? 'rich.x0423@gmail.com' : 'miraclemcrae001@gmail.com';
      var person = personByEmail(state.db, email);
      if (person) signIn(person);
      return;
    }
    if (!state.user) return;
    var view = t.getAttribute('data-view');
    if (view) { goto(view); return; }
    var storeFilter = t.getAttribute('data-store-filter');
    if (storeFilter) { state.storeFilter = storeFilter; render(); return; }
    if (t.id === 'week-prev' || t.id === 'week-next') {
      state.weekStart = P.addDays(state.weekStart, t.id === 'week-next' ? 7 : -7);
      state.flash = null;
      if (state.user.role === 'admin') ensureWeek(state.weekStart);
      render();
      return;
    }
    if (t.id === 'hours-prev' || t.id === 'hours-next') {
      state.hoursWeek = P.addDays(state.hoursWeek, t.id === 'hours-next' ? 7 : -7);
      state.flash = null;
      if (!state.demo) {
        call('hours', { weekStart: state.hoursWeek }).then(function (res) {
          if (res.ok && state.db) state.db.punches = res.punches || [];
          render();
        });
        return;
      }
      render();
      return;
    }
    if (t.getAttribute('data-pick')) {
      var pickId = t.getAttribute('data-pick');
      call('submit', { weekStart: state.weekStart, picks: [{ slotId: pickId, mode: 'primary' }] }).then(function (res) {
        done(res, 'Picked. Waiting for approval.');
      });
      return;
    }
    if (t.getAttribute('data-join-waitlist')) {
      var joinId = t.getAttribute('data-join-waitlist');
      call('submit', { weekStart: state.weekStart, picks: [{ slotId: joinId, mode: 'backup' }] }).then(function (res) {
        done(res, 'You joined the backup list.');
      });
      return;
    }
    if (t.getAttribute('data-cancel')) {
      call('cancel', { weekStart: state.weekStart, slotId: t.getAttribute('data-cancel') }).then(function (res) {
        done(res, res && res.removedLive ? 'Pick canceled and removed from the live schedule.' : 'Pick canceled.');
      });
      return;
    }
    if (t.id === 'export-csv') {
      var csv = P.csvFromPunches(P.punchesForWeek(state.db.punches, state.hoursWeek, ''));
      var blob = new Blob([csv], { type: 'text/csv' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'varsa-hours-' + state.hoursWeek + '.csv';
      a.click();
      return;
    }
    if (t.getAttribute('data-propose')) {
      var card = t.closest('[data-request-card]');
      call('propose', { weekStart: state.weekStart, requestId: t.getAttribute('data-propose'), email: card.querySelector('[data-propose-email]').value, note: card.querySelector('[data-propose-note]').value }).then(function (res) {
        done(res, 'Proposal saved for admin approval.');
      });
      return;
    }
    if (t.getAttribute('data-remove')) {
      call('remove', { slotId: t.getAttribute('data-remove'), weekStart: state.weekStart }).then(function (res) {
        done(res, 'Removed from the schedule. Promote Backup if someone is waiting.');
      });
      return;
    }
    if (t.getAttribute('data-approve') || t.getAttribute('data-decline')) {
      var act = t.getAttribute('data-approve') ? 'approve' : 'reject';
      var id = t.getAttribute('data-approve') || t.getAttribute('data-decline');
      call(act, { requestId: id, weekStart: state.weekStart }).then(function (res) {
        done(res, act === 'approve' ? 'Approved. This shift is on the live Staff Schedule.' : 'Declined. It is off the live schedule.');
      });
      return;
    }
    if (t.getAttribute('data-promote')) {
      call('promote', { slotId: t.getAttribute('data-promote'), weekStart: state.weekStart }).then(function (res) {
        done(res, 'Backup #1 is now approved and on the live Staff Schedule.');
      });
      return;
    }
    if (t.getAttribute('data-accepting')) {
      var status = t.getAttribute('data-accepting') === 'open' ? 'open' : 'closed';
      call('setStatus', { weekStart: state.weekStart, status: status }).then(function (res) {
        done(res, status === 'open' ? 'Accepting picks is open.' : 'Accepting picks is closed.');
      });
      return;
    }
    if (t.id === 'reset-menu') { state.resetOpen = !state.resetOpen; state.dialog = ''; render(); return; }
    if (t.id === 'reset-week') { state.dialog = 'week'; render(); return; }
    if (t.id === 'reset-password') { state.dialog = 'password'; render(); return; }
    if (t.id === 'confirm-reset-week-go') {
      var clearPending = !!(document.getElementById('clear-pending') && document.getElementById('clear-pending').checked);
      call('resetWeek', { weekStart: state.weekStart, clearPending: clearPending }).then(function (res) {
        state.dialog = '';
        done(res, 'Week reset. Employees can pick again.' + (clearPending ? ' Pending picks were cleared.' : ''));
      });
      return;
    }
    if (t.id === 'confirm-reset-password-go') {
      var emailEl = document.getElementById('reset-password-email');
      var resetEmail = emailEl ? emailEl.value : '';
      call('resetPassword', { email: resetEmail }).then(function (res) {
        state.dialog = '';
        done(res, 'Password cleared for ' + (res && res.name ? res.name : 'that employee') + '. They can set a new one at sign in.');
      });
      return;
    }
    if (t.id === 'toggle-overview') { state.overviewOpen = !state.overviewOpen; render(); return; }
    if (t.id === 'save-booking') {
      call('saveWeek', { weekStart: state.weekStart, patch: { bookingOpen: document.getElementById('booking-open').value, bookingClose: document.getElementById('booking-close').value } }).then(function (res) {
        done(res, 'Booking dates saved for this week.');
      });
      return;
    }
    if (t.id === 'add-slot') {
      var current = weekByStart(state.weekStart);
      var slots = (current.slots || []).concat([{
        id: '',
        store: document.getElementById('new-store').value,
        date: document.getElementById('new-date').value,
        name: document.getElementById('new-name').value,
        start: document.getElementById('new-start').value,
        end: document.getElementById('new-end').value,
        managerOnly: !!(document.getElementById('new-manager') && document.getElementById('new-manager').checked),
        cashierEligible: !(document.getElementById('new-manager') && document.getElementById('new-manager').checked)
      }]);
      call('saveWeek', {
        weekStart: state.weekStart,
        patch: { slots: slots, bookingOpen: document.getElementById('booking-open').value, bookingClose: document.getElementById('booking-close').value }
      }).then(function (res) { done(res, 'Shift added for this week only.'); });
      return;
    }
    if (t.getAttribute('data-remove-slot-id')) {
      var removeId = t.getAttribute('data-remove-slot-id');
      var base = weekByStart(state.weekStart);
      var nextSlots = (base.slots || []).filter(function (s) { return s.id !== removeId; });
      call('saveWeek', { weekStart: state.weekStart, patch: { slots: nextSlots } }).then(function (res) {
        done(res, 'Shift removed from this week.');
      });
    }
  }
  function onChange(ev) {
    var sel = ev.target;
    if (sel && sel.id === 'demo-person') {
      var person = personByEmail(state.db, sel.value);
      if (person) signIn(person);
    }
  }
  function emptyLogin(view) {
    return { view: view || 'signin', email: state.login.email || '', error: '', notice: '', showPassword: false, resetReady: false };
  }
  function saveDemoPassword(email, password) {
    return sha256Hex(P.passwordMaterial('reg-' + emailKey(email), password)).then(function (hex) {
      var existing = userByEmail(state.db, email);
      if (existing) {
        existing.salt = 'reg-' + emailKey(email);
        existing.hash = hex;
        existing.failed = 0;
        existing.lockedUntil = '';
      } else {
        state.db.users.push({ email: email, salt: 'reg-' + emailKey(email), hash: hex, failed: 0, lockedUntil: '' });
      }
      saveDemo();
    });
  }
  function onSubmit(ev) {
    var form = ev.target;
    if (!form || form.id !== 'login-form') return;
    ev.preventDefault();
    var emailEl = document.getElementById('login-email');
    var email = emailEl ? emailEl.value.trim() : state.login.email;
    state.login.email = email;
    state.login.error = '';
    state.login.notice = '';
    if (!email) { state.login.error = 'Enter your email.'; render(); return; }
    var password = (document.getElementById('login-password') || {}).value || '';
    var password2 = (document.getElementById('login-password2') || {}).value || '';
    var view = state.login.view || 'signin';
    if (view === 'create') {
      if (password.length < 8) { state.login.error = 'Use at least 8 characters.'; render(); return; }
      if (password !== password2) { state.login.error = 'Those passwords do not match.'; render(); return; }
      call('lookup', { email: email }).then(function (res) {
        if (!res.ok) { state.login.error = res.error; render(); return; }
        if (!res.found) { state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
        if (res.hasPassword) { state.login.error = 'That email already has a password. Sign in, or use Forgot password.'; render(); return; }
        if (state.demo) {
          saveDemoPassword(email, password).then(function () { signIn(personByEmail(state.db, email)); });
          return;
        }
        postJson('register', { email: email, password: password }).then(function (reg) {
          if (!reg.ok) { state.login.error = reg.error; render(); return; }
          applyBundle(reg);
          state.view = defaultView(state.user.role);
          render();
        });
      });
      return;
    }
    if (view === 'forgot') {
      if (!state.login.resetReady) {
        call('lookup', { email: email }).then(function (res) {
          if (!res.ok) { state.login.error = res.error; render(); return; }
          if (!res.found) { state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
          if (!res.hasPassword) {
            state.login.view = 'create';
            state.login.notice = 'This email does not have a password yet. Create an account to get started.';
            render();
            return;
          }
          var send = state.demo ? call('forgotPassword', { email: email }) : postJson('forgotPassword', { email: email });
          send.then(function (forgot) {
            if (!forgot || !forgot.ok) {
              var msg = (forgot && forgot.error) || 'The reset email could not be sent.';
              if (/unknown action/i.test(msg)) msg = 'Ask an owner to reset your password from Employee Portal Admin. After that, use Create an account.';
              state.login.error = msg;
              render();
              return;
            }
            state.login.resetReady = true;
            state.login.notice = forgot.message || 'Check your email for a 6-digit reset code.';
            render();
          });
        });
        return;
      }
      var code = ((document.getElementById('login-code') || {}).value || '').trim();
      if (!/^\d{6}$/.test(code)) { state.login.error = 'Enter the 6-digit reset code.'; render(); return; }
      if (password.length < 8) { state.login.error = 'Use at least 8 characters.'; render(); return; }
      if (password !== password2) { state.login.error = 'Those passwords do not match.'; render(); return; }
      if (state.demo) {
        if (code !== (state.login.demoCode || '246800')) { state.login.error = 'That reset code does not match. Try again.'; render(); return; }
        saveDemoPassword(email, password).then(function () { signIn(personByEmail(state.db, email)); });
        return;
      }
      postJson('resetPasswordWithCode', { email: email, code: code, password: password }).then(function (reset) {
        if (!reset.ok) { state.login.error = reset.error; render(); return; }
        applyBundle(reset);
        state.view = defaultView(state.user.role);
        render();
      });
      return;
    }
    if (!password) { state.login.error = 'Enter your password.'; render(); return; }
    if (state.demo) {
      var user = userByEmail(state.db, email);
      var who = personByEmail(state.db, email);
      if (!who) { state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
      if (!user) { state.login.error = 'This email does not have a password yet. Use Create an account.'; render(); return; }
      sha256Hex(P.passwordMaterial(user.salt, password)).then(function (hex) {
        if (!sameHex(hex, user.hash)) { state.login.error = 'That password does not match. Try again.'; render(); return; }
        signIn(who);
      });
      return;
    }
    postJson('login', { email: email, password: password }).then(function (res) {
      if (!res.ok) {
        state.login.error = res.needsPassword ? 'This email does not have a password yet. Use Create an account.' : (res.error || 'Sign in failed. Try again.');
        render();
        return;
      }
      applyBundle(res);
      state.view = defaultView(state.user.role);
      render();
    });
  }
  function onAuthLink(ev) {
    var link = ev.target.closest('a');
    if (!link || (link.id !== 'goto-create' && link.id !== 'goto-forgot' && link.id !== 'goto-signin')) return;
    ev.preventDefault();
    var emailEl = document.getElementById('login-email');
    if (emailEl) state.login.email = emailEl.value.trim();
    if (link.id === 'goto-create') state.login = emptyLogin('create');
    else if (link.id === 'goto-forgot') state.login = emptyLogin('forgot');
    else state.login = emptyLogin('signin');
    render();
  }
  document.getElementById('app').addEventListener('click', onClick);
  document.getElementById('app').addEventListener('click', onAuthLink);
  document.getElementById('app').addEventListener('change', onChange);
  document.getElementById('app').addEventListener('submit', onSubmit);
  state.demo = qs('demo') === '1';
  state.now = state.demo ? ((appConfig().DEMO_NOW) || DEMO_NOW) : localToday();
  state.weekStart = P.upcomingWeekStart(state.now);
  var hash = (location.hash || '').replace(/^#/, '');
  if (hash === 'admin') hash = 'approve';
  if (hash) state.view = hash;
  if (state.demo) {
    state.db = loadDemo();
    var saved = loadSession();
    if (saved) { state.user = saved.user; state.token = saved.token; }
    if (!hash && state.user) state.view = defaultView(state.user.role);
    state.hoursWeek = P.mondayOf(String(state.now).slice(0, 10));
    render();
  } else {
    var existing = loadSession();
    if (existing && existing.token) {
      state.token = existing.token;
      postJson('load', { token: existing.token }).then(function (res) {
        if (!res.ok) { state.token = ''; render(); return; }
        applyBundle(res);
        render();
      });
    } else render();
  }
})(typeof window !== 'undefined' ? window : global);
