/* Browser checks for the staff schedule. Run: node manager-tools/schedule.browser.test.js
   Uses system Chrome through playwright-core. Serves this repo so demo mode can save. */
'use strict';

var assert = require('assert');
var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var chrome = '/usr/bin/google-chrome';
var playwrightPath = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core';

function contentType(file) {
  if (/\.html$/.test(file)) return 'text/html; charset=utf-8';
  if (/\.js$/.test(file)) return 'text/javascript; charset=utf-8';
  if (/\.css$/.test(file)) return 'text/css; charset=utf-8';
  return 'application/octet-stream';
}

function startServer() {
  var server = http.createServer(function (req, res) {
    var url = (req.url || '/').split('?')[0];
    var file = path.normalize(path.join(root, decodeURIComponent(url)));
    if (file.indexOf(root) !== 0) { res.writeHead(403); res.end('no'); return; }
    fs.readFile(file, function (err, buf) {
      if (err) { res.writeHead(404); res.end('missing'); return; }
      res.writeHead(200, { 'Content-Type': contentType(file) });
      res.end(buf);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, '127.0.0.1', function () { resolve(server); });
  });
}

function ignored(text) {
  return /favicon|fonts\.googleapis|fonts\.gstatic|net::ERR_FAILED/i.test(text || '');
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

function workMin(page, name) {
  return page.locator('#weekHours tr[data-employee="' + name + '"]').getAttribute('data-work-min').then(function (v) { return Number(v); });
}
function mgrMin(page, name) {
  return page.locator('#weekHours tr[data-employee="' + name + '"]').getAttribute('data-mgr-min').then(function (v) { return Number(v); });
}
function rowClass(page, name) {
  return page.locator('#weekHours tr[data-employee="' + name + '"]').getAttribute('class');
}
function shiftSelect(page, store, shift, index) {
  return page.locator('select[data-f="employee"][data-k^="' + store + '|"][data-k$="|' + shift + '"]').nth(index);
}
function budgetText(page, store) {
  return page.locator('.store-bud', { hasText: store }).innerText();
}
function scheduledHours(text) {
  var m = /Scheduled\s+([\d.]+)\s+h/.exec(text);
  assert.ok(m, 'scheduled hours missing from: ' + text);
  return Number(m[1]);
}
function shiftHeaders(page, storeId) {
  return page.locator('#' + storeId + ' th.shiftname').allInnerTexts();
}

async function main() {
  var chromium = require(playwrightPath).chromium;
  var server = await startServer();
  var port = server.address().port;
  var base = 'http://127.0.0.1:' + port + '/manager-tools/';
  var errors = [];
  var browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  var context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var page = await context.newPage();
  page.on('dialog', function (dialog) { dialog.accept(); });
  watch(page, errors);
  page.setDefaultTimeout(20000);

  await page.goto(base + 'schedule.html?demo=1');
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#weekHours tr[data-employee="Jordan Hale"]');

  var headers = await shiftHeaders(page, 'store-Thomasville-OutRun');
  ['5 AM-1 PM', '12 PM-5 PM', '5 PM-7 PM', '7 PM-12 AM'].forEach(function (name) {
    assert.ok(headers.some(function (h) { return h.indexOf(name) === 0; }), 'missing OutRun shift ' + name + ' in ' + headers.join(' || '));
  });
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '5 AM-1 PM', 0).count(), 1);
  assert.strictEqual(await page.locator('select[data-f="employee"][data-k^="Thomasville OutRun|"][data-k$="|5 AM-1 PM"]').count(), 7);
  assert.strictEqual(await page.locator('select[data-f="employee"][data-k^="Thomasville OutRun|"][data-k$="|12 PM-5 PM"]').count(), 7);
  assert.strictEqual(await page.locator('select[data-f="employee"][data-k^="Thomasville OutRun|"][data-k$="|5 PM-7 PM"]').count(), 7);
  assert.strictEqual(await page.locator('select[data-f="employee"][data-k^="Thomasville OutRun|"][data-k$="|7 PM-12 AM"]').count(), 7);
  assert.strictEqual(await page.locator('#store-Thomasville-OutRun select[data-shift-role="manager"]').count(), 7);
  var mgrOptions = await page.locator('select[data-shift-role="manager"]').nth(0).locator('option').evaluateAll(function (els) {
    return els.map(function (el) { return { value: el.value, text: el.textContent }; });
  });
  var mgrValues = mgrOptions.map(function (o) { return o.value; }).filter(Boolean).sort();
  assert.deepStrictEqual(mgrValues, ['Jonathan Cowan', 'Sanchari Shah', 'Varun Shah']);
  assert.ok(mgrOptions.some(function (o) { return o.value === 'Sanchari Shah' && o.text.indexOf('Manager') >= 0; }));
  assert.ok(mgrOptions.some(function (o) { return o.value === 'Varun Shah' && o.text.indexOf('Manager') >= 0; }));
  var cashierValues = await shiftSelect(page, 'Thomasville OutRun', '5 AM-1 PM', 0).locator('option').evaluateAll(function (els) { return els.map(function (el) { return el.value; }); });
  assert.ok(cashierValues.indexOf('Jonathan Cowan') < 0, 'cashiers only on 5 AM-1 PM');
  assert.ok(cashierValues.indexOf('Sanchari Shah') < 0);
  assert.ok(cashierValues.indexOf('Varun Shah') < 0);
  assert.ok(cashierValues.indexOf('Casey Patel') >= 0);
  assert.ok(mgrValues.indexOf('Casey Patel') < 0);
  assert.ok((await page.locator('#store-Thomasville-OutRun .mgr-badge').innerText()).indexOf('Manager shift') >= 0);
  var badgeColor = await page.locator('#store-Thomasville-OutRun .mgr-badge').evaluate(function (el) { return getComputedStyle(el).color; });
  assert.strictEqual(badgeColor, 'rgb(146, 64, 14)');
  var chevron = await shiftHeaders(page, 'store-Thomasville-Chevron');
  ['6 AM-2 PM', '2 PM-10 PM', '10 PM-6 AM'].forEach(function (name) {
    assert.ok(chevron.some(function (h) { return h.indexOf(name) === 0; }), 'Chevron shift changed: ' + name);
  });

  var hourTags = await page.locator('#store-Thomasville-OutRun tr').evaluateAll(function (rows) {
    return rows.map(function (row) {
      var name = (row.querySelector('th') || {}).innerText || '';
      var tags = Array.prototype.map.call(row.querySelectorAll('.hrs-tag'), function (el) { return el.textContent; });
      return { name: name.split('\n')[0], tags: tags };
    });
  });
  function tagsFor(name) {
    var hit = hourTags.filter(function (row) { return row.name === name; })[0];
    assert.ok(hit, 'no hour tags for ' + name);
    return hit.tags;
  }
  assert.deepStrictEqual(tagsFor('5 AM-1 PM'), ['8.0 hours', '8.0 hours', '8.0 hours', '8.0 hours', '8.0 hours', '8.0 hours', '8.0 hours']);
  assert.deepStrictEqual(tagsFor('12 PM-5 PM'), ['5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours']);
  assert.deepStrictEqual(tagsFor('5 PM-7 PM'), ['2.0 hours', '2.0 hours', '2.0 hours', '2.0 hours', '2.0 hours', '2.0 hours', '2.0 hours']);
  assert.deepStrictEqual(tagsFor('7 PM-12 AM'), ['5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours', '5.0 hours']);

  var order = await page.locator('#viewRoot h2').allInnerTexts();
  var outAt = order.findIndex(function (t) { return t.indexOf('Thomasville OutRun') >= 0; });
  var hoursAt = order.findIndex(function (t) { return t.indexOf('Weekly hours by employee') >= 0; });
  var mgrAt = order.findIndex(function (t) { return t.indexOf('Manager schedule') >= 0; });
  assert.ok(outAt >= 0 && hoursAt > outAt && mgrAt > hoursAt, 'hours card should sit under the store grids: ' + order.join(' | '));

  assert.strictEqual(await workMin(page, 'Jordan Hale'), 48 * 60);
  assert.strictEqual(await workMin(page, 'Casey Patel'), 35 * 60);
  assert.strictEqual(await workMin(page, 'Quinn Adams'), 14 * 60);
  assert.strictEqual(await workMin(page, 'Avery Brooks'), 64 * 60);
  assert.strictEqual(await workMin(page, 'Riley Nguyen'), 48 * 60);
  assert.strictEqual(await workMin(page, 'Morgan Ellis'), 52 * 60);
  assert.strictEqual(await workMin(page, 'Sam Rivera'), 8 * 60);
  assert.strictEqual(await workMin(page, 'Jonathan Cowan'), 0);
  assert.strictEqual(await mgrMin(page, 'Jonathan Cowan'), 58 * 60);
  assert.strictEqual(await workMin(page, 'Drew Singh'), 35 * 60);
  assert.ok((await rowClass(page, 'Drew Singh')).indexOf('hrs-near') >= 0);
  assert.ok((await rowClass(page, 'Drew Singh')).indexOf('hrs-over') < 0);
  assert.ok((await rowClass(page, 'Casey Patel')).indexOf('hrs-near') >= 0);
  assert.ok((await rowClass(page, 'Jonathan Cowan')).indexOf('hrs-over') < 0);
  assert.ok((await page.locator('#weekHours tr[data-employee="Jonathan Cowan"]').innerText()).indexOf('salary') >= 0);
  assert.ok((await page.locator('#weekHours tr[data-employee="Jonathan Cowan"]').innerText()).indexOf('Manager') >= 0);

  var outBudget = await budgetText(page, 'Thomasville OutRun');
  var chevBudget = await budgetText(page, 'Thomasville Chevron');
  assert.strictEqual(scheduledHours(outBudget), 140);
  assert.ok(/Budget\s+133\.0\s+h/.test(outBudget), outBudget);
  assert.strictEqual(scheduledHours(chevBudget), 164);
  assert.ok(/Budget\s+168\.0\s+h/.test(chevBudget), chevBudget);
  var flagColor = await page.locator('#weekHours .hrs-flag').first().evaluate(function (el) { return getComputedStyle(el).color; });
  var nameColor = await page.locator('#weekHours tr.hrs-over td').first().evaluate(function (el) { return getComputedStyle(el).color; });
  assert.strictEqual(flagColor, 'rgb(146, 64, 14)');
  assert.strictEqual(nameColor, 'rgb(31, 42, 68)');

  var unsaved = page.locator('#statusLine');
  await shiftSelect(page, 'Thomasville OutRun', '5 AM-1 PM', 0).selectOption('Casey Patel');
  assert.strictEqual(await workMin(page, 'Jordan Hale'), 40 * 60);
  assert.strictEqual(await workMin(page, 'Casey Patel'), 43 * 60);
  assert.ok((await rowClass(page, 'Jordan Hale')).indexOf('hrs-near') >= 0);
  assert.ok((await rowClass(page, 'Casey Patel')).indexOf('hrs-over') >= 0);
  assert.ok((await unsaved.innerText()).indexOf('unsaved') >= 0);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), 140);
  await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 0).selectOption('');
  assert.strictEqual(await mgrMin(page, 'Jonathan Cowan'), 56 * 60);
  assert.strictEqual(await workMin(page, 'Jonathan Cowan'), 0);
  assert.ok((await rowClass(page, 'Jonathan Cowan')).indexOf('hrs-over') < 0);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), 140);
  await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 0).selectOption('Jonathan Cowan');
  assert.strictEqual(await mgrMin(page, 'Jonathan Cowan'), 58 * 60);

  await page.locator('input[data-f="end"][data-k^="Thomasville OutRun|"][data-k$="|On-call 1"]').nth(0).fill('21:00');
  assert.strictEqual(await workMin(page, 'Quinn Adams'), 15 * 60);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), 141);

  await shiftSelect(page, 'Thomasville Chevron', '6 AM-2 PM', 0).selectOption('Casey Patel');
  assert.strictEqual(await workMin(page, 'Avery Brooks'), 56 * 60);
  assert.strictEqual(await workMin(page, 'Casey Patel'), 51 * 60);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville Chevron')), 164);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), 141);

  var outBeforeMgr = scheduledHours(await budgetText(page, 'Thomasville OutRun'));
  var chevBeforeMgr = scheduledHours(await budgetText(page, 'Thomasville Chevron'));
  await page.locator('input[data-kind="shift"][data-f="end"]').nth(0).fill('18:00');
  assert.strictEqual(await mgrMin(page, 'Jonathan Cowan'), 60 * 60);
  assert.strictEqual(await workMin(page, 'Jonathan Cowan'), 0);
  assert.ok((await rowClass(page, 'Jonathan Cowan')).indexOf('hrs-over') < 0);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), outBeforeMgr);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville Chevron')), chevBeforeMgr);

  await page.locator('button[data-act="save"]').click();
  await page.waitForSelector('#toast.show');
  assert.ok((await page.locator('#toast').innerText()).indexOf('demo') >= 0);
  await page.reload();
  await page.waitForSelector('#weekHours tr[data-employee="Casey Patel"]');
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '5 AM-1 PM', 0).inputValue(), 'Casey Patel');
  assert.strictEqual(await page.locator('input[data-f="end"][data-k^="Thomasville OutRun|"][data-k$="|On-call 1"]').nth(0).inputValue(), '21:00');
  assert.strictEqual(await shiftSelect(page, 'Thomasville Chevron', '6 AM-2 PM', 0).inputValue(), 'Casey Patel');
  assert.strictEqual(await mgrMin(page, 'Jonathan Cowan'), 60 * 60);
  assert.strictEqual(await workMin(page, 'Casey Patel'), 51 * 60);

  await shiftSelect(page, 'Thomasville OutRun', '12 PM-5 PM', 0).selectOption('');
  assert.strictEqual(await workMin(page, 'Casey Patel'), 46 * 60);
  await page.locator('button[data-act="copy-last"]').click();
  await page.waitForSelector('#weekHours tr[data-employee="Jordan Hale"]');
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '5 AM-1 PM', 0).inputValue(), 'Jordan Hale');
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '12 PM-5 PM', 0).inputValue(), 'Casey Patel');
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 0).inputValue(), 'Jonathan Cowan');
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '7 PM-12 AM', 0).inputValue(), 'Drew Singh');
  assert.strictEqual(await shiftSelect(page, 'Thomasville Chevron', '6 AM-2 PM', 0).inputValue(), 'Avery Brooks');
  assert.strictEqual(await workMin(page, 'Jordan Hale'), 56 * 60);
  assert.strictEqual(await workMin(page, 'Casey Patel'), 35 * 60);
  assert.strictEqual(await workMin(page, 'Drew Singh'), 35 * 60);
  assert.strictEqual(await mgrMin(page, 'Jonathan Cowan'), 54 * 60);
  assert.strictEqual(await workMin(page, 'Jonathan Cowan'), 0);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), 126);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville Chevron')), 168);
  assert.ok((await unsaved.innerText()).indexOf('unsaved') >= 0);
  await page.locator('button[data-act="save"]').click();
  await page.waitForSelector('#toast.show');
  await page.reload();
  await page.waitForSelector('#weekHours tr[data-employee="Drew Singh"]');
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '7 PM-12 AM', 6).inputValue(), 'Drew Singh');
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), 126);

  var monday = await page.locator('#weekHoursCard').getAttribute('data-week');
  await page.evaluate(function (day) {
    var raw = JSON.parse(localStorage.getItem('vm_sched_demo_v5'));
    function add(shiftName, start, end, employee) {
      raw.shifts[day].push({ week_start: day, date: day, store: 'Thomasville OutRun', shift_name: shiftName, start: start, end: end, employee: employee, notes: '' });
    }
    add('1 PM-12 AM', '13:00', '00:00', 'Jordan Hale');
    add('4 PM-12 AM', '16:00', '00:00', 'Drew Singh');
    add('Mid', '12:00', '17:00', 'Casey Patel');
    add('Evening', '16:00', '00:00', 'Quinn Adams');
    add('', '10:00', '12:00', 'Riley Nguyen');
    add('Not A Shift', '09:00', '10:00', 'Casey Patel');
    var sunday = window.VARSA_SCHED.addDays(day, 6);
    function setManager(dt, employee) {
      (raw.shifts[dt] || []).forEach(function (s) {
        if (s.store === 'Thomasville OutRun' && s.shift_name === '5 PM-7 PM') s.employee = employee;
      });
    }
    setManager(day, 'Sanchari Shah');
    setManager(sunday, 'Alex Rivera');
    localStorage.setItem('vm_sched_demo_v5', JSON.stringify(raw));
  }, monday);
  await page.reload();
  await page.waitForSelector('#weekHours tr[data-employee="Jordan Hale"]');
  var legacyHeaders = await shiftHeaders(page, 'store-Thomasville-OutRun');
  ['5 AM-1 PM', '12 PM-5 PM', '5 PM-7 PM', '7 PM-12 AM', '4 PM-12 AM', '1 PM-12 AM', 'Evening', 'Saved shift', 'Not A Shift'].forEach(function (name) {
    assert.ok(legacyHeaders.some(function (h) { return h.indexOf(name) === 0; }), 'legacy row missing: ' + name);
  });
  assert.ok(!legacyHeaders.some(function (h) { return h.indexOf('Mid') === 0; }), 'Mid should map onto 12 PM-5 PM when that person is already there');
  assert.strictEqual(await workMin(page, 'Jordan Hale'), 67 * 60);
  assert.strictEqual(await workMin(page, 'Quinn Adams'), 8 * 60);
  assert.strictEqual(await workMin(page, 'Casey Patel'), 36 * 60);
  assert.strictEqual(await workMin(page, 'Riley Nguyen'), 58 * 60);
  assert.strictEqual(await workMin(page, 'Drew Singh'), 43 * 60);
  assert.strictEqual(await workMin(page, 'Jonathan Cowan'), 0);
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 0).inputValue(), 'Sanchari Shah');
  var sanchariText = await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 0).locator('option:checked').innerText();
  assert.ok(sanchariText.indexOf('Sanchari Shah') >= 0, sanchariText);
  assert.ok(sanchariText.indexOf('Manager') >= 0, sanchariText);
  assert.ok(sanchariText.toLowerCase().indexOf('inactive') < 0, sanchariText);
  assert.strictEqual(await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 6).inputValue(), 'Alex Rivera');
  var savedText = await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 6).locator('option:checked').innerText();
  assert.strictEqual(savedText, 'Alex Rivera');
  var savedClass = await shiftSelect(page, 'Thomasville OutRun', '5 PM-7 PM', 6).evaluate(function (el) { return el.closest('td').className; });
  assert.ok(savedClass.indexOf('inactive') < 0, savedClass);
  assert.strictEqual(scheduledHours(await budgetText(page, 'Thomasville OutRun')), 156);
  assert.ok(/Budget\s+133\.0\s+h/.test(await budgetText(page, 'Thomasville OutRun')));
  var legacyTags = await page.locator('#store-Thomasville-OutRun tr').evaluateAll(function (rows) {
    return rows.map(function (row) {
      return { name: ((row.querySelector('th') || {}).innerText || '').split('\n')[0], tags: Array.prototype.map.call(row.querySelectorAll('.hrs-tag'), function (el) { return el.textContent; }) };
    });
  });
  var closingRow = legacyTags.filter(function (row) { return row.name === '1 PM-12 AM'; })[0];
  assert.ok(closingRow.tags.indexOf('11.0 hours') >= 0, closingRow.tags.join(','));
  var oldEvening = legacyTags.filter(function (row) { return row.name === '4 PM-12 AM'; })[0];
  assert.ok(oldEvening.tags.indexOf('8.0 hours') >= 0, oldEvening.tags.join(','));

  await page.locator('.viewtabs button[data-view="month"]').click();
  await page.waitForSelector('.cal');
  assert.ok(await page.locator('#hoursCard').isVisible());
  await page.locator('.viewtabs button[data-view="year"]').click();
  await page.waitForSelector('.monthcard');
  await page.locator('.viewtabs button[data-view="list"]').click();
  await page.waitForSelector('table.list');
  assert.ok((await page.locator('table.list').innerText()).indexOf('1 PM-12 AM') >= 0);
  await page.locator('.viewtabs button[data-view="week"]').click();
  await page.waitForSelector('#weekHours tr[data-employee="Jordan Hale"]');

  var view = await context.newPage();
  await view.setViewportSize({ width: 390, height: 844 });
  watch(view, errors);
  await view.goto(base + 'schedule_view.html?demo=1&name=' + encodeURIComponent('Jordan Hale') + '&week=' + monday);
  await view.waitForSelector('#viewRoot h2');
  var viewText = await view.locator('#viewRoot').innerText();
  assert.ok(viewText.indexOf('1 PM-12 AM') >= 0, viewText);
  assert.ok(viewText.indexOf('67.0 hours') >= 0, viewText);
  assert.ok(viewText.indexOf('11.0 h') >= 0, viewText);
  var casey = await context.newPage();
  watch(casey, errors);
  await casey.goto(base + 'schedule_view.html?demo=1&name=' + encodeURIComponent('Casey Patel') + '&week=' + monday);
  await casey.waitForSelector('#viewRoot');
  var caseyText = await casey.locator('#viewRoot').innerText();
  assert.ok(caseyText.indexOf('36.0 hours') >= 0, caseyText);
  assert.ok(caseyText.indexOf('12 PM-5 PM') >= 0, caseyText);
  var quinn = await context.newPage();
  watch(quinn, errors);
  await quinn.goto(base + 'schedule_view.html?demo=1&name=' + encodeURIComponent('Quinn Adams') + '&week=' + monday);
  await quinn.waitForSelector('#viewRoot');
  var quinnText = await quinn.locator('#viewRoot').innerText();
  assert.ok(quinnText.indexOf('8.0 hours') >= 0, quinnText);
  assert.ok(quinnText.indexOf('Evening') >= 0, quinnText);
  var drew = await context.newPage();
  watch(drew, errors);
  await drew.goto(base + 'schedule_view.html?demo=1&name=' + encodeURIComponent('Drew Singh') + '&week=' + monday);
  await drew.waitForSelector('#viewRoot');
  var drewText = await drew.locator('#viewRoot').innerText();
  assert.ok(drewText.indexOf('43.0 hours') >= 0, drewText);
  assert.ok(drewText.indexOf('4 PM-12 AM') >= 0, drewText);
  assert.ok(drewText.indexOf('7 PM-12 AM') >= 0, drewText);

  var fitPage = await context.newPage();
  fitPage.on('dialog', function (dialog) { dialog.accept(); });
  watch(fitPage, errors);
  await fitPage.setViewportSize({ width: 1280, height: 800 });
  await fitPage.goto(base + 'schedule.html?demo=1');
  await fitPage.evaluate(function () { localStorage.clear(); });
  await fitPage.reload();
  await fitPage.waitForSelector('#conflictsCard .conflict-item, #conflictsCard .conflict-pill');
  await fitPage.waitForSelector('#weekHours tr[data-employee="Jordan Hale"]');

  function gridFit() {
    return fitPage.evaluate(function () {
      var page = document.documentElement;
      var grids = Array.prototype.map.call(document.querySelectorAll('.tblwrap'), function (el) {
        if (!el.querySelector('table.gridweek')) return null;
        var table = el.querySelector('table.gridweek');
        return {
          id: (el.closest('section') && el.closest('section').id) || '',
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          tableWidth: Math.round(table.getBoundingClientRect().width)
        };
      }).filter(Boolean);
      return {
        viewport: window.innerWidth + 'x' + window.innerHeight,
        pageScroll: page.scrollWidth,
        pageClient: page.clientWidth,
        grids: grids
      };
    });
  }
  function assertFit(info) {
    assert.ok(info.pageScroll <= info.pageClient, 'page scrolls horizontally at ' + info.viewport + ': ' + info.pageScroll + ' > ' + info.pageClient);
    assert.ok(info.grids.length >= 3, 'expected Chevron, OutRun, and manager grids');
    info.grids.forEach(function (grid) {
      assert.ok(grid.scrollWidth <= grid.clientWidth, grid.id + ' scrolls at ' + info.viewport + ': ' + grid.scrollWidth + ' > ' + grid.clientWidth + ' table ' + grid.tableWidth);
    });
  }
  var fit1280 = await gridFit();
  assertFit(fit1280);
  console.log('grid fit 1280x800 ' + JSON.stringify(fit1280));
  var nameFit = await fitPage.evaluate(function () {
    var sel = document.querySelector('select[data-shift-role="manager"]');
    var opt = sel.options[sel.selectedIndex];
    var cs = getComputedStyle(sel);
    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d');
    ctx.font = cs.font;
    var pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    return { text: opt.text, textW: ctx.measureText(opt.text).width, inner: sel.clientWidth - pad };
  });
  assert.ok(nameFit.text.indexOf('Jonathan Cowan') >= 0, nameFit.text);
  assert.ok(nameFit.textW <= nameFit.inner + 1, 'manager name clipped: ' + JSON.stringify(nameFit));
  await fitPage.setViewportSize({ width: 1440, height: 900 });
  var fit1440 = await gridFit();
  assertFit(fit1440);
  console.log('grid fit 1440x900 ' + JSON.stringify(fit1440));
  await fitPage.setViewportSize({ width: 1280, height: 800 });

  function slotCell(store, shift, index) {
    return fitPage.locator('td[data-slot^="' + store + '|"][data-slot$="|' + shift + '"]').nth(index);
  }
  var panelText = await fitPage.locator('#conflictsCard').innerText();
  assert.ok(panelText.indexOf('Avery Brooks') >= 0, panelText);
  assert.ok(panelText.indexOf('Double-booked') >= 0, panelText);
  assert.ok(panelText.indexOf('5 AM-1 PM') >= 0 && panelText.indexOf('6 AM-2 PM') >= 0, panelText);
  assert.ok((await slotCell('Thomasville OutRun', '5 AM-1 PM', 3).getAttribute('class')).indexOf('conflict-critical') >= 0);
  assert.ok((await slotCell('Thomasville Chevron', '6 AM-2 PM', 3).getAttribute('class')).indexOf('conflict-critical') >= 0);
  var thuFlags = await slotCell('Thomasville OutRun', '5 AM-1 PM', 3).locator('.cell-flag').allInnerTexts();
  assert.ok(thuFlags.indexOf('Conflict') >= 0, thuFlags.join(','));
  assert.ok(thuFlags.some(function (flag) { return flag.indexOf('day') >= 0; }), thuFlags.join(','));
  assert.ok((await slotCell('Thomasville OutRun', '5 AM-1 PM', 3).getAttribute('title')).indexOf('overlap') >= 0);
  assert.ok((await slotCell('Thomasville OutRun', '5 AM-1 PM', 0).getAttribute('class') || '').indexOf('conflict-') < 0);

  var mgrMon = fitPage.locator('#managerSchedule td[data-slot$="|shift"]').nth(0);
  var eveMon = slotCell('Thomasville OutRun', '5 PM-7 PM', 0);
  assert.ok((await mgrMon.getAttribute('class')).indexOf('conflict-warn') >= 0);
  assert.ok((await eveMon.getAttribute('class')).indexOf('conflict-warn') >= 0);
  assert.ok((await mgrMon.getAttribute('class')).indexOf('conflict-critical') < 0);
  var dayFlags = await mgrMon.locator('.cell-flag').allInnerTexts();
  assert.ok(dayFlags.indexOf('10h day') >= 0, dayFlags.join(','));
  assert.ok((await mgrMon.getAttribute('title')).indexOf('over 8h') >= 0);

  var friFlags = await slotCell('Thomasville Chevron', '6 AM-2 PM', 4).locator('.cell-flag').allInnerTexts();
  assert.ok(friFlags.some(function (flag) { return flag.indexOf('wk') >= 0; }), friFlags.join(','));
  assert.ok((await slotCell('Thomasville Chevron', '6 AM-2 PM', 4).getAttribute('title')).indexOf('over 40') >= 0);
  assert.ok((await fitPage.locator('#weekHours tr[data-employee="Avery Brooks"]').getAttribute('class')).indexOf('hrs-over') >= 0);
  assert.strictEqual(await workMin(fitPage, 'Jonathan Cowan'), 0);

  await fitPage.locator('#conflictsCard button.conflict-item', { hasText: 'Avery Brooks' }).first().click();
  assert.ok(await fitPage.locator('td.conflict-flash').count() >= 1);

  await shiftSelect(fitPage, 'Thomasville Chevron', '2 PM-10 PM', 0).selectOption('Casey Patel');
  panelText = await fitPage.locator('#conflictsCard').innerText();
  assert.ok(panelText.indexOf('Casey Patel') >= 0 && panelText.indexOf('3h overlap') >= 0, panelText);
  assert.ok(panelText.indexOf('12 PM-5 PM') >= 0 && panelText.indexOf('2 PM-10 PM') >= 0, panelText);
  assert.ok((await slotCell('Thomasville OutRun', '12 PM-5 PM', 0).getAttribute('class')).indexOf('conflict-critical') >= 0);
  assert.ok((await slotCell('Thomasville Chevron', '2 PM-10 PM', 0).getAttribute('class')).indexOf('conflict-critical') >= 0);

  await shiftSelect(fitPage, 'Thomasville Chevron', '10 PM-6 AM', 0).selectOption('Jordan Hale');
  panelText = await fitPage.locator('#conflictsCard').innerText();
  assert.ok(panelText.indexOf('Jordan Hale') >= 0 && panelText.indexOf('1h overlap') >= 0, panelText);
  assert.ok(panelText.indexOf('10 PM-6 AM') >= 0 && panelText.indexOf('5 AM-1 PM') >= 0, panelText);
  assert.ok((await slotCell('Thomasville Chevron', '10 PM-6 AM', 0).getAttribute('class')).indexOf('conflict-critical') >= 0);
  assert.ok((await slotCell('Thomasville OutRun', '5 AM-1 PM', 1).getAttribute('class')).indexOf('conflict-critical') >= 0);

  await shiftSelect(fitPage, 'Thomasville OutRun', '5 AM-1 PM', 6).selectOption('Drew Singh');
  panelText = await fitPage.locator('#conflictsCard').innerText();
  assert.ok(panelText.indexOf('Drew Singh') >= 0 && panelText.indexOf('5h rest') >= 0, panelText);
  assert.ok(panelText.indexOf('7 PM-12 AM') >= 0, panelText);
  assert.ok((await slotCell('Thomasville OutRun', '7 PM-12 AM', 5).getAttribute('class')).indexOf('conflict-warn') >= 0);
  assert.ok((await slotCell('Thomasville OutRun', '5 AM-1 PM', 6).getAttribute('class')).indexOf('conflict-warn') >= 0 || (await slotCell('Thomasville OutRun', '5 AM-1 PM', 6).getAttribute('class')).indexOf('conflict-critical') >= 0);

  await shiftSelect(fitPage, 'Thomasville Chevron', 'On-call 2', 0).selectOption('Riley Nguyen');
  panelText = await fitPage.locator('#conflictsCard').innerText();
  assert.ok(panelText.indexOf('On-call needs a valid From and To') >= 0, panelText);
  assert.ok((await slotCell('Thomasville Chevron', 'On-call 2', 0).getAttribute('class')).indexOf('conflict-critical') >= 0);
  assert.ok((await slotCell('Thomasville Chevron', 'On-call 2', 0).locator('.cell-flag').allInnerTexts()).indexOf('On-call') >= 0);

  var prompts = [];
  fitPage.removeAllListeners('dialog');
  fitPage.on('dialog', function (dialog) {
    prompts.push(dialog.message());
    if (prompts.length === 1) dialog.dismiss();
    else dialog.accept();
  });
  await fitPage.locator('button[data-act="save"]').click();
  assert.strictEqual(prompts.length, 1);
  assert.ok(/impossible conflict/.test(prompts[0]), prompts[0]);
  assert.ok(/\d+/.test(prompts[0]), prompts[0]);
  assert.strictEqual(await fitPage.locator('#toast.show').count(), 0);
  assert.strictEqual(await shiftSelect(fitPage, 'Thomasville Chevron', '2 PM-10 PM', 0).inputValue(), 'Casey Patel');
  await fitPage.locator('button[data-act="save"]').click();
  await fitPage.waitForFunction(function () {
    var toast = document.getElementById('toast');
    return toast && toast.classList.contains('show') && toast.textContent.indexOf('demo') >= 0;
  });

  await fitPage.evaluate(function () {
    function fire(el) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    document.querySelectorAll('select[data-k], select[data-mgr]').forEach(function (el) { el.value = ''; fire(el); });
    document.querySelectorAll('input[type="time"], input[data-f="notes"]').forEach(function (el) { el.value = ''; fire(el); });
    document.querySelectorAll('select[data-k$="|12 PM-5 PM"]').forEach(function (el) { el.value = 'Casey Patel'; fire(el); });
  });
  await fitPage.waitForSelector('#conflictsCard .conflict-pill');
  assert.strictEqual(await fitPage.locator('#conflictsCard .conflict-pill').innerText(), 'No schedule conflicts');
  assert.strictEqual(await fitPage.locator('td.conflict-critical, td.conflict-warn').count(), 0);
  assert.strictEqual(await workMin(fitPage, 'Casey Patel'), 35 * 60);
  assert.ok((await fitPage.locator('#conflictsCard').innerText()).indexOf('open shift') >= 0);

  assert.deepStrictEqual(errors, []);
  await browser.close();
  server.close();
  console.log('schedule.browser.test.js ok');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
