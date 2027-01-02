/* Headless checks for the Varsa Group landing portal.
   Run: node home.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = __dirname;
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';
var shots = '/opt/cursor/artifacts';

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  if (/\.webmanifest$/.test(file)) return 'application/manifest+json';
  if (/\.png$/.test(file)) return 'image/png';
  if (/\.mp4$/.test(file)) return 'video/mp4';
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
async function signIn(page, email) {
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('.user-name');
}
async function toolNames(page) {
  return page.$$eval('.tool b', function (nodes) { return nodes.map(function (n) { return n.textContent; }); });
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

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#login-email');
  assert.ok(await page.locator('h1').textContent() === 'Sign in');
  assert.ok(await page.locator('#login-password').count() === 1);
  assert.ok(await page.locator('#toggle-password').textContent() === 'Show');
  assert.ok(await page.locator('#goto-create').count() === 1);
  assert.ok(await page.locator('#goto-forgot').count() === 1);
  assert.ok(await page.locator('#pin-form').count() === 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Staff PIN') === -1);
  assert.ok((await page.locator('.brand-title').textContent()) === 'Varsa Portal');
  assert.ok((await page.locator('.foot').textContent()).indexOf('Thomasville, Alabama') >= 0);
  await page.click('#toggle-password');
  assert.strictEqual(await page.locator('#login-password').getAttribute('type'), 'text');
  assert.ok(await page.locator('#toggle-password').textContent() === 'Hide');
  await page.click('#toggle-password');
  await page.screenshot({ path: path.join(shots, 'portal-login-mobile.png'), fullPage: true });

  await signIn(page, 'miraclemcrae001@gmail.com');
  await page.waitForSelector('#todays-updates');
  await page.waitForSelector('#sched-today');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Miracle McRae');
  assert.strictEqual(await page.locator('.role-badge').textContent(), 'Cashier');
  assert.ok((await page.locator('#todays-updates').innerText()).indexOf("Today's Updates") >= 0);
  assert.ok((await page.locator('#sched-today').textContent()).indexOf('Today:') === 0);
  var cashierTools = await toolNames(page);
  assert.deepStrictEqual(cashierTools, ['My Shift', 'My Schedule & Hours', 'Store Tools', 'Training', 'My Pay & Documents', 'My Performance']);
  assert.ok((await page.locator('[data-tool="menu-shift"]').getAttribute('class')).indexOf('primary') >= 0);
  assert.strictEqual(await page.locator('.tool').count(), 6);
  assert.ok(cashierTools.indexOf('Nightly Store Close') === -1);
  assert.ok(cashierTools.indexOf('Cashier Audit') === -1);
  assert.ok(cashierTools.indexOf('Complete the Daily Checklist') === -1);
  assert.ok(cashierTools.indexOf('Cashier Tools') === -1);
  assert.ok(cashierTools.indexOf('Staff Schedule') === -1);
  assert.ok(cashierTools.indexOf('Store Audit Management') === -1);
  assert.ok(cashierTools.indexOf('Invoice Upload') === -1);
  assert.ok(cashierTools.indexOf('Manager Tools') === -1);
  assert.strictEqual(await page.locator('[data-tab="manager"]').count(), 0);
  assert.strictEqual(await page.locator('#q').count(), 0);
  assert.strictEqual(await page.locator('.search').count(), 0);
  assert.strictEqual(await page.locator('.tabs').count(), 0);
  assert.strictEqual(await page.locator('.foot').count(), 0);
  assert.strictEqual(await page.locator('.hero-copy').count(), 0);
  assert.strictEqual(await page.locator('.demo').count(), 0);
  assert.strictEqual(await page.locator('.section h2').count(), 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Store / Cashier Tools') === -1);
  assert.ok((await page.locator('body').innerText()).indexOf('Search tools') === -1);
  await page.screenshot({ path: path.join(shots, 'portal-cashier-mobile.png'), fullPage: true });

  await page.evaluate(function () {
    localStorage.setItem('varsa.ops.v1', JSON.stringify({
      checklists: { start: [], end: [] },
      progress: {},
      shiftsLive: [],
      shiftsDraft: [],
      sales: [],
      orders: [],
      prices: [],
      tickets: [],
      onboarding: [],
      deposits: []
    }));
  });
  await page.click('[data-tool="menu-shift"]');
  await page.waitForSelector('.page-title');
  assert.strictEqual(await page.locator('.page-title').textContent(), 'My Shift');
  assert.deepStrictEqual(await toolNames(page), ['Daily Shift Checklist', 'Till Close', 'Void / No-Sale', '$300 Cash Box Handover', 'High-Value Sales ($30+)', 'Expenses']);
  await page.screenshot({ path: path.join(shots, 'portal-cashier-shift-menu-mobile.png'), fullPage: true });
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-shift"]');

  await page.goto(origin + '/cashier-checklist/?demo=1');
  await page.waitForSelector('#current-task');
  assert.strictEqual(await page.locator('h1').textContent(), 'Complete the Daily Checklist');
  assert.ok((await page.locator('#current-task').innerText()).indexOf('$300') >= 0);
  assert.ok((await page.locator('#progress-count').textContent()).indexOf('0 of') >= 0);
  await page.screenshot({ path: path.join(shots, 'portal-cashier-checklist-mobile.png'), fullPage: true });
  await page.click('#mark-done');
  await page.waitForFunction(function () {
    return (document.getElementById('progress-count') || {}).textContent.indexOf('1 of') >= 0;
  });
  assert.ok(await page.locator('#done-list .task-row.done').count() >= 1);
  var savedChecklist = await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open('varsa.cashier.checklist.v1');
      req.onerror = function () { reject(req.error); };
      req.onsuccess = function () {
        var db = req.result;
        var tx = db.transaction('drafts', 'readonly');
        tx.objectStore('drafts').getAll().onsuccess = function (ev) { resolve(ev.target.result || []); };
      };
    });
  });
  assert.ok(savedChecklist.some(function (row) { return row.items && row.items['till-300'] && row.items['till-300'].done; }));
  await page.reload();
  await page.waitForSelector('#progress-count');
  assert.ok((await page.locator('#progress-count').textContent()).indexOf('1 of') >= 0);
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-shift"]');
  assert.deepStrictEqual(await toolNames(page), ['My Shift', 'My Schedule & Hours', 'Store Tools', 'Training', 'My Pay & Documents', 'My Performance']);

  await page.evaluate(function () {
    var data = JSON.parse(localStorage.getItem('varsa.ops.v1') || '{}');
    data.checklists = {
      start: [{ id: 'custom-door', title: 'Unlock the front door', enabled: true }],
      end: [{ id: 'custom-alarm', title: 'Set the alarm', enabled: true }]
    };
    data.progress = {};
    localStorage.setItem('varsa.ops.v1', JSON.stringify(data));
  });
  await page.goto(origin + '/cashier-checklist/?demo=1');
  await page.waitForSelector('#current-task');
  assert.ok((await page.locator('#current-task').innerText()).indexOf('Unlock the front door') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Set the alarm') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('$300 register till') === -1);
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-shift"]');

  await page.click('[data-tool="menu-time"]');
  await page.waitForSelector('[data-tool="my-schedule"]');
  await page.click('[data-tool="my-schedule"]');
  await page.waitForSelector('.sched-title');
  assert.strictEqual(await page.locator('.sched-title').textContent(), 'My Schedule');
  assert.ok(await page.locator('#back').count() === 1);
  assert.ok(await page.locator('#login-email').count() === 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Pick Shift') === -1);
  assert.ok((await page.locator('body').innerText()).indexOf('Backup') === -1);
  assert.ok(await page.locator('.shift-card').count() >= 1);
  assert.ok((await page.locator('body').innerText()).indexOf('Not scheduled') >= 0);
  var firstShift = await page.locator('.shift-card:not(.empty-day)').first().innerText();
  assert.ok(/Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/.test(firstShift));
  assert.ok(firstShift.indexOf('Thomasville Chevron') >= 0 || firstShift.indexOf('Thomasville Outrun') >= 0);
  assert.ok(/h/.test(firstShift));
  assert.ok(firstShift.indexOf('0h') === -1);
  await page.screenshot({ path: path.join(shots, 'portal-my-schedule-mobile.png'), fullPage: true });
  await page.click('#back');
  await page.waitForSelector('[data-tool="hours"]');
  assert.deepStrictEqual(await toolNames(page), ['My Schedule', 'My Hours']);
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-training"]');

  await page.click('[data-tool="menu-training"]');
  await page.waitForSelector('[data-tool="training"]');
  await page.click('[data-tool="training"]');
  await page.waitForSelector('[data-guide="cash-box-handover"]');
  assert.strictEqual(await page.locator('[data-group="mandatory"] h2').textContent(), 'Mandatory Training');
  assert.ok(await page.locator('[data-guide="employee-portal-training"]').count() === 1);
  assert.ok(await page.locator('[data-guide="counting-app-training"]').count() === 1);
  assert.strictEqual(await page.locator('[data-guide="counting-app-training"]').getAttribute('href'), 'https://aqua2lab.github.io/barcode-scanner/training.html');
  assert.ok((await page.locator('[data-guide="counting-app-training"]').innerText()).indexOf('How to count stock with the counting app.') >= 0);
  assert.strictEqual(await page.locator('.train-title').textContent(), 'Training');
  assert.ok((await page.locator('[data-guide="cash-box-handover"]').innerText()).indexOf('$300 Shift Handover Process (Cash Box)') >= 0);
  await page.click('[data-guide="cash-box-handover"]');
  await page.waitForSelector('.cash-box-photo img');
  assert.ok((await page.locator('.train-title').textContent()).indexOf('$300 Shift Handover Process (Cash Box)') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Incoming Cashier Counts the Extra Till') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('4×$20') >= 0);
  assert.ok(await page.locator('#home').count() === 1);
  await page.screenshot({ path: path.join(shots, 'portal-training-cash-box-handover-mobile.png'), fullPage: true });
  await page.goto(origin + '/training/?demo=1');
  await page.waitForSelector('[data-module="cash-handling-sticker"]');
  await page.click('[data-module="cash-handling-sticker"]');
  await page.waitForSelector('[data-store="chevron"]');
  assert.ok((await page.locator('.train-title').textContent()).indexOf('Thomasville Chevron') >= 0);
  var chevronBody = await page.locator('body').innerText();
  assert.ok(chevronBody.indexOf('Gilbarco Passport') >= 0);
  assert.ok(chevronBody.indexOf('Touch More, then Close Till') >= 0);
  assert.ok(chevronBody.indexOf('Do NOT run Shift Close') >= 0);
  assert.ok(chevronBody.indexOf('Leave $300 in the drawer') >= 0);
  await page.screenshot({ path: path.join(shots, 'portal-training-chevron-mobile.png'), fullPage: true });
  await page.click('[data-store="outrun"]');
  await page.waitForSelector('[data-store="outrun"][aria-pressed="true"]');
  var outrunBody = await page.locator('body').innerText();
  assert.ok(outrunBody.indexOf('Thomasville Outrun') >= 0);
  assert.ok(outrunBody.indexOf('Verifone Ruby2') >= 0);
  assert.ok(outrunBody.indexOf('Cashier Report (Option 1)') >= 0);
  assert.ok(outrunBody.indexOf('Close Daily Report (Option 7)') >= 0);
  await page.screenshot({ path: path.join(shots, 'portal-training-outrun-mobile.png'), fullPage: true });
  await page.click('#back');
  await page.waitForSelector('[data-guide="cash-box-handover"]');
  await page.click('#back');
  await page.waitForSelector('[data-tool="training"]');
  assert.strictEqual(await page.locator('[data-group="mandatory"] h2').textContent(), 'Mandatory Training');
  assert.deepStrictEqual(await toolNames(page), ['Counting App Training', 'Employee Portal Training', 'Training lessons', 'Training Videos', 'Cashier Employee Handbook']);
  assert.strictEqual(await page.locator('[data-tool="counting-app-training"]').getAttribute('href'), 'https://aqua2lab.github.io/barcode-scanner/training.html');
  assert.strictEqual(await page.locator('[data-tool="counting-app-training"]').getAttribute('target'), '_blank');
  assert.strictEqual(await page.locator('[data-tool="employee-portal-training"]').getAttribute('href'), '../training/portal/?demo=1');
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-training"]');

  await page.click('[data-tool="menu-training"]');
  await page.waitForSelector('[data-tool="training-videos"]');
  await page.click('[data-tool="training-videos"]');
  await page.waitForSelector('.videos-title');
  assert.strictEqual(await page.locator('.videos-title').textContent(), 'Training Videos');
  assert.ok(await page.locator('#login-email').count() === 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Pump Receipt Paper Reload') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Slushie Mixing') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Community Coffee Machine Cleaning') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Fountain Machine: Remove & Reinstall Nozzles for Cleaning') >= 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Frazil bag: one bag per mixing jug.') >= 0);
  assert.strictEqual(await page.locator('video').count(), 5);
  await page.screenshot({ path: path.join(shots, 'portal-training-videos-mobile.png'), fullPage: true });
  await page.click('#back');
  await page.waitForSelector('[data-tool="training-videos"]');
  assert.deepStrictEqual(await toolNames(page), ['Counting App Training', 'Employee Portal Training', 'Training lessons', 'Training Videos', 'Cashier Employee Handbook']);
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-pay"]');

  await page.click('[data-tool="menu-pay"]');
  await page.waitForSelector('[data-tool="documents"]');
  await page.click('[data-tool="documents"]');
  await page.waitForSelector('.docs-title');
  assert.strictEqual(await page.locator('.docs-title').textContent(), 'Pay Stubs & Documents');
  assert.ok(await page.locator('#back').count() === 1);
  assert.ok(await page.locator('#login-email').count() === 0);
  assert.ok(await page.locator('[data-kind="paystub"]').count() >= 1);
  var stubText = await page.locator('[data-kind="paystub"]').first().innerText();
  assert.ok(stubText.indexOf('2026-12-07 to 2026-12-13') >= 0);
  assert.ok(await page.locator('[data-view]').count() >= 1);
  assert.ok(await page.locator('[data-download]').count() >= 1);
  await page.screenshot({ path: path.join(shots, 'portal-documents-mobile.png'), fullPage: true });
  await page.goto(origin + '/documents/?demo=1&setup=1');
  await page.waitForSelector('#setup-msg');
  assert.strictEqual(await page.locator('#setup-msg').textContent(), 'Documents are being set up — check back shortly.');
  await page.screenshot({ path: path.join(shots, 'portal-documents-setup-mobile.png'), fullPage: true });
  await page.click('#back');
  await page.waitForSelector('[data-tool="documents"]');
  assert.deepStrictEqual(await toolNames(page), ['Pay Stubs & Documents', 'Personal Expense Reimbursement']);
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-store"]');

  await page.click('[data-tool="menu-store"]');
  await page.waitForSelector('.page-title');
  assert.strictEqual(await page.locator('.page-title').textContent(), 'Store Tools');
  assert.ok(await page.locator('#back').count() === 1);
  assert.ok(await page.locator('#home').count() === 1);
  assert.ok(await page.locator('#login-email').count() === 0);
  var opsTools = await toolNames(page);
  assert.deepStrictEqual(opsTools, ['Counting Tool', 'BTC Catalog', 'Order Requests', 'Item Not Scanning', 'Supply Request', 'Help & Requests', 'Delivery Intake', 'Check Upload']);
  assert.strictEqual(await page.locator('section[data-group="vendor"] h2').textContent(), 'Vendor Deliveries');
  assert.ok(opsTools.indexOf('Pricing Tools') === -1);
  assert.ok(opsTools.indexOf('Nightly Store Close') === -1);
  assert.ok(opsTools.indexOf('End of Shift') === -1);
  assert.ok(opsTools.indexOf('Product Issue / Low Stock') === -1);
  assert.ok(opsTools.indexOf('Onboarding') === -1);
  assert.ok(opsTools.indexOf('Cashier Audit') === -1);
  assert.ok(opsTools.indexOf('Item Photo Count') === -1);
  assert.ok(opsTools.indexOf('My Schedule (phone)') === -1);
  assert.strictEqual(await page.locator('[data-tool="counting-tool"] .tool-main').getAttribute('href'), 'https://aqua2lab.github.io/barcode-scanner/');
  assert.strictEqual(await page.locator('[data-tool="counting-tool"] .tool-main').getAttribute('target'), '_blank');
  assert.strictEqual(await page.locator('[data-help="counting-tool"]').getAttribute('href'), 'https://aqua2lab.github.io/barcode-scanner/training.html');
  assert.strictEqual(await page.locator('[data-help="counting-tool"]').textContent(), 'Help');
  assert.strictEqual(await page.locator('[data-tool="order-requests"]').getAttribute('href'), '../orders/?demo=1');
  assert.strictEqual(await page.locator('[data-tool="item-not-scanning"]').getAttribute('href'), '../cashier-tools/item_not_scanning.html?demo=1');
  assert.strictEqual(await page.locator('[data-tool="item-not-scanning"] small').textContent(), "Item won't scan? Add photo, barcode and name.");
  assert.strictEqual(await page.locator('[data-tool="cashier-btc-catalog"]').getAttribute('href'), '../cashier-tools/btc-catalog.html?demo=1');
  assert.strictEqual(await page.locator('[data-tool="supply-request"]').getAttribute('href'), '../cashier-tools/supply_request.html?demo=1');
  assert.strictEqual(await page.locator('[data-tool="delivery-intake"]').getAttribute('href'), '../manager-tools/delivery_intake.html?demo=1');
  assert.strictEqual(await page.locator('[data-tool="check-upload"]').getAttribute('href'), '../manager-tools/check_upload.html?demo=1');
  await page.screenshot({ path: path.join(shots, 'portal-cashier-store-menu-mobile.png'), fullPage: true });
  await page.click('#home');
  await page.waitForSelector('[data-tool="menu-shift"]');
  await page.click('[data-tool="menu-shift"]');
  await page.waitForSelector('[data-tool="till-close"]');
  await page.screenshot({ path: path.join(shots, 'portal-cashier-tools-mobile.png'), fullPage: true });
  await page.click('[data-tool="till-close"]');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('h1');
  assert.ok((await page.locator('h1').textContent()).indexOf('Till Close') >= 0);
  await page.waitForFunction(function () {
    var back = document.querySelector('a.back');
    return back && /cashier-ops\/\?menu=shift/.test(back.getAttribute('href') || '');
  });
  await page.click('a.back');
  await page.waitForSelector('.page-title');
  assert.ok(page.url().indexOf('/cashier-ops/') >= 0);
  assert.strictEqual(await page.locator('.page-title').textContent(), 'My Shift');
  assert.ok((await page.locator('body').innerText()).indexOf('← Varsa Group Home') === -1);
  assert.ok((await page.locator('body').innerText()).indexOf('Nightly Store Close') === -1);
  await page.goto(origin + '/cashier-tools/?demo=1');
  await page.waitForSelector('.page-title');
  assert.ok(page.url().indexOf('/cashier-ops/') >= 0);
  assert.ok(page.url().indexOf('menu=shift') >= 0);
  await page.goto(origin + '/store-close/?demo=1');
  await page.waitForSelector('h1');
  assert.ok((await page.locator('h1').textContent()).indexOf('Nightly Store Close') >= 0);
  assert.strictEqual(await page.locator('[data-manager-back]').isVisible(), false);
  assert.ok((await page.locator('body').innerText()).indexOf('Back to Manager Home') === -1);
  await page.goto(origin + '/cashier-ops/?demo=1&menu=shift');
  await page.waitForSelector('[data-tool="till-close"]');
  await page.click('#back');
  await page.waitForSelector('[data-tool="menu-shift"]');
  assert.deepStrictEqual(await toolNames(page), ['My Shift', 'My Schedule & Hours', 'Store Tools', 'Training', 'My Pay & Documents', 'My Performance']);

  await page.click('[data-tool="menu-time"]');
  await page.waitForSelector('[data-tool="hours"]');
  await page.click('[data-tool="hours"]');
  await page.waitForSelector('.user-name');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Miracle McRae');
  assert.ok(await page.locator('#login-email').count() === 0);
  assert.deepStrictEqual(await page.locator('nav.nav button').allInnerTexts(), ['My Hours', 'My Schedule']);
  assert.ok((await page.locator('body').innerText()).indexOf('Pick Shift') === -1);
  await page.screenshot({ path: path.join(shots, 'portal-hours-shared-session.png'), fullPage: true });

  await page.goto(origin + '/?demo=1');
  await page.waitForSelector('#logout');
  await page.click('#logout');
  await page.waitForSelector('#login-email');
  var sessionAfter = await page.evaluate(function () { return localStorage.getItem('varsa.portal.session.v1'); });
  assert.strictEqual(sessionAfter, null);
  await page.goto(origin + '/portal/?demo=1');
  await page.waitForSelector('#login-email');

  await page.goto(origin + '/?demo=1');
  await signIn(page, 'danellj22@gmail.com');
  assert.strictEqual(await page.locator('.role-badge').textContent(), 'Store Manager');
  assert.ok(await page.locator('[data-tab="manager"]').count() === 1);
  var managerTools = await toolNames(page);
  assert.ok(managerTools.indexOf('Staff Schedule') >= 0);
  assert.ok(managerTools.indexOf('Store Audit Management') >= 0);
  assert.ok(managerTools.indexOf('Pay Stubs & Documents') >= 0);
  await page.click('[data-tab="cashier"]');
  var managerCashier = await toolNames(page);
  assert.ok(managerCashier.indexOf('Nightly Store Close') >= 0);
  assert.ok(managerCashier.indexOf('End of Shift') >= 0);
  assert.ok(managerCashier.indexOf('Till Close') >= 0);
  assert.ok(managerCashier.indexOf('Daily Shift Checklist') >= 0);
  assert.ok(managerCashier.indexOf('Product Issue / Low Stock') >= 0);
  assert.ok(managerCashier.indexOf('Onboarding') >= 0);
  assert.ok(managerCashier.indexOf('Cashier Audit') >= 0);
  assert.ok(managerCashier.indexOf('Item Photo Count') >= 0);
  var photoHref = await page.locator('[data-tool="item-photo-count"]').getAttribute('href');
  assert.ok(photoHref.indexOf('https://aqua2lab.github.io/barcode-scanner/item-photo.html') === 0);
  assert.ok(photoHref.indexOf('counter=Jonathan%20Cowan') >= 0);
  assert.ok(managerCashier.indexOf('Training lessons') >= 0);
  await page.screenshot({ path: path.join(shots, 'portal-manager-mobile.png'), fullPage: true });

  await page.click('#logout');
  await signIn(page, 'varun.shah@gmail.com');
  assert.strictEqual(await page.locator('.role-badge').textContent(), 'Owner');
  var ownerTools = await toolNames(page);
  assert.ok(ownerTools.indexOf('Approvals, Team Hours & Admin') >= 0);
  await page.screenshot({ path: path.join(shots, 'portal-owner-mobile.png'), fullPage: true });
  await mobile.close();

  var desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var desk = await desktop.newPage();
  watch(desk, errors);
  desk.setDefaultTimeout(30000);
  await desk.goto(origin + '/?demo=1');
  await desk.evaluate(function () { localStorage.clear(); });
  await desk.reload();
  await desk.waitForSelector('#login-email');
  assert.ok(await desk.locator('#login-password').count() === 1);
  assert.ok(await desk.locator('#pin-form').count() === 0);
  await desk.screenshot({ path: path.join(shots, 'portal-login-desktop.png'), fullPage: true });
  await signIn(desk, 'sancharighosh1980@gmail.com');
  assert.strictEqual(await desk.locator('.role-badge').textContent(), 'Owner');
  await desk.screenshot({ path: path.join(shots, 'portal-owner-desktop.png'), fullPage: true });
  await desk.click('[data-tab="cashier"]');
  assert.ok((await toolNames(desk)).indexOf('Till Close') >= 0);

  await desk.goto(origin + '/store-close/');
  await desk.waitForSelector('h1');
  assert.ok((await desk.locator('h1').textContent()).indexOf('Nightly Store Close') >= 0);
  await desk.goto(origin + '/portal/');
  await desk.waitForSelector('#login-email, .user-name');
  await desk.goto(origin + '/manager-tools/audit/home.html');
  await desk.waitForSelector('body');
  assert.ok((await desk.title()).length > 0);

  await desk.goto(origin + '/');
  await desk.evaluate(function () { localStorage.clear(); });
  await desk.reload();
  await desk.waitForSelector('#login-email');
  await desk.fill('#login-email', 'not-on-roster@example.com');
  await desk.fill('#login-password', 'portal-demo');
  await desk.click('#login-submit');
  await desk.waitForSelector('.flash');
  var liveMsg = await desk.locator('.flash').textContent();
  assert.ok(/roster|server|reach/i.test(liveMsg), liveMsg);

  await desk.goto(origin + '/?demo=1');
  await desk.evaluate(function () { localStorage.clear(); });
  await desk.reload();
  await desk.waitForSelector('#goto-create');
  await desk.click('#goto-create');
  await desk.waitForSelector('#login-password2');
  await desk.fill('#login-email', 'myaevans23@icloud.com');
  await desk.fill('#login-password', 'portal-demo');
  await desk.fill('#login-password2', 'portal-demo');
  await desk.click('#login-submit');
  await desk.waitForSelector('.user-name');
  assert.strictEqual(await desk.locator('.user-name').textContent(), 'Letavia Evans');
  assert.strictEqual(await desk.locator('.role-badge').textContent(), 'Cashier');
  await desk.screenshot({ path: path.join(shots, 'portal-create-account-cashier.png'), fullPage: true });
  await desk.click('#logout');
  await desk.waitForSelector('#goto-forgot');
  await desk.click('#goto-forgot');
  await desk.fill('#login-email', 'myaevans23@icloud.com');
  await desk.click('#login-submit');
  await desk.waitForSelector('#login-code');
  await desk.fill('#login-code', '246800');
  await desk.fill('#login-password', 'portal-demo');
  await desk.fill('#login-password2', 'portal-demo');
  await desk.click('#login-submit');
  await desk.waitForSelector('.user-name');
  assert.strictEqual(await desk.locator('.role-badge').textContent(), 'Cashier');
  await desk.screenshot({ path: path.join(shots, 'portal-forgot-password-reset.png'), fullPage: true });

  await desk.goto(origin + '/?demo=1');
  await desk.evaluate(function () { localStorage.removeItem('varsa.portal.session.v1'); });
  await desk.reload();
  await signIn(desk, 'rich.x0423@gmail.com');
  assert.strictEqual(await desk.locator('.role-badge').textContent(), 'Store Support & Stocking');
  assert.deepStrictEqual(await toolNames(desk), ['My Shift', 'My Schedule & Hours', 'Store Tools', 'Training', 'My Pay & Documents', 'My Performance']);
  await desk.screenshot({ path: path.join(shots, 'portal-support-desktop.png'), fullPage: true });
  await desktop.close();

  var liveCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  var livePage = await liveCtx.newPage();
  watch(livePage, errors);
  var loginCalls = 0;
  await livePage.route('https://script.google.com/**', async function (route) {
    var body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
    if (body.action === 'login') {
      loginCalls += 1;
      await new Promise(function (resolve) { setTimeout(resolve, 900); });
      if ((body.payload && body.payload.password) !== 'good-pass') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'That password does not match. Try again.' }) });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          token: 'live-token',
          user: { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier', store: 'Thomasville Chevron' }
        })
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, updates: [], unread: 0, shifts: [] }) });
  });
  await livePage.goto(origin + '/');
  await livePage.evaluate(function () { localStorage.clear(); });
  await livePage.reload();
  await livePage.waitForSelector('#login-email');
  await livePage.fill('#login-email', 'miraclemcrae001@gmail.com');
  await livePage.fill('#login-password', 'bad-pass');
  await livePage.click('#login-submit');
  await livePage.waitForSelector('.flash');
  assert.ok((await livePage.locator('.flash').textContent()).indexOf('password') >= 0);
  await livePage.fill('#login-password', 'good-pass');
  await livePage.click('#login-submit');
  await livePage.waitForFunction(function () {
    var btn = document.getElementById('login-submit');
    return btn && btn.textContent.indexOf('Signing in...') >= 0;
  });
  assert.ok((await livePage.locator('#login-submit').textContent()).indexOf('Signing in...') >= 0);
  await livePage.waitForSelector('.user-name');
  assert.strictEqual(await livePage.locator('.user-name').textContent(), 'Miracle McRae');
  assert.strictEqual(loginCalls, 2);
  await liveCtx.close();

  await browser.close();
  server.close();
  if (errors.length) {
    console.error(errors.join('\n'));
    throw new Error('browser errors');
  }
  console.log('home.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
