/* My Schedule live-board math, email match, and 0h regression.
   Run: node my-schedule/schedule.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var sched = require('./schedule.js');

var user = { email: 'casey@example.com', name: 'Casey Cashier' };
var today = '2026-12-31';

assert.strictEqual(sched.mondayOf(today), '2026-12-28');
assert.strictEqual(sched.shiftHours('06:00', '14:00'), 8);
assert.strictEqual(sched.shiftHours('22:00', '06:00'), 8);
assert.strictEqual(sched.fmtHours('', '06:00', '14:00'), '8h');
assert.strictEqual(sched.fmtHours('', '22:00', '06:00'), '8h');
assert.strictEqual(sched.fmtHours(0, '14:00', '22:00'), '8h');
assert.strictEqual(sched.hoursValue('', '22:00', '06:00'), 8);

var bundle = {
  shiftsLive: [
    { date: '2026-12-27', store: 'Thomasville Chevron', email: user.email, name: user.name, start: '06:00', end: '14:00', hours: 8 },
    { date: '2026-12-28', store: 'Thomasville Chevron', email: user.email, name: user.name, start: '06:00', end: '14:00', hours: '' },
    { date: '2026-12-31', store: 'Thomasville OutRun', email: 'Casey@Example.com', name: user.name, start: '22:00', end: '06:00', hours: '' },
    { date: '2027-01-05', store: 'Thomasville Chevron', email: user.email, name: user.name, start: '14:00', end: '22:00', hours: 8 },
    { date: '2026-12-31', store: 'Thomasville Chevron', email: 'other@example.com', name: user.name, start: '06:00', end: '14:00', hours: 8 },
    { date: '2026-12-30', store: 'Thomasville Chevron', email: '', name: user.name, start: '06:00', end: '14:00', hours: 8 }
  ],
  weeks: [{ slots: [{ id: 'old', date: '2026-12-07', store: 'Thomasville Chevron', start: '06:00', end: '14:00' }] }],
  requests: [{ email: user.email, kind: 'primary', status: 'approved', slotId: 'old' }]
};

var mine = sched.assignedShifts(bundle, user, today);
assert.deepStrictEqual(mine.map(function (s) { return s.date + ' ' + s.start + ' ' + s.hours; }), [
  '2026-12-28 06:00 8',
  '2026-12-31 22:00 8',
  '2027-01-05 14:00 8'
]);
assert.strictEqual(mine[1].store, 'Thomasville Outrun');

var days = sched.scheduleDays(mine, today);
assert.strictEqual(days[0].date, '2026-12-28');
assert.strictEqual(days[days.length - 1].date, '2027-01-05');
assert.ok(days.some(function (day) { return day.date === '2026-12-29' && day.shifts.length === 0; }));
assert.ok(days.some(function (day) { return day.date === '2026-12-31' && day.shifts.length === 1; }));

var src = fs.readFileSync(path.join(__dirname, 'schedule.js'), 'utf8');
assert.ok(src.indexOf('varsa.ops.v1') === -1);
assert.ok(src.indexOf('bundle.shiftsLive') >= 0);
assert.ok(src.indexOf('Not scheduled') >= 0);

console.log('my-schedule/schedule.test.js ok');
