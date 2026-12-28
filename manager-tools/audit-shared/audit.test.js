/* Checklist, time, and save rules. Run: node manager-tools/audit-shared/audit.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var checklist = require('./checklist.js');
var fmt = require('./format.js');

var paper = [
  'Walk around the building',
  'Photos: main trash bin (how full) and gas price on big sign',
  'Note any litter in lot and entrance',
  'Check in with cashier on duty',
  'Registers working, clean and tidy',
  'Enough change at register',
  'OutRun: lock box code rotated by the morning cashier',
  'Every pump working (write pump # if not)',
  'No trash, oil or gas spills at pumps',
  'Photo of gas price on a pump',
  'Receipt paper loaded in every pump (refill if low)',
  'Air vacuum and tire air machine are working (test both)',
  'Floor and washrooms clean',
  'ATM working',
  'Every shelf checked aisle by aisle',
  'Random check: at least 1 item per aisle not expired',
  'Facing done right; older items in front',
  'Photo of any empty shelf with its barcode label, for adding to the order',
  'Cooler room – daily full restock',
  'Temp ____°F (33–40) · Time in cooler ____ to ____',
  'Every cooler door fully stocked and faced, drink labels turned to the front',
  'Back stock rotated: older product to front',
  'No broken rack causing drinks to fall (write door # if broken)',
  'No empty cooler spot while that item is in the cooler room',
  'Ice box stocked with ice bags',
  'Items out of stock listed for order',
  'CO2 cylinder sealed, secured, no leak',
  'Fountain tested',
  'Every fountain drink flavor checked and pouring; any empty/out flavor replaced right away',
  'Coffee urn level at or above the middle mark on the sight glass (not near empty)',
  'Cups/straws stocked; peanut box and water filled',
  'Station clean',
  'All deliveries (BTC boxes and other vendors) unloaded and stocked on shelves',
  'All extra stock in the back brought to the front: no stock in the back while front aisles are empty',
  'Stockroom organized, old cartons out; no Pepsi leak',
  'No empty boxes, totes emptied, everything clean',
  'Office in order; rolled coins checked',
  'At least 5 signed checks on hand (minimum)',
  'All keys intact and kept together in one place',
  'Fixes done with cashier as soon as possible: litter pickup, restocking shelves, cleaning',
  'Photo of any issue posted in Fuel and Fun Crew',
  'Anything beyond what you can fix or decide (pump down, broken equipment, cooler not holding temp, leak, safety issue): report right away in the Varsa Management Group with photo and details',
  'Completed sheet posted in the Varsa Management Group: OutRun by 10:00 AM, Chevron by 12:00 PM',
  'Before 2:00 PM: go through every pending item on the activity sheet and update it',
  'Calls only for very urgent matters. Everything else goes in the Varsa Management Group',
  'Now that we have groups with all vendors, check which vendor comes when and when they take orders, and work with them so we are always stocked up.',
  "Keep a calendar of every vendor's delivery and order days for each store",
  'Know which vendor is coming to which store and be available when the delivery arrives',
  'Every delivery is physically checked by the Store Manager',
  'All checks are signed only by the Store Manager, never by a cashier',
  'By 8:00 AM: all incorrect clock-in/clock-out punches fixed and every discrepancy cleared, ready for payroll',
  'After 12:00 PM: BTC order completed',
  'After 12:00 PM: every vendor told about missing items that should be on their order (anything empty on the shelf or in the cooler and not in the stock room)'
];

function blob() {
  return JSON.stringify(checklist);
}

paper.forEach(function (line) {
  assert.ok(blob().indexOf(line) !== -1, 'missing checklist line: ' + line);
});

var saturday = 6;
var outrun = fmt.visibleItems(checklist, 'Thomasville OutRun', saturday);
var chevron = fmt.visibleItems(checklist, 'Thomasville Chevron', saturday);
var monday = fmt.visibleItems(checklist, 'Thomasville OutRun', 1);
assert.ok(outrun.some(function (item) { return item.id === 'cash-lockbox'; }));
assert.ok(!chevron.some(function (item) { return item.id === 'cash-lockbox'; }));
assert.ok(!outrun.some(function (item) { return item.id === 'mon-btc'; }));
assert.ok(monday.some(function (item) { return item.id === 'mon-btc'; }));
assert.ok(outrun.length > 40 && outrun.length < 60);

[outrun, chevron, monday].forEach(function (list) {
  var ids = {};
  list.forEach(function (item) {
    assert.ok(!ids[item.id], 'duplicate id ' + item.id);
    ids[item.id] = true;
  });
});

var noon = fmt.ctParts(new Date('2026-12-13T00:43:00Z'));
assert.strictEqual(noon.date, '2026-12-12');
assert.strictEqual(noon.weekday, 6);
assert.strictEqual(noon.hour, '18');
assert.strictEqual(fmt.greeting(new Date('2026-12-13T00:43:00Z')), 'Good evening');
assert.strictEqual(fmt.pinProblem('123'), 'Use 4 to 6 digits.');
assert.strictEqual(fmt.pinProblem('0000'), 'Choose a PIN that isn\'t easy to guess.');
assert.strictEqual(fmt.pinProblem('1111'), 'Choose a PIN that isn\'t easy to guess.');
assert.strictEqual(fmt.pinProblem('1234'), 'Choose a PIN that isn\'t easy to guess.');
assert.strictEqual(fmt.pinProblem('4321'), 'Choose a PIN that isn\'t easy to guess.');
assert.strictEqual(fmt.pinProblem('123456'), 'Choose a PIN that isn\'t easy to guess.');
assert.strictEqual(fmt.pinProblem('1212'), 'Choose a PIN that isn\'t easy to guess.');
assert.strictEqual(fmt.pinProblem('7391', '7391'), 'Choose a different PIN from the one you use now.');
assert.strictEqual(fmt.pinProblem('7391', '1357'), '');
assert.strictEqual(fmt.pinEntry('739', '1').submit, false);
assert.strictEqual(fmt.pinEntry('7391', 'ok').submit, true);
assert.strictEqual(fmt.pinEntry('73915', '6').digits, '739156');
assert.strictEqual(fmt.pinEntry('739156', '7').digits, '739156');

assert.strictEqual(fmt.chicagoDay('2026-12-13'), '2026-12-13');
assert.strictEqual(fmt.weekdayShort('2026-12-13'), 'Su');
assert.strictEqual(fmt.weekdayShort('2026-12-12'), 'Sa');
var sunWeek = fmt.recentDates('2026-12-13', 7);
assert.strictEqual(sunWeek[sunWeek.length - 1], '2026-12-13');
assert.strictEqual(fmt.weekdayShort(sunWeek[sunWeek.length - 1]), 'Su');
assert.strictEqual(fmt.weekdayShort(sunWeek[sunWeek.length - 2]), 'Sa');
assert.strictEqual(fmt.chicagoDay('2026-12-14T03:06:12.976Z'), '2026-12-13');
assert.strictEqual(fmt.weekdayShort('2026-12-14T03:06:12.976Z'), 'Su');
assert.strictEqual(fmt.recentDates('2026-12-14T03:06:12.976Z', 7).pop(), '2026-12-13');
assert.strictEqual(fmt.chicagoDay('2026-12-13T00:43:00Z'), '2026-12-12');
assert.strictEqual(fmt.weekdayShort('2026-12-13T00:43:00Z'), 'Sa');

assert.strictEqual(fmt.onTimeState('2026-12-12T15:00:00Z', '2026-12-12', '10:00'), 'on_time');
assert.strictEqual(fmt.onTimeState('2026-12-12T16:30:00Z', '2026-12-12', '10:00'), 'late');
assert.strictEqual(fmt.onTimeState('2026-12-12T16:30:00Z', '2026-12-12', '12:00'), 'on_time');
assert.strictEqual(fmt.onTimeState('2026-12-12T18:30:00Z', '2026-12-12', '12:00'), 'late');
assert.strictEqual(fmt.onTimeText('on_time', '10:00 AM'), 'On time (by 10:00 AM)');

assert.strictEqual(fmt.tempFlag(32, 33, 40), true);
assert.strictEqual(fmt.tempFlag(33, 33, 40), false);
assert.strictEqual(fmt.tempFlag(40, 33, 40), false);
assert.strictEqual(fmt.tempFlag(41, 33, 40), true);
assert.strictEqual(fmt.tempFlag('', 33, 40), false);

assert.strictEqual(fmt.chipText({ configured: false, online: true, pending: 2 }).text, 'Not connected yet');
assert.strictEqual(fmt.chipText({ configured: true, online: false, pending: 3 }).text, 'Saved on phone');
assert.strictEqual(fmt.chipText({ configured: true, online: true, pending: 2 }).text, 'Saved on phone, 2 waiting');
assert.strictEqual(fmt.chipText({ configured: true, online: true, pending: 0 }).text, 'Saved');
assert.strictEqual(fmt.itemWaitText([3, 4]), 'Items 3\u20134 waiting');
assert.strictEqual(fmt.itemWaitText([3, 7, 9]), 'Items 3, 7, 9 waiting');
assert.strictEqual(fmt.itemWaitText([9]), 'Item 9 waiting');
assert.strictEqual(fmt.itemWaitText([3, 4, 5, 6, 9]), 'Items 3\u20136, 9 waiting');
assert.strictEqual(fmt.itemWaitText([1, 3, 5, 7, 9, 11]), 'Items 1, 3, 5\u2026 +3 more waiting');
assert.strictEqual(fmt.chipText({ configured: true, online: true, pending: 2, itemNumbers: [3, 4] }).text, 'Items 3\u20134 waiting');
var waitingGate = fmt.saveGate({ configured: true, online: true, pending: 2, itemNumbers: [3, 4] });
assert.strictEqual(waitingGate.ready, false);
assert.ok(waitingGate.html.indexOf('Items 3\u20134 waiting') !== -1);
assert.ok(waitingGate.html.indexOf('See details') !== -1);
var offlineGate = fmt.saveGate({ configured: true, online: false, pending: 1, failed: false });
assert.strictEqual(offlineGate.ready, false);
assert.ok(offlineGate.html.indexOf('Not saved yet. Check your connection and tap Retry') !== -1);
assert.strictEqual(fmt.saveGate({ configured: true, online: true, pending: 0, syncing: false, failed: false }).ready, true);
var lines = fmt.queueLines([{ id: 'q1', kind: 'answer', itemId: 'price-tags', prompt: 'Price tags on impulse and novelty items', failed: false }], function () { return 9; });
assert.ok(lines[0].text.indexOf('Item 9') !== -1);
assert.ok(lines[0].text.indexOf('Price tags on impulse and novelty items') !== -1);
assert.ok(lines[0].text.indexOf('waiting') !== -1);
assert.ok(fmt.offlineBanner({ configured: true, online: false, pending: 3 }).indexOf('3 answers') !== -1);

var first = fmt.mergeAnswer(null, { auditId: 'a', itemId: 'pumps-paper', result: 'not_ok', note: 'Pump 4', updatedAt: '2026-12-12T14:00:00Z' });
var again = fmt.mergeAnswer(first, { auditId: 'a', itemId: 'pumps-paper', result: 'not_ok', note: 'Pump 4', updatedAt: '2026-12-12T14:00:00Z' });
assert.strictEqual(again.note, 'Pump 4');
assert.strictEqual(again.itemId, 'pumps-paper');
var stale = fmt.mergeAnswer(again, { auditId: 'a', itemId: 'pumps-paper', note: 'old', updatedAt: '2026-12-12T13:00:00Z', photo1: 'https://drive.google.com/file/d/abc/view' });
assert.strictEqual(stale.note, 'Pump 4');
assert.strictEqual(stale.photo1, 'https://drive.google.com/file/d/abc/view');

assert.ok(checklist.critical.indexOf('cash-lockbox') !== -1);
assert.ok(checklist.critical.indexOf('cooler-temp') !== -1);
assert.ok(checklist.critical.indexOf('office-keys') !== -1);
assert.ok(checklist.critical.indexOf('floor-atm') !== -1);
assert.ok(checklist.critical.indexOf('pumps-paper') !== -1);
assert.strictEqual(fmt.itemWeight(checklist, 'cooler-temp'), 3);
assert.strictEqual(fmt.itemWeight(checklist, 'outside-walk'), 1);
assert.strictEqual(fmt.pointsLostLabel(3, true), '−3 (critical)');
assert.strictEqual(fmt.pointsLostLabel(0.5, false), '−½');
assert.strictEqual(fmt.pointsLostLabel(1.5, true), '−1½ (critical)');

var onTimeScore = fmt.scoreAudit(checklist, [{ id: 'outside-walk', prompt: 'Walk around the building' }], {
  'outside-walk': { result: 'ok' }
}, { date: '2026-12-12', deadline: '10:00', finishedAt: '2026-12-12T15:00:00Z', status: 'complete' });
assert.strictEqual(onTimeScore.score, 100);
assert.strictEqual(onTimeScore.band.name, 'Great');
assert.strictEqual(onTimeScore.late, false);

var lateScore = fmt.scoreAudit(checklist, [{ id: 'outside-walk', prompt: 'Walk around the building' }], {
  'outside-walk': { result: 'ok' }
}, { date: '2026-12-12', deadline: '10:00', finishedAt: '2026-12-12T16:30:00Z', status: 'complete' });
assert.strictEqual(lateScore.late, false);
assert.strictEqual(lateScore.score, 100);

var mixed = fmt.scoreAudit(checklist, [
  { id: 'outside-walk', prompt: 'Walk around the building' },
  { id: 'cash-lockbox', prompt: 'OutRun: lock box code rotated by the morning cashier' },
  { id: 'pumps-paper', prompt: 'Receipt paper loaded in every pump (refill if low)' }
], {
  'outside-walk': { result: 'ok' },
  'cash-lockbox': { result: 'not_ok' },
  'pumps-paper': { result: 'fixed' }
}, { status: 'in_progress' });
assert.strictEqual(mixed.possible, 7);
assert.strictEqual(mixed.earned, 2.5);
assert.strictEqual(mixed.score, 36);
assert.strictEqual(mixed.band.name, 'Poor');
assert.strictEqual(mixed.soFar, true);
assert.strictEqual(fmt.pointsLostLabel(mixed.lost[0].cost, mixed.lost[0].critical), '−3 (critical)');

var approved = fmt.approvalScore(checklist, [
  { id: 'outside-walk', prompt: 'Walk' },
  { id: 'cooler-temp', prompt: 'Temp' }
], {
  'outside-walk': { decision: 'approved' },
  'cooler-temp': { decision: 'not_approved', reasons: ['Not actually done'] }
});
assert.strictEqual(approved.possible, 4);
assert.strictEqual(approved.approvedWeight, 1);
assert.strictEqual(approved.score, 25);
assert.strictEqual(approved.band.name, 'Poor');
assert.strictEqual(approved.band.color, '#718096');
assert.strictEqual(approved.notApproved[0].prompt, 'Temp');

var matched = fmt.accuracyScore(checklist, [
  { itemId: 'outside-walk', jonathan: 'ok', manager: 'ok' },
  { itemId: 'pumps-paper', jonathan: 'fixed', manager: 'ok' }
]);
assert.strictEqual(matched.score, 100);
assert.strictEqual(matched.mismatches.length, 0);
var missed = fmt.accuracyScore(checklist, [
  { itemId: 'cooler-temp', jonathan: 'ok', manager: 'not_ok', prompt: 'Temp' }
]);
assert.strictEqual(missed.penalty, 6);
assert.strictEqual(missed.score, 0);
assert.strictEqual(missed.mismatches[0].kind, 'missed');
var alarm = fmt.accuracyScore(checklist, [
  { itemId: 'outside-walk', jonathan: 'not_ok', manager: 'ok' }
]);
assert.strictEqual(alarm.penalty, 0.5);
assert.strictEqual(alarm.max, 2);
assert.strictEqual(alarm.score, 75);
assert.strictEqual(alarm.band.name, 'Needs attention');

var text = fmt.summaryText({
  store: 'Thomasville OutRun',
  date: '2026-12-12',
  startedAt: '2026-12-12T14:02:00Z',
  finishedAt: '2026-12-12T15:42:00Z',
  deadline: '10:00',
  deadlineLabel: '10:00 AM'
}, { ok: 40, issues: 0, fixed: 1 }, [{
  section: '3. Pumps',
  prompt: 'Receipt paper loaded in every pump (refill if low)',
  result: 'fixed',
  note: 'Pump 4 out of paper',
  pumps: [4],
  doors: []
}], { score: 86, soFar: false, band: { name: 'Needs attention' }, late: false });
assert.ok(text.indexOf('*Thomasville OutRun*') === 0);
assert.ok(text.indexOf('Score: 86/100 – Needs attention') !== -1);
assert.ok(text.indexOf('40 OK · 1 Fixed · 0 Not OK') !== -1);
assert.ok(text.indexOf('*Fixed*') !== -1);
assert.ok(text.indexOf('Receipt paper loaded in every pump (refill if low)') !== -1);
assert.ok(text.indexOf('Started 8:02 AM') !== -1);
assert.ok(text.indexOf('Finished 9:42 AM') !== -1);
assert.ok(text.indexOf('On time') === -1);
assert.ok(text.indexOf('Late') === -1);
var chevronSaturday = fmt.visibleItems(checklist, 'Thomasville Chevron', 6);
assert.strictEqual(chevronSaturday.length, 49);
var approvalRows = chevronSaturday.map(function (item, index) {
  return {
    itemId: item.id,
    prompt: item.prompt,
    result: item.kind === 'photo' ? 'photo' : 'ok',
    photo1: index === 1 ? 'https://drive.google.com/file/d/trashPhotoId/view?usp=drivesdk' : '',
    photo2: index === 1 ? 'https://drive.google.com/open?id=signPhotoId' : ''
  };
});
var noneYet = fmt.approvalProgress(approvalRows, {});
assert.strictEqual(noneYet.total, 49);
assert.strictEqual(noneYet.decided, 0);
assert.strictEqual(noneYet.openIndex, 0);
assert.strictEqual(noneYet.complete, false);
var afterFirst = {};
afterFirst[approvalRows[0].itemId] = { itemId: approvalRows[0].itemId, decision: 'approved', queued: true };
var oneDecided = fmt.approvalProgress(approvalRows, afterFirst);
assert.strictEqual(oneDecided.decided, 1);
assert.strictEqual(oneDecided.openIndex, 1);
assert.strictEqual(oneDecided.complete, false);
afterFirst[approvalRows[0].itemId].queued = false;
assert.strictEqual(fmt.approvalProgress(approvalRows, afterFirst).decided, 0);
afterFirst[approvalRows[0].itemId].queued = true;
var collapsed = { '': { itemId: '', decision: 'approved', queued: true } };
assert.strictEqual(fmt.approvalProgress(approvalRows, collapsed).complete, false);
assert.strictEqual(fmt.approvalProgress(approvalRows, collapsed).decided, 0);
var resumed = {};
approvalRows.forEach(function (row, index) {
  if (index < 10) resumed[row.itemId] = { itemId: row.itemId, decision: 'approved', queued: true };
});
var midReview = fmt.approvalProgress(approvalRows, resumed);
assert.strictEqual(midReview.decided, 10);
assert.strictEqual(midReview.openIndex, 10);
assert.strictEqual(midReview.complete, false);
approvalRows.forEach(function (row) {
  resumed[row.itemId] = { itemId: row.itemId, decision: 'approved', queued: true };
});
var allDecided = fmt.approvalProgress(approvalRows, resumed);
assert.strictEqual(allDecided.complete, true);
assert.strictEqual(allDecided.openIndex, -1);
var driveView = 'https://drive.google.com/file/d/AbC_123/view?usp=drivesdk';
assert.strictEqual(fmt.driveFileId(driveView), 'AbC_123');
assert.strictEqual(fmt.driveThumb(driveView), 'https://drive.google.com/thumbnail?id=AbC_123&sz=w1200');
assert.strictEqual(fmt.driveFallback(driveView), 'https://lh3.googleusercontent.com/d/AbC_123');
assert.strictEqual(fmt.driveFileId('https://drive.google.com/open?id=signPhotoId'), 'signPhotoId');
var photoHtml = fmt.photoSet([driveView, approvalRows[1].photo2], 'Cashier Audit photo');
assert.strictEqual((photoHtml.match(/Open photo/g) || []).length, 2);
assert.ok(photoHtml.indexOf('https://drive.google.com/thumbnail?id=AbC_123&amp;sz=w1200') !== -1);
assert.ok(photoHtml.indexOf('https://lh3.googleusercontent.com/d/AbC_123') !== -1);
assert.ok(photoHtml.indexOf('https://drive.google.com/thumbnail?id=signPhotoId&amp;sz=w1200') !== -1);
assert.ok(photoHtml.indexOf(driveView) !== -1);
assert.strictEqual(fmt.photoSet([], 'Photo'), '');
assert.strictEqual(fmt.cashierLabel(''), 'Not recorded');
assert.strictEqual(fmt.cashierLabel('  Varun Shah  '), 'Varun Shah');
var roster = [
  'Allison Watkins', 'Felicity Moore', 'Latrice Boykin', 'Letavia Evans', 'Miracle McRae',
  'Natilie Chapman', 'Nicole Anderson', 'Nicole McCall', 'Porshia Robinson', 'Sabrina Williams'
];
assert.deepStrictEqual(fmt.cashiersFor(checklist, 'Thomasville Chevron', []), roster);
assert.deepStrictEqual(fmt.cashiersFor(checklist, 'Thomasville OutRun', []), roster);
assert.deepStrictEqual(fmt.cashiersFor(checklist, 'Thomasville OutRun', ['Varun Shah']), roster.concat(['Varun Shah']));
assert.strictEqual(fmt.approvalBand(89).name, 'Needs attention');
assert.strictEqual(fmt.approvalBand(89).color, '#e0a33a');
assert.strictEqual(fmt.approvalBand(90).name, 'Great');
assert.strictEqual(fmt.approvalBand(74).name, 'Poor');
assert.strictEqual(fmt.approvalBand(74).color, '#718096');
var finishedAudit = { status: 'complete', finishedAt: '2026-12-12T17:00:00Z', date: '2026-12-12', deadline: '12:00', score: '' };
assert.strictEqual(fmt.scoresVisible(finishedAudit, null), false);
assert.strictEqual(fmt.scoresVisible(finishedAudit, { status: 'in_progress', score: 41 }), false);
assert.strictEqual(fmt.scoresVisible({ status: 'in_progress' }, { status: 'complete', score: 90 }), false);
assert.strictEqual(fmt.scoresVisible(finishedAudit, { status: 'finished', score: 89 }), true);
var computed = fmt.resolvedStoreScore(checklist, finishedAudit, [
  { itemId: 'outside-walk', prompt: 'Walk around the building', result: 'ok' },
  { itemId: 'cooler-temp', prompt: 'Temp', result: 'not_ok' }
]);
assert.strictEqual(computed.fromSheet, false);
assert.strictEqual(computed.score, 25);
assert.strictEqual(computed.band.name, 'Poor');
var storedScore = fmt.resolvedStoreScore(checklist, { status: 'complete', finishedAt: '2026-12-12T17:00:00Z', score: 89 }, []);
assert.strictEqual(storedScore.score, 89);
assert.strictEqual(storedScore.band.name, 'Needs attention');
assert.strictEqual(fmt.resolvedApprovalScore(checklist, { score: 89 }, [], {}).band.name, 'Needs attention');
assert.strictEqual(fmt.averageScore([90, 80]), 85);
assert.strictEqual(fmt.averageScore([89, '']), 89);
assert.strictEqual(fmt.onTimePercent([{ onTime: 'On time' }, { onTime: 'Late' }]), 50);
var missed = fmt.mostMissed([
  { itemId: 'outside-walk', prompt: 'Walk', points: 1, notApproved: 0 },
  { itemId: 'cooler-temp', prompt: 'Temp', points: 3, notApproved: 1 },
  { itemId: 'cooler-temp', prompt: 'Temp', points: 0, notApproved: 1 }
], 5);
assert.strictEqual(missed[0].itemId, 'cooler-temp');
assert.strictEqual(missed[0].notApproved, 2);
assert.strictEqual(missed[0].points, 3);
var withCashier = fmt.summaryText({
  store: 'Thomasville Chevron',
  date: '2026-12-12',
  finishedAt: '2026-12-12T17:00:00Z',
  deadline: '12:00',
  deadlineLabel: '12:00 PM',
  cashier: ''
}, { ok: 1, issues: 0, fixed: 0 }, [], { score: 100, band: { name: 'Great' }, soFar: false });
assert.ok(withCashier.indexOf('Cashier on previous shift: Not recorded') !== -1);
assert.ok(withCashier.indexOf('Current cashier: Not recorded') !== -1);

var prevIds = fmt.taggedItems(checklist, 'prev').map(function (item) { return item.id; });
assert.deepStrictEqual(prevIds, [
  'outside-litter', 'cash-registers', 'cash-change', 'pumps-spills', 'pumps-paper', 'floor-clean',
  'shelves-facing', 'cooler-stocked', 'cooler-empty', 'cooler-ice', 'fountain-test', 'fountain-flavors', 'coffee-level', 'fountain-cups',
  'fountain-clean', 'back-front', 'back-clean'
]);
assert.deepStrictEqual(fmt.taggedItems(checklist, 'opening').map(function (item) { return item.id; }), ['cash-lockbox', 'price-tags']);
var priceTags = fmt.itemById(checklist, 'price-tags');
assert.strictEqual(priceTags.prompt, 'Price tags on impulse and novelty items');
assert.ok(priceTags.detail.indexOf('Mark Not OK if any item is missing a price.') !== -1);
assert.strictEqual(priceTags.photo, 'issue');
assert.strictEqual(fmt.defaultResponsible(priceTags), 'current');
assert.strictEqual(fmt.defaultResponsible(fmt.itemById(checklist, 'pumps-working')), 'prev');
assert.strictEqual(fmt.normalizeResponsible('Support Staff'), 'support');
assert.strictEqual(fmt.normalizeResponsible('None'), 'none');
assert.strictEqual(fmt.responsibleLabel('support'), 'Support Staff');
assert.strictEqual(fmt.responsibleLabel('none'), 'None');
assert.strictEqual(fmt.responsibleValue(checklist, { itemId: 'pumps-working', responsible: 'none' }), 'none');
assert.strictEqual(fmt.responsibleValue(checklist, { itemId: 'outside-litter', responsible: 'prev' }), 'prev');
assert.strictEqual(fmt.responsibleValue(checklist, { itemId: 'price-tags' }), 'current');
assert.ok(checklist.critical.indexOf('price-tags') === -1);
var shelfIds = checklist.sections.filter(function (section) { return section.id === 'shelves'; })[0].items.map(function (item) { return item.id; });
assert.strictEqual(shelfIds[shelfIds.indexOf('shelves-facing') + 1], 'price-tags');
assert.ok(chevron.some(function (item) { return item.id === 'price-tags'; }));
assert.ok(outrun.some(function (item) { return item.id === 'price-tags'; }));
var iceBox = fmt.itemById(checklist, 'cooler-ice');
assert.strictEqual(iceBox.prompt, 'Ice box stocked with ice bags');
assert.ok(iceBox.detail.indexOf('ice merchandiser') !== -1);
assert.strictEqual(fmt.defaultResponsible(iceBox), 'prev');
assert.ok(chevron.some(function (item) { return item.id === 'cooler-ice'; }));
assert.ok(outrun.some(function (item) { return item.id === 'cooler-ice'; }));
var emptySpot = fmt.itemById(checklist, 'cooler-empty');
assert.strictEqual(emptySpot.prompt, 'No empty cooler spot while that item is in the cooler room');
assert.ok(!emptySpot.locator);
assert.strictEqual(fmt.itemById(checklist, 'cooler-stocked').locator, 'door');
assert.strictEqual(fmt.itemById(checklist, 'cooler-rack').locator, 'door');
var bothList = fmt.taggedItems({
  sections: [{ items: [
    { id: 'floor-clean', cashier: 'both', prompt: 'Floor' },
    { id: 'cash-lockbox', cashier: 'opening', prompt: 'Lock' }
  ] }],
  critical: ['cash-lockbox']
}, 'prev');
assert.deepStrictEqual(bothList.map(function (item) { return item.id; }), ['floor-clean']);
assert.deepStrictEqual(fmt.taggedItems({
  sections: [{ items: [{ id: 'floor-clean', cashier: 'both', prompt: 'Floor' }] }],
  critical: []
}, 'opening').map(function (item) { return item.id; }), ['floor-clean']);

var cashierAudit = {
  id: 'aud1', store: 'Thomasville Chevron', date: '2026-12-12',
  cashier: 'Allison Watkins', openingCashier: 'Felicity Moore',
  finishedAt: '2026-12-12T18:00:00Z', status: 'complete', deadline: '12:00'
};
var cashierAnswers = [
  { itemId: 'outside-litter', prompt: 'Litter', result: 'ok' },
  { itemId: 'cash-change', prompt: 'Change', result: 'ok' },
  { itemId: 'pumps-paper', prompt: 'Paper', result: 'fixed' }
];
var scoredPeople = fmt.scoreAuditCashiers(checklist, cashierAudit, cashierAnswers, [
  { itemId: 'cash-change', decision: 'not_approved', reasons: 'Not actually done', details: 'Drawer was short' }
]);
assert.strictEqual(scoredPeople.length, 2);
assert.strictEqual(scoredPeople[0].name, 'Allison Watkins');
assert.strictEqual(scoredPeople[0].possible, 7);
assert.strictEqual(scoredPeople[0].earned, 2.5);
assert.strictEqual(scoredPeople[0].score, 36);
assert.strictEqual(scoredPeople[0].band.name, 'Poor');
assert.strictEqual(scoredPeople[0].lost[0].id, 'cash-change');
assert.strictEqual(scoredPeople[0].lost[0].critical, true);
assert.strictEqual(scoredPeople[1].name, 'Felicity Moore');
assert.strictEqual(scoredPeople[1].score, null);
var samePerson = fmt.scoreAuditCashiers(checklist, {
  cashier: 'Allison Watkins', openingCashier: 'Allison Watkins', store: 'Thomasville OutRun'
}, [
  { itemId: 'outside-litter', result: 'ok', prompt: 'Litter' },
  { itemId: 'cash-lockbox', result: 'not_ok', prompt: 'Lock box' }
], []);
assert.strictEqual(samePerson.length, 1);
assert.strictEqual(samePerson[0].possible, 4);
assert.strictEqual(samePerson[0].earned, 1);
assert.strictEqual(samePerson[0].score, 25);
var moved = fmt.scoreAuditCashiers(checklist, {
  cashier: 'Allison Watkins', openingCashier: 'Felicity Moore', store: 'Thomasville Chevron', date: '2026-12-12'
}, [
  { itemId: 'outside-litter', result: 'not_ok', prompt: 'Litter', responsible: 'current' },
  { itemId: 'cash-lockbox', result: 'ok', prompt: 'Lock', responsible: 'both' }
], []);
var movedAllison = moved.filter(function (row) { return row.name === 'Allison Watkins'; })[0];
var movedFelicity = moved.filter(function (row) { return row.name === 'Felicity Moore'; })[0];
assert.strictEqual(movedAllison.possible, 3);
assert.strictEqual(movedAllison.score, 100);
assert.strictEqual(movedFelicity.possible, 4);
assert.strictEqual(movedFelicity.earned, 3);
assert.strictEqual(movedFelicity.score, 75);
assert.strictEqual(movedFelicity.lost[0].id, 'outside-litter');
var nonePump = fmt.scoreAuditCashiers(checklist, {
  cashier: 'Allison Watkins', openingCashier: 'Felicity Moore', store: 'Thomasville Chevron', date: '2026-12-12'
}, [
  { itemId: 'outside-litter', result: 'ok', prompt: 'Litter', responsible: 'prev' },
  { itemId: 'pumps-working', result: 'not_ok', prompt: 'Every pump working (write pump # if not)', responsible: 'none' }
], []);
var noneAllison = nonePump.filter(function (row) { return row.name === 'Allison Watkins'; })[0];
var noneFelicity = nonePump.filter(function (row) { return row.name === 'Felicity Moore'; })[0];
assert.strictEqual(noneAllison.possible, 1);
assert.strictEqual(noneAllison.score, 100);
assert.strictEqual(noneAllison.lost.length, 0);
assert.strictEqual(noneFelicity.score, null);
assert.strictEqual(noneFelicity.possible, 0);
var supportPump = fmt.scoreAuditCashiers(checklist, {
  cashier: 'Allison Watkins', openingCashier: 'Felicity Moore', store: 'Thomasville Chevron', date: '2026-12-12'
}, [
  { itemId: 'outside-litter', result: 'ok', prompt: 'Litter', responsible: 'current' },
  { itemId: 'pumps-working', result: 'fixed', prompt: 'Every pump working (write pump # if not)', responsible: 'Support Staff' }
], []);
var supportAllison = supportPump.filter(function (row) { return row.name === 'Allison Watkins'; })[0];
var supportFelicity = supportPump.filter(function (row) { return row.name === 'Felicity Moore'; })[0];
assert.strictEqual(supportAllison.score, null);
assert.strictEqual(supportFelicity.possible, 1);
assert.strictEqual(supportFelicity.score, 100);
assert.strictEqual(supportFelicity.lost.length, 0);
var storeStillCounts = fmt.scoreAudit(checklist, fmt.visibleItems(checklist, 'Thomasville Chevron', 6), {
  'pumps-working': { result: 'not_ok', prompt: 'Every pump working (write pump # if not)', responsible: 'none' }
}, { store: 'Thomasville Chevron' });
assert.ok(storeStillCounts.lost.some(function (row) { return row.id === 'pumps-working'; }));
assert.ok(storeStillCounts.score < 100);
var supportShare = fmt.summaryText({
  store: 'Thomasville Chevron', date: '2026-12-12', cashier: 'Allison Watkins', openingCashier: 'Felicity Moore'
}, { ok: 1, issues: 1, fixed: 0 }, [{
  prompt: 'Every pump working (write pump # if not)', result: 'not_ok', note: 'Pump 3 down', pumps: [3], responsible: 'support'
}], { score: 70, band: { name: 'Needs attention' } });
assert.ok(supportShare.indexOf('Support Staff') !== -1);
var lateSame = fmt.scoreCashierItems(checklist, fmt.taggedItems(checklist, 'prev').slice(0, 1), {
  'outside-litter': { result: 'ok' }
}, {});
assert.strictEqual(lateSame.score, 100);
var share = fmt.cashierShareText({
  name: 'Allison Watkins', store: 'Thomasville Chevron', date: '2026-12-12', score: 30,
  band: { name: 'Poor' }, ok: 1, fixed: 1, notOk: 1,
  lost: [{ prompt: 'Enough change at register', cost: 3, critical: true }]
}, 40);
assert.ok(share.indexOf('Varsa Group – Cashier Shift Score') === 0);
assert.ok(share.indexOf('Allison Watkins') !== -1);
assert.ok(share.indexOf('Score: 30/100 – Poor') !== -1);
assert.ok(share.indexOf('Month average: 40') !== -1);
assert.ok(share.indexOf('Thank you for your work. – Varsa Group') !== -1);

var gs = fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8');
var gateSrc = gs.slice(gs.indexOf('function gatePin_'), gs.indexOf('function authOk_'));
assert.ok(gateSrc.indexOf('REVIEW_PIN') !== -1);
assert.ok(gateSrc.indexOf('matchRolePin_') !== -1);
assert.ok(gs.indexOf('PIN_HASH_JONATHAN') !== -1);
assert.ok(gs.indexOf('PIN_HASH_MANAGEMENT') !== -1);
assert.ok(gs.indexOf('PIN_SET_JONATHAN') !== -1);
assert.ok(gs.indexOf('function pinResetJonathan_') !== -1);
var recentSrc = gs.slice(gs.indexOf('function recentMonthKeys_'), gs.indexOf('function averageNumbers_'));
var recentMonthKeys_ = new Function('Utilities', recentSrc + '\nreturn recentMonthKeys_;')({
  formatDate: function () { return '2026-12'; }
});
assert.deepStrictEqual(recentMonthKeys_('2026-12'), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
assert.deepStrictEqual(recentMonthKeys_(''), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
assert.ok(recentMonthKeys_('').indexOf('1970-01') === -1);
var rosterBlock = gs.slice(gs.indexOf('var ACTIVE_CASHIERS'), gs.indexOf('var CASHIER_TAGS'));
checklist.stores[0].cashiers.forEach(function (name) {
  assert.ok(rosterBlock.indexOf("'" + name + "'") !== -1, name);
});
['Freeda Woods', 'Terrina Welch', 'Tiffany Springer', 'Tameka Williams', 'Cheyenne Williams', 'Jerrinesha Dixon', 'Lakisha Lucy', 'Keraw Bouler'].forEach(function (name) {
  assert.ok(gs.indexOf(name) === -1, name);
});
var tagBlock = gs.slice(gs.indexOf('var CASHIER_TAGS'), gs.indexOf('var CASHIER_CRITICAL'));
fmt.taggedItems(checklist, 'prev').concat(fmt.taggedItems(checklist, 'opening')).forEach(function (item) {
  /* fountain-flavors and coffee-level are not in the Apps Script CASHIER_TAGS; the script falls back to Previous, matching cashier 'prev'. */
  if (item.id === 'fountain-flavors' || item.id === 'coffee-level') {
    assert.strictEqual(item.cashier, 'prev', item.id);
    return;
  }
  assert.ok(tagBlock.indexOf("'" + item.id + "': '" + item.cashier + "'") !== -1, item.id);
});
checklist.critical.forEach(function (id) {
  assert.ok(gs.indexOf("'" + id + "': 1") !== -1, id);
});
var knownSrc = gs.slice(gs.indexOf('function knownResponsible_'), gs.indexOf('function scoreSubset_'));
var knownFns = new Function('text_', 'CASHIER_TAGS', knownSrc + '\nreturn { knownResponsible_: knownResponsible_, responsibleOf_: responsibleOf_ };')(
  function (value) { return value == null ? '' : String(value).trim(); },
  { 'price-tags': 'opening', 'cash-lockbox': 'opening', 'outside-litter': 'prev' }
);
assert.strictEqual(knownFns.responsibleOf_({ responsible: 'none' }, 'pumps-working'), 'none');
assert.strictEqual(knownFns.responsibleOf_({ responsible: 'support' }, 'pumps-working'), 'support');
assert.strictEqual(knownFns.responsibleOf_({ responsible: 'Support Staff' }, 'pumps-working'), 'support');
assert.strictEqual(knownFns.responsibleOf_({ responsible: 'prev' }, 'pumps-working'), 'prev');
assert.strictEqual(knownFns.responsibleOf_({ responsible: 'current' }, 'outside-litter'), 'current');
assert.strictEqual(knownFns.responsibleOf_({ responsible: 'both' }, 'cash-lockbox'), 'both');
assert.strictEqual(knownFns.responsibleOf_({}, 'pumps-working'), 'prev');
assert.strictEqual(knownFns.responsibleOf_({}, 'price-tags'), 'current');
assert.strictEqual(knownFns.responsibleOf_({ responsible: '' }, 'outside-litter'), 'prev');
var scoreNamedSrc = gs.slice(gs.indexOf('function scoreNamed_'), gs.indexOf('function shiftRows_'));
var scoreNamed_ = new Function('text_', 'responsibleOf_', 'scoreSubset_', scoreNamedSrc + '\nreturn scoreNamed_;')(
  function (value) { return value == null ? '' : String(value).trim(); },
  knownFns.responsibleOf_,
  function (subset) { return { ids: Object.keys(subset) }; }
);
assert.deepStrictEqual(scoreNamed_('Allison Watkins', { cashier: 'Allison Watkins', openingCashier: 'Felicity Moore' }, {
  'pumps-working': { result: 'not_ok', responsible: 'none' },
  'outside-litter': { result: 'ok', responsible: 'prev' }
}, {}).ids, ['outside-litter']);
assert.deepStrictEqual(scoreNamed_('Felicity Moore', { cashier: 'Allison Watkins', openingCashier: 'Felicity Moore' }, {
  'pumps-working': { result: 'fixed', responsible: 'support' },
  'outside-litter': { result: 'ok', responsible: 'prev' }
}, {}).ids, []);
var walkSrc = fs.readFileSync(path.join(__dirname, 'walk.js'), 'utf8');
var checkSrc = fs.readFileSync(path.join(__dirname, 'check.js'), 'utf8');
assert.ok(walkSrc.indexOf('id="lib" class="hidden-file" type="file" accept="image/*"') !== -1);
assert.ok(walkSrc.indexOf('Choose from library') !== -1);
assert.ok(walkSrc.indexOf('Add a photo of the reading to continue.') !== -1);
assert.ok(walkSrc.indexOf('Take a photo of the reading to continue.') === -1);
assert.ok(checkSrc.indexOf('id="lib" class="hidden-file" type="file" accept="image/*"') !== -1);
assert.ok(checkSrc.indexOf('Choose from library') !== -1);
assert.ok(checklist.sections.some(function (section) {
  return (section.items || []).some(function (item) {
    return item.id === 'coffee-level' && item.detail.indexOf('Add a photo of the gauge.') !== -1;
  });
}));
assert.strictEqual(fmt.isConfiguredUrl(''), false);
assert.strictEqual(fmt.isConfiguredUrl('https://script.google.com/macros/s/ABC_def-123/exec'), true);
assert.strictEqual(fmt.isConfiguredUrl('https://example.com/exec'), false);

var root = path.join(__dirname, '..', '..');
var files = [];
function walk(dir) {
  fs.readdirSync(dir).forEach(function (name) {
    var full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (/\.(js|css|html|gs|md|webmanifest)$/.test(name) && name !== 'audit.test.js' && name !== 'audit.browser.test.js') files.push(full);
  });
}
['audit', 'audit-test', 'audit-shared'].forEach(function (dir) {
  walk(path.join(root, 'manager-tools', dir));
});
var bad = /#(?:ff0000|f00\b|e11d48|dc2626|b91c1c|ef4444|c0392b)|\bred\b|Sunshine|Foodmart/i;
files.forEach(function (file) {
  var text = fs.readFileSync(file, 'utf8');
  assert.ok(!bad.test(text), 'disallowed text in ' + file);
});

console.log('audit tests ok · Saturday OutRun questions: ' + outrun.length + ' · Chevron: ' + chevron.length);
