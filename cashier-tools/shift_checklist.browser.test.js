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
var CASHIER = { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier' };
var MANAGER = { email: 'varun.shah@gmail.com', name: 'Varun Shah', role: 'admin', title: 'Service Delivery Leader' };
var NEW_HIRE = { email: 'newcashier@example.com', name: 'New Cashier', role: 'cashier', title: 'Cashier' };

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

function mockPortal(page, state) {
  return page.route('https://script.google.com/**', async function (route) {
    var req = route.request();
    var raw = req.postData() || '{}';
    var data = {};
    try { data = JSON.parse(raw); } catch (e) { data = {}; }
    if (data.action === 'lookup') {
      var email = String((data.payload && data.payload.email) || '').toLowerCase();
      if (email === CASHIER.email) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, found: true, hasPassword: true, name: CASHIER.name }) });
      if (email === MANAGER.email) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, found: true, hasPassword: true, name: MANAGER.name }) });
      if (email === NEW_HIRE.email) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, found: true, hasPassword: false, name: NEW_HIRE.name }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, found: false }) });
    }
    if (data.action === 'login') {
      var loginEmail = String((data.payload && data.payload.email) || '').toLowerCase();
      var password = String((data.payload && data.payload.password) || '');
      var user = loginEmail === CASHIER.email ? CASHIER : (loginEmail === MANAGER.email ? MANAGER : null);
      if (!user || password !== 'portal-demo') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'That password does not match. Try again.' }) });
      }
      state.token = 'tok-' + user.email;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, token: state.token, user: user }) });
    }
    if (data.action === 'register') {
      var regEmail = String((data.payload && data.payload.email) || '').toLowerCase();
      if (regEmail !== NEW_HIRE.email) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'That email is not on the active Varsa Group roster.' }) });
      }
      state.token = 'tok-' + NEW_HIRE.email;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, token: state.token, user: NEW_HIRE }) });
    }
    if (data.action === 'load') {
      var token = String((data.payload && data.payload.token) || '');
      if (token === 'tok-' + CASHIER.email) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, token: token, user: CASHIER }) });
      if (token === 'tok-' + MANAGER.email) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, token: token, user: MANAGER }) });
      if (token === 'tok-' + NEW_HIRE.email) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, token: token, user: NEW_HIRE }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'Sign in again.' }) });
    }
    if (data.form === 'shift_checklist') {
      state.submitted = data;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rows: [] }) });
  });
}

async function signIn(page, email, password) {
  await page.waitForSelector('#loginEmail');
  await page.fill('#loginEmail', email);
  await page.click('#loginSubmit');
  await page.waitForSelector('#loginPassword');
  await page.fill('#loginPassword', password);
  await page.click('#loginSubmit');
  await page.waitForSelector('#signedAs');
}

