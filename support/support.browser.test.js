/* Headless checks for Store Support & Stocking. Run: node support/support.browser.test.js */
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
async function signIn(page, email) {
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('.user-name');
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

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  var playwright = require(playwrightPath);
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await playwright.chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  var errors = [];
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  page.setDefaultTimeout(30000);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await signIn(page, 'rich.x0423@gmail.com');
  await page.waitForSelector('[data-tool="support-checklist"]');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Calvin Rich');
  assert.strictEqual(await page.locator('.role-badge').textContent(), 'Store Support & Stocking');
  assert.deepStrictEqual(await page.locator('.tool b').allTextContents(), ['Shift Checklist & Photos', 'My Hours', 'My Schedule', 'Training Videos', 'Pay Stubs & Documents', 'Personal Expense Reimbursement']);
  assert.strictEqual(await page.locator('[data-tool="cashier-tools"]').count(), 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Cashier Tools') === -1);
  await page.screenshot({ path: path.join(shots, 'support-dashboard-mobile.png'), fullPage: true });

  await page.click('[data-tool="support-checklist"]');
  await page.waitForSelector('#done-count');
  assert.strictEqual(await page.locator('#employee-name').innerText(), 'Calvin Rich');
  assert.ok((await page.locator('#done-count').textContent()).indexOf('tasks done') >= 0);
  assert.ok((await page.locator('#done-count').textContent()).indexOf('%') >= 0);
  assert.ok((await page.locator('[data-section="surroundings"]').innerText()).indexOf('Building surroundings and dumpster area') >= 0);
  assert.ok((await page.locator('[data-section="pumps"]').innerText()).indexOf('Each pump, numbered 1 to N') >= 0);
  assert.ok((await page.locator('[data-section="washroom"]').innerText()).indexOf('Weekly washroom deep clean') >= 0);
  assert.ok(await page.locator('[data-section="cooler-weekly"]').count() === 0);
  assert.ok(await page.locator('[data-task="surr-leaf"] img').count() >= 2);
  assert.ok(await page.locator('[data-task="pump-1-nozzles"] img').count() >= 2);
  await page.locator('[data-section="surroundings"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, 'support_dashboard_and_forecourt.png'), fullPage: true });

  var compressed = await page.evaluate(async function () {
    var canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1000;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#336699';
    ctx.fillRect(0, 0, 2000, 1000);
    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
    var file = new File([blob], 'pump.png', { type: 'image/png' });
    var out = await SupportPhotos.compressFile(file);
    return { width: out.width, height: out.height, type: out.type, size: out.size };
  });
  assert.strictEqual(compressed.width, 1280);
  assert.strictEqual(compressed.height, 640);
  assert.strictEqual(compressed.type, 'image/jpeg');
  assert.ok(compressed.size < 280 * 1024, 'compressed size ' + compressed.size);

  var pngPath = path.join(shots, 'support-upload-source.png');
  await page.evaluate(async function () {
    var canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, 640, 480);
  });
  var buf = await page.evaluate(async function () {
    var canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1F2A44';
    ctx.fillRect(0, 0, 640, 480);
    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
    var bytes = new Uint8Array(await blob.arrayBuffer());
    return Array.from(bytes);
  });
  fs.writeFileSync(pngPath, Buffer.from(buf));
  var openTask = await page.evaluate(function () {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('[data-check]'));
    var open = boxes.filter(function (el) { return !el.checked; })[0];
    return open ? open.getAttribute('data-check') : '';
  });
  assert.ok(openTask);
  await page.setInputFiles('[data-task="' + openTask + '"] input[data-side="before"]', pngPath);
  await page.waitForSelector('[data-task="' + openTask + '"] [data-side-block="' + openTask + '-before"] img');
  await page.setInputFiles('[data-task="' + openTask + '"] input[data-side="after"]', pngPath);
  await page.waitForSelector('[data-task="' + openTask + '"] [data-side-block="' + openTask + '-after"] img');
  var uploaded = await page.locator('[data-task="' + openTask + '"] [data-side-block="' + openTask + '-after"] img').last().getAttribute('src');
  assert.ok(uploaded.indexOf('data:image/jpeg') === 0, uploaded.slice(0, 40));
  await page.locator('[data-check="' + openTask + '"]').check();

  await page.fill('#shift-notes', 'Washer fluid is low on island 2. One squeegee is cracked. Vanilla syrup BIB is out of stock.');
  await page.locator('[data-section="stock"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, 'support_stockroom_and_beverages.png'), fullPage: true });
  await page.click('#submit-bottom');
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').textContent()).indexOf('still open') >= 0 || (await page.locator('#flash').textContent()).indexOf('Needs') >= 0 || (await page.locator('#flash').textContent()).indexOf('needs') >= 0);

  await page.evaluate(function () {
    var draft = VARSA_SUPPORT_STORE.getDraft({ email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, 'Thomasville Chevron', '2026-12-24');
    VARSA_SUPPORT_DEFAULTS.allTasks('Thomasville Chevron', '2026-12-24').forEach(function (task) {
      draft.tasks[task.id] = true;
      draft.photos[task.id] = draft.photos[task.id] || { before: [], after: [] };
      if (!draft.photos[task.id].before.length) draft.photos[task.id].before = [{ id: task.id + '-b', dataUrl: VARSA_SUPPORT_DEFAULTS.placeholderPhoto('BEFORE', '#8a5a2b') }];
      if (!draft.photos[task.id].after.length) draft.photos[task.id].after = [{ id: task.id + '-a', dataUrl: VARSA_SUPPORT_DEFAULTS.placeholderPhoto('AFTER', '#0f766e') }];
      if (task.confirm) draft.confirms[task.confirm] = true;
    });
    VARSA_SUPPORT_STORE.saveDraft(draft);
  });
  await page.reload();
  await page.waitForSelector('#submit-bottom');
  await page.click('#submit-bottom');
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').textContent()).indexOf('Shift report submitted') >= 0);
  await page.locator('[data-section="repairs"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, 'support_needs_repair.png'), fullPage: true });

  await page.goto(origin + '/?demo=1');
  await page.click('#logout');
  await signIn(page, 'danellj22@gmail.com');
  await page.waitForSelector('[data-tool="manager-view"]');
  await page.click('[data-tool="manager-view"]');
  await page.waitForSelector('[data-manager-tool="Store Support Logs"]');
  await page.click('[data-manager-tool="Store Support Logs"]');
  await page.waitForSelector('[data-report]');
  var logText = await page.locator('body').innerText();
  assert.ok(logText.indexOf('Calvin Rich') >= 0);
  assert.ok(logText.indexOf('Store Support & Stocking') >= 0);
  assert.ok(logText.indexOf('Thomasville Chevron') >= 0);
  assert.ok(logText.indexOf('squeegee') >= 0);
  assert.ok(logText.indexOf('%') >= 0);
  assert.ok(logText.indexOf('Needs repair') >= 0);
  assert.ok(await page.locator('[data-pair] img').count() >= 2);
  await page.screenshot({ path: path.join(shots, 'manager_support_logs.png'), fullPage: true });

  await page.click('[data-store="Thomasville Outrun"]');
  await page.waitForSelector('.card');
  assert.ok((await page.locator('body').innerText()).indexOf('No Store Support') >= 0);

  var desk = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var dpage = await desk.newPage();
  watch(dpage, errors);
  await dpage.goto(origin + '/?demo=1');
  await dpage.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true, token: 'demo:rich.x0423@gmail.com', exp: Date.now() + 3600000,
      user: { email: 'rich.x0423@gmail.com', name: 'Calvin Rich', role: 'support', title: 'Store Support & Stocking' }
    }));
  });
  await dpage.goto(origin + '/support/?demo=1');
  await dpage.waitForSelector('#done-count');
  await dpage.screenshot({ path: path.join(shots, 'support-checklist-desktop.png'), fullPage: true });
  await dpage.goto(origin + '/board/?demo=1');
  await dpage.waitForSelector('#login-email, [data-tool], h1, #week-grid');
  assert.strictEqual(await dpage.locator('#week-grid').count(), 0);

  await dpage.goto(origin + '/?demo=1');
  await dpage.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true, token: 'demo:danellj22@gmail.com', exp: Date.now() + 3600000,
      user: { email: 'danellj22@gmail.com', name: 'Jonathan Cowan', role: 'manager', title: 'Store Manager' }
    }));
  });
  await dpage.goto(origin + '/board/?demo=1');
  await dpage.waitForSelector('#week-grid');
  assert.ok((await dpage.locator('#employee-caps').textContent()).indexOf('Calvin Rich') >= 0);
  await dpage.locator('[data-gap]').first().click();
  await dpage.waitForSelector('#shift-employee');
  var options = await dpage.locator('#shift-employee').innerText();
  assert.ok(options.indexOf('Calvin Rich') >= 0);
  assert.ok(options.indexOf('Store Support & Stocking') >= 0);
  await dpage.selectOption('#shift-employee', 'rich.x0423@gmail.com');
  await dpage.waitForSelector('#support-split-note');
  assert.ok((await dpage.locator('#cap-preview').textContent()).indexOf('Linked split shift') >= 0);
  await dpage.screenshot({ path: path.join(shots, 'board_support_split_shift.png'), fullPage: true });
  await dpage.click('#modal-cancel');
  await dpage.click('[data-support-day="2026-12-28"]');
  await dpage.waitForSelector('[data-shift]');
  assert.ok((await dpage.locator('body').innerText()).indexOf('Split shift') >= 0);
  await dpage.screenshot({ path: path.join(shots, 'board_support_chevron_timeline.png'), fullPage: true });

  await browser.close();
  server.close();
  var real = errors.filter(function (e) { return !/favicon|net::ERR|404 .*favicon/i.test(e); });
  if (real.length) {
    console.error(real.join('\n'));
    throw new Error('browser errors');
  }
  console.log('support/support.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
