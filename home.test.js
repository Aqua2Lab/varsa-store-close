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
assert.strictEqual(auth.portalRole({ email: 'rich.x0423@gmail.com', title: 'Store Support & Stocking' }), 'support');
assert.strictEqual(auth.portalRole({ email: 'stock@example.com', title: 'Stocking' }), 'support');
assert.strictEqual(auth.portalRole({ email: 'maint@example.com', title: 'Maintenance' }), 'support');
assert.strictEqual(auth.portalRole({ email: 'util@example.com', title: 'Utility' }), 'support');
assert.strictEqual(auth.canonicalRole('ESM'), '');
assert.strictEqual(auth.canonicalRole('Store Support'), 'support');
assert.strictEqual(auth.canonicalRole('Store Closer'), 'cashier');
assert.strictEqual(auth.portalRole({ email: 'closer@example.com', title: 'Store Closer' }), 'cashier');
assert.strictEqual(tools.roleLabel({ role: 'manager', title: 'Store Manager' }), 'Store Manager');
assert.strictEqual(tools.roleLabel({ role: 'admin', title: 'Sr Manager' }), 'Owner');
assert.strictEqual(tools.roleLabel({ role: 'cashier', title: 'Cashier' }), 'Cashier');
assert.strictEqual(tools.roleLabel({ role: 'support', title: 'Store Support & Stocking' }), 'Store Support & Stocking');

