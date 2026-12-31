/* Crawl cashier-reachable pages and assert Home plus the parent sub-menu back link.
   Also checks manager navigation still works.
   Run: node home.cashier-nav.browser.test.js */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');
var tools = require('./home-tools.js');
var training = require('./training/modules.js');

var root = __dirname;
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';
var shots = '/opt/cursor/artifacts';

var REMOVED = [
  /store-close\/?/,
  /product_issue/,
  /product-issue/,
  /onboarding\/?/,
  /cashier-audit/,
  /audit\/home\.html/,
  /item-photo/,
  /schedule_view\.html/,
  /cashier-tools\/index\.html/,
  /shift-end/,
  /kind=end/
];

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  if (/\.webmanifest$/.test(file)) return 'application/manifest+json';
  if (/\.png$/.test(file)) return 'image/png';
  if (/\.mp4$/.test(file)) return 'video/mp4';
  if (/\.json$/.test(file)) return 'application/json';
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
    user: { email: email, name: name, role: role, title: role === 'support' ? 'Store Support & Stocking' : role === 'manager' ? 'Store Manager' : 'Cashier' },
    exp: Date.now() + 12 * 60 * 60 * 1000
  };
}

function withDemo(href) {
  if (!href || /^https?:/i.test(href)) return href;
  if (href.indexOf('demo=1') >= 0) return href;
  return href + (href.indexOf('?') >= 0 ? '&demo=1' : '?demo=1');
}

function cashierPages() {
  var pages = [
    { name: 'Home', path: '/?demo=1', home: false, back: '', menu: true },
    { name: 'My Shift menu', path: '/cashier-ops/?demo=1&menu=shift', home: true, back: '/?demo=1', menu: true },
    { name: 'My Schedule & Hours menu', path: '/cashier-ops/?demo=1&menu=time', home: true, back: '/?demo=1', menu: true },
    { name: 'Store Tools menu', path: '/cashier-ops/?demo=1&menu=store', home: true, back: '/?demo=1', menu: true },
    { name: 'Training menu', path: '/cashier-ops/?demo=1&menu=training', home: true, back: '/?demo=1', menu: true },
    { name: 'My Pay & Documents menu', path: '/cashier-ops/?demo=1&menu=pay', home: true, back: '/?demo=1', menu: true },
    { name: 'My Performance menu', path: '/cashier-ops/?demo=1&menu=performance', home: true, back: '/?demo=1', menu: true },
    { name: 'Daily Shift Checklist', path: '/cashier-tools/shift_checklist.html?demo=1', home: true, back: 'menu=shift' },
    { name: 'Till Close', path: '/cashier-tools/till_close.html?demo=1', home: true, back: 'menu=shift' },
    { name: 'Void / No-Sale', path: '/cashier-tools/void_nosale.html?demo=1', home: true, back: 'menu=shift' },
    { name: '$300 Cash Box Handover', path: '/training/cash-box-handover/?demo=1', home: true, back: 'menu=shift' },
    { name: 'High-Value Sales ($30+)', path: '/sales/?demo=1', home: true, back: 'menu=shift' },
    { name: 'Expenses (store paid-outs)', path: '/manager-tools/expenses.html?from=cashier&demo=1', home: true, back: 'menu=shift' },
    { name: 'My Schedule', path: '/my-schedule/?demo=1', home: true, back: 'menu=time' },
    { name: 'My Hours', path: '/portal/?demo=1#hours', home: true, back: 'menu=time' },
    { name: 'Monthly Scorecard', path: '/scorecard/?demo=1', home: true, back: 'menu=performance' },
    { name: 'My Feedback', path: '/feedback/?demo=1', home: true, back: 'menu=performance' },
    { name: 'BTC Catalog', path: '/cashier-tools/btc-catalog.html?demo=1', home: true, back: 'menu=store' },
    { name: 'Order Requests', path: '/orders/?demo=1', home: true, back: 'menu=store' },
    { name: 'Item Not Scanning', path: '/cashier-tools/item_not_scanning.html?demo=1', home: true, back: 'menu=store' },
    { name: 'Supply Request', path: '/cashier-tools/supply_request.html?demo=1', home: true, back: 'menu=store' },
    { name: 'Delivery Intake', path: '/manager-tools/delivery_intake.html?demo=1', home: true, back: 'menu=store' },
    { name: 'Check Upload', path: '/manager-tools/check_upload.html?demo=1', home: true, back: 'menu=store' },
    { name: 'Help & Requests', path: '/tickets/?demo=1', home: true, back: 'menu=store' },
    { name: 'Training lessons', path: '/training/?demo=1', home: true, back: 'menu=training' },
    { name: 'Employee Portal Training', path: '/training/portal/?demo=1', home: true, back: 'menu=training' },
    { name: 'Training Videos', path: '/training-videos/?demo=1', home: true, back: 'menu=training' },
    { name: 'Pay Stubs & Documents', path: '/documents/?demo=1', home: true, back: 'menu=pay' },
    { name: 'Personal Expense Reimbursement', path: '/expenses/?demo=1', home: true, back: 'menu=pay' },
    { name: 'Complete the Daily Checklist', path: '/cashier-checklist/?demo=1', home: true, back: 'menu=shift' }
  ];
  (training.MODULES || []).forEach(function (mod) {
    pages.push({ name: 'Training module: ' + mod.title, path: '/training/?demo=1#' + mod.id, home: true, back: '#list', module: true });
  });
  return pages;
}

