/* End-to-end manager feedback, cashier acknowledge, and role checks.
   Run: node feedback/feedback.browser.test.js */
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

function session(role, email, name) {
  return {
    demo: true,
    token: 'demo-token',
    user: { email: email, name: name, role: role, title: role === 'manager' ? 'Store Manager' : 'Cashier', store: 'Thomasville Chevron' },
    exp: Date.now() + 12 * 60 * 60 * 1000
  };
}

async function setSession(page, data) {
  await page.evaluate(function (payload) {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify(payload));
  }, data);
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

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await setSession(page, session('cashier', 'miraclemcrae001@gmail.com', 'Miracle McRae'));
  await page.goto(origin + '/?demo=1');
  await page.waitForSelector('[data-tool="menu-performance"]');
  assert.deepStrictEqual(await page.locator('.tool b').allTextContents(), ['My Shift', 'My Schedule & Hours', 'Store Tools', 'Training', 'My Pay & Documents', 'My Performance']);
  await page.screenshot({ path: path.join(shots, 'cashier-home-six-buttons.png'), fullPage: true });

  await page.click('[data-tool="menu-performance"]');
  await page.waitForSelector('[data-tool="my-feedback"]');
  assert.deepStrictEqual(await page.locator('.tool b').allTextContents(), ['Monthly Scorecard', 'My Feedback', '📊 Daily Average Ticket (updated 10 AM)']);
  assert.ok((await page.locator('[data-tool="scorecard"] small').textContent()).indexOf('$30+ points') >= 0);
  assert.strictEqual(await page.locator('[data-tool="daily-average-ticket"]').getAttribute('href'), 'https://docs.google.com/spreadsheets/d/1oelZwFodcIcruB8CwhpBhFm62bLlnLHuxX4KKUl-bLk/edit#gid=374092386');
  assert.strictEqual(await page.locator('[data-tool="daily-average-ticket"]').getAttribute('target'), '_blank');
  assert.strictEqual(await page.locator('[data-tool="daily-average-ticket"]').getAttribute('rel'), 'noopener');
  assert.strictEqual(await page.locator('[data-tool="daily-average-ticket"] small').textContent(), "Yesterday's average ticket for each cashier, ranked.");
  await page.screenshot({ path: path.join(shots, 'cashier-menu-performance.png'), fullPage: true });

  await page.goto(origin + '/feedback/give.html?demo=1');
  await page.waitForSelector('[data-tool="menu-shift"]');
  assert.ok(page.url().indexOf('/feedback/give.html') === -1);

  await setSession(page, session('manager', 'danellj22@gmail.com', 'Jonathan Cowan'));
  await page.goto(origin + '/manager/?demo=1');
  await page.waitForSelector('[data-manager-section="performance"]');
  assert.ok(await page.locator('[data-manager-tool="Give Feedback"]').count() === 1);
  await page.click('[data-manager-tool="Give Feedback"]');
  await page.waitForSelector('#employee');
  await page.selectOption('#employee', 'miraclemcrae001@gmail.com');
  await page.click('[data-rate="cash"][data-value="Good"]');
  await page.fill('#overall', 'Till matched and the drop photo was posted.');
  await page.screenshot({ path: path.join(shots, 'manager-give-feedback.png'), fullPage: true });
  await page.click('#submit-feedback');
  await page.waitForSelector('#feedback-history [data-history]');
  assert.ok((await page.locator('#feedback-history').innerText()).indexOf('Not acknowledged') >= 0);
  await page.screenshot({ path: path.join(shots, 'manager-feedback-history.png'), fullPage: true });

  await page.goto(origin + '/expenses/review.html?demo=1');
  await page.waitForSelector('[data-expense]');
  await page.waitForSelector('[data-give-feedback]');
  assert.ok((await page.locator('[data-give-feedback]').first().textContent()).indexOf('Give feedback') >= 0);
  await page.screenshot({ path: path.join(shots, 'manager-give-feedback-on-submission.png'), fullPage: true });
  await page.click('[data-give-feedback]');
  await page.waitForSelector('#related-item');
  assert.ok((await page.locator('#employee').inputValue()) === 'miraclemcrae001@gmail.com');
  assert.ok((await page.locator('#related-item').textContent()).indexOf('Expense') >= 0);

  await setSession(page, session('cashier', 'miraclemcrae001@gmail.com', 'Miracle McRae'));
  await page.goto(origin + '/feedback/?demo=1');
  await page.waitForSelector('[data-feedback]');
  assert.ok(await page.locator('#unread-count').count() === 1);
  assert.ok((await page.locator('[data-feedback]').innerText()).indexOf('Jonathan Cowan') >= 0);
  assert.ok((await page.locator('[data-feedback]').innerText()).indexOf('Cash handling and till accuracy') >= 0);
  assert.ok((await page.locator('[data-feedback]').innerText()).indexOf('Good') >= 0);
  await page.screenshot({ path: path.join(shots, 'cashier-my-feedback.png'), fullPage: true });
  await page.click('[data-ack]');
  await page.waitForSelector('.badge.ok');
  assert.strictEqual(await page.locator('[data-ack]').count(), 0);
  assert.ok((await page.locator('[data-feedback]').innerText()).indexOf('Acknowledged') >= 0);

  await setSession(page, session('cashier', 'myaevans23@icloud.com', 'Letavia Evans'));
  await page.goto(origin + '/feedback/?demo=1');
  await page.waitForSelector('h1');
  assert.strictEqual(await page.locator('[data-feedback]').count(), 0);

  await setSession(page, session('manager', 'danellj22@gmail.com', 'Jonathan Cowan'));
  await page.goto(origin + '/feedback/give.html?demo=1');
  await page.waitForSelector('#employee');
  await page.selectOption('#employee', 'miraclemcrae001@gmail.com');
  await page.waitForSelector('#feedback-history [data-history]');
  assert.ok((await page.locator('#feedback-history').innerText()).indexOf('Acknowledged') >= 0);
  await page.screenshot({ path: path.join(shots, 'manager-feedback-acknowledged.png'), fullPage: true });

  await browser.close();
  server.close();
  console.log('feedback/feedback.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
