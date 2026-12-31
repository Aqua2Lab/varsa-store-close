/* Headless checks for the $300 cash box handover guide.
   Run: node training/handover.browser.test.js */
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
  if (/\.png$/.test(file)) return 'image/png';
  if (/\.jpe?g$/.test(file)) return 'image/jpeg';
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
function ignored(text) {
  return /favicon|net::ERR_FAILED/i.test(text || '');
}
function watch(page, errors) {
  page.on('pageerror', function (err) { errors.push('pageerror: ' + (err && err.message ? err.message : err)); });
  page.on('console', function (msg) {
    if (msg.type() !== 'error') return;
    var loc = '';
    try { loc = (msg.location() && msg.location().url) || ''; } catch (e) {}
    var text = msg.text() + ' ' + loc;
    if (!ignored(text)) errors.push('console: ' + text);
  });
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var port = server.address().port;
  var origin = 'http://127.0.0.1:' + port;
  var errors = [];
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await mobile.newPage();
  watch(page, errors);
  page.setDefaultTimeout(30000);

  await page.goto(origin + '/training/cash-box-handover/');
  await page.waitForSelector('.cash-box-photo img');
  assert.strictEqual(await page.locator('.train-title').textContent(), '$300 Shift Handover Process (Cash Box)');
  assert.ok(await page.locator('#login-email').count() === 0);
  var body = await page.locator('body').innerText();
  assert.ok(body.indexOf('Incoming Cashier Counts the Extra Till') >= 0);
  assert.ok(body.indexOf('Outgoing Cashier Closes Out the Register') >= 0);
  assert.ok(body.indexOf('Incoming Cashier Loads $300 & Starts Working') >= 0);
  assert.ok(body.indexOf('Outgoing Cashier Refills the Extra Till & Makes a Safe Drop') >= 0);
  assert.ok(body.indexOf('4×$20') >= 0);
  assert.ok(body.indexOf('50×$1') >= 0);
  assert.ok(body.indexOf('Quarters $10') >= 0);
  assert.ok(body.indexOf('Call Varun immediately if short more than $10') >= 0);
  assert.ok(body.indexOf('Lock the cash box when not in use') >= 0);
  assert.strictEqual(body.indexOf('Count Together on Camera'), -1);
  assert.strictEqual(/sunshine/i.test(body), false);
  var imgOk = await page.locator('.cash-box-photo img').evaluate(function (img) {
    return img.complete && img.naturalWidth > 0;
  });
  assert.ok(imgOk, 'cash box photo should load');
  assert.strictEqual(await page.locator('#home').innerText(), 'Home');
  await page.screenshot({ path: path.join(shots, 'cash-box-handover-mobile.png'), fullPage: true });
  await page.click('#home');
  await page.waitForSelector('#login-email');
  assert.ok((await page.locator('h1').textContent()).indexOf('Sign in') >= 0);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', 'miraclemcrae001@gmail.com');
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('[data-tool="menu-shift"]');
  await page.click('[data-tool="menu-shift"]');
  await page.waitForSelector('[data-tool="cash-box-handover"]');
  await page.click('[data-tool="cash-box-handover"]');
  await page.waitForSelector('.cash-box-photo img');
  assert.ok(page.url().indexOf('/training/cash-box-handover/') >= 0);
  assert.ok(page.url().indexOf('demo=1') >= 0);
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-shift"]');
  await mobile.close();

  var desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var desk = await desktop.newPage();
  watch(desk, errors);
  desk.setDefaultTimeout(30000);
  await desk.goto(origin + '/training/cash-box-handover/');
  await desk.waitForSelector('.cash-box-photo img');
  assert.strictEqual(await desk.locator('#home').innerText(), 'Home');
  await desk.screenshot({ path: path.join(shots, 'cash-box-handover-desktop.png'), fullPage: true });
  await desktop.close();

  await browser.close();
  server.close();
  if (errors.length) {
    console.error(errors.join('\n'));
    throw new Error('browser errors');
  }
  console.log('training/handover.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
