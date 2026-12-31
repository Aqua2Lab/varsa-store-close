/* $300 cash box handover guide files and copy.
   Run: node training/handover.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var root = __dirname;
var html = fs.readFileSync(path.join(root, 'cash-box-handover', 'index.html'), 'utf8');
var css = fs.readFileSync(path.join(root, 'cash-box-handover', 'handover.css'), 'utf8');
var js = fs.readFileSync(path.join(root, 'cash-box-handover', 'handover.js'), 'utf8');
var training = require('./modules.js');
var trainingJs = fs.readFileSync(path.join(root, 'training.js'), 'utf8');
var img = path.join(root, 'cash-box-handover', 'cash-box-handover.png');

assert.ok(fs.existsSync(img));
assert.ok(fs.statSync(img).size > 1000);
assert.ok(html.indexOf('$300 Shift Handover Process (Cash Box)') >= 0);
assert.ok(html.indexOf('cash-box-handover.png') >= 0);
assert.ok(html.indexOf('Incoming Cashier Counts the Extra Till') >= 0);
assert.ok(html.indexOf('confirms it has') >= 0);
assert.ok(html.indexOf('Outgoing Cashier Closes Out the Register') >= 0);
assert.ok(html.indexOf('Close Till and Close Cashier') >= 0);
assert.ok(html.indexOf('Incoming Cashier Loads $300 &amp; Starts Working') >= 0);
assert.ok(html.indexOf('own POS ID') >= 0);
assert.ok(html.indexOf('Outgoing Cashier Refills the Extra Till &amp; Makes a Safe Drop') >= 0);
assert.ok(html.indexOf('Safe Drop for all remaining cash') >= 0);
assert.ok(html.indexOf('Bills $280:') >= 0);
assert.ok(html.indexOf('4×$20') >= 0);
assert.ok(html.indexOf('7×$10') >= 0);
assert.ok(html.indexOf('16×$5') >= 0);
assert.ok(html.indexOf('50×$1') >= 0);
assert.ok(html.indexOf('Coins $20:') >= 0);
assert.ok(html.indexOf('Quarters $10') >= 0);
assert.ok(html.indexOf('Dimes $5') >= 0);
assert.ok(html.indexOf('Nickels $4') >= 0);
assert.ok(html.indexOf('Pennies $1') >= 0);
assert.ok(html.indexOf('Lock the cash box when not in use') >= 0);
assert.ok(html.indexOf('Call Varun immediately if short more than $10') >= 0);
assert.ok(html.indexOf('post every payout photo in WhatsApp') >= 0);
assert.ok(html.indexOf('Print this guide') >= 0);
assert.strictEqual(html.indexOf('Count Together on Camera'), -1);
assert.strictEqual(html.indexOf('Golden Rule'), -1);
assert.ok(html.indexOf('id="home"') >= 0);
assert.ok(html.indexOf('>Home</a>') >= 0);
assert.ok(html.indexOf('href="../../"') >= 0);
assert.ok(html.indexOf('Thomasville Chevron') >= 0);
assert.ok(html.indexOf('Thomasville Outrun') >= 0);
assert.strictEqual(/sunshine/i.test(html + css + js), false);
assert.ok(css.indexOf('@media print') >= 0);
assert.ok(js.indexOf('window.print') >= 0);
assert.ok(training.GUIDES[0].id === 'cash-box-handover');
assert.ok(training.GUIDES.some(function (guide) { return guide.id === 'counting-app-training' && guide.title === 'Counting App Training' && guide.href === 'https://aqua2lab.github.io/barcode-scanner/training.html'; }));
assert.ok(training.GUIDES.some(function (guide) { return guide.id === 'employee-portal-training' && guide.href === 'portal/' && guide.mandatory === true; }));
assert.ok(trainingJs.indexOf('data-guide') >= 0);
assert.ok(fs.readFileSync(path.join(root, 'modules.js'), 'utf8').indexOf('cash-box-handover/') >= 0);

console.log('training/handover.test.js ok');
