/* Price-free cashier BTC catalog data, search, and barcodes.
   Run: node cashier-tools/btc-catalog.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var barcode = require('./btc-barcode.js');
var catalogApi = require('./btc-catalog.js');

var root = path.join(__dirname, '..');
var cashier = JSON.parse(fs.readFileSync(path.join(__dirname, 'btc-catalog.json'), 'utf8'));
var manager = JSON.parse(fs.readFileSync(path.join(root, 'manager-tools', 'btc-catalog.json'), 'utf8'));
var html = fs.readFileSync(path.join(__dirname, 'btc-catalog.html'), 'utf8');
var js = fs.readFileSync(path.join(__dirname, 'btc-catalog.js'), 'utf8');
var css = fs.readFileSync(path.join(__dirname, 'btc-catalog.css'), 'utf8');
var index = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
var tools = fs.readFileSync(path.join(root, 'home-tools.js'), 'utf8');
var links = fs.readFileSync(path.join(root, 'links.js'), 'utf8');
var blob = JSON.stringify(cashier);

assert.strictEqual(cashier.price_free, true);
assert.strictEqual(cashier.item_count, 5565);
assert.strictEqual(cashier.items.length, 5565);
assert.strictEqual(cashier.photo_count, 5091);
assert.strictEqual(cashier.active_count, 5054);
assert.strictEqual(cashier.discontinued_count, 511);
assert.strictEqual(cashier.departments[0], 'Beverages & Drinks');
assert.strictEqual(cashier.departments[cashier.departments.length - 1], 'Discontinued Items');
assert.ok(cashier.items.every(function (it) {
  return it.d && it.b && it.s && it.n && it.bk && it.bc;
}));
assert.ok(cashier.items.every(function (it) {
  return !('cost' in it) && !('srp' in it) && !('deal' in it) && !('uom' in it);
}));
assert.ok(blob.indexOf('"cost"') === -1);
assert.ok(blob.indexOf('"srp"') === -1);
assert.ok(blob.indexOf('"deal"') === -1);
assert.strictEqual(manager.items.some(function (it) { return !!it.cost; }), true);
assert.ok(fs.readFileSync(path.join(root, 'manager-tools', 'btc-catalog.html'), 'utf8').indexOf('BTC Catalog') >= 0);

var kinds = {};
cashier.items.forEach(function (it) {
  kinds[it.bk] = (kinds[it.bk] || 0) + 1;
  var svg = barcode.svgFor(it.u, it.s, { kind: it.bk, code: it.bc, fallback: it.sf });
  assert.ok(svg.indexOf('<svg') === 0, it.s);
  assert.ok(svg.indexOf('#000000') >= 0, it.s);
  assert.ok(svg.indexOf('#FFFFFF') >= 0, it.s);
  assert.ok(svg.indexOf(it.bc) >= 0, it.s);
  assert.ok(svg.indexOf('shape-rendering="crispEdges"') >= 0, it.s);
});
assert.strictEqual(kinds.UPCA, 4258);
assert.strictEqual(kinds.ITF14, 1151);
assert.strictEqual(kinds.EAN13, 42);
assert.strictEqual(kinds.CODE128, 114);
assert.strictEqual(barcode.classify('050000351800', '815738').kind, 'UPCA');
assert.strictEqual(barcode.classify('00854797003009', '827402').kind, 'ITF14');

catalogApi.setCatalog(cashier);
function names(query, opts) {
  return catalogApi.search(query, opts || {}).map(function (it) { return it.n; });
}
function hasName(query, expected, opts) {
  var hits = names(query, opts);
  assert.ok(hits.indexOf(expected) >= 0, query + ' missed ' + expected + ' in ' + hits.slice(0, 8).join(' | '));
}

hasName('malboro shorts menthol', 'MARLBORO 72 MENTH BLACK BOX');
hasName('marlboro menthol shorts', 'MARLBORO 72 MENTH GREEN BOX');
hasName('b&m wood tip', 'BLACK & MILD WOOD TIP');
hasName('newport 100', 'NEWPORT 100');
hasName('FAYGO 2 LITER COLA', 'FAYGO 2 LITER COLA');
hasName('827402', 'BEV SOL CANE SUGAR 3LB BAG');
assert.ok(catalogApi.search('newport 100').every(function (it) {
  return /NEWPORT/i.test(it.n + ' ' + it.b) && /100/.test(it.n + ' ' + it.s + ' ' + it.u);
}));

var marlboro = catalogApi.search('', { dept: 'Cigarettes', brand: 'MARLBORO' });
assert.strictEqual(marlboro.length, 61);
assert.ok(marlboro.every(function (it) { return it.b === 'MARLBORO' && it.d === 'Cigarettes'; }));
assert.ok(catalogApi.search('', {}).every(function (it) { return !it.disc; }));
assert.strictEqual(catalogApi.search('', {}).length, 5054);
assert.ok(catalogApi.search('', { showDisc: true }).some(function (it) { return it.disc; }));
assert.ok(catalogApi.brandsFor('Cigarettes').indexOf('MARLBORO') >= 0);
assert.ok(catalogApi.brandsFor('Cigars, Wraps & Smoking Accessories').indexOf('BLACK & MILD') >= 0);

assert.ok(html.indexOf('no prices') >= 0 || html.indexOf('BTC Catalog') >= 0);
assert.ok(html.indexOf('Scan Barcode') >= 0 || js.indexOf('Scan Barcode') >= 0);
assert.ok(js.indexOf('btc-catalog.json') >= 0);
assert.ok(css.indexOf('object-fit: contain') >= 0);
assert.ok(css.indexOf('#000000') >= 0 || js.indexOf('Scan Barcode') >= 0);
assert.ok(index.indexOf('../cashier-ops/') >= 0);
assert.ok(index.indexOf('location.replace') >= 0);
assert.ok(tools.indexOf('cashier-tools/btc-catalog.html') >= 0);
assert.ok(links.indexOf('cashier-tools/btc-catalog.html') >= 0);
assert.ok(html.indexOf('auth.js') === -1);
assert.ok(html.indexOf('Manager PIN') === -1);
assert.strictEqual(catalogApi.priceLeak('Cost $68.27 SRP'), true);
assert.strictEqual(catalogApi.priceLeak('MARLBORO 72 MENTH BLACK BOX'), false);

console.log('cashier-tools/btc-catalog.test.js ok');
