/* Browser checks for the cashier price-free BTC catalog.
   Run: node cashier-tools/btc-catalog.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';
var shots = '/opt/cursor/artifacts';
var manager = JSON.parse(fs.readFileSync(path.join(root, 'manager-tools', 'btc-catalog.json'), 'utf8'));

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  if (/\.json$/.test(file)) return 'application/json; charset=utf-8';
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

function pageHasPriceLeak(text) {
  if (/\bSRP\b/.test(text) || /deal savings/i.test(text) || /wholesale cost/i.test(text)) return true;
  var sample = manager.items.filter(function (it) { return it.cost; }).slice(0, 40);
  return sample.some(function (it) {
    return it.cost && text.indexOf(it.cost) >= 0 && String(it.n).indexOf(it.cost) === -1;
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
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  var errors = [];

  var desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var page = await desktop.newPage();
  page.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  await page.goto(origin + '/cashier-tools/btc-catalog.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('body.ready');
  await page.waitForSelector('.card');
  assert.ok((await page.locator('h1').textContent()).indexOf('BTC Catalog') >= 0);
  assert.ok(await page.locator('#gate').count() === 0);
  var bodyText = await page.locator('body').innerText();
  assert.ok(!pageHasPriceLeak(bodyText), 'cashier catalog rendered a price');
  assert.ok(await page.locator('.card').count() <= 36);
  assert.ok(await page.locator('.card').count() >= 8);
  assert.ok(await page.locator('svg.bc').count() >= 8);
  var svgHtml = await page.locator('svg.bc').first().evaluate(function (el) { return el.outerHTML; });
  assert.ok(svgHtml.indexOf('#000000') >= 0);
  assert.ok(svgHtml.indexOf('#FFFFFF') >= 0);
  var barcodeText = await page.locator('svg.bc text').first().textContent();
  assert.ok(/\d{6,}/.test(barcodeText || ''), barcodeText);
  await page.waitForSelector('img.photo');
  await page.waitForFunction(function () {
    var img = document.querySelector('img.photo');
    return img && img.complete && img.naturalWidth > 20;
  });
  var photo = page.locator('img.photo').first();
  assert.strictEqual(await photo.evaluate(function (img) { return getComputedStyle(img).objectFit; }), 'contain');
  assert.ok(await photo.evaluate(function (img) { return img.naturalWidth >= 80; }));
  await page.screenshot({ path: path.join(shots, 'cashier-btc-catalog-desktop.png'), fullPage: true });

  await page.fill('#search', 'malboro shorts menthol');
  await page.waitForFunction(function () {
    return document.body.innerText.indexOf('MARLBORO 72 MENTH') >= 0;
  });
  assert.ok((await page.locator('.card h2').first().textContent()).indexOf('MARLBORO 72') >= 0);
  await page.screenshot({ path: path.join(shots, 'cashier-btc-catalog-search.png'), fullPage: true });

  await page.fill('#search', 'b&m wood tip');
  await page.waitForFunction(function () {
    return document.body.innerText.indexOf('BLACK & MILD') >= 0 && document.body.innerText.indexOf('WOOD TIP') >= 0;
  });

  await page.fill('#search', 'newport 100');
  await page.waitForFunction(function () {
    return document.body.innerText.indexOf('NEWPORT 100') >= 0;
  });

  await page.fill('#search', '');
  await page.click('[data-dept="Cigarettes"]');
  await page.waitForSelector('.card');
  await page.selectOption('#brand', 'MARLBORO');
  await page.waitForFunction(function () {
    return document.body.innerText.indexOf('MARLBORO') >= 0;
  });
  var brands = await page.locator('.card .brand').allTextContents();
  assert.ok(brands.length >= 1);
  assert.ok(brands.every(function (text) { return text.indexOf('MARLBORO') >= 0; }));
  await page.screenshot({ path: path.join(shots, 'cashier-btc-catalog-brand.png'), fullPage: true });

  await page.click('.scan');
  await page.waitForSelector('#modal:not([hidden])');
  await page.waitForSelector('svg.bc-lg');
  var modalText = await page.locator('#modal').innerText();
  assert.ok(modalText.indexOf('SKU') >= 0);
  assert.ok(!pageHasPriceLeak(modalText));
  var modalSvg = await page.locator('svg.bc-lg').evaluate(function (el) { return el.outerHTML; });
  assert.ok(modalSvg.indexOf('#000000') >= 0);
  assert.ok((await page.locator('svg.bc-lg').boundingBox()).height >= 120);
  await page.screenshot({ path: path.join(shots, 'cashier-btc-catalog-scan-modal.png'), fullPage: true });
  await page.click('#modalClose');
  await desktop.close();

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var phone = await mobile.newPage();
  phone.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  await phone.goto(origin + '/cashier-tools/btc-catalog.html', { waitUntil: 'domcontentloaded' });
  await phone.waitForSelector('body.ready');
  await phone.waitForSelector('.card');
  assert.ok(await phone.locator('.card').count() >= 2);
  await phone.fill('#search', 'marlboro menthol shorts');
  await phone.waitForFunction(function () {
    return document.body.innerText.indexOf('MARLBORO 72 MENTH') >= 0;
  });
  await phone.screenshot({ path: path.join(shots, 'cashier-btc-catalog-mobile.png'), fullPage: true });
  await mobile.close();

  var tools = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  var hub = await tools.newPage();
  await hub.goto(origin + '/?demo=1', { waitUntil: 'domcontentloaded' });
  await hub.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true,
      token: 'demo-token',
      user: { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier' },
      exp: Date.now() + 3600000
    }));
  });
  await hub.goto(origin + '/cashier-tools/index.html?demo=1', { waitUntil: 'domcontentloaded' });
  await hub.waitForSelector('.page-title');
  assert.ok(hub.url().indexOf('/cashier-ops/') >= 0);
  assert.ok(hub.url().indexOf('menu=shift') >= 0);
  assert.strictEqual(await hub.locator('.page-title').textContent(), 'My Shift');
  assert.ok((await hub.locator('body').innerText()).indexOf('← Varsa Group Home') === -1);
  await hub.goto(origin + '/cashier-ops/?demo=1&menu=store');
  await hub.waitForSelector('[data-tool="cashier-btc-catalog"]');
  assert.ok(await hub.locator('[data-tool="cashier-btc-catalog"]').count() === 1);
  await hub.screenshot({ path: path.join(shots, 'cashier-tools-btc-catalog-tile.png'), fullPage: true });
  await tools.close();

  await browser.close();
  server.close();
  if (errors.length) {
    console.error(errors.join('\n'));
    throw new Error('browser errors');
  }
  console.log('cashier-tools/btc-catalog.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
