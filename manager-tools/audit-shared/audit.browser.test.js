/* Mobile browser checks for the store audit. Run: node manager-tools/audit-shared/audit.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..', '..');
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';
var shotDir = '/opt/cursor/artifacts';
var photo = path.join(root, 'manager-tools/audit/icons/icon-192.png');

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  if (/\.webmanifest$/.test(file)) return 'application/manifest+json';
  if (/\.png$/.test(file)) return 'image/png';
  return 'application/octet-stream';
}

function startServer() {
  var server = http.createServer(function (req, res) {
    var url = (req.url || '/').split('?')[0];
    var file = path.normalize(path.join(root, decodeURIComponent(url)));
    if (file.indexOf(root) !== 0) { res.writeHead(403); res.end('no'); return; }
    fs.readFile(file, function (err, buf) {
      if (err) { res.writeHead(404); res.end('missing ' + url); return; }
      res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, '127.0.0.1', function () { resolve(server); });
  });
}

function ignored(text) {
  return /favicon|speech|NotAllowedError|net::ERR_|Failed to register a ServiceWorker/i.test(text || '');
}

function watch(page, errors) {
  page.on('pageerror', function (err) { errors.push('pageerror: ' + (err && err.message ? err.message : err)); });
  page.on('console', function (msg) {
    if (msg.type() !== 'error') return;
    var text = msg.text();
    if (!ignored(text)) errors.push('console: ' + text);
  });
}

async function shot(page, name) {
  fs.mkdirSync(shotDir, { recursive: true });
  await page.screenshot({ path: path.join(shotDir, name + '.png') });
}

function screen(page) { return page.locator('#screen [data-screen]'); }

async function waitReady(page) {
  await page.waitForSelector('#screen [data-ready="1"]');
}

async function current(page) {
  var box = screen(page);
  return {
    screen: await box.getAttribute('data-screen'),
    item: await box.getAttribute('data-item'),
    prompt: await box.getAttribute('data-prompt')
  };
}

async function waitItemChange(page, item, screenName) {
  await page.waitForFunction(function (prev) {
    var el = document.querySelector('#screen [data-screen]');
    if (!el || el.getAttribute('data-ready') !== '1') return false;
    if (prev.screen && el.getAttribute('data-screen') !== prev.screen) return true;
    return el.getAttribute('data-item') !== prev.item;
  }, { item: item, screen: screenName || '' }, { timeout: 10000 });
}

async function answerOk(page) {
  var before = await current(page);
  await page.click('[data-result="ok"]');
  await waitItemChange(page, before.item, before.screen);
}

async function addPhoto(page) {
  var next = page.locator('#nextBtn');
  assert.strictEqual(await next.isDisabled(), true);
  await page.setInputFiles('#cam', photo);
  await page.waitForFunction(function () {
    var button = document.querySelector('#nextBtn');
    return button && !button.disabled;
  });
}

async function passPhoto(page) {
  await addPhoto(page);
  var before = await current(page);
  await page.click('#nextBtn');
  await waitItemChange(page, before.item, before.screen);
}

async function main() {
  fs.mkdirSync(shotDir, { recursive: true });
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var port = server.address().port;
  var origin = 'http://127.0.0.1:' + port;
  var browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  var errors = [];
  try {
    await liveTour(browser, origin, errors);
    await testTour(browser, origin, errors);
    await approvalTour(browser, origin, errors);
    await approvalResultTour(browser, origin, errors);
    await scoresTour(browser, origin, errors);
    await cashierScoreTour(browser, origin, errors);
    await priceTagTour(browser, origin, errors);
    await iceBoxTour(browser, origin, errors);
    await photoLibraryTour(browser, origin, errors);
    await nextGateTour(browser, origin, errors);
    await coolerEmptyTour(browser, origin, errors);
    await responsibleTour(browser, origin, errors);
    await pinReachTour(browser, origin, errors);
    await hubTour(browser, origin, errors);
    await ownPinTour(browser, origin, errors);
    assert.deepStrictEqual(errors, []);
    console.log('browser audit tests ok');
  } finally {
    await browser.close();
    server.close();
  }
}

async function liveTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.route('**/*script.google.com/**', function (route) { return route.abort(); });
  await page.goto(origin + '/manager-tools/audit/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  await page.waitForFunction(function () {
    var chip = document.getElementById('saveChip').textContent;
    return chip.indexOf('Not connected yet') === -1 && chip.indexOf('Saved') !== -1;
  });
  assert.strictEqual(await page.locator('#testBanner').isVisible(), false);
  assert.strictEqual(await page.title(), 'Varsa Group · Store Audit');
  var html = await page.content();
  assert.ok(html.indexOf('review.html') === -1);
  await shot(page, 'live-home');

  await page.click('[data-store="Thomasville OutRun"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await waitReady(page);
  var first = await current(page);
  assert.strictEqual(first.prompt, 'Walk around the building');
  await shot(page, 'live-question');
  assert.ok((await page.locator('.resp.on').innerText()).indexOf('Previous') !== -1);
  assert.deepStrictEqual(await page.locator('.resp-row .resp').allInnerTexts(), ['Previous', 'Current', 'Both', 'Support Staff', 'None']);
  await page.click('[data-value="current"]');
  assert.ok((await page.locator('.resp.on').innerText()).indexOf('Current') !== -1);
  await answerOk(page);
  await page.click('[data-act="back"]');
  await page.waitForSelector('[data-prompt="Walk around the building"]');
  assert.ok((await page.locator('.resp.on').innerText()).indexOf('Current') !== -1);
  await page.click('[data-act="forward"]');
  await page.waitForSelector('[data-screen="photo"]');
  await passPhoto(page);
  await shot(page, 'live-photo-saved');
  var litter = await current(page);
  assert.ok(litter.prompt.indexOf('gas price on big sign') !== -1);
  await passPhoto(page);
  litter = await current(page);
  assert.strictEqual(litter.prompt, 'Note any litter in lot and entrance');
  await page.click('[data-result="not_ok"]');
  await page.waitForSelector('[data-screen="follow"]');
  await page.fill('#note', 'Litter near the entrance');
  await shot(page, 'live-followup');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  var after = await current(page);
  assert.strictEqual(after.prompt, 'Note any litter in lot and entrance');
  assert.strictEqual(await page.locator('#note').inputValue(), 'Litter near the entrance');
  var before = await current(page);
  await page.click('#nextBtn');
  await waitItemChange(page, before.item, before.screen);

  await page.goto(origin + '/manager-tools/audit/review.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="pin"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Enter your PIN') !== -1);
  assert.ok((await page.locator('#screen').innerText()).indexOf('Not connected yet') === -1);
  await shot(page, 'live-review-locked');
  await context.close();
}

async function testTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/index.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  assert.strictEqual(await page.locator('#testBanner').isVisible(), true);
  assert.ok((await page.locator('#testBanner').innerText()).indexOf('TEST MODE') !== -1);
  assert.ok((await page.title()).indexOf('TEST') !== -1);
  await page.evaluate(async function () { await AUDIT_MOCK.setPin('4829'); });
  await shot(page, 'test-home');

  var manifest = await page.evaluate(async function () {
    var link = document.querySelector('link[rel="manifest"]').href;
    var res = await fetch(link);
    return res.json();
  });
  assert.strictEqual(manifest.short_name, 'Audit TEST');
  assert.strictEqual(manifest.display, 'standalone');

  var compressed = await page.evaluate(async function () {
    var canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1000;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1F3A5F';
    ctx.fillRect(0, 0, 2000, 1000);
    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
    var file = new File([blob], 'big.png', { type: 'image/png' });
    var out = await AuditPhotos.compressFile(file);
    return { width: out.width, height: out.height, size: out.blob.size, type: out.blob.type };
  });
  assert.strictEqual(compressed.width, 1280);
  assert.strictEqual(compressed.height, 640);
  assert.strictEqual(compressed.type, 'image/jpeg');
  assert.ok(compressed.size < 280 * 1024, 'compressed size ' + compressed.size);

  await page.click('[data-store="Thomasville OutRun"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('My scores') !== -1);
  assert.strictEqual(await page.locator('#startBtn').isDisabled(), true);
  await page.selectOption('#cashierPick', '__other');
  assert.strictEqual(await page.locator('#startBtn').isDisabled(), true);
  await page.fill('#cashierOther', 'Varun Shah');
  assert.strictEqual(await page.locator('#startBtn').isDisabled(), true);
  await page.selectOption('#openingPick', 'Felicity Moore');
  assert.strictEqual(await page.locator('#startBtn').isDisabled(), false);
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.click('#startBtn');
  await waitReady(page);
  assert.strictEqual((await current(page)).prompt, 'Walk around the building');
  await answerOk(page);

  assert.strictEqual(await page.locator('[data-act="forward"]').count(), 0);
  await page.click('[data-act="back"]');
  await page.waitForSelector('[data-prompt="Walk around the building"]');
  assert.ok((await page.locator('[data-result="ok"]').getAttribute('class')).indexOf('on') !== -1);
  assert.strictEqual(await page.locator('[data-result="not_ok"].on').count(), 0);
  assert.strictEqual(await page.locator('[data-act="forward"]').innerText(), 'Next question ›');
  await page.click('[data-act="forward"]');
  await page.waitForFunction(function () {
    var el = document.querySelector('#screen [data-screen]');
    return el && (el.getAttribute('data-prompt') || '').indexOf('main trash bin') !== -1;
  });
  assert.strictEqual(await page.locator('[data-act="forward"]').count(), 0);

  var trash = await current(page);
  assert.ok(trash.prompt.indexOf('main trash bin') !== -1);
  assert.strictEqual(await page.locator('#nextBtn').isDisabled(), true);
  await shot(page, 'test-photo-locked');
  await passPhoto(page);
  await passPhoto(page);

  var litter = await current(page);
  assert.strictEqual(litter.prompt, 'Note any litter in lot and entrance');
  await page.click('[data-result="not_ok"]');
  await page.waitForSelector('[data-screen="follow"]');
  await page.fill('#note', 'Litter near the entrance');
  var noteItem = (await current(page)).item;
  await page.click('#nextBtn');
  await waitItemChange(page, noteItem, 'follow');
  assert.strictEqual(await page.locator('[data-act="forward"]').count(), 0);
  await page.click('[data-act="back"]');
  await page.waitForSelector('[data-screen="follow"]');
  assert.strictEqual(await page.locator('#note').inputValue(), 'Litter near the entrance');
  assert.ok((await page.locator('.sel.nok').getAttribute('class')).indexOf('on') !== -1);
  await page.click('[data-act="forward"]');
  await page.waitForFunction(function () {
    var el = document.querySelector('#screen [data-screen]');
    return el && el.getAttribute('data-screen') !== 'follow';
  });
  await page.click('[data-act="back"]');
  await page.waitForSelector('#note');
  assert.strictEqual(await page.locator('#note').inputValue(), 'Litter near the entrance');
  await page.click('[data-act="forward"]');
  await page.waitForFunction(function () {
    var el = document.querySelector('#screen [data-screen]');
    return el && el.getAttribute('data-screen') !== 'follow';
  });

  await answerOk(page);
  var resumed = await current(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  assert.strictEqual((await current(page)).prompt, resumed.prompt);
  await page.click('#homeBtn');
  await page.waitForSelector('[data-screen="home"]');
  assert.ok((await page.locator('.resume').innerText()).indexOf('Thomasville OutRun') !== -1);
  await shot(page, 'test-resume');
  await page.click('[data-act="resume"]');
  await waitReady(page);
  assert.strictEqual((await current(page)).prompt, resumed.prompt);

  await context.setOffline(true);
  await answerOk(page);
  await answerOk(page);
  await page.waitForFunction(function () {
    var chip = document.getElementById('saveChip').textContent;
    var banner = document.getElementById('offlineBanner');
    return /waiting/i.test(chip) && banner && !banner.hidden && /waiting/i.test(banner.textContent);
  });
  await shot(page, 'test-offline');
  var pendingWhileOffline = await page.evaluate(function () { return AuditSync.getStatus().pending; });
  assert.ok(pendingWhileOffline >= 1);
  await page.click('#saveChip');
  await page.waitForSelector('.queue-sheet');
  assert.ok((await page.locator('.queue-sheet').innerText()).indexOf('waiting') !== -1);
  await page.click('[data-act="close-queue"]');

  await context.setOffline(false);
  await page.evaluate(function () { return AuditSync.flush(); });
  await page.waitForFunction(function () { return AuditSync.getStatus().pending === 0 && AuditSync.getStatus().online; });
  var mid = await page.evaluate(function () { return AUDIT_MOCK.counts(); });
  await page.evaluate(async function () {
    var answers = await AuditDB.all('answers');
    for (var i = 0; i < answers.length; i++) {
      var a = answers[i];
      var payload = {
        action: 'save',
        audit: { id: a.auditId, store: 'Thomasville OutRun', date: '2026-12-12', status: 'in_progress', updatedAt: a.updatedAt },
        answer: { itemId: a.itemId, result: a.result, note: a.note, prompt: a.prompt, updatedAt: a.updatedAt }
      };
      await AUDIT_MOCK.handle(payload);
      await AUDIT_MOCK.handle(payload);
    }
  });
  var afterDup = await page.evaluate(function () { return AUDIT_MOCK.counts(); });
  assert.strictEqual(afterDup.answers, mid.answers);
  assert.ok(afterDup.saves > mid.saves);

  var guard = 0;
  while ((await current(page)).screen !== 'summary') {
    guard += 1;
    assert.ok(guard < 80, 'audit did not finish');
    var now = await current(page);
    if (now.prompt && now.prompt.indexOf('Receipt paper loaded') === 0 && now.screen === 'question') {
      await page.click('[data-result="not_ok"]');
      await page.waitForSelector('[data-screen="follow"]');
      await page.fill('#note', 'Pump 4 out of paper, refilled 2 rolls');
      await page.click('[data-act="loc"][data-n="4"]');
      await page.waitForSelector('.pn.on');
      await shot(page, 'test-pumps-followup');
      var id = (await current(page)).item;
      await page.click('#nextBtn');
      await waitItemChange(page, id, 'follow');
      continue;
    }
    if (now.prompt && now.prompt.indexOf('Photo of any empty shelf') === 0 && now.screen === 'question') {
      await page.click('[data-result="not_ok"]');
      await page.waitForSelector('[data-screen="follow"]');
      assert.strictEqual(await page.locator('#nextBtn').isDisabled(), true);
      assert.ok((await page.locator('#nextHint').innerText()).indexOf('Add a short note or photo to continue.') !== -1);
      await page.fill('#note', 'Aisle 3 empty spot');
      await page.waitForFunction(function () {
        var button = document.querySelector('#nextBtn');
        return button && !button.disabled;
      });
      await page.setInputFiles('#lib', photo);
      await page.waitForSelector('.thumb img');
      var shelf = (await current(page)).item;
      await page.click('#nextBtn');
      await waitItemChange(page, shelf, 'follow');
      continue;
    }
    if (now.screen === 'temp') {
      await page.fill('#temp', '41');
      await page.waitForSelector('#tempFlag');
      assert.ok((await page.locator('#tempFlag').innerText()).indexOf('Outside') !== -1);
      await page.fill('#temp', '36');
      await page.waitForFunction(function () {
        var el = document.getElementById('tempFlag');
        return el && el.textContent.indexOf('In the') !== -1;
      });
      await page.fill('#temp', '41');
      await page.waitForFunction(function () {
        var el = document.getElementById('tempFlag');
        return el && el.textContent.indexOf('Outside') !== -1;
      });
      await shot(page, 'test-temp-flag');
      await passPhoto(page);
      continue;
    }
    if (now.screen === 'photo') {
      await passPhoto(page);
      continue;
    }
    if (now.screen === 'follow') {
      if (!(await page.locator('#note').inputValue())) await page.fill('#note', 'Noted on the walk');
      var idFollow = now.item;
      if (await page.locator('#nextBtn').isDisabled()) await addPhoto(page);
      await page.click('#nextBtn');
      await waitItemChange(page, idFollow, 'follow');
      continue;
    }
    await answerOk(page);
  }

  await shot(page, 'test-summary');
  var summary = await page.locator('#screen').innerText();
  assert.ok(/points lost/i.test(summary));
  assert.ok(summary.indexOf('Receipt paper') !== -1);
  var share = await page.evaluate(function () { return AuditApp.shareText(); });
  assert.ok(share.indexOf('*Thomasville OutRun*') === 0);
  assert.ok(share.indexOf('Score: ') !== -1 && share.indexOf('/100') !== -1);
  assert.ok(share.indexOf('*Not OK*') !== -1);
  assert.ok(share.indexOf('Pump 4 out of paper') !== -1);
  assert.ok(summary.indexOf('Cashier on previous shift: Allison Watkins') !== -1);
  assert.ok(summary.indexOf('Current cashier: Felicity Moore') !== -1);
  assert.ok(share.indexOf('Cashier on previous shift: Allison Watkins') !== -1);
  assert.ok(share.indexOf('Current cashier: Felicity Moore') !== -1);
  await page.selectOption('#cashierEdit', '__other');
  await page.fill('#cashierOtherEdit', 'Varun Shah');
  await page.waitForFunction(function () { return AuditApp.shareText().indexOf('Varun Shah') !== -1; });
  assert.ok(await page.locator('.ring').count() > 0);
  assert.ok(await page.locator('[data-score]').getAttribute('data-score') !== '');
  await page.waitForFunction(function () {
    var button = document.getElementById('submitBtn');
    return button && !button.disabled;
  });
  await page.click('#submitBtn');
  await page.waitForSelector('[data-screen="home"]');
  assert.ok((await page.locator('[data-store="Thomasville OutRun"]').innerText()).indexOf('Finished') !== -1);
  await page.waitForFunction(function () { return AuditSync.getStatus().pending === 0; });

  var review = await context.newPage();
  watch(review, errors);
  await review.goto(origin + '/manager-tools/audit-test/review.html?mock=1', { waitUntil: 'domcontentloaded' });
  await review.waitForSelector('[data-screen="pin"]');
  assert.strictEqual(await review.locator('#testBanner').isVisible(), true);
  await shot(review, 'test-pin');
  for (var i = 0; i < 3; i++) await review.click('[data-key="0"]');
  assert.strictEqual(await review.locator('[data-screen]').getAttribute('data-screen'), 'pin');
  assert.strictEqual(await review.locator('.dot.f').count(), 3);
  assert.strictEqual(await review.locator('[data-screen="checking"]').count(), 0);
  await review.click('[data-key="0"]');
  assert.strictEqual(await review.locator('[data-screen]').getAttribute('data-screen'), 'pin');
  await review.click('[data-key="ok"]');
  await review.waitForFunction(function () {
    var screen = document.querySelector('#screen [data-screen]');
    var name = screen && screen.getAttribute('data-screen');
    var msg = document.getElementById('pinMsg');
    return name === 'checking' || (msg && msg.textContent.indexOf('not right') !== -1);
  });
  await review.waitForFunction(function () {
    return document.getElementById('pinMsg') && document.getElementById('pinMsg').textContent.indexOf('not right') !== -1;
  });
  for (var good of '4829') await review.click('[data-key="' + good + '"]');
  await review.click('[data-key="ok"]');
  await review.waitForSelector('[data-screen="review"]');
  var reviewText = await review.locator('#screen').innerText();
  assert.ok(reviewText.indexOf('Thomasville OutRun') !== -1);
  assert.ok(reviewText.indexOf('Varun Shah') !== -1);
  assert.ok(reviewText.indexOf('Finished') !== -1);
  await shot(review, 'test-review');
  var paperCard = review.locator('.prob', { hasText: 'Receipt paper loaded' });
  await paperCard.locator('[data-act="resolved"]').click();
  await paperCard.locator('.cmt').fill('Good. Keep spare rolls at the pumps.');
  var shelfCard = review.locator('.prob', { hasText: 'empty shelf' });
  await shelfCard.locator('[data-act="follow_up"]').click();
  await shelfCard.locator('.cmt').fill('Restock aisle 3 from the stock room.');
  await review.waitForTimeout(700);
  await review.waitForFunction(function () { return AuditSync.getStatus().pending === 0; });
  await shot(review, 'test-review-actions');

  await page.bringToFront();
  await page.click('[data-store="Thomasville OutRun"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await page.waitForSelector('[data-item^="carry__"]');
  var carryText = await page.locator('#screen').innerText();
  assert.ok(carryText.indexOf('empty shelf') !== -1);
  assert.ok(carryText.indexOf('Restock aisle 3') !== -1);
  await shot(page, 'test-carryover');

  var live = await context.newPage();
  watch(live, errors);
  await live.route('**/*script.google.com/**', function (route) { return route.abort(); });
  await live.goto(origin + '/manager-tools/audit/index.html', { waitUntil: 'domcontentloaded' });
  await live.waitForSelector('[data-screen="home"]');
  assert.strictEqual(await live.locator('.resume').count(), 0);
  assert.strictEqual(await live.locator('#testBanner').isVisible(), false);
  await context.close();
}

async function approvalResultTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Chicago' });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/check.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="pin"]');
  await page.evaluate(async function () {
    await AUDIT_MOCK.setManagerPin('2468');
    var saturday = {
      id: 'aud_sat', store: 'Thomasville OutRun', auditor: 'Jonathan Cowan', date: '2026-12-12',
      status: 'complete', score: 40, finishedAt: '2026-12-12T15:38:00.000Z', updatedAt: '2026-12-12T15:38:00.000Z'
    };
    var sunday = {
      id: 'aud_mxm0ccszdnmdiv', store: 'Thomasville OutRun', auditor: 'Jonathan Cowan', date: '2026-12-13',
      status: 'complete', score: 92, startedAt: '2026-12-13T15:37:39.539Z', finishedAt: '2026-12-13T15:54:00.736Z',
      cashier: 'Nicole Anderson', openingCashier: 'Latrice Boykin', updatedAt: '2026-12-13T15:54:00.736Z'
    };
    await AUDIT_MOCK.handle({ action: 'save', audit: saturday });
    await AUDIT_MOCK.handle({ action: 'save', audit: sunday, answer: { itemId: 'outside-walk', prompt: 'Walk around the building', result: 'ok', updatedAt: '2026-12-13T15:40:00.000Z' } });
    await AUDIT_MOCK.handle({
      action: 'saveApproval', pin: '2468',
      approval: { id: 'apv_sat', auditId: saturday.id, store: saturday.store, date: '2026-12-12', reviewer: 'Varun Shah', status: 'complete', score: 40, startedAt: '2026-12-12T16:00:00.000Z', finishedAt: '2026-12-12T16:10:00.000Z', updatedAt: '2026-12-12T16:10:00.000Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApproval', pin: '2468',
      approval: { id: 'apv_sun', auditId: sunday.id, store: sunday.store, date: '2026-12-14T03:06:12.976Z', reviewer: 'Varun Shah', status: 'complete', score: 100, startedAt: '2026-12-14T02:55:00.000Z', finishedAt: '2026-12-14T03:06:12.976Z', updatedAt: '2026-12-14T03:06:12.976Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApprovalItem', pin: '2468',
      approval: { id: 'apv_sun', auditId: sunday.id },
      item: { itemId: 'outside-walk', decision: 'approved', updatedAt: '2026-12-14T03:00:00.000Z' }
    });
  });
  await enterManagerPin(page, '2468');
  await page.waitForSelector('[data-screen="list"]');
  await page.click('[data-act="reviewer"][data-name="Varun Shah"]');
  await page.click('[data-id="aud_mxm0ccszdnmdiv"] [data-act="open"]');
  await page.waitForSelector('[data-screen="summary"]');
  var chart = await page.evaluate(function () {
    return {
      days: Array.from(document.querySelectorAll('.trend .day')).map(function (node) { return node.textContent; }),
      labs: Array.from(document.querySelectorAll('.trend .barlab')).map(function (node) { return node.textContent; }),
      store: document.querySelector('[data-store-score]') ? document.querySelector('[data-store-score]').textContent : '',
      back: document.querySelector('[data-act="approvals"]') ? document.querySelector('[data-act="approvals"]').textContent : '',
      href: document.querySelector('.stack-bottom a') ? document.querySelector('.stack-bottom a').getAttribute('href') : ''
    };
  });
  assert.deepStrictEqual(chart.days, ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
  assert.strictEqual(chart.labs[5], '40');
  assert.strictEqual(chart.labs[6], '100');
  assert.strictEqual(chart.store, '92');
  assert.strictEqual(chart.back, 'Back to manager approvals');
  assert.strictEqual(chart.href, '');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Reviewed by Varun Shah · 9:06 PM') !== -1);
  assert.ok((await page.locator('#screen').innerText()).indexOf('review.html') === -1);
  await page.click('[data-act="approvals"]');
  await page.waitForSelector('[data-screen="list"]');
  assert.ok(page.url().indexOf('check.html') !== -1);
  assert.ok(page.url().indexOf('review.html') === -1);
  await context.close();
}

async function enterManagerPin(page, pin) {
  await page.waitForSelector('[data-screen="pin"]');
  for (var i = 0; i < pin.length; i++) await page.click('[data-key="' + pin.charAt(i) + '"]');
  await page.click('[data-key="ok"]');
}

async function approvalTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  var pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  await page.route('**/*', function (route) {
    var url = route.request().url();
    if (url.indexOf('id=missingPhoto') !== -1) return route.abort();
    if (url.indexOf('drive.google.com/thumbnail') !== -1 || url.indexOf('googleusercontent.com') !== -1) {
      return route.fulfill({ status: 200, contentType: 'image/gif', body: pixel });
    }
    return route.continue();
  });
  await page.goto(origin + '/manager-tools/audit-test/check.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="pin"]');
  assert.strictEqual(await page.locator('#testBanner').isVisible(), true);
  var seeded = await page.evaluate(async function () {
    await AUDIT_MOCK.setManagerPin('2468');
    var items = AuditFormat.visibleItems(AUDIT_CHECKLIST, 'Thomasville Chevron', 6);
    var audit = {
      id: 'aud_sample1212ch',
      store: 'Thomasville Chevron',
      auditor: 'Jonathan Cowan',
      date: '2026-12-12',
      status: 'complete',
      finishedAt: '2026-12-12T17:30:00Z',
      score: 90,
      updatedAt: '2026-12-12T17:30:00Z'
    };
    await AUDIT_MOCK.handle({ action: 'save', audit: audit });
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var answer = {
        itemId: item.id,
        prompt: item.prompt,
        section: item.sectionTitle,
        result: item.kind === 'photo' ? 'photo' : 'ok',
        note: '',
        updatedAt: '2026-12-12T17:00:00Z'
      };
      if (item.id === 'outside-trash-photo') {
        answer.photo1 = 'https://drive.google.com/file/d/trashPhotoId/view?usp=drivesdk';
        answer.photo2 = 'https://drive.google.com/file/d/signPhotoId/view?usp=drivesdk';
      }
      await AUDIT_MOCK.handle({ action: 'save', audit: audit, answer: answer });
    }
    var source = await AUDIT_MOCK.handle({ action: 'approvalSource', pin: '2468', auditId: audit.id });
    return { count: items.length, sourceItems: source.items.length, firstId: source.items[0].itemId, hasId: Object.prototype.hasOwnProperty.call(source.items[0], 'id') };
  });
  assert.strictEqual(seeded.count, 49);
  assert.strictEqual(seeded.sourceItems, 49);
  assert.strictEqual(seeded.firstId, 'outside-walk');
  assert.strictEqual(seeded.hasId, false);

  await enterManagerPin(page, '2468');
  await page.waitForSelector('[data-screen="list"]');
  var listText = await page.locator('#screen').innerText();
  assert.ok(listText.indexOf('Step 1: Select the manager reviewer') !== -1);
  assert.ok(listText.indexOf('Step 2: Pick an audit to review') !== -1);
  assert.ok(listText.indexOf('Select a reviewer in Step 1 first') !== -1);
  assert.ok(listText.indexOf('Varun Shah') !== -1);
  assert.ok(listText.indexOf('Sanchari Shah') !== -1);
  assert.ok((await page.locator('.audit-card[data-id="aud_sample1212ch"]').innerText()).indexOf('Review now') !== -1);
  assert.strictEqual(await page.locator('.audit-list.waiting').count(), 1);
  await page.click('.audit-card[data-id="aud_sample1212ch"] [data-act="open"]');
  await page.waitForSelector('.who-sheet');
  assert.ok((await page.locator('.who-sheet').innerText()).indexOf('Who is reviewing?') !== -1);
  await page.click('[data-act="pick-reviewer"][data-name="Varun Shah"]');
  await page.waitForSelector('[data-item="outside-walk"]');
  var firstText = await page.locator('#screen').innerText();
  assert.ok(firstText.indexOf('Item 1 of 49') !== -1);
  assert.ok(firstText.indexOf('Walk around the building') !== -1);
  assert.ok(firstText.indexOf('No photo taken') !== -1);
  assert.strictEqual(await page.locator('.badge').innerText(), 'OK');
  await page.click('[data-act="approve-ok"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Approve every remaining OK item that already has a photo?') !== -1);
  assert.strictEqual(await page.locator('[data-screen="item"]').getAttribute('data-item'), 'outside-walk');
  var beforeBulk = await page.evaluate(function () {
    return AUDIT_MOCK.handle({ action: 'approvalSource', pin: '2468', auditId: 'aud_sample1212ch' });
  });
  assert.strictEqual(beforeBulk.decisions.length, 0);
  await page.click('[data-act="confirm-no"]');
  assert.strictEqual((await page.locator('#screen').innerText()).indexOf('Approve every remaining OK item'), -1);

  await page.click('[data-act="approved"]');
  await page.waitForSelector('[data-item="outside-trash-photo"]');
  assert.strictEqual(await page.locator('[data-screen]').getAttribute('data-screen'), 'item');
  var secondText = await page.locator('#screen').innerText();
  assert.ok(secondText.indexOf('Item 2 of 49') !== -1);
  assert.strictEqual(await page.locator('.badge').innerText(), 'Photo');
  var photos = await page.locator('.shot img').evaluateAll(function (nodes) {
    return nodes.map(function (node) {
      return { src: node.getAttribute('src'), fallback: node.getAttribute('data-fallback') };
    });
  });
  assert.strictEqual(photos.length, 2);
  assert.strictEqual(photos[0].src, 'https://drive.google.com/thumbnail?id=trashPhotoId&sz=w1200');
  assert.strictEqual(photos[0].fallback, 'https://lh3.googleusercontent.com/d/trashPhotoId');
  assert.strictEqual(photos[1].src, 'https://drive.google.com/thumbnail?id=signPhotoId&sz=w1200');
  var links = await page.locator('.shot-open').evaluateAll(function (nodes) { return nodes.map(function (node) { return node.getAttribute('href'); }); });
  assert.deepStrictEqual(links, [
    'https://drive.google.com/file/d/trashPhotoId/view?usp=drivesdk',
    'https://drive.google.com/file/d/signPhotoId/view?usp=drivesdk'
  ]);
  await page.locator('.shot-btn').first().click();
  await page.waitForSelector('.zoom img');
  assert.strictEqual(await page.locator('.zoom img').getAttribute('src'), 'https://drive.google.com/thumbnail?id=trashPhotoId&sz=w1200');
  await shot(page, 'approval-item-2-photos');
  await page.click('[data-act="close-zoom"]');
  await page.evaluate(function () {
    var img = document.createElement('img');
    img.setAttribute('data-fallback', 'https://lh3.googleusercontent.com/d/fallbackTest');
    img.alt = 'Fallback check';
    img.src = 'https://drive.google.com/thumbnail?id=missingPhoto&sz=w1200';
    document.getElementById('screen').appendChild(img);
  });
  await page.waitForFunction(function () {
    var img = document.querySelector('img[alt="Fallback check"]');
    return img && img.getAttribute('src') === 'https://lh3.googleusercontent.com/d/fallbackTest';
  });
  await page.waitForFunction(function () { return AuditSync.getStatus().pending === 0; });
  var saved = await page.evaluate(function () {
    return AUDIT_MOCK.handle({ action: 'approvalSource', pin: '2468', auditId: 'aud_sample1212ch' });
  });
  assert.strictEqual(saved.decisions.length, 1);
  assert.strictEqual(saved.decisions[0].itemId, 'outside-walk');
  assert.strictEqual(saved.decisions[0].decision, 'approved');
  assert.strictEqual(saved.approvals.length, 1);
  assert.notStrictEqual(saved.approvals[0].status, 'complete');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="list"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Reviewing as Varun Shah') !== -1);
  assert.strictEqual(await page.locator('.audit-list.waiting').count(), 0);
  await page.click('[data-act="open"][data-id="aud_sample1212ch"]');
  await page.waitForSelector('[data-item="outside-trash-photo"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Item 2 of 49') !== -1);
  assert.strictEqual(await page.locator('[data-screen]').getAttribute('data-screen'), 'item');
  await shot(page, 'approval-resume');

  await page.evaluate(function () { return AUDIT_MOCK.setFailApprovalItems(1); });
  await page.click('[data-act="approved"]');
  await page.waitForFunction(function () {
    var el = document.querySelector('#screen [data-screen]');
    return el && el.getAttribute('data-screen') === 'item' && el.getAttribute('data-item') === 'outside-sign-photo' && AuditSync.getStatus().pending >= 1;
  });
  assert.ok((await page.locator('#screen').innerText()).indexOf('Item 3 of 49') !== -1);
  assert.strictEqual(await page.locator('.badge').innerText(), 'Photo');
  await page.waitForFunction(function () { return AuditSync.getStatus().pending === 0; }, null, { timeout: 15000 });
  var retried = await page.evaluate(function () {
    return AUDIT_MOCK.handle({ action: 'approvalSource', pin: '2468', auditId: 'aud_sample1212ch' });
  });
  assert.strictEqual(retried.decisions.length, 2);
  assert.ok(retried.decisions.some(function (row) { return row.itemId === 'outside-trash-photo' && row.decision === 'approved'; }));
  assert.strictEqual(await page.locator('[data-screen]').getAttribute('data-screen'), 'item');
  await context.close();
}

