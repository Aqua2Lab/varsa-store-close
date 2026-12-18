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
assert.strictEqual(configContext.STORE_HOURS['Thomasville OutRun'].hoursPerDay, 19);
assert.strictEqual(configContext.STORE_HOURS['Thomasville Chevron'].hoursPerDay, 24);
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville Chevron'].map(function (t) { return t.name; }).join('|'), '6 AM-2 PM|2 PM-10 PM|10 PM-6 AM');
assert.strictEqual(configContext.SHIFT_TEMPLATES['Thomasville OutRun'].map(function (t) { return t.name + ' ' + t.start + '-' + t.end + (t.role ? ' ' + t.role : ''); }).join('|'), '5 AM-1 PM 05:00-13:00|12 PM-5 PM 12:00-17:00|5 PM-7 PM 17:00-19:00 manager|7 PM-12 AM 19:00-00:00');
var cashierH = 0, mgrH = 0;
configContext.SHIFT_TEMPLATES['Thomasville OutRun'].forEach(function (t) {
  var hrs = S.shiftHours(t.start, t.end);
  if (t.role === 'manager') mgrH += hrs; else cashierH += hrs;
});
assert.strictEqual(cashierH, 18);
assert.strictEqual(mgrH, 2);
assert.strictEqual(S.isManagerShiftName('Thomasville OutRun', '5 PM-7 PM'), true);
assert.strictEqual(S.isManagerShiftName('Thomasville OutRun', '7 PM-12 AM'), false);
assert.strictEqual(S.isManagerShiftName('Thomasville Chevron', '6 AM-2 PM'), false);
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
assert.strictEqual(S.shiftHours(mid.start, mid.end), 5);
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
assert.strictEqual(current.legacy, false);
assert.strictEqual(current.end, '00:00');
var managerShift = S.normalizeShift('Thomasville OutRun', { shift_name: '5 PM-7 PM', start: '17:00', end: '19:00' });
assert.strictEqual(managerShift.legacy, false);
assert.strictEqual(S.shiftHours(managerShift.start, managerShift.end), 2);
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
  shifts.push({ date: dt, store: 'Thomasville OutRun', shift_name: '12 PM-5 PM', start: '12:00', end: '17:00', employee: 'E' });
  shifts.push({ date: dt, store: 'Thomasville OutRun', shift_name: '5 PM-7 PM', start: '17:00', end: '19:00', employee: 'Jonathan Cowan' });
  shifts.push({ date: dt, store: 'Thomasville OutRun', shift_name: '7 PM-12 AM', start: '19:00', end: '00:00', employee: 'F' });
  shifts.push({ date: dt, store: 'Thomasville OutRun', shift_name: 'On-call 1', start: '18:00', end: '20:00', employee: 'Q' });
});
var manager = days.filter(function (d) { var x = S.parseISO(d).getDay(); return x >= 1 && x <= 5; }).map(function (d) {
  return { date: d, employee: 'Jonathan Cowan', start: '08:00', end: '16:00', kind: 'shift' };
});
var sum = S.summarize({
  dates: days, shifts: shifts, manager: manager, rate: 10, mode: 'plan',
  stores: ['Thomasville Chevron', 'Thomasville OutRun'],
  hoursPerDay: { 'Thomasville Chevron': 24, 'Thomasville OutRun': 19 }
});
assert.strictEqual(sum.stores['Thomasville Chevron'].schedMin / 60, 168);
assert.strictEqual(sum.stores['Thomasville Chevron'].budgetMin / 60, 168);
assert.strictEqual(Math.round(sum.stores['Thomasville Chevron'].budgetMin / 60 * 10), 1680);
assert.strictEqual(sum.stores['Thomasville OutRun'].schedMin / 60, 140);
assert.strictEqual(sum.stores['Thomasville OutRun'].shiftMin / 60, 126);
assert.strictEqual(sum.stores['Thomasville OutRun'].onMin / 60, 14);
assert.strictEqual(sum.stores['Thomasville OutRun'].days[0].shiftMin / 60, 18);
assert.strictEqual(sum.stores['Thomasville OutRun'].days[0].budgetMin / 60, 19);
assert.strictEqual(sum.stores['Thomasville OutRun'].budgetMin / 60, 133);
assert.strictEqual(Math.round(133 * 10), 1330);
assert.strictEqual(sum.managerMin / 60, 54);
assert.ok(sum.stores['Thomasville OutRun'].schedMin > sum.stores['Thomasville OutRun'].budgetMin);
var legacyDay = S.summarize({
  dates: [days[0]], shifts: [
    { date: days[0], store: 'Thomasville OutRun', shift_name: '1 PM-12 AM', start: '13:00', end: '00:00', employee: 'E' },
    { date: days[0], store: 'Thomasville OutRun', shift_name: 'Mid', start: '12:00', end: '17:00', employee: 'D' },
    { date: days[0], store: 'Thomasville Chevron', shift_name: '6 AM-2 PM', start: '06:00', end: '14:00', employee: 'D' }
  ],
  manager: [], rate: 10, mode: 'plan', stores: ['Thomasville Chevron', 'Thomasville OutRun'],
  hoursPerDay: { 'Thomasville Chevron': 24, 'Thomasville OutRun': 19 }
});
assert.strictEqual(legacyDay.stores['Thomasville OutRun'].schedMin / 60, 16);
assert.strictEqual(legacyDay.stores['Thomasville OutRun'].budgetMin / 60, 19);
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
assert.strictEqual((people.E.shiftMin + people.E.onMin) / 60, 35);
assert.strictEqual((people.F.shiftMin + people.F.onMin) / 60, 35);
assert.strictEqual(people.F.mgrMin, 0);
assert.strictEqual(people.Q.onMin / 60, 14);
assert.strictEqual((people['Jonathan Cowan'].shiftMin + people['Jonathan Cowan'].onMin) / 60, 0);
assert.strictEqual(people['Jonathan Cowan'].mgrMin / 60, 54);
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

