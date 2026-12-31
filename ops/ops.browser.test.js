/* Headless checks for the approved portal operations screens.
   Run: node ops/ops.browser.test.js */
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
async function signIn(page, email) {
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('.user-name, [data-tool="cashier-tools"]');
}
function watch(page, errors) {
  page.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  page.on('console', function (msg) {
    if (msg.type() !== 'error') return;
    var loc = '';
    try { loc = (msg.location() && msg.location().url) || ''; } catch (e) {}
    errors.push(msg.text() + ' ' + loc);
  });
  page.on('response', function (res) {
    if (res.status() === 404) errors.push('404 ' + res.url());
  });
}

async function main() {
  if (!fs.existsSync(playwrightPath)) throw new Error('playwright-core missing');
  var playwright = require(playwrightPath);
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await playwright.chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  var errors = [];
  var context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  var page = await context.newPage();
  watch(page, errors);
  page.setDefaultTimeout(20000);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await signIn(page, 'miraclemcrae001@gmail.com');
  await page.waitForSelector('[data-tool="cashier-tools"]');
  assert.deepStrictEqual(await page.locator('.tool b').allTextContents(), ['Complete the Daily Checklist', 'Cashier Tools', 'My Schedule', 'My Hours', 'Training', 'Training Videos', 'Pay Stubs & Documents', 'Personal Expense Reimbursement']);
  assert.ok(await page.locator('#help').count() === 1);
  await page.screenshot({ path: path.join(shots, 'ops-cashier-home-mobile.png'), fullPage: true });

  await page.goto(origin + '/board/?demo=1');
  await page.waitForSelector('#login-email, [data-tool="cashier-tools"], h1');
  assert.ok((await page.url()).indexOf('/board/') === -1 || (await page.locator('#week-grid').count()) === 0);

  await page.goto(origin + '/cashier-ops/?demo=1');
  await page.waitForSelector('[data-tool="shift-start"]');
  var opsNames = await page.locator('.tool b').allTextContents();
  assert.ok(opsNames.indexOf('Daily Shift Checklist') >= 0);
  assert.ok(opsNames.indexOf('Item Photo Count') === -1);
  assert.ok(opsNames.indexOf('High-Value Sales ($30+)') >= 0);
  assert.ok(opsNames.indexOf('Manager View') === -1);
  await page.screenshot({ path: path.join(shots, 'ops-cashier-tools-mobile.png'), fullPage: true });

  await page.click('[data-tool="shift-start"]');
  await page.waitForSelector('#signedAs');
  await page.waitForSelector('#progressCount');
  assert.ok((await page.locator('body').textContent()).indexOf('Daily Shift Checklist') >= 0);
  assert.ok((await page.locator('#signedAs').textContent()).indexOf('Miracle McRae') >= 0);
  assert.ok((await page.locator('body').textContent()).indexOf('Call management') >= 0 || (await page.locator('h1').textContent()).indexOf('Daily Shift Checklist') >= 0);
  await page.screenshot({ path: path.join(shots, 'ops-start-shift-mobile.png'), fullPage: true });

  await page.goto(origin + '/sales/?demo=1');
  await page.waitForSelector('#sale-amount');
  await page.fill('#sale-amount', '44.99');
  await page.fill('#sale-receipt', '48291');
  await page.fill('#sale-time', '10:14');
  await page.fill('#sale-what', 'Bluetooth speaker');
  await page.click('#save-sale');
  await page.waitForSelector('.row');
  assert.ok((await page.locator('body').textContent()).indexOf('48291') >= 0);

  await page.goto(origin + '/orders/?demo=1');
  await page.waitForSelector('#order-item');
  await page.fill('#order-item', 'Hand Towel');
  await page.click('#save-order');
  await page.waitForSelector('[data-order]');

  await page.goto(origin + '/tickets/?demo=1');
  await page.waitForSelector('#ticket-text');
  await page.click('[data-cat="Scheduling"]');
  await page.fill('#ticket-text', 'Need Saturday morning off');
  await page.click('#save-ticket');
  await page.waitForSelector('[data-ticket]');

  await page.goto(origin + '/?demo=1');
  await page.click('#logout');
  await signIn(page, 'danellj22@gmail.com');
  await page.waitForSelector('[data-tool="manager-view"]');
  await page.click('[data-tool="manager-view"]');
  await page.waitForSelector('[data-manager-tool="Scheduling Board"]');
  await page.waitForSelector('[data-manager-tool="Daily Deposit"]');
  await page.waitForSelector('[data-manager-tool="Cashier Daily Checklist Logs"]');
  await page.waitForSelector('[data-manager-tool="Cashier Expense Reimbursements"]');
  await page.screenshot({ path: path.join(shots, 'ops-manager-mobile.png'), fullPage: true });

  await page.goto(origin + '/deposit/?demo=1');
  await page.waitForSelector('#shift-grid');
  assert.ok((await page.locator('body').textContent()).indexOf('Count only the cash being dropped') >= 0);
  await page.fill('#business-date', '2026-12-20');
  await page.waitForSelector('#business-dow');
  assert.ok((await page.locator('#business-dow').textContent()).indexOf('Sunday') >= 0);
  var dropLabels = await page.locator('[data-shift-card="0"] label').allTextContents();
  assert.ok(dropLabels[0].indexOf('Whose drop is it?') >= 0, dropLabels.join(' | '));
  assert.ok(dropLabels.indexOf('Start Time') > dropLabels.indexOf('Whose drop is it?'));
  assert.ok(dropLabels.indexOf('Deposit Bag #') > dropLabels.indexOf('End Time'));
  await page.selectOption('[data-shift="0"][data-field="email"]', 'allisonwatkins2394@gmail.com');
  await page.fill('[data-shift="0"][data-field="start"]', '23:30');
  await page.fill('[data-shift="0"][data-field="end"]', '06:00');
  await page.fill('[data-shift="0"][data-bill="50"]', '1');
  await page.fill('[data-shift="0"][data-bill="20"]', '3');
  await page.fill('[data-shift="0"][data-bill="10"]', '9');
  await page.fill('[data-shift="0"][data-bill="1"]', '9');
  await page.waitForFunction(function () {
    return (document.querySelector('[data-shift-total="0"]') || {}).textContent.indexOf('$209.00') >= 0;
  });
  assert.ok((await page.locator('[data-shift-total="0"]').textContent()).indexOf('Drop Total') >= 0);
  await page.click('#add-shift');
  await page.waitForSelector('[data-shift-card="1"]');
  await page.fill('[data-shift="1"][data-field="start"]', '06:00');
  await page.fill('[data-shift="1"][data-field="end"]', '14:00');
  await page.selectOption('[data-shift="1"][data-field="email"]', 'lissimone700@gmail.com');
  await page.fill('[data-shift="1"][data-bill="100"]', '4');
  await page.fill('#modisoft', '607.36');
  await page.fill('#already-deposited', '209');
  await page.fill('#carryover', '83');
  await page.waitForFunction(function () {
    return (document.getElementById('store-daily-total') || {}).textContent.indexOf('Store Daily Total') >= 0 &&
      (document.getElementById('store-daily-total') || {}).textContent.indexOf('$609.00') >= 0;
  });
  assert.ok((await page.locator('#variance-value').textContent()).indexOf('$1.64') >= 0);
  assert.ok((await page.locator('#bank-total').textContent()).indexOf('$483.00') >= 0);
  await page.fill('#manager-name', 'Jonathan Cowan');
  await page.fill('#manager-date', '2026-12-20');
  await page.click('#save-deposit');
  await page.waitForSelector('[data-load-date="2026-12-20"]');
  await page.reload();
  await page.waitForSelector('[data-load-date="2026-12-20"]');
  await page.click('#daily-history tr[data-load-date="2026-12-20"] td:nth-child(2)');
  await page.waitForSelector('[data-shift="0"][data-bill="20"]');
  assert.strictEqual(await page.locator('[data-shift="0"][data-bill="20"]').inputValue(), '3');
  await page.click('[data-store="Thomasville Outrun"]');
  await page.waitForSelector('#shift-grid');
  assert.ok((await page.locator('body').textContent()).indexOf('Ruby') >= 0);
  await page.screenshot({ path: path.join(shots, 'ops-deposit-mobile.png'), fullPage: true });
  await page.click('[data-store="Thomasville Chevron"]');
  await page.waitForSelector('#shift-grid');

  await page.goto(origin + '/board/?demo=1');
  await page.waitForSelector('#week-grid');
  await page.click('[data-store="Thomasville Outrun"]');
  await page.waitForSelector('#week-grid');
  await page.locator('[data-date="2026-12-28"] [data-gap]').first().click();
  await page.waitForSelector('#shift-employee');
  await page.selectOption('#shift-employee', 'niccoleanderson@myyahoo.com');
  await page.fill('#shift-start', '05:00');
  await page.fill('#shift-end', '10:00');
  await page.click('#assign-shift');
  await page.waitForSelector('[data-shift]');
  await page.click('[data-shift]');
  await page.waitForSelector('#add-another-employee');
  assert.ok((await page.locator('#add-another-employee').textContent()).indexOf('Add Another Employee') >= 0);
  await page.click('#add-another-employee');
  await page.waitForSelector('#modal-title');
  assert.strictEqual(await page.locator('#modal-title').textContent(), 'Add Another Employee');
  assert.strictEqual(await page.locator('#shift-start').inputValue(), '05:00');
  assert.strictEqual(await page.locator('#shift-end').inputValue(), '10:00');
  await page.selectOption('#shift-employee', 'miraclemcrae001@gmail.com');
  await page.waitForSelector('#overlap-notice:not([hidden])');
  assert.ok((await page.locator('#overlap-heading').textContent()).indexOf('Adding Another Employee to the Same Shift') >= 0);
  assert.ok((await page.locator('#overlap-kicker').textContent()).indexOf('2nd Employee on Same Shift') >= 0);
  assert.ok((await page.locator('#overlap-copy').textContent()).indexOf('You are adding Miracle McRae to the same shift as Nicole Anderson') >= 0);
  assert.strictEqual(await page.locator('#assign-shift').textContent(), 'Confirm: Add 2nd Employee');
  assert.strictEqual(await page.locator('#assign-shift').isDisabled(), true);
  await page.locator('#assign-shift').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, 'multi_employee_shift_warning.png') });
  await page.click('[data-reason="Stocking"]');
  await page.waitForFunction(function () {
    var btn = document.getElementById('assign-shift');
    return btn && !btn.disabled && btn.textContent.indexOf('Confirm: Add 2nd Employee') >= 0;
  });
  await page.click('#assign-shift');
  await page.waitForSelector('.staff-badge');
  assert.ok((await page.locator('.staff-badge').first().textContent()).indexOf('2 staff') >= 0);
  await page.click('#save-draft');
  await page.waitForFunction(function () {
    return (document.getElementById('draft-status') || {}).textContent.indexOf('Draft saved at') >= 0;
  });
  var afterDraft = await page.evaluate(function () { return JSON.parse(localStorage.getItem('varsa.ops.v1') || '{}'); });
  assert.ok((afterDraft.shiftsDraft || []).length >= 2);
  assert.strictEqual((afterDraft.shiftsLive || []).length, 0);
  await page.reload();
  await page.waitForSelector('#week-grid');
  assert.ok((await page.locator('#draft-status').textContent()).indexOf('Draft saved at') >= 0);
  await page.click('[data-store="Thomasville Chevron"]');
  await page.waitForSelector('#week-grid');
  await page.evaluate(function () {
    var data = JSON.parse(localStorage.getItem('varsa.ops.v1') || '{}');
    data.shiftsDraft = [];
    data.shiftsLive = [];
    data.draftDirty = false;
    data.draftSavedAt = '';
    localStorage.setItem('varsa.ops.v1', JSON.stringify(data));
  });
  await page.reload();
  await page.waitForSelector('#week-grid');
  assert.strictEqual(await page.locator('#shift-name').count(), 0);
  assert.ok((await page.locator('#week-label').textContent()).indexOf('Mon Dec 28') >= 0);
  assert.ok((await page.locator('#store-cap-value').textContent()).indexOf('168.0') >= 0);
  assert.ok((await page.locator('#hours-caps').textContent()).indexOf('6 AM – 6 AM') >= 0);
  assert.ok((await page.locator('#time-axis').textContent()).indexOf('6 AM') >= 0);
  assert.ok((await page.locator('#time-axis').textContent()).indexOf('2 AM') >= 0);
  assert.ok((await page.locator('#employee-caps').textContent()).indexOf('Sabrina Williams') >= 0);
  assert.ok((await page.locator('[data-gap]').count()) >= 7);
  assert.strictEqual((await page.locator('body').textContent()).indexOf('5:00 AM–6:00 AM'), -1);
  await page.locator('[data-date="2026-12-28"] [data-gap]').first().click();
  await page.waitForSelector('#shift-employee');
  assert.strictEqual(await page.locator('#shift-date').inputValue(), '2026-12-28');
  assert.strictEqual(await page.locator('#shift-start').inputValue(), '06:00');
  assert.strictEqual(await page.locator('#shift-end').inputValue(), '06:00');
  await page.selectOption('#shift-employee', 'sabrinawilliams849@gmail.com');
  await page.fill('#shift-start', '14:00');
  await page.fill('#shift-end', '21:00');
  await page.waitForFunction(function () {
    return (document.getElementById('cap-preview') || {}).textContent.indexOf('under 40h cap') >= 0;
  });
  assert.ok((await page.locator('#gap-remain').textContent()).indexOf('Remaining Gap') >= 0);
  await page.fill('#task-title', 'Restock 20oz Coke in cooler room');
  await page.click('#assign-shift');
  await page.waitForSelector('[data-shift]');
  assert.ok((await page.locator('body').textContent()).indexOf('Sabrina Williams') >= 0);
  await page.click('[data-shift]');
  await page.waitForSelector('#add-another-employee');
  assert.ok((await page.locator('body').textContent()).indexOf('Locked') >= 0);
  await page.click('#add-another-employee');
  await page.waitForSelector('#shift-employee');
  await page.selectOption('#shift-employee', 'lissimone700@gmail.com');
  await page.waitForSelector('#overlap-notice:not([hidden])');
  assert.ok((await page.locator('#overlap-heading').textContent()).indexOf('Adding Another Employee to the Same Shift') >= 0);
  assert.strictEqual(await page.locator('#assign-shift').isDisabled(), true);
  await page.click('[data-reason="Cooler Room"]');
  await page.click('#assign-shift');
  await page.waitForSelector('.badge');
  assert.ok((await page.locator('#overlap-count').textContent()).indexOf('1 Overlap') >= 0);
  assert.ok((await page.locator('#draft-status').textContent()).indexOf('Unsaved changes') >= 0);
  await page.click('#save-draft');
  await page.waitForFunction(function () {
    return (document.getElementById('draft-status') || {}).textContent.indexOf('Draft saved at') >= 0;
  });
  var savedDraft = await page.evaluate(function () { return JSON.parse(localStorage.getItem('varsa.ops.v1') || '{}'); });
  assert.ok((savedDraft.shiftsDraft || []).length >= 2);
  assert.strictEqual((savedDraft.shiftsLive || []).length, 0);
  await page.click('#publish');
  await page.waitForSelector('[data-mode="live"][aria-pressed="true"]');
  assert.strictEqual(await page.locator('#assign-shift').count(), 0);
  await page.screenshot({ path: path.join(shots, 'ops-board-mobile.png'), fullPage: true });

  await page.goto(origin + '/sales/?demo=1');
  await page.waitForSelector('[data-verify]');
  await page.click('[data-verify]');
  await page.goto(origin + '/scorecard/?demo=1');
  await page.waitForSelector('[data-score]');
  assert.ok((await page.locator('body').textContent()).indexOf('pts') >= 0);
  await page.screenshot({ path: path.join(shots, 'ops-scorecard-mobile.png'), fullPage: true });

  await page.goto(origin + '/orders/?demo=1');
  await page.waitForSelector('[data-advance]');
  await page.click('[data-advance]');
  assert.ok((await page.locator('body').textContent()).indexOf('Ordered') >= 0);

  await page.goto(origin + '/checklists/?demo=1');
  await page.waitForSelector('#add-item');
  await page.fill('#new-item', 'Check cooler door seals');
  await page.click('#add-item');
  await page.waitForSelector('[data-edit]');
  var titles = await page.locator('[data-title]').evaluateAll(function (nodes) { return nodes.map(function (n) { return n.value; }); });
  assert.ok(titles.indexOf('Check cooler door seals') >= 0);

  await page.goto(origin + '/pricing/?demo=1');
  await page.waitForSelector('#save-price');
  await page.fill('#price-barcode', '012000001291');
  await page.fill('#price-item', 'Pepsi 20oz');
  await page.fill('#price-old', '2.49');
  await page.fill('#price-new', '2.69');
  await page.click('#save-price');
  await page.waitForSelector('[data-price]');

  await page.goto(origin + '/tickets/?demo=1');
  await page.waitForSelector('[data-resolve]');
  await page.click('[data-progress]');
  await page.click('[data-resolve]');
  assert.ok((await page.locator('body').textContent()).indexOf('Resolved') >= 0);

  await page.goto(origin + '/onboarding/?demo=1');
  await page.waitForSelector('.card');
  assert.ok((await page.locator('body').textContent()).indexOf('Onboarding') >= 0);

  var desk = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var dpage = await desk.newPage();
  watch(dpage, errors);
  await dpage.goto(origin + '/?demo=1');
  await dpage.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true, token: 'demo:danellj22@gmail.com', exp: Date.now() + 3600000,
      user: { email: 'danellj22@gmail.com', name: 'Store Manager', role: 'manager', title: 'Store Manager' }
    }));
  });
  await dpage.goto(origin + '/board/?demo=1');
  await dpage.waitForSelector('#week-grid');
  await dpage.evaluate(function () {
    var data = {
      checklists: { start: [], end: [] },
      progress: {},
      shiftsLive: [],
      shiftsDraft: [
        { id: 'chev-am', store: 'Thomasville Chevron', date: '2026-12-28', start: '06:00', end: '14:00', name: 'Felicity Moore', email: 'lissimone700@gmail.com', assigned: true, tasks: [] },
        { id: 'chev-pm', store: 'Thomasville Chevron', date: '2026-12-28', start: '14:00', end: '22:00', name: 'Sabrina Williams', email: 'sabrinawilliams849@gmail.com', assigned: true, tasks: [] },
        { id: 'chev-on', store: 'Thomasville Chevron', date: '2026-12-28', start: '22:00', end: '06:00', name: 'Porshia Robinson', email: 'porshia_robinson10@yahoo.com', assigned: true, tasks: [] }
      ],
      sales: [], orders: [], prices: [], tickets: [], onboarding: [], deposits: [], publishedAt: ''
    };
    localStorage.setItem('varsa.ops.v1', JSON.stringify(data));
  });
  await dpage.reload();
  await dpage.waitForSelector('#week-grid');
  var monday = dpage.locator('[data-date="2026-12-28"]');
  assert.ok((await monday.textContent()).indexOf('24.0 / 24.0 hrs filled') >= 0);
  assert.ok((await monday.textContent()).indexOf('Porshia Robinson') >= 0);
  assert.ok((await monday.textContent()).indexOf('10:00 PM–6:00 AM') >= 0);
  assert.strictEqual(await monday.locator('[data-gap]').count(), 0);
  assert.strictEqual((await monday.textContent()).indexOf('EMPTY'), -1);
  await dpage.screenshot({ path: path.join(shots, 'chevron_24h_timeline.png'), fullPage: true });
  await dpage.evaluate(function () {
    var raw = JSON.parse(localStorage.getItem('varsa.ops.v1') || '{}');
    raw.shiftsDraft = (raw.shiftsDraft || []).filter(function (s) { return s.id !== 'chev-on'; });
    localStorage.setItem('varsa.ops.v1', JSON.stringify(raw));
  });
  await dpage.reload();
  await dpage.waitForSelector('[data-date="2026-12-28"] [data-gap]');
  await dpage.locator('[data-date="2026-12-28"] [data-gap]').click();
  await dpage.waitForSelector('#shift-employee');
  assert.strictEqual(await dpage.locator('#modal-title').textContent(), 'Fill Empty Gap');
  assert.strictEqual(await dpage.locator('#shift-start').inputValue(), '22:00');
  assert.strictEqual(await dpage.locator('#shift-end').inputValue(), '06:00');
  assert.ok((await dpage.locator('#cap-preview').textContent()).indexOf('8.0 hrs') >= 0);
  await dpage.click('#modal-cancel');
  await dpage.click('[data-store="Thomasville Outrun"]');
  await dpage.waitForSelector('#week-grid');
  assert.ok((await dpage.locator('#hours-caps').textContent()).indexOf('5 AM – midnight') >= 0);
  await dpage.evaluate(function () {
    var data = JSON.parse(localStorage.getItem('varsa.ops.v1') || '{}');
    data.shiftsDraft = [
      { id: 'out-am', store: 'Thomasville Outrun', date: '2026-12-28', start: '05:00', end: '13:00', name: 'Allison Watkins', email: 'allisonwatkins2394@gmail.com', assigned: true, tasks: [] },
      { id: 'out-late', store: 'Thomasville Outrun', date: '2026-12-28', start: '19:00', end: '00:00', name: 'Felicity Moore', email: 'lissimone700@gmail.com', assigned: true, tasks: [] },
      { id: 'out-11', store: 'Thomasville Outrun', date: '2026-12-29', start: '19:00', end: '23:00', name: 'Sabrina Williams', email: 'sabrinawilliams849@gmail.com', assigned: true, tasks: [] }
    ];
    localStorage.setItem('varsa.ops.v1', JSON.stringify(data));
  });
  await dpage.reload();
  await dpage.waitForSelector('[data-date="2026-12-28"]');
  assert.ok((await dpage.locator('[data-date="2026-12-28"]').textContent()).indexOf('Allison Watkins') >= 0);
  assert.ok((await dpage.locator('[data-date="2026-12-28"]').textContent()).indexOf('7:00 PM–12:00 AM') >= 0);
  assert.ok((await dpage.locator('[data-date="2026-12-29"]').textContent()).indexOf('7:00 PM–11:00 PM') >= 0);
  await dpage.screenshot({ path: path.join(shots, 'ops-board-desktop.png'), fullPage: true });
  await dpage.goto(origin + '/manager/?demo=1');
  await dpage.waitForSelector('[data-manager-tool="Daily Deposit"]');
  await dpage.screenshot({ path: path.join(shots, 'ops-manager-desktop.png'), fullPage: true });
  await dpage.goto(origin + '/deposit/?demo=1');
  await dpage.waitForSelector('#add-shift');
  await dpage.screenshot({ path: path.join(shots, 'ops-deposit-desktop.png'), fullPage: true });

  await browser.close();
  server.close();
  var real = errors.filter(function (e) { return !/favicon|net::ERR|404 .*favicon/i.test(e); });
  if (real.length) {
    console.error(real.join('\n'));
    throw new Error('browser errors');
  }
  console.log('ops/ops.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
