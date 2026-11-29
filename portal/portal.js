/* Varsa Group unified employee portal.
   Pure rules are on VARSA_PORTAL so node tests and PortalApi.gs stay aligned.
   Overnight shifts are dated by the clock-in day. */
(function (root) {
  'use strict';

  var STORES = ['Thomasville Chevron', 'Thomasville OutRun'];
  var ADMIN_EMAILS = ['varun.shah@gmail.com', 'sancharighosh1980@gmail.com'];
  var LEADER_KEYS = ['manager', 'mgr', 'leader', 'owner', 'ceo', 'director'];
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
    locked: 'Locked & Published'
  };
  var TRANSITIONS = {
    draft: ['open', 'review'],
    open: ['draft', 'review', 'locked'],
    review: ['open', 'locked'],
    locked: ['review']
  };
  var PERMS = {
    cashier: { 'hours.self': 1, pick: 1, 'schedule.self': 1 },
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
  function canonicalRole(role) {
    var s = String(role == null ? '' : role).trim().toLowerCase();
    if (!s) return '';
    var i;
    for (i = 0; i < LEADER_KEYS.length; i++) if (s.indexOf(LEADER_KEYS[i]) !== -1) return 'manager';
    if (s === 'cashier') return 'cashier';
    return '';
  }
  function portalRole(person) {
    var email = emailKey(person && person.email);
    var admins = adminEmails();
    if (admins.indexOf(email) !== -1) return 'admin';
    if (canonicalRole(person && (person.title || person.role)) === 'manager') return 'manager';
    return 'cashier';
  }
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
    if (role === 'cashier' && day > MAX_DAY_HOURS + 1e-9) {
      violations.push({ code: 'day_cap', message: 'Max 8 hours/day. ' + prettyDate(shift.date) + ' would be ' + fmtH(day) + ' hours across Thomasville Chevron and Thomasville OutRun. The limit is 8.' });
    }
    if (role === 'cashier' && week > MAX_WEEK_HOURS + 1e-9) {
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
    if (shift.managerOnly && role === 'cashier') {
      violations.push({ code: 'manager_only', message: 'Manager-only shift. ' + (shift.name || 'This shift') + ' at ' + shift.store + ' cannot be claimed by a cashier.' });
    } else if (shift.cashierEligible === false && role === 'cashier') {
      violations.push({ code: 'not_eligible', message: 'Cashiers are not eligible for ' + (shift.name || 'this shift') + ' at ' + shift.store + '.' });
    }
    return { ok: violations.length === 0, violations: violations };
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
  function fail(message, requests, extra) {
    var o = { ok: false, error: message, violations: [], requests: requests };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  function submitPicks(allSlots, requests, person, picks, week, nowLocal) {
    if (!person || !can(person.role, 'pick')) return fail('Your role cannot pick shifts.', requests);
    if (!week) return fail('Choose a week.', requests);
    if (week.status === 'locked') return fail('This week is locked. Picks cannot be changed.', requests);
    if (week.status !== 'open') return fail('This week is not open for selection.', requests);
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
    return { weekStart: monday, status: 'draft', bookingOpen: booking.bookingOpen, bookingClose: booking.bookingClose, slots: buildDefaultSlots(monday) };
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
      if (week.status !== 'draft') return { ok: false, error: 'Shift slots can be edited only while the week is Draft.' };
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
      punch('porshia_robinson10@yahoo.com', 'Porshia Robinson', '2026-12-02', chev, '2:00 PM', '', '', 'Missing logout')
    ];
    db.published[past.weekStart] = weekShiftsForSync(past, []);
    return db;
  }

  root.VARSA_PORTAL = {
    STORES: STORES, ADMIN_EMAILS: ADMIN_EMAILS, DEFAULT_TEMPLATE: DEFAULT_TEMPLATE,
    MAX_DAY_HOURS: MAX_DAY_HOURS, MAX_WEEK_HOURS: MAX_WEEK_HOURS, MIN_REST_HOURS: MIN_REST_HOURS,
    FIRST_WEEK: FIRST_WEEK, DEMO_NOW: DEMO_NOW, DEMO_SALT: DEMO_SALT, DEMO_PASSWORD: DEMO_PASSWORD,
    DEMO_PASSWORD_HASH: DEMO_PASSWORD_HASH, HOURS_BANNER: HOURS_BANNER, STATUS_LABEL: STATUS_LABEL,
    canonicalRole: canonicalRole, portalRole: portalRole, can: can, passwordMaterial: passwordMaterial,
    mondayOf: mondayOf, addDays: addDays, toISO: toISO, parseISO: parseISO, rangeDays: rangeDays,
    toMin: toMin, normTime: normTime, minutesBetween: minutesBetween, shiftHours: shiftHours,
    intervalOf: intervalOf, shiftLabel: shiftLabel, fmtH: fmtH, fmtTime: fmtTime, prettyDate: prettyDate,
    sumDayHours: sumDayHours, sumWeekHours: sumWeekHours, validateAssignment: validateAssignment,
    heldShifts: heldShifts, activePrimary: activePrimary, activeBackups: activeBackups,
    submitPicks: submitPicks, dropPrimary: dropPrimary, removePrimary: removePrimary,
    promoteBackup: promoteBackup, proposeEdit: proposeEdit, decideRequest: decideRequest,
    buildWeek: buildWeek, buildDefaultSlots: buildDefaultSlots, patchWeek: patchWeek,
    weekShiftsForSync: weekShiftsForSync, bookingAllows: bookingAllows, defaultBooking: defaultBooking,
    punchesForWeek: punchesForWeek, weeklyTotals: weeklyTotals, csvFromPunches: csvFromPunches,
    seedDemoDb: seedDemoDb, rosterPeople: rosterPeople, clone: clone, emailKey: emailKey
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VARSA_PORTAL;
  if (!root.document) return;

  var P = root.VARSA_PORTAL;
  var DEMO_KEY = 'varsa.portal.demo.v1';
  var SESSION_KEY = 'varsa.portal.session.v1';
  var state = {
    demo: false, now: DEMO_NOW, token: '', user: null, db: null, view: 'hours',
    weekStart: FIRST_WEEK, hoursWeek: '', staged: {}, pickFilter: 'all',
    login: { email: '', step: 'email', error: '', name: '' }, flash: null, busy: false
  };

  function h(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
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
    var weeks = (state.db && state.db.weeks) || [], i;
    for (i = 0; i < weeks.length; i++) if (weeks[i].weekStart === start) return weeks[i];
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
    saveSession();
  }
  function demoResult(action, payload) {
    var db = state.db;
    var now = state.now;
    if (action === 'lookup') {
      var person = personByEmail(db, payload.email);
      if (!person) return { ok: true, found: false };
      return { ok: true, found: true, hasPassword: !!userByEmail(db, person.email), name: person.name };
    }
    if (action === 'hours') {
      var email = state.user && state.user.role === 'cashier' ? state.user.email : (payload.email || '');
      if (state.user && state.user.role === 'cashier') email = state.user.email;
      var list = P.punchesForWeek(db.punches, payload.weekStart || state.hoursWeek, state.user && state.user.role === 'cashier' ? state.user.email : '');
      return { ok: true, punches: list };
    }
    if (action === 'submit') {
      var week = weekByStart(payload.weekStart);
      var res = P.submitPicks(allSlots(), db.requests, state.user, payload.picks, week, now);
      if (res.ok) { db.requests = res.requests; saveDemo(); }
      return res;
    }
    if (action === 'drop') {
      var dropped = P.dropPrimary(db.requests, state.user, payload.slotId, weekByStart(payload.weekStart), now);
      if (dropped.ok) { db.requests = dropped.requests; saveDemo(); }
      return dropped;
    }
    if (action === 'remove') {
      var removed = P.removePrimary(db.requests, state.user, payload.slotId, now);
      if (removed.ok) { db.requests = removed.requests; saveDemo(); }
      return removed;
    }
    if (action === 'promote') {
      var promoted = P.promoteBackup(allSlots(), db.requests, state.user, payload.slotId, now);
      if (promoted.ok) { db.requests = promoted.requests; saveDemo(); }
      return promoted;
    }
    if (action === 'propose') {
      var proposedPerson = personByEmail(db, payload.email);
      var proposed = P.proposeEdit(allSlots(), db.requests, state.user, payload.requestId, proposedPerson, payload.note, now);
      if (proposed.ok) { db.requests = proposed.requests; saveDemo(); }
      return proposed;
    }
    if (action === 'approve' || action === 'reject') {
      var decided = P.decideRequest(allSlots(), db.requests, state.user, payload.requestId, action === 'approve' ? 'approve' : 'reject', payload.note || '', now);
      if (decided.ok) { db.requests = decided.requests; saveDemo(); }
      return decided;
    }
    if (action === 'saveWeek' || action === 'setStatus') {
      var target = weekByStart(payload.weekStart) || ensureWeek(payload.weekStart);
      var patch = action === 'setStatus' ? { status: payload.status, bookingOpen: payload.bookingOpen, bookingClose: payload.bookingClose } : payload.patch;
      var saved = P.patchWeek(target, patch || {}, state.user.role, now);
      if (!saved.ok) return saved;
      var weeks = db.weeks.map(function (w) { return w.weekStart === saved.week.weekStart ? saved.week : w; });
      db.weeks = weeks;
      var shifts = [];
      if (saved.week.status === 'locked') {
        shifts = P.weekShiftsForSync(saved.week, db.requests);
        db.published[saved.week.weekStart] = shifts;
      }
      saveDemo();
      return { ok: true, week: saved.week, shifts: shifts };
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
  function signIn(person) {
    state.user = { email: person.email, name: person.name, empId: person.empId, role: person.role, title: person.title };
    state.token = state.demo ? 'demo:' + person.email : state.token;
    state.staged = {};
    state.login.error = '';
    if (!state.hoursWeek) state.hoursWeek = P.mondayOf(String(state.now).slice(0, 10));
    saveSession();
    render();
  }
  function viewsFor(role) {
    var v = [
      { id: 'hours', label: 'My Hours' },
      { id: 'pick', label: 'Pick Shifts' },
      { id: 'schedule', label: 'My Schedule' }
    ];
    if (can(role, 'hours.team')) v.push({ id: 'team', label: 'Team Hours' });
    if (can(role, 'review.propose')) v.push({ id: 'review', label: 'Review' });
    if (can(role, 'week.edit')) v.push({ id: 'admin', label: 'Week & Approvals' });
    if (can(role, 'departments')) v.push({ id: 'departments', label: 'Departments' });
    return v;
  }
  function roleName(role) { return role === 'admin' ? 'Admin' : role === 'manager' ? 'Store Manager' : 'Cashier'; }
  function subtitle(user) {
    var role = roleName(user.role);
    var title = String(user.title || '');
    var extra = title && title.toLowerCase() !== role.toLowerCase() ? ' · ' + title : '';
    return role + extra + ' · Thomasville Chevron and Thomasville OutRun';
  }
  function demoBar() {
    if (!state.demo) return '';
    var people = (state.db && state.db.people) || [];
    var opts = people.map(function (p) {
      var sel = state.user && emailKey(state.user.email) === emailKey(p.email) ? ' selected' : '';
      return '<option value="' + h(p.email) + '"' + sel + '>' + h(p.name) + ' · ' + h(roleName(p.role)) + '</option>';
    }).join('');
    return '<div class="demo"><p><b>Demo mode.</b> Sample roster and a clock fixed at Wed Dec 2, 2026, 3:00 PM CST, inside the booking window. Password for sample employees: portal-demo. Letavia Evans is a first-time registration.</p>' +
      '<div class="who"><button type="button" class="btn secondary" data-demo-role="cashier">Cashier</button>' +
      '<button type="button" class="btn secondary" data-demo-role="manager">Store Manager</button>' +
      '<button type="button" class="btn secondary" data-demo-role="admin">Admin</button>' +
      '<select id="demo-person" aria-label="Demo employee">' + opts + '</select></div></div>';
  }
  function flashHtml() {
    if (!state.flash) return '';
    return '<div class="flash ' + h(state.flash.kind || '') + '" id="flash" role="status">' + h(state.flash.text) + '</div>';
  }
  function setFlash(kind, text) { state.flash = text ? { kind: kind, text: text } : null; }
  function renderLogin() {
    var step = state.login.step;
    var fields = '<label for="login-email">Work email</label><input id="login-email" type="email" autocomplete="username" value="' + h(state.login.email) + '" placeholder="name@email.com"' + (step === 'email' ? '' : ' readonly') + '>';
    if (step === 'password') {
      fields += '<p>Welcome back, ' + h(state.login.name) + '.</p><label for="login-password">Password</label><input id="login-password" type="password" autocomplete="current-password">';
    }
    if (step === 'register') {
      fields += '<p>First time for ' + h(state.login.name) + '. Create a password for My Hours, shift picks, and your schedule.</p>' +
        '<label for="login-password">New password</label><input id="login-password" type="password" autocomplete="new-password">' +
        '<label for="login-password2">Confirm password</label><input id="login-password2" type="password" autocomplete="new-password">';
    }
    var button = step === 'email'
      ? '<button class="btn block" id="login-continue" type="submit">Continue</button>'
      : '<button class="btn block" id="login-submit" type="submit">' + (step === 'register' ? 'Create password and sign in' : 'Sign in') + '</button>';
    if (step !== 'email') button += '<button class="btn secondary block" id="login-back" type="button" style="margin-top:8px">Use a different email</button>';
    var err = state.login.error ? '<div class="flash warn" role="alert">' + h(state.login.error) + '</div>' : '';
    document.getElementById('app').innerHTML = '<div class="wrap"><header class="hero"><p class="brand">Varsa Group</p><h1>Employee Portal</h1><p>Thomasville Chevron and Thomasville OutRun. Hours, shift picks, and your schedule use one login.</p></header>' +
      demoBar() + '<form class="card" id="login-form">' + fields + err + button + '</form>' +
      '<p class="foot">Varsa Group · Thomasville Chevron · Thomasville OutRun</p></div>';
  }
  function shell(body) {
    var views = viewsFor(state.user.role);
    var nav = views.map(function (v) {
      return '<button type="button" data-view="' + v.id + '" aria-pressed="' + (state.view === v.id ? 'true' : 'false') + '">' + h(v.label) + '</button>';
    }).join('');
    document.getElementById('app').innerHTML = '<div class="wrap"><header class="hero"><div class="top"><p class="brand">Varsa Group</p><button type="button" class="ghost" id="logout">Log out</button></div>' +
      '<h1>' + h(state.user.name) + '</h1><p>' + h(subtitle(state.user)) + '</p></header>' +
      demoBar() + '<nav class="nav" aria-label="Portal">' + nav + '</nav>' + flashHtml() + body +
      '<p class="foot">Varsa Group · Thomasville Chevron · Thomasville OutRun</p></div>';
  }
  function weekNav() {
    var week = ensureWeek(state.weekStart);
    state.weekStart = week.weekStart;
    var label = shortDate(week.weekStart) + ' – ' + shortDate(P.addDays(week.weekStart, 6)) + ', ' + week.weekStart.slice(0, 4);
    return '<div class="row" style="margin-top:12px;align-items:center"><button type="button" class="btn secondary" id="week-prev">Previous week</button><strong id="week-label">' + h(label) + '</strong><button type="button" class="btn secondary" id="week-next">Next week</button><span class="pill ' + (week.status === 'locked' ? 'ok' : week.status === 'open' ? 'blue' : 'amber') + '">' + h(STATUS_LABEL[week.status] || week.status) + '</span></div>';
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
        return '<article class="punch" data-punch="' + h(p.date) + '"><header class="person"><h4>' + h(p.store) + '</h4><span class="pill ' + (String(p.status).indexOf('Missing') >= 0 ? 'amber' : 'ok') + '">' + h(p.status || '') + '</span></header><p>Clock in ' + h(p.clockIn || '—') + ' · Clock out ' + h(p.clockOut || '—') + '</p><p><b>' + (p.hours === '' || p.hours == null ? 'Hours pending' : fmtH(p.hours) + ' h') + '</b></p></article>';
      }).join('');
      return '<section class="day"><h3>' + h(prettyDate(date)) + '</h3>' + (rows || '<p class="muted">No punches this day.</p>') + '</section>';
    }).join('');
    shell('<div class="banner" id="hours-banner">' + h(P.HOURS_BANNER) + '</div>' +
      '<div class="card"><div class="row" style="align-items:center"><button type="button" class="btn secondary" id="hours-prev">Previous week</button><h2 id="hours-label" style="margin:0">' + h(shortDate(week) + ' – ' + shortDate(P.addDays(week, 6))) + '</h2><button type="button" class="btn secondary" id="hours-next">Next week</button></div>' +
      '<p class="muted">Pay week is Monday through Sunday. An overnight shift stays on the clock-in day.</p><div class="total" id="week-total">' + fmtH(total) + ' h</div><p class="muted">Weekly total</p>' + days + '</div>');
  }
  function stagedSlots() {
    var byId = indexBy(allSlots(), 'id');
    return Object.keys(state.staged).map(function (id) { return byId[id]; }).filter(function (s) { return s && state.staged[s.id] === 'primary'; });
  }
  function preview(slot) {
    var held = P.heldShifts(state.db.requests, allSlots(), state.user.email).concat(stagedSlots());
    return P.validateAssignment(slot, held, state.user);
  }
  function projectedHours(week) {
    var held = P.heldShifts(state.db.requests, allSlots(), state.user.email).filter(function (s) { return s.date >= week.weekStart && s.date <= P.addDays(week.weekStart, 6); });
    var extra = stagedSlots().filter(function (s) {
      return s.date >= week.weekStart && s.date <= P.addDays(week.weekStart, 6) && !held.some(function (hld) { return hld.id === s.id; });
    });
    return P.sumWeekHours(held.concat(extra), week.weekStart);
  }
  function renderPick() {
    var week = ensureWeek(state.weekStart);
    var hours = projectedHours(week);
    var pct = Math.min(100, (hours / P.MAX_WEEK_HOURS) * 100);
    var open = week.status === 'open' && P.bookingAllows(week, state.now);
    var days = P.rangeDays(week.weekStart, P.addDays(week.weekStart, 6)).map(function (date) {
      var cards = week.slots.filter(function (s) { return s.date === date; }).map(function (slot) {
        var issues = preview(slot);
        var backups = P.activeBackups(state.db.requests, slot.id);
        var primary = P.activePrimary(state.db.requests, slot.id);
        var mine = ownActive(state.db.requests, state.user.email, slot.id);
        var attention = !issues.ok || backups.length;
        if (state.pickFilter === 'open' && (primary || !issues.ok)) return '';
        if (state.pickFilter === 'blocked' && issues.ok) return '';
        if (state.pickFilter === 'attention' && !attention) return '';
        var guard = issues.ok ? '' : '<p class="guard" data-guard-codes="' + h(issues.violations.map(function (v) { return v.code; }).join(' ')) + '">' + issues.violations.map(function (v) { return h(v.message); }).join('<br>') + '</p>';
        var wait = backups.length ? '<ol class="wait">' + backups.map(function (b, i) { return '<li>Backup #' + (i + 1) + ' ' + h(b.name) + '</li>'; }).join('') + '</ol>' : '';
        var iv = P.intervalOf(slot.date, slot.start, slot.end);
        var who = primary ? '<p>Primary: <b>' + h(primary.name) + '</b> · ' + h(primary.status) + '</p>' : '<p>Open primary slot · ' + fmtH(P.shiftHours(slot.start, slot.end)) + ' h</p>';
        var staged = state.staged[slot.id];
        var actions = '';
        if (mine && mine.kind === 'primary' && open) actions = '<button type="button" class="btn secondary" data-drop="' + h(slot.id) + '">Drop this pick</button>';
        else if (mine) actions = '<p class="muted">You are ' + (mine.kind === 'backup' ? 'Backup #' + mine.position : mine.status) + '.</p>';
        else if (!open) actions = '<p class="muted">' + (week.status === 'locked' ? 'Locked. Picks stay as published.' : 'Picks are closed for this week.') + '</p>';
        else if (!issues.ok) actions = '<button type="button" class="btn amber" disabled>Blocked</button>';
        else if (!primary) actions = '<button type="button" class="btn' + (staged === 'primary' ? '' : ' secondary') + '" data-stage="primary" data-slot-id="' + h(slot.id) + '">' + (staged === 'primary' ? 'Selected' : 'Select shift') + '</button>';
        else actions = '<button type="button" class="btn' + (staged === 'backup' ? '' : ' secondary') + '" data-stage="backup" data-slot-id="' + h(slot.id) + '" data-join-waitlist="' + h(slot.id) + '">' + (staged === 'backup' ? 'Selected for waitlist' : 'Join backup waitlist') + '</button>';
        return '<article class="slot" data-slot-id="' + h(slot.id) + '" data-date="' + h(slot.date) + '" data-slot-name="' + h(slot.name) + '" data-store="' + h(slot.store) + '"><header><h4>' + h(slot.store.replace('Thomasville ', '')) + ' · ' + h(slot.name) + '</h4>' +
          (slot.managerOnly ? '<span class="pill amber">Manager only</span>' : '<span class="pill">' + fmtH(P.shiftHours(slot.start, slot.end)) + ' h</span>') +
          '</header><p>' + h(P.fmtTime(slot.start)) + ' – ' + h(P.fmtTime(slot.end)) + (iv && iv.overnight ? ' next day' : '') + '</p>' + who + wait + guard + '<div class="row" style="margin-top:8px">' + actions + '</div></article>';
      }).join('');
      if (!cards) return '';
      return '<section class="day"><h3>' + h(prettyDate(date)) + '</h3>' + cards + '</section>';
    }).join('');
    var stagedCount = Object.keys(state.staged).length;
    shell(weekNav() + '<div class="hours-bar" id="hours-bar" data-hours="' + fmtH(hours) + '" data-max="40"><div class="row" style="justify-content:space-between"><strong>This week</strong><span>' + fmtH(hours) + ' of 40 hours</span></div><div class="track" aria-hidden="true"><div class="fill' + (hours > 40 ? ' over' : '') + '" style="width:' + pct + '%"></div></div><p class="muted" style="margin:8px 0 0">Selected shifts are included. The bar counts both stores together.</p></div>' +
      '<div class="nav" aria-label="Shift filter"><button type="button" data-pick-filter="all" aria-pressed="' + (state.pickFilter === 'all') + '">All</button><button type="button" data-pick-filter="open" aria-pressed="' + (state.pickFilter === 'open') + '">Open</button><button type="button" data-pick-filter="blocked" aria-pressed="' + (state.pickFilter === 'blocked') + '">Blocked</button><button type="button" data-pick-filter="attention" aria-pressed="' + (state.pickFilter === 'attention') + '">Blocked &amp; waitlist</button></div>' +
      '<div id="pick-list">' + (days || '<p class="card">No shifts in this filter.</p>') + '</div>' +
      '<div class="sticky-submit"><button type="button" class="btn block" id="submit-picks"' + (stagedCount && open ? '' : ' disabled') + '>Submit ' + stagedCount + ' selected</button></div>');
  }
  function renderSchedule() {
    var week = ensureWeek(state.weekStart);
    var mine = (state.db.requests || []).filter(function (r) {
      return r.weekStart === week.weekStart && emailKey(r.email) === emailKey(state.user.email) && r.status !== 'rejected' && r.status !== 'dropped' && r.status !== 'removed' && r.status !== 'replaced';
    });
    var byId = indexBy(week.slots, 'id');
    function lines(list) {
      if (!list.length) return '<p class="muted">None this week.</p>';
      return list.map(function (r) {
        var slot = byId[r.slotId];
        if (!slot) return '';
        var backup = r.kind === 'backup' ? ' · Backup #' + r.position : '';
        return '<article class="slot"><header><h4>' + h(slot.store.replace('Thomasville ', '')) + ' · ' + h(slot.name) + '</h4><span class="pill ' + (r.status === 'approved' ? 'ok' : 'amber') + '">' + h(r.status) + backup + '</span></header><p>' + h(prettyDate(slot.date)) + ' · ' + h(P.fmtTime(slot.start)) + ' – ' + h(P.fmtTime(slot.end)) + ' · ' + fmtH(P.shiftHours(slot.start, slot.end)) + ' h</p></article>';
      }).join('');
    }
    var approved = mine.filter(function (r) { return r.status === 'approved' && r.kind === 'primary'; });
    var pending = mine.filter(function (r) { return !(r.status === 'approved' && r.kind === 'primary'); });
    var published = week.status === 'locked' ? '<p class="banner">This week is locked and the approved shifts are on the store schedule.</p>' : '';
    shell(weekNav() + published + '<section class="card"><h2>Approved</h2>' + lines(approved) + '<h2 style="margin-top:16px">Waiting</h2>' + lines(pending) + '</section>');
  }
  function renderTeam() {
    var week = state.hoursWeek || P.mondayOf(String(state.now).slice(0, 10));
    state.hoursWeek = week;
    var punches = P.punchesForWeek(state.db.punches, week, '');
    var totals = P.weeklyTotals(punches);
    var rows = totals.map(function (t) {
      return '<tr data-employee="' + h(t.name) + '"><td>' + h(t.name) + '</td><td>' + fmtH(t.hours) + '</td><td>' + t.punches.length + '</td></tr>';
    }).join('');
    shell('<div class="banner" id="hours-banner">' + h(P.HOURS_BANNER) + '</div><section class="card"><div class="row" style="align-items:center"><button type="button" class="btn secondary" id="hours-prev">Previous week</button><h2 id="hours-label" style="margin:0">' + h(shortDate(week) + ' – ' + shortDate(P.addDays(week, 6))) + '</h2><button type="button" class="btn secondary" id="hours-next">Next week</button></div>' +
      '<p class="muted">Combined clock hours for every employee. Overnight punches stay on the clock-in day.</p><div class="row"><button type="button" class="btn" id="export-csv">Export CSV</button></div>' +
      '<table id="team-hours"><thead><tr><th>Employee</th><th>Hours</th><th>Punches</th></tr></thead><tbody>' + (rows || '<tr><td colspan="3">No punches this week.</td></tr>') + '</tbody></table></section>');
  }
  function peopleOptions(selected) {
    return (state.db.people || []).map(function (p) {
      return '<option value="' + h(p.email) + '"' + (emailKey(selected) === emailKey(p.email) ? ' selected' : '') + '>' + h(p.name) + '</option>';
    }).join('');
  }
  function renderReview() {
    var week = ensureWeek(state.weekStart);
    var byId = indexBy(week.slots, 'id');
    var cards = (state.db.requests || []).filter(function (r) { return r.weekStart === week.weekStart && r.kind === 'primary' && (r.status === 'submitted' || r.status === 'proposed' || r.status === 'approved'); }).map(function (r) {
      var slot = byId[r.slotId];
      if (!slot) return '';
      var proposal = r.proposedName ? '<p>Proposed reassignment: <b>' + h(r.proposedName) + '</b>' + (r.managerNote ? ' · ' + h(r.managerNote) : '') + '</p>' : '';
      return '<article class="req" data-request-card data-request-id="' + h(r.id) + '"><header><h4>' + h(shortDate(slot.date)) + ' · ' + h(slot.store.replace('Thomasville ', '')) + ' · ' + h(slot.name) + '</h4><span class="pill ' + (r.status === 'approved' ? 'ok' : 'amber') + '">' + h(r.status) + '</span></header><p>Primary: <b>' + h(r.name) + '</b> · ' + fmtH(P.shiftHours(slot.start, slot.end)) + ' h</p>' + proposal +
        '<label>Propose a different employee</label><select data-propose-email>' + peopleOptions(r.proposedEmail) + '</select>' +
        '<label>Note</label><textarea data-propose-note placeholder="Why this change"></textarea>' +
        '<div class="row" style="margin-top:8px"><button type="button" class="btn" data-propose="' + h(r.id) + '">Propose edit</button><button type="button" class="btn secondary" data-remove="' + h(slot.id) + '">Remove primary</button></div></article>';
    }).join('');
    var link = '<p><a class="btn secondary" href="' + h(appConfig().SCHEDULE_URL || '../manager-tools/schedule.html') + '">Open staff schedule</a></p>';
    shell(weekNav() + '<section class="card"><h2>Review submissions</h2><p class="muted">Propose a reassignment. An admin approves it, promotes a backup, or locks the roster.</p>' + link + (cards || '<p>No active submissions this week.</p>') + '</section>');
  }
  function renderAdmin() {
    var week = ensureWeek(state.weekStart);
    var past = P.addDays(week.weekStart, 6) < String(state.now).slice(0, 10);
    var statuses = ['draft', 'open', 'review', 'locked'].map(function (st) {
      return '<button type="button" class="btn ' + (week.status === st ? '' : 'secondary') + '" data-status="' + st + '" aria-pressed="' + (week.status === st) + '"' + (past ? ' disabled' : '') + '>' + h(STATUS_LABEL[st]) + '</button>';
    }).join('');
    var booking = '<div class="split"><div><label for="booking-open">Booking opens</label><input id="booking-open" type="datetime-local" value="' + h(week.bookingOpen) + '"' + (past ? ' disabled' : '') + '></div><div><label for="booking-close">Booking closes</label><input id="booking-close" type="datetime-local" value="' + h(week.bookingClose) + '"' + (past ? ' disabled' : '') + '></div></div>';
    var editor = '';
    if (week.status === 'draft' && !past) {
      editor = '<div id="slot-editor">' + week.slots.map(function (s) {
        return slotEditor(s);
      }).join('') + '</div><h3>Add a shift</h3><div class="split"><div><label for="new-store">Store</label><select id="new-store"><option>Thomasville Chevron</option><option>Thomasville OutRun</option></select></div><div><label for="new-date">Date</label><input id="new-date" type="date" value="' + h(week.weekStart) + '"></div></div>' +
        '<label for="new-name">Shift name</label><input id="new-name" placeholder="Extra cover"><div class="split"><div><label for="new-start">Start</label><input id="new-start" type="time" value="09:00"></div><div><label for="new-end">End</label><input id="new-end" type="time" value="13:00"></div></div>' +
        '<div class="row" style="margin-top:8px"><button type="button" class="btn secondary" id="add-slot">Add shift</button><button type="button" class="btn" id="save-week">Save week</button></div>';
    } else {
      editor = '<p class="muted">Shift slots can be edited while the week is Draft. This week is ' + h(STATUS_LABEL[week.status] || week.status) + '.</p>' + week.slots.slice(0, 8).map(function (s) {
        return '<article class="slot" data-slot-name="' + h(s.name) + '" data-date="' + h(s.date) + '"><header><h4>' + h(s.store.replace('Thomasville ', '')) + ' · ' + h(s.name) + '</h4>' + (s.managerOnly ? '<span class="pill amber">Manager only</span>' : '') + '</header><p>' + h(shortDate(s.date)) + ' · ' + h(s.start) + '–' + h(s.end) + '</p></article>';
      }).join('') + '<p class="muted">' + week.slots.length + ' shifts on this week.</p>';
    }
    var byId = indexBy(week.slots, 'id');
    var approvals = (state.db.requests || []).filter(function (r) {
      return r.weekStart === week.weekStart && (r.status === 'submitted' || r.status === 'proposed' || r.status === 'approved');
    }).map(function (r) {
      var slot = byId[r.slotId];
      if (!slot) return '';
      var buttons = '';
      if (r.kind === 'primary' && r.status !== 'approved') buttons += '<button type="button" class="btn" data-approve="' + h(r.id) + '">Approve</button><button type="button" class="btn secondary" data-reject="' + h(r.id) + '">Reject</button>';
      if (r.kind === 'backup' && r.position === 1) buttons += '<button type="button" class="btn" data-promote="' + h(slot.id) + '">Promote Backup #1</button>';
      return '<article class="req" data-request-card data-request-id="' + h(r.id) + '"><header><h4>' + h(shortDate(slot.date)) + ' · ' + h(slot.name) + '</h4><span class="pill ' + (r.status === 'approved' ? 'ok' : 'amber') + '">' + h(r.kind) + ' · ' + h(r.status) + '</span></header><p>' + h(r.name) + (r.kind === 'backup' ? ' · Backup #' + r.position : '') + (r.proposedName ? ' · Proposed: ' + h(r.proposedName) : '') + '</p><div class="row">' + buttons + '</div></article>';
    }).join('');
    var shifts = (state.db.published && state.db.published[week.weekStart]) || [];
    var summary = week.status === 'locked' ? '<div class="banner" id="publish-summary" data-employees="' + h(shifts.map(function (s) { return s.employee; }).join('|')) + '">Locked &amp; Published. ' + shifts.length + ' approved shifts synced to Schedule_Shifts' + (shifts.length ? ': ' + h(shifts.map(function (s) { return s.employee + ' ' + s.shift_name; }).slice(0, 8).join(', ')) : '') + '.</div>' : '<p class="muted" id="publish-summary">Lock writes approved primary shifts into Schedule_Shifts for this week only.</p>';
    shell(weekNav() + '<section class="card" id="week-setup"><h2>Dynamic week setup</h2><p class="muted">Edit this week without changing any other week. Default booking window is Wednesday 12:00 AM through Friday 11:59 PM CST.</p><div class="row">' + statuses + '</div>' + booking + editor + '</section>' +
      '<section class="card" id="approvals"><h2>Final approval</h2>' + summary + '<div class="row"><button type="button" class="btn" id="lock-roster"' + (week.status === 'locked' || past ? ' disabled' : '') + '>Lock roster</button></div>' + (approvals || '<p>No requests on this week.</p>') + '</section>');
  }
  function slotEditor(s) {
    return '<div class="slot-edit" data-slot-edit data-slot-id="' + h(s.id) + '" data-slot-name="' + h(s.name) + '"><div><label>Store</label><select data-field="store"><option' + (s.store.indexOf('Chevron') >= 0 ? ' selected' : '') + '>Thomasville Chevron</option><option' + (s.store.indexOf('OutRun') >= 0 ? ' selected' : '') + '>Thomasville OutRun</option></select></div>' +
      '<div><label>Name</label><input data-field="name" value="' + h(s.name) + '"></div><div><label>Date</label><input data-field="date" type="date" value="' + h(s.date) + '"></div>' +
      '<div><label>Start</label><input data-field="start" type="time" value="' + h(s.start) + '"></div><div><label>End</label><input data-field="end" type="time" value="' + h(s.end) + '"></div>' +
      '<div><label class="check"><input data-field="managerOnly" type="checkbox"' + (s.managerOnly ? ' checked' : '') + '> Manager only</label><label class="check"><input data-field="cashierEligible" type="checkbox"' + (s.cashierEligible ? ' checked' : '') + '> Cashiers eligible</label><button type="button" class="btn secondary" data-remove-slot>Remove</button></div></div>';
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
  function allowedView(view) {
    if (!state.user) return false;
    if (view === 'team') return can(state.user.role, 'hours.team');
    if (view === 'review') return can(state.user.role, 'review.propose');
    if (view === 'admin') return can(state.user.role, 'week.edit');
    if (view === 'departments') return can(state.user.role, 'departments');
    return view === 'hours' || view === 'pick' || view === 'schedule';
  }
  function render() {
    if (!state.user) { renderLogin(); return; }
    if (!allowedView(state.view)) state.view = 'hours';
    if (state.view === 'pick') renderPick();
    else if (state.view === 'schedule') renderSchedule();
    else if (state.view === 'team') renderTeam();
    else if (state.view === 'review') renderReview();
    else if (state.view === 'admin') renderAdmin();
    else if (state.view === 'departments') renderDepartments();
    else renderHours();
  }
  function goto(view) { state.view = view; if (history.replaceState) history.replaceState(null, '', '#' + view); render(); }
  function readEditorSlots() {
    var slots = [];
    document.querySelectorAll('[data-slot-edit]').forEach(function (row) {
      function val(field) { var el = row.querySelector('[data-field="' + field + '"]'); return el ? el.value : ''; }
      function checked(field) { var el = row.querySelector('[data-field="' + field + '"]'); return !!(el && el.checked); }
      var id = row.getAttribute('data-slot-id') || '';
      slots.push({ id: id.indexOf('new-') === 0 ? '' : id, store: val('store'), name: val('name'), date: val('date'), start: val('start'), end: val('end'), managerOnly: checked('managerOnly'), cashierEligible: checked('cashierEligible') });
    });
    return slots;
  }
  function onClick(ev) {
    var t = ev.target.closest('button');
    if (!t) return;
    if (t.id === 'logout') { state.user = null; state.token = ''; state.staged = {}; saveSession(); render(); return; }
    if (t.id === 'login-back') { state.login.step = 'email'; state.login.error = ''; render(); return; }
    var roleBtn = t.getAttribute('data-demo-role');
    if (roleBtn) {
      var email = roleBtn === 'admin' ? 'varun.shah@gmail.com' : roleBtn === 'manager' ? 'danellj22@gmail.com' : 'miraclemcrae001@gmail.com';
      var person = personByEmail(state.db, email);
      if (person) signIn(person);
      return;
    }
    if (!state.user) return;
    var view = t.getAttribute('data-view');
    if (view) { goto(view); return; }
    var filter = t.getAttribute('data-pick-filter');
    if (filter) { state.pickFilter = filter; render(); return; }
    if (t.id === 'week-prev' || t.id === 'week-next') {
      state.weekStart = P.addDays(state.weekStart, t.id === 'week-next' ? 7 : -7);
      state.staged = {};
      if (state.user.role === 'admin') ensureWeek(state.weekStart);
      render();
      return;
    }
    if (t.id === 'hours-prev' || t.id === 'hours-next') {
      state.hoursWeek = P.addDays(state.hoursWeek, t.id === 'hours-next' ? 7 : -7);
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
    var stage = t.getAttribute('data-stage');
    var slotId = t.getAttribute('data-slot-id');
    if (stage && slotId) {
      if (state.staged[slotId] === stage) delete state.staged[slotId];
      else state.staged[slotId] = stage;
      render();
      return;
    }
    if (t.getAttribute('data-drop')) {
      call('drop', { weekStart: state.weekStart, slotId: t.getAttribute('data-drop') }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? 'Pick dropped. Backup #1 still needs an approver before taking the shift.' : res.error);
        render();
      });
      return;
    }
    if (t.id === 'submit-picks') {
      var picks = Object.keys(state.staged).map(function (id) { return { slotId: id, mode: state.staged[id] }; });
      call('submit', { weekStart: state.weekStart, picks: picks }).then(function (res) {
        if (res.ok) { state.staged = {}; setFlash('ok', 'Submitted. A manager can propose edits, and an admin approves the week.'); }
        else setFlash('warn', res.error);
        render();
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
      var proposedEmail = card.querySelector('[data-propose-email]').value;
      var note = card.querySelector('[data-propose-note]').value;
      call('propose', { requestId: t.getAttribute('data-propose'), email: proposedEmail, note: note }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? 'Proposal saved for admin approval.' : res.error);
        render();
      });
      return;
    }
    if (t.getAttribute('data-remove')) {
      call('remove', { slotId: t.getAttribute('data-remove') }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? 'Primary removed. Promote Backup #1 if a waitlist exists.' : res.error);
        render();
      });
      return;
    }
    if (t.getAttribute('data-approve') || t.getAttribute('data-reject')) {
      var act = t.getAttribute('data-approve') ? 'approve' : 'reject';
      var id = t.getAttribute('data-approve') || t.getAttribute('data-reject');
      call(act, { requestId: id }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? (act === 'approve' ? 'Approved.' : 'Rejected.') : res.error);
        render();
      });
      return;
    }
    if (t.getAttribute('data-promote')) {
      call('promote', { slotId: t.getAttribute('data-promote') }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? 'Backup #1 is now the approved primary.' : res.error);
        render();
      });
      return;
    }
    if (t.getAttribute('data-status')) {
      var status = t.getAttribute('data-status');
      var openEl = document.getElementById('booking-open');
      var closeEl = document.getElementById('booking-close');
      call('setStatus', { weekStart: state.weekStart, status: status, bookingOpen: openEl ? openEl.value : '', bookingClose: closeEl ? closeEl.value : '' }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? STATUS_LABEL[status] : res.error);
        render();
      });
      return;
    }
    if (t.id === 'add-slot') {
      var week = weekByStart(state.weekStart);
      var slots = readEditorSlots();
      slots.push({
        id: '',
        store: document.getElementById('new-store').value,
        date: document.getElementById('new-date').value,
        name: document.getElementById('new-name').value,
        start: document.getElementById('new-start').value,
        end: document.getElementById('new-end').value,
        managerOnly: false,
        cashierEligible: true
      });
      var added = P.patchWeek(week, { slots: slots, bookingOpen: document.getElementById('booking-open').value, bookingClose: document.getElementById('booking-close').value }, 'admin', state.now);
      if (!added.ok) { setFlash('warn', added.error); render(); return; }
      state.db.weeks = state.db.weeks.map(function (w) { return w.weekStart === added.week.weekStart ? added.week : w; });
      saveDemo();
      setFlash('ok', 'Shift added on this week only. Save is already stored in the demo.');
      render();
      return;
    }
    if (t.id === 'save-week') {
      var current = weekByStart(state.weekStart);
      var saved = P.patchWeek(current, { slots: readEditorSlots(), bookingOpen: document.getElementById('booking-open').value, bookingClose: document.getElementById('booking-close').value }, 'admin', state.now);
      if (!saved.ok) { setFlash('warn', saved.error); render(); return; }
      call('saveWeek', { weekStart: state.weekStart, patch: { slots: saved.week.slots, bookingOpen: saved.week.bookingOpen, bookingClose: saved.week.bookingClose } }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? 'Week saved. Other weeks were left as they were.' : res.error);
        render();
      });
      return;
    }
    if (t.id === 'lock-roster') {
      call('setStatus', { weekStart: state.weekStart, status: 'locked' }).then(function (res) {
        setFlash(res.ok ? 'ok' : 'warn', res.ok ? 'Roster locked. Approved shifts are ready for Schedule_Shifts.' : res.error);
        render();
      });
      return;
    }
    if (t.hasAttribute('data-remove-slot')) {
      var row = t.closest('[data-slot-edit]');
      if (row) row.remove();
    }
  }
  function onChange(ev) {
    var sel = ev.target;
    if (sel && sel.id === 'demo-person') {
      var person = personByEmail(state.db, sel.value);
      if (person) signIn(person);
    }
  }
  function onSubmit(ev) {
    var form = ev.target;
    if (!form || form.id !== 'login-form') return;
    ev.preventDefault();
    var emailEl = document.getElementById('login-email');
    var email = emailEl ? emailEl.value.trim() : state.login.email;
    state.login.email = email;
    if (state.login.step === 'email') {
      call('lookup', { email: email }).then(function (res) {
        if (!res.ok) { state.login.error = res.error; render(); return; }
        if (!res.found) { state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
        state.login.name = res.name;
        state.login.step = res.hasPassword ? 'password' : 'register';
        state.login.error = '';
        render();
      });
      return;
    }
    var password = (document.getElementById('login-password') || {}).value || '';
    var password2 = (document.getElementById('login-password2') || {}).value || '';
    if (state.login.step === 'register') {
      if (password.length < 8) { state.login.error = 'Use at least 8 characters.'; render(); return; }
      if (password !== password2) { state.login.error = 'Those passwords do not match.'; render(); return; }
      if (state.demo) {
        sha256Hex(P.passwordMaterial('reg-' + emailKey(email), password)).then(function (hex) {
          state.db.users.push({ email: email, salt: 'reg-' + emailKey(email), hash: hex, failed: 0, lockedUntil: '' });
          saveDemo();
          signIn(personByEmail(state.db, email));
        });
        return;
      }
      postJson('register', { email: email, password: password }).then(function (res) {
        if (!res.ok) { state.login.error = res.error; render(); return; }
        applyBundle(res);
        render();
      });
      return;
    }
    if (state.demo) {
      var user = userByEmail(state.db, email);
      var person = personByEmail(state.db, email);
      if (!user || !person) { state.login.error = 'That email is not on the active Varsa Group roster.'; render(); return; }
      sha256Hex(P.passwordMaterial(user.salt, password)).then(function (hex) {
        if (!sameHex(hex, user.hash)) { state.login.error = 'That password does not match. Try again.'; render(); return; }
        signIn(person);
      });
      return;
    }
    postJson('login', { email: email, password: password }).then(function (res) {
      if (!res.ok) { state.login.error = res.error; render(); return; }
      applyBundle(res);
      render();
    });
  }
  document.getElementById('app').addEventListener('click', onClick);
  document.getElementById('app').addEventListener('change', onChange);
  document.getElementById('app').addEventListener('submit', onSubmit);
  state.demo = qs('demo') === '1';
  state.weekStart = (appConfig().FIRST_WEEK) || FIRST_WEEK;
  state.now = state.demo ? ((appConfig().DEMO_NOW) || DEMO_NOW) : '';
  var hash = (location.hash || '').replace(/^#/, '');
  if (hash) state.view = hash;
  if (state.demo) {
    state.db = loadDemo();
    var saved = loadSession();
    if (saved) { state.user = saved.user; state.token = saved.token; }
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
