/* Shared My Hours password checks. Run: node portal/hours-auth.test.js */
'use strict';

var assert = require('assert');
var crypto = require('crypto');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

function signed(buf) {
  return Array.prototype.map.call(buf, function (b) { return b > 127 ? b - 256 : b; });
}
function unsignedBuf(bytes) {
  return Buffer.from((bytes || []).map(function (b) { return b < 0 ? b + 256 : b; }));
}
function asBytes(value) {
  if (typeof value === 'string') return Buffer.from(value, 'utf8');
  return unsignedBuf(value);
}

function makeSheet(name, rows) {
  var data = rows.map(function (row) { return row.slice(); });
  function width() {
    return data.reduce(function (n, row) { return Math.max(n, row.length); }, 0);
  }
  function ensure(r, c) {
    while (data.length < r) data.push([]);
    while (data[r - 1].length < c) data[r - 1].push('');
  }
  return {
    name: name,
    data: data,
    getLastRow: function () { return data.length; },
    getLastColumn: function () { return width(); },
    getDataRange: function () { return this.getRange(1, 1, Math.max(data.length, 1), Math.max(width(), 1)); },
    getRange: function (r, c, nr, nc) {
      nr = nr || 1;
      nc = nc || 1;
      return {
        getValues: function () {
          var out = [], i, j;
          for (i = 0; i < nr; i++) {
            var row = [];
            for (j = 0; j < nc; j++) row.push(((data[r - 1 + i] || [])[c - 1 + j]) == null ? '' : data[r - 1 + i][c - 1 + j]);
            out.push(row);
          }
          return out;
        },
        getDisplayValues: function () { return this.getValues().map(function (row) { return row.map(function (v) { return String(v == null ? '' : v); }); }); },
        setValues: function (vals) {
          var i, j;
          for (i = 0; i < vals.length; i++) {
            for (j = 0; j < vals[i].length; j++) {
              ensure(r + i, c + j);
              data[r - 1 + i][c - 1 + j] = vals[i][j];
            }
          }
          return this;
        },
        setFontWeight: function () { return this; },
        clearContent: function () {
          var i, j;
          for (i = 0; i < nr; i++) {
            for (j = 0; j < nc; j++) {
              if (data[r - 1 + i]) data[r - 1 + i][c - 1 + j] = '';
            }
          }
        }
      };
    },
    appendRow: function (row) { data.push(row.slice()); }
  };
}

var HOURS_HEADERS = ['Email', 'Emp ID', 'Name', 'NGTeco Person ID', 'Role', 'Salt', 'Password Hash', 'Iterations', 'Created', 'Last Login', 'Failed Attempts', 'Locked Until', 'Reset Hash', 'Reset Expires', 'Reset Attempts', 'Reset Sent At', 'Reset Send Count', 'Reset Window Start'];
var PORTAL_HEADERS = ['Email', 'Emp ID', 'Name', 'Salt', 'Password Hash', 'Failed', 'Locked Until', 'Created'];

function hoursRecord(password, iterations) {
  var salt = crypto.randomBytes(16);
  var hash = crypto.pbkdf2Sync(password, salt, iterations || 10000, 32, 'sha256');
  return { salt: salt.toString('base64'), hash: hash.toString('base64'), iterations: iterations || 10000 };
}

function loadApi(state) {
  var gs = fs.readFileSync(path.join(__dirname, 'PortalApi.gs'), 'utf8');
  var props = {};
  var context = {
    console: { log: function () {}, error: function () {} },
    Date: Date,
    Math: Math,
    JSON: JSON,
    Utilities: {
      Charset: { UTF_8: 'UTF_8' },
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      getUuid: function () { return crypto.randomUUID(); },
      newBlob: function (text) {
        return { getBytes: function () { return signed(Buffer.from(String(text), 'utf8')); } };
      },
      computeDigest: function (alg, text) {
        return signed(crypto.createHash('sha256').update(String(text), 'utf8').digest());
      },
      computeHmacSha256Signature: function (value, key) {
        return signed(crypto.createHmac('sha256', asBytes(key)).update(asBytes(value)).digest());
      },
      base64Encode: function (bytes) { return unsignedBuf(bytes).toString('base64'); },
      base64Decode: function (text) { return signed(Buffer.from(String(text), 'base64')); },
      formatDate: function () { return '2026-12-31T08:00'; }
    },
    SpreadsheetApp: {
      openById: function (id) {
        var book = state.books[id];
        if (!book) throw new Error('missing sheet');
        return {
          getSheetByName: function (name) { return book[name] || null; },
          insertSheet: function (name) {
            book[name] = makeSheet(name, [[]]);
            return book[name];
          }
        };
      }
    },
    PropertiesService: {
      getScriptProperties: function () {
        return {
          getProperty: function (k) { return props[k] || null; },
          setProperty: function (k, v) { props[k] = String(v); },
          deleteProperty: function (k) { delete props[k]; }
        };
      }
    },
    MailApp: {
      sendEmail: function (to, subject, body) {
        state.mail.push({ to: to, subject: subject, body: body });
      }
    },
    LockService: {
      getScriptLock: function () {
        return { waitLock: function () {}, releaseLock: function () {} };
      }
    }
  };
  vm.createContext(context);
  vm.runInContext(gs, context);
  context.publicBundle_ = function (person, token) {
    return { ok: true, token: token || 'token', user: { email: person.email, name: person.name, empId: person.empId, role: person.role } };
  };
  return context;
}