async function scoresTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  var pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  await page.route('**/*', function (route) {
    var url = route.request().url();
    if (url.indexOf('drive.google.com/thumbnail') !== -1 || url.indexOf('googleusercontent.com') !== -1) {
      return route.fulfill({ status: 200, contentType: 'image/gif', body: pixel });
    }
    return route.continue();
  });
  await page.goto(origin + '/manager-tools/audit-test/myscores.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="pin"]');
  await page.evaluate(async function () {
    await AUDIT_MOCK.setManagerPin('2468');
    await AUDIT_MOCK.setJonathanPin('1357');
    var waiting = {
      id: 'aud_wait', store: 'Thomasville Chevron', date: '2026-12-12', status: 'complete',
      finishedAt: '2026-12-12T16:00:00Z', score: 95, cashier: '', onTime: 'On time', deadline: '12:00',
      updatedAt: '2026-12-12T16:00:00Z'
    };
    var pending = {
      id: 'aud_pending', store: 'Thomasville OutRun', date: '2026-12-11', status: 'complete',
      finishedAt: '2026-12-11T16:00:00Z', score: 70, cashier: 'Allison Watkins', onTime: 'On time', deadline: '10:00',
      updatedAt: '2026-12-11T16:00:00Z'
    };
    var done = {
      id: 'aud_done', store: 'Thomasville Chevron', date: '2026-12-12', status: 'complete',
      finishedAt: '2026-12-12T17:30:00Z', score: '', cashier: '', onTime: 'On time', deadline: '12:00',
      updatedAt: '2026-12-12T17:30:00Z'
    };
    var older = {
      id: 'aud_nov', store: 'Thomasville OutRun', date: '2026-11-02', status: 'complete',
      finishedAt: '2026-11-02T18:00:00Z', score: 80, cashier: 'Allison Watkins', onTime: 'Late', deadline: '10:00',
      updatedAt: '2026-11-02T18:00:00Z'
    };
    await AUDIT_MOCK.handle({ action: 'save', audit: waiting });
    await AUDIT_MOCK.handle({ action: 'save', audit: pending });
    await AUDIT_MOCK.handle({ action: 'save', audit: done });
    await AUDIT_MOCK.handle({ action: 'save', audit: older });
    await AUDIT_MOCK.handle({
      action: 'save', audit: done,
      answer: { itemId: 'outside-walk', prompt: 'Walk around the building', result: 'ok', section: 'Outside', updatedAt: '2026-12-12T17:10:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'save', audit: done,
      answer: {
        itemId: 'cooler-temp', prompt: 'Temp', result: 'not_ok', section: 'Cooler',
        photo1: 'https://drive.google.com/file/d/coolerPhotoId/view?usp=drivesdk',
        updatedAt: '2026-12-12T17:20:00Z'
      }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApproval', pin: '2468',
      approval: { id: 'apv_pending', auditId: 'aud_pending', status: 'in_progress', score: 41, reviewer: 'NOT_SENT', startedAt: '2026-12-11T19:00:00Z', updatedAt: '2026-12-11T19:00:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApproval', pin: '2468',
      approval: { id: 'apv_done', auditId: 'aud_done', store: 'Thomasville Chevron', date: '2026-12-12', status: 'complete', score: 89, reviewer: 'Varun Shah', startedAt: '2026-12-12T18:00:00Z', finishedAt: '2026-12-12T18:20:00Z', updatedAt: '2026-12-12T18:20:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApproval', pin: '2468',
      approval: { id: 'apv_nov', auditId: 'aud_nov', status: 'complete', score: 80, reviewer: 'Sanchari Shah', startedAt: '2026-11-02T19:00:00Z', finishedAt: '2026-11-02T19:10:00Z', updatedAt: '2026-11-02T19:10:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApprovalItem', pin: '2468',
      approval: { id: 'apv_done', auditId: 'aud_done' },
      item: { itemId: 'outside-walk', decision: 'approved', updatedAt: '2026-12-12T18:05:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApprovalItem', pin: '2468',
      approval: { id: 'apv_done', auditId: 'aud_done' },
      item: { itemId: 'cooler-temp', decision: 'not_approved', reasons: ['Not actually done'], details: 'Reading was missing', updatedAt: '2026-12-12T18:10:00Z' }
    });
  });
  for (var digit of '1357') await page.click('[data-key="' + digit + '"]');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('[data-screen="daily"]');
  var daily = await page.locator('#screen').innerText();
  assert.ok(daily.indexOf('Waiting for manager review') !== -1);
  assert.ok(daily.indexOf('Not recorded') !== -1);
  assert.ok(daily.indexOf('Needs attention') !== -1);
  assert.ok(daily.indexOf('89') !== -1);
  assert.strictEqual(daily.indexOf('41'), -1);
  assert.strictEqual(daily.indexOf('NOT_SENT'), -1);
  await page.click('[data-locked="1"][data-id="aud_wait"]');
  assert.strictEqual(await page.locator('[data-screen]').getAttribute('data-screen'), 'daily');
  var lockedDetail = await page.evaluate(function () {
    return AUDIT_MOCK.handle({ action: 'myScoresDetail', pin: '1357', auditId: 'aud_wait' });
  });
  assert.strictEqual(lockedDetail.locked, true);
  await page.click('[data-act="open"][data-id="aud_done"]');
  await page.waitForSelector('[data-screen="audit"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Not actually done') !== -1);
  await page.click('[data-act="item"][data-id="cooler-temp"]');
  await page.waitForSelector('[data-screen="item"]');
  assert.strictEqual(await page.locator('.shot img').first().getAttribute('src'), 'https://drive.google.com/thumbnail?id=coolerPhotoId&sz=w1200');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Your photo') !== -1);
  assert.ok((await page.locator('#screen').innerText()).indexOf('Manager photo') !== -1);
  await page.click('[data-act="ack"]');
  await page.waitForSelector('[data-seen="1"]');
  await page.waitForFunction(function () { return AuditSync.getStatus().pending === 0; });
  await page.click('[data-act="back-audit"]');
  await page.click('[data-act="back-list"]');
  await page.click('[data-tab="month"]');
  await page.locator('#scoreMonth').fill('2026-12');
  await page.locator('#scoreMonth').dispatchEvent('change');
  await page.waitForFunction(function () {
    var box = document.querySelector('[data-screen="month"]');
    return box && box.getAttribute('data-store-avg') === '25' && box.getAttribute('data-approval-avg') === '89' && box.getAttribute('data-reviewed') === '1';
  });
  assert.ok((await page.locator('#screen').innerText()).indexOf('Needs attention') !== -1);
  assert.ok((await page.locator('#screen').innerText()).indexOf('Temp') !== -1);
  await context.close();
}

async function cashierScoreTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/cashiers.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="pin"]');
  await page.evaluate(async function () {
    await AUDIT_MOCK.setManagerPin('2468');
    var done = {
      id: 'aud_cash', store: 'Thomasville Chevron', date: '2026-12-12', status: 'complete',
      finishedAt: '2026-12-12T17:00:00Z', cashier: 'Allison Watkins', openingCashier: 'Felicity Moore',
      deadline: '12:00', updatedAt: '2026-12-12T17:00:00Z'
    };
    var waiting = {
      id: 'aud_wait_cash', store: 'Thomasville OutRun', date: '2026-12-12', status: 'complete',
      finishedAt: '2026-12-12T16:00:00Z', cashier: 'Nicole Anderson', openingCashier: 'Latrice Boykin',
      updatedAt: '2026-12-12T16:00:00Z', score: 12
    };
    await AUDIT_MOCK.handle({ action: 'save', audit: done });
    await AUDIT_MOCK.handle({ action: 'save', audit: waiting });
    await AUDIT_MOCK.handle({
      action: 'save', audit: done,
      answer: { itemId: 'outside-litter', prompt: 'Note any litter in lot and entrance', result: 'not_ok', responsible: 'prev', updatedAt: '2026-12-12T17:10:00Z', photo1: 'https://drive.google.com/file/d/litterPhotoId/view?usp=drivesdk' }
    });
    await AUDIT_MOCK.handle({
      action: 'save', audit: done,
      answer: { itemId: 'pumps-working', prompt: 'Every pump working (write pump # if not)', result: 'not_ok', responsible: 'none', note: 'Pump 3 down', pumps: [3], updatedAt: '2026-12-12T17:11:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'save', audit: done,
      answer: { itemId: 'pumps-air', prompt: 'Air vacuum and tire air machine are working (test both)', result: 'fixed', responsible: 'support', note: 'Hose replaced', updatedAt: '2026-12-12T17:12:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApproval', pin: '2468',
      approval: { id: 'apv_cash', auditId: 'aud_cash', status: 'complete', score: 80, reviewer: 'Varun Shah', startedAt: '2026-12-12T18:00:00Z', finishedAt: '2026-12-12T18:10:00Z', updatedAt: '2026-12-12T18:10:00Z' }
    });
    await AUDIT_MOCK.handle({
      action: 'saveApprovalItem', pin: '2468',
      approval: { id: 'apv_cash', auditId: 'aud_cash' },
      item: { itemId: 'outside-litter', decision: 'not_approved', reasons: ['Not actually done'], details: 'Still litter at the door', updatedAt: '2026-12-12T18:05:00Z' }
    });
  });
  for (var digit of '2468') await page.click('[data-key="' + digit + '"]');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('[data-screen="daily"]');
  await page.locator('#scoreDate').fill('2026-12-12');
  await page.locator('#scoreDate').dispatchEvent('change');
  await page.waitForFunction(function () {
    return document.body.innerText.indexOf('Miracle McRae') !== -1 && document.body.innerText.indexOf('No shift') !== -1;
  });
  var text = await page.locator('#screen').innerText();
  assert.ok(text.indexOf('Allison Watkins') !== -1);
  assert.ok(text.indexOf('Review pending') !== -1);
  assert.strictEqual(text.indexOf('12'), -1);
  await page.click('[data-name="Allison Watkins"]');
  await page.waitForSelector('[data-screen="detail"]');
  var detail = await page.locator('#screen').innerText();
  assert.ok(detail.indexOf('Poor') !== -1);
  assert.ok(detail.indexOf('Note any litter') !== -1);
  assert.ok(detail.indexOf('Every pump working') === -1);
  assert.ok(detail.indexOf('Air vacuum') === -1);
  assert.ok(detail.indexOf('Share on WhatsApp') !== -1);
  var share = await page.evaluate(function () {
    var detailState = document.querySelector('[data-screen="detail"]');
    return detailState ? detailState.innerText : '';
  });
  assert.ok(share.indexOf('Thomasville Chevron') !== -1);
  await context.close();
}

async function responsibleTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/index.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  await page.click('[data-store="Thomasville Chevron"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await waitReady(page);
  var jumped = await page.evaluate(async function () {
    var audits = await AuditDB.all('audits');
    var audit = audits[0];
    var items = AuditFormat.visibleItems(AUDIT_CHECKLIST, audit.store, AuditFormat.ctParts(audit.startedAt).weekday);
    var index = -1;
    items.forEach(function (item, i) { if (item.id === 'pumps-working') index = i; });
    audit.cursor = index;
    await AuditDB.put('audits', audit);
    await AuditDB.meta('session', { screen: 'question', auditId: audit.id, index: index });
    return index;
  });
  assert.ok(jumped > 0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-item="pumps-working"]');
  assert.strictEqual((await current(page)).prompt, 'Every pump working (write pump # if not)');
  assert.deepStrictEqual(await page.locator('.resp-row .resp').allInnerTexts(), ['Previous', 'Current', 'Both', 'Support Staff', 'None']);
  var layout = await page.evaluate(function () {
    var chips = Array.prototype.map.call(document.querySelectorAll('.resp-row .resp'), function (el) {
      var box = el.getBoundingClientRect();
      return { text: el.textContent, height: box.height, left: box.left, right: box.right, top: box.top };
    });
    return {
      overflow: chips.some(function (chip) { return chip.left < 0 || chip.right > window.innerWidth + 1; }),
      minHeight: Math.min.apply(null, chips.map(function (chip) { return chip.height; })),
      rows: chips.map(function (chip) { return Math.round(chip.top); }).filter(function (top, i, all) { return all.indexOf(top) === i; }).length
    };
  });
  assert.strictEqual(layout.overflow, false);
  assert.ok(layout.minHeight >= 40);
  assert.ok(layout.rows >= 2);
  await shot(page, 'responsible-pumps-working-mobile');
  await page.click('[data-value="support"]');
  assert.ok((await page.locator('.resp.on').innerText()).indexOf('Support Staff') !== -1);
  await page.click('[data-result="not_ok"]');
  await page.waitForSelector('[data-screen="follow"]');
  await page.fill('#note', 'Pump 3 is down');
  await page.click('[data-act="loc"][data-n="3"]');
  await page.click('[data-value="none"]');
  await page.waitForFunction(function () {
    var on = document.querySelector('.resp.on');
    return on && on.textContent.indexOf('None') !== -1;
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  assert.strictEqual((await current(page)).prompt, 'Every pump working (write pump # if not)');
  assert.ok((await page.locator('.resp.on').innerText()).indexOf('None') !== -1);
  var saved = await page.evaluate(async function () {
    var answers = await AuditDB.all('answers');
    return answers.filter(function (row) { return row.itemId === 'pumps-working'; })[0];
  });
  assert.strictEqual(saved.responsible, 'none');
  await shot(page, 'responsible-none-follow');
  await context.close();
}

async function photoLibraryTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/index.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  await page.click('[data-store="Thomasville Chevron"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await waitReady(page);
  var jumped = await page.evaluate(async function () {
    var audits = await AuditDB.all('audits');
    var audit = audits[0];
    var items = AuditFormat.visibleItems(AUDIT_CHECKLIST, audit.store, AuditFormat.ctParts(audit.startedAt).weekday);
    var index = -1;
    items.forEach(function (item, i) { if (item.id === 'cooler-temp') index = i; });
    audit.cursor = index;
    await AuditDB.put('audits', audit);
    await AuditDB.meta('session', { screen: 'question', auditId: audit.id, index: index });
    return index;
  });
  assert.ok(jumped > 0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="temp"]');
  await page.fill('#temp', '36');
  var cam = page.locator('#cam');
  var lib = page.locator('#lib');
  assert.strictEqual(await cam.getAttribute('accept'), 'image/*');
  assert.strictEqual(await cam.getAttribute('capture'), 'environment');
  assert.strictEqual(await lib.getAttribute('accept'), 'image/*');
  assert.strictEqual(await lib.getAttribute('capture'), null);
  var text = await page.locator('#screen').innerText();
  assert.ok(text.indexOf('Take photo') !== -1);
  assert.ok(text.indexOf('Choose from library') !== -1);
  assert.ok(text.indexOf('Add a photo of the reading to continue.') !== -1);
  assert.ok(text.indexOf('Take a photo of the reading to continue.') === -1);
  assert.strictEqual(await page.locator('#nextBtn').isDisabled(), true);
  await shot(page, 'cooler-temp-photo-library');
  await page.setInputFiles('#lib', photo);
  await page.waitForFunction(function () {
    var button = document.querySelector('#nextBtn');
    return button && !button.disabled;
  });
  assert.ok((await page.locator('.thumb img').count()) >= 1);
  await shot(page, 'cooler-temp-library-photo-saved');
  await context.close();
}

async function jumpToItem(page, itemId) {
  var jumped = await page.evaluate(async function (id) {
    var audits = await AuditDB.all('audits');
    var audit = audits[0];
    var items = AuditFormat.visibleItems(AUDIT_CHECKLIST, audit.store, AuditFormat.ctParts(audit.startedAt).weekday);
    var index = -1;
    items.forEach(function (item, i) { if (item.id === id) index = i; });
    audit.cursor = index;
    await AuditDB.put('audits', audit);
    await AuditDB.meta('session', { screen: 'question', auditId: audit.id, index: index });
    return index;
  }, itemId);
  assert.ok(jumped > 0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-item="' + itemId + '"]');
}

async function nextGateTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/index.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  await page.click('[data-store="Thomasville Chevron"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await waitReady(page);
  await jumpToItem(page, 'cooler-oos');
  assert.strictEqual((await current(page)).prompt, 'Items out of stock listed for order');
  await page.click('[data-result="not_ok"]');
  await page.waitForSelector('[data-screen="follow"]');
  assert.strictEqual(await page.locator('#nextBtn').isDisabled(), true);
  assert.ok((await page.locator('#nextHint').innerText()).indexOf('Add a short note or photo to continue.') !== -1);
  await shot(page, 'next-disabled-needs-note-or-photo');
  await page.setInputFiles('#lib', photo);
  await page.waitForFunction(function () {
    var button = document.querySelector('#nextBtn');
    return button && !button.disabled;
  });
  assert.strictEqual(await page.locator('#note').inputValue(), '');
  assert.strictEqual(await page.locator('#nextHint').isVisible(), false);
  await shot(page, 'next-enabled-photo-no-note');
  await context.close();
}

async function coolerEmptyTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/index.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  await page.click('[data-store="Thomasville Chevron"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await waitReady(page);
  await jumpToItem(page, 'cooler-empty');
  assert.strictEqual((await current(page)).prompt, 'No empty cooler spot while that item is in the cooler room');
  await page.click('[data-result="not_ok"]');
  await page.waitForSelector('[data-screen="follow"]');
  var text = await page.locator('#screen').innerText();
  assert.ok(text.indexOf('No empty cooler spot while that item is in the cooler room') !== -1);
  assert.strictEqual(text.indexOf('Door #'), -1);
  assert.strictEqual(await page.locator('.doors').count(), 0);
  await shot(page, 'cooler-empty-no-door-picker');
  await context.close();
}

async function iceBoxTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/index.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  await page.click('[data-store="Thomasville Chevron"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await waitReady(page);
  var jumped = await page.evaluate(async function () {
    var audits = await AuditDB.all('audits');
    var audit = audits[0];
    var items = AuditFormat.visibleItems(AUDIT_CHECKLIST, audit.store, AuditFormat.ctParts(audit.startedAt).weekday);
    var index = -1;
    items.forEach(function (item, i) { if (item.id === 'cooler-ice') index = i; });
    audit.cursor = index;
    await AuditDB.put('audits', audit);
    await AuditDB.meta('session', { screen: 'question', auditId: audit.id, index: index });
    return index;
  });
  assert.ok(jumped > 0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-item="cooler-ice"]');
  var text = await page.locator('#screen').innerText();
  assert.ok(text.indexOf('Ice box stocked with ice bags') !== -1);
  assert.ok(text.indexOf('ice merchandiser') !== -1);
  assert.ok((await page.locator('.resp.on').innerText()).indexOf('Previous') !== -1);
  await shot(page, 'ice-box-stocked-audit');
  await context.close();
}

async function priceTagTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/index.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="home"]');
  await page.click('[data-store="Thomasville Chevron"]');
  await page.selectOption('#cashierPick', 'Allison Watkins');
  await page.selectOption('#openingPick', 'Felicity Moore');
  await page.click('#startBtn');
  await waitReady(page);
  var jumped = await page.evaluate(async function () {
    var audits = await AuditDB.all('audits');
    var audit = audits[0];
    var items = AuditFormat.visibleItems(AUDIT_CHECKLIST, audit.store, AuditFormat.ctParts(audit.startedAt).weekday);
    var index = -1;
    items.forEach(function (item, i) { if (item.id === 'price-tags') index = i; });
    audit.cursor = index;
    await AuditDB.put('audits', audit);
    await AuditDB.meta('session', { screen: 'question', auditId: audit.id, index: index });
    return index;
  });
  assert.ok(jumped > 0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-item="price-tags"]');
  var text = await page.locator('#screen').innerText();
  assert.ok(text.indexOf('Price tags on impulse and novelty items') !== -1);
  assert.ok(text.indexOf('Mark Not OK if any item is missing a price.') !== -1);
  assert.ok((await page.locator('.resp.on').innerText()).indexOf('Current') !== -1);
  assert.strictEqual(await page.locator('[data-result="ok"]').count(), 1);
  assert.strictEqual(await page.locator('[data-result="not_ok"]').count(), 1);
  assert.strictEqual(await page.locator('[data-result="fixed"]').count(), 1);
  await page.click('[data-result="not_ok"]');
  await page.waitForSelector('[data-screen="follow"]');
  assert.strictEqual(await page.locator('#nextBtn').isDisabled(), true);
  assert.ok((await page.locator('#nextHint').innerText()).indexOf('Add a short note or photo to continue.') !== -1);
  await shot(page, 'price-tags-follow');
  await context.close();
}

async function enterDigits(page, pin) {
  for (var i = 0; i < pin.length; i++) await page.click('[data-key="' + pin.charAt(i) + '"]');
  await page.click('[data-key="ok"]');
}

async function pinReachTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/check.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="pin"]');
  await page.evaluate(async function () {
    await AUDIT_MOCK.setManagerPin('2468');
    await AUDIT_MOCK.setFailReads('approvalList', 1);
  });
  await enterDigits(page, '2468');
  await page.waitForSelector('[data-screen="list"]');
  assert.strictEqual(await page.locator('[data-act="retry"]').count(), 0);
  await context.close();

  context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/check.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="pin"]');
  await page.evaluate(async function () {
    await AUDIT_MOCK.setManagerPin('2468');
    await AUDIT_MOCK.setFailReads('approvalList', 2);
  });
  await enterDigits(page, '2468');
  await page.waitForSelector('[data-act="retry"]');
  var msg = await page.locator('#pinMsg').innerText();
  assert.ok(msg.indexOf('Couldn\'t reach the server, tap to retry') !== -1);
  assert.ok(msg.indexOf('not right') === -1);
  assert.strictEqual(await page.locator('.dot.f').count(), 4);
  var kept = await page.evaluate(function () {
    return sessionStorage.getItem('varsa-store-audit-test-v1-mock:manager-pin');
  });
  assert.strictEqual(kept, '2468');
  await page.click('[data-act="retry"]');
  await page.waitForSelector('[data-screen="list"]');
  await context.close();
}

