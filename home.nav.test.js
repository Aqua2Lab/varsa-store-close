/* Every sub-page has a Home link back to the portal homepage.
   Run: node home.nav.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var root = __dirname;

function walk(dir, out) {
  fs.readdirSync(dir).forEach(function (name) {
    if (name === 'node_modules' || name === '.git') return;
    var full = path.join(dir, name);
    var stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (/\.html$/.test(name)) out.push(full);
  });
  return out;
}

function rel(file) {
  return path.relative(root, file).split(path.sep).join('/');
}

function depth(file) {
  var parts = rel(file).split('/');
  return parts.length - 1;
}

function expectedHome(file) {
  var d = depth(file);
  if (d === 0) return ['./', './index.html', '../', '/'];
  if (d === 1) return ['../', '../index.html', '../?demo=1'];
  return ['../../', '../../index.html', '../../?demo=1'];
}

function homeNeedles(file) {
  return expectedHome(file).map(function (href) {
    return [
      'href="' + href + '"',
      "href='" + href + "'",
      "href=\"' + homeUrl() + '\"",
      "href=\"' + h(homeHref()) + '\"",
      "href=\"' + homeHref() + '\"",
      "homeHref() { return state.demo ? '../?demo=1' : '../'; }",
      "homeHref() { return demo() ? '../?demo=1' : '../'; }",
      "function homeUrl() { return state.demo ? '../?demo=1' : '../'; }"
    ];
  }).reduce(function (all, list) { return all.concat(list); }, []);
}

function pageSource(file) {
  var html = fs.readFileSync(file, 'utf8');
  var dir = path.dirname(file);
  var src = html;
  var re = /<script[^>]+src=["']([^"']+)["']/g;
  var m;
  while ((m = re.exec(html))) {
    var href = m[1];
    if (/^https?:/i.test(href)) continue;
    var jsPath = path.normalize(path.join(dir, href));
    if (jsPath.indexOf(root) !== 0 || !fs.existsSync(jsPath)) continue;
    src += '\n' + fs.readFileSync(jsPath, 'utf8');
  }
  if (html.indexOf('../ops/ui.js') >= 0 || html.indexOf('ops/ui.js') >= 0) {
    src += '\n' + fs.readFileSync(path.join(root, 'ops', 'ui.js'), 'utf8');
  }
  return src;
}

function hasHomeLabel(src) {
  return />Home<\/a>/.test(src) || /id="home"/.test(src) || /id='home'/.test(src);
}

function hasRootHomeHref(file, src) {
  var needles = homeNeedles(file);
  var i;
  for (i = 0; i < needles.length; i++) {
    if (src.indexOf(needles[i]) >= 0) return true;
  }
  if (src.indexOf('homeUrl()') >= 0 && />Home<\/a>/.test(src)) return true;
  if (src.indexOf('homeHref()') >= 0 && />Home<\/a>/.test(src)) return true;
  return false;
}

var pages = walk(root, []).filter(function (file) {
  return rel(file) !== 'index.html';
}).sort();

assert.ok(pages.length >= 60, 'expected to audit every HTML sub-page, found ' + pages.length);

var missing = [];
pages.forEach(function (file) {
  var src = pageSource(file);
  if (!hasHomeLabel(src) || !hasRootHomeHref(file, src)) missing.push(rel(file));
});

assert.deepStrictEqual(missing, [], 'sub-pages missing a Home link to the portal homepage: ' + missing.join(', '));

var portal = fs.readFileSync(path.join(root, 'portal', 'portal.js'), 'utf8');
assert.ok(portal.indexOf('id="home"') >= 0);
assert.ok(portal.indexOf('>Home</a>') >= 0);
assert.ok(portal.indexOf("homeUrl()") >= 0);

console.log('home.nav.test.js ok (' + pages.length + ' sub-pages)');
