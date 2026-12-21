/* Pay stub matching and download isolation. Run: node documents/documents.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var M = require('./match.js');
var D = require('./documents.js');

var miracle = { name: 'Miracle McRae', empId: 'EMP-1002' };
var felicity = { name: 'Felicity Moore', empId: 'EMP-1003' };
var nicole = { name: 'Nicole McCall', empId: 'EMP-1008' };
var nicoleA = { name: 'Nicole Anderson', empId: 'EMP-1009' };

assert.deepStrictEqual(M.nameParts('Miracle McRae'), { first: 'miracle', last: 'mcrae' });
assert.strictEqual(M.paystubMatches('McRae_Miracle_December_Week7.pdf', miracle.name), true);
assert.strictEqual(M.paystubMatches('2026-12-07_to_2026-12-13_Paystub_McRae_Miracle.pdf', miracle.name), true);
assert.strictEqual(M.paystubMatches('Moore_Felicity_December_Week7.pdf', miracle.name), false);
assert.strictEqual(M.paystubMatches('McRae_Miracle_December_Week7.pdf', felicity.name), false);
assert.strictEqual(M.paystubMatches('McCall_Nicole_December_Week7.pdf', nicole.name), true);
assert.strictEqual(M.paystubMatches('McCall_Nicole_December_Week7.pdf', nicoleA.name), false);
assert.strictEqual(M.paystubMatches('Anderson_Nicole_December_Week7.pdf', nicole.name), false);
assert.strictEqual(M.paystubMatches('McRaeMiracle.pdf', miracle.name), false);
assert.strictEqual(M.paystubMatches('Miracle.pdf', miracle.name), false);
assert.strictEqual(M.paystubMatches('Rae_Miracle_December_Week7.pdf', miracle.name), false);
assert.strictEqual(M.folderMatchesEmployee('Miracle McRae', miracle), true);
assert.strictEqual(M.folderMatchesEmployee('Felicity Moore', miracle), false);
assert.strictEqual(M.folderMatchesEmployee('McRae', miracle), false);

var period = M.paystubPeriod('McRae_Miracle_December_Week7.pdf', 'Week 2026-12-07 to 2026-12-13 (Paid 2026-12-13)');
assert.strictEqual(period.end, '2026-12-13');
assert.ok(period.label.indexOf('2026-12-07 to 2026-12-13') >= 0);

var miracleFiles = [
  { id: 'file-a', fileName: 'McRae_Miracle_December_Week7.pdf' }
];
var felicityFiles = [
  { id: 'file-b', fileName: 'Moore_Felicity_December_Week7.pdf' }
];
assert.strictEqual(M.canDownload(miracleFiles, 'file-a').ok, true);
assert.strictEqual(M.canDownload(miracleFiles, 'file-b').ok, false);
assert.strictEqual(M.canDownload(miracleFiles, 'file-b').code, 403);
assert.strictEqual(M.canDownload(felicityFiles, 'file-a').unauthorized, true);
assert.strictEqual(M.canDownload(miracleFiles, 'file-a', 11 * 1024 * 1024).ok, false);

var sorted = M.sortNewest([
  { fileName: 'old.pdf', end: '2026-11-15' },
  { fileName: 'new.pdf', end: '2026-12-13' }
]);
assert.strictEqual(sorted[0].fileName, 'new.pdf');

assert.strictEqual(D.isSetupError({ ok: false, error: 'Unknown action.' }), true);
assert.strictEqual(D.SETUP_MSG, 'Documents are being set up — check back shortly.');

var gs = fs.readFileSync(path.join(__dirname, '..', 'portal', 'PortalApi.gs'), 'utf8');
assert.ok(gs.indexOf("action === 'listMyDocuments'") >= 0);
assert.ok(gs.indexOf("action === 'downloadMyDocument'") >= 0);
assert.ok(gs.indexOf('1pyDqCV6ZeJXVn-OyqU8AR32jAuImqyDe') >= 0);
assert.ok(gs.indexOf('requireUser_') >= 0);
assert.ok(gs.indexOf('listMyDocuments_') >= 0);
assert.ok(gs.indexOf('downloadMyDocument_') >= 0);
assert.ok(gs.indexOf('allowedDocs_') >= 0);
assert.strictEqual(/payload\.email/.test(gs.slice(gs.indexOf('function listMyDocuments_'), gs.indexOf('function downloadMyDocument_'))), false);
assert.ok(gs.indexOf('canDownload_') >= 0);

console.log('documents.test.js ok');
