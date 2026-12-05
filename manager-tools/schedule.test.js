/* Local checks for the staff schedule. Run: node manager-tools/schedule.test.js */
'use strict';

var assert = require('assert');
var S = require('./schedule.js');

assert.strictEqual(S.mondayOf('2026-11-26'), '2026-11-23');
assert.strictEqual(S.mondayOf('2026-11-23'), '2026-11-23');
assert.strictEqual(S.mondayOf('2026-11-29'), '2026-11-23');
assert.strictEqual(S.mondayOf('2026-11-01'), '2026-10-26');
assert.strictEqual(S.shiftHours('06:00', '14:00'), 8);
assert.strictEqual(S.shiftHours('22:00', '06:00'), 8);
assert.strictEqual(S.shiftHours('05:00', '13:00'), 8);
assert.strictEqual(S.shiftHours('13:00', '21:00'), 8);
assert.strictEqual(S.shiftHours('09:00', '13:00'), 4);
assert.strictEqual(S.shiftHours('17:00', '22:00'), 5);
assert.strictEqual(S.shiftHours('12:00', '17:00'), 5);
assert.strictEqual(S.shiftHours('17:00', '19:00'), 2);
assert.strictEqual(S.shiftHours('19:00', '00:00'), 5);
assert.strictEqual(S.shiftHours('16:00', '00:00'), 8);
assert.strictEqual(S.shiftHours('13:00', '00:00'), 11);
assert.strictEqual(S.shiftHours('16:00', '24:00'), 8);
assert.strictEqual(S.minutesBetween('16:00', '24:00'), S.minutesBetween('16:00', '00:00'));
assert.strictEqual(S.shiftHours('08:00', '08:00'), 0);
assert.strictEqual(S.shiftHours('', '10:00'), 0);

var fs = require('fs');
var vm = require('vm');
var configContext = vm.createContext({});
vm.runInContext(fs.readFileSync(require('path').join(__dirname, 'config.js'), 'utf8') + '\nthis.SHIFT_TEMPLATES = SHIFT_TEMPLATES;\nthis.STORE_HOURS = STORE_HOURS;\n', configContext);
global.SHIFT_TEMPLATES = configContext.SHIFT_TEMPLATES;
assert.strictEqual(configContext.STORE_HOURS['Thomasville OutRun'].hoursPerDay, 16);
assert.strictEqual(configContext.STORE_HOURS['Thomasville OutRun'].label, 'Open 5 AM – 9 PM');
assert.strictEqual(configContext.STORE_HOURS['Thomasville Chevron'].hoursPerDay, 24);
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville Chevron'].map(function (t) { return t.name; }).join('|'), '6 AM-2 PM|2 PM-10 PM|10 PM-6 AM|5 PM-10 PM');
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville Chevron'][2].name, '10 PM-6 AM');
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville Chevron'][3].optional, true);
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville Chevron'][3].start, '17:00');
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville Chevron'][3].end, '22:00');
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville OutRun'].map(function (t) { return t.name + ' ' + t.start + '-' + t.end + (t.optional ? ' optional' : '') + (t.role ? ' ' + t.role : ''); }).join('|'), '5 AM-1 PM 05:00-13:00|1 PM-9 PM 13:00-21:00|9 AM-1 PM 09:00-13:00 optional');
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville OutRun'][0].name, '5 AM-1 PM');
var cashierH = 0, optionalH = 0;
configContext.SHIFT_TEMPLATES['Thomasville OutRun'].forEach(function (t) {
  var hrs = S.shiftHours(t.start, t.end);
  assert.ok(t.role !== 'manager');
  if (t.optional) optionalH += hrs; else cashierH += hrs;
});
assert.strictEqual(cashierH, 16);
assert.strictEqual(optionalH, 4);
assert.strictEqual(16 * 7, 112);
assert.strictEqual(S.isManagerShiftName('Thomasville OutRun', '5 PM-7 PM'), true);
assert.strictEqual(S.isManagerShiftName('Thomasville OutRun', '7 PM-12 AM'), false);
assert.strictEqual(S.isManagerShiftName('Thomasville OutRun', '1 PM-9 PM'), false);
assert.strictEqual(S.isManagerShiftName('Thomasville OutRun', '9 AM-1 PM'), false);
assert.strictEqual(S.isManagerShiftName('Thomasville Chevron', '6 AM-2 PM'), false);
assert.strictEqual(S.isManagerShiftName('Thomasville Chevron', '5 PM-10 PM'), false);
assert.strictEqual(S.canonicalRole('Sr Manager'), 'manager');
assert.strictEqual(S.canonicalRole('Store Manager'), 'manager');
assert.strictEqual(S.canonicalRole('Service Delivery Leader'), 'manager');
assert.strictEqual(S.canonicalRole('mgr'), 'manager');
assert.strictEqual(S.canonicalRole('CEO'), 'manager');
assert.strictEqual(S.canonicalRole('Director of Operations'), 'manager');
assert.strictEqual(S.canonicalRole('Owner'), 'manager');
assert.strictEqual(S.canonicalRole('cashier'), 'cashier');
assert.strictEqual(S.canonicalRole('Cashier'), 'cashier');
assert.strictEqual(S.canonicalRole('supervisor'), '');
assert.strictEqual(S.canonicalRole(''), '');

