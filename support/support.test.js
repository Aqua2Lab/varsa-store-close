/* Store Support & Stocking checklist rules. Run: node support/support.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var D = require('./defaults.js');
var S = require('./store.js');

var thursday = D.allTasks('Thomasville Chevron', '2026-12-24');
var monday = D.allTasks('Thomasville Chevron', '2026-12-28');
var tuesday = D.allTasks('Thomasville Chevron', '2026-12-29');
assert.deepStrictEqual(D.sectionsFor('Thomasville Chevron', '2026-12-24').map(function (s) { return s.title; }), [
  'Building surroundings and dumpster area',
  'Each pump, numbered 1 to N',
  'Inside and outside windows',
  'Trash cans',
  'Cooler glass and shelves',
  'Floor deep clean',
  'Counter and shelf dusting',
  'Stock room and cooler room tidy',
  'Expired-items area labeled for vendor pickup',
  'Weekly washroom deep clean',
  'Fountain machine cleaning and coffee brewer cleaning',
  'Equipment put away and serviced'
]);
assert.ok(D.sectionsFor('Thomasville Chevron', '2026-12-28').some(function (s) { return s.title === 'Weekly cooler stocking and labeling'; }));
assert.ok(!D.sectionsFor('Thomasville Chevron', '2026-12-24').some(function (s) { return s.title === 'Weekly cooler stocking and labeling'; }));
assert.ok(thursday.some(function (t) { return t.id === 'wash-towels' && t.weekly; }));
assert.ok(!tuesday.some(function (t) { return t.id === 'wash-towels'; }));
assert.ok(tuesday.some(function (t) { return t.id === 'wash-daily'; }));
assert.ok(monday.some(function (t) { return t.id === 'cooler-stock' && t.weekly; }));
assert.strictEqual(D.pumpCount('Thomasville Chevron'), 8);
assert.strictEqual(D.pumpCount('Thomasville Outrun'), 4);
assert.strictEqual(D.pumpCount('Thomasville Chevron', { pumpCounts: { 'Thomasville Chevron': 6 } }), 6);
assert.ok(thursday.some(function (t) { return t.id === 'pump-8-nozzles'; }));
assert.ok(!thursday.some(function (t) { return t.id === 'pump-9-nozzles'; }));
assert.ok(thursday.every(function (t) { return t.photo === 'before-after'; }));
assert.ok(thursday.some(function (t) { return t.id === 'floor-clean' && t.confirm === 'wetFloor'; }));
assert.ok(thursday.some(function (t) { return t.id === 'surr-litter'; }));
assert.ok(thursday.some(function (t) { return t.id === 'pump-washer'; }));
assert.ok(thursday.some(function (t) { return t.id === 'stock-fifo'; }));

var draft = D.demoDraft();
assert.strictEqual(draft.name, 'Calvin Rich');
assert.strictEqual(draft.store, 'Thomasville Chevron');
assert.ok(D.doneCount(draft) > 0);
assert.ok(D.doneCount(draft) < thursday.length);
assert.ok(draft.photos[thursday[0].id].before.length === 1);
assert.ok(draft.photos[thursday[0].id].after.length === 1);
assert.ok(String(draft.shiftNotes).indexOf('squeegee') >= 0);

var incomplete = D.validateDraft(draft);
assert.strictEqual(incomplete.ok, false);
var ready = D.demoDraft();
thursday.forEach(function (item) {
  ready.tasks[item.id] = true;
  ready.photos[item.id] = {
    before: [{ id: item.id + '-b', name: 'b.jpg' }],
    after: [{ id: item.id + '-a', name: 'a.jpg' }]
  };
  if (item.confirm) ready.confirms[item.confirm] = true;
});
assert.strictEqual(D.validateDraft(ready).ok, true);

var meta = D.metadataReport(draft);
assert.strictEqual(meta.total, thursday.length);
assert.strictEqual(JSON.stringify(meta).indexOf('data:image'), -1);
assert.ok(JSON.stringify(meta).length < 45000);
assert.ok(meta.pct >= 0);

var report = D.demoReport();
assert.strictEqual(report.role, 'Store Support & Stocking');
assert.strictEqual(report.name, 'Calvin Rich');
assert.ok(report.photos[thursday[0].id].before[0].dataUrl.indexOf('data:image/svg+xml') === 0);
assert.ok(D.demoRepairs().some(function (r) { return r.status === 'open'; }));

var blank = D.blankDraft({ email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, 'Thomasville Outrun', '2026-12-24');
assert.strictEqual(D.doneCount(blank, 'Thomasville Outrun', '2026-12-24'), 0);
assert.strictEqual(blank.store, 'Thomasville Outrun');
assert.ok(D.allTasks('Thomasville Outrun', '2026-12-24').some(function (t) { return t.id === 'pump-4-towels'; }));
assert.ok(!D.allTasks('Thomasville Outrun', '2026-12-24').some(function (t) { return t.id === 'pump-5-towels'; }));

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
assert.ok(checklist.indexOf('Needs repair') >= 0);
assert.ok(checklist.indexOf('Before photo and an After photo') >= 0);
var defaultsText = fs.readFileSync(path.join(__dirname, 'defaults.js'), 'utf8');
assert.ok(defaultsText.indexOf('Thomasville Chevron') >= 0);
assert.ok(defaultsText.indexOf('Building surroundings and dumpster area') >= 0);
assert.ok(defaultsText.indexOf('Wet-floor sign is in place') >= 0);
var logs = fs.readFileSync(path.join(__dirname, 'logs.js'), 'utf8');
assert.ok(logs.indexOf('Store Support Logs') >= 0);
assert.ok(logs.indexOf('Before') >= 0);
assert.ok(logs.indexOf('After') >= 0);
assert.ok(logs.indexOf('Needs repair') >= 0);
assert.ok(logs.indexOf('%') >= 0);

var gs = fs.readFileSync(path.join(__dirname, '..', 'portal', 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf('Support_Checklists') >= 0);
assert.ok(gs.indexOf('Support_Repairs') >= 0);
assert.ok(gs.indexOf('Support_Settings') >= 0);
assert.ok(gs.indexOf('Varsa Group Store Support Photos') >= 0);
assert.ok(gs.indexOf('PORTAL_API_VERSION = 10') >= 0);
assert.ok(gs.indexOf("action === 'supportRepairSave'") >= 0);
assert.ok(gs.indexOf("action === 'supportSettingsSave'") >= 0);
assert.ok(gs.indexOf('MAX_SHEET_CELL') >= 0);
assert.ok(gs.indexOf("action === 'opsEmployees'") >= 0);
assert.strictEqual(/whatsapp|chatty/i.test(gs), false);

console.log('support/support.test.js ok');
