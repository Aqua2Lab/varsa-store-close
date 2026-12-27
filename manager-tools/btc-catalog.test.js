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

assert.strictEqual(catalog.item_count, 3534);
assert.strictEqual(catalog.items.length, 3534);
assert.strictEqual(catalog.departments.length, 15);
assert.strictEqual(new Set(catalog.items.map(function (it) { return it.c; })).size, 176);
assert.ok(catalog.items.every(function (it) { return it.d && it.c && it.s && it.n; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'BAKING & COOKING NEEDS'; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'AUTOMOTIVE OIL & LUBRICANTS'; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'BABY PRODUCTS & DIAPERS'; }));
assert.ok(catalog.items.some(function (it) { return it.c === 'BAGS--PAPER & PLASTIC'; }));
assert.strictEqual(catalog.items.filter(function (it) { return it.c === 'BATTERIES - ELECTRICAL'; }).length, 0);
assert.strictEqual(catalog.promo_count, 20);
assert.ok(catalog.items.filter(function (it) { return it.promo; }).every(function (it) { return it.d === 'Cigarettes'; }));

function cmp(a, b) {
  var da = catalog.departments.indexOf(a.d), db = catalog.departments.indexOf(b.d);
  if (da !== db) return da - db;
  var keys = ['c', 'b', 'n', 's'];
  for (var i = 0; i < keys.length; i++) {
    if (a[keys[i]] < b[keys[i]]) return -1;
    if (a[keys[i]] > b[keys[i]]) return 1;
  }
  return 0;
}
for (var i = 1; i < catalog.items.length; i++) {
  assert.ok(cmp(catalog.items[i - 1], catalog.items[i]) <= 0, catalog.items[i].s);
}

var kinds = {};
catalog.items.forEach(function (it) {
  kinds[it.bk] = (kinds[it.bk] || 0) + 1;
  var classified = barcode.classify(it.u, it.s);
  assert.strictEqual(classified.kind, it.bk, it.s);
  var svg = barcode.svgFor(it.u, it.s, classified);
  assert.ok(svg.indexOf('<svg') === 0);
  assert.ok(svg.indexOf(classified.code) >= 0);
});
assert.strictEqual(kinds.UPCA, 2650);
assert.strictEqual(kinds.ITF14, 810);
assert.strictEqual(kinds.EAN13, 27);
assert.strictEqual(kinds.CODE128, 47);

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
assert.ok(fs.existsSync(path.join(__dirname, 'BTC_ZiiZii_Full_Catalog_A4.pdf')));
assert.ok(fs.statSync(path.join(__dirname, 'BTC_ZiiZii_Full_Catalog_A4.pdf')).size > 1000000);
assert.ok(fs.statSync(path.join(__dirname, 'BTC_ZiiZii_Full_Catalog_A4.pdf')).size < 100 * 1024 * 1024);

global.window = { innerWidth: 1440 };
var ebook = require('./btc-catalog.js');
ebook.setCatalog(catalog);
var pages = ebook.paginate(catalog.items);
assert.ok(pages.length > 80 && pages.length < 250, 'expected dense A4-style pages, got ' + pages.length);
assert.ok(pages[1].cards.length >= 10, 'first catalog page should be dense');
assert.strictEqual(pages[1].cards[0].n, 'BEV SOL CANE SUGAR 3LB BAG');
assert.ok(pages[1].cards.some(function (it) { return it.c === 'BEV SOL-DISPENSER COFFEE/CAPPUCINO'; }));
assert.ok(pages[1].cards.some(function (it) { return it.c === 'BOTTLE DRINKS'; }));

console.log('btc-catalog.test.js ok');
