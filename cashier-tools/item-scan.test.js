/* Node checks for Item Not Scanning camera scan wiring.
   Run: node cashier-tools/item-scan.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var dir = __dirname;
var html = fs.readFileSync(path.join(dir, 'item_not_scanning.html'), 'utf8');
var issueHtml = fs.readFileSync(path.join(dir, 'product_issue.html'), 'utf8');
var scanJs = fs.readFileSync(path.join(dir, 'item-scan.js'), 'utf8');
var ScannerKit = require('./scanner.js');

assert.ok(html.indexOf('id="scanBarcode"') >= 0, 'scan button missing');
assert.ok(html.indexOf('Scan') >= 0);
assert.ok(html.indexOf('placeholder="Scan or type the barcode"') >= 0);
assert.ok(html.indexOf('name="upc"') >= 0);
assert.ok(html.indexOf('vendor/zxing-library-0.21.3.min.js') >= 0, 'ZXing 0.21.3 missing');
assert.ok(html.indexOf('src="scanner.js"') >= 0, 'counting-app scanner.js missing');
assert.ok(html.indexOf('src="item-scan.js"') >= 0);
assert.ok(html.indexOf('item-scan.css') >= 0);
assert.ok(fs.existsSync(path.join(dir, 'vendor', 'zxing-library-0.21.3.min.js')));
assert.ok(scanJs.indexOf('ScannerKit') >= 0);
assert.ok(scanJs.indexOf("['upc_e', 'upc_a', 'ean_13', 'ean_8']") >= 0);
assert.ok(scanJs.indexOf('createScanConfirmer(CONFIRM_FRAMES)') >= 0);
assert.ok(scanJs.indexOf('facingMode') >= 0);
assert.ok(scanJs.indexOf('navigator.vibrate') >= 0);
assert.ok(issueHtml.indexOf('src="scanner.js"') >= 0);

var upcA = ScannerKit.normalizeBarcode('028200009623', 'upc_a');
assert.ok(upcA && upcA.code === '028200009623');
var upcE = ScannerKit.expandUpcE('02896223');
assert.ok(upcE && upcE.valid && upcE.upca === '028200009623');
var fromCam = ScannerKit.normalizeBarcode('02896223', 'upc_e');
assert.ok(fromCam && fromCam.code === '028200009623' && fromCam.format === 'UPC_E');
assert.strictEqual(ScannerKit.normalizeBarcode('ABC-128', 'code_128'), null);

var confirmer = ScannerKit.createScanConfirmer(3);
assert.strictEqual(confirmer.push({ raw: '028200009623', format: 'upc_a' }), null);
assert.strictEqual(confirmer.push({ raw: '028200009623', format: 'upc_a' }), null);
var locked = confirmer.push({ raw: '028200009623', format: 'upc_a' });
assert.ok(locked && locked.code === '028200009623');

var zxingSrc = fs.readFileSync(path.join(dir, 'vendor', 'zxing-library-0.21.3.min.js'), 'utf8');
assert.ok(zxingSrc.indexOf('MultiFormatReader') >= 0, 'vendored ZXing is missing MultiFormatReader');
assert.ok(zxingSrc.indexOf('ZXing') >= 0, 'vendored ZXing is missing the ZXing global');

console.log('item-scan.test.js ok');
