/* Headless checks for the employee portal. Run: node portal/portal.browser.test.js
   Uses system Chrome through playwright-core. Serves this repo so demo mode can save. */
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
    if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    var file = path.normalize(path.join(root, decodeURIComponent(url)));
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
function demoDb(page) {
  return page.evaluate(function () { return JSON.parse(localStorage.getItem('varsa.portal.demo.v1') || '{}'); });
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var port = server.address().port;
  var url = 'http://127.0.0.1:' + port + '/portal/index.html?demo=1';
  var errors = [];
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  var context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var page = await context.newPage();
  watch(page, errors);
  page.setDefaultTimeout(30000);

  await page.goto(url);
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', 'miraclemcrae001@gmail.com');
  await page.click('#login-continue');
  await page.waitForSelector('#login-password');
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('.user-name');
  assert.ok((await page.locator('.user-name').innerText()).indexOf('Miracle McRae') >= 0);
  assert.deepStrictEqual(await page.locator('nav.nav button').allInnerTexts(), ['Pick Shifts', 'My Schedule', 'My Hours']);
  assert.strictEqual(await page.locator('[data-view="pick"]').getAttribute('aria-pressed'), 'true');
  await page.click('[data-view="hours"]');
  await page.waitForSelector('#hours-banner');
  var banner = await page.locator('#hours-banner').innerText();
  assert.strictEqual(banner, 'Review your hours every Monday by 8:00 AM (payroll cutoff — no amendments after).');
  assert.ok((await page.locator('#week-total').innerText()).indexOf('23.6') >= 0);
  assert.strictEqual(await page.locator('#export-csv').count(), 0);

  await page.click('[data-demo-role="manager"]');
  await page.waitForSelector('.user-name');
  assert.ok((await page.locator('.user-name').innerText()).indexOf('Jonathan Cowan') >= 0);
  assert.strictEqual(await page.locator('[data-view="approve"]').count(), 0);
  await page.click('[data-view="team"]');
  await page.waitForSelector('#export-csv');
  await page.waitForSelector('#team-hours tr[data-employee="Miracle McRae"]');
  await page.click('[data-view="review"]');
  await page.waitForSelector('a[href="../manager-tools/schedule.html"]');

  await page.click('[data-demo-role="admin"]');
  await page.waitForSelector('#accepting-picks');
  assert.ok((await page.locator('.user-name').innerText()).indexOf('Varun Shah') >= 0);
  assert.strictEqual(await page.locator('#accepting-picks').getAttribute('data-open'), 'true');
  assert.ok((await page.locator('[data-view="approve"]').innerText()).indexOf('Approve Picks (5)') >= 0);
  assert.ok(await page.locator('.btn.approve').first().isVisible());
  assert.ok(await page.locator('.btn.decline').first().isVisible());
  assert.ok(await page.locator('#reset-menu').isVisible());
  var logout = await page.locator('#logout').evaluate(function (el) {
    var s = getComputedStyle(el);
    return { bg: s.backgroundColor, color: s.color };
  });
  assert.strictEqual(logout.bg, 'rgb(255, 255, 255)', logout.bg);
  assert.ok(logout.color.indexOf('31, 42, 68') >= 0, logout.color);
  await page.evaluate(function () { window.scrollTo(0, 0); });
  await page.screenshot({ path: path.join(shots, 'admin-approve-picks.png') });
  await page.click('[data-view="departments"]');
  await page.waitForSelector('text=HR');
  assert.ok((await page.locator('body').innerText()).indexOf('Finance') >= 0);
  await page.click('[data-view="approve"]');

  await page.selectOption('#demo-person', 'allisonwatkins2394@gmail.com');
  await page.waitForSelector('.user-name');
  assert.ok((await page.locator('.user-name').innerText()).indexOf('Allison Watkins') >= 0);
  assert.strictEqual(await page.locator('[data-view="approve"]').count(), 0);
  await page.click('[data-view="pick"]');
  await page.waitForSelector('#hours-bar');
  assert.strictEqual(await page.locator('#hours-bar').getAttribute('data-hours'), '16.0');
  assert.ok((await page.locator('#hours-bar').innerText()).indexOf('Selected: 16h / 40h max') >= 0);

  assert.strictEqual(await page.locator('[data-slot-name="5 PM-7 PM"]').count(), 0);
  assert.strictEqual(await page.locator('[data-slot-name="12 PM-5 PM"]').count(), 0);
  assert.strictEqual(await page.locator('[data-slot-name="7 PM-12 AM"]').count(), 0);
  var extraMorning = page.locator('[data-date="2026-12-12"][data-slot-name="9 AM-1 PM"][data-store="Thomasville OutRun"]');
  assert.strictEqual(await extraMorning.locator('.guard').count(), 0);
  assert.strictEqual(await extraMorning.locator('button:disabled').count(), 0);
  assert.strictEqual(await page.locator('[data-date="2026-12-12"][data-slot-name="5 PM-10 PM"][data-store="Thomasville Chevron"]').count(), 1);
  assert.strictEqual(await page.locator('[data-date="2026-12-12"][data-slot-name="1 PM-9 PM"][data-store="Thomasville OutRun"]').count(), 1);

  var early = page.locator('[data-date="2026-12-09"][data-slot-name="6 AM-2 PM"][data-store="Thomasville Chevron"]');
  var restGuard = await early.locator('.guard').innerText();
  assert.ok(restGuard.indexOf('Need 8 hours of rest between shifts') >= 0, restGuard);
  assert.ok((await early.locator('.guard').getAttribute('data-guard-codes')).indexOf('rest_gap') >= 0);
  var guardColor = await page.locator('.guard').first().evaluate(function (el) {
    var s = getComputedStyle(el);
    return s.color + '|' + s.backgroundColor;
  });
  assert.ok(guardColor.indexOf('rgb(255, 0, 0)') < 0, guardColor);
  assert.ok(guardColor.indexOf('rgb(220, 38, 38)') < 0, guardColor);

  await page.locator('[data-date="2026-12-09"][data-slot-name="2 PM-10 PM"] [data-pick]').click();
  await page.waitForFunction(function () {
    var bar = document.querySelector('#hours-bar');
    return bar && bar.getAttribute('data-hours') === '24.0';
  });
  assert.ok((await page.locator('#hours-bar').innerText()).indexOf('Selected: 24h / 40h max') >= 0);
  assert.ok((await page.locator('[data-date="2026-12-09"][data-slot-name="2 PM-10 PM"]').innerText()).indexOf('You Picked (Pending)') >= 0);

  await page.locator('[data-date="2026-12-12"][data-slot-name="1 PM-9 PM"] [data-join-waitlist]').click();
  await page.waitForFunction(function () {
    var card = document.querySelector('[data-date="2026-12-12"][data-slot-name="1 PM-9 PM"]');
    return card && card.innerText.indexOf('Backup #1 Latrice Boykin') >= 0 && card.innerText.indexOf('Backup #3') >= 0;
  });

  await page.click('[data-demo-role="manager"]');
  await page.click('[data-view="review"]');
  var proposal = page.locator('[data-request-card][data-slot-name="2 PM-10 PM"]');
  await proposal.locator('[data-propose-email]').selectOption('triceboykin85@gmail.com');
  await proposal.locator('[data-propose-note]').fill('Cover from Latrice');
  await proposal.locator('[data-propose]').click();
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').innerText()).indexOf('Proposal saved') >= 0);

  await page.click('[data-demo-role="admin"]');
  await page.waitForSelector('#approvals');
  var approveCard = page.locator('[data-request-card][data-slot-name="2 PM-10 PM"]');
  await approveCard.locator('[data-approve]').click();
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').innerText()).indexOf('live Staff Schedule') >= 0);
  var employees = await page.locator('#week-overview').getAttribute('data-employees');
  assert.ok(employees.indexOf('Latrice Boykin') >= 0, employees);
  assert.ok(employees.indexOf('Miracle McRae') >= 0, employees);
  assert.ok(employees.indexOf('Jonathan Cowan') >= 0, employees);
  var published = await demoDb(page);
  var live = (published.published && published.published['2026-12-07']) || [];
  assert.ok(live.some(function (s) { return s.employee === 'Latrice Boykin' && s.shift_name === '2 PM-10 PM'; }));

  await page.locator('[data-promote]').click();
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').innerText()).indexOf('Backup #1') >= 0);

  var decline = page.locator('[data-request-card]', { hasText: 'Thu Dec 10' });
  await decline.locator('[data-decline]').click();
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').innerText()).indexOf('Declined') >= 0);

  await page.locator('#week-overview').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, 'week-overview.png') });

  await page.click('#week-next');
  await page.click('#edit-shifts-toggle');
  await page.waitForSelector('#add-slot');
  assert.ok((await page.locator('#week-label').innerText()).indexOf('Dec 14') >= 0);
  await page.fill('#new-name', 'Extra cover');
  await page.fill('#new-date', '2026-12-14');
  await page.selectOption('#new-store', 'Thomasville Chevron');
  await page.fill('#new-start', '09:00');
  await page.fill('#new-end', '13:00');
  await page.click('#add-slot');
  await page.waitForSelector('[data-slot-name="Extra cover"]');
  var added = await demoDb(page);
  var dec14 = added.weeks.filter(function (w) { return w.weekStart === '2026-12-14'; })[0];
  var dec7 = added.weeks.filter(function (w) { return w.weekStart === '2026-12-07'; })[0];
  assert.ok(dec14.slots.some(function (s) { return s.name === 'Extra cover'; }));
  assert.ok(!dec7.slots.some(function (s) { return s.name === 'Extra cover'; }));
  assert.strictEqual(dec7.slots.length, 49);

  await page.click('#week-prev');
  await page.waitForSelector('#week-label');
  assert.ok((await page.locator('#week-label').innerText()).indexOf('Dec 7') >= 0);

  await page.click('#reset-menu');
  await page.click('#reset-week');
  await page.waitForSelector('#confirm-reset-week');
  await page.check('#clear-pending');
  await page.click('#confirm-reset-week-go');
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').innerText()).indexOf('Week reset') >= 0);
  var resetDb = await demoDb(page);
  var resetWeek = resetDb.weeks.filter(function (w) { return w.weekStart === '2026-12-07'; })[0];
  assert.strictEqual(resetWeek.status, 'open');
  var stillPending = resetDb.requests.filter(function (r) {
    return r.weekStart === '2026-12-07' && (r.status === 'submitted' || r.status === 'proposed');
  });
  assert.strictEqual(stillPending.length, 0);
  assert.ok(resetDb.requests.some(function (r) { return r.weekStart === '2026-12-07' && r.status === 'approved'; }));
  assert.ok((resetDb.published['2026-12-07'] || []).some(function (s) { return s.employee === 'Miracle McRae'; }));

  await page.click('#reset-password');
  await page.waitForSelector('#reset-password-email');
  await page.selectOption('#reset-password-email', 'mccalln8@gmail.com');
  await page.click('#confirm-reset-password-go');
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').innerText()).indexOf('Password cleared') >= 0);
  var users = (await demoDb(page)).users;
  assert.ok(!users.some(function (u) { return u.email === 'mccalln8@gmail.com'; }));

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  var phone = await mobile.newPage();
  var phoneErrors = [];
  watch(phone, phoneErrors);
  await phone.goto(url);
  await phone.waitForSelector('[data-demo-role="cashier"]');
  await phone.click('[data-demo-role="cashier"]');
  await phone.waitForSelector('#hours-bar');
  assert.strictEqual(await phone.locator('[data-view="pick"]').getAttribute('aria-pressed'), 'true');
  var width = await phone.evaluate(function () {
    return { scroll: document.documentElement.scrollWidth, inner: window.innerWidth };
  });
  assert.ok(width.scroll <= width.inner + 1, JSON.stringify(width));
  await phone.screenshot({ path: path.join(shots, 'cashier-pick-shifts-mobile.png') });

  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(phoneErrors, []);
  await browser.close();
  server.close();
  console.log('portal.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
