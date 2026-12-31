/* Phone My Schedule reads live board mock data, ignores localStorage hours, and matches email.
   Run: node my-schedule/schedule.browser.test.js */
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
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  page.setDefaultTimeout(25000);

  var user = { email: 'casey@example.com', name: 'Casey Cashier', role: 'cashier', title: 'Cashier', store: 'Thomasville Chevron' };
  await page.route('**/*', function (route) {
    var req = route.request();
    if (req.method() === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          now: '2026-12-31T12:00',
          user: user,
          weeks: [{ weekStart: '2026-12-07', slots: [{ id: 'old', date: '2026-12-07', store: 'Thomasville Chevron', start: '06:00', end: '14:00' }] }],
          requests: [{ email: user.email, kind: 'primary', status: 'approved', slotId: 'old' }],
          published: {},
          shiftsLive: [
            { id: 'today', date: '2026-12-31', store: 'Thomasville Chevron', email: user.email, name: user.name, start: '06:00', end: '14:00', hours: '' },
            { id: 'night', date: '2027-01-02', store: 'Thomasville Outrun', email: user.email, name: user.name, start: '22:00', end: '06:00', hours: '' },
            { id: 'other', date: '2026-12-31', store: 'Thomasville Chevron', email: 'other@example.com', name: user.name, start: '14:00', end: '22:00', hours: 8 }
          ]
        })
      });
    }
    return route.continue();
  });

  await page.goto(origin + '/my-schedule/');
  await page.evaluate(function (sessionUser) {
    localStorage.clear();
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: false,
      token: 'live-token',
      user: sessionUser,
      exp: Date.now() + 12 * 60 * 60 * 1000
    }));
    localStorage.setItem('varsa.ops.v1', JSON.stringify({
      shiftsLive: [{ date: '2026-12-07', store: 'Thomasville Chevron', name: sessionUser.name, email: sessionUser.email, start: '06:00', end: '14:00', hours: '' }]
    }));
  }, user);
  await page.goto(origin + '/my-schedule/');
  await page.waitForSelector('.sched-title');
  var body = await page.locator('body').innerText();
  assert.ok(body.indexOf('My Schedule') >= 0);
  assert.ok(body.indexOf('Thursday, Dec 31') >= 0);
  assert.ok(body.indexOf('6:00 AM') >= 0);
  assert.ok(body.indexOf('8h') >= 0);
  assert.ok(body.indexOf('0h') === -1);
  assert.ok(body.indexOf('Not scheduled') >= 0);
  assert.ok(body.indexOf('10:00 PM') >= 0);
  assert.ok(body.indexOf('next day') >= 0);
  assert.ok(body.indexOf('2:00 PM – 10:00 PM') === -1);
  assert.ok(body.indexOf('Monday, Dec 7') === -1);
  assert.strictEqual(await page.locator('[data-shift-date="2026-12-31"] .shift-hours').count(), 1);
  assert.strictEqual(await page.locator('[data-shift-date="2026-12-31"] .shift-hours').textContent(), '8h');
  assert.strictEqual(await page.locator('[data-shift-date="2027-01-02"] .shift-hours').textContent(), '8h');
  await page.screenshot({ path: path.join(shots, 'my-schedule-live-mobile.png'), fullPage: true });

  await page.goto(origin + '/my-schedule/?demo=1');
  await page.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true,
      token: 'demo-token',
      user: { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier', store: 'Thomasville Chevron' },
      exp: Date.now() + 12 * 60 * 60 * 1000
    }));
  });
  await page.goto(origin + '/my-schedule/?demo=1');
  await page.waitForSelector('.sched-title');
  var demoBody = await page.locator('body').innerText();
  assert.ok(demoBody.indexOf('Wednesday, Dec 2') >= 0);
  assert.ok(demoBody.indexOf('8h') >= 0);
  assert.ok(demoBody.indexOf('0h') === -1);
  assert.ok(demoBody.indexOf('Not scheduled') >= 0);
  assert.ok(demoBody.indexOf('Other Cashier') === -1);
  await page.screenshot({ path: path.join(shots, 'my-schedule-demo-mobile.png'), fullPage: true });

  await browser.close();
  server.close();
  console.log('my-schedule/schedule.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