assert.strictEqual(S.durLabel(3 * 3600000), '3h');
assert.strictEqual(S.durLabel(5 * 3600000), '5h');
assert.strictEqual(S.durLabel(90 * 60000), '1h 30m');
assert.strictEqual(S.durLabel(45 * 60000), '45m');
assert.strictEqual(S.durLabel(0), '0h');
assert.strictEqual(S.parseISO('2026-11-30').getDay(), 1);

function asg(partial) {
  return {
    id: partial.id,
    employee: partial.employee || 'Casey Patel',
    date: partial.date,
    start: partial.start,
    end: partial.end,
    store: partial.store || 'Thomasville OutRun',
    shiftName: partial.shiftName || partial.id,
    oncall: !!partial.oncall,
    manager: !!partial.manager,
    kind: partial.kind || (partial.oncall ? 'oncall' : 'shift'),
    inWeek: partial.inWeek !== false
  };
}
function kinds(report, kind) {
  return report.warnings.filter(function (item) { return item.kind === kind; });
}

var cross = S.inspectSchedule([
  asg({ id: 'o', employee: 'Casey Patel', date: '2026-11-30', start: '12:00', end: '17:00', store: 'Thomasville OutRun', shiftName: '12 PM-5 PM' }),
  asg({ id: 'c', employee: 'Casey Patel', date: '2026-11-30', start: '14:00', end: '22:00', store: 'Thomasville Chevron', shiftName: '2 PM-10 PM' })
], [], { 'Casey Patel': 'cashier' });
assert.strictEqual(cross.critical.length, 1);
assert.strictEqual(cross.critical[0].kind, 'overlap');
assert.strictEqual(cross.critical[0].text, 'Casey Patel · Mon 11/30 — Double-booked (3h overlap): OutRun 12 PM-5 PM & Chevron 2 PM-10 PM');
assert.deepStrictEqual(cross.critical[0].cellIds.slice().sort(), ['c', 'o']);
assert.ok(kinds(cross, 'long-day').length === 1);
assert.strictEqual(kinds(cross, 'long-day')[0].dayMs, 13 * 3600000);

var onCallOverlap = S.inspectSchedule([
  asg({ id: 'o', employee: 'Letavia Evans', date: '2026-12-04', start: '12:00', end: '17:00', store: 'Thomasville OutRun', shiftName: '12 PM-5 PM' }),
  asg({ id: 'call', employee: 'Letavia Evans', date: '2026-12-04', start: '14:00', end: '22:00', store: 'Thomasville Chevron', shiftName: 'On-call 1', oncall: true, kind: 'oncall' })
], []);
assert.strictEqual(onCallOverlap.critical.length, 1);
assert.strictEqual(onCallOverlap.critical[0].text, 'Letavia Evans · Fri 12/4 — Double-booked (3h overlap): OutRun 12 PM-5 PM & Chevron On-Call 2 PM–10 PM');

var overnight = S.inspectSchedule([
  asg({ id: 'night', employee: 'Jordan Hale', date: '2026-11-30', start: '22:00', end: '06:00', store: 'Thomasville Chevron', shiftName: '10 PM-6 AM' }),
  asg({ id: 'morn', employee: 'Jordan Hale', date: '2026-12-01', start: '05:00', end: '13:00', store: 'Thomasville OutRun', shiftName: '5 AM-1 PM' })
], []);
assert.strictEqual(overnight.critical.length, 1);
assert.strictEqual(overnight.critical[0].overlapMs, 3600000);
assert.strictEqual(overnight.critical[0].text, 'Jordan Hale · Mon 11/30–Tue 12/1 — Double-booked (1h overlap): Chevron 10 PM-6 AM & OutRun 5 AM-1 PM');
assert.deepStrictEqual(overnight.critical[0].cellIds.slice().sort(), ['morn', 'night']);

