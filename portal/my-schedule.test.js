/* Live board shifts for My Schedule. Run: node portal/my-schedule.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

function makeSheet(initialRows) {
  var rows = [['Key', 'JSON']].concat(initialRows || []);
  function ensure(len) {
    while (rows.length < len) rows.push(['', '']);
  }
  return {
    rows: rows,
    getLastRow: function () {
      var i;
      for (i = rows.length - 1; i >= 0; i--) {
        if (String(rows[i][0] || '') !== '' || String(rows[i][1] || '') !== '') return i + 1;
      }
      return 1;
    },
    getRange: function (r, c, nr, nc) {
      nr = nr || 1;
      nc = nc || 1;
      return {
        getValue: function () { return (rows[r - 1] || [])[c - 1]; },
        getValues: function () {
          var out = [], i, j, row;
          for (i = 0; i < nr; i++) {
            row = [];
            for (j = 0; j < nc; j++) row.push(((rows[r - 1 + i] || [])[c - 1 + j]) || '');
            out.push(row);
          }
          return out;
        },
        setValues: function (vals) {
          var i, j;
          ensure(r - 1 + vals.length);
          for (i = 0; i < vals.length; i++) {
            rows[r - 1 + i] = rows[r - 1 + i] || [];
            for (j = 0; j < vals[i].length; j++) rows[r - 1 + i][c - 1 + j] = vals[i][j];
          }
        },
        clearContent: function () {
          var i, j;
          for (i = 0; i < nr; i++) {
            if (!rows[r - 1 + i]) continue;
            for (j = 0; j < nc; j++) rows[r - 1 + i][c - 1 + j] = '';
          }
        }
      };
    }
  };
}

function loadApi(sheet) {
  var gs = fs.readFileSync(path.join(__dirname, 'PortalApi.gs'), 'utf8');
  var context = {
    SpreadsheetApp: {
      openById: function () {
        return {
          getSheetByName: function (name) { return name === 'Portal_Ops' ? sheet : null; },
          insertSheet: function () { return sheet; }
        };
      }
    },
    Utilities: {
      formatDate: function () { return '2026-12-31T12:00'; }
    }
  };
  vm.createContext(context);
  vm.runInContext(gs, context);
  return context;
}

var sheet = makeSheet();
var api = loadApi(sheet);
api.writeOps_({
  checklists: { start: [], end: [] },
  progress: {},
  shiftsLive: [
    { id: 'old', store: 'Thomasville Chevron', date: '2026-12-27', start: '06:00', end: '14:00', name: 'Casey Cashier', email: 'casey@example.com', hours: 8 },
    { id: 'week', store: 'Thomasville Chevron', date: '2026-12-28', start: '06:00', end: '14:00', name: 'Casey Cashier', email: 'casey@example.com', hours: '' },
    { id: 'today', store: 'Thomasville OutRun', date: '2026-12-31', start: '22:00', end: '06:00', name: 'Casey Cashier', email: 'Casey@Example.com', hours: '' },
    { id: 'later', store: 'Thomasville Chevron', date: '2027-01-05', start: '14:00', end: '22:00', name: 'Casey Cashier', email: 'casey@example.com', hours: 8 },
    { id: 'other-email', store: 'Thomasville Chevron', date: '2026-12-31', start: '06:00', end: '14:00', name: 'Casey Cashier', email: 'other@example.com', hours: 8 },
    { id: 'name-only', store: 'Thomasville Chevron', date: '2026-12-30', start: '06:00', end: '14:00', name: 'Casey Cashier', email: '', hours: 8 }
  ],
  shiftsDraft: [],
  sales: [],
  orders: [],
  prices: [],
  tickets: [],
  onboarding: [],
  deposits: [],
  pins: {},
  publishedAt: ''
});

var user = { email: 'casey@example.com', name: 'Casey Cashier' };
var mine = api.myShiftsLive_(user);
assert.strictEqual(mine.map(function (s) { return s.id; }).join(','), 'week,today,later');
assert.strictEqual(mine[0].hours, '');
assert.strictEqual(mine[1].store, 'Thomasville Outrun');
assert.strictEqual(mine[1].start, '22:00');
assert.strictEqual(mine[1].end, '06:00');

var other = api.myShiftsLive_({ email: 'other@example.com', name: 'Casey Cashier' });
assert.strictEqual(other.map(function (s) { return s.id; }).join(','), 'other-email');

var gs = fs.readFileSync(path.join(__dirname, 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf('PORTAL_API_VERSION = 12') >= 0);
assert.ok(gs.indexOf('shiftsLive: myShiftsLive_(user)') >= 0);
assert.ok(gs.indexOf("1K1bADx_bBnS2_Rfe8keggyUvmtMNxti1NXcagGuLJ3U") >= 0);

console.log('portal/my-schedule.test.js ok');