function managerPages() {
  return [
    { name: 'Manager Home', path: '/?demo=1' },
    { name: 'Manager View', path: '/manager/?demo=1', home: true },
    { name: 'Post Update', path: '/updates/?demo=1', home: true, back: '/manager/' },
    { name: 'Manager Tools', path: '/manager-tools/?demo=1', home: true },
    { name: 'Nightly Store Close', path: '/store-close/?demo=1', home: true, managerBack: true },
    { name: 'Till Close', path: '/cashier-tools/till_close.html?demo=1', home: true },
    { name: 'High-Value Sales', path: '/sales/?demo=1', home: true, back: '/manager/' },
    { name: 'Order Requests', path: '/orders/?demo=1', home: true, back: '/manager/' },
    { name: 'Pricing Tools', path: '/pricing/?demo=1', home: true, back: '/manager/' },
    { name: 'Help & Requests', path: '/tickets/?demo=1', home: true, back: '/manager/' },
    { name: 'Monthly Scorecard', path: '/scorecard/?demo=1', home: true, back: '/manager/' },
    { name: 'Training', path: '/training/?demo=1', home: true },
    { name: 'Documents', path: '/documents/?demo=1', home: true },
    { name: 'Expenses', path: '/manager-tools/expenses.html?demo=1', home: true, managerBack: true },
    { name: 'Delivery Intake', path: '/manager-tools/delivery_intake.html?demo=1', home: true, managerBack: true },
    { name: 'Check Upload', path: '/manager-tools/check_upload.html?demo=1', home: true, managerBack: true }
  ];
}

async function navState(page) {
  return page.evaluate(function () {
    function visible(el) {
      if (!el) return false;
      if (el.hidden) return false;
      var style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      return true;
    }
    var home = document.getElementById('home') || Array.prototype.filter.call(document.querySelectorAll('a'), function (a) {
      return visible(a) && /^home$/i.test(String(a.textContent || '').trim());
    })[0];
    var back = document.getElementById('back') || Array.prototype.filter.call(document.querySelectorAll('a.back'), function (a) {
      return visible(a) && a.id !== 'home';
    })[0];
    var links = Array.prototype.map.call(document.querySelectorAll('a[href]'), function (a) {
      return { href: a.getAttribute('href') || '', text: String(a.textContent || '').replace(/\s+/g, ' ').trim(), visible: visible(a) };
    });
    return {
      homeHref: home ? home.getAttribute('href') : '',
      homeText: home ? String(home.textContent || '').trim() : '',
      homeVisible: visible(home),
      backHref: back ? back.getAttribute('href') : '',
      backText: back ? String(back.textContent || '').trim() : '',
      backVisible: visible(back),
      links: links
    };
  });
}

function homeOk(href) {
  href = String(href || '');
  return href === '/' || href === '/?demo=1' || href === '../' || href === '../?demo=1' || href === '../../' || href === '../../?demo=1' || href === './' || href === './?demo=1';
}