var mid = S.normalizeShift('Thomasville OutRun', { shift_name: '  MID ', start: '', end: '' });
assert.strictEqual(mid.shift_name, '12 PM-5 PM');
assert.strictEqual(mid.mapped, true);
assert.strictEqual(mid.legacy, true);
assert.strictEqual(S.shiftHours(mid.start, mid.end), 5);
var oldNoon = S.normalizeShift('Thomasville OutRun', { shift_name: '12 PM-5 PM', start: '12:00', end: '17:00' });
assert.strictEqual(oldNoon.shift_name, '12 PM-5 PM');
assert.strictEqual(oldNoon.mapped, false);
assert.strictEqual(oldNoon.legacy, true);
assert.strictEqual(S.shiftHours(oldNoon.start, oldNoon.end), 5);
var evening = S.normalizeShift('Thomasville OutRun', { shift_name: 'Evening', start: '16:00', end: '00:00' });
assert.strictEqual(evening.shift_name, 'Evening');
assert.strictEqual(evening.mapped, false);
assert.strictEqual(evening.legacy, true);
assert.strictEqual(S.shiftHours(evening.start, evening.end), 8);
var oldClose = S.normalizeShift('Thomasville OutRun', { shift_name: '4 PM-12 AM', start: '16:00', end: '00:00' });
assert.strictEqual(oldClose.shift_name, '4 PM-12 AM');
assert.strictEqual(oldClose.mapped, false);
assert.strictEqual(oldClose.legacy, true);
assert.strictEqual(S.shiftHours(oldClose.start, oldClose.end), 8);
var eveningOther = S.normalizeShift('Thomasville OutRun', { shift_name: 'Evening', start: '17:00', end: '00:00' });
assert.strictEqual(eveningOther.mapped, false);
assert.strictEqual(eveningOther.legacy, true);
assert.strictEqual(eveningOther.start, '17:00');
assert.strictEqual(S.shiftHours(eveningOther.start, eveningOther.end), 7);
var closing = S.normalizeShift('Thomasville OutRun', { shift_name: '1 PM-12 AM', start: '13:00', end: '00:00' });
assert.strictEqual(closing.shift_name, '1 PM-12 AM');
assert.strictEqual(closing.legacy, true);
assert.strictEqual(closing.mapped, false);
assert.strictEqual(S.shiftHours(closing.start, closing.end), 11);
var closingBlank = S.normalizeShift('Thomasville OutRun', { shift_name: '1pm - 12am', start: '', end: '' });
assert.strictEqual(closingBlank.legacy, true);
assert.strictEqual(closingBlank.start, '13:00');
assert.strictEqual(closingBlank.end, '00:00');
var current = S.normalizeShift('Thomasville OutRun', { shift_name: '7 PM-12 AM', start: '19:00', end: '00:00' });
assert.strictEqual(current.mapped, false);
assert.strictEqual(current.legacy, true);
assert.strictEqual(current.end, '00:00');
var managerShift = S.normalizeShift('Thomasville OutRun', { shift_name: '5 PM-7 PM', start: '17:00', end: '19:00' });
assert.strictEqual(managerShift.legacy, true);
assert.strictEqual(managerShift.mapped, false);
assert.strictEqual(S.shiftHours(managerShift.start, managerShift.end), 2);
var afternoon = S.normalizeShift('Thomasville OutRun', { shift_name: '1 PM-9 PM', start: '13:00', end: '21:00' });
assert.strictEqual(afternoon.legacy, false);
assert.strictEqual(afternoon.shift_name, '1 PM-9 PM');
var extra = S.normalizeShift('Thomasville OutRun', { shift_name: '9 AM-1 PM', start: '09:00', end: '13:00' });
assert.strictEqual(extra.legacy, false);
assert.strictEqual(S.shiftHours(extra.start, extra.end), 4);
var chevronMid = S.normalizeShift('Thomasville Chevron', { shift_name: 'Mid', start: '12:00', end: '17:00' });
assert.strictEqual(chevronMid.mapped, false);
assert.strictEqual(chevronMid.shift_name, 'Mid');
var empty = S.normalizeShift('Thomasville OutRun', null);
assert.strictEqual(empty.shift_name, '');
assert.strictEqual(empty.oncall, false);
assert.strictEqual(S.displayShiftName('Thomasville OutRun', 'Evening', '16:00', '00:00'), 'Evening');
assert.strictEqual(S.displayShiftName('Thomasville OutRun', '4 PM-12 AM', '16:00', '00:00'), '4 PM-12 AM');
assert.strictEqual(S.displayShiftName('Thomasville OutRun', '1 PM-12 AM', '13:00', '00:00'), '1 PM-12 AM');
assert.strictEqual(S.displayShiftName('Thomasville OutRun', 'Mid', '12:00', '17:00'), '12 PM-5 PM');
assert.strictEqual(S.displayShiftName('Thomasville Chevron', '6 AM-2 PM', '06:00', '14:00'), '6 AM-2 PM');
assert.strictEqual(S.displayShiftName('Thomasville OutRun', null, '', ''), '');
assert.strictEqual(S.normalizeShift('Thomasville OutRun', { shift_name: 'On-call 2', start: '18:00', end: '20:00' }).oncall, true);

