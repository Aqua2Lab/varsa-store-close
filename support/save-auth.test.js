/* Store Support saves must wait for the backend. Run: node support/save-auth.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var mem = {};
global.localStorage = {
  getItem: function (key) { return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null; },
  setItem: function (key, value) { mem[key] = String(value); },
  removeItem: function (key) { delete mem[key]; }
};
global.PORTAL_CONFIG = { WEB_APP_URL: 'https://example.test/exec' };

var calls = [];
global.fetch = function (url, opts) {
  var body = JSON.parse(opts.body);
  calls.push(body);
  if (body.action === 'supportSettingsSave') {
    return Promise.resolve({ json: function () { return Promise.resolve({ ok: false, error: 'Sign in again.' }); } });
  }
  if (body.action === 'supportSettings') {
    return Promise.resolve({ json: function () { return Promise.resolve({ ok: false, error: 'Sign in again.' }); } });
  }
  if (body.action === 'supportRepairSave' || body.action === 'supportSubmit' || body.action === 'supportPhoto') {
    return Promise.resolve({ json: function () { return Promise.resolve({ ok: false, error: 'Sign in again.' }); } });
  }
  return Promise.resolve({ json: function () { return Promise.resolve({ ok: false, error: 'unexpected ' + body.action }); } });
};

localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
  demo: false,
  token: 'live-token',
  exp: Date.now() + 3600000,
  user: { email: 'varun.shah@gmail.com', name: 'Varun Shah', role: 'admin' }
}));
localStorage.setItem('varsa.support.v1', JSON.stringify({
  drafts: {},
  reports: [],
  repairs: [],
  settings: {
    pumpCounts: { 'Thomasville Chevron': 8, 'Thomasville Outrun': 4 },
    weeklyTasks: { '2026-12-21': 'Stale local task' }
  }
}));

var S = require('./store.js');

S.saveSettings({
  weeklyTasks: { '2026-12-21': 'Pressure wash pump islands, sidewalk and trash cans' }
}).then(function (res) {
  assert.strictEqual(res.ok, false);
  assert.ok(/Sign in again/i.test(res.error));
  var cached = JSON.parse(localStorage.getItem('varsa.support.v1'));
  assert.strictEqual(cached.settings.weeklyTasks['2026-12-21'], 'Stale local task');
  return S.loadSettings();
}).then(function (loaded) {
  assert.strictEqual(loaded.ok, false);
  assert.ok(!loaded.settings);
  return S.saveRepair({
    store: 'Thomasville Chevron',
    email: 'rich.x0423@gmail.com',
    name: 'Calvin Rich',
    text: 'Pump 3 display is dim',
    status: 'open'
  });
}).then(function (repair) {
  assert.strictEqual(repair.ok, false);
  var cached = JSON.parse(localStorage.getItem('varsa.support.v1'));
  assert.strictEqual((cached.repairs || []).length, 0);
  assert.strictEqual(S.failMessage({ error: 'Sign in again.' }), 'Your sign-in expired. Please sign in again, then save.');
  var logs = fs.readFileSync(path.join(__dirname, 'logs.js'), 'utf8');
  assert.ok(logs.indexOf('Not saved') >= 0);
  assert.ok(logs.indexOf('failSave') >= 0);
  var store = fs.readFileSync(path.join(__dirname, 'store.js'), 'utf8');
  assert.ok(store.indexOf('if (!token()) return Promise.resolve(authError())') >= 0);
  console.log('support/save-auth.test.js ok');
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