var backToBack = S.inspectSchedule([
  asg({ id: 'night', employee: 'Morgan Ellis', date: '2026-11-30', start: '22:00', end: '06:00', store: 'Thomasville Chevron', shiftName: '10 PM-6 AM' }),
  asg({ id: 'open', employee: 'Morgan Ellis', date: '2026-12-01', start: '06:00', end: '14:00', store: 'Thomasville Chevron', shiftName: '6 AM-2 PM' })
], []);
assert.strictEqual(backToBack.critical.length, 0);
assert.strictEqual(kinds(backToBack, 'rest').length, 1);
assert.strictEqual(kinds(backToBack, 'rest')[0].gapMs, 0);
assert.ok(kinds(backToBack, 'rest')[0].text.indexOf('0h rest') >= 0);

var fiveHourRest = S.inspectSchedule([
  asg({ id: 'close', employee: 'Drew Singh', date: '2026-12-05', start: '19:00', end: '00:00', store: 'Thomasville OutRun', shiftName: '7 PM-12 AM' }),
  asg({ id: 'open', employee: 'Drew Singh', date: '2026-12-06', start: '05:00', end: '13:00', store: 'Thomasville OutRun', shiftName: '5 AM-1 PM' })
], []);
assert.strictEqual(fiveHourRest.critical.length, 0);
assert.strictEqual(kinds(fiveHourRest, 'rest').length, 1);
assert.strictEqual(kinds(fiveHourRest, 'rest')[0].gapMs, 5 * 3600000);
assert.strictEqual(kinds(fiveHourRest, 'rest')[0].text, 'Drew Singh · Sat 12/5–Sun 12/6 — Tight turnaround (5h rest): OutRun 7 PM-12 AM then OutRun 5 AM-1 PM');

var midnight = S.inspectSchedule([
  asg({ id: 'close', employee: 'Drew Singh', date: '2026-12-05', start: '19:00', end: '24:00', store: 'Thomasville OutRun', shiftName: '7 PM-12 AM' }),
  asg({ id: 'open', employee: 'Drew Singh', date: '2026-12-06', start: '05:00', end: '13:00', store: 'Thomasville OutRun', shiftName: '5 AM-1 PM' })
], []);
assert.strictEqual(midnight.critical.length, 0);
assert.strictEqual(kinds(midnight, 'rest')[0].gapMs, 5 * 3600000);

var sixHourRest = S.inspectSchedule([
  asg({ id: 'night', employee: 'Morgan Ellis', date: '2026-12-05', start: '22:00', end: '06:00', store: 'Thomasville Chevron', shiftName: '10 PM-6 AM' }),
  asg({ id: 'mid', employee: 'Morgan Ellis', date: '2026-12-06', start: '12:00', end: '17:00', store: 'Thomasville OutRun', shiftName: '12 PM-5 PM' })
], []);
assert.strictEqual(sixHourRest.critical.length, 0);
assert.strictEqual(kinds(sixHourRest, 'rest')[0].text, 'Morgan Ellis · Sat 12/5–Sun 12/6 — Tight turnaround (6h rest): Chevron 10 PM-6 AM then OutRun 12 PM-5 PM');

var exactEight = S.inspectSchedule([
  asg({ id: 'day', employee: 'Jordan Hale', date: '2026-11-30', start: '05:00', end: '13:00', store: 'Thomasville OutRun', shiftName: '5 AM-1 PM' })
], [{ id: 'open1', store: 'Thomasville Chevron', date: '2026-11-30', shiftName: '6 AM-2 PM' }], { 'Jordan Hale': 'cashier' });
assert.strictEqual(exactEight.ok, true);
assert.strictEqual(exactEight.critical.length, 0);
assert.strictEqual(exactEight.warnings.length, 0);
assert.strictEqual(exactEight.openShifts.length, 1);
assert.strictEqual(exactEight.openShifts[0].text, 'Chevron · Mon 11/30 · 6 AM-2 PM');