var days = S.rangeDays('2026-11-23', '2026-11-29');
assert.strictEqual(days.length, 7);
var shifts = [];
days.forEach(function (dt) {
  shifts.push({ date: dt, store: 'Thomasville Chevron', shift_name: '6 AM-2 PM', start: '06:00', end: '14:00', employee: 'A' });
  shifts.push({ date: dt, store: 'Thomasville Chevron', shift_name: '2 PM-10 PM', start: '14:00', end: '22:00', employee: 'B' });
  shifts.push({ date: dt, store: 'Thomasville Chevron', shift_name: '10 PM-6 AM', start: '22:00', end: '06:00', employee: 'C' });
  shifts.push({ date: dt, store: 'Thomasville OutRun', shift_name: '5 AM-1 PM', start: '05:00', end: '13:00', employee: 'D' });
  shifts.push({ date: dt, store: 'Thomasville OutRun', shift_name: '1 PM-9 PM', start: '13:00', end: '21:00', employee: 'E' });
  shifts.push({ date: dt, store: 'Thomasville OutRun', shift_name: 'On-call 1', start: '18:00', end: '20:00', employee: 'Q' });
});
var manager = days.filter(function (d) { var x = S.parseISO(d).getDay(); return x >= 1 && x <= 5; }).map(function (d) {
  return { date: d, employee: 'Jonathan Cowan', start: '08:00', end: '16:00', kind: 'shift' };
});
var sum = S.summarize({
  dates: days, shifts: shifts, manager: manager, rate: 10, mode: 'plan',
  stores: ['Thomasville Chevron', 'Thomasville OutRun'],
  hoursPerDay: { 'Thomasville Chevron': 24, 'Thomasville OutRun': 16 }
});
assert.strictEqual(sum.stores['Thomasville Chevron'].schedMin / 60, 168);
assert.strictEqual(sum.stores['Thomasville Chevron'].budgetMin / 60, 168);
assert.strictEqual(Math.round(sum.stores['Thomasville Chevron'].budgetMin / 60 * 10), 1680);
assert.strictEqual(sum.stores['Thomasville OutRun'].schedMin / 60, 126);
assert.strictEqual(sum.stores['Thomasville OutRun'].shiftMin / 60, 112);
assert.strictEqual(sum.stores['Thomasville OutRun'].onMin / 60, 14);
assert.strictEqual(sum.stores['Thomasville OutRun'].days[0].shiftMin / 60, 16);
assert.strictEqual(sum.stores['Thomasville OutRun'].days[0].budgetMin / 60, 16);
assert.strictEqual(sum.stores['Thomasville OutRun'].budgetMin / 60, 112);
assert.strictEqual(Math.round(112 * 10), 1120);
assert.strictEqual(sum.managerMin / 60, 40);
assert.ok(sum.stores['Thomasville OutRun'].schedMin > sum.stores['Thomasville OutRun'].budgetMin);
var withExtra = shifts.concat(days.map(function (dt) {
  return { date: dt, store: 'Thomasville OutRun', shift_name: '9 AM-1 PM', start: '09:00', end: '13:00', employee: 'F' };
}));
var extraSum = S.summarize({
  dates: days, shifts: withExtra, manager: manager, rate: 10, mode: 'plan',
  stores: ['Thomasville Chevron', 'Thomasville OutRun'],
  hoursPerDay: { 'Thomasville Chevron': 24, 'Thomasville OutRun': 16 }
});
assert.strictEqual(extraSum.stores['Thomasville OutRun'].shiftMin / 60, 140);
assert.strictEqual(extraSum.stores['Thomasville OutRun'].schedMin / 60, 154);
assert.strictEqual(extraSum.stores['Thomasville OutRun'].budgetMin / 60, 112);
var fallback = S.summarize({
  dates: days, shifts: [], manager: [], rate: 10, mode: 'plan',
  stores: ['Thomasville Chevron', 'Thomasville OutRun']
});
assert.strictEqual(fallback.stores['Thomasville OutRun'].hoursPerDay, 16);
assert.strictEqual(fallback.stores['Thomasville OutRun'].budgetMin / 60, 112);
assert.strictEqual(fallback.stores['Thomasville Chevron'].budgetMin / 60, 168);
var legacyDay = S.summarize({
  dates: [days[0]], shifts: [
    { date: days[0], store: 'Thomasville OutRun', shift_name: '1 PM-12 AM', start: '13:00', end: '00:00', employee: 'E' },
    { date: days[0], store: 'Thomasville OutRun', shift_name: 'Mid', start: '12:00', end: '17:00', employee: 'D' },
    { date: days[0], store: 'Thomasville Chevron', shift_name: '6 AM-2 PM', start: '06:00', end: '14:00', employee: 'D' }
  ],
  manager: [], rate: 10, mode: 'plan', stores: ['Thomasville Chevron', 'Thomasville OutRun'],
  hoursPerDay: { 'Thomasville Chevron': 24, 'Thomasville OutRun': 16 }
});
assert.strictEqual(legacyDay.stores['Thomasville OutRun'].schedMin / 60, 16);
assert.strictEqual(legacyDay.stores['Thomasville OutRun'].budgetMin / 60, 16);
var bothShifts = [
  { date: days[0], store: 'Thomasville OutRun', shift_name: '1 PM-12 AM', start: '13:00', end: '00:00', employee: 'E' },
  { date: days[0], store: 'Thomasville OutRun', shift_name: 'Mid', start: '12:00', end: '17:00', employee: 'D' },
  { date: days[0], store: 'Thomasville Chevron', shift_name: '6 AM-2 PM', start: '06:00', end: '14:00', employee: 'D' },
  { date: days[0], store: 'Thomasville OutRun', shift_name: 'On-call 1', start: '18:00', end: '21:00', employee: 'D' }
];
var both = S.peopleHours(bothShifts, [], [days[0]]);
assert.strictEqual((both.D.shiftMin + both.D.onMin) / 60, 16);
assert.strictEqual(both.E.shiftMin / 60, 11);

