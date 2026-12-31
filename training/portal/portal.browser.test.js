/* Employee Portal Training loads, every section image is present, and Mandatory Training is on the menu.
   Run: node training/portal/portal.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..', '..');
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';
var shots = '/opt/cursor/artifacts';

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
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
  var browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  page.setDefaultTimeout(25000);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true,
      token: 'demo-token',
      user: { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier' },
      exp: Date.now() + 3600000
    }));
  });

  await page.goto(origin + '/cashier-ops/?demo=1&menu=training');
  await page.waitForSelector('[data-group="mandatory"]');
  assert.strictEqual(await page.locator('[data-group="mandatory"] h2').textContent(), 'Mandatory Training');
  assert.ok(await page.locator('[data-tool="counting-app-training"]').count() === 1);
  assert.ok(await page.locator('[data-tool="employee-portal-training"]').count() === 1);
  await page.screenshot({ path: path.join(shots, 'cashier-training-mandatory.png'), fullPage: true });

  await page.goto(origin + '/training/?demo=1');
  await page.waitForSelector('[data-group="mandatory"]');
  assert.strictEqual(await page.locator('[data-group="mandatory"] h2').textContent(), 'Mandatory Training');
  assert.ok(await page.locator('[data-guide="employee-portal-training"]').count() === 1);

  await page.goto(origin + '/training/portal/?demo=1');
  await page.waitForSelector('#toc');
  await page.waitForFunction(function () {
    return Array.prototype.every.call(document.querySelectorAll('section.lesson img'), function (img) {
      return img.complete && img.naturalWidth > 0;
    });
  });
  assert.ok(await page.locator('a#home').count() === 1);
  assert.ok(await page.locator('#back').count() === 1);
  assert.ok((await page.locator('h1').textContent()).indexOf('Employee Portal Training') >= 0);
  await page.screenshot({ path: path.join(shots, 'portal-training-toc-mobile.png'), fullPage: false });

  var missing = await page.$$eval('section.lesson', function (nodes) {
    return nodes.filter(function (section) {
      var img = section.querySelector('img');
      return !img || !img.getAttribute('src') || img.naturalWidth < 1;
    }).map(function (section) { return section.id; });
  });
  assert.deepStrictEqual(missing, [], 'sections missing a loaded screenshot: ' + missing.join(', '));

  await page.click('a[href="#till-close"]');
  await page.waitForSelector('#till-close img');
  await page.screenshot({ path: path.join(shots, 'portal-training-till-close-mobile.png'), fullPage: false });

  await page.click('a[href="#feedback"]');
  await page.waitForSelector('#feedback img');
  await page.screenshot({ path: path.join(shots, 'portal-training-feedback-mobile.png'), fullPage: false });

  await page.click('#quick-check button[data-answer="no"]');
  assert.ok(await page.locator('#quick-check .ok').count() >= 1);

  var body = await page.locator('body').innerText();
  assert.strictEqual(/sunshine/i.test(body), false);
  assert.ok(body.indexOf('Thomasville Chevron') >= 0);
  assert.ok(body.indexOf('Thomasville Outrun') >= 0);

  await browser.close();
  server.close();
  console.log('training/portal/portal.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