var cashierIds = ids('cashier');
assert.deepStrictEqual(cashierIds, ['cashier-checklist', 'hours', 'my-schedule', 'training', 'training-videos', 'documents', 'personal-expense', 'cashier-tools']);
assert.deepStrictEqual(names('cashier'), ['Complete the Daily Checklist', 'My Hours', 'My Schedule', 'Training', 'Training Videos', 'Pay Stubs & Documents', 'Personal Expense Reimbursement', 'Cashier Tools']);
assert.ok(tools.CASHIER_TOOLS.length > 6);
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'cashier-checklist' && tool.enabled === true && tool.name === 'Complete the Daily Checklist'; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'store-close' && tool.enabled === false; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'cashier-audit' && tool.enabled === false; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'hours' && tool.enabled === true; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'my-schedule' && tool.enabled === true; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'training' && tool.enabled === true; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'training-videos' && tool.enabled === true && tool.href === 'training-videos/'; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'documents' && tool.enabled === true; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'personal-expense' && tool.enabled === true; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'cashier-tools' && tool.enabled === true; }));
assert.ok(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'till-close' && tool.enabled === false; }));
assert.strictEqual(cashierIds.indexOf('store-close'), -1);
assert.strictEqual(cashierIds.indexOf('cashier-audit'), -1);
assert.strictEqual(cashierIds.indexOf('handbook'), -1);
assert.strictEqual(cashierIds.indexOf('till-close'), -1);
assert.strictEqual(cashierIds.indexOf('item-photo-count'), -1);
assert.strictEqual(cashierIds.indexOf('staff-schedule'), -1);
assert.strictEqual(cashierIds.indexOf('audit-review'), -1);
assert.strictEqual(cashierIds.indexOf('invoice-upload'), -1);
assert.strictEqual(cashierIds.indexOf('manager-home'), -1);
assert.strictEqual(cashierIds.indexOf('employee-db'), -1);
assert.ok(names('cashier').indexOf('Staff Schedule') === -1);
assert.ok(tools.groupsFor('cashier').length === 1);
assert.strictEqual(tools.groupsFor('cashier')[0].name, 'Store / Cashier Tools');
assert.strictEqual(tools.groupsFor('cashier')[0].tools.length, 8);
var opsIds = tools.cashierOpsTools().map(function (t) { return t.id; });
assert.ok(opsIds.indexOf('store-close') >= 0);
assert.ok(opsIds.indexOf('till-close') >= 0);
assert.ok(opsIds.indexOf('cashier-audit') >= 0);
assert.ok(opsIds.indexOf('product-issue') >= 0);
assert.ok(opsIds.indexOf('item-photo-count') >= 0);
assert.ok(opsIds.indexOf('cashier-btc-catalog') >= 0);
assert.ok(tools.cashierOpsTools().some(function (t) { return t.id === 'cashier-btc-catalog' && t.href === 'cashier-tools/btc-catalog.html'; }));
assert.ok(opsIds.indexOf('shift-start') >= 0);
assert.ok(opsIds.indexOf('shift-end') >= 0);
assert.ok(opsIds.indexOf('high-value') >= 0);
assert.ok(opsIds.indexOf('order-requests') >= 0);
assert.ok(opsIds.indexOf('help-tickets') >= 0);
assert.ok(tools.toolsFor('manager').some(function (t) { return t.id === 'manager-view'; }));
assert.ok(tools.toolsFor('manager').some(function (t) { return t.id === 'cashier-expenses' && t.href === 'expenses/review.html'; }));
assert.ok(tools.toolsFor('admin').some(function (t) { return t.id === 'cashier-expenses'; }));
assert.ok(tools.toolsFor('manager').some(function (t) { return t.id === 'personal-expense'; }));
assert.strictEqual(tools.toolsFor('cashier').some(function (t) { return t.id === 'cashier-expenses'; }), false);
assert.ok(tools.toolsFor('manager').some(function (t) { return t.id === 'btc-catalog' && t.href === 'manager-tools/btc-catalog.html'; }));
assert.ok(tools.toolsFor('admin').some(function (t) { return t.id === 'btc-catalog'; }));
assert.strictEqual(tools.toolsFor('cashier').some(function (t) { return t.id === 'btc-catalog'; }), false);
assert.ok(tools.toolsFor('manager').some(function (t) { return t.id === 'item-photo-count'; }));
assert.ok(tools.toolsFor('admin').some(function (t) { return t.id === 'item-photo-count'; }));
assert.strictEqual(tools.toolsFor('support').some(function (t) { return t.id === 'item-photo-count'; }), false);
assert.strictEqual(tools.itemPhotoHref({}), 'https://aqua2lab.github.io/barcode-scanner/item-photo.html');
assert.strictEqual(tools.itemPhotoHref({ store: 'Thomasville Chevron', counter: 'Miracle McRae' }), 'https://aqua2lab.github.io/barcode-scanner/item-photo.html?store=chevron&counter=Miracle%20McRae');
assert.strictEqual(tools.itemPhotoHref({ store: 'Thomasville OutRun', counter: 'Allison Watkins' }), 'https://aqua2lab.github.io/barcode-scanner/item-photo.html?store=outrun&counter=Allison%20Watkins');
assert.strictEqual(tools.CASHIER_TOOLS.some(function (tool) { return tool.id === 'item-photo-count' && tool.enabled === false && tool.href === 'https://aqua2lab.github.io/barcode-scanner/item-photo.html'; }), true);
assert.strictEqual(tools.toolsFor('cashier').some(function (t) { return t.id === 'manager-view'; }), false);
assert.deepStrictEqual(ids('support'), ['support-checklist', 'hours', 'my-schedule', 'training-videos', 'documents', 'personal-expense']);
assert.deepStrictEqual(names('support'), ['Shift Checklist & Photos', 'My Hours', 'My Schedule', 'Training Videos', 'Pay Stubs & Documents', 'Personal Expense Reimbursement']);
assert.strictEqual(ids('support').indexOf('cashier-tools'), -1);
assert.strictEqual(ids('support').indexOf('training'), -1);
assert.strictEqual(tools.toolsFor('support').some(function (t) { return t.id === 'manager-view'; }), false);
assert.strictEqual(opsIds.indexOf('hours'), -1);
assert.strictEqual(opsIds.indexOf('staff-schedule'), -1);
assert.strictEqual(opsIds.indexOf('invoice-upload'), -1);
assert.ok(tools.cashierOpsTools().every(function (t) { return t.group === 'cashier'; }));

