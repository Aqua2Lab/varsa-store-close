/* Phone checks for the cashier daily checklist, photos, and offline sync.
   Run: node cashier-checklist/checklist.browser.test.js */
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
async function jpegFile(page, name) {
  var bytes = await page.evaluate(async function () {
    var canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1F2A44';
    ctx.fillRect(0, 0, 48, 48);
    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/jpeg', 0.8); });
    var buf = await blob.arrayBuffer();
    return Array.from(new Uint8Array(buf));
  });
  var file = path.join(shots, name);
  fs.writeFileSync(file, Buffer.from(bytes));
  return file;
}
async function idbState(page) {
  return page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open('varsa.cashier.checklist.v1');
      req.onerror = function () { reject(req.error); };
      req.onsuccess = function () {
        var db = req.result;
        var out = { drafts: [], photos: [], queue: [], reports: [] };
        var left = 4;
        ['drafts', 'photos', 'queue', 'reports'].forEach(function (name) {
          var tx = db.transaction(name, 'readonly');
          tx.objectStore(name).getAll().onsuccess = function (ev) {
            out[name] = ev.target.result || [];
            left -= 1;
            if (!left) resolve(out);
          };
        });
      };
    });
  });
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  page.setDefaultTimeout(30000);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', 'miraclemcrae001@gmail.com');
  await page.click('#login-continue');
  await page.waitForSelector('#login-password');
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('[data-tool="cashier-checklist"]');
  await page.evaluate(function () {
    localStorage.setItem('varsa.ops.v1', JSON.stringify({ checklists: { start: [], end: [] }, progress: {}, shiftsLive: [] }));
  });
  await page.click('[data-tool="cashier-checklist"]');
  await page.waitForSelector('#current-task');
  assert.ok((await page.locator('#section-count').innerText()).indexOf('Opening & $300 Register Till') >= 0);
  assert.ok((await page.locator('#current-task').innerText()).indexOf('$300') >= 0);
  await page.screenshot({ path: path.join(shots, 'checklist-section-opening.png'), fullPage: true });

  await page.click('#mark-done');
  await page.waitForFunction(function () {
    return (document.getElementById('progress-count') || {}).textContent.indexOf('1 of') >= 0;
  });
  await page.click('#mark-done');
  await page.click('#mark-done');
  await page.waitForSelector('[data-current="pump-islands"]');
  assert.ok((await page.locator('#section-count').innerText()).indexOf('Forecourt') >= 0);
  assert.strictEqual(await page.locator('#mark-done').isDisabled(), true);
  var before = await jpegFile(page, 'checklist-before.jpg');
  var after = await jpegFile(page, 'checklist-after.jpg');
  await page.setInputFiles('input[data-photo-side="before"]', before);
  await page.waitForSelector('.photo-preview');
  await page.setInputFiles('input[data-photo-side="after"]', after);
  await page.waitForFunction(function () { return document.querySelectorAll('.photo-preview').length >= 2; });
  assert.strictEqual(await page.locator('#mark-done').isDisabled(), false);
  await page.screenshot({ path: path.join(shots, 'checklist-before-after-photos.png'), fullPage: true });
  await page.click('#mark-done');
  await page.waitForFunction(function () {
    return (document.getElementById('current-task') || {}).getAttribute('data-current') === 'squeegees';
  });

  await context.setOffline(true);
  await page.evaluate(function () { window.dispatchEvent(new Event('offline')); });
  await page.waitForFunction(function () {
    return (document.getElementById('sync-bar') || {}).textContent.indexOf('Offline') >= 0;
  });
  await page.setInputFiles('input[data-photo-side="before"]', before);
  await page.waitForSelector('.photo-preview');
  await page.setInputFiles('input[data-photo-side="after"]', after);
  await page.waitForFunction(function () { return document.querySelectorAll('.photo-preview').length >= 2; });
  await page.click('#mark-done');
  await page.waitForFunction(function () {
    return (document.getElementById('current-task') || {}).getAttribute('data-current') === 'outdoor-trash';
  });
  var offlineState = await idbState(page);
  assert.ok(offlineState.photos.length >= 4);
  assert.ok(offlineState.queue.length >= 1);
  assert.ok((await page.locator('#sync-bar').innerText()).indexOf('saved on phone') >= 0);
  await page.screenshot({ path: path.join(shots, 'checklist-offline-pending.png'), fullPage: true });

  await page.reload();
  await page.waitForSelector('#current-task');
  assert.strictEqual(await page.locator('#current-task').getAttribute('data-current'), 'outdoor-trash');
  var reloaded = await idbState(page);
  assert.ok(reloaded.drafts.some(function (row) { return row.items && row.items.squeegees && row.items.squeegees.done; }));
  assert.ok(reloaded.photos.length >= 4);

  await context.setOffline(false);
  await page.evaluate(function () { window.dispatchEvent(new Event('online')); });
  await page.click('#sync-now');
  await page.waitForFunction(function () {
    return (document.getElementById('sync-bar') || {}).textContent.indexOf('All synced') >= 0;
  });
  var synced = await idbState(page);
  assert.strictEqual(synced.queue.length, 0);
  assert.ok(synced.reports.length >= 1);
  await page.screenshot({ path: path.join(shots, 'checklist-online-synced.png'), fullPage: true });

  await browser.close();
  server.close();
  console.log('cashier-checklist/checklist.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
