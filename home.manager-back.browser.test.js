/* Cashier sessions must not see a manager back link on cashier-reachable pages.
   Run: node home.manager-back.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');
var tools = require('./home-tools.js');

var root = __dirname;
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  if (/\.webmanifest$/.test(file)) return 'application/manifest+json';
  if (/\.png$/.test(file)) return 'image/png';
  if (/\.mp4$/.test(file)) return 'video/mp4';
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

function hrefToPath(href) {
  href = String(href || '').split('#')[0];
  if (!href || /^https?:/i.test(href)) return '';
  var q = href.indexOf('?');
  var pathPart = q >= 0 ? href.slice(0, q) : href;
  var query = q >= 0 ? href.slice(q) : '';
  if (pathPart.slice(-1) === '/') pathPart += '';
  return '/' + pathPart + (query ? query + '&demo=1' : '?demo=1');
}

function cashierPages() {
  var hrefs = [];
  tools.CASHIER_TOOLS.forEach(function (tool) { hrefs.push(tool.href); });
  tools.SUPPORT_TOOLS.forEach(function (tool) { hrefs.push(tool.href); });
  tools.cashierOpsTools().forEach(function (tool) { hrefs.push(tool.href); });
  hrefs.push(
    'cashier-ops/?menu=shift',
    'cashier-ops/?menu=time',
    'cashier-ops/?menu=store',
    'cashier-ops/?menu=training',
    'cashier-ops/?menu=pay',
    'cashier-ops/?menu=performance',
    'feedback/',
    'cashier-tools/',
    'training/cash-box-handover/',
    'store-close/',
    'cashier-tools/till_close.html',
    'sales/',
    'scorecard/',
    'orders/',
    'pricing/',
    'tickets/',
    'onboarding/',
    'support/',
    'portal/',
    'manager-tools/audit/home.html',
    'manager-tools/expenses.html?from=cashier',
    'manager-tools/schedule_view.html'
  );
  var pages = [];
  var seen = {};
  hrefs.forEach(function (href) {
    var url = hrefToPath(href);
    if (!url || seen[url]) return;
    seen[url] = true;
    pages.push(url);
  });
  return pages;
}

function session(role, email, name) {
  return {
    demo: true,
    token: 'demo-token',
    user: { email: email, name: name, role: role, title: role === 'support' ? 'Store Support & Stocking' : role === 'manager' ? 'Store Manager' : 'Cashier' },
    exp: Date.now() + 12 * 60 * 60 * 1000
  };
}

async function visibleManagerBack(page) {
  return page.evaluate(function () {
    function visible(el) {
      if (!el) return false;
      if (el.hidden) return false;
      var style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      return true;
    }
    return Array.prototype.map.call(document.querySelectorAll('a'), function (a) {
      if (!visible(a)) return null;
      var text = String(a.textContent || '').replace(/\s+/g, ' ').trim();
      var href = a.getAttribute('href') || '';
      var managerText = /manager home|manager tools/i.test(text);
      var managerHref = /(^|\/|\.\.\/)manager-tools\/?(\?|$)/.test(href) ||
        /(^|\/|\.\.\/)manager-tools\/index\.html/.test(href) ||
        href === 'index.html' && /manager tools/i.test(text) ||
        /(^|\/|\.\.\/)manager\/?(\?|$)/.test(href);
      if (managerText || (managerHref && /back|manager|←|‹/i.test(text))) {
        return { text: text, href: href };
      }
      return null;
    }).filter(Boolean);
  });
}

async function setSession(page, data) {
  await page.evaluate(function (payload) {
    localStorage.setItem('varsa.portal.session.v1', JSON.stringify(payload));
  }, data);
}

async function main() {
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var port = server.address().port;
  var origin = 'http://127.0.0.1:' + port;
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  var context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  var page = await context.newPage();
  page.setDefaultTimeout(20000);

  var pages = cashierPages();
  assert.ok(pages.length >= 15, 'expected cashier-reachable pages, found ' + pages.length);

  await page.goto(origin + '/?demo=1');
  await setSession(page, session('cashier', 'miraclemcrae001@gmail.com', 'Miracle McRae'));

  var cashierHits = [];
  var i;
  for (i = 0; i < pages.length; i++) {
    await page.goto(origin + pages[i], { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(150);
    var hits = await visibleManagerBack(page);
    if (hits.length) cashierHits.push(pages[i] + ' -> ' + JSON.stringify(hits));
  }
  assert.deepStrictEqual(cashierHits, [], 'cashier session saw a manager back link: ' + cashierHits.join(' | '));

  await setSession(page, session('cashier', 'miraclemcrae001@gmail.com', 'Miracle McRae'));
  await page.goto(origin + '/cashier-ops/?demo=1&menu=shift');
  await page.waitForSelector('.page-title');
  var opsTools = await page.$$eval('.tool b', function (nodes) { return nodes.map(function (n) { return n.textContent; }); });
  assert.ok(opsTools.indexOf('Nightly Store Close') === -1);
  assert.ok(opsTools.indexOf('Till Close') >= 0);
  assert.ok(opsTools.indexOf('Daily Shift Checklist') >= 0);
  assert.ok(opsTools.indexOf('End of Shift') === -1);

  await page.goto(origin + '/store-close/?demo=1');
  await page.waitForSelector('h1');
  assert.strictEqual(await page.locator('[data-manager-back]').isVisible(), false);

  await setSession(page, session('manager', 'danellj22@gmail.com', 'Jonathan Cowan'));
  await page.goto(origin + '/store-close/?demo=1');
  await page.waitForSelector('h1');
  var managerStoreClose = await visibleManagerBack(page);
  assert.ok(managerStoreClose.some(function (hit) { return /manager home/i.test(hit.text); }), 'manager should still see Back to Manager Home on store close');

  await browser.close();
  server.close();
  console.log('home.manager-back.browser.test.js ok (' + pages.length + ' cashier-reachable pages)');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