['manager', 'admin'].forEach(function (role) {
  var list = ids(role);
  assert.ok(list.indexOf('staff-schedule') >= 0, role + ' needs Staff Schedule');
  assert.ok(list.indexOf('audit-review') >= 0, role + ' needs Store Audit Management');
  assert.ok(list.indexOf('store-close') >= 0, role + ' still gets Nightly Store Close');
  assert.ok(list.indexOf('cashier-audit') >= 0, role + ' still gets Cashier Audit');
  assert.ok(list.indexOf('training') >= 0, role + ' still gets Training');
  assert.ok(list.indexOf('training-videos') >= 0, role + ' still gets Training Videos');
  assert.ok(list.indexOf('manager-documents') >= 0, role + ' can open Pay Stubs & Documents');
  var groups = tools.groupsFor(role);
  assert.strictEqual(groups[0].name, 'Manager Tools');
  assert.strictEqual(groups[1].name, 'Store / Cashier Tools');
  assert.ok(groups[0].tools.length > 5);
  assert.ok(groups[1].tools.length > 5);
});

var cashierHrefs = tools.toolsFor('cashier').map(function (t) { return t.href; }).join(' ');
assert.ok(cashierHrefs.indexOf('cashier-checklist/') >= 0);
assert.ok(cashierHrefs.indexOf('portal/#hours') >= 0);
assert.ok(cashierHrefs.indexOf('portal/#pick') === -1);
assert.ok(cashierHrefs.indexOf('my-schedule/') >= 0);
assert.ok(cashierHrefs.indexOf('training/') >= 0);
assert.ok(cashierHrefs.indexOf('training-videos/') >= 0);
assert.ok(cashierHrefs.indexOf('documents/') >= 0);
assert.ok(cashierHrefs.indexOf('expenses/') >= 0);
assert.ok(cashierHrefs.indexOf('cashier-ops/') >= 0);
assert.ok(cashierHrefs.indexOf('manager-tools/schedule.html') === -1);
assert.ok(cashierHrefs.indexOf('manager-tools/audit/review.html') === -1);
assert.ok(cashierHrefs.indexOf('store-close/') === -1);
assert.ok(cashierHrefs.indexOf('manager-tools/audit/home.html') === -1);
assert.ok(cashierHrefs.indexOf('manager-tools/btc-catalog.html') === -1);
assert.ok(cashierHrefs.indexOf('cashier-tools/btc-catalog.html') === -1);
assert.ok(tools.toolsFor('manager').some(function (t) { return t.href === 'store-close/'; }));
assert.ok(tools.toolsFor('admin').some(function (t) { return t.href === 'manager-tools/audit/home.html'; }));

