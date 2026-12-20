/* Role catalog, session key, and landing files. Run: node home.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var tools = require('./home-tools.js');
var auth = require('./home.js');

function ids(role) {
  return tools.toolsFor(role).map(function (t) { return t.id; });
}
function names(role) {
  return tools.toolsFor(role).map(function (t) { return t.name; });
}

assert.strictEqual(auth.SESSION_KEY, 'varsa.portal.session.v1');
assert.strictEqual(auth.portalRole({ email: 'varun.shah@gmail.com', title: 'Service Delivery Leader' }), 'admin');
assert.strictEqual(auth.portalRole({ email: 'sancharighosh1980@gmail.com', title: 'Sr Manager' }), 'admin');
assert.strictEqual(auth.portalRole({ email: 'danellj22@gmail.com', title: 'Store Manager' }), 'manager');
assert.strictEqual(auth.portalRole({ email: 'cashier@example.com', title: 'Cashier' }), 'cashier');
assert.strictEqual(auth.canonicalRole('ESM'), '');
assert.strictEqual(tools.roleLabel({ role: 'manager', title: 'Store Manager' }), 'Store Manager');
assert.strictEqual(tools.roleLabel({ role: 'admin', title: 'Sr Manager' }), 'Owner');
assert.strictEqual(tools.roleLabel({ role: 'cashier', title: 'Cashier' }), 'Cashier');

var cashierIds = ids('cashier');
assert.deepStrictEqual(cashierIds, ['hours']);
assert.deepStrictEqual(names('cashier'), ['My Hours']);
assert.ok(tools.CASHIER_TOOLS.length > 5);
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'store-close' && tool.enabled === false; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'cashier-audit' && tool.enabled === false; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'hours' && tool.enabled === true; }));
assert.strictEqual(cashierIds.indexOf('store-close'), -1);
assert.strictEqual(cashierIds.indexOf('cashier-audit'), -1);
assert.strictEqual(cashierIds.indexOf('handbook'), -1);
assert.strictEqual(cashierIds.indexOf('till-close'), -1);
assert.strictEqual(cashierIds.indexOf('staff-schedule'), -1);
assert.strictEqual(cashierIds.indexOf('audit-review'), -1);
assert.strictEqual(cashierIds.indexOf('invoice-upload'), -1);
assert.strictEqual(cashierIds.indexOf('manager-home'), -1);
assert.strictEqual(cashierIds.indexOf('employee-db'), -1);
assert.ok(names('cashier').indexOf('Staff Schedule') === -1);
assert.ok(tools.groupsFor('cashier').length === 1);
assert.strictEqual(tools.groupsFor('cashier')[0].name, 'Store / Cashier Tools');
assert.strictEqual(tools.groupsFor('cashier')[0].tools.length, 1);

['manager', 'admin'].forEach(function (role) {
  var list = ids(role);
  assert.ok(list.indexOf('staff-schedule') >= 0, role + ' needs Staff Schedule');
  assert.ok(list.indexOf('audit-review') >= 0, role + ' needs Store Audit Management');
  assert.ok(list.indexOf('store-close') >= 0, role + ' still gets Nightly Store Close');
  assert.ok(list.indexOf('cashier-audit') >= 0, role + ' still gets Cashier Audit');
  var groups = tools.groupsFor(role);
  assert.strictEqual(groups[0].name, 'Manager Tools');
  assert.strictEqual(groups[1].name, 'Store / Cashier Tools');
  assert.ok(groups[0].tools.length > 5);
  assert.ok(groups[1].tools.length > 5);
});

var cashierHrefs = tools.toolsFor('cashier').map(function (t) { return t.href; }).join(' ');
assert.ok(cashierHrefs.indexOf('portal/#hours') >= 0);
assert.ok(cashierHrefs.indexOf('manager-tools/schedule.html') === -1);
assert.ok(cashierHrefs.indexOf('manager-tools/audit/review.html') === -1);
assert.ok(cashierHrefs.indexOf('store-close/') === -1);
assert.ok(cashierHrefs.indexOf('manager-tools/audit/home.html') === -1);
assert.ok(tools.toolsFor('manager').some(function (t) { return t.href === 'store-close/'; }));
assert.ok(tools.toolsFor('admin').some(function (t) { return t.href === 'manager-tools/audit/home.html'; }));

var root = __dirname;
assert.ok(fs.existsSync(path.join(root, 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'store-close', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'portal', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'manager-tools', 'audit', 'home.html')));
assert.ok(fs.existsSync(path.join(root, 'hub.html')));

var index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var storeClose = fs.readFileSync(path.join(root, 'store-close', 'index.html'), 'utf8');
var homeJs = fs.readFileSync(path.join(root, 'home.js'), 'utf8');
var homeTools = fs.readFileSync(path.join(root, 'home-tools.js'), 'utf8');
var homeCss = fs.readFileSync(path.join(root, 'home.css'), 'utf8');
var portalJs = fs.readFileSync(path.join(root, 'portal', 'portal.js'), 'utf8');
assert.ok(index.indexOf('home.js') >= 0);
assert.ok(index.indexOf('Nightly Store Close') === -1);
assert.ok(storeClose.indexOf('Nightly Store Close') >= 0);
assert.ok(storeClose.indexOf('href="../"') >= 0);
assert.ok(homeJs.indexOf("SESSION_KEY = 'varsa.portal.session.v1'") >= 0);
assert.ok(portalJs.indexOf("SESSION_KEY = 'varsa.portal.session.v1'") >= 0);
assert.ok(homeJs.indexOf("postJson('login'") >= 0);
assert.ok(homeJs.indexOf("postJson('register'") >= 0);
assert.ok(homeJs.indexOf("postJson('lookup'") >= 0);
assert.ok(homeJs.indexOf("postJson('load'") >= 0);
assert.ok(homeJs.indexOf('id="logout"') >= 0);
assert.ok(homeJs.indexOf('renderCashierDash') >= 0);
assert.ok(homeJs.indexOf('cashier-home') >= 0);
assert.strictEqual(/sunshine/i.test(index + homeJs + homeTools + homeCss + storeClose), false);
assert.strictEqual(/Thomasville Outrun/.test(index + homeJs + homeTools), true);
assert.strictEqual(/password\s*[:=]\s*['"][^'"]+['"]/i.test(homeJs.replace(/DEMO_PASSWORD = 'portal-demo'/, '')), false);

var links = fs.readFileSync(path.join(root, 'links.js'), 'utf8');
assert.ok(links.indexOf('https://portal.varsagroupllc.com/store-close/') >= 0);
assert.ok(links.indexOf('"url":"https://aqua2lab.github.io/varsa-store-close/"') === -1);

console.log('home.test.js ok');