function hexOfBytes(api, bytes) {
  return unsignedBuf(bytes).toString('hex');
}

var EMPLOYEE_ID = '10hCNWA-4w5rOBXqOB8X9iZ__ZqaL3_mhm8lfF8SIYqQ';
var ATTENDANCE_ID = '1a3qZ7t5muaqRE9oOYxQT9QDYRMM29mZtDWd-6PWJXHs';
var CASHIER_ID = '1K1bADx_bBnS2_Rfe8keggyUvmtMNxti1NXcagGuLJ3U';

function freshState() {
  var latrice = hoursRecord('hours-pass-1');
  var state = {
    mail: [],
    books: {},
    latrice: latrice
  };
  state.books[EMPLOYEE_ID] = {
    'Employee Roster': makeSheet('Employee Roster', [
      ['Employee ID', 'Full Name', 'Email', 'Role', 'Status'],
      ['EMP-1010', 'Latrice Boykin', 'triceboykin85@gmail.com', 'Cashier', 'Active'],
      ['EMP-1007', 'Natalie Chapman', 'mrscrowellnatalie@gmail.com', 'Cashier', 'Active'],
      ['EMP-1020', 'Varun Shah', 'varun.shah@gmail.com', 'Owner', 'Active'],
      ['EMP-1099', 'New Hire', 'newhire@example.com', 'Cashier', 'Active']
    ])
  };
  state.books[ATTENDANCE_ID] = {
    Users: makeSheet('Users', [
      HOURS_HEADERS,
      ['triceboykin85@gmail.com', 'EMP-1010', 'Latrice', '1', 'employee', latrice.salt, latrice.hash, 10000, '2026-11-29T05:38:08.815Z', '', 0, '', '', '', 0, '', 0, '']
    ]),
    Employees: makeSheet('Employees', [
      ['Emp ID', 'Name', 'Store', 'NGTeco Person ID', 'Email', 'Status', 'Full Name'],
      ['EMP-1010', 'Latrice', 'Outrun', '1', 'triceboykin85@gmail.com', 'Active', 'Latrice Boykin'],
      ['EMP-1007', 'Natilie', 'Outrun', '6', 'mrscrowellnatalie@gmail.com', 'Active', 'Natalie Chapman']
    ])
  };
  var portalSalt = 'portal-fallback-salt';
  var portalHash = crypto.createHash('sha256').update(portalSalt + ':' + 'portal-pass-1', 'utf8').digest('hex');
  state.portalHash = portalHash;
  state.books[CASHIER_ID] = {
    Portal_Users: makeSheet('Portal_Users', [
      PORTAL_HEADERS,
      ["'mrscrowellnatalie@gmail.com", "'EMP-1007", "'Natalie Chapman", "'" + portalSalt, "'" + portalHash, 0, '', '2026-12-01T00:00:00.000Z']
    ]),
    Portal_Sessions: makeSheet('Portal_Sessions', [['Token Hash', 'Email', 'Expires']])
  };
  return state;
}

var api = loadApi(freshState());

assert.strictEqual(hexOfBytes(api, api.pbkdf2Sha256_('password', api.utf8Bytes_('salt'), 1, 32)), '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b');
assert.strictEqual(hexOfBytes(api, api.pbkdf2Sha256_('password', api.utf8Bytes_('salt'), 2, 32)), 'ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43');
assert.strictEqual(hexOfBytes(api, api.pbkdf2Sha256_('password', api.utf8Bytes_('salt'), 4096, 32)), 'c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a');
assert.strictEqual(
  hexOfBytes(api, api.pbkdf2Sha256_('passwordPASSWORDpassword', api.utf8Bytes_('saltSALTsaltSALTsaltSALTsaltSALTsalt'), 4096, 32)),
  '348c89dbcbd32b2f32d814b8116e84cf2b17347ebc1800181c4e2a1fb8dd53e1'
);

var hoursStyle = hoursRecord('shared-secret', 10000);
assert.strictEqual(api.hoursPasswordMatches_('shared-secret', hoursStyle.salt, hoursStyle.hash, 10000), true);
assert.strictEqual(api.hoursPasswordMatches_('wrong-secret', hoursStyle.salt, hoursStyle.hash, 10000), false);
var portalMade = api.hoursNewPasswordRecord_('portal-made');
var hoursVerify = crypto.pbkdf2Sync('portal-made', Buffer.from(portalMade.salt, 'base64'), portalMade.iterations, 32, 'sha256').toString('base64');
assert.strictEqual(hoursVerify, portalMade.hash);
assert.strictEqual(api.hoursPasswordMatches_('portal-made', portalMade.salt, portalMade.hash, portalMade.iterations), true);
assert.strictEqual(api.emailKey('  Latrice.Boykin@Gmail.com '), 'latrice.boykin@gmail.com');
assert.strictEqual(api.sameBytes_([1, -1], [1, -1]), true);
assert.strictEqual(api.sameBytes_([1, -1], [1, -2]), false);

