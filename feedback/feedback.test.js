/* Feedback rules, role checks, and PortalApi wiring.
   Run: node feedback/feedback.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var memory = {};
global.localStorage = {
  getItem: function (key) { return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null; },
  setItem: function (key, value) { memory[key] = String(value); },
  removeItem: function (key) { delete memory[key]; }
};

var F = require('./store.js');
var cashier = { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', store: 'Thomasville Chevron' };
var other = { email: 'myaevans23@icloud.com', name: 'Letavia Evans', role: 'cashier', store: 'Thomasville Outrun' };
var manager = { email: 'danellj22@gmail.com', name: 'Jonathan Cowan', role: 'manager', store: 'Thomasville Chevron' };

assert.strictEqual(F.canManage(cashier), false);
assert.strictEqual(F.canManage(manager), true);
assert.strictEqual(F.CATEGORIES.length, 9);
assert.deepStrictEqual(F.RATINGS, ['Good', 'Needs improvement', 'Not observed']);
assert.strictEqual(F.isSetupError({ ok: false, error: 'Unknown action.' }), true);

var empty = F.localGive(manager, { employeeEmail: cashier.email, ratings: {}, comment: '' });
assert.strictEqual(empty.ok, false);

var denied = F.localGive(cashier, { employeeEmail: cashier.email, comment: 'Nope' });
assert.strictEqual(denied.ok, false);
assert.ok(/manager or owner/i.test(denied.error));

var given = F.localGive(manager, {
  employeeEmail: cashier.email,
  ratings: { cash: { rating: 'Good', comment: 'Till matched.' } },
  comment: 'Solid close.',
  relatedType: 'till_close',
  relatedId: 'till-1',
  relatedLabel: 'Till Close · Dec 30'
});
assert.strictEqual(given.ok, true);
assert.strictEqual(given.feedback.unread, true);
assert.strictEqual(given.feedback.employeeEmail, cashier.email);

var mine = F.localMine(cashier);
assert.strictEqual(mine.ok, true);
assert.strictEqual(mine.unread, 1);
assert.strictEqual(mine.feedback.length, 1);
assert.strictEqual(mine.feedback[0].managerName, 'Jonathan Cowan');
assert.strictEqual(mine.feedback[0].ratings.cash.rating, 'Good');
assert.strictEqual(mine.feedback[0].relatedLabel, 'Till Close · Dec 30');

var otherMine = F.localMine(other);
assert.strictEqual(otherMine.feedback.length, 0);

var steal = F.localAck(other, { id: given.feedback.id });
assert.strictEqual(steal.ok, false);

var managerAck = F.localAck(manager, { id: given.feedback.id });
assert.strictEqual(managerAck.ok, false);

var cashierList = F.localList(cashier, { employeeEmail: cashier.email });
assert.strictEqual(cashierList.ok, false);

var acked = F.localAck(cashier, { id: given.feedback.id });
assert.strictEqual(acked.ok, true);
assert.ok(acked.ackAt);
assert.strictEqual(F.localMine(cashier).unread, 0);

var history = F.localList(manager, { employeeEmail: cashier.email });
assert.strictEqual(history.ok, true);
assert.strictEqual(history.feedback[0].ackAt, acked.ackAt);

var gs = fs.readFileSync(path.join(__dirname, '..', 'portal', 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf('PORTAL_API_VERSION = 10') >= 0);
assert.ok(gs.indexOf("action === 'feedbackGive'") >= 0);
assert.ok(gs.indexOf("action === 'feedbackMine'") >= 0);
assert.ok(gs.indexOf("action === 'feedbackAck'") >= 0);
assert.ok(gs.indexOf("action === 'feedbackList'") >= 0);
assert.ok(gs.indexOf("ensureTab_('Feedback'") >= 0);
assert.ok(gs.indexOf('Only a manager or owner can give feedback.') >= 0);
assert.ok(gs.indexOf('You can acknowledge only your own feedback.') >= 0);
assert.ok(gs.indexOf('Only a manager or owner can review feedback history.') >= 0);

console.log('feedback/feedback.test.js ok');