function removedHits(links) {
  return links.filter(function (link) {
    if (!link.visible) return false;
    return REMOVED.some(function (re) { return re.test(link.href) || re.test(link.text); });
  });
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
  await setSession(page, session('cashier', 'miraclemcrae001@gmail.com', 'Miracle McRae'));

  var pages = cashierPages();
  var report = [];
  var i;
  for (i = 0; i < pages.length; i++) {
    var spec = pages[i];
    await page.goto(origin + spec.path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(250);
    if (spec.menu && spec.name === 'Home') {
      await page.waitForSelector('[data-tool="menu-shift"]');
      var names = await page.$$eval('.tool b', function (nodes) { return nodes.map(function (n) { return n.textContent; }); });
      assert.deepStrictEqual(names, ['My Shift', 'My Schedule & Hours', 'Store Tools', 'Training', 'My Pay & Documents', 'My Performance']);
      report.push({ page: spec.name, home: 'n/a (Home itself)', back: 'n/a', fix: '6 menu buttons' });
      continue;
    }
    if (spec.menu) await page.waitForSelector('.page-title');
    if (spec.name === 'Training menu') {
      assert.strictEqual(await page.locator('[data-group="mandatory"] h2').textContent(), 'Mandatory Training');
      assert.ok(await page.locator('[data-tool="counting-app-training"]').count() === 1);
      assert.strictEqual(await page.locator('[data-tool="counting-app-training"]').getAttribute('href'), 'https://aqua2lab.github.io/barcode-scanner/training.html');
      assert.ok(await page.locator('[data-tool="employee-portal-training"]').count() === 1);
    }
    if (spec.name === 'Store Tools menu') {
      assert.strictEqual(await page.locator('[data-help="counting-tool"]').getAttribute('href'), 'https://aqua2lab.github.io/barcode-scanner/training.html');
      assert.ok(await page.locator('[data-tool="item-not-scanning"]').count() === 1);
      assert.strictEqual(await page.locator('[data-tool="pricing-tools"]').count(), 0);
      assert.ok((await page.locator('body').innerText()).indexOf('Pricing Tools') === -1);
      assert.strictEqual(await page.locator('section[data-group="vendor"] h2').textContent(), 'Vendor Deliveries');
      assert.ok(await page.locator('[data-tool="delivery-intake"]').count() === 1);
      assert.ok(await page.locator('[data-tool="check-upload"]').count() === 1);
    }
    if (spec.name === 'Delivery Intake') {
      await page.waitForSelector('form[data-form="delivery_intake"]');
      assert.strictEqual(await page.locator('[data-manager-back]').isVisible(), false);
    }
    if (spec.name === 'Check Upload') {
      await page.waitForSelector('#docForm');
      assert.strictEqual(await page.locator('[data-manager-back]').isVisible(), false);
    }
    if (spec.name === 'Item Not Scanning') {
      await page.waitForSelector('#docForm');
      assert.ok((await page.locator('h1').textContent()).indexOf('Item Not Scanning') >= 0);
      assert.ok(await page.locator('input[name="upc"]').count() === 1);
      assert.ok(await page.locator('input[name="item"]').count() === 1);
      assert.ok(await page.locator('input[data-file]').count() >= 1);
      assert.ok(await page.locator('select[name="store"]').count() === 1);
    }
    if (spec.name === 'Training lessons') {
      await page.waitForSelector('[data-guide="counting-app-training"]');
      assert.strictEqual(await page.locator('[data-guide="counting-app-training"]').getAttribute('target'), '_blank');
    }
    if (spec.module) await page.waitForSelector('[data-store="chevron"]');
    if (spec.name === 'My Hours') await page.waitForSelector('#home');
    if (spec.name === 'BTC Catalog') await page.waitForSelector('#home');
    var state = await navState(page);
    assert.ok(state.homeVisible, spec.name + ' missing visible Home button');
    assert.ok(homeOk(state.homeHref), spec.name + ' Home href is ' + state.homeHref);
    if (spec.back) {
      assert.ok(state.backVisible, spec.name + ' missing visible back link');
      assert.ok(String(state.backHref).indexOf(spec.back) >= 0, spec.name + ' back href is ' + state.backHref + ', expected ' + spec.back);
      assert.ok(!/manager home|manager tools|cashier-tools\/?$|cashier-ops\/?(\?demo=1)?$/i.test(state.backText + ' ' + state.backHref), spec.name + ' still uses a legacy back target: ' + state.backHref);
    }
    var bad = removedHits(state.links);
    assert.deepStrictEqual(bad, [], spec.name + ' links to a removed or legacy page: ' + JSON.stringify(bad));
    report.push({ page: spec.name, home: 'OK', back: state.backHref || spec.back, fix: 'checked' });
  }

  await page.goto(origin + '/?demo=1');
  await page.screenshot({ path: path.join(shots, 'cashier-home-six-menus.png'), fullPage: true });
  await page.goto(origin + '/cashier-ops/?demo=1&menu=shift');
  await page.waitForSelector('.page-title');
  await page.screenshot({ path: path.join(shots, 'cashier-menu-shift.png'), fullPage: true });
  await page.goto(origin + '/cashier-ops/?demo=1&menu=time');
  await page.waitForSelector('.page-title');
  await page.screenshot({ path: path.join(shots, 'cashier-menu-time.png'), fullPage: true });
  await page.goto(origin + '/cashier-ops/?demo=1&menu=store');
  await page.waitForSelector('.page-title');
  await page.screenshot({ path: path.join(shots, 'cashier-menu-store.png'), fullPage: true });
  await page.goto(origin + '/manager-tools/delivery_intake.html?demo=1');
  await page.waitForSelector('form[data-form="delivery_intake"]');
  await page.screenshot({ path: path.join(shots, 'cashier-delivery-intake.png'), fullPage: true });
  await page.goto(origin + '/manager-tools/check_upload.html?demo=1');
  await page.waitForSelector('#docForm');
  await page.screenshot({ path: path.join(shots, 'cashier-check-upload.png'), fullPage: true });
  await page.goto(origin + '/cashier-tools/item_not_scanning.html?demo=1');
  await page.waitForSelector('#docForm');
  await page.screenshot({ path: path.join(shots, 'cashier-item-not-scanning.png'), fullPage: true });
  await page.goto(origin + '/cashier-ops/?demo=1&menu=training');
  await page.waitForSelector('.page-title');
  await page.screenshot({ path: path.join(shots, 'cashier-menu-training.png'), fullPage: true });
  await page.goto(origin + '/training/?demo=1');
  await page.waitForSelector('[data-guide="counting-app-training"]');
  await page.screenshot({ path: path.join(shots, 'cashier-training-hub.png'), fullPage: true });
  await page.goto(origin + '/cashier-ops/?demo=1&menu=pay');
  await page.waitForSelector('.page-title');
  await page.screenshot({ path: path.join(shots, 'cashier-menu-pay.png'), fullPage: true });
  await page.goto(origin + '/cashier-ops/?demo=1&menu=performance');
  await page.waitForSelector('[data-tool="scorecard"]');
  await page.screenshot({ path: path.join(shots, 'cashier-menu-performance.png'), fullPage: true });

  await setSession(page, session('manager', 'danellj22@gmail.com', 'Jonathan Cowan'));
  var manager = managerPages();
  for (i = 0; i < manager.length; i++) {
    var m = manager[i];
    await page.goto(origin + m.path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(250);
    if (m.name === 'Manager Home') {
      await page.waitForSelector('[data-tool="manager-view"]');
      assert.ok(await page.locator('[data-tab="manager"]').count() === 1);
      continue;
    }
    var nav = await navState(page);
    if (m.home) {
      assert.ok(nav.homeVisible, 'manager ' + m.name + ' missing Home');
      assert.ok(homeOk(nav.homeHref) || /manager/.test(nav.homeHref), 'manager ' + m.name + ' Home href is ' + nav.homeHref);
    }
    if (m.back) {
      assert.ok(String(nav.backHref).indexOf('manager') >= 0, 'manager ' + m.name + ' back href is ' + nav.backHref);
    }
    if (m.managerBack) {
      var managerLink = await page.locator('[data-manager-back]').first();
      if (await managerLink.count()) assert.strictEqual(await managerLink.isVisible(), true, 'manager should see manager back on ' + m.name);
    }
  }

  await browser.close();
  server.close();
  fs.writeFileSync(path.join(shots, 'cashier-nav-crawl.json'), JSON.stringify(report, null, 2));
  console.log('home.cashier-nav.browser.test.js ok (' + pages.length + ' cashier pages, ' + manager.length + ' manager pages)');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