var state = freshState();
api = loadApi(state);

var lookupHours = api.lookup_('  TriceBoykin85@gmail.com ');
assert.strictEqual(lookupHours.found, true);
assert.strictEqual(lookupHours.hasPassword, true);

var lookupPortal = api.lookup_('mrscrowellnatalie@gmail.com');
assert.strictEqual(lookupPortal.hasPassword, true);

var lookupNew = api.lookup_('newhire@example.com');
assert.strictEqual(lookupNew.hasPassword, false);

var bad = api.login_('triceboykin85@gmail.com', 'nope-nope');
assert.strictEqual(bad.ok, false);
assert.strictEqual(bad.error, 'That password does not match. Try again.');
assert.strictEqual(state.books[ATTENDANCE_ID].Users.data[1][10], 1);

var good = api.login_('  TRICEBOYKIN85@gmail.com ', 'hours-pass-1');
assert.strictEqual(good.ok, true, good.error);
assert.strictEqual(good.user.email, 'triceboykin85@gmail.com');
assert.strictEqual(state.books[CASHIER_ID].Portal_Users.data.length, 2);
assert.strictEqual(state.books[ATTENDANCE_ID].Users.data[1][10], 0);

var migrated = api.login_('mrscrowellnatalie@gmail.com', 'portal-pass-1');
assert.strictEqual(migrated.ok, true, migrated.error);
var natalie = state.books[ATTENDANCE_ID].Users.data.filter(function (row) { return String(row[0]).toLowerCase() === 'mrscrowellnatalie@gmail.com'; })[0];
assert.ok(natalie);
assert.strictEqual(api.hoursPasswordMatches_('portal-pass-1', natalie[5], natalie[6], natalie[7]), true);
assert.strictEqual(crypto.pbkdf2Sync('portal-pass-1', Buffer.from(natalie[5], 'base64'), Number(natalie[7]), 32, 'sha256').toString('base64'), natalie[6]);
assert.strictEqual(state.books[CASHIER_ID].Portal_Users.data[1][4], "'" + state.portalHash);

var created = api.register_('newhire@example.com', 'brand-new-1');
assert.strictEqual(created.ok, true, created.error);
var newRow = state.books[ATTENDANCE_ID].Users.data.filter(function (row) { return row[0] === 'newhire@example.com'; })[0];
assert.ok(newRow);
assert.strictEqual(api.hoursPasswordMatches_('brand-new-1', newRow[5], newRow[6], newRow[7]), true);
assert.strictEqual(crypto.pbkdf2Sync('brand-new-1', Buffer.from(newRow[5], 'base64'), Number(newRow[7]), 32, 'sha256').toString('base64'), newRow[6]);

var again = api.register_('triceboykin85@gmail.com', 'another-pass');
assert.strictEqual(again.ok, false);

var forgot = api.forgotPassword_('triceboykin85@gmail.com');
assert.strictEqual(forgot.ok, true, forgot.error);
assert.strictEqual(state.mail.length, 1);
assert.strictEqual(state.mail[0].subject, 'Your Varsa Hours reset code');
var codeMatch = state.mail[0].body.match(/[A-Z0-9]{4}-[A-Z0-9]{4}/);
assert.ok(codeMatch);
var reset = api.resetPasswordWithCode_('triceboykin85@gmail.com', codeMatch[0], 'reset-pass-1');
assert.strictEqual(reset.ok, true, reset.error);
var after = api.hoursUserByEmail_('triceboykin85@gmail.com');
assert.strictEqual(api.hoursPasswordMatches_('reset-pass-1', after.salt, after.hash, after.iterations), true);
assert.strictEqual(api.login_('triceboykin85@gmail.com', 'hours-pass-1').ok, false);
assert.strictEqual(api.login_('triceboykin85@gmail.com', 'reset-pass-1').ok, true);

var lockedState = freshState();
var lockedApi = loadApi(lockedState);
var i;
for (i = 0; i < 8; i++) lockedApi.login_('triceboykin85@gmail.com', 'bad-password');
var locked = lockedApi.login_('triceboykin85@gmail.com', 'hours-pass-1');
assert.strictEqual(locked.ok, false);
assert.ok(/Too many tries/.test(locked.error));

var gs = fs.readFileSync(path.join(__dirname, 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf('PORTAL_API_VERSION = 11') >= 0);
assert.strictEqual(gs.indexOf('writeUsers_(') , gs.lastIndexOf('writeUsers_('));
assert.ok(gs.indexOf('function writeUsers_') >= 0);
assert.strictEqual(/console\.log\([^)]*password/i.test(gs), false);

console.log('portal/hours-auth.test.js ok');