async function typeDigits(page, pin) {
  for (var i = 0; i < pin.length; i++) await page.click('[data-key="' + pin.charAt(i) + '"]');
}

async function ownPinTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Chicago' });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/home.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="role"]');
  await page.evaluate(async function () {
    await AUDIT_MOCK.setTemporaryPin('jonathan', '1357');
    await AUDIT_MOCK.setManagerPin('2468');
    await AUDIT_MOCK.setForceTemp('4826');
  });
  await page.click('[data-act="role"][data-role="jonathan"]');
  await page.waitForSelector('[data-screen="pin"]');
  await typeDigits(page, '1357');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('[data-screen="set"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Set your PIN') !== -1);
  await typeDigits(page, '1234');
  await page.click('[data-key="ok"]');
  await typeDigits(page, '1234');
  await page.click('[data-key="ok"]');
  await page.waitForFunction(function () {
    var msg = document.getElementById('pinMsg');
    return msg && msg.textContent.indexOf('easy to guess') !== -1;
  });
  await page.click('[data-field="next"]');
  await typeDigits(page, '7391');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('.pin-row.on[data-field="again"]');
  await typeDigits(page, '7391');
  await shot(page, 'pin-set');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('[data-screen="menu"][data-role="jonathan"]');
  await page.click('[data-act="change-pin"]');
  await page.waitForSelector('[data-screen="change"]');
  await typeDigits(page, '7391');
  await page.click('[data-key="ok"]');
  await typeDigits(page, '8026');
  await page.click('[data-key="ok"]');
  await typeDigits(page, '8026');
  await shot(page, 'pin-change');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('[data-screen="menu"][data-role="jonathan"]');
  await page.click('[data-act="switch"]');
  await page.waitForSelector('[data-screen="role"]');
  await page.click('[data-act="role"][data-role="management"]');
  await page.waitForSelector('[data-screen="pin"]');
  await typeDigits(page, '2468');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('[data-screen="menu"][data-role="management"]');
  await page.click('[data-act="reset-jonathan"]');
  await page.waitForSelector('[data-screen="reset"]');
  await typeDigits(page, '2468');
  await page.click('[data-key="ok"]');
  await page.waitForSelector('[data-screen="reveal"]');
  assert.strictEqual((await page.locator('.temp-pin').innerText()).trim(), '4826');
  await shot(page, 'pin-reset');
  await page.click('[data-act="done-reset"]');
  await page.waitForSelector('[data-screen="menu"]');
  await page.click('[data-act="switch"]');
  await page.waitForSelector('[data-screen="role"]');
  await page.click('[data-act="role"][data-role="jonathan"]');
  await page.waitForSelector('[data-screen="pin"]');
  for (var n = 0; n < 5; n++) {
    await typeDigits(page, '0000');
    await page.click('[data-key="ok"]');
    await page.waitForFunction(function (attempt) {
      var msg = document.getElementById('pinMsg');
      if (!msg) return false;
      if (attempt < 4) return msg.textContent.indexOf('not right') !== -1;
      return msg.textContent.indexOf('10 minutes') !== -1;
    }, n);
  }
  assert.strictEqual(await page.locator('[data-locked="1"]').count(), 1);
  await shot(page, 'pin-lockout');
  await context.close();
}

