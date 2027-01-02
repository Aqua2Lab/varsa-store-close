/* Store Support Daily Checklist rules. Run: node support/support.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var D = require('./defaults.js');
var S = require('./store.js');

var settings = D.demoSettings();
var thursday = D.allTasks('Thomasville Chevron', '2026-12-24', settings);
var monday = D.allTasks('Thomasville Chevron', '2026-12-28', settings);
var saturday = D.allTasks('Thomasville Outrun', '2026-12-26', settings);
var tuesday = D.allTasks('Thomasville Chevron', '2026-12-29', settings);

assert.deepStrictEqual(D.sectionsFor('Thomasville Chevron', '2026-12-24', settings).map(function (s) { return s.id; }), [
  'every-visit',
  'day-specific',
  'thursday-prep'
]);
assert.deepStrictEqual(D.sectionsFor('Thomasville Chevron', '2026-12-28', settings).map(function (s) { return s.id; }), [
  'every-visit',
  'day-specific'
]);
assert.ok(!D.sectionsFor('Thomasville Chevron', '2026-12-29', settings).some(function (s) { return s.id === 'day-specific'; }));
assert.ok(monday.some(function (t) { return t.id === 'day-monday' && /Dust counter/.test(t.title); }));
assert.ok(thursday.some(function (t) { return t.id === 'day-thursday' && /cooler stocking/.test(t.title); }));
assert.ok(saturday.some(function (t) { return t.id === 'day-saturday' && /Washroom deep clean/.test(t.title); }));
assert.ok(thursday.some(function (t) { return t.id === 'weekly-assigned' && t.title.indexOf('Deep clean floor edges') >= 0; }));
assert.ok(!monday.some(function (t) { return t.id === 'weekly-assigned'; }));
assert.ok(!tuesday.some(function (t) { return t.id === 'day-monday' || t.id === 'weekly-assigned'; }));
assert.ok(thursday.every(function (t) { return t.photo === 'before-after'; }));
assert.ok(thursday.some(function (t) { return t.id === 'floor' && t.confirm === 'wetFloor'; }));
assert.ok(thursday.some(function (t) { return t.id === 'punch-in'; }));
assert.ok(thursday.some(function (t) { return t.id === 'pumps'; }));
assert.strictEqual(D.dayLabel('2026-12-28'), 'Mon');
assert.strictEqual(D.dayLabel('2026-12-24'), 'Thu');
assert.strictEqual(D.dayLabel('2026-12-26'), 'Sat');
assert.strictEqual(D.weekStart('2026-12-24'), '2026-12-21');
assert.strictEqual(D.weekStart('2026-12-28'), '2026-12-28');
assert.strictEqual(D.scheduleFor('2026-12-28').label.indexOf('OutRun 8:30-10:30 PM') >= 0, true);
assert.strictEqual(D.scheduleFor('2026-12-28').chevron.label, 'Chevron 10:45 PM-12:45 AM');
assert.strictEqual(D.scheduleFor('2026-12-24').outrun.label, 'OutRun 8:30-11:30 PM');
assert.strictEqual(D.scheduleFor('2026-12-24').chevron.label, 'Chevron 11:45 PM-2:45 AM');
assert.strictEqual(D.scheduleFor('2026-12-24').totalHours, 6);
assert.strictEqual(D.scheduleFor('2026-12-29').cap, 4);
assert.strictEqual(D.dailyTotal('2026-12-24', settings), thursday.length * 2);
assert.strictEqual(D.weeklyTaskFor(settings, '2026-12-24'), 'Deep clean floor edges, corners, under coolers and racks');
assert.ok(D.WEEKLY_SUGGESTIONS.indexOf('Pressure wash pump islands, sidewalk and trash cans') >= 0);
assert.ok(D.RULES.some(function (line) { return line.indexOf('wet-floor sign') >= 0; }));
assert.strictEqual(D.pumpCount('Thomasville Chevron'), 8);
assert.strictEqual(D.pumpCount('Thomasville Outrun'), 4);

var draft = D.demoDraft(null, settings);
assert.strictEqual(draft.name, 'Calvin Rich');
assert.ok(draft.stores['Thomasville Chevron']);
assert.ok(draft.stores['Thomasville Outrun']);
assert.ok(D.dailyDoneCount(draft, '2026-12-24', settings) > 0);
assert.ok(D.dailyDoneCount(draft, '2026-12-24', settings) < D.dailyTotal('2026-12-24', settings));
assert.ok(draft.stores['Thomasville Chevron'].photos[thursday[0].id].before.length === 1);
assert.ok(draft.stores['Thomasville Outrun'].photos[thursday[0].id].after.length === 1);
assert.ok(String(draft.shiftNotes).indexOf('Pump 3') >= 0);

var incomplete = D.validateDraft(draft, settings);
assert.strictEqual(incomplete.ok, false);
var ready = D.demoDraft(null, settings);
D.STORES.forEach(function (store) {
  D.allTasks(store, '2026-12-24', settings).forEach(function (item) {
    ready.stores[store].tasks[item.id] = true;
    ready.stores[store].photos[item.id] = {
      before: [{ id: item.id + '-b', name: 'b.jpg' }],
      after: [{ id: item.id + '-a', name: 'a.jpg' }]
    };
    if (item.confirm) ready.stores[store].confirms[item.confirm] = true;
  });
});
assert.strictEqual(D.validateDraft(ready, settings).ok, true);

var meta = D.metadataReport(draft, settings, 'Thomasville Chevron');
assert.strictEqual(meta.total, thursday.length);
assert.strictEqual(meta.weeklyTask, 'Deep clean floor edges, corners, under coolers and racks');
assert.strictEqual(JSON.stringify(meta).indexOf('data:image'), -1);
assert.ok(JSON.stringify(meta).length < 45000);
assert.ok(meta.pct >= 0);

var report = D.demoReport(settings, 'Thomasville Chevron');
assert.strictEqual(report.role, 'Store Support & Stocking');
assert.strictEqual(report.name, 'Calvin Rich');
assert.ok(report.photos[thursday[0].id].before[0].dataUrl.indexOf('data:image/svg+xml') === 0);
assert.strictEqual(D.demoReports(settings).length, 2);
assert.ok(D.demoRepairs().some(function (r) { return r.status === 'open'; }));

var blank = D.blankDraft({ email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, 'Thomasville Outrun', '2026-12-24', settings);
assert.strictEqual(D.doneCount(blank, 'Thomasville Outrun', '2026-12-24', settings), 0);
assert.ok(blank.stores['Thomasville Chevron']);

assert.strictEqual(S.KEY, 'varsa.support.v1');

var files = ['defaults.js', 'photos.js', 'store.js', 'checklist.js', 'logs.js', 'index.html', 'logs.html', 'support.css'];
files.forEach(function (file) {
  var text = fs.readFileSync(path.join(__dirname, file), 'utf8');
  assert.strictEqual(/whatsapp|chatty/i.test(text), false, file);
  assert.strictEqual(/#(?:f00|ff0000|c00|dc2626|b91c1c|ef4444)\b/i.test(text), false, file + ' uses red');
  if (file === 'index.html' || file === 'logs.html' || file === 'checklist.js' || file === 'logs.js') {
    assert.ok(text.indexOf('Varsa Group') >= 0, file);
  }
});
var html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
assert.ok(html.indexOf('Daily Checklist') >= 0);
var checklist = fs.readFileSync(path.join(__dirname, 'checklist.js'), 'utf8');
assert.ok(checklist.indexOf('Calvin Rich - Store Support Daily Checklist') >= 0);
assert.ok(checklist.indexOf('accept="image/*" capture="environment"') >= 0);
assert.ok(checklist.indexOf('Submit Shift Report') >= 0);
assert.ok(checklist.indexOf('Needs repair') >= 0);
assert.ok(checklist.indexOf('Before photo and an After photo') >= 0);
assert.ok(checklist.indexOf('OutRun') >= 0);
assert.ok(checklist.indexOf('Chevron') >= 0);
var defaultsText = fs.readFileSync(path.join(__dirname, 'defaults.js'), 'utf8');
assert.ok(defaultsText.indexOf('Thomasville Chevron') >= 0);
assert.ok(defaultsText.indexOf('Every visit') >= 0);
assert.ok(defaultsText.indexOf('Wet-floor sign is out') >= 0);
var css = fs.readFileSync(path.join(__dirname, 'support.css'), 'utf8');
assert.ok(css.indexOf('#14284b') >= 0);
assert.ok(css.indexOf('#1f6b35') >= 0);
var logs = fs.readFileSync(path.join(__dirname, 'logs.js'), 'utf8');
assert.ok(logs.indexOf('Store Support Logs') >= 0);
assert.ok(logs.indexOf('Weekly assigned task') >= 0);
assert.ok(logs.indexOf('Before') >= 0);
assert.ok(logs.indexOf('After') >= 0);
assert.ok(logs.indexOf('Needs repair') >= 0);
assert.ok(logs.indexOf('%') >= 0);

var gs = fs.readFileSync(path.join(__dirname, '..', 'portal', 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf('Support_Checklists') >= 0);
assert.ok(gs.indexOf('Support_Repairs') >= 0);
assert.ok(gs.indexOf('Support_Settings') >= 0);
assert.ok(gs.indexOf('weeklyTasks') >= 0);
assert.ok(gs.indexOf('Weekly Task') >= 0);
assert.ok(gs.indexOf('Varsa Group Store Support Photos') >= 0);
assert.ok(gs.indexOf('PORTAL_API_VERSION = 12') >= 0);
assert.ok(gs.indexOf("action === 'supportRepairSave'") >= 0);
assert.ok(gs.indexOf("action === 'supportSettingsSave'") >= 0);
assert.ok(gs.indexOf('MAX_SHEET_CELL') >= 0);
assert.ok(gs.indexOf("action === 'opsEmployees'") >= 0);
assert.strictEqual(/whatsapp|chatty/i.test(gs), false);

console.log('support/support.test.js ok');
