/* Portal_Ops chunked read/write. Run: node portal/ops-storage.test.js */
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
    }
  };
  vm.createContext(context);
  vm.runInContext(gs, context);
  return context;
}

var payload = {
  checklists: { start: [], end: [] },
  progress: {},
  shiftsLive: [],
  shiftsDraft: [],
  sales: [],
  orders: [],
  prices: [],
  tickets: [],
  onboarding: [],
  deposits: [],
  pins: {},
  publishedAt: '2026-12-24T00:00:00.000Z',
  blob: ''
};
while (JSON.stringify(payload).length < 100000) payload.blob += 'Thomasville Chevron roster week 2026-12-21 Porshia Robinson 22:00-06:00. ';
assert.ok(JSON.stringify(payload).length > 100000);

var sheet = makeSheet();
var api = loadApi(sheet);
api.writeOps_(payload);
assert.ok(sheet.getLastRow() >= 4, 'payload over 100k should span multiple Portal_Ops rows');
assert.strictEqual(sheet.rows[1][0], 'ops_0');
assert.strictEqual(sheet.rows[2][0], 'ops_1');
assert.ok(String(sheet.rows[1][1]).length <= 40000);
assert.ok(String(sheet.rows[2][1]).length <= 40000);
var roundTrip = api.readOps_();
assert.strictEqual(JSON.stringify(roundTrip), JSON.stringify(payload));
assert.strictEqual(roundTrip.blob, payload.blob);

var mid = {
  checklists: { start: [], end: [] },
  progress: { note: 'x'.repeat(61000) },
  shiftsLive: [{ id: 'sh-1', store: 'Thomasville Chevron', date: '2026-12-21', start: '22:00', end: '06:00', name: 'Porshia Robinson' }],
  shiftsDraft: [],
  sales: [],
  orders: [],
  prices: [],
  tickets: [],
  onboarding: [],
  deposits: [],
  pins: {},
  publishedAt: ''
};
assert.ok(JSON.stringify(mid).length > 60000);
api.writeOps_(mid);
assert.strictEqual(api.readOps_().shiftsLive[0].name, 'Porshia Robinson');
assert.strictEqual(JSON.stringify(api.readOps_()), JSON.stringify(mid));
var leftoverKeys = sheet.rows.slice(1).map(function (row) { return row[0]; }).filter(Boolean);
assert.ok(leftoverKeys.every(function (key) { return /^ops_\d+$/.test(key); }));
assert.ok(sheet.rows.slice(1 + leftoverKeys.length).every(function (row) { return !row[0] && !row[1]; }));

var legacyPayload = {
  checklists: { start: [{ id: 'till-300' }], end: [] },
  progress: {},
  shiftsLive: [{ id: 'legacy', store: 'Thomasville Outrun', date: '2026-12-14', start: '05:00', end: '13:00', name: 'Allison Watkins' }],
  shiftsDraft: [],
  sales: [],
  orders: [],
  prices: [],
  tickets: [],
  onboarding: [],
  deposits: [],
  pins: {},
  publishedAt: 'legacy'
};
var legacySheet = makeSheet([['ops', JSON.stringify(legacyPayload)]]);
var legacyApi = loadApi(legacySheet);
var legacyRead = legacyApi.readOps_();
assert.strictEqual(legacyRead.publishedAt, 'legacy');
assert.strictEqual(legacyRead.shiftsLive[0].store, 'Thomasville Outrun');
legacyApi.writeOps_(legacyRead);
assert.strictEqual(legacySheet.rows[1][0], 'ops_0');
assert.strictEqual(legacyApi.readOps_().shiftsLive[0].name, 'Allison Watkins');

console.log('portal/ops-storage.test.js ok');
