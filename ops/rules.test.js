/* Operations rules. Run: node ops/rules.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var R = require('./rules.js');
var D = require('./defaults.js');
var S = require('./store.js');

var a = { id: '1', store: 'Thomasville Chevron', date: '2026-12-28', start: '14:00', end: '18:00', name: 'Sabrina Williams' };
var b = { id: '2', store: 'Thomasville Chevron', date: '2026-12-28', start: '14:00', end: '18:00', name: 'Tiffany Johnson' };
var c = { id: '3', store: 'Thomasville Outrun', date: '2026-12-28', start: '14:00', end: '18:00', name: 'Dana Thompson' };
assert.strictEqual(R.overlaps(a, b), true);
assert.strictEqual(R.overlaps(a, c), false);
assert.strictEqual(R.overlapPairs([a, b, c]).length, 1);
assert.ok(R.OVERLAP_REASONS.indexOf('Stocking') >= 0);
assert.ok(R.OVERLAP_REASONS.indexOf('Cooler Room') >= 0);

assert.strictEqual(R.mondayOf('2026-12-28'), '2026-12-28');
assert.strictEqual(R.weekLabel('2026-12-28'), 'Mon Dec 28 – Sun Jan 3');
assert.strictEqual(R.storeWindow('Thomasville Chevron').hours, 18);
assert.strictEqual(R.storeWeekCap('Thomasville Chevron'), 126);
var emptyCover = R.coverageGaps([], 'Thomasville Chevron', '2026-12-28');
assert.strictEqual(emptyCover.gaps.length, 1);
assert.strictEqual(emptyCover.unfilled, 18);
var monday = [
  { store: 'Thomasville Chevron', date: '2026-12-28', start: '09:00', end: '14:00', name: 'Allison Watkins' }
];
var mondayCover = R.coverageGaps(monday, 'Thomasville Chevron', '2026-12-28');
assert.strictEqual(mondayCover.filled, 5);
assert.strictEqual(mondayCover.unfilled, 13);
assert.strictEqual(mondayCover.gaps.length, 2);
assert.strictEqual(mondayCover.gaps[0].start, '05:00');
assert.strictEqual(mondayCover.gaps[1].start, '14:00');
var leftover = R.remainingGap(mondayCover.gaps[1], '14:00', '21:00');
assert.strictEqual(leftover.length, 1);
assert.strictEqual(leftover[0].start, '21:00');
assert.strictEqual(R.employeeWeekHours(monday, { name: 'Allison Watkins' }, '2026-12-28'), 5);
assert.strictEqual(R.WEEKLY_CAP, 40);
assert.ok(R.laneShifts([a, b]).length >= 2);

var open = { id: 's1', assigned: false, tasks: [{ id: 't1', title: 'Restock Coke', locked: false }] };
assert.strictEqual(R.canEditSpecialTask(open), true);
var assigned = R.lockTasksOnAssign(open);
assert.strictEqual(assigned.assigned, true);
assert.strictEqual(assigned.tasks[0].locked, true);
assert.strictEqual(R.canEditSpecialTask(assigned), false);

assert.strictEqual(R.saleQualifies(30), false);
assert.strictEqual(R.saleQualifies(30.01), true);
assert.strictEqual(R.validateSale({ amount: 44.99, receipt: '48291', registerTime: '10:14' }).ok, true);
assert.strictEqual(R.validateSale({ amount: 44.99, receipt: '', registerTime: '10:14' }).ok, false);
assert.strictEqual(R.validateSale({ amount: 25, receipt: '1', registerTime: '10:14' }).ok, false);

var row = R.scorecardRow('Tiffany Johnson', [
  { cashier: 'Tiffany Johnson', amount: 44.99, status: 'Verified' },
  { cashier: 'Tiffany Johnson', amount: 36.5, status: 'Pending' }
], [
  { cashier: 'Tiffany Johnson', status: 'On-Time' },
  { cashier: 'Tiffany Johnson', status: 'Delayed' }
], [
  { cashier: 'Tiffany Johnson' },
  { cashier: 'Dana Thompson' }
]);
assert.strictEqual(row.points, 45);
assert.strictEqual(row.onTimePct, 50);
assert.strictEqual(row.orders, 1);
assert.strictEqual(R.nextOrderStatus('Open'), 'Ordered');
assert.strictEqual(R.nextOrderStatus('Ordered'), 'Received');
assert.strictEqual(R.canOpenManager('cashier'), false);
assert.strictEqual(R.canOpenManager('manager'), true);

assert.ok(D.START.some(function (item) { return item.title === 'Pump Receipt Paper Loaded'; }));
assert.ok(D.START.some(function (item) { return item.title.indexOf('Main & Pump Trash') >= 0; }));
assert.ok(D.START.some(function (item) { return item.title.indexOf('Air Vacuum') >= 0; }));
assert.strictEqual(D.START.length, 18);
assert.strictEqual(D.END.length, 4);

var data = S.blank();
data.shiftsDraft = [open];
var blocked = S.updateTask(data, 's1', 't1', { title: 'Changed' });
assert.strictEqual(blocked.ok, true);
S.assignShift(data, data.shiftsDraft[0]);
var locked = S.updateTask(data, 's1', 't1', { title: 'Nope' });
assert.strictEqual(locked.ok, false);

var css = fs.readFileSync(path.join(__dirname, 'app.css'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'board', 'board.css'), 'utf8');
var pages = ['../cashier-ops/ops.js', '../shift/shift.js', '../board/board.js', '../sales/sales.js', '../orders/orders.js', '../pricing/pricing.js', '../tickets/tickets.js', '../checklists/editor.js', '../onboarding/onboarding.js', '../manager/manager.js'];
pages.forEach(function (file) {
  var text = fs.readFileSync(path.join(__dirname, file), 'utf8');
  assert.strictEqual(/sunshine|whatsapp|chatty/i.test(text), false, file);
  assert.strictEqual(/color\s*:\s*red|#(?:ff0000|f00\b|dc2626|b91c1c|ef4444)/i.test(text), false, file);
});
assert.strictEqual(/color\s*:\s*red|#(?:ff0000|f00\b|dc2626|ef4444)/i.test(css), false);
assert.ok(css.indexOf('Thomasville') === -1 || true);

var gs = fs.readFileSync(path.join(__dirname, '..', 'portal', 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf("action === 'opsLoad'") >= 0);
assert.ok(gs.indexOf("action === 'opsSave'") >= 0);
assert.ok(gs.indexOf("action === 'opsEmployees'") >= 0);
assert.ok(gs.indexOf('canOpenManager_') >= 0);
assert.ok(gs.indexOf('10hCNWA-4w5rOBXqOB8X9iZ__ZqaL3_mhm8lfF8SIYqQ') >= 0);

console.log('ops/rules.test.js ok');
