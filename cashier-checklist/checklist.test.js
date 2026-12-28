/* Daily cashier checklist defaults and empty Portal_Ops fallback. Run: node cashier-checklist/checklist.test.js */
'use strict';

var assert = require('assert');
var api = require('./defaults.js');

assert.ok(api.DEFAULTS.length >= 8);
assert.ok(api.DEFAULTS.some(function (item) { return /\$300/.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /pump/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /cooler/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /coffee|fountain/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /restroom/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /safe drop/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /high-value|\$30/i.test(item.title); }));
assert.ok(api.DEFAULTS.some(function (item) { return /hand off|handoff/i.test(item.title); }));

var emptyLive = { checklists: { start: [], end: [] }, shiftsLive: [] };
var fallback = api.resolveItems(emptyLive, { email: 'cashier@example.com', name: 'Casey' });
assert.strictEqual(fallback.length, api.DEFAULTS.length);
assert.strictEqual(fallback[0].id, 'till-300');

var custom = api.resolveItems({
  checklists: {
    start: [{ id: 'custom-start', title: 'Unlock the front door', enabled: true }],
    end: [{ id: 'custom-end', title: 'Set the alarm', enabled: true }, { id: 'paused', title: 'Skip me', enabled: false }]
  }
}, { email: 'cashier@example.com' });
assert.deepStrictEqual(custom.map(function (item) { return item.title; }), ['Unlock the front door', 'Set the alarm']);

var withTask = api.resolveItems({
  checklists: { start: [], end: [] },
  shiftsLive: [{ email: 'cashier@example.com', name: 'Casey', tasks: [{ id: 't1', title: 'Stock the energy drinks' }] }]
}, { email: 'cashier@example.com', name: 'Casey' });
assert.ok(withTask.some(function (item) { return item.title === 'Stock the energy drinks'; }));

var progress = { items: { 'till-300': { done: true } } };
assert.strictEqual(api.doneCount(fallback, progress), 1);
assert.strictEqual(api.currentIndex(fallback, progress), 1);
assert.strictEqual(api.progressKey('Cashier@Example.com', '2026-12-02'), 'cashier@example.com|cashier|2026-12-02');

console.log('cashier-checklist/checklist.test.js ok');
