/* Pay stubs and personal documents for every employee. Run: node documents/allowed-docs.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

// Minimal in-memory DriveApp.
var seq = 0;
function file(name) { seq++; return { name: name, id: 'file-' + seq, getName: function () { return name; }, getId: function () { return this.id; }, getMimeType: function () { return 'application/pdf'; }, getSize: function () { return 1000; } }; }
function folder(id, name, files, folders) { return { id: id, name: name, files: files || [], folders: folders || [] }; }
function iter(list) { var i = 0; return { hasNext: function () { return i < list.length; }, next: function () { return list[i++]; } }; }

var weeks = [
  ['Week 2026-11-09 to 2026-11-15 (Paid 2026-11-15)', ['Boykin_Latrice_November_Week3.pdf', 'McRae_Miracle_November_Week3.pdf', 'Moore_Felicity_November_Week3.pdf', 'Williams_Sabrina_November_Week3.pdf']],
  ['Week 2026-11-16 to 2026-11-22 (Paid 2026-11-22)', ['Anderson_Niccole_November_Week4.pdf', 'Boykin_Latrice_November_Week4.pdf', 'Chapman_Natalie_November_Week4.pdf', 'Cowan_Jonathan_November_Week3-4.pdf', 'McCall_Nicole_November_Week4.pdf', 'McRae_Miracle_November_Week4.pdf', 'Moore_Felicity_November_Week4.pdf', 'Robinson_Porshia_November_Week4.pdf', 'Watkins_Allison_November_Week4.pdf', 'Welch_Terrina_November_Week4.pdf', 'Williams_Sabrina_November_Week4.pdf', 'Woods_Freda_November_Week4.pdf']],
  ['Week 2026-11-23 to 2026-11-29 (Paid 2026-11-29)', ['Anderson_Niccole_November_Week5.pdf', 'Boykin_Latrice_November_Week5.pdf', 'Chapman_Natalie_November_Week5.pdf', 'Evans_Letavia_November_Week5.pdf', 'McCall_Nicole_November_Week5.pdf', 'McRae_Miracle_November_Week5.pdf', 'Moore_Felicity_November_Week5.pdf', 'Robinson_Porshia_November_Week5.pdf', 'Watkins_Allison_November_Week5.pdf', 'Williams_Sabrina_November_Week5.pdf', 'Woods_Freda_November_Week5.pdf']],
  ['Week 2026-11-30 to 2026-12-06 (Paid 2026-12-06)', ['Anderson_Niccole_December_Week6.pdf', 'Boykin_Latrice_December_Week6.pdf', 'Chapman_Natalie_December_Week6.pdf', 'Evans_Letavia_December_Week6.pdf', 'McCall_Nicole_December_Week6.pdf', 'McRae_Miracle_December_Week6.pdf', 'Moore_Felicity_December_Week6.pdf', 'Robinson_Porshia_December_Week6.pdf', 'Watkins_Allison_December_Week6.pdf', 'Williams_Sabrina_December_Week6.pdf', 'Woods_Freda_December_Week6.pdf']],
  ['Week 2026-12-07 to 2026-12-13 (Paid 2026-12-13)', ['Anderson_Niccole_December_Week7.pdf', 'Boykin_Latrice_December_Week7.pdf', 'Chapman_Natalie_December_Week7.pdf', 'Evans_Letavia_December_Week7.pdf', 'McCall_Nicole_December_Week7.pdf', 'McRae_Miracle_December_Week7.pdf', 'Moore_Felicity_December_Week7.pdf', 'Robinson_Porshia_December_Week7.pdf', 'Watkins_Allison_December_Week7.pdf', 'Williams_Sabrina_December_Week7.pdf']],
  ['Week 2026-12-14 to 2026-12-20 (Paid 2026-12-20)', ['Anderson_Niccole_December_Week8.pdf', 'Boykin_Latrice_December_Week8.pdf', 'Chapman_Natalie_December_Week8.pdf', 'Evans_Letavia_December_Week8.pdf', 'McCall_Nicole_December_Week8.pdf', 'McRae_Miracle_December_Week8.pdf', 'Moore_Felicity_December_Week8.pdf', 'Robinson_Porshia_December_Week8.pdf', 'Watkins_Allison_December_Week8.pdf', 'Williams_Sabrina_December_Week8.pdf']]
];
var i9Names = ['Anderson_Niccole', 'Boykin_Latrice', 'Chapman_Natalie', 'Cowan_Jonathan', 'Evans_Letavia', 'McCall_Nicole', 'McRae_Miracle', 'Moore_Felicity', 'Robinson_Porshia', 'Shah_Sanchari', 'Shah_Varun', 'Watkins_Allison', 'Williams_Sabrina'];

var folders = {};
folders['1pyDqCV6ZeJXVn-OyqU8AR32jAuImqyDe'] = folder('stubs', 'Pay Stubs', [], weeks.map(function (w, i) { return folder('w' + i, w[0], w[1].map(file), []); }));
folders['wrong-folder'] = folder('wrong', 'Something Else', [file('notes.pdf')], []);
var i9Blank = folder('i9blank', 'Blank – to complete', i9Names.map(function (n) { return file('I-9_' + n + '.pdf'); }), []);
folders['1c5uoI-eNCCd_B35GXzokGcFn6x3inxeI'] = i9Blank;
var i9Forms = folder('i9forms', 'I-9 Forms', [file('Form_I-9_blank_official_uscis.pdf'), file('Form_I-9_Instructions_uscis.pdf')], [i9Blank]);
folders['1bzF9UINBxpwBctHL-BEPOBFBC67lYxPl'] = folder('hr', '06 Hiring & HR', [
  file('Cashier_Offer_Letters_Batch3.pdf'), file('Cheyenne_Williams_Offer_Letter.pdf'), file('Freda_Woods_Offer_Letter.pdf'),
  file('December_2026_Roster.pdf'), file('Varsa Schedule Adherence Report – Dec 10, 2026')
], [i9Forms]);
folders['1Pj0sQJfl1fAHEbLBIGrZTWUbZEV7YBbZ'] = folder('onb', 'Varsa Group Onboarding', [], [
  folder('t1', '2026-11-20 ONLY TEST 2cf384ee', [file('listB-front.jpg')], []),
  folder('t2', '2026-11-20 ONLY TEST eb423098', [], []),
  folder('c1', '2026-12-24 Rich Calvin 0bddc5a9', [file('Calvin_Rich_W-4_2026_and_2027_Signed.pdf'), file('listB-back.jpg'), file('listB-front.jpg'), file('listC-front.jpg')], [])
]);

var props = {};
var context = {
  console: console,
  PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return props[k] || null; } }; } },
  DriveApp: {
    getFolderById: function (id) {
      var f = folders[id];
      if (!f) throw new Error('No item with the given ID could be found.');
      return wrap(f);
    }
  }
};
function wrap(f) {
  return {
    getName: function () { return f.name; },
    getId: function () { return f.id; },
    getFiles: function () { return iter(f.files); },
    getFolders: function () { return iter(f.folders.map(wrap)); }
  };
}
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'portal', 'PortalApi.gs'), 'utf8'), context);

var roster = [
  ['EMP-1020', 'Varun Shah'], ['EMP-1021', 'Sanchari Shah'], ['EMP-1002', 'Felicity Moore'], ['EMP-1003', 'Porshia Robinson'],
  ['EMP-1005', 'Miracle McRae'], ['EMP-1006', 'Allison Watkins'], ['EMP-1007', 'Natalie Chapman'], ['EMP-1008', 'Nicole McCall'],
  ['EMP-1009', 'Niccole Anderson'], ['EMP-1010', 'Latrice Boykin'], ['EMP-1019', 'Letavia Evans'], ['EMP-1022', 'Calvin Rich'],
  ['EMP-TEST1', 'Test Cashier']
];
var expectedStubs = { 'Varun Shah': 0, 'Sanchari Shah': 0, 'Felicity Moore': 6, 'Porshia Robinson': 5, 'Miracle McRae': 6, 'Allison Watkins': 5, 'Natalie Chapman': 5, 'Nicole McCall': 5, 'Niccole Anderson': 5, 'Latrice Boykin': 6, 'Letavia Evans': 4, 'Calvin Rich': 0, 'Test Cashier': 0 };
var expectedDocs = { 'Varun Shah': 1, 'Sanchari Shah': 1, 'Felicity Moore': 1, 'Porshia Robinson': 1, 'Miracle McRae': 1, 'Allison Watkins': 1, 'Natalie Chapman': 1, 'Nicole McCall': 1, 'Niccole Anderson': 1, 'Latrice Boykin': 1, 'Letavia Evans': 1, 'Calvin Rich': 4, 'Test Cashier': 0 };

var allNames = {};
roster.forEach(function (r) {
  var user = { empId: r[0], name: r[1] };
  var res = context.listMyDocuments_(user);
  var stubNames = res.payStubs.map(function (d) { return d.fileName; });
  var docNames = res.documents.map(function (d) { return d.fileName; });
  stubNames.concat(docNames).forEach(function (n) { allNames[n] = (allNames[n] || []).concat([r[1]]); });
  assert.strictEqual(res.payStubs.length, expectedStubs[r[1]], r[1] + ' stubs: ' + stubNames.join(', '));
  assert.strictEqual(res.documents.length, expectedDocs[r[1]], r[1] + ' docs: ' + docNames.join(', '));
  console.log(r[1] + ' | stubs ' + res.payStubs.length + ' | docs ' + res.documents.length + ' | ' + docNames.join(', '));
});

// Nobody sees another person's file.
var natalie = context.listMyDocuments_({ empId: 'EMP-1007', name: 'Natalie Chapman' });
assert.strictEqual(JSON.stringify(natalie.documents.map(function (d) { return d.fileName; })), JSON.stringify(['I-9_Chapman_Natalie.pdf']));
assert.ok(natalie.payStubs.every(function (d) { return d.fileName.indexOf('Chapman_Natalie_') === 0; }));
assert.strictEqual(natalie.payStubs[0].fileName, 'Chapman_Natalie_December_Week8.pdf');
var nicole = context.listMyDocuments_({ empId: 'EMP-1008', name: 'Nicole McCall' });
assert.strictEqual(JSON.stringify(nicole.documents.map(function (d) { return d.fileName; })), JSON.stringify(['I-9_McCall_Nicole.pdf']));
var niccole = context.listMyDocuments_({ empId: 'EMP-1009', name: 'Niccole Anderson' });
assert.strictEqual(JSON.stringify(niccole.documents.map(function (d) { return d.fileName; })), JSON.stringify(['I-9_Anderson_Niccole.pdf']));
var calvin = context.listMyDocuments_({ empId: 'EMP-1022', name: 'Calvin Rich' });
assert.ok(calvin.documents.some(function (d) { return d.fileName === 'listB-front.jpg'; }));
// Test onboarding folders are not handed to "Test Cashier".
assert.strictEqual(context.listMyDocuments_({ empId: 'EMP-TEST1', name: 'Test Cashier' }).documents.length, 0);

// Download isolation: Natalie cannot open Miracle's stub or I-9.
var miracleStub = context.allowedDocs_({ empId: 'EMP-1005', name: 'Miracle McRae' }).payStubs[0];
assert.strictEqual(context.canDownload_(natalie.payStubs.concat(natalie.documents), miracleStub.id).code, 403);

// A wrong PAY_STUBS_FOLDER_ID script property falls back to the known Pay Stubs folder.
props.PAY_STUBS_FOLDER_ID = 'wrong-folder';
assert.strictEqual(context.listMyDocuments_({ empId: 'EMP-1007', name: 'Natalie Chapman' }).payStubs.length, 5);
props.PAY_STUBS_FOLDER_ID = 'missing-folder';
assert.strictEqual(context.listMyDocuments_({ empId: 'EMP-1007', name: 'Natalie Chapman' }).payStubs.length, 5);
delete props.PAY_STUBS_FOLDER_ID;

console.log('allowed-docs.test.js ok');