var longDay = S.inspectSchedule([
  asg({ id: 'morn', employee: 'Jonathan Cowan', date: '2026-11-30', start: '08:00', end: '16:00', kind: 'manager', manager: true, shiftName: 'Manager' }),
  asg({ id: 'eve', employee: 'Jonathan Cowan', date: '2026-11-30', start: '17:00', end: '19:00', store: 'Thomasville OutRun', shiftName: '5 PM-7 PM', manager: true })
], []);
assert.strictEqual(longDay.critical.length, 0);
assert.strictEqual(kinds(longDay, 'overtime').length, 0);
assert.strictEqual(kinds(longDay, 'long-day').length, 1);
assert.strictEqual(kinds(longDay, 'long-day')[0].dayMs, 10 * 3600000);
assert.strictEqual(kinds(longDay, 'long-day')[0].text, 'Jonathan Cowan · Mon 11/30 — 10h scheduled this day (over 8h): Manager 8 AM–4 PM & OutRun 5 PM-7 PM');
assert.deepStrictEqual(kinds(longDay, 'long-day')[0].cellIds.slice().sort(), ['eve', 'morn']);
assert.strictEqual(kinds(longDay, 'rest').length, 1);
assert.strictEqual(kinds(longDay, 'rest')[0].gapMs, 3600000);

var daysOt = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
var otBlocks = daysOt.map(function (dt, idx) {
  return asg({ id: 'd' + idx, employee: 'Avery Brooks', date: dt, start: '06:00', end: '14:00', store: 'Thomasville Chevron', shiftName: '6 AM-2 PM' });
});
otBlocks.push(asg({ id: 'salary', employee: 'Avery Brooks', date: '2026-11-30', start: '17:00', end: '19:00', store: 'Thomasville OutRun', shiftName: '5 PM-7 PM', manager: true }));
var ot = S.inspectSchedule(otBlocks, [], { 'Avery Brooks': 'cashier' });
assert.strictEqual(kinds(ot, 'overtime').length, 1);
assert.strictEqual(kinds(ot, 'overtime')[0].weekMs, 48 * 3600000);
assert.deepStrictEqual(kinds(ot, 'overtime')[0].cellIds, ['d5']);
assert.ok(kinds(ot, 'overtime')[0].text.indexOf('48h this week (8h over 40)') >= 0);
assert.ok(kinds(ot, 'overtime')[0].text.indexOf('35 to 40') >= 0);

var exactlyForty = daysOt.slice(0, 5).map(function (dt, idx) {
  return asg({ id: 'e' + idx, employee: 'Casey Patel', date: dt, start: '06:00', end: '14:00', store: 'Thomasville Chevron', shiftName: '6 AM-2 PM' });
});
assert.strictEqual(kinds(S.inspectSchedule(exactlyForty, [], { 'Casey Patel': 'cashier' }), 'overtime').length, 0);

var salaryWeek = [];
S.rangeDays('2026-11-30', '2026-12-06').forEach(function (dt, idx) {
  salaryWeek.push(asg({ id: 's' + idx, employee: 'Jonathan Cowan', date: dt, start: '08:00', end: '16:00', kind: 'manager', manager: true, shiftName: 'Manager' }));
});
var salaryReport = S.inspectSchedule(salaryWeek, [], { 'Jonathan Cowan': 'manager' });
assert.strictEqual(kinds(salaryReport, 'overtime').length, 0);
assert.strictEqual(salaryReport.ok, true);

var badCall = S.inspectSchedule([
  asg({ id: 'bad', employee: 'Quinn Adams', date: '2026-12-05', start: '', end: '', store: 'Thomasville Chevron', shiftName: 'On-call 1', oncall: true, kind: 'oncall' }),
  asg({ id: 'zero', employee: 'Quinn Adams', date: '2026-12-06', start: '08:00', end: '08:00', store: 'Thomasville OutRun', shiftName: 'On-call 2', oncall: true, kind: 'oncall' })
], []);
assert.strictEqual(badCall.critical.length, 2);
assert.ok(badCall.critical.every(function (item) { return item.kind === 'invalid-oncall'; }));
assert.strictEqual(badCall.critical[0].text, 'Quinn Adams · Sat 12/5 — On-call needs a valid From and To: Chevron On-Call');

var goodNightCall = S.inspectSchedule([
  asg({ id: 'nightcall', employee: 'Quinn Adams', date: '2026-11-30', start: '22:00', end: '06:00', store: 'Thomasville Chevron', shiftName: 'On-call 1', oncall: true, kind: 'oncall' })
], []);
assert.strictEqual(goodNightCall.ok, true);

var clean = [];
S.rangeDays('2026-11-30', '2026-12-06').forEach(function (dt, idx) {
  clean.push(asg({ id: 'c' + idx, employee: 'Casey Patel', date: dt, start: '12:00', end: '17:00', store: 'Thomasville OutRun', shiftName: '12 PM-5 PM' }));
});
var cleanReport = S.inspectSchedule(clean, [
  { id: 'g1', store: 'Thomasville Chevron', date: '2026-11-30', shiftName: '6 AM-2 PM' }
], { 'Casey Patel': 'cashier' });
assert.strictEqual(cleanReport.ok, true);
assert.strictEqual(cleanReport.critical.length, 0);
assert.strictEqual(cleanReport.warnings.length, 0);
assert.strictEqual(cleanReport.openShifts.length, 1);

console.log('schedule.test.js ok');
