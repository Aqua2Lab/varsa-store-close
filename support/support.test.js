/* Store Support & Stocking checklist rules. Run: node support/support.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var D = require('./defaults.js');
var S = require('./store.js');

var tasks = D.allTasks();
assert.strictEqual(tasks.length, 15);
assert.strictEqual(D.SECTIONS.length, 5);
assert.deepStrictEqual(D.SECTIONS.map(function (s) { return s.title; }), [
  'Parking Lot & Exterior',
  'Gas Pumps & Forecourt',
  'Stockroom & Cooler Room',
  'Fountain & Coffee Machines',
  'Restrooms & Interior Maintenance'
]);
assert.ok(tasks.some(function (t) { return t.id === 'lot-trash' && t.photo === 'before-after'; }));
assert.ok(tasks.some(function (t) { return t.id === 'pump-clean' && t.photo === 'before-after-multi'; }));
assert.ok(tasks.some(function (t) { return t.id === 'pump-washer' && t.photo === 'after'; }));
assert.ok(tasks.some(function (t) { return t.id === 'fountain' && t.photo === 'before-after'; }));
assert.ok(tasks.some(function (t) { return t.id === 'coffee' && t.photo === 'before-after'; }));
assert.ok(tasks.some(function (t) { return t.id === 'restrooms' && t.photo === 'after'; }));

var draft = D.demoDraft();
assert.strictEqual(draft.name, 'Calvin Rich');
assert.strictEqual(draft.store, 'Thomasville Chevron');
assert.strictEqual(D.doneCount(draft), 12);
assert.strictEqual(draft.photos['lot-trash'].before.length, 1);
assert.strictEqual(draft.photos['lot-trash'].after.length, 1);
assert.ok(draft.photos['pump-clean'].before.length >= 2);
assert.ok(draft.photos['pump-clean'].after.length >= 2);
assert.ok(draft.notes.indexOf('squeegee') >= 0);

var meta = D.metadataReport(draft);
assert.strictEqual(meta.done, 12);
assert.strictEqual(meta.total, 15);
assert.strictEqual(JSON.stringify(meta).indexOf('data:image'), -1);
assert.ok(JSON.stringify(meta).length < 45000);
assert.strictEqual(meta.photos['lot-trash'].before[0].id, 'demo-lot-before');

var report = D.demoReport();
assert.strictEqual(report.role, 'Store Support & Stocking');
assert.strictEqual(report.name, 'Calvin Rich');
assert.ok(report.photos['pump-clean'].before[0].dataUrl.indexOf('data:image/svg+xml') === 0);

var blank = D.blankDraft({ email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, 'Thomasville Outrun', '2026-12-24');
assert.strictEqual(D.doneCount(blank), 0);
assert.strictEqual(blank.store, 'Thomasville Outrun');

assert.strictEqual(S.KEY, 'varsa.support.v1');

var files = ['defaults.js', 'photos.js', 'store.js', 'checklist.js', 'logs.js', 'index.html', 'logs.html', 'support.css'];
files.forEach(function (file) {
  var text = fs.readFileSync(path.join(__dirname, file), 'utf8');
  assert.strictEqual(/whatsapp|chatty/i.test(text), false, file);
  if (file === 'index.html' || file === 'logs.html' || file === 'checklist.js' || file === 'logs.js') {
    assert.ok(text.indexOf('Varsa Group') >= 0, file);
  }
});
var html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
assert.ok(html.indexOf('Shift Checklist') >= 0);
var checklist = fs.readFileSync(path.join(__dirname, 'checklist.js'), 'utf8');
assert.ok(checklist.indexOf('accept="image/*" capture="environment"') >= 0);
assert.ok(checklist.indexOf('Submit Shift Report') >= 0);
assert.ok(checklist.indexOf('Shift Notes / Supply Alerts') >= 0);
var defaultsText = fs.readFileSync(path.join(__dirname, 'defaults.js'), 'utf8');
assert.ok(defaultsText.indexOf('Thomasville Chevron') >= 0);
assert.ok(defaultsText.indexOf('Thomasville Outrun') >= 0);
var logs = fs.readFileSync(path.join(__dirname, 'logs.js'), 'utf8');
assert.ok(logs.indexOf('Store Support Logs') >= 0);
assert.ok(logs.indexOf('Before') >= 0);
assert.ok(logs.indexOf('After') >= 0);

var gs = fs.readFileSync(path.join(__dirname, '..', 'portal', 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf('Support_Checklists') >= 0);
assert.ok(gs.indexOf('Varsa Group Store Support Photos') >= 0);
assert.ok(gs.indexOf('MAX_SHEET_CELL') >= 0);
assert.ok(gs.indexOf("action === 'opsEmployees'") >= 0);
assert.strictEqual(/whatsapp|chatty/i.test(gs), false);

console.log('support/support.test.js ok');
