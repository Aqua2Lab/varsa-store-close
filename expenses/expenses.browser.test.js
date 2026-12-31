/* Headless checks for personal expense reimbursement.
   Run: node expenses/expenses.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var chrome = process.env.CHROME_PATH || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : '/usr/local/bin/google-chrome');
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';
var shots = '/opt/cursor/artifacts';

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  if (/\.png$/.test(file)) return 'image/png';
  if (/\.jpg$/.test(file) || /\.jpeg$/.test(file)) return 'image/jpeg';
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
  return new Promise(function (resolve) { server.listen(0, '127.0.0.1', function () { resolve(server); }); });
}
function watch(page, errors) {
  page.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  page.on('console', function (msg) {
    if (msg.type() !== 'error') return;
    var loc = '';
    try { loc = (msg.location() && msg.location().url) || ''; } catch (e) {}
    errors.push(msg.text() + ' ' + loc);
  });
}
async function signIn(page, email) {
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('.user-name');
}

async function writeReceiptPng(page, file) {
  var buf = await page.evaluate(async function () {
    var canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fffef8';
    ctx.fillRect(0, 0, 900, 1200);
    ctx.fillStyle = '#1F2A44';
    ctx.font = '48px sans-serif';
    ctx.fillText('Walmart', 80, 140);
    ctx.font = '32px sans-serif';
    ctx.fillText('Trash bags  $9.84', 80, 240);
    ctx.fillText('TOTAL  $9.84', 80, 320);
    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
    var bytes = new Uint8Array(await blob.arrayBuffer());
    return Array.from(bytes);
  });
  fs.writeFileSync(file, Buffer.from(buf));
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  if (!fs.existsSync(playwrightPath)) throw new Error('playwright-core missing');
  var playwright = require(playwrightPath);
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await playwright.chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  var errors = [];

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await mobile.newPage();
  watch(page, errors);
  page.setDefaultTimeout(30000);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await signIn(page, 'miraclemcrae001@gmail.com');
  await page.waitForSelector('[data-tool="menu-pay"]');
  var cashierTools = await page.locator('.tool b').allTextContents();
  assert.ok(cashierTools.indexOf('My Pay & Documents') >= 0);
  await page.click('[data-tool="menu-pay"]');
  await page.waitForSelector('[data-tool="personal-expense"]');
  cashierTools = await page.locator('.tool b').allTextContents();
  assert.ok(cashierTools.indexOf('Personal Expense Reimbursement') >= 0);
  await page.screenshot({ path: path.join(shots, 'expense-cashier-menu-mobile.png'), fullPage: true });

  await page.click('[data-tool="personal-expense"]');
  await page.waitForSelector('#expense-form');
  assert.strictEqual(await page.locator('h1').textContent(), 'Submit Personal Expense');
  assert.strictEqual(await page.locator('#store').inputValue(), 'Thomasville Chevron');
  assert.ok((await page.locator('#submitted-by').textContent()).indexOf('Miracle McRae') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('My Submitted Expenses') >= 0);
  assert.ok(await page.locator('[data-expense="exp-demo-1"]').count() === 1);
  assert.ok((await page.locator('[data-expense="exp-demo-1"]').innerText()).indexOf('Pending') >= 0);

  var receiptPath = path.join(shots, 'expense-upload-source.png');
  await writeReceiptPng(page, receiptPath);
  await page.setInputFiles('#receipt-file', receiptPath);
  await page.waitForSelector('#receipt-preview');
  await page.fill('#amount', '9.84');
  await page.fill('#vendor', 'Walmart');
  await page.fill('#details', 'Trash bags for the Chevron restrooms.');
  await page.screenshot({ path: path.join(shots, 'expense-cashier-form-mobile.png'), fullPage: true });

  await page.click('#submit-expense');
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').textContent()).indexOf('Expense submitted') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Trash bags for the Chevron restrooms.') >= 0);
  await page.screenshot({ path: path.join(shots, 'expense-cashier-history-mobile.png'), fullPage: true });

  await page.goto(origin + '/?demo=1');
  await page.click('#logout');
  await signIn(page, 'rich.x0423@gmail.com');
  await page.waitForSelector('[data-tool="menu-pay"]');
  await page.click('[data-tool="menu-pay"]');
  await page.waitForSelector('[data-tool="personal-expense"]');
  assert.ok((await page.locator('.tool b').allTextContents()).indexOf('Personal Expense Reimbursement') >= 0);

  await page.goto(origin + '/?demo=1');
  await page.click('#logout');
  await signIn(page, 'danellj22@gmail.com');
  await page.waitForSelector('[data-tool="manager-view"]');
  await page.click('[data-tool="manager-view"]');
  await page.waitForSelector('[data-manager-tool="Cashier Expense Reimbursements"]');
  await page.click('[data-manager-tool="Cashier Expense Reimbursements"]');
  await page.waitForSelector('[data-expense="exp-demo-1"]');
  assert.ok((await page.locator('h1').textContent()).indexOf('Cashier Expense Reimbursements') >= 0);
  assert.ok(await page.locator('[data-expense]').count() >= 3);
  await page.screenshot({ path: path.join(shots, 'expense-manager-review-mobile.png'), fullPage: true });
  await page.click('[data-expense="exp-demo-1"] .thumb');
  await page.waitForSelector('#lightbox img');
  await page.click('#lightbox');
  await page.fill('[data-note="exp-demo-1"]', 'Approved for this payroll.');
  await page.click('[data-advance="exp-demo-1"]');
  await page.waitForSelector('[data-expense="exp-demo-1"][data-status="Approved"]');
  await page.click('#status-filters [data-status="Approved"]');
  await page.waitForSelector('[data-expense="exp-demo-1"]');
  await mobile.close();

  var desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var desk = await desktop.newPage();
  watch(desk, errors);
  desk.setDefaultTimeout(30000);
  await desk.goto(origin + '/?demo=1');
  await desk.evaluate(function () { localStorage.clear(); });
  await desk.reload();
  await signIn(desk, 'miraclemcrae001@gmail.com');
  await desk.waitForSelector('[data-tool="menu-pay"]');
  await desk.click('[data-tool="menu-pay"]');
  await desk.waitForSelector('[data-tool="personal-expense"]');
  await desk.screenshot({ path: path.join(shots, 'expense-cashier-menu-desktop.png'), fullPage: true });
  await desk.click('[data-tool="personal-expense"]');
  await desk.waitForSelector('#expense-form');
  var deskReceipt = path.join(shots, 'expense-upload-source-desktop.png');
  await writeReceiptPng(desk, deskReceipt);
  await desk.setInputFiles('#receipt-file', deskReceipt);
  await desk.waitForSelector('#receipt-preview');
  await desk.fill('#amount', '14.22');
  await desk.fill('#vendor', 'Dollar General');
  await desk.fill('#details', 'Coffee filters for the Chevron fountain station.');
  await desk.screenshot({ path: path.join(shots, 'expense-cashier-form-desktop.png'), fullPage: true });

  await desk.goto(origin + '/?demo=1');
  await desk.click('#logout');
  await signIn(desk, 'varun.shah@gmail.com');
  await desk.waitForSelector('[data-tool="manager-view"]');
  await desk.goto(origin + '/expenses/review.html?demo=1');
  await desk.waitForSelector('[data-expense="exp-demo-3"]');
  await desk.screenshot({ path: path.join(shots, 'expense-manager-review-desktop.png'), fullPage: true });
  await desktop.close();

  await browser.close();
  server.close();
  if (errors.length) {
    console.error(errors.join('\n'));
    throw new Error('browser errors');
  }
  console.log('expenses.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
