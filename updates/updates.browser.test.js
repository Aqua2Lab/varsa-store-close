/* Headless checks for Today's Updates, read receipts, and the Home schedule snippet.
   Run: node updates/updates.browser.test.js */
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
    var text = msg.text() + ' ' + loc;
    if (!/favicon|net::ERR_FAILED/i.test(text)) errors.push(text);
  });
}
async function signIn(page, email) {
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('.user-name');
}

function cashierUser() {
  return { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', empId: 'EMP-1002', role: 'cashier', title: 'Cashier', store: 'Thomasville Chevron' };
}
function managerUser() {
  return { email: 'danellj22@gmail.com', name: 'Jonathan Cowan', empId: 'EMP-1001', role: 'manager', title: 'Store Manager', store: 'Thomasville Chevron' };
}

async function mockApi(page, state) {
  await page.route('https://script.google.com/**', async function (route) {
    var req = route.request();
    var body = {};
    try { body = JSON.parse(req.postData() || '{}'); } catch (e) { body = {}; }
    var action = body.action;
    var payload = body.payload || {};
    var user = payload.token === 'mgr-token' ? managerUser() : cashierUser();
    var json = function (obj) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(obj) });
    };
    if (action === 'login') {
      var email = String(payload.email || '').toLowerCase();
      if (email === 'danellj22@gmail.com') return json({ ok: true, token: 'mgr-token', user: managerUser() });
      return json({ ok: true, token: 'cash-token', user: cashierUser() });
    }
    if (action === 'load') return json({ ok: true, token: payload.token, user: user });
    if (action === 'myShiftsToday') {
      return json({
        ok: true,
        today: state.today,
        tomorrow: state.tomorrow,
        timezone: 'America/Chicago',
        shifts: state.shifts || []
      });
    }
    if (action === 'updatesList') {
      var items = (state.updates || []).map(function (row) {
        var read = (state.reads || []).filter(function (r) { return r.updateId === row.id && r.email === user.email; })[0];
        return Object.assign({}, row, { read: !!read, readAt: read ? read.readAt : '', storeLabel: row.store === 'Both' ? 'Both' : (row.store.indexOf('Outrun') >= 0 ? 'Outrun' : 'Chevron') });
      });
      if (user.role === 'cashier') {
        items = items.filter(function (row) { return row.store === 'Both' || row.store === user.store; });
      }
      return json({ ok: true, updates: items, unread: items.filter(function (u) { return !u.read; }).length });
    }
    if (action === 'updateMarkRead') {
      state.reads = state.reads || [];
      if (!state.reads.some(function (r) { return r.updateId === payload.id && r.email === user.email; })) {
        state.reads.push({ updateId: payload.id, email: user.email, name: user.name, readAt: state.today + 'T10:22' });
      }
      return json({ ok: true, readAt: state.today + 'T10:22' });
    }
    if (action === 'updatePost') {
      if (user.role !== 'manager' && user.role !== 'admin') return json({ ok: false, error: 'Only a manager or owner can post an update.' });
      var posted = {
        id: 'upd-live-1',
        created: state.today + 'T10:30',
        author: user.name,
        title: payload.title,
        message: payload.message,
        store: payload.store || 'Both',
        expires: payload.expires,
        archived: false,
        readCount: 0,
        audienceCount: 3
      };
      state.updates = [posted].concat(state.updates || []);
      return json({ ok: true, update: posted });
    }
    if (action === 'updateReads') {
      var people = [
        { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', read: false, readAt: '' },
        { email: 'rich.x0423@gmail.com', name: 'Calvin Rich', read: false, readAt: '' },
        { email: 'danellj22@gmail.com', name: 'Jonathan Cowan', read: false, readAt: '' }
      ].map(function (p) {
        var hit = (state.reads || []).filter(function (r) { return r.updateId === payload.id && r.email === p.email; })[0];
        if (hit) { p.read = true; p.readAt = hit.readAt; }
        return p;
      });
      var readCount = people.filter(function (p) { return p.read; }).length;
      return json({ ok: true, people: people, readCount: readCount, audienceCount: people.length, summary: readCount + ' of ' + people.length + ' read' });
    }
    if (action === 'updateArchive') return json({ ok: true, id: payload.id, archived: true });
    return json({ ok: false, error: 'Unknown action.' });
  });
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  if (!fs.existsSync(playwrightPath)) throw new Error('playwright-core missing');
  var playwright = require(playwrightPath);
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var errors = [];
  var browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  var mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    timezoneId: 'America/Chicago'
  });
  var page = await mobile.newPage();
  watch(page, errors);
  page.setDefaultTimeout(30000);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await signIn(page, 'miraclemcrae001@gmail.com');
  await page.waitForSelector('#todays-updates');
  await page.waitForSelector('#sched-today');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Miracle McRae');
  assert.ok((await page.locator('#sched-today').textContent()).indexOf('Today:') === 0);
  assert.ok((await page.locator('#sched-today').textContent()).indexOf('Thomasville Chevron') >= 0);
  assert.ok((await page.locator('#sched-tomorrow').textContent()).indexOf('Tomorrow:') === 0);
  assert.ok(await page.locator('#updates-unread').count() === 1);
  assert.ok((await page.locator('[data-update="upd-demo-unread"]').innerText()).indexOf('Not read') >= 0);
  assert.ok((await page.locator('[data-update="upd-demo-read"]').innerText()).indexOf('Read') >= 0);
  assert.ok((await page.locator('[data-update="upd-demo-outrun"]').count()) === 0);
  var homeText = await page.locator('body').innerText();
  assert.ok(homeText.indexOf("Today's Updates") >= 0);
  assert.ok(homeText.indexOf('My Shift') >= 0);
  var updatesBox = await page.locator('#todays-updates').boundingBox();
  var firstBtn = await page.locator('[data-tool="menu-shift"]').boundingBox();
  assert.ok(updatesBox && firstBtn && updatesBox.y < firstBtn.y);
  await page.screenshot({ path: path.join(shots, 'cashier-home-updates-mobile.png'), fullPage: true });

  await page.click('[data-mark-read="upd-demo-unread"]');
  await page.waitForFunction(function () {
    var card = document.querySelector('[data-update="upd-demo-unread"]');
    return card && /Read/.test(card.innerText) && !/Not read/.test(card.innerText);
  });
  assert.ok((await page.locator('[data-update="upd-demo-unread"]').innerText()).indexOf('Read') >= 0);
  assert.strictEqual(await page.locator('[data-mark-read="upd-demo-unread"]').count(), 0);

  await page.click('#logout');
  await signIn(page, 'rich.x0423@gmail.com');
  await page.waitForSelector('#sched-today');
  assert.ok((await page.locator('#sched-today').textContent()).indexOf('Outrun') >= 0);
  assert.ok((await page.locator('#sched-today').textContent()).indexOf('Chevron') >= 0);
  assert.ok((await page.locator('#sched-tomorrow').textContent()).indexOf('Not scheduled') >= 0);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.removeItem('varsa.portal.session.v1'); });
  await page.reload();
  await signIn(page, 'danellj22@gmail.com');
  await page.waitForSelector('[data-tool="post-update"]');
  await page.waitForSelector('#manager-todays-updates');
  var managerCard = await page.locator('#manager-todays-updates').innerText();
  assert.ok(managerCard.indexOf("Today's Updates") >= 0);
  assert.ok(managerCard.indexOf('Cooler restock before lunch') >= 0);
  assert.ok(managerCard.indexOf('Holiday weekend hours') >= 0);
  assert.ok(/of \d+ read/.test(managerCard));
  assert.ok(managerCard.indexOf('Seen:') >= 0);
  assert.ok(managerCard.indexOf('Not seen yet:') >= 0);
  assert.ok(managerCard.indexOf('Miracle McRae') >= 0);
  assert.strictEqual(await page.locator('#updates-see-all').getAttribute('href'), 'updates/?demo=1');
  var managerUpdatesBox = await page.locator('#manager-todays-updates').boundingBox();
  var toolsHeading = await page.locator('.hero-copy').boundingBox();
  assert.ok(managerUpdatesBox && toolsHeading && managerUpdatesBox.y < toolsHeading.y);
  await page.locator('[data-manager-update="upd-demo-read"] .seen-name').first().click();
  assert.ok(await page.locator('[data-manager-update="upd-demo-read"] .seen-name.show-time').count() >= 1);
  await page.screenshot({ path: path.join(shots, 'manager-home-updates-mobile.png'), fullPage: true });
  await page.click('[data-tool="post-update"]');
  await page.waitForSelector('#update-form');
  assert.strictEqual(await page.locator('#home').count(), 1);
  assert.strictEqual(await page.locator('#back').count(), 1);
  await page.screenshot({ path: path.join(shots, 'manager-post-update-mobile.png'), fullPage: true });
  await page.fill('#upd-title', 'Safe count reminder');
  await page.fill('#upd-message', 'Count the safe before the 2 PM shift change.');
  await page.selectOption('#upd-store', 'Thomasville Chevron');
  await page.click('#upd-submit');
  await page.waitForSelector('[data-update]');
  assert.ok((await page.locator('body').innerText()).indexOf('Safe count reminder') >= 0);
  var postedId = await page.locator('.posted').first().getAttribute('data-update');
  if (!(await page.locator('[data-reads]').count())) {
    await page.click('[data-track="' + postedId + '"]');
  }
  await page.waitForSelector('[data-reads]');
  var tracking = await page.locator('[data-reads]').innerText();
  assert.ok(tracking.indexOf('Miracle McRae') >= 0);
  assert.ok(tracking.indexOf('Not read') >= 0);
  assert.ok(/of \d+ read/.test(tracking));
  await page.screenshot({ path: path.join(shots, 'manager-update-reads-mobile.png'), fullPage: true });

  var live = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    timezoneId: 'America/Chicago'
  });
  var livePage = await live.newPage();
  watch(livePage, errors);
  livePage.setDefaultTimeout(30000);
  var apiState = {
    today: '2026-12-31',
    tomorrow: '2027-01-01',
    shifts: [
      { date: '2026-12-31', start: '06:00', end: '14:00', store: 'Thomasville Chevron', email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae' }
    ],
    updates: [{
      id: 'upd-live-unread',
      created: '2026-12-31T08:15',
      author: 'Jonathan Cowan',
      title: 'Price gun at register 2',
      message: 'Use the spare price gun at register 2 until the other one is charged.',
      store: 'Thomasville Chevron',
      expires: '2027-01-07',
      archived: false
    }],
    reads: []
  };
  await mockApi(livePage, apiState);
  await livePage.goto(origin + '/');
  await livePage.evaluate(function () { localStorage.clear(); });
  await livePage.reload();
  await signIn(livePage, 'miraclemcrae001@gmail.com');
  await livePage.waitForSelector('#todays-updates');
  await livePage.waitForSelector('#sched-today');
  assert.strictEqual(await livePage.locator('#sched-today').textContent(), 'Today: 6:00 AM – 2:00 PM · Thomasville Chevron');
  assert.strictEqual(await livePage.locator('#sched-tomorrow').textContent(), 'Tomorrow: Not scheduled');
  assert.ok((await livePage.locator('[data-update="upd-live-unread"]').innerText()).indexOf('Not read') >= 0);
  await livePage.click('[data-mark-read="upd-live-unread"]');
  await livePage.waitForFunction(function () {
    var card = document.querySelector('[data-update="upd-live-unread"]');
    return card && /Read/.test(card.innerText) && card.innerText.indexOf('Not read') === -1;
  });

  apiState.shifts = [];
  await livePage.reload();
  await livePage.waitForSelector('#sched-today');
  assert.strictEqual(await livePage.locator('#sched-today').textContent(), 'Today: Not scheduled');
  assert.strictEqual(await livePage.locator('#sched-tomorrow').textContent(), 'Tomorrow: Not scheduled');

  apiState.shifts = [
    { date: '2026-12-31', start: '06:00', end: '14:00', store: 'Thomasville Chevron', email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae' },
    { date: '2026-12-31', start: '18:00', end: '22:00', store: 'Thomasville Outrun', email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae' }
  ];
  await livePage.reload();
  await livePage.waitForSelector('#sched-today');
  assert.strictEqual(await livePage.locator('#sched-today').textContent(), 'Today: 6:00 AM – 2:00 PM · Thomasville Chevron, 6:00 PM – 10:00 PM · Thomasville Outrun');

  await livePage.evaluate(function () { localStorage.removeItem('varsa.portal.session.v1'); });
  await livePage.goto(origin + '/');
  await signIn(livePage, 'danellj22@gmail.com');
  await livePage.goto(origin + '/updates/');
  await livePage.waitForSelector('#update-form');
  await livePage.fill('#upd-title', 'Register paper');
  await livePage.fill('#upd-message', 'Load a spare receipt roll at each register.');
  await livePage.selectOption('#upd-store', 'Both');
  await livePage.click('#upd-submit');
  await livePage.waitForSelector('[data-update="upd-live-1"]');
  await livePage.waitForSelector('[data-reads="upd-live-1"]');
  var liveTracking = await livePage.locator('[data-reads="upd-live-1"]').innerText();
  assert.ok(liveTracking.indexOf('Miracle McRae') >= 0);
  assert.ok(liveTracking.indexOf('Not read') >= 0);
  assert.ok(liveTracking.indexOf('0 of 3 read') >= 0);

  var fail = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var failPage = await fail.newPage();
  watch(failPage, errors);
  await failPage.route('https://script.google.com/**', async function (route) {
    var body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) { body = {}; }
    if (body.action === 'login' || body.action === 'load') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, token: 'cash-token', user: cashierUser() })
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: false, error: 'Unknown action.' })
    });
  });
  await failPage.goto(origin + '/');
  await failPage.evaluate(function () { localStorage.clear(); });
  await failPage.reload();
  await signIn(failPage, 'miraclemcrae001@gmail.com');
  await failPage.waitForSelector('[data-tool="menu-shift"]');
  await failPage.waitForSelector('#todays-updates');
  assert.ok((await failPage.locator('#todays-updates').innerText()).indexOf('Updates unavailable') >= 0);
  assert.strictEqual(await failPage.locator('#sched-today').count(), 0);
  assert.strictEqual(await failPage.locator('.tool').count(), 6);

  var managerFail = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var managerFailPage = await managerFail.newPage();
  watch(managerFailPage, errors);
  await managerFailPage.route('https://script.google.com/**', async function (route) {
    var body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) { body = {}; }
    if (body.action === 'login' || body.action === 'load') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          token: 'mgr-token',
          user: { email: 'danellj22@gmail.com', name: 'Jonathan Cowan', role: 'manager', title: 'Store Manager', store: 'Thomasville Chevron' }
        })
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: false, error: 'Unknown action.' })
    });
  });
  await managerFailPage.goto(origin + '/');
  await managerFailPage.evaluate(function () { localStorage.clear(); });
  await managerFailPage.reload();
  await signIn(managerFailPage, 'danellj22@gmail.com');
  await managerFailPage.waitForSelector('[data-tool="post-update"]');
  await managerFailPage.waitForTimeout(400);
  assert.strictEqual(await managerFailPage.locator('#manager-todays-updates').count(), 0);

  await browser.close();
  server.close();
  if (errors.length) {
    console.error(errors.join('\n'));
    throw new Error('browser errors');
  }
  console.log('updates.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
