/* Employee Portal Training player loads, voice controls exist, and the quiz scores a pass.
   Run: node training/portal/portal.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..', '..');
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

async function pausePlayer(page) {
  var play = page.locator('#playBtn');
  if (await play.count()) {
    var label = await play.textContent();
    if (label === 'Pause') await play.click();
  }
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  if (!fs.existsSync(playwrightPath)) throw new Error('playwright-core missing at ' + playwrightPath);
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var origin = 'http://127.0.0.1:' + server.address().port;
  var browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  var context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  var page = await context.newPage();
  page.setDefaultTimeout(25000);

  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true,
      token: 'demo-token',
      user: { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier' },
      exp: Date.now() + 3600000
    }));
  });

  await page.goto(origin + '/cashier-ops/?demo=1&menu=training');
  await page.waitForSelector('[data-group="mandatory"]');
  assert.strictEqual(await page.locator('[data-group="mandatory"] h2').textContent(), 'Mandatory Training');
  assert.ok(await page.locator('[data-tool="counting-app-training"]').count() === 1);
  assert.ok(await page.locator('[data-tool="employee-portal-training"]').count() === 1);
  assert.strictEqual(await page.locator('[data-tool="employee-portal-training"]').getAttribute('href'), '../training/portal/?demo=1');

  await page.goto(origin + '/training/?demo=1');
  await page.waitForSelector('[data-group="mandatory"]');
  assert.strictEqual(await page.locator('[data-group="mandatory"] h2').textContent(), 'Mandatory Training');
  assert.ok(await page.locator('[data-guide="employee-portal-training"]').count() === 1);

  await page.goto(origin + '/training/portal/?demo=1');
  await page.waitForSelector('#startBtn');
  assert.ok(await page.locator('a#home').count() === 1);
  assert.ok(await page.locator('#back').count() === 1);
  assert.ok((await page.locator('h1').textContent()).indexOf('Employee Portal Training') >= 0);
  await page.fill('#cashierName', 'Miracle McRae');
  await page.click('#startBtn');
  await page.waitForSelector('#stepText');
  await pausePlayer(page);
  assert.ok((await page.locator('.top span').textContent()).indexOf('Step 1 of 31') >= 0);
  assert.strictEqual(await page.locator('h1').textContent(), 'Sign in');
  assert.ok(await page.locator('#muteBtn').count() === 1);
  assert.ok(await page.locator('#replayBtn').count() === 1);
  assert.ok(await page.locator('#playBtn').count() === 1);
  assert.ok(await page.locator('#nextBtn').count() === 1);
  assert.ok(await page.locator('#backBtn').count() === 1);
  assert.ok(await page.locator('.bar').count() === 1);
  await page.waitForFunction(function () {
    var img = document.querySelector('.shot img');
    return img && img.complete && img.naturalWidth > 0;
  });
  await page.screenshot({ path: path.join(shots, 'portal-training-player-step1.png'), fullPage: false });

  await page.click('#nextBtn');
  await pausePlayer(page);
  assert.strictEqual(await page.locator('h1').textContent(), 'Home');
  await page.click('#nextBtn');
  await pausePlayer(page);
  assert.strictEqual(await page.locator('h1').textContent(), "Today's Updates");

  var guard = 0;
  while ((await page.locator('h1').textContent()) !== 'Till Close' && guard < 40) {
    await page.click('#nextBtn');
    await pausePlayer(page);
    guard += 1;
  }
  assert.strictEqual(await page.locator('h1').textContent(), 'Till Close');
  await page.waitForFunction(function () {
    var img = document.querySelector('.shot img');
    return img && img.complete && img.naturalWidth > 0;
  });
  await page.screenshot({ path: path.join(shots, 'portal-training-player-till-close.png'), fullPage: false });

  guard = 0;
  while (await page.locator('#nextBtn').count() && (await page.locator('#nextBtn').textContent()) !== 'Start quiz' && guard < 40) {
    await page.click('#nextBtn');
    await pausePlayer(page);
    guard += 1;
  }
  await page.click('#nextBtn');
  await page.waitForSelector('[data-choice]');
  assert.ok((await page.locator('.top span').textContent()).indexOf('Question 1 of 15') >= 0);
  await page.screenshot({ path: path.join(shots, 'portal-training-quiz.png'), fullPage: false });

  var quiz = await page.evaluate(function () { return window.PortalTraining.QUIZ; });
  var i;
  for (i = 0; i < quiz.length; i++) {
    await page.click('[data-choice="' + quiz[i].answer + '"]');
    await page.waitForSelector('.explain');
    await page.click('#nextBtn');
  }
  await page.waitForSelector('#scoreLine');
  assert.strictEqual(await page.locator('#scoreName').textContent(), 'Miracle McRae');
  assert.ok((await page.locator('#scoreWhen').textContent()).length > 8);
  assert.strictEqual(await page.locator('#scoreLine').textContent(), 'You scored 15/15');
  assert.ok((await page.locator('#scoreResult').textContent()).indexOf('Passed') >= 0);
  assert.ok(await page.locator('#retakeBtn').count() === 1);
  await page.screenshot({ path: path.join(shots, 'portal-training-score-pass.png'), fullPage: false });

  await page.click('#retakeBtn');
  await page.waitForSelector('[data-choice]');
  quiz = await page.evaluate(function () { return window.PortalTraining.QUIZ; });
  for (i = 0; i < quiz.length; i++) {
    var wrong = (quiz[i].answer + 1) % 4;
    var pick = i < 11 ? quiz[i].answer : wrong;
    await page.click('[data-choice="' + pick + '"]');
    await page.waitForSelector('.explain');
    await page.click('#nextBtn');
  }
  await page.waitForSelector('#scoreLine');
  assert.strictEqual(await page.locator('#scoreLine').textContent(), 'You scored 11/15');
  assert.ok((await page.locator('#scoreResult').textContent()).indexOf('Not yet') >= 0);

  var body = await page.locator('body').innerText();
  assert.strictEqual(/sunshine/i.test(body), false);
  assert.ok(body.indexOf('Miracle McRae') >= 0);

  await noSkipChecks(browser, origin);

  await browser.close();
  server.close();
  console.log('training/portal/portal.browser.test.js ok');
}

async function openPlayer(page, origin) {
  await page.goto(origin + '/?demo=1');
  await page.evaluate(function () {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify({
      demo: true,
      token: 'demo-token',
      user: { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier' },
      exp: Date.now() + 3600000
    }));
  });
  await page.goto(origin + '/training/portal/?demo=1');
  await page.waitForSelector('#startBtn');
  await page.fill('#cashierName', 'Miracle McRae');
  await page.click('#startBtn');
  await page.waitForSelector('#stepText');
}

async function finishCurrentUtterance(page) {
  await page.evaluate(function () {
    var u = window.__currentUtterance;
    if (window.speechSynthesis) window.speechSynthesis.speaking = false;
    if (u && typeof u.onend === 'function') u.onend({});
  });
}

async function finishStepSpeech(page) {
  var guard = 0;
  var startStep = await page.evaluate(function () { return window.PortalTraining.state.step; });
  while (guard < 20) {
    var now = await page.evaluate(function () { return window.PortalTraining.state.step; });
    if (now !== startStep) return;
    var has = await page.evaluate(function () { return !!window.__currentUtterance; });
    if (!has) {
      await page.waitForTimeout(200);
      guard += 1;
      continue;
    }
    await finishCurrentUtterance(page);
    await page.waitForTimeout(80);
    guard += 1;
  }
}

async function noSkipChecks(browser, origin) {
  var mockContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mockContext.addInitScript(function () {
    window.__spoken = [];
    window.__currentUtterance = null;
    function Utterance(text) { this.text = text; }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: Utterance });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        speaking: false,
        pending: false,
        cancel: function () {
          var u = window.__currentUtterance;
          this.speaking = false;
          window.__currentUtterance = null;
          if (u && typeof u.onerror === 'function') u.onerror({ error: 'interrupted' });
        },
        speak: function (u) {
          window.__spoken.push(u.text);
          window.__currentUtterance = u;
          this.speaking = true;
          if (typeof u.onstart === 'function') u.onstart({});
        },
        getVoices: function () { return []; }
      }
    });
  });
  var mockPage = await mockContext.newPage();
  mockPage.setDefaultTimeout(25000);
  await openPlayer(mockPage, origin);
  assert.strictEqual(await mockPage.locator('h1').textContent(), 'Sign in');
  var spoken = await mockPage.evaluate(function () { return window.__spoken.slice(); });
  assert.ok(spoken.length >= 1, 'speech queue should start');
  await mockPage.waitForTimeout(12000);
  assert.strictEqual(await mockPage.locator('h1').textContent(), 'Sign in', 'long step must not auto-advance before speech ends');
  await mockPage.evaluate(function () {
    var u = window.__currentUtterance;
    if (u && typeof u.onerror === 'function') u.onerror({ error: 'interrupted' });
  });
  await mockPage.waitForTimeout(2000);
  assert.strictEqual(await mockPage.locator('h1').textContent(), 'Sign in', 'interrupted speech must not advance the step');
  await finishStepSpeech(mockPage);
  await mockPage.waitForTimeout(1700);
  assert.strictEqual(await mockPage.locator('h1').textContent(), 'Home', 'step advances only after the last sentence ends');
  await mockContext.close();

  var lockedContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await lockedContext.addInitScript(function () {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, writable: true, value: undefined });
  });
  var lockedPage = await lockedContext.newPage();
  lockedPage.setDefaultTimeout(25000);
  await openPlayer(lockedPage, origin);
  assert.strictEqual(await lockedPage.locator('h1').textContent(), 'Sign in');
  assert.ok(await lockedPage.locator('#playPrompt').count() === 1);
  assert.ok((await lockedPage.locator('#playPrompt').textContent()).indexOf('Tap Play to hear this step') >= 0);
  await lockedPage.waitForTimeout(8000);
  assert.strictEqual(await lockedPage.locator('h1').textContent(), 'Sign in', 'locked audio must not auto-advance');
  await lockedPage.click('#nextBtn');
  await lockedPage.waitForSelector('#stepText');
  assert.strictEqual(await lockedPage.locator('h1').textContent(), 'Home', 'Next still works when audio is locked');
  await lockedContext.close();
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
