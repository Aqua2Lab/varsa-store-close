/* Headless checks for Training Videos. Run: node training-videos/videos.browser.test.js */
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
  if (/\.mp4$/.test(file)) return 'video/mp4';
  if (/\.jpe?g$/.test(file)) return 'image/jpeg';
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
      res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' });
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
async function signIn(page, email) {
  await page.waitForSelector('#login-email');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'portal-demo');
  await page.click('#login-submit');
  await page.waitForSelector('.videos-title');
}
async function videoReady(page, index) {
  await page.waitForFunction(function (i) {
    var video = document.querySelectorAll('video')[i];
    return video && video.readyState >= 1 && video.videoWidth > 0;
  }, index);
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var port = server.address().port;
  var origin = 'http://127.0.0.1:' + port;
  var errors = [];
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });

  var mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await mobile.newPage();
  watch(page, errors);
  page.setDefaultTimeout(30000);

  await page.goto(origin + '/training-videos/?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#login-email');
  assert.strictEqual(await page.locator('h1').textContent(), 'Sign in');
  assert.ok((await page.locator('body').innerText()).indexOf('same email and password you use to check your hours') >= 0);
  assert.strictEqual(await page.locator('.videos-title').count(), 0);
  assert.strictEqual(await page.locator('video').count(), 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Pump Receipt Paper Reload') === -1);
  assert.ok((await page.locator('body').innerText()).indexOf('Slushie Mixing') === -1);
  assert.ok((await page.locator('body').innerText()).indexOf('Community Coffee Machine Cleaning') === -1);
  assert.ok((await page.locator('body').innerText()).indexOf('Fountain Machine: Remove & Reinstall Nozzles for Cleaning') === -1);
  await page.screenshot({ path: path.join(shots, 'training-videos-signed-out-mobile.png'), fullPage: true });

  await signIn(page, 'miraclemcrae001@gmail.com');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Miracle McRae');
  assert.strictEqual(await page.locator('.videos-title').textContent(), 'Training Videos');
  var body = await page.locator('body').innerText();
  assert.ok(body.indexOf('Pump Receipt Paper Reload') >= 0);
  assert.ok(body.indexOf('How to open the pump printer with the key and load a new receipt paper roll.') >= 0);
  assert.ok(body.indexOf('Slushie Mixing') >= 0);
  assert.ok(body.indexOf('How to mix the slushie machine product.') >= 0);
  assert.ok(body.indexOf('Frazil bag: one bag per mixing jug. Half warm water, add the bag, shake, top up with cold water to the arrow. Slush Puppie 1-gallon base: 1 part base to 5 parts water. Do not pour a whole base jug into one mixing jug.') >= 0);
  assert.ok(body.indexOf('Community Coffee Machine Cleaning') >= 0);
  assert.ok(body.indexOf('Clean the canister pipe, then run the nightly cleaning pouch on the BUNN machine. Part 2 is night shift only.') >= 0);
  assert.ok(body.indexOf('Part 1: Dismantle & clean the plastic pipe on the canister') >= 0);
  assert.ok(body.indexOf('Handle gently') >= 0);
  assert.ok(body.indexOf('snaps back up and locks') >= 0);
  assert.ok(body.indexOf('Part 2: Nightly cleaning pouch (0:54, night shift only)') >= 0);
  assert.ok(body.indexOf('Night shift only, do this at the end of the night.') >= 0);
  assert.ok(body.indexOf('Put ONE vendor-provided cleaning pouch in the funnel in place of the filter and coffee.') >= 0);
  assert.ok(body.indexOf('When it finishes, rinse out the coffee pot/carafe.') >= 0);
  assert.strictEqual(await page.locator('[data-video="coffee-canister-cleaning"]').count(), 1);
  assert.strictEqual(await page.locator('[data-video="coffee-canister-cleaning"] video').count(), 2);
  assert.ok(body.indexOf('Fountain Machine: Remove & Reinstall Nozzles for Cleaning') >= 0);
  assert.ok(body.indexOf('How to remove the fountain drink machine black outer nozzle and white inner diffuser for cleaning, and put them back so the dispenser runs cleanly.') >= 0);
  assert.ok(body.indexOf('twist the black outer nozzle to the left') >= 0);
  assert.ok(body.indexOf('twist to the right (clockwise) until it locks') >= 0);
  assert.strictEqual(await page.locator('video').count(), 5);
  await videoReady(page, 0);
  await videoReady(page, 1);
  await videoReady(page, 2);
  await videoReady(page, 3);
  await videoReady(page, 4);
  await page.locator('video').nth(0).evaluate(function (video) { return video.play(); });
  await page.waitForFunction(function () {
    var video = document.querySelectorAll('video')[0];
    return video && !video.paused && video.currentTime > 0;
  });
  await page.locator('video').nth(0).evaluate(function (video) { video.pause(); });
  await page.locator('video').nth(1).evaluate(function (video) { return video.play(); });
  await page.waitForFunction(function () {
    var video = document.querySelectorAll('video')[1];
    return video && !video.paused && video.currentTime > 0;
  });
  await page.locator('video').nth(1).evaluate(function (video) { video.pause(); });
  await page.locator('video').nth(2).evaluate(function (video) { return video.play(); });
  await page.waitForFunction(function () {
    var video = document.querySelectorAll('video')[2];
    return video && !video.paused && video.currentTime > 0 && !video.error;
  });
  await page.locator('video').nth(2).evaluate(function (video) { video.pause(); });
  await page.locator('video').nth(3).evaluate(function (video) { return video.play(); });
  await page.waitForFunction(function () {
    var video = document.querySelectorAll('video')[3];
    return video && !video.paused && video.currentTime > 0 && !video.error;
  });
  await page.locator('video').nth(3).evaluate(function (video) { video.pause(); });
  await page.locator('video').nth(4).evaluate(function (video) { return video.play(); });
  await page.waitForFunction(function () {
    var video = document.querySelectorAll('video')[4];
    return video && !video.paused && video.currentTime > 0 && !video.error;
  });
  await page.locator('video').nth(4).evaluate(function (video) { video.pause(); });
  await page.screenshot({ path: path.join(shots, 'training-videos-cashier-mobile.png'), fullPage: true });

  var session = await page.evaluate(function () { return JSON.parse(localStorage.getItem('varsa.portal.session.v1') || 'null'); });
  assert.ok(session && session.user && session.user.email === 'miraclemcrae001@gmail.com');
  await page.goto(origin + '/portal/?demo=1');
  await page.waitForSelector('.user-name');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Miracle McRae');
  assert.ok(await page.locator('#login-email').count() === 0);
  assert.ok((await page.locator('body').innerText()).indexOf('Training Videos') >= 0);

  await page.goto(origin + '/?demo=1');
  await page.waitForSelector('[data-tool="menu-training"]');
  await page.click('#logout');
  await page.goto(origin + '/training-videos/?demo=1');
  await page.waitForSelector('#login-email');
  assert.strictEqual(await page.locator('video').count(), 0);

  await signIn(page, 'danellj22@gmail.com');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Jonathan Cowan');
  assert.strictEqual(await page.locator('video').count(), 5);
  await page.screenshot({ path: path.join(shots, 'training-videos-manager-mobile.png'), fullPage: true });

  await page.goto(origin + '/training-videos/?demo=1');
  await page.evaluate(function () { localStorage.removeItem('varsa.portal.session.v1'); });
  await page.reload();
  await signIn(page, 'varun.shah@gmail.com');
  assert.strictEqual(await page.locator('.user-name').textContent(), 'Varun Shah');
  assert.strictEqual(await page.locator('video').count(), 5);

  await mobile.close();

  var desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var desk = await desktop.newPage();
  watch(desk, errors);
  desk.setDefaultTimeout(30000);
  await desk.goto(origin + '/?demo=1');
  await desk.evaluate(function () { localStorage.clear(); });
  await desk.reload();
  await desk.waitForSelector('#login-email');
  await desk.fill('#login-email', 'rich.x0423@gmail.com');
  await desk.fill('#login-password', 'portal-demo');
  await desk.click('#login-submit');
  await desk.waitForSelector('[data-tool="menu-training"]');
  await desk.click('[data-tool="menu-training"]');
  await desk.waitForSelector('[data-tool="training-videos"]');
  await desk.click('[data-tool="training-videos"]');
  await desk.waitForSelector('.videos-title');
  assert.strictEqual(await desk.locator('.user-name').textContent(), 'Calvin Rich');
  assert.strictEqual(await desk.locator('video').count(), 5);
  await desk.screenshot({ path: path.join(shots, 'training-videos-support-desktop.png'), fullPage: true });
  await desktop.close();

  await browser.close();
  server.close();
  if (errors.length) {
    console.error(errors.join('\n'));
    throw new Error('browser errors');
  }
  console.log('training-videos/videos.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
