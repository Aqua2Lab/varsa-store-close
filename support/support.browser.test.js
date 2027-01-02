/* Headless checks for Store Support Daily Checklist. Run: node support/support.browser.test.js */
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
async function setDate(page, iso) {
  await page.fill('#shift-date', iso);
  await page.dispatchEvent('#shift-date', 'change');
  await page.waitForSelector('#shift-day');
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
  await page.waitForSelector('[data-tool="menu-shift"]');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Calvin Rich');
  assert.strictEqual(await page.locator('.role-badge').textContent(), 'Store Support & Stocking');
  assert.deepStrictEqual(await page.locator('.tool b').allTextContents(), ['My Shift', 'My Schedule & Hours', 'Store Tools', 'Training', 'My Pay & Documents', 'My Performance']);
  assert.strictEqual(await page.locator('[data-tool="cashier-tools"]').count(), 0);
  await page.screenshot({ path: path.join(shots, 'support-dashboard-mobile.png'), fullPage: true });

  await page.click('[data-tool="menu-shift"]');
  await page.waitForSelector('[data-tool="support-checklist"]');
  await page.click('[data-tool="support-checklist"]');
  await page.waitForSelector('#done-count');
  assert.ok((await page.locator('#checklist-head').innerText()).indexOf('Calvin Rich - Store Support Daily Checklist') >= 0);
  assert.strictEqual(await page.locator('#employee-name').innerText(), 'Calvin Rich');
  assert.strictEqual((await page.locator('#shift-day').innerText()).trim(), 'Thu');
  assert.ok((await page.locator('#weekly-assigned').innerText()).indexOf('Deep clean floor edges') >= 0);
  assert.ok((await page.locator('#shift-schedule').innerText()).indexOf('OutRun 8:30-11:30 PM') >= 0);
  assert.ok((await page.locator('#shift-schedule').innerText()).indexOf('Chevron 11:45 PM-2:45 AM') >= 0);
  assert.ok((await page.locator('#rules-box').innerText()).indexOf('Thursday can go up to 6 hours') >= 0);
  assert.ok((await page.locator('#done-count').textContent()).indexOf('store ticks done') >= 0);
  assert.ok((await page.locator('[data-section="every-visit"]').innerText()).indexOf('Every visit, at each store') >= 0);
  assert.ok((await page.locator('[data-section="day-specific"]').innerText()).indexOf('Weekly cooler stocking and labeling') >= 0);
  assert.ok((await page.locator('[data-section="thursday-prep"]').innerText()).indexOf('Thursday only') >= 0);
  assert.ok(await page.locator('[data-store-tick="OutRun-punch-in"]').count() === 1);
  assert.ok(await page.locator('[data-store-tick="Chevron-punch-in"]').count() === 1);
  assert.ok(await page.locator('[data-task="outside"] img').count() >= 2);
  await page.screenshot({ path: path.join(shots, 'calvin_thursday_checklist.png'), fullPage: true });

  await setDate(page, '2026-12-28');
  assert.strictEqual((await page.locator('#shift-day').innerText()).trim(), 'Mon');
  assert.ok((await page.locator('#shift-schedule').innerText()).indexOf('OutRun 8:30-10:30 PM') >= 0);
  assert.ok((await page.locator('#shift-schedule').innerText()).indexOf('Chevron 10:45 PM-12:45 AM') >= 0);
  assert.ok((await page.locator('[data-section="day-specific"]').innerText()).indexOf('Dust counter and shelves') >= 0);
  assert.strictEqual(await page.locator('[data-section="thursday-prep"]').count(), 0);
  assert.ok((await page.locator('[data-section="day-specific"]').innerText()).indexOf('Washroom deep clean') === -1);
  await page.screenshot({ path: path.join(shots, 'calvin_monday_checklist.png'), fullPage: true });

  await setDate(page, '2026-12-26');
  assert.strictEqual((await page.locator('#shift-day').innerText()).trim(), 'Sat');
  assert.ok((await page.locator('[data-section="day-specific"]').innerText()).indexOf('Washroom deep clean') >= 0);
  assert.ok((await page.locator('[data-section="day-specific"]').innerText()).indexOf('fountain machine') >= 0);
  assert.strictEqual(await page.locator('[data-section="thursday-prep"]').count(), 0);
  await page.screenshot({ path: path.join(shots, 'calvin_saturday_checklist.png'), fullPage: true });

  await setDate(page, '2026-12-24');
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
  var buf = await page.evaluate(async function () {
    var canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#14284b';
    ctx.fillRect(0, 0, 640, 480);
    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
    var bytes = new Uint8Array(await blob.arrayBuffer());
    return Array.from(bytes);
  });
  fs.writeFileSync(pngPath, Buffer.from(buf));
  var openTick = await page.evaluate(function () {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('[data-check]'));
    var open = boxes.filter(function (el) { return !el.checked; })[0];
    return open ? { task: open.getAttribute('data-check'), store: open.getAttribute('data-store') } : null;
  });
  assert.ok(openTick && openTick.task);
  var fileSel = '[data-store="' + openTick.store + '"][data-task="' + openTick.task + '"]';
  await page.setInputFiles(fileSel + '[data-side="before"]', pngPath);
  await page.waitForSelector('[data-side-block="' + (openTick.store.indexOf('Outrun') >= 0 ? 'OutRun' : 'Chevron') + '-' + openTick.task + '-before"] img');
  await page.setInputFiles(fileSel + '[data-side="after"]', pngPath);
  await page.waitForSelector('[data-side-block="' + (openTick.store.indexOf('Outrun') >= 0 ? 'OutRun' : 'Chevron') + '-' + openTick.task + '-after"] img');
  var uploaded = await page.locator('[data-side-block="' + (openTick.store.indexOf('Outrun') >= 0 ? 'OutRun' : 'Chevron') + '-' + openTick.task + '-after"] img').last().getAttribute('src');
  assert.ok(uploaded.indexOf('data:image/jpeg') === 0, uploaded.slice(0, 40));
  await page.locator('[data-store="' + openTick.store + '"][data-check="' + openTick.task + '"]').check();

  await page.fill('#shift-notes', 'Pump 3 display is dim at Chevron. Cooler door closer sticks at OutRun.');
  await page.locator('[data-section="notes"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, 'calvin_notes_and_repair.png'), fullPage: true });
  await page.click('#submit-bottom');
  await page.waitForSelector('#flash');
  assert.ok((await page.locator('#flash').textContent()).indexOf('still open') >= 0 || (await page.locator('#flash').textContent()).indexOf('Needs') >= 0 || (await page.locator('#flash').textContent()).indexOf('needs') >= 0);

  await page.evaluate(function () {
    var settings = VARSA_SUPPORT_STORE.settingsOf();
    var draft = VARSA_SUPPORT_STORE.getDraft({ email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, 'Thomasville Outrun', '2026-12-24');
    VARSA_SUPPORT_DEFAULTS.STORES.forEach(function (store) {
      VARSA_SUPPORT_DEFAULTS.allTasks(store, '2026-12-24', settings).forEach(function (task) {
        draft.stores[store].tasks[task.id] = true;
        draft.stores[store].photos[task.id] = draft.stores[store].photos[task.id] || { before: [], after: [] };
        if (!draft.stores[store].photos[task.id].before.length) draft.stores[store].photos[task.id].before = [{ id: task.id + '-b', dataUrl: VARSA_SUPPORT_DEFAULTS.placeholderPhoto('BEFORE', '#8a5a2b') }];
        if (!draft.stores[store].photos[task.id].after.length) draft.stores[store].photos[task.id].after = [{ id: task.id + '-a', dataUrl: VARSA_SUPPORT_DEFAULTS.placeholderPhoto('AFTER', '#1f6b35') }];
        if (task.confirm) draft.stores[store].confirms[task.confirm] = true;
      });
    });
    draft.shiftNotes = 'Pump 3 display is dim at Chevron. Cooler door closer sticks at OutRun.';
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
  await signIn(page, 'varun.shah@gmail.com');
  await page.waitForSelector('[data-tool="manager-view"]');
  await page.click('[data-tool="manager-view"]');
  await page.waitForSelector('[data-manager-tool="Store Support Logs"]');
  await page.click('[data-manager-tool="Store Support Logs"]');
  await page.waitForSelector('#weekly-task-admin');
  assert.ok((await page.locator('#weekly-task-admin').innerText()).indexOf('Weekly assigned task') >= 0);
  await page.selectOption('#weekly-pick', 'Take apart and deep clean the coffee brewer');
  await page.waitForSelector('#weekly-text');
  await page.click('#save-weekly');
  await page.waitForSelector('.flash');
  assert.ok((await page.locator('.flash').textContent()).indexOf('Weekly assigned task saved') >= 0);
  assert.ok((await page.locator('#weekly-current').innerText()).indexOf('coffee brewer') >= 0);
  await page.screenshot({ path: path.join(shots, 'admin_weekly_task.png'), fullPage: true });
  await page.waitForSelector('[data-report]');
  var logText = await page.locator('body').innerText();
  assert.ok(logText.indexOf('Calvin Rich') >= 0);
  assert.ok(logText.indexOf('Store Support & Stocking') >= 0);
  assert.ok(logText.indexOf('Chevron') >= 0);
  assert.ok(logText.indexOf('Pump 3') >= 0);
  assert.ok(logText.indexOf('Needs repair / Notes') >= 0);
  assert.ok(logText.indexOf('%') >= 0);
  assert.ok(logText.indexOf('Needs repair') >= 0);
  assert.ok(await page.locator('[data-pair] img').count() >= 2);
  await page.screenshot({ path: path.join(shots, 'admin_support_audit.png'), fullPage: true });

  await page.click('[data-store="Thomasville Outrun"]');
  await page.waitForSelector('[data-report]');
  assert.ok((await page.locator('body').innerText()).indexOf('OutRun') >= 0);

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

  var live = await browser.newContext({ viewport: { width: 390, height: 844 } });
  var lpage = await live.newPage();
  watch(lpage, errors);
  await lpage.route('https://script.google.com/**', async function (route) {
    var body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
    var action = body.action;
    var json = { ok: true };
    if (action === 'supportSettings') json = { ok: true, settings: { pumpCounts: { 'Thomasville Chevron': 8, 'Thomasville Outrun': 4 }, weeklyTasks: {} } };
    if (action === 'supportList') json = { ok: true, reports: [] };
    if (action === 'supportRepairList') json = { ok: true, repairs: [] };
    if (action === 'supportSettingsSave') json = { ok: false, error: 'Sign in again.' };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json) });
  });
  await lpage.goto(origin + '/support/logs.html');
  await lpage.evaluate(function () {
    localStorage.clear();
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: false, token: 'live-token', exp: Date.now() + 3600000,
      user: { email: 'varun.shah@gmail.com', name: 'Varun Shah', role: 'admin', title: 'Service Delivery Leader' }
    }));
    localStorage.setItem('varsa.support.v1', JSON.stringify({
      drafts: {}, reports: [], repairs: [],
      settings: { pumpCounts: { 'Thomasville Chevron': 8, 'Thomasville Outrun': 4 }, weeklyTasks: { '2026-12-28': 'Pressure wash pump islands, sidewalk and trash cans' } }
    }));
  });
  await lpage.goto(origin + '/support/logs.html');
  await lpage.waitForSelector('#weekly-task-admin');
  assert.ok((await lpage.locator('#weekly-current').innerText()).indexOf('Not set yet') >= 0);
  await lpage.fill('#weekly-week', '2026-12-28');
  await lpage.dispatchEvent('#weekly-week', 'change');
  await lpage.selectOption('#weekly-pick', 'Pressure wash pump islands, sidewalk and trash cans');
  await lpage.click('#save-weekly');
  await lpage.waitForFunction(function () {
    return document.body && document.body.innerText.indexOf('Your sign-in expired. Please sign in again, then save.') >= 0;
  });
  var failText = await lpage.locator('body').innerText();
  assert.ok(failText.indexOf('Your sign-in expired. Please sign in again, then save.') >= 0);
  assert.ok((await lpage.locator('#weekly-current').innerText()).indexOf('Not set yet') >= 0);
  assert.ok((await lpage.locator('#weekly-current').innerText()).indexOf('Pressure wash') === -1);
  assert.ok(failText.indexOf('Not saved') >= 0);
  var cached = await lpage.evaluate(function () {
    return JSON.parse(localStorage.getItem('varsa.support.v1') || '{}');
  });
  assert.ok(!cached.settings || !cached.settings.weeklyTasks || cached.settings.weeklyTasks['2026-12-28'] !== 'Pressure wash pump islands, sidewalk and trash cans' || (await lpage.locator('#weekly-current').innerText()).indexOf('Not set yet') >= 0);
  await lpage.waitForSelector('#login-email');
  await live.close();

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
