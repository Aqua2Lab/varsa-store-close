/* Browser checks for Item Not Scanning camera scan.
   Run: node cashier-tools/item-scan.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';
var shots = '/opt/cursor/artifacts';

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  if (/\.json$/.test(file)) return 'application/json; charset=utf-8';
  if (/\.txt$/.test(file)) return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}
function startServer() {
  var server = http.createServer(function (req, res) {
    var url = (req.url || '/').split('?')[0];
    if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    var rel = decodeURIComponent(url);
    if (rel.slice(-1) === '/') rel += 'index.html';
    var file = path.normalize(path.join(root, rel));
    if (file.indexOf(root) !== 0) { res.writeHead(403); res.end('no'); return; }
    fs.readFile(file, function (err, buf) {
      if (err) { res.writeHead(404); res.end('missing'); return; }
      res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
      res.end(buf);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, '127.0.0.1', function () { resolve(server); });
  });
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  if (!fs.existsSync(playwrightPath)) throw new Error('playwright-core missing at ' + playwrightPath);
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
  });
  var errors = [];
  var context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['camera']
  });
  var page = await context.newPage();
  page.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  await page.route('https://script.google.com/**', function (route) {
    var url = route.request().url();
    var m = /[?&]callback=([^&]+)/.exec(url);
    if (m) return route.fulfill({ status: 200, contentType: 'text/javascript', body: decodeURIComponent(m[1]) + '({"ok":true,"rows":[]})' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"rows":[]}' });
  });
  await page.goto(origin + '/cashier-tools/item_not_scanning.html?demo=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#docForm');
  await page.waitForSelector('#scanBarcode');

  assert.ok(await page.locator('#scanBarcode').isVisible());
  assert.ok((await page.locator('#scanBarcode').innerText()).indexOf('Scan') >= 0);
  assert.strictEqual(await page.locator('input[name=upc]').getAttribute('placeholder'), 'Scan or type the barcode');
  var loaded = await page.evaluate(function () {
    return {
      zxing: typeof ZXing !== 'undefined' && !!ZXing.MultiFormatReader,
      kit: !!(window.ScannerKit && ScannerKit.decodeScanImage && ScannerKit.createScanConfirmer),
      scan: !!(window.ITEM_SCAN && ITEM_SCAN.open),
      formats: window.ITEM_SCAN ? ITEM_SCAN.formats.join(',') : ''
    };
  });
  assert.ok(loaded.zxing, 'ZXing did not load');
  assert.ok(loaded.kit, 'ScannerKit did not load');
  assert.ok(loaded.scan, 'ITEM_SCAN did not load');
  assert.strictEqual(loaded.formats, 'upc_e,upc_a,ean_13,ean_8');

  await page.locator('input[name=upc]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, 'item_not_scanning_barcode_scan_button.png'), fullPage: false });

  await page.locator('input[name=upc]').fill('028200009623');
  assert.strictEqual(await page.locator('input[name=upc]').inputValue(), '028200009623');

  await page.click('#scanBarcode');
  await page.waitForSelector('#scanOverlay:not([hidden])');
  await page.waitForSelector('#scanCancel');
  assert.ok(await page.locator('#scanCancel').isVisible());
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shots, 'item_not_scanning_camera_overlay.png'), fullPage: false });
  await page.click('#scanCancel');
  await page.waitForFunction(function () {
    var el = document.getElementById('scanOverlay');
    return el && el.hidden;
  });
  assert.strictEqual(await page.locator('input[name=upc]').inputValue(), '028200009623');

  var denied = await browser.newContext({ viewport: { width: 390, height: 844 } });
  var deniedPage = await denied.newPage();
  deniedPage.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  await deniedPage.route('https://script.google.com/**', function (route) {
    var url = route.request().url();
    var m = /[?&]callback=([^&]+)/.exec(url);
    if (m) return route.fulfill({ status: 200, contentType: 'text/javascript', body: decodeURIComponent(m[1]) + '({"ok":true,"rows":[]})' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"rows":[]}' });
  });
  await deniedPage.addInitScript(function () {
    navigator.mediaDevices.getUserMedia = function () {
      return Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
    };
  });
  await deniedPage.goto(origin + '/cashier-tools/item_not_scanning.html?demo=1', { waitUntil: 'domcontentloaded' });
  await deniedPage.click('#scanBarcode');
  await deniedPage.waitForSelector('#scanOverlay:not([hidden])');
  await deniedPage.waitForFunction(function () {
    var t = (document.getElementById('scanStatus') || {}).textContent || '';
    return /type the barcode/i.test(t);
  });
  await deniedPage.click('#scanCancel');
  await deniedPage.locator('input[name=upc]').fill('012345678905');
  assert.strictEqual(await deniedPage.locator('input[name=upc]').inputValue(), '012345678905');
  await denied.close();

  await page.evaluate(function () {
    var input = document.querySelector('input[name=upc]');
    input.value = '';
    window.ITEM_SCAN.open();
  });
  await page.waitForSelector('#scanOverlay:not([hidden])');
  await page.evaluate(function () {
    var hit = ScannerKit.normalizeBarcode('02896223', 'upc_e');
    var input = document.querySelector('input[name=upc]');
    input.value = hit.upca || hit.code;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    window.ITEM_SCAN.close();
  });
  assert.strictEqual(await page.locator('input[name=upc]').inputValue(), '028200009623');

  assert.deepStrictEqual(errors, []);
  await browser.close();
  server.close();
  console.log('item-scan.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
