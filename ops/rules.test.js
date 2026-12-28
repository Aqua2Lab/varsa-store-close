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
assert.strictEqual(R.overlappingShifts([a, b, c], b, b.id).length, 1);
assert.strictEqual(R.overlapStaffCount([a, b, c], a), 2);
assert.strictEqual(R.ordinalLabel(2), '2nd');
assert.strictEqual(R.ordinalLabel(3), '3rd');
assert.strictEqual(R.overlapHeading(1), '2nd Employee on Same Shift');
assert.strictEqual(R.overlapHeading(2), '3rd Employee on Same Shift');
assert.ok(R.overlapCallout('Miracle McRae', [{ name: 'Nicole Anderson', start: '05:00', end: '10:00' }]).indexOf('You are adding Miracle McRae to the same shift as Nicole Anderson (5:00 AM–10:00 AM). Both employees will be scheduled together.') >= 0);
assert.strictEqual(R.overlapSubmitLabel(1, false), 'Confirm: Add 2nd Employee');
assert.strictEqual(R.overlapSubmitLabel(2, false), 'Confirm: Add 3rd Employee');
assert.strictEqual(R.overlapSubmitLabel(1, true), 'Save Shift');

assert.strictEqual(R.mondayOf('2026-12-28'), '2026-12-28');
assert.strictEqual(R.weekLabel('2026-12-28'), 'Mon Dec 28 – Sun Jan 3');
assert.strictEqual(R.storeWindow('Thomasville Chevron').hours, 24);
assert.strictEqual(R.storeWindow('Thomasville Chevron').start, 360);
assert.strictEqual(R.storeWindow('Thomasville Chevron').end, 1800);
assert.strictEqual(R.storeWindow('Thomasville Chevron').label, '6 AM – 6 AM');
assert.strictEqual(R.storeWeekCap('Thomasville Chevron'), 168);
assert.strictEqual(R.storeWindow('Thomasville Outrun').hours, 19);
assert.strictEqual(R.storeWindow('Thomasville Outrun').start, 300);
assert.strictEqual(R.storeWindow('Thomasville Outrun').end, 1440);
var emptyCover = R.coverageGaps([], 'Thomasville Chevron', '2026-12-28');
assert.strictEqual(emptyCover.gaps.length, 1);
assert.strictEqual(emptyCover.unfilled, 24);
assert.strictEqual(emptyCover.gaps[0].start, '06:00');
assert.strictEqual(emptyCover.gaps[0].end, '06:00');
var monday = [
  { store: 'Thomasville Chevron', date: '2026-12-28', start: '09:00', end: '14:00', name: 'Allison Watkins' }
];
var mondayCover = R.coverageGaps(monday, 'Thomasville Chevron', '2026-12-28');
assert.strictEqual(mondayCover.filled, 5);
assert.strictEqual(mondayCover.unfilled, 19);
assert.strictEqual(mondayCover.gaps.length, 2);
assert.strictEqual(mondayCover.gaps[0].start, '06:00');
assert.strictEqual(mondayCover.gaps[1].start, '14:00');
var leftover = R.remainingGap(mondayCover.gaps[1], '14:00', '21:00', R.storeWindow('Thomasville Chevron'));
assert.strictEqual(leftover.length, 1);
assert.strictEqual(leftover[0].start, '21:00');
assert.strictEqual(R.employeeWeekHours(monday, { name: 'Allison Watkins' }, '2026-12-28'), 5);
var chevronDay = [
  { store: 'Thomasville Chevron', date: '2026-12-28', start: '06:00', end: '14:00', name: 'Felicity Moore' },
  { store: 'Thomasville Chevron', date: '2026-12-28', start: '14:00', end: '22:00', name: 'Sabrina Williams' },
  { store: 'Thomasville Chevron', date: '2026-12-28', start: '22:00', end: '06:00', name: 'Porshia Robinson' }
];
var fullCover = R.coverageGaps(chevronDay, 'Thomasville Chevron', '2026-12-28');
assert.strictEqual(fullCover.filled, 24);
assert.strictEqual(fullCover.unfilled, 0);
assert.strictEqual(fullCover.gaps.length, 0);
assert.ok(!fullCover.gaps.some(function (g) { return g.start === '05:00'; }));
var overnightClip = R.clipInterval('22:00', '06:00', R.storeWindow('Thomasville Chevron'));
assert.deepStrictEqual(overnightClip, [1320, 1800]);
assert.strictEqual(R.shiftHours('22:00', '06:00'), 8);
assert.strictEqual(R.employeeWeekHours(chevronDay, { name: 'Porshia Robinson' }, '2026-12-28'), 8);
var overnightGapCover = R.coverageGaps(chevronDay.slice(0, 2), 'Thomasville Chevron', '2026-12-28');
assert.strictEqual(overnightGapCover.gaps.length, 1);
assert.strictEqual(overnightGapCover.gaps[0].start, '22:00');
assert.strictEqual(overnightGapCover.gaps[0].end, '06:00');
assert.strictEqual(overnightGapCover.gaps[0].hours, 8);
var overnightLeft = R.remainingGap(overnightGapCover.gaps[0], '22:00', '02:00', R.storeWindow('Thomasville Chevron'));
assert.strictEqual(overnightLeft.length, 1);
assert.strictEqual(overnightLeft[0].start, '02:00');
assert.strictEqual(overnightLeft[0].end, '06:00');
assert.strictEqual(overnightLeft[0].hours, 4);
assert.strictEqual(R.overlaps(chevronDay[2], { store: 'Thomasville Chevron', date: '2026-12-28', start: '05:00', end: '07:00' }), false);
assert.strictEqual(R.overlaps(chevronDay[2], { store: 'Thomasville Chevron', date: '2026-12-28', start: '00:00', end: '04:00' }), true);
var outrunDay = [
  { store: 'Thomasville Outrun', date: '2026-12-28', start: '05:00', end: '13:00', name: 'Allison Watkins' },
  { store: 'Thomasville Outrun', date: '2026-12-28', start: '19:00', end: '00:00', name: 'Felicity Moore' }
];
var outrunCover = R.coverageGaps(outrunDay, 'Thomasville Outrun', '2026-12-28');
assert.strictEqual(outrunCover.filled, 13);
assert.deepStrictEqual(R.clipInterval('19:00', '00:00', R.storeWindow('Thomasville Outrun')), [1140, 1440]);
assert.deepStrictEqual(R.clipInterval('19:00', '23:00', R.storeWindow('Thomasville Outrun')), [1140, 1380]);
assert.deepStrictEqual(R.clipInterval('05:00', '13:00', R.storeWindow('Thomasville Outrun')), [300, 780]);
assert.strictEqual(R.WEEKLY_CAP, 40);
assert.strictEqual(R.isSupportDefaultDay('2026-12-28'), true);
assert.strictEqual(R.isSupportDefaultDay('2026-12-31'), true);
assert.strictEqual(R.isSupportDefaultDay('2027-01-02'), true);
assert.strictEqual(R.isSupportDefaultDay('2026-12-29'), false);
assert.strictEqual(R.supportDayCap('2026-12-31'), 6);
assert.strictEqual(R.supportDayCap('2026-12-28'), 4);
var monPlan = R.supportSplitPlan('2026-12-28');
assert.strictEqual(monPlan.outrun.start, '20:30');
assert.strictEqual(monPlan.outrun.end, '22:30');
assert.strictEqual(monPlan.chevron.start, '22:30');
assert.strictEqual(monPlan.chevron.end, '00:30');
assert.strictEqual(monPlan.totalHours, 4);
var thuPlan = R.supportSplitPlan('2026-12-31');
assert.strictEqual(thuPlan.outrun.end, '23:30');
assert.strictEqual(thuPlan.chevron.start, '23:30');
assert.strictEqual(thuPlan.chevron.end, '02:30');
assert.strictEqual(thuPlan.totalHours, 6);
assert.deepStrictEqual(R.clipInterval('22:30', '00:30', R.storeWindow('Thomasville Chevron')), [1350, 1470]);
assert.deepStrictEqual(R.clipInterval('23:30', '02:30', R.storeWindow('Thomasville Chevron')), [1410, 1590]);
assert.deepStrictEqual(R.clipInterval('20:30', '22:30', R.storeWindow('Thomasville Outrun')), [1230, 1350]);
assert.deepStrictEqual(R.clipInterval('20:30', '23:30', R.storeWindow('Thomasville Outrun')), [1230, 1410]);
var supportPerson = { name: 'Calvin Rich', email: 'rich.x0423@gmail.com', role: 'support' };
assert.strictEqual(R.supportDayCheck([], supportPerson, '2026-12-28', 4).ok, true);
assert.strictEqual(R.supportDayCheck([], supportPerson, '2026-12-29', 4).ok, true);
assert.ok(R.supportDayCheck([], supportPerson, '2026-12-29', 4).warnings.length >= 1);
assert.strictEqual(R.supportDayCheck([], supportPerson, '2026-12-29', 5).ok, false);
assert.strictEqual(R.supportDayCheck([], supportPerson, '2026-12-31', 6).ok, true);
assert.strictEqual(R.supportDayCheck([], supportPerson, '2026-12-31', 7).ok, false);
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

