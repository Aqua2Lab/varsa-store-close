/* Personal expense reimbursement rules. Run: node expenses/expenses.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var E = require('./store.js');
var photos = require('./photos.js');

assert.deepStrictEqual(E.STORES, ['Thomasville Chevron', 'Thomasville Outrun']);
assert.deepStrictEqual(E.STATUSES, ['Pending', 'Approved', 'Reimbursed']);
assert.strictEqual(E.storeName('Thomasville OutRun'), 'Thomasville Outrun');
assert.strictEqual(E.storeName('chevron'), 'Thomasville Chevron');
assert.strictEqual(E.money('18.4'), 18.4);
assert.strictEqual(E.moneyLabel(6.2), '$6.20');
assert.strictEqual(E.nextStatus('Pending'), 'Approved');
assert.strictEqual(E.nextStatus('Approved'), 'Reimbursed');
assert.strictEqual(E.nextStatus('Reimbursed'), '');
assert.strictEqual(E.canReview({ role: 'cashier' }), false);
assert.strictEqual(E.canReview({ role: 'support' }), false);
assert.strictEqual(E.canReview({ role: 'manager' }), true);
assert.strictEqual(E.canReview({ role: 'admin' }), true);

var badAmount = E.validateSubmit({
  store: 'Thomasville Chevron', date: '2026-12-28', amount: 0, vendor: 'Walmart',
  details: 'Bags', dataUrl: 'data:image/jpeg;base64,xx'
});
assert.strictEqual(badAmount.ok, false);
assert.ok(/greater than \$0/.test(badAmount.error));

var missingPhoto = E.validateSubmit({
  store: 'Thomasville Outrun', date: '2026-12-28', amount: 4.5, vendor: 'Dollar General', details: 'Tape'
});
assert.strictEqual(missingPhoto.ok, false);

var ok = E.validateSubmit({
  store: 'Thomasville OutRun', date: '2026-12-28', amount: '12.50', vendor: 'Walmart',
  details: 'Cleaner for the counter', dataUrl: 'data:image/jpeg;base64,xx'
});
assert.strictEqual(ok.ok, true);
assert.strictEqual(ok.store, 'Thomasville Outrun');
assert.strictEqual(ok.amount, 12.5);

var seed = E.demoSeed();
assert.ok(seed.length >= 3);
assert.ok(seed.some(function (row) { return row.email === 'miraclemcrae001@gmail.com' && row.status === 'Pending'; }));
assert.ok(seed.some(function (row) { return row.status === 'Approved'; }));
assert.ok(seed.some(function (row) { return row.status === 'Reimbursed'; }));
assert.ok(seed.every(function (row) { return row.store === 'Thomasville Chevron' || row.store === 'Thomasville Outrun'; }));
assert.ok(seed.every(function (row) { return /^data:image\//.test(row.dataUrl); }));
assert.strictEqual(/sunshine|whatsapp|chatty/i.test(JSON.stringify(seed)), false);

var root = path.join(__dirname, '..');
var page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
var review = fs.readFileSync(path.join(__dirname, 'review.html'), 'utf8');
var js = fs.readFileSync(path.join(__dirname, 'expenses.js'), 'utf8');
var reviewJs = fs.readFileSync(path.join(__dirname, 'review.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'portal', 'PortalApi.gs'), 'utf8');
assert.ok(page.indexOf('Personal Expense Reimbursement') >= 0);
assert.ok(review.indexOf('Cashier Expense Reimbursements') >= 0);
assert.ok(js.indexOf('My Submitted Expenses') >= 0);
assert.ok(js.indexOf('capture="environment"') >= 0);
assert.ok(reviewJs.indexOf('Mark Reimbursed') >= 0);
assert.ok(api.indexOf("ensureTab_('Cashier_Expenses'") >= 0);
assert.ok(api.indexOf('Varsa Group Cashier Expense Receipts') >= 0);
assert.ok(api.indexOf("action === 'expenseSubmit'") >= 0);
assert.ok(api.indexOf("action === 'expenseList'") >= 0);
assert.ok(api.indexOf("action === 'expenseUpdate'") >= 0);
assert.ok(api.indexOf("action === 'expensePhoto'") >= 0);
assert.strictEqual(/sunshine/i.test(page + review + js + reviewJs), false);
assert.strictEqual(typeof photos.compressFile, 'function');

console.log('expenses.test.js ok');
