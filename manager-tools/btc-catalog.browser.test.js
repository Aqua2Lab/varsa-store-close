/* Browser checks for the BTC Catalog e-book. Run: node manager-tools/btc-catalog.browser.test.js */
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
  if (/\.pdf$/.test(file)) return 'application/pdf';
  if (/\.png$/.test(file)) return 'image/png';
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
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  var errors = [];

  var desktop = await browser.newContext({ viewport: { width: 1440, height: 980 } });
  var page = await desktop.newPage();
  page.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  await page.goto(origin + '/manager-tools/btc-catalog.html?demo=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.app.ready');
  await page.waitForSelector('.cover, .page');
  assert.ok((await page.locator('h1').textContent()).indexOf('BTC Catalog') >= 0);
  assert.ok((await page.locator('#syncMeta').textContent()).indexOf('5565') >= 0);
  assert.ok(await page.locator('#pdfBtn').count() === 1);
  assert.ok(await page.locator('#offlineBtn').count() === 1);
  assert.ok(await page.locator('#syncBtn').count() === 1);
  await page.screenshot({ path: path.join(shots, 'btc-catalog-cover-desktop.png'), fullPage: true });

  await page.click('#nextBtn');
  await page.waitForSelector('.card');
  assert.ok(await page.locator('.card').count() >= 5);
  assert.ok(await page.locator('.dept').count() >= 1);
  assert.ok(await page.locator('svg.bc').count() >= 5);
  var barcodeText = await page.locator('svg.bc text').first().textContent();
  assert.ok(/\d{6,}/.test(barcodeText || ''), barcodeText);
  await page.screenshot({ path: path.join(shots, 'btc-catalog-page-desktop.png'), fullPage: true });

  await page.fill('#search', 'FAYGO 2 LITER COLA');
  await page.waitForSelector('.hit');
  assert.ok((await page.locator('.hit').first().innerText()).indexOf('FAYGO 2 LITER COLA') >= 0);
  await page.screenshot({ path: path.join(shots, 'btc-catalog-search-desktop.png'), fullPage: true });
  await page.click('.hit');
  await page.waitForSelector('.card');

  await page.fill('#search', '');
  await page.selectOption('#deptFilter', 'Cigarettes');
  await page.waitForSelector('.card');
  await page.click('#nextBtn');
  var promoVisible = await page.locator('.promo').count();
  if (!promoVisible) {
    await page.fill('#search', 'MARL BLACK BX');
    await page.waitForSelector('.hit .promo');
  }
  await page.fill('#search', '');
  await page.selectOption('#deptFilter', '');

  await page.click('#syncBtn');
  await page.waitForSelector('#statusBox:not(.hidden)');
  assert.ok(/demo|sync/i.test(await page.locator('#statusBox').textContent()));

  await desktop.close();

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var phone = await mobile.newPage();
  phone.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  await phone.goto(origin + '/manager-tools/btc-catalog.html?demo=1', { waitUntil: 'domcontentloaded' });
  await phone.waitForSelector('.app.ready');
  await phone.click('#nextBtn');
  await phone.waitForSelector('.card');
  assert.ok(await phone.locator('.card').count() >= 2);
  await phone.screenshot({ path: path.join(shots, 'btc-catalog-page-mobile.png'), fullPage: true });
  await phone.click('#tocToggle');
  await phone.screenshot({ path: path.join(shots, 'btc-catalog-toc-mobile.png'), fullPage: true });
  await mobile.close();

  var tools = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  var hub = await tools.newPage();
  await hub.goto(origin + '/manager-tools/index.html', { waitUntil: 'domcontentloaded' });
  await hub.evaluate(function () {
    localStorage.setItem('varsa.gate', JSON.stringify({ role: 'manager', exp: Date.now() + 3600000 }));
  });
  await hub.reload();
  await hub.waitForSelector('a[href="btc-catalog.html"]');
  assert.ok((await hub.locator('a[href="btc-catalog.html"]').innerText()).indexOf('BTC Catalog') >= 0);
  await hub.screenshot({ path: path.join(shots, 'manager-tools-btc-catalog-tile.png'), fullPage: true });
  await tools.close();

  await browser.close();
  server.close();
  if (errors.length) {
    console.error(errors.join('\n'));
    throw new Error('browser errors');
  }
  console.log('btc-catalog.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