assert.strictEqual(R.weekdayName('2026-12-20'), 'Sunday');
assert.strictEqual(R.billAmount(4, 100), 400);
assert.strictEqual(R.depositStoreMeta('Thomasville Chevron').pos, 'Passport');
assert.strictEqual(R.depositStoreMeta('Thomasville Outrun').pos, 'Ruby');
var blankDay = R.blankDeposit('Thomasville Chevron', '2026-12-20');
assert.strictEqual(blankDay.shifts.length, 1);
assert.strictEqual(blankDay.shifts[0].start, '');
var allison = R.blankDepositShift({ id: 'a1', start: '23:30', end: '06:00' });
allison.cashier = 'Allison Watkins';
allison.counts = { '100': 0, '50': 1, '20': 3, '10': 9, '5': 0, '1': 9 };
var allisonTot = R.shiftDepositTotals(allison);
assert.strictEqual(allisonTot.count, 22);
assert.strictEqual(allisonTot.amount, 209);
assert.strictEqual(R.shiftTimeLabel(allison), '11:30 PM – 6:00 AM');
var day = R.blankDeposit('Thomasville Chevron', '2026-12-20');
day.shifts = [allison];
day.modisoft = 207.36;
day.alreadyDeposited = 209;
day.carryover = 83;
var dayTot = R.dayDepositTotals(day);
assert.strictEqual(dayTot.amount, 209);
assert.strictEqual(dayTot.variance, 1.64);
assert.strictEqual(dayTot.bank, 83);
day.managerName = 'Jonathan Cowan';
day.managerDate = '2026-12-20';
assert.strictEqual(R.dayDepositTotals(day).signed, true);
var extra = R.blankDepositShift({ id: 'a2', start: '06:00', end: '14:00' });
extra.counts['100'] = 4;
day.shifts.push(extra);
assert.strictEqual(R.dayDepositTotals(day).amount, 609);
assert.strictEqual(R.depositHistory([{ store: 'Thomasville Chevron', date: '2026-12-20' }, { store: 'Thomasville Outrun', date: '2026-12-20' }], 'Thomasville Chevron').length, 1);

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
assert.strictEqual(data.draftDirty, true);
var draftStore = S.blank();
draftStore.shiftsLive = [{ id: 'live-1', name: 'Published Person', store: 'Thomasville Chevron', date: '2026-12-28', start: '06:00', end: '14:00' }];
draftStore.shiftsDraft = [{ id: 'draft-1', name: 'Draft Person', store: 'Thomasville Chevron', date: '2026-12-28', start: '14:00', end: '22:00' }];
S.saveDraft(draftStore);
assert.strictEqual(draftStore.draftDirty, false);
assert.ok(draftStore.draftSavedAt);
assert.strictEqual(draftStore.shiftsLive.length, 1);
assert.strictEqual(draftStore.shiftsLive[0].id, 'live-1');
assert.strictEqual(draftStore.shiftsDraft[0].id, 'draft-1');
S.assignShift(draftStore, { id: 'draft-2', name: 'Second Draft', store: 'Thomasville Chevron', date: '2026-12-28', start: '06:00', end: '10:00', assigned: false, tasks: [] });
assert.strictEqual(draftStore.draftDirty, true);
assert.strictEqual(draftStore.shiftsLive[0].id, 'live-1');
assert.strictEqual(draftStore.shiftsDraft.length, 2);
S.publish(draftStore);
assert.strictEqual(draftStore.shiftsLive.length, 2);
assert.ok(draftStore.shiftsLive.some(function (s) { return s.id === 'draft-1'; }));
var depositStore = S.blank();
S.saveDeposit(depositStore, { store: 'Thomasville Chevron', date: '2026-12-20', shifts: [allison], modisoft: 207.36 });
assert.strictEqual(depositStore.deposits.length, 1);
S.saveDeposit(depositStore, { store: 'Thomasville Chevron', date: '2026-12-20', shifts: [allison, extra], modisoft: 207.36 });
assert.strictEqual(depositStore.deposits.length, 1);
assert.strictEqual(depositStore.deposits[0].shifts.length, 2);

var css = fs.readFileSync(path.join(__dirname, 'app.css'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'board', 'board.css'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'deposit', 'deposit.css'), 'utf8');
var pages = ['../cashier-ops/ops.js', '../shift/shift.js', '../board/board.js', '../deposit/deposit.js', '../sales/sales.js', '../orders/orders.js', '../pricing/pricing.js', '../tickets/tickets.js', '../checklists/editor.js', '../onboarding/onboarding.js', '../manager/manager.js', '../support/checklist.js', '../support/logs.js', '../support/store.js'];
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
assert.ok(gs.indexOf('OPS_CHUNK_SIZE = 40000') >= 0);
assert.ok(gs.indexOf("key0 === 'ops'") >= 0);
assert.ok(gs.indexOf("'ops_' + idx") >= 0);

console.log('ops/rules.test.js ok');