var a = S.intervalMs('2026-11-26', '06:00', '14:00');
var b = S.intervalMs('2026-11-26', '05:00', '13:00');
assert.strictEqual(S.findConflicts([{ startMs: a[0], endMs: a[1], label: 'c' }, { startMs: b[0], endMs: b[1], label: 'o' }]).overlaps.length, 1);
var fri = S.intervalMs('2026-11-27', '22:00', '06:00');
var sat = S.intervalMs('2026-11-28', '08:00', '12:00');
var rest = S.findConflicts([{ startMs: fri[0], endMs: fri[1], label: 'n' }, { startMs: sat[0], endMs: sat[1], label: 'm' }]);
assert.strictEqual(rest.overlaps.length, 0);
assert.ok(Math.abs(rest.rests[0].gap - 2) < 0.01);

var people = S.peopleHours(shifts, manager, days);
assert.strictEqual((people.A.shiftMin + people.A.onMin) / 60, 56);
assert.strictEqual((people.E.shiftMin + people.E.onMin) / 60, 56);
assert.strictEqual(people.Q.onMin / 60, 14);
assert.strictEqual((people['Jonathan Cowan'].shiftMin + people['Jonathan Cowan'].onMin) / 60, 0);
assert.strictEqual(people['Jonathan Cowan'].mgrMin / 60, 40);
var oldNames = S.peopleHours([
  { date: days[0], store: 'Thomasville OutRun', shift_name: '12 PM-5 PM', start: '12:00', end: '17:00', employee: 'E' },
  { date: days[0], store: 'Thomasville OutRun', shift_name: '7 PM-12 AM', start: '19:00', end: '00:00', employee: 'F' }
], [], [days[0]]);
assert.strictEqual(oldNames.E.shiftMin / 60, 5);
assert.strictEqual(oldNames.E.mgrMin, 0);
assert.strictEqual(oldNames.F.shiftMin / 60, 5);
assert.strictEqual(oldNames.F.mgrMin, 0);
var salaryOnly = S.peopleHours([
  { date: days[0], store: 'Thomasville OutRun', shift_name: '5 PM-7 PM', start: '17:00', end: '19:00', employee: 'Jonathan Cowan' },
  { date: days[0], store: 'Thomasville OutRun', shift_name: '4 PM-12 AM', start: '16:00', end: '00:00', employee: 'F' }
], [], [days[0]]);
assert.strictEqual(salaryOnly['Jonathan Cowan'].mgrMin / 60, 2);
assert.strictEqual((salaryOnly['Jonathan Cowan'].shiftMin + salaryOnly['Jonathan Cowan'].onMin), 0);
assert.strictEqual(salaryOnly.F.shiftMin / 60, 8);
assert.strictEqual(salaryOnly.F.mgrMin, 0);
assert.strictEqual(S.sourceDateFor('2026-12-07', S.monthIndex(2026, 10)), '2026-11-02');
assert.strictEqual(S.isOnCallName('On-call 2'), true);
assert.strictEqual(S.isOnCallName('6 AM-2 PM'), false);

console.log('schedule.test.js ok');
