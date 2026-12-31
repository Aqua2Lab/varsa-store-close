/* Today's Updates rules, schedule snippet, and API wiring.
   Run: node updates/updates.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var U = require('./store.js');

var cashier = { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', store: 'Thomasville Chevron', empId: 'EMP-1002' };
var outrun = { email: 'myaevans23@icloud.com', name: 'Letavia Evans', role: 'cashier', store: 'Thomasville Outrun' };
var manager = { email: 'danellj22@gmail.com', name: 'Jonathan Cowan', role: 'manager', store: 'Thomasville Chevron' };

assert.strictEqual(U.storeName('Chevron'), 'Thomasville Chevron');
assert.strictEqual(U.storeName('Outrun'), 'Thomasville Outrun');
assert.strictEqual(U.storeName('Both'), 'Both');
assert.strictEqual(U.storeLabel('Thomasville Chevron'), 'Chevron');
assert.strictEqual(U.canManage(cashier), false);
assert.strictEqual(U.canManage(manager), true);
assert.strictEqual(U.canManage({ role: 'admin' }), true);
assert.strictEqual(U.isSetupError({ ok: false, error: 'Unknown action.' }), true);
assert.strictEqual(U.SETUP_MSG, 'Updates unavailable');
assert.strictEqual(U.defaultExpiry('2026-12-31'), '2027-01-07');

var chevUpdate = { store: 'Thomasville Chevron', archived: false, expires: '2027-01-07' };
var bothUpdate = { store: 'Both', archived: false, expires: '2027-01-07' };
var outUpdate = { store: 'Thomasville Outrun', archived: false, expires: '2027-01-07' };
assert.strictEqual(U.visibleTo(chevUpdate, cashier, '2026-12-31'), true);
assert.strictEqual(U.visibleTo(bothUpdate, cashier, '2026-12-31'), true);
assert.strictEqual(U.visibleTo(outUpdate, cashier, '2026-12-31'), false);
assert.strictEqual(U.visibleTo(outUpdate, outrun, '2026-12-31'), true);
assert.strictEqual(U.visibleTo({ store: 'Both', archived: true, expires: '2027-01-07' }, cashier, '2026-12-31'), false);
assert.strictEqual(U.visibleTo({ store: 'Both', archived: false, expires: '2026-12-30' }, cashier, '2026-12-31'), false);

assert.strictEqual(U.fmtTime('06:00'), '6:00 AM');
assert.strictEqual(U.fmtTime('14:00'), '2:00 PM');
assert.ok(U.formatWhen('2026-12-31T08:15').indexOf('8:15 AM CT') >= 0);

assert.strictEqual(U.shiftMatches({ email: 'miraclemcrae001@gmail.com', name: 'Someone Else' }, cashier), true);
assert.strictEqual(U.shiftMatches({ email: 'other@example.com', name: 'Miracle McRae' }, cashier), false);
assert.strictEqual(U.shiftMatches({ name: 'Miracle McRae' }, cashier), true);
assert.strictEqual(U.shiftMatches({ name: 'Calvin Rich' }, cashier), false);

var scheduled = U.snippetFromShifts([
  { date: '2026-12-31', start: '06:00', end: '14:00', store: 'Thomasville Chevron' }
], '2026-12-31', '2027-01-01');
assert.strictEqual(scheduled.todayLine, 'Today: 6:00 AM – 2:00 PM · Thomasville Chevron');
assert.strictEqual(scheduled.tomorrowLine, 'Tomorrow: Not scheduled');

var none = U.snippetFromShifts([], '2026-12-31', '2027-01-01');
assert.strictEqual(none.todayLine, 'Today: Not scheduled');
assert.strictEqual(none.tomorrowLine, 'Tomorrow: Not scheduled');

var multi = U.snippetFromShifts([
  { date: '2026-12-31', start: '20:30', end: '22:30', store: 'Thomasville Outrun' },
  { date: '2026-12-31', start: '22:30', end: '00:30', store: 'Thomasville Chevron' },
  { date: '2027-01-01', start: '14:00', end: '22:00', store: 'Thomasville Outrun' }
], '2026-12-31', '2027-01-01');
assert.strictEqual(multi.todayLine, 'Today: 8:30 PM – 10:30 PM · Thomasville Outrun, 10:30 PM – 12:30 AM · Thomasville Chevron');
assert.strictEqual(multi.tomorrowLine, 'Tomorrow: 2:00 PM – 10:00 PM · Thomasville Outrun');

var demo = U.demoSeed('2026-12-31');
assert.ok(demo.updates.some(function (row) { return row.id === 'upd-demo-unread' && row.store === 'Thomasville Chevron'; }));
assert.ok(demo.reads.some(function (row) { return row.updateId === 'upd-demo-read' && row.email === cashier.email; }));
assert.ok(U.demoShifts(cashier, '2026-12-31').length >= 2);

var root = path.join(__dirname, '..');
var gs = fs.readFileSync(path.join(root, 'portal', 'PortalApi.gs'), 'utf8');
var home = fs.readFileSync(path.join(root, 'home.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var page = fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8');
var mgr = fs.readFileSync(path.join(root, 'manager', 'manager.js'), 'utf8');
assert.ok(gs.indexOf("action === 'updatesList'") >= 0);
assert.ok(gs.indexOf("action === 'updateMarkRead'") >= 0);
assert.ok(gs.indexOf("action === 'updatePost'") >= 0);
assert.ok(gs.indexOf("action === 'updateArchive'") >= 0);
assert.ok(gs.indexOf("action === 'updateReads'") >= 0);
assert.ok(gs.indexOf("action === 'myShiftsToday'") >= 0);
assert.ok(gs.indexOf("ensureTab_('Updates'") >= 0);
assert.ok(gs.indexOf("ensureTab_('Update_Reads'") >= 0);
assert.ok(gs.indexOf('Only a manager or owner can post an update.') >= 0);
assert.ok(gs.indexOf('readOps_().shiftsLive') >= 0);
assert.ok(gs.indexOf('PORTAL_API_VERSION = 10') >= 0);
assert.ok(gs.indexOf('Week_Slots') >= 0);
assert.ok(home.indexOf("Today\\'s Updates") >= 0);
assert.ok(home.indexOf('Mark as read') >= 0);
assert.ok(home.indexOf('myShifts') >= 0);
assert.ok(home.indexOf('varsa.ops.v1') === -1);
assert.ok(html.indexOf('updates/store.js') >= 0);
assert.ok(page.indexOf('Post update') >= 0);
assert.ok(page.indexOf('Read tracking') >= 0);
assert.ok(mgr.indexOf('Post Update') >= 0);
assert.ok(home.indexOf('manager-todays-updates') >= 0);
assert.ok(home.indexOf('Not seen yet:') >= 0);
assert.ok(home.indexOf('See all') >= 0);
assert.ok(home.indexOf('loadManagerUpdates') >= 0);
assert.ok(home.indexOf('api.reads') >= 0);
assert.strictEqual(/sunshine/i.test(home + page + gs), false);

console.log('updates.test.js ok');
