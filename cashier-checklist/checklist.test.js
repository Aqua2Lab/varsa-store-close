/* Daily cashier checklist defaults, sections, and empty Portal_Ops fallback. Run: node cashier-checklist/checklist.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var api = require('./defaults.js');

assert.strictEqual(api.SECTIONS.length, 8);
assert.ok(api.DEFAULTS.length >= 24);
assert.deepStrictEqual(api.SECTIONS.map(function (s) { return s.title; }), [
  'Opening & $300 Register Till',
  'Forecourt, Fuel Pumps & Exterior',
  'Coolers, Drink Wall & Beer Cave',
  'Coffee, Fountain & Food Area',
  'Checkout Counter, Tobacco & Front End',
  'Restrooms & Customer Areas',
  'Floors, Trash & Backroom',
  'Closing, Safe Drops & Shift Handoff'
]);
assert.ok(api.DEFAULTS.some(function (item) { return /\$300/.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /pump/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /cooler/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return item.id === 'ice-box' && item.title === 'Ice box stocked with ice bags'; }));
assert.ok(api.DEFAULTS.some(function (item) { return /coffee|fountain/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /restroom/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /safe drop/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /high-value|\$30/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /handoff/i.test(item.title); }));
assert.ok(api.DEFAULTS.filter(function (item) { return item.photo === 'before-after'; }).length >= 12);
assert.ok(api.DEFAULTS.filter(function (item) { return item.photo === 'optional'; }).length >= 6);

var emptyLive = { checklists: { start: [], end: [] }, shiftsLive: [] };
var fallback = api.resolveItems(emptyLive, { email: 'cashier@example.com', name: 'Casey' });
assert.strictEqual(fallback.length, api.DEFAULTS.length);
assert.strictEqual(fallback[0].id, 'till-300');

var custom = api.resolveItems({
  checklists: {
    start: [{ id: 'custom-start', title: 'Unlock the front door', enabled: true, photo: true }],
    end: [{ id: 'custom-end', title: 'Set the alarm', enabled: true }, { id: 'paused', title: 'Skip me', enabled: false }]
  }
}, { email: 'cashier@example.com' });
assert.deepStrictEqual(custom.map(function (item) { return item.title; }), ['Unlock the front door', 'Set the alarm']);
assert.strictEqual(custom[0].photo, 'before-after');

var withTask = api.resolveItems({
  checklists: { start: [], end: [] },
  shiftsLive: [{ email: 'cashier@example.com', name: 'Casey', tasks: [{ id: 't1', title: 'Stock the energy drinks' }] }]
}, { email: 'cashier@example.com', name: 'Casey' });
assert.ok(withTask.some(function (item) { return item.title === 'Stock the energy drinks'; }));

var progress = { items: { 'till-300': { done: true } } };
assert.strictEqual(api.doneCount(fallback, progress), 1);
assert.strictEqual(api.currentIndex(fallback, progress), 1);
assert.strictEqual(api.progressKey('Cashier@Example.com', '2026-12-02'), 'cashier@example.com|cashier|2026-12-02');
assert.strictEqual(api.photosReady(fallback[0], { photos: {} }), true);
var visual = fallback.filter(function (item) { return item.photo === 'before-after'; })[0];
assert.strictEqual(api.photosReady(visual, { photos: {} }), false);
assert.strictEqual(api.photosReady(visual, { photos: { before: { id: 'a' }, after: { id: 'b' } } }), true);

var section = api.sectionProgress(fallback, progress, fallback[1]);
assert.strictEqual(section.section, 'Opening & $300 Register Till');
assert.ok(section.total >= 3);

var photosJs = fs.readFileSync(path.join(__dirname, 'photos.js'), 'utf8');
assert.ok(photosJs.indexOf('1200') >= 0);
assert.ok(photosJs.indexOf('0.75') >= 0);
var html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
assert.ok(html.indexOf('sync.js') >= 0);
assert.ok(html.indexOf('db.js') >= 0);
var checklistJs = fs.readFileSync(path.join(__dirname, 'checklist.js'), 'utf8');
assert.ok(checklistJs.indexOf('capture="environment"') >= 0);
assert.ok(checklistJs.indexOf('accept="image/*"') >= 0);
assert.ok(checklistJs.indexOf('Sync Now') >= 0);
assert.ok(checklistJs.indexOf('serviceWorker') >= 0);

console.log('cashier-checklist/checklist.test.js ok');