async function hubTour(browser, origin, errors) {
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  watch(page, errors);
  await page.goto(origin + '/manager-tools/audit-test/home.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="role"]');
  await page.evaluate(async function () {
    await AUDIT_MOCK.setJonathanPin('1357');
    await AUDIT_MOCK.setManagerPin('2468');
    await AUDIT_MOCK.setPin('4829');
  });
  assert.ok((await page.locator('#screen').innerText()).indexOf('Step 1: Select your role') !== -1);
  await shot(page, 'audit-hub-role');
  await page.click('[data-act="role"][data-role="jonathan"]');
  await page.waitForSelector('[data-screen="pin"]');
  assert.ok((await page.locator('#screen').innerText()).indexOf('Step 2: Enter your PIN') !== -1);
  await shot(page, 'audit-hub-pin');
  for (var i = 0; i < 3; i++) await page.click('[data-key="1"]');
  assert.strictEqual(await page.locator('[data-screen]').getAttribute('data-screen'), 'pin');
  assert.strictEqual(await page.locator('.dot.f').count(), 3);
  await page.click('[data-key="1"]');
  assert.strictEqual(await page.locator('[data-screen]').getAttribute('data-screen'), 'pin');
  assert.strictEqual(await page.locator('.dot.f').count(), 4);
  await page.click('[data-key="ok"]');
  await page.waitForFunction(function () {
    var screen = document.querySelector('#screen [data-screen]');
    var name = screen && screen.getAttribute('data-screen');
    var msg = document.getElementById('pinMsg');
    return name === 'checking' || (msg && msg.textContent.indexOf('not right') !== -1);
  });
  await page.waitForFunction(function () {
    return document.getElementById('pinMsg') && document.getElementById('pinMsg').textContent.indexOf('not right') !== -1;
  });
  await enterDigits(page, '1357');
  await page.waitForSelector('[data-screen="menu"][data-role="jonathan"]');
  var jonathanTiles = await page.locator('a.hub-tile').evaluateAll(function (nodes) {
    return nodes.map(function (node) { return node.getAttribute('href'); });
  });
  assert.deepStrictEqual(jonathanTiles, ['index.html?mock=1', 'myscores.html?mock=1']);
  assert.ok((await page.locator('#screen').innerText()).indexOf('Change PIN') !== -1);
  assert.ok((await page.locator('#screen').innerText()).indexOf('Signed in as Cashier Audit') !== -1);
  await shot(page, 'audit-hub-jonathan');
  await page.goto(origin + '/manager-tools/audit-test/myscores.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="daily"]');
  await page.goto(origin + '/manager-tools/audit-test/home.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.click('[data-act="switch"]');
  await page.waitForSelector('[data-screen="role"]');
  await page.click('[data-act="role"][data-role="management"]');
  await page.waitForSelector('[data-screen="pin"]');
  await enterDigits(page, '2468');
  await page.waitForSelector('[data-screen="menu"][data-role="management"]');
  var managementTiles = await page.locator('a.hub-tile').evaluateAll(function (nodes) {
    return nodes.map(function (node) { return node.getAttribute('href'); });
  });
  assert.deepStrictEqual(managementTiles, ['review.html?mock=1', 'check.html?mock=1', 'cashiers.html?mock=1']);
  assert.ok((await page.locator('#screen').innerText()).indexOf('Reset Cashier Audit PIN') !== -1);
  assert.ok((await page.locator('#screen').innerText()).indexOf('Signed in as Management') !== -1);
  await shot(page, 'audit-hub-management');
  var keys = await page.evaluate(function () {
    return {
      role: sessionStorage.getItem('varsa-store-audit-test-v1-mock:hub-role'),
      manager: sessionStorage.getItem('varsa-store-audit-test-v1-mock:manager-pin'),
      review: sessionStorage.getItem('varsa-store-audit-test-v1-mock:review-pin'),
      jonathan: sessionStorage.getItem('varsa-store-audit-test-v1-mock:jonathan-pin')
    };
  });
  assert.strictEqual(keys.role, 'management');
  assert.strictEqual(keys.manager, '2468');
  assert.strictEqual(keys.review, '2468');
  assert.strictEqual(keys.jonathan, null);
  await page.goto(origin + '/manager-tools/audit-test/check.html?mock=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-screen="list"]');
  assert.strictEqual(await page.locator('.navbtn[href="home.html"]').innerText(), 'Audit Home');
  assert.strictEqual(await page.locator('#home').innerText(), 'Home');
  assert.strictEqual(await page.locator('#home').getAttribute('href'), '../../');
  assert.strictEqual(await page.locator('#backBtn').innerText(), '‹ Back');
  await shot(page, 'audit-hub-bar');
  await page.click('#backBtn');
  await page.waitForSelector('[data-screen="menu"][data-role="management"]');
  await context.close();
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
