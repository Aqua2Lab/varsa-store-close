/* Guardrails, waitlist, week setup, and roles. Run: node portal/portal.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var P = require('./portal.js');

function person(role, email, name) {
  return { role: role, email: email || role + '@example.com', name: name || role };
}
function shift(partial) {
  return {
    id: partial.id || partial.name + '|' + partial.date,
    date: partial.date,
    store: partial.store || 'Thomasville Chevron',
    name: partial.name || 'Shift',
    start: partial.start,
    end: partial.end,
    managerOnly: !!partial.managerOnly,
    cashierEligible: partial.cashierEligible !== false && !partial.managerOnly
  };
}
function codes(result) {
  return (result.violations || []).map(function (v) { return v.code; });
}
function openWeek() {
  var week = P.buildWeek('2026-12-07');
  week.status = 'open';
  return week;
}
function findSlot(week, date, name, storePart) {
  return week.slots.filter(function (s) {
    return s.date === date && s.name === name && (!storePart || s.store.indexOf(storePart) >= 0);
  })[0];
}

assert.strictEqual(P.mondayOf('2026-12-07'), '2026-12-07');
assert.strictEqual(P.mondayOf('2026-12-02'), '2026-11-30');
assert.strictEqual(P.mondayOf('2026-11-29'), '2026-11-23');
assert.strictEqual(P.shiftHours('06:00', '14:00'), 8);
assert.strictEqual(P.shiftHours('22:00', '06:00'), 8);
assert.strictEqual(P.shiftHours('19:00', '00:00'), 5);
assert.strictEqual(P.shiftHours('17:00', '19:00'), 2);
assert.strictEqual(P.shiftHours('09:00:00', '13:00:00'), 4);
assert.strictEqual(P.intervalOf('2026-12-08', '22:00', '06:00').overnight, true);
assert.strictEqual(P.intervalOf('2026-12-08', '22:00', '06:00').hours, 8);

assert.strictEqual(P.canonicalRole('Sr Manager'), 'manager');
assert.strictEqual(P.canonicalRole('Store Manager'), 'manager');
assert.strictEqual(P.canonicalRole('Service Delivery Leader'), 'manager');
assert.strictEqual(P.canonicalRole('mgr'), 'manager');
assert.strictEqual(P.canonicalRole('CEO'), 'manager');
assert.strictEqual(P.canonicalRole('Director of Operations'), 'manager');
assert.strictEqual(P.canonicalRole('Owner'), 'manager');
assert.strictEqual(P.canonicalRole('Cashier'), 'cashier');
assert.strictEqual(P.canonicalRole('Store Closer'), 'cashier');
assert.strictEqual(P.canonicalRole('cashier'), 'cashier');
assert.strictEqual(P.canonicalRole('supervisor'), '');
assert.strictEqual(P.canonicalRole('Store Support & Stocking'), 'support');
assert.strictEqual(P.canonicalRole('Store Support'), 'support');
assert.strictEqual(P.canonicalRole('Stocking'), 'support');
assert.strictEqual(P.canonicalRole('Maintenance'), 'support');
assert.strictEqual(P.canonicalRole('Utility'), 'support');
assert.strictEqual(P.portalRole({ email: 'varun.shah@gmail.com', title: 'Service Delivery Leader' }), 'admin');
assert.strictEqual(P.portalRole({ email: 'sancharighosh1980@gmail.com', title: 'Sr Manager' }), 'admin');
assert.strictEqual(P.portalRole({ email: 'danellj22@gmail.com', title: 'Store Manager' }), 'manager');
assert.strictEqual(P.portalRole({ email: 'miraclemcrae001@gmail.com', title: 'Cashier' }), 'cashier');
assert.strictEqual(P.portalRole({ email: 'rich.x0423@gmail.com', title: 'Store Support & Stocking' }), 'support');
assert.strictEqual(P.can('support', 'pick'), false);
assert.strictEqual(P.can('support', 'hours.self'), true);
assert.strictEqual(P.ownHoursOnly({ role: 'support' }), true);
assert.strictEqual(P.can('cashier', 'week.edit'), false);
assert.strictEqual(P.can('cashier', 'approve'), false);
assert.strictEqual(P.can('manager', 'approve'), false);
assert.strictEqual(P.can('manager', 'review.propose'), true);
assert.strictEqual(P.can('manager', 'hours.team'), true);
assert.strictEqual(P.can('admin', 'lock'), true);
assert.strictEqual(P.can('admin', 'promote'), true);
assert.strictEqual(P.can('admin', 'departments'), true);
assert.strictEqual(P.can('cashier', 'pick'), true);

var hash = crypto.createHash('sha256').update(P.passwordMaterial(P.DEMO_SALT, P.DEMO_PASSWORD), 'utf8').digest('hex');
assert.strictEqual(hash, P.DEMO_PASSWORD_HASH);

var cashier = person('cashier', 'cashier@example.com', 'Casey Cashier');
var dayOnly = P.validateAssignment(
  shift({ id: 'b', date: '2026-12-07', name: 'Evening', start: '18:00', end: '23:00' }),
  [shift({ id: 'a', date: '2026-12-07', name: 'Morning', start: '05:00', end: '10:00' })],
  cashier
);
assert.deepStrictEqual(codes(dayOnly), ['day_cap']);
assert.ok(dayOnly.violations[0].message.indexOf('10.0 hours') >= 0);
assert.ok(dayOnly.violations[0].message.indexOf('Thomasville Chevron and Thomasville OutRun') >= 0);

var held40 = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].map(function (date, i) {
  return shift({ id: 'd' + i, date: date, name: '6 AM-2 PM', start: '06:00', end: '14:00' });
});
var weekOnly = P.validateAssignment(shift({ id: 'sat', date: '2026-12-12', name: '6 AM-2 PM', start: '06:00', end: '14:00' }), held40, cashier);
assert.deepStrictEqual(codes(weekOnly), ['week_cap']);
assert.ok(weekOnly.violations[0].message.indexOf('48.0 hours') >= 0);
var at40 = P.validateAssignment(held40[4], held40.slice(0, 4), cashier);
assert.strictEqual(at40.ok, true);

var overlap = P.validateAssignment(
  shift({ id: 'o2', date: '2026-12-07', name: 'Late morning', start: '10:00', end: '13:00' }),
  [shift({ id: 'o1', date: '2026-12-07', name: 'Early', start: '08:00', end: '11:00' })],
  cashier
);
assert.deepStrictEqual(codes(overlap), ['overlap']);
assert.ok(overlap.violations[0].message.indexOf('No overlapping shifts') >= 0);

var cross = P.validateAssignment(
  shift({ id: 'c2', date: '2026-12-07', store: 'Thomasville OutRun', name: '12 PM-5 PM', start: '12:00', end: '17:00' }),
  [shift({ id: 'c1', date: '2026-12-07', store: 'Thomasville Chevron', name: '6 AM-2 PM', start: '06:00', end: '14:00' })],
  cashier
);
assert.ok(codes(cross).indexOf('overlap') >= 0);
assert.ok(codes(cross).indexOf('day_cap') >= 0);
assert.ok(cross.violations.some(function (v) { return v.code === 'overlap' && v.message.indexOf('Thomasville Chevron') >= 0 && v.message.indexOf('Thomasville OutRun') >= 0; }));

var rest = P.validateAssignment(
  shift({ id: 'r2', date: '2026-12-07', name: 'Afternoon', start: '14:00', end: '18:00' }),
  [shift({ id: 'r1', date: '2026-12-07', name: 'Morning', start: '06:00', end: '10:00' })],
  cashier
);
assert.deepStrictEqual(codes(rest), ['rest_gap']);
assert.ok(rest.violations[0].message.indexOf('Only 4.0 hours') >= 0);
assert.ok(rest.violations[0].message.indexOf('Minimum 8-hour rest') >= 0);

var overnight = shift({ id: 'n', date: '2026-12-08', store: 'Thomasville Chevron', name: '10 PM-6 AM', start: '22:00', end: '06:00' });
var tooSoon = P.validateAssignment(
  shift({ id: 'm', date: '2026-12-09', store: 'Thomasville OutRun', name: '8 AM-12 PM', start: '08:00', end: '12:00' }),
  [overnight],
  cashier
);
assert.deepStrictEqual(codes(tooSoon), ['rest_gap']);
assert.ok(tooSoon.violations[0].message.indexOf('next day') >= 0);
assert.ok(tooSoon.violations[0].message.indexOf('Only 2.0 hours') >= 0);
var exactRest = P.validateAssignment(
  shift({ id: 'm2', date: '2026-12-09', name: '2 PM-6 PM', start: '14:00', end: '18:00' }),
  [overnight],
  cashier
);
assert.strictEqual(exactRest.ok, true, JSON.stringify(exactRest.violations));
var wraps = P.validateAssignment(
  shift({ id: 'm3', date: '2026-12-09', store: 'Thomasville OutRun', name: '5 AM-1 PM', start: '05:00', end: '13:00' }),
  [overnight],
  cashier
);
assert.deepStrictEqual(codes(wraps), ['overlap']);

assert.strictEqual(P.sumDayHours([overnight, shift({ date: '2026-12-09', start: '14:00', end: '22:00' })], '2026-12-08'), 8);
assert.strictEqual(P.sumDayHours([overnight], '2026-12-09'), 0);
assert.strictEqual(P.sumWeekHours([overnight], '2026-12-07'), 8);
assert.strictEqual(P.sumWeekHours([shift({ date: '2026-12-06', start: '22:00', end: '06:00' })], '2026-11-30'), 8);
assert.strictEqual(P.sumWeekHours([shift({ date: '2026-12-06', start: '22:00', end: '06:00' })], '2026-12-07'), 0);

var mgrShift = shift({ id: 'mgr', date: '2026-12-07', store: 'Thomasville OutRun', name: '5 PM-7 PM', start: '17:00', end: '19:00', managerOnly: true });
var blockedMgr = P.validateAssignment(mgrShift, [], cashier);
assert.deepStrictEqual(codes(blockedMgr), ['manager_only']);
assert.ok(blockedMgr.violations[0].message.indexOf('cannot be claimed by a cashier') >= 0);
assert.strictEqual(P.validateAssignment(mgrShift, [], person('manager', 'danellj22@gmail.com', 'Jonathan Cowan')).ok, true);
assert.strictEqual(P.validateAssignment(mgrShift, [], person('admin', 'varun.shah@gmail.com', 'Varun Shah')).ok, true);

var week = openWeek();
assert.strictEqual(week.slots.length, 49);
assert.strictEqual(week.bookingOpen, '2026-12-02T00:00');
assert.strictEqual(week.bookingClose, '2026-12-04T23:59');
assert.strictEqual(P.defaultBooking('2026-12-14').bookingOpen, '2026-12-09T00:00');
assert.strictEqual(P.defaultBooking('2026-12-14').bookingClose, '2026-12-11T23:59');
var chevronNames = {};
var outNames = {};
week.slots.forEach(function (s) {
  if (s.date !== '2026-12-07') return;
  if (s.store === 'Thomasville Chevron') chevronNames[s.name] = s.start + '-' + s.end;
  if (s.store === 'Thomasville OutRun') outNames[s.name] = s.start + '-' + s.end + (s.managerOnly ? ' manager' : '');
});
assert.deepStrictEqual(chevronNames, { '6 AM-2 PM': '06:00-14:00', '2 PM-10 PM': '14:00-22:00', '10 PM-6 AM': '22:00-06:00' });
assert.deepStrictEqual(outNames, { '5 AM-1 PM': '05:00-13:00', '12 PM-5 PM': '12:00-17:00', '5 PM-7 PM': '17:00-19:00 manager', '7 PM-12 AM': '19:00-00:00' });

var a = person('cashier', 'a@example.com', 'A Cashier');
var b = person('cashier', 'b@example.com', 'B Cashier');
var c = person('cashier', 'c@example.com', 'C Cashier');
var slot = findSlot(week, '2026-12-07', '6 AM-2 PM', 'Chevron');
var now = '2026-12-02T15:00';
var r1 = P.submitPicks(week.slots, [], a, [{ slotId: slot.id, mode: 'primary' }], week, now);
assert.strictEqual(r1.ok, true);
var r2 = P.submitPicks(week.slots, r1.requests, b, [{ slotId: slot.id, mode: 'backup' }], week, '2026-12-02T15:10');
var r3 = P.submitPicks(week.slots, r2.requests, c, [{ slotId: slot.id, mode: 'backup' }], week, '2026-12-02T15:20');
var line = P.activeBackups(r3.requests, slot.id);
assert.deepStrictEqual(line.map(function (r) { return r.name; }), ['B Cashier', 'C Cashier']);
assert.deepStrictEqual(line.map(function (r) { return r.position; }), [1, 2]);
var early = P.submitPicks(week.slots, [], a, [{ slotId: slot.id, mode: 'primary' }], week, '2026-12-01T23:59');
assert.strictEqual(early.ok, false);
assert.ok(early.error.indexOf('booking window') >= 0);
var edge = P.submitPicks(week.slots, [], a, [{ slotId: slot.id, mode: 'primary' }], week, '2026-12-04T23:59');
assert.strictEqual(edge.ok, true);

var mgrSlot = findSlot(week, '2026-12-07', '5 PM-7 PM', 'OutRun');
var mgrTry = P.submitPicks(week.slots, [], a, [{ slotId: mgrSlot.id, mode: 'primary' }], week, now);
assert.strictEqual(mgrTry.ok, false);
assert.ok(codes(mgrTry).indexOf('manager_only') >= 0);
assert.strictEqual(mgrTry.requests.length, 0);

var dropped = P.dropPrimary(r3.requests, a, slot.id, week, now);
assert.strictEqual(dropped.ok, true);
assert.strictEqual(P.activePrimary(dropped.requests, slot.id), null);
var admin = person('admin', 'varun.shah@gmail.com', 'Varun Shah');
var promoted = P.promoteBackup(week.slots, dropped.requests, admin, slot.id, now);
assert.strictEqual(promoted.ok, true, promoted.error);
assert.strictEqual(P.activePrimary(promoted.requests, slot.id).name, 'B Cashier');
assert.strictEqual(P.activePrimary(promoted.requests, slot.id).status, 'approved');
assert.strictEqual(P.activeBackups(promoted.requests, slot.id)[0].name, 'C Cashier');
assert.strictEqual(P.activeBackups(promoted.requests, slot.id)[0].position, 1);
var managerTry = P.promoteBackup(week.slots, dropped.requests, person('manager'), slot.id, now);
assert.strictEqual(managerTry.ok, false);

var busy = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map(function (date, i) {
  return {
    id: 'busy-' + i, weekStart: week.weekStart, slotId: 'other-' + date, email: b.email, name: b.name, role: 'cashier',
    kind: 'primary', position: 0, status: 'approved', submittedAt: date, updatedAt: date
  };
});
var otherSlots = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map(function (date, i) {
  return shift({ id: 'other-' + date, date: date, name: '6 AM-2 PM', start: '06:00', end: '14:00' });
});
var crowded = r3.requests.concat(busy);
var denied = P.promoteBackup(week.slots.concat(otherSlots), crowded, admin, slot.id, now);
assert.strictEqual(denied.ok, false);
assert.ok(denied.violations.some(function (v) { return v.code === 'week_cap'; }));
assert.strictEqual(P.activePrimary(denied.requests, slot.id).name, 'A Cashier');
assert.deepStrictEqual(P.activeBackups(denied.requests, slot.id).map(function (r) { return r.name; }), ['B Cashier', 'C Cashier']);

var w1 = P.buildWeek('2026-12-07');
var w2 = P.buildWeek('2026-12-14');
var before = w1.slots.length;
var extra = { date: '2026-12-07', store: 'Thomasville Chevron', name: 'Extra cover', start: '09:00', end: '13:00', managerOnly: false, cashierEligible: true };
var edited = P.patchWeek(w1, { slots: w1.slots.concat([extra]) }, 'admin', now);
assert.strictEqual(edited.ok, true, edited.error);
assert.strictEqual(edited.week.slots.length, before + 1);
assert.strictEqual(w1.slots.length, before);
assert.strictEqual(w2.slots.length, before);
assert.ok(edited.week.slots.some(function (s) { return s.name === 'Extra cover' && s.start === '09:00'; }));
assert.strictEqual(P.patchWeek(w1, { slots: [] }, 'cashier', now).ok, false);
assert.strictEqual(P.patchWeek(w1, { slots: [] }, 'manager', now).ok, false);
var opened = P.patchWeek(w1, { status: 'open' }, 'admin', now);
assert.strictEqual(opened.week.status, 'open');
assert.strictEqual(P.buildWeek('2026-12-07').status, 'open');
var trimmed = P.patchWeek(opened.week, { slots: opened.week.slots.slice(0, 3) }, 'admin', now);
assert.strictEqual(trimmed.ok, true, trimmed.error);
assert.strictEqual(trimmed.week.slots.length, 3);
assert.strictEqual(opened.week.slots.length, before);
var past = P.buildWeek('2026-11-16');
assert.strictEqual(P.patchWeek(past, { status: 'open' }, 'admin', now).ok, false);
var drafted = P.buildWeek('2026-12-21');
var renamed = P.patchWeek(drafted, {
  slots: drafted.slots.map(function (s) { return s.name === '7 PM-12 AM' && s.date === '2026-12-21' ? Object.assign({}, s, { end: '23:00', name: '7 PM-11 PM' }) : s; })
}, 'admin', now);
assert.strictEqual(renamed.ok, true, renamed.error);
assert.ok(renamed.week.slots.some(function (s) { return s.name === '7 PM-11 PM' && s.end === '23:00'; }));
assert.ok(drafted.slots.some(function (s) { return s.name === '7 PM-12 AM' && s.end === '00:00'; }));

var review = P.patchWeek(opened.week, { status: 'review' }, 'admin', now);
var locked = P.patchWeek(review.week, { status: 'locked' }, 'admin', now);
assert.strictEqual(locked.week.status, 'locked');
var approved = [{ id: 'req-9', slotId: slot.id, email: a.email, name: a.name, role: 'cashier', kind: 'primary', position: 0, status: 'approved' }];
var waiting = [{ id: 'req-10', slotId: mgrSlot.id, email: c.email, name: c.name, role: 'cashier', kind: 'primary', position: 0, status: 'submitted' }];
var synced = P.weekShiftsForSync(locked.week, approved.concat(waiting));
assert.strictEqual(synced.length, 1);
assert.strictEqual(synced[0].employee, 'A Cashier');
assert.strictEqual(synced[0].shift_name, '6 AM-2 PM');
assert.strictEqual(synced[0].notes, 'Portal approved');
assert.strictEqual(synced[0].week_start, '2026-12-07');

var db = P.seedDemoDb();
var allison = db.people.filter(function (p) { return p.email === 'allisonwatkins2394@gmail.com'; })[0];
var miracle = db.people.filter(function (p) { return p.name === 'Miracle McRae'; })[0];
var current = db.weeks.filter(function (w) { return w.weekStart === '2026-12-07'; })[0];
var slots = [];
db.weeks.forEach(function (w) { slots = slots.concat(w.slots); });
var wedEarly = findSlot(current, '2026-12-09', '6 AM-2 PM', 'Chevron');
var wedLate = findSlot(current, '2026-12-09', '2 PM-10 PM', 'Chevron');
var held = P.heldShifts(db.requests, slots, allison.email);
assert.strictEqual(P.validateAssignment(wedEarly, held, allison).ok, false);
assert.ok(codes(P.validateAssignment(wedEarly, held, allison)).indexOf('rest_gap') >= 0);
assert.strictEqual(P.validateAssignment(wedLate, held, allison).ok, true);
assert.strictEqual(P.sumWeekHours(held, '2026-12-07'), 16);
assert.strictEqual(P.sumWeekHours(P.heldShifts(db.requests, slots, miracle.email), '2026-12-07'), 32);
var sat = findSlot(current, '2026-12-12', '12 PM-5 PM', 'OutRun');
assert.deepStrictEqual(P.activeBackups(db.requests, sat.id).map(function (r) { return r.name; }), ['Latrice Boykin', 'Porshia Robinson']);
var proposal = P.proposeEdit(slots, db.requests, db.people.filter(function (p) { return p.name === 'Jonathan Cowan'; })[0], P.activePrimary(db.requests, wedLate.id) ? '' : db.requests[0].id, allison, 'cover', now);
assert.strictEqual(P.can('cashier', 'review.propose'), false);
var punches = P.punchesForWeek(db.punches, '2026-11-30', miracle.email);
assert.strictEqual(punches.length, 3);
assert.ok(P.weeklyTotals(punches)[0].hours > 23);
assert.ok(P.csvFromPunches(punches).indexOf('Miracle McRae') >= 0);
assert.ok(P.HOURS_BANNER.indexOf('Review your hours every Monday by 8:00 AM') === 0);

assert.strictEqual(P.upcomingWeekStart('2026-12-02T15:00'), '2026-12-07');
assert.strictEqual(P.upcomingWeekStart('2026-12-07T08:00'), '2026-12-07');
assert.strictEqual(P.upcomingWeekStart('2026-12-08T08:00'), '2026-12-14');
var fullMonday = [shift({ id: 'full', date: '2026-12-07', name: '6 AM-2 PM', start: '06:00', end: '14:00' })];
assert.strictEqual(P.friendlyReason('day_cap', shift({ id: 'late', date: '2026-12-07', name: '2 PM-10 PM', start: '14:00', end: '22:00' }), fullMonday), 'Already working 8h on Mon');
assert.strictEqual(P.friendlyReason('manager_only', mgrShift, []), "Managers only. Cashiers can't pick this shift.");
assert.strictEqual(P.friendlyReason('rest_gap', shift({ date: '2026-12-09', start: '08:00', end: '12:00' }), []), 'Need 8 hours of rest between shifts.');

var closedWeek = P.buildWeek('2026-12-07');
closedWeek.status = 'closed';
assert.strictEqual(P.bookingAllows(closedWeek, now), false);
var closedTry = P.submitPicks(closedWeek.slots, [], cashier, [{ slotId: findSlot(closedWeek, '2026-12-07', '6 AM-2 PM', 'Chevron').id, mode: 'primary' }], closedWeek, now);
assert.strictEqual(closedTry.ok, false);
assert.ok(closedTry.error.indexOf('closed') >= 0);
var pickedLive = P.submitPicks(week.slots, [], a, [{ slotId: slot.id, mode: 'primary' }], week, now);
var cancelled = P.cancelPick(pickedLive.requests, a, slot.id, week, now);
assert.strictEqual(cancelled.ok, true, cancelled.error);
assert.strictEqual(P.activePrimary(cancelled.requests, slot.id), null);

var future = P.buildWeek('2026-12-21');
future.status = 'locked';
var resetReqs = [
  { id: 'req-55', weekStart: '2026-12-21', slotId: 's1', email: a.email, name: a.name, role: 'cashier', kind: 'primary', position: 0, status: 'submitted', submittedAt: now, updatedAt: now },
  { id: 'req-56', weekStart: '2026-12-21', slotId: 's2', email: b.email, name: b.name, role: 'cashier', kind: 'primary', position: 0, status: 'approved', submittedAt: now, updatedAt: now }
];
var reset = P.resetWeek(future, resetReqs, admin, { clearPending: true }, now);
assert.strictEqual(reset.ok, true, reset.error);
assert.strictEqual(reset.week.status, 'open');
assert.strictEqual(reset.cleared, 1);
assert.strictEqual(reset.requests[0].status, 'dropped');
assert.strictEqual(reset.requests[1].status, 'approved');
assert.strictEqual(future.status, 'locked');
assert.strictEqual(P.resetWeek(P.buildWeek('2026-11-16'), [], admin, {}, now).ok, false);
var reopened = P.patchWeek(future, { status: 'open' }, 'admin', now);
assert.strictEqual(reopened.ok, true, reopened.error);
assert.strictEqual(reopened.week.status, 'open');

var openLive = P.weekShiftsForSync(week, approved.concat(waiting));
assert.strictEqual(openLive.length, 1);
assert.strictEqual(openLive[0].employee, 'A Cashier');
var declinedLive = P.decideRequest(week.slots, approved, admin, approved[0].id, 'reject', 'no thanks', now);
assert.strictEqual(declinedLive.ok, true, declinedLive.error);
assert.strictEqual(P.weekShiftsForSync(week, declinedLive.requests).length, 0);

var pwUsers = [{ email: 'miraclemcrae001@gmail.com', hash: 'abc' }, { email: 'a@example.com', hash: 'def' }];
var clearedPw = P.resetEmployeePassword(pwUsers, admin, 'MiracleMcRae001@gmail.com');
assert.strictEqual(clearedPw.ok, true);
assert.strictEqual(clearedPw.users.length, 1);
assert.strictEqual(clearedPw.users[0].email, 'a@example.com');
assert.strictEqual(pwUsers.length, 2);
assert.strictEqual(P.resetEmployeePassword(pwUsers, cashier, 'a@example.com').ok, false);

var gs = fs.readFileSync(path.join(__dirname, 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf("action === 'resetWeek'") >= 0);
assert.ok(gs.indexOf("action === 'resetPassword'") >= 0);
assert.ok(gs.indexOf("action === 'forgotPassword'") >= 0);
assert.ok(gs.indexOf("action === 'resetPasswordWithCode'") >= 0);
assert.ok(gs.indexOf('MailApp.sendEmail') >= 0);
assert.ok(gs.indexOf("action === 'cancel'") >= 0);
assert.ok(gs.indexOf("action === 'listMyDocuments'") >= 0);
assert.ok(gs.indexOf("action === 'downloadMyDocument'") >= 0);
assert.ok(gs.indexOf("action === 'opsEmployees'") >= 0);
assert.ok(gs.indexOf("action === 'supportSubmit'") >= 0);
assert.ok(gs.indexOf("action === 'supportList'") >= 0);
assert.ok(gs.indexOf("action === 'supportPhoto'") >= 0);
assert.ok(gs.indexOf("action === 'cashierPhoto'") >= 0);
assert.ok(gs.indexOf("action === 'cashierSync'") >= 0);
assert.ok(gs.indexOf("action === 'cashierList'") >= 0);
assert.ok(gs.indexOf('Cashier_Checklists') >= 0);
assert.ok(gs.indexOf("action === 'syncBtcCatalog'") >= 0);
assert.ok(gs.indexOf("action === 'btcCatalogStatus'") >= 0);
assert.ok(gs.indexOf('BTC_SYNC_WEBHOOK_URL') >= 0);
assert.ok(gs.indexOf('BTC_SYNC_WEBHOOK_SECRET') >= 0);
assert.ok(gs.indexOf("Authorization': 'Bearer ' + secret") >= 0);
assert.ok(gs.indexOf('X-Hub-Signature-256') >= 0);
assert.ok(gs.indexOf('Support_Checklists') >= 0);
assert.ok(gs.indexOf('Support_Repairs') >= 0);
assert.ok(gs.indexOf('PORTAL_API_VERSION = 12') >= 0);
assert.ok(gs.indexOf('shiftsLive: myShiftsLive_(user)') >= 0);
assert.ok(gs.indexOf('function myShiftsLive_') >= 0);
assert.ok(gs.indexOf("action === 'feedbackGive'") >= 0);
assert.ok(gs.indexOf("action === 'feedbackMine'") >= 0);
assert.ok(gs.indexOf("action === 'feedbackAck'") >= 0);
assert.ok(gs.indexOf("action === 'feedbackList'") >= 0);
assert.ok(gs.indexOf("ensureTab_('Feedback'") >= 0);
assert.ok(gs.indexOf("action === 'updatesList'") >= 0);
assert.ok(gs.indexOf("action === 'myShiftsToday'") >= 0);
assert.ok(gs.indexOf("ensureTab_('Updates'") >= 0);
assert.ok(gs.indexOf("action === 'supportRepairList'") >= 0);
assert.ok(gs.indexOf('Store Support & Stocking') >= 0);
assert.ok(gs.indexOf('hourlyRole(person.role)') >= 0);
assert.ok(gs.indexOf('function opsEmployees_') >= 0);
assert.ok(gs.indexOf('deposits: []') >= 0);
assert.ok(gs.indexOf('mine.deposits = []') >= 0);
assert.strictEqual(/if \(saved\.week\.status === 'locked'\) shifts = syncSchedule_/.test(gs), false);
assert.ok(gs.indexOf('syncDecision_') >= 0);
var cfg = fs.readFileSync(path.join(__dirname, 'config.js'), 'utf8');
assert.ok(cfg.indexOf('AKfycbyihcFHsULc_tukkCOwnFpOVKkRZkGEuJTBSUV2pADbyD_GwhixcxfvpHK66V_viJHLEA') >= 0);

var css = fs.readFileSync(path.join(__dirname, 'portal.css'), 'utf8');
var js = fs.readFileSync(path.join(__dirname, 'portal.js'), 'utf8');
var html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
var bundle = css + js + html;
assert.strictEqual(/sunshine/i.test(bundle), false);
assert.strictEqual(/color\s*:\s*red|background(?:-color)?\s*:\s*red/i.test(bundle), false);
var flatCss = css.replace(/\s+/g, '');
assert.ok(/--danger:#b42318/.test(flatCss));
assert.ok(/\.btn\.decline\{[^}]*var\(--danger\)/.test(flatCss));
assert.ok(/\.logout\{[^}]*background:#fff/.test(css.replace(/\s+/g, '')));
assert.strictEqual(/class="ghost"/.test(js), false);
assert.ok(js.indexOf('id="logout"') >= 0);
assert.ok(js.indexOf('id="home"') >= 0);
assert.ok(js.indexOf('>Home</a>') >= 0);
assert.ok(js.indexOf("function homeUrl() { return state.demo ? '../?demo=1' : '../'; }") >= 0);
assert.strictEqual(js.indexOf('Pick Shifts'), -1);
assert.strictEqual(js.indexOf('Pick Shift'), -1);
assert.ok(js.indexOf('My Hours') >= 0);
assert.ok(js.indexOf('My Schedule') >= 0);
assert.ok(js.indexOf('Approve Picks') >= 0);
assert.ok(js.indexOf('Accepting Picks') >= 0);
assert.ok(js.indexOf('Reset Week') >= 0);
assert.ok(js.indexOf('Reset Employee Password') >= 0);
assert.strictEqual(/\.guard\{[^}]*#(?:dc2626|ef4444|ff0000|b42318)/i.test(css.replace(/\s+/g, '')), false);

console.log('portal.test.js ok');