async function fillMinimalSubmit(page) {
  var ids = await page.locator('[data-task]').evaluateAll(function (nodes) {
    return nodes.map(function (n) { return n.getAttribute('data-task'); });
  });
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i];
    if (id === 'started-300') {
      await page.click('[data-task="started-300"] [data-set="started_300"][data-val="Yes"]');
      continue;
    }
    if (id === 'cig-match') {
      await page.click('[data-task="cig-match"] [data-set="cig_match"][data-val="Yes"]');
      continue;
    }
    if (id === 'cooler-temp') {
      await page.click('[data-task="cooler-temp"] [data-status="Done"]');
      await page.evaluate(function () {
        var st = window.VARSA_SHIFT_CHECKLIST.state;
        st.fields.cooler_temp = '36';
        st.fields.cooler_in = '08:00';
        st.fields.cooler_out = '08:20';
        st.answers['cooler-temp'] = 'Done';
        window.VARSA_SHIFT_CHECKLIST.refresh();
      });
      continue;
    }
    if (id === 'extra-tasks') {
      await page.click('[data-task="extra-tasks"] [data-status="Done"]');
      await page.fill('[data-input="esm_tasks"]', 'Face the chip aisle');
      continue;
    }
    var done = page.locator('[data-task="' + id + '"] [data-status="Done"]');
    if (await done.count()) await done.click();
  }
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  if (!fs.existsSync(playwrightPath)) throw new Error('playwright-core missing at ' + playwrightPath);
  var playwright = require(playwrightPath);
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await playwright.chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  var errors = [];
  var api = { token: '', submitted: null };

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await mobile.newPage();
  page.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  page.setDefaultTimeout(20000);
  await mockPortal(page, api);

  await page.goto(origin + '/cashier-tools/shift_checklist.html');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#loginCard');
  var body = await text(page);
  assert.ok(body.indexOf('Daily Shift Checklist') >= 0);
  assert.ok(body.indexOf('Sign in') >= 0);
  assert.strictEqual(await page.locator('#appShell').isHidden(), true);
  assert.strictEqual(/\bESM\b/.test(body), false);
  assert.strictEqual(/scratcher|lottery/i.test(body), false);
  await page.screenshot({ path: path.join(shots, 'shift-checklist-login-mobile.png'), fullPage: true });

  await page.fill('#loginEmail', NEW_HIRE.email);
  await page.click('#loginSubmit');
  await page.waitForSelector('#loginPassword2');
  assert.ok((await text(page)).indexOf('First time for New Cashier') >= 0);
  await page.fill('#loginPassword', 'portal-demo');
  await page.fill('#loginPassword2', 'portal-demo');
  await page.click('#loginSubmit');
  await page.waitForSelector('#signedAs');
  assert.strictEqual(await page.locator('#signedAs').textContent(), 'Signed in as New Cashier');
  await page.click('#signOutBtn');
  await page.waitForSelector('#loginCard');

  await signIn(page, CASHIER.email, 'portal-demo');
  assert.strictEqual(await page.locator('#signedAs').textContent(), 'Signed in as Miracle McRae');
  assert.strictEqual(await page.locator('#cashierName').inputValue(), 'Miracle McRae');
  assert.strictEqual(await page.locator('#cashierEmail').inputValue(), CASHIER.email);
  assert.strictEqual(await page.locator('#cashierName').getAttribute('readonly'), '');
  await page.screenshot({ path: path.join(shots, 'shift-checklist-mobile.png'), fullPage: true });

  await page.click('[data-store-btn="Thomasville Chevron"]');
  await page.click('[data-shift-btn="Day"]');
  await page.waitForSelector('[data-task="clock-in"]');
  body = await text(page);
  assert.ok(body.indexOf('NGTeco') >= 0);
  assert.ok(body.indexOf('Starting till exactly $300?') >= 0);
  assert.ok(body.indexOf('Ice box stocked with ice bags') >= 0);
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
  await page.waitForSelector('#signedAs');
  await page.waitForSelector('[data-task="clock-in"]');
  assert.strictEqual(await page.locator('#cashierName').inputValue(), 'Miracle McRae');
  assert.ok((await page.locator('[data-task="clock-in"] .st.on').textContent()).indexOf('Done') >= 0);
  assert.ok((await page.locator('[data-task="comm-book"] .st.on').textContent()).indexOf('Not Done') >= 0);
  assert.strictEqual(await page.locator('[data-reason="comm-book"]').inputValue(), 'Book was in the office');
  assert.strictEqual(await page.locator('[data-input="start_actual"]').inputValue(), '287.50');
  assert.ok((await page.locator('#progressCount').textContent()).indexOf('completed') >= 0);
  assert.ok(beforeReload.indexOf('completed') >= 0);

  await page.click('[data-store-btn="Thomasville OutRun"]');
  await page.click('[data-shift-btn="Night"]');
  await page.check('#dailyClose');
  body = await text(page);
  assert.ok(body.indexOf('OutRun: morning lock box code rotated') >= 0);
  assert.ok(body.indexOf('Full proper washroom cleaning by 10:30 PM') >= 0);
  assert.ok(body.indexOf('11:00 PM store close') >= 0);
  assert.ok(body.indexOf('OutRun end-of-day closing') >= 0);
  assert.strictEqual(body.indexOf('clock out at 11:58'), -1);

  await page.click('[data-store-btn="Thomasville Chevron"]');
  await page.click('[data-shift-btn="Night"]');
  body = await text(page);
  assert.ok(body.indexOf('clock out at 11:58 PM') >= 0);
  assert.ok(body.indexOf('deeper coffee and fountain cleaning') >= 0);
  assert.strictEqual(body.indexOf('OutRun: morning lock box'), -1);

  await page.click('[data-shift-btn="Day"]');
  await page.uncheck('#dailyClose');
  await fillMinimalSubmit(page);
  await page.click('#submitBtn');
  await page.waitForFunction(function () { return document.getElementById('toast').textContent.indexOf('Sent!') >= 0; });
  assert.ok(api.submitted);
  assert.strictEqual(api.submitted.cashier, 'Miracle McRae');
  assert.strictEqual(api.submitted.email, CASHIER.email);
  assert.ok(String(api.submitted.completion_summary).indexOf('completed') >= 0);
  assert.ok(api.submitted.checklist_details_json);

  await page.click('#signOutBtn');
  await page.waitForSelector('#loginCard');
  assert.strictEqual(await page.evaluate(function () { return localStorage.getItem('varsa.portal.session.v1'); }), null);

  await page.evaluate(function (session) {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify(session));
  }, { demo: false, token: 'tok-' + CASHIER.email, user: CASHIER, exp: Date.now() + 3600000 });
  await page.reload();
  await page.waitForSelector('#signedAs');
  assert.strictEqual(await page.locator('#loginCard').isHidden(), true);
  assert.strictEqual(await page.locator('#cashierName').inputValue(), 'Miracle McRae');

  await page.goto(origin + '/cashier-tools/shift_checklist.html?kind=end');
  await page.waitForSelector('#end-of-shift');
  assert.ok(await page.locator('#end-of-shift').evaluate(function (el) { return el.open; }));

  await page.goto(origin + '/shift/?kind=end');
  await page.waitForSelector('#signedAs');
  assert.ok((page.url()).indexOf('shift_checklist.html') >= 0);

  var desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  var dpage = await desktop.newPage();
  dpage.on('pageerror', function (err) { errors.push(String(err && err.message ? err.message : err)); });
  var deskApi = { token: '', submitted: null };
  await mockPortal(dpage, deskApi);
  await dpage.goto(origin + '/cashier-tools/shift_checklist.html');
  await dpage.evaluate(function () { localStorage.clear(); });
  await dpage.reload();
  await signIn(dpage, MANAGER.email, 'portal-demo');
  assert.strictEqual(await dpage.locator('#signedAs').textContent(), 'Signed in as Varun Shah');
  await dpage.screenshot({ path: path.join(shots, 'shift-checklist-desktop.png'), fullPage: true });

  var uiFiles = [
    'cashier-tools/shift_checklist.html', 'cashier-tools/shift_checklist.js', 'cashier-tools/portal_auth.js',
    'cashier-tools/till_close.html', 'cashier-tools/fuel_price.html', 'cashier-tools/index.html', 'home-tools.js', 'links.js',
    'manager-tools/index.html', 'manager-tools/shift_check.html', 'manager-tools/todays_plan.html',
    'manager-tools/post_audit.html', 'manager-tools/cashier_activity.html'
  ];
  uiFiles.forEach(function (file) {
    var src = fs.readFileSync(path.join(root, file), 'utf8');
    assert.strictEqual(/\bESM\b/.test(src), false, file + ' still has ESM');
  });
  assert.ok(fs.readFileSync(path.join(root, 'cashier-tools/portal_auth.js'), 'utf8').indexOf("SESSION_KEY = 'varsa.portal.session.v1'") >= 0);
  assert.ok(fs.readFileSync(path.join(root, 'cashier-tools/shift_checklist.html'), 'utf8').indexOf('../portal/config.js') >= 0);

  assert.deepStrictEqual(errors, []);
  await browser.close();
  server.close();
  console.log('cashier-tools/shift_checklist.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
