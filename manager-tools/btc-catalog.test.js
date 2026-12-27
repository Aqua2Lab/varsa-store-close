/* BTC catalog data, barcodes, and Manager Tools wiring. Run: node manager-tools/btc-catalog.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var barcode = require('./btc-barcode.js');

var root = path.join(__dirname, '..');
var catalog = JSON.parse(fs.readFileSync(path.join(__dirname, 'btc-catalog.json'), 'utf8'));
var html = fs.readFileSync(path.join(__dirname, 'btc-catalog.html'), 'utf8');
var js = fs.readFileSync(path.join(__dirname, 'btc-catalog.js'), 'utf8');
var index = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
var tools = fs.readFileSync(path.join(root, 'home-tools.js'), 'utf8');
var gs = fs.readFileSync(path.join(root, 'portal', 'PortalApi.gs'), 'utf8');

assert.strictEqual(catalog.item_count, 5565);
assert.strictEqual(catalog.items.length, 5565);
assert.strictEqual(catalog.photo_count, 5091);
assert.strictEqual(catalog.pdf_pages, 200);
assert.strictEqual(catalog.departments.length, 15);
assert.strictEqual(catalog.departments[catalog.departments.length - 1], 'Discontinued Items');
assert.strictEqual(new Set(catalog.items.map(function (it) { return it.c; })).size, 177);
assert.ok(catalog.items.every(function (it) { return it.d && it.c && it.s && it.n; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'BAKING & COOKING NEEDS'; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'AUTOMOTIVE OIL & LUBRICANTS'; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'BABY PRODUCTS & DIAPERS'; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'BAGS--PAPER & PLASTIC'; }));
assert.ok(catalog.items.filter(function (it) { return it.c === 'BATTERIES - ELECTRICAL'; }).every(function (it) {
  return it.d === 'General Merchandise & Novelty';
}));
assert.ok(catalog.items.filter(function (it) { return it.c === 'SCHOOL & OFFICE SUPPLIES'; }).every(function (it) {
  return it.d === 'Store Supplies';
}));
assert.strictEqual(catalog.items.filter(function (it) { return it.c === 'R.J. REYNOLDS #2'; }).length, 0);
assert.strictEqual(catalog.items.filter(function (it) { return it.d === 'Discontinued Items'; }).length, 511);
assert.strictEqual(catalog.items[catalog.items.length - 1].d, 'Discontinued Items');
assert.strictEqual(catalog.promo_count, 24);
assert.ok(catalog.items.filter(function (it) { return it.promo; }).every(function (it) {
  return it.d === 'Cigarettes' || it.d === 'Discontinued Items';
}));
assert.deepStrictEqual(catalog.category_fixes, {});
assert.strictEqual(catalog.items.filter(function (it) { return it.img; }).length, 5091);
assert.ok(catalog.items.filter(function (it) { return it.img; }).every(function (it) {
  return /^https:\/\//.test(it.img);
}));

var kinds = {};
catalog.items.forEach(function (it) {
  kinds[it.bk] = (kinds[it.bk] || 0) + 1;
  assert.ok(it.bk && it.bc, it.s);
  var svg = barcode.svgFor(it.u, it.s, { kind: it.bk, code: it.bc, fallback: it.sf });
  assert.ok(svg.indexOf('<svg') === 0);
  assert.ok(svg.indexOf(it.bc) >= 0);
});
assert.strictEqual(kinds.UPCA, 4258);
assert.strictEqual(kinds.ITF14, 1151);
assert.strictEqual(kinds.EAN13, 42);
assert.strictEqual(kinds.CODE128, 114);

assert.strictEqual(barcode.classify('704982311054', '708735').kind, 'UPCA');
assert.strictEqual(barcode.classify('00854797003009', '827402').kind, 'ITF14');
assert.ok(barcode.svgFor('', '803452').indexOf('803452') >= 0);

assert.ok(html.indexOf('Download Printable A4 PDF') >= 0);
assert.ok(html.indexOf('Download Offline E-Book') >= 0);
assert.ok(html.indexOf('Sync from ZiiZii') >= 0);
assert.ok(html.indexOf('Import ZiiZii JSON') >= 0);
assert.ok(html.indexOf('BTC_ZiiZii_Full_Catalog_A4.pdf') >= 0);
assert.ok(js.indexOf('ArrowRight') >= 0);
assert.ok(js.indexOf('touchstart') >= 0);
assert.ok(js.indexOf('btcCatalogStatus') >= 0);
assert.ok(index.indexOf('BTC Catalog') >= 0);
assert.ok(tools.indexOf('btc-catalog') >= 0);
assert.ok(gs.indexOf('BTC_SYNC_WEBHOOK_URL') >= 0);
assert.ok(gs.indexOf("Authorization': 'Bearer ' + secret") >= 0);
assert.ok(gs.indexOf('X-Hub-Signature-256') >= 0);
assert.ok(fs.existsSync(path.join(__dirname, 'BTC_ZiiZii_Full_Catalog_A4.pdf')));
assert.ok(fs.statSync(path.join(__dirname, 'BTC_ZiiZii_Full_Catalog_A4.pdf')).size > 1000000);
assert.ok(fs.statSync(path.join(__dirname, 'BTC_ZiiZii_Full_Catalog_A4.pdf')).size < 100 * 1024 * 1024);

global.window = { innerWidth: 1440 };
var ebook = require('./btc-catalog.js');
ebook.setCatalog(catalog);
var pages = ebook.paginate(catalog.items);
assert.ok(pages.length > 120 && pages.length < 500, 'expected dense A4-style pages, got ' + pages.length);
assert.ok(pages[1].cards.length >= 10, 'first catalog page should be dense');
assert.strictEqual(pages[1].cards[0].n, 'BEV SOL CANE SUGAR 3LB BAG');
assert.ok(pages[1].cards.some(function (it) { return it.c === 'BEV SOL-DISPENSER COFFEE/CAPPUCINO'; }));
assert.ok(pages[pages.length - 1].cards.some(function (it) { return it.d === 'Discontinued Items'; }));

console.log('btc-catalog.test.js ok');
