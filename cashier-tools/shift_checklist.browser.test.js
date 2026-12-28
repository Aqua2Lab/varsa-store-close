/* Headless checks for the Daily Shift Checklist.
   Run: node cashier-tools/shift_checklist.browser.test.js */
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
  return 'application/octet-stream';
}
function startServer() {
  var server = http.createServer(function (req, res) {
    var url = (req.url || '/').split('?')[0];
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
  return new Promise(function (resolve) { server.listen(0, '127.0.0.1', function () { resolve(server); }); });
}

async function text(page) {
  return page.locator('body').innerText();
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  if (!fs.existsSync(playwrightPath)) throw new Error('playwright-core missing at ' + playwrightPath);
  var playwright = require(playwrightPath);
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await playwright.chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  var errors = [];

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await mobile.newPage();
  page.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  page.setDefaultTimeout(20000);

  await page.goto(origin + '/cashier-tools/shift_checklist.html');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#progressCount');
  var body = await text(page);
  assert.ok(body.indexOf('Daily Shift Checklist') >= 0);
  assert.strictEqual(/\bESM\b/.test(body), false);
  assert.strictEqual(/scratcher|lottery/i.test(body), false);
  await page.screenshot({ path: path.join(shots, 'shift-checklist-mobile.png'), fullPage: true });

  await page.click('[data-store-btn="Thomasville Chevron"]');
  await page.fill('#cashierName', 'Test Cashier');
  await page.locator('#cashierName').blur();
  await page.click('[data-shift-btn="Day"]');
  await page.waitForSelector('[data-task="clock-in"]');
  body = await text(page);
  assert.ok(body.indexOf('NGTeco') >= 0);
  assert.ok(body.indexOf('Starting till exactly $300?') >= 0);
  assert.strictEqual(body.indexOf('OutRun: morning lock box'), -1);
  assert.strictEqual(body.indexOf('clock out at 11:58'), -1);
  assert.ok(/Monday:|Tuesday:|Wednesday:|Thursday:|Friday:|Saturday:|Sunday:/.test(body));

  await page.click('[data-task="started-300"] [data-set="started_300"][data-val="No"]');
  await page.waitForSelector('[data-input="start_actual"]');
  body = await text(page);
  assert.ok(body.indexOf('Call management right away. Every till must start at $300.') >= 0);
  await page.fill('[data-input="start_actual"]', '287.50');

  await page.click('[data-task="clock-in"] [data-status="Done"]');
  await page.click('[data-task="comm-book"] [data-status="Not Done"]');
  await page.waitForSelector('[data-reason="comm-book"]');
  await page.fill('[data-reason="comm-book"]', 'Book was in the office');
  await page.click('[data-task="slushy"] [data-status="N/A"]');

  var beforeReload = await page.locator('#progressCount').textContent();
  await page.reload();
  await page.waitForSelector('[data-task="clock-in"]');
  assert.strictEqual(await page.locator('#cashierName').inputValue(), 'Test Cashier');
  assert.ok((await page.locator('[data-task="clock-in"] .st.on').textContent()).indexOf('Done') >= 0);
  assert.ok((await page.locator('[data-task="comm-book"] .st.on').textContent()).indexOf('Not Done') >= 0);
  assert.strictEqual(await page.locator('[data-reason="comm-book"]').inputValue(), 'Book was in the office');
  assert.strictEqual(await page.locator('[data-input="start_actual"]').inputValue(), '287.50');
  assert.ok((await page.locator('#progressCount').textContent()).indexOf('completed') >= 0);
  assert.ok(beforeReload.indexOf('completed') >= 0);

  await page.click('[data-store-btn="Thomasville OutRun"]');
  await page.fill('#cashierName', 'Test Cashier');
  await page.locator('#cashierName').blur();
  await page.click('[data-shift-btn="Night"]');
  await page.check('#dailyClose');
  body = await text(page);
  assert.ok(body.indexOf('OutRun: morning lock box code rotated') >= 0);
  assert.ok(body.indexOf('Full proper washroom cleaning by 10:30 PM') >= 0);
  assert.ok(body.indexOf('11:00 PM store close') >= 0);
  assert.ok(body.indexOf('OutRun end-of-day closing') >= 0);
  assert.strictEqual(body.indexOf('clock out at 11:58'), -1);

  await page.click('[data-store-btn="Thomasville Chevron"]');
  await page.fill('#cashierName', 'Night Cashier');
  await page.locator('#cashierName').blur();
  await page.click('[data-shift-btn="Night"]');
  body = await text(page);
  assert.ok(body.indexOf('clock out at 11:58 PM') >= 0);
  assert.ok(body.indexOf('deeper coffee and fountain cleaning') >= 0);
  assert.strictEqual(body.indexOf('OutRun: morning lock box'), -1);

  await page.goto(origin + '/cashier-tools/shift_checklist.html?kind=end');
  await page.waitForSelector('#end-of-shift');
  assert.ok(await page.locator('#end-of-shift').evaluate(function (el) { return el.open; }));

  await page.goto(origin + '/shift/?kind=end');
  await page.waitForSelector('#progressCount');
  assert.ok((page.url()).indexOf('shift_checklist.html') >= 0);

  var desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  var dpage = await desktop.newPage();
  dpage.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  await dpage.goto(origin + '/cashier-tools/shift_checklist.html');
  await dpage.waitForSelector('#progressCount');
  await dpage.screenshot({ path: path.join(shots, 'shift-checklist-desktop.png'), fullPage: true });

  var uiFiles = [
    'cashier-tools/shift_checklist.html', 'cashier-tools/shift_checklist.js', 'cashier-tools/till_close.html',
    'cashier-tools/fuel_price.html', 'cashier-tools/index.html', 'home-tools.js', 'links.js',
    'manager-tools/index.html', 'manager-tools/shift_check.html', 'manager-tools/todays_plan.html',
    'manager-tools/post_audit.html', 'manager-tools/cashier_activity.html'
  ];
  uiFiles.forEach(function (file) {
    var src = fs.readFileSync(path.join(root, file), 'utf8');
    assert.strictEqual(/\bESM\b/.test(src), false, file + ' still has ESM');
  });

  assert.deepStrictEqual(errors, []);
  await browser.close();
  server.close();
  console.log('cashier-tools/shift_checklist.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
