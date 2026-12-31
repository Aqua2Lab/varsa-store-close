/* Employee Portal Training page structure and screenshots.
   Run: node training/portal/portal.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var dir = __dirname;
var html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var js = fs.readFileSync(path.join(dir, 'portal.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'portal.css'), 'utf8');
var tools = require('../../home-tools.js');

assert.ok(html.indexOf('Employee Portal Training') >= 0);
assert.ok(html.indexOf('Table of contents') >= 0);
assert.ok(html.indexOf('id="home"') >= 0);
assert.ok(html.indexOf('id="back"') >= 0);
assert.ok(html.indexOf('Thomasville Chevron') >= 0);
assert.ok(html.indexOf('Thomasville Outrun') >= 0);
assert.ok(html.indexOf('Never give fuel refunds') >= 0 || html.indexOf('Never give a fuel refund') >= 0);
assert.ok(html.indexOf('short over $10') >= 0);
assert.ok(html.indexOf('WhatsApp group') >= 0);
assert.ok(html.indexOf('behind the old') >= 0);
assert.strictEqual(/sunshine/i.test(html + js + css), false);

var sections = [];
var re = /<section class="(?:lesson|quiz)" id="([^"]+)" data-section="[^"]+"/g;
var m;
while ((m = re.exec(html))) sections.push(m[1]);
assert.ok(sections.length >= 30, 'expected a section for every cashier item, found ' + sections.length);

sections.forEach(function (id) {
  var start = html.indexOf('data-section="' + id + '"');
  var next = html.indexOf('<section ', start + 1);
  var chunk = html.slice(start, next < 0 ? html.length : next);
  if (id === 'quick-check') return;
  if (id === 'home') return;
  var img = /<img src="(img\/[^"]+)"/.exec(chunk);
  assert.ok(img, id + ' is missing a screenshot');
  var file = path.join(dir, img[1]);
  assert.ok(fs.existsSync(file), id + ' screenshot is missing: ' + img[1]);
  assert.ok(fs.statSync(file).size > 1000, id + ' screenshot is too small');
});

assert.ok(tools.cashierMenu('training', 'cashier').tools.some(function (tool) {
  return tool.id === 'employee-portal-training' && tool.href === 'training/portal/';
}));

console.log('training/portal/portal.test.js ok (' + sections.length + ' sections)');