var root = __dirname;
assert.ok(fs.existsSync(path.join(root, 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'store-close', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'portal', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'manager-tools', 'audit', 'home.html')));
assert.ok(fs.existsSync(path.join(root, 'manager-tools', 'btc-catalog.html')));
assert.ok(fs.existsSync(path.join(root, 'manager-tools', 'btc-catalog.json')));
assert.ok(fs.readFileSync(path.join(root, 'manager-tools', 'index.html'), 'utf8').indexOf('btc-catalog.html') >= 0);
assert.ok(fs.existsSync(path.join(root, 'cashier-tools', 'btc-catalog.html')));
assert.ok(fs.existsSync(path.join(root, 'cashier-tools', 'btc-catalog.json')));
assert.ok(fs.readFileSync(path.join(root, 'cashier-tools', 'index.html'), 'utf8').indexOf('btc-catalog.html') >= 0);
assert.ok(fs.existsSync(path.join(root, 'hub.html')));
assert.ok(fs.existsSync(path.join(root, 'my-schedule', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'training', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'training', 'cash-box-handover', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'training', 'cash-box-handover', 'cash-box-handover.png')));
assert.ok(fs.existsSync(path.join(root, 'training-videos', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'documents', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'expenses', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'expenses', 'review.html')));
assert.ok(fs.existsSync(path.join(root, 'cashier-ops', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'cashier-checklist', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'support', 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'support', 'logs.html')));
var sched = require('./my-schedule/schedule.js');
var demoUser = { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae' };
var demoShifts = sched.assignedShifts({
  weeks: [{ slots: [
    { id: 'a', date: '2026-12-07', store: 'Thomasville Chevron', name: '6 AM-2 PM', start: '06:00', end: '14:00' },
    { id: 'b', date: '2026-12-09', store: 'Thomasville Chevron', name: '2 PM-10 PM', start: '14:00', end: '22:00' }
  ] }],
  requests: [
    { email: demoUser.email, kind: 'primary', status: 'approved', slotId: 'a' },
    { email: demoUser.email, kind: 'primary', status: 'submitted', slotId: 'b' },
    { email: 'other@example.com', kind: 'primary', status: 'approved', slotId: 'a' }
  ],
  published: {}
}, demoUser, '2026-12-02');
assert.strictEqual(demoShifts.length, 1);
assert.strictEqual(demoShifts[0].date, '2026-12-07');
assert.strictEqual(demoShifts[0].hours, 8);
assert.strictEqual(sched.storeLabel('Thomasville OutRun'), 'Thomasville Outrun');

var training = require('./training/modules.js');
assert.ok(training.MODULES.length >= 1);
assert.ok(training.GUIDES.some(function (guide) { return guide.id === 'cash-box-handover' && guide.href === 'cash-box-handover/'; }));
assert.ok(training.GUIDES[0].title.indexOf('$300 Shift Handover Process (Cash Box)') >= 0);
var sticker = training.MODULES.filter(function (m) { return m.id === 'cash-handling-sticker'; })[0];
assert.ok(sticker);
var chevText = JSON.stringify(sticker.stores.chevron);
var outText = JSON.stringify(sticker.stores.outrun);
assert.ok(chevText.indexOf('Gilbarco Passport') >= 0);
assert.ok(chevText.indexOf('Touch <b>More</b>, then <b>Close Till</b>') >= 0);
assert.ok(chevText.indexOf('Shift Close') >= 0);
assert.ok(chevText.indexOf('Store Close') >= 0);
assert.ok(chevText.indexOf('Sign Off') >= 0);
assert.ok(outText.indexOf('Verifone Ruby2') >= 0);
assert.ok(outText.indexOf('Cashier Report (Option 1)') >= 0);
assert.ok(outText.indexOf('Close Shift Report (Option 6)') >= 0);
assert.ok(outText.indexOf('Close Daily Report (Option 7)') >= 0);
assert.ok(outText.indexOf('Press <b>X, X</b> to exit') >= 0);
assert.ok(chevText.indexOf('Leave ') >= 0 && chevText.indexOf('$300') >= 0 && chevText.indexOf('in the drawer.') >= 0);
assert.ok(outText.indexOf('Not $300? Report it to the manager before starting your shift.') >= 0);
assert.strictEqual(/sunshine/i.test(chevText + outText), false);

var trainingVideos = require('./training-videos/videos.js');
assert.strictEqual(trainingVideos.VIDEOS.length, 4);
assert.strictEqual(trainingVideos.VIDEOS[0].title, 'Pump Receipt Paper Reload');
assert.strictEqual(trainingVideos.VIDEOS[1].title, 'Slushie Mixing');
assert.strictEqual(trainingVideos.VIDEOS[2].title, 'Community Coffee Canister: Dismantle & Clean Plastic Pipe');
assert.strictEqual(trainingVideos.VIDEOS[3].title, 'Fountain Machine: Remove & Reinstall Nozzles for Cleaning');
assert.ok(trainingVideos.VIDEOS[1].note.indexOf('Frazil bag: one bag per mixing jug.') >= 0);
assert.ok(trainingVideos.VIDEOS[2].note.indexOf('Handle gently') >= 0);
assert.ok(trainingVideos.VIDEOS[3].note.indexOf('white inner diffuser') >= 0);
assert.ok(fs.existsSync(path.join(root, 'training-videos', 'media', 'training_pump_receipt_paper.mp4')));
assert.ok(fs.existsSync(path.join(root, 'training-videos', 'media', 'training_slushie_mixing.mp4')));
assert.ok(fs.existsSync(path.join(root, 'training-videos', 'media', 'training_coffee_canister_cleaning.mp4')));
assert.ok(fs.existsSync(path.join(root, 'training-videos', 'media', 'training_fountain_nozzle_cleaning.mp4')));
assert.strictEqual(trainingVideos.playerKind({ url: 'https://drive.google.com/file/d/abc123/view' }), 'drive');
assert.strictEqual(trainingVideos.playerSrc({ url: 'https://drive.google.com/file/d/abc123/view' }), 'https://drive.google.com/file/d/abc123/preview');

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
assert.ok(storeClose.indexOf('>Home</a>') >= 0);
assert.ok(storeClose.indexOf('data-manager-back') >= 0);
assert.ok(storeClose.indexOf('manager-back.js') >= 0);
assert.ok(storeClose.indexOf('hidden') >= 0);
assert.ok(portalJs.indexOf('id="home"') >= 0);
assert.ok(portalJs.indexOf('>Home</a>') >= 0);
assert.ok(homeJs.indexOf("SESSION_KEY = 'varsa.portal.session.v1'") >= 0);
assert.ok(portalJs.indexOf("SESSION_KEY = 'varsa.portal.session.v1'") >= 0);
assert.ok(homeJs.indexOf("postJson('login'") >= 0);
assert.ok(homeJs.indexOf("postJson('register'") >= 0);
assert.ok(homeJs.indexOf("postJson('lookup'") >= 0);
assert.ok(homeJs.indexOf("postJson('load'") >= 0);
assert.ok(homeJs.indexOf("postJson('forgotPassword'") >= 0);
assert.ok(homeJs.indexOf("postJson('resetPasswordWithCode'") >= 0);
assert.ok(homeJs.indexOf('id="logout"') >= 0);
assert.ok(homeJs.indexOf('renderCashierDash') >= 0);
assert.ok(homeJs.indexOf('cashier-home') >= 0);
assert.ok(homeJs.indexOf('Create an account') >= 0);
assert.ok(homeJs.indexOf('Forgot password?') >= 0);
assert.ok(homeJs.indexOf('toggle-password') >= 0);
assert.ok(homeJs.indexOf('Staff PIN') === -1);
assert.ok(homeJs.indexOf('pin-form') === -1);
assert.ok(homeJs.indexOf('login-continue') === -1);
assert.ok(index.indexOf('Varsa Portal') >= 0);
assert.ok(homeCss.indexOf('#14281F') >= 0);
assert.ok(homeCss.indexOf('#F6F1E7') >= 0);
assert.ok(homeCss.indexOf('#C5A059') >= 0);
assert.strictEqual(/sunshine/i.test(index + homeJs + homeTools + homeCss + storeClose), false);
assert.strictEqual(/Thomasville Outrun/.test(index + homeJs + homeTools), true);
assert.ok((homeJs + homeCss).indexOf('Thomasville, Alabama') >= 0);
assert.strictEqual(/password\s*[:=]\s*['"][^'"]+['"]/i.test(homeJs.replace(/DEMO_PASSWORD = 'portal-demo'/, '')), false);

var links = fs.readFileSync(path.join(root, 'links.js'), 'utf8');
assert.ok(links.indexOf('https://portal.varsagroupllc.com/store-close/') >= 0);
assert.ok(links.indexOf('"url":"https://aqua2lab.github.io/varsa-store-close/"') === -1);

console.log('home.test.js ok');
