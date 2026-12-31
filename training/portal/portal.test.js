/* Employee Portal Training player structure, screenshots, voice controls, and quiz scoring.
   Run: node training/portal/portal.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var dir = __dirname;
var html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var js = fs.readFileSync(path.join(dir, 'portal.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'portal.css'), 'utf8');
var tools = require('../../home-tools.js');

assert.ok(html.indexOf('Employee Portal Training') >= 0);
assert.ok(html.indexOf('id="home"') >= 0);
assert.ok(html.indexOf('id="back"') >= 0);
assert.ok(html.indexOf('id="app"') >= 0);
assert.ok(js.indexOf('speechSynthesis') >= 0);
assert.ok(js.indexOf('SpeechSynthesisUtterance') >= 0);
assert.ok(js.indexOf("line.lang = 'en-US'") >= 0);
assert.ok(js.indexOf('id="muteBtn"') >= 0);
assert.ok(js.indexOf('id="replayBtn"') >= 0);
assert.ok(js.indexOf('id="playBtn"') >= 0);
assert.ok(js.indexOf('id="nextBtn"') >= 0);
assert.ok(js.indexOf('id="backBtn"') >= 0);
assert.ok(js.indexOf('Pause') >= 0);
assert.ok(js.indexOf('Retry') >= 0);
assert.ok(js.indexOf('scoreWhen') >= 0);
assert.ok(css.indexOf('.bar') >= 0);
assert.strictEqual(/sunshine/i.test(html + js + css), false);

var sandbox = {
  window: {},
  document: {
    getElementById: function () { return { innerHTML: '', appendChild: function () {}, setAttribute: function () {} }; },
    querySelector: function () { return { setAttribute: function () {} }; },
    createElement: function () {
      return { innerHTML: '', firstChild: { querySelector: function () { return { onclick: null }; }, querySelectorAll: function () { return []; } } };
    }
  },
  localStorage: {
    getItem: function () {
      return JSON.stringify({
        demo: true,
        token: 'demo-token',
        user: { email: 'miraclemcrae001@gmail.com', name: 'Miracle McRae', role: 'cashier', title: 'Cashier' },
        exp: Date.now() + 3600000
      });
    }
  },
  location: { search: '?demo=1', replace: function () { throw new Error('should not redirect'); } },
  Date: Date
};
sandbox.window = sandbox;
sandbox.SpeechSynthesisUtterance = function (text) { this.text = text; };
sandbox.window.SpeechSynthesisUtterance = sandbox.SpeechSynthesisUtterance;
sandbox.window.speechSynthesis = { cancel: function () {}, speak: function () {}, getVoices: function () { return []; }, speaking: false, pending: false };
vm.runInNewContext(js, sandbox);

var app = sandbox.window.PortalTraining;
assert.ok(app, 'PortalTraining export missing');
assert.strictEqual(app.STEPS.length, 31, 'expected 31 player steps, found ' + app.STEPS.length);
assert.strictEqual(app.QUIZ.length, 15, 'expected 15 quiz questions, found ' + app.QUIZ.length);
assert.strictEqual(app.PASS_SCORE, 12);

var titles = app.STEPS.map(function (step) { return step.title; });
[
  'Sign in',
  'Home',
  "Today's Updates",
  'My Shift menu',
  'Daily Shift Checklist',
  'Till Close',
  'Void and No-Sale',
  'Three hundred dollar cash box handover',
  'High-value sales, thirty dollars and up',
  'Expenses',
  'My Schedule and Hours',
  'My Schedule',
  'My Hours',
  'Store Tools',
  'Counting Tool',
  'BTC Catalog',
  'Order Requests',
  'Item Not Scanning',
  'Supply Request',
  'Help and Requests',
  'Delivery Intake',
  'Check Upload',
  'Training lessons',
  'Training Videos',
  'Cashier Employee Handbook',
  'My Pay and Documents',
  'Pay Stubs and Documents',
  'Personal Expense Reimbursement',
  'My Performance',
  'Monthly Scorecard',
  'My Feedback'
].forEach(function (title, index) {
  assert.strictEqual(titles[index], title, 'step ' + (index + 1) + ' should be ' + title);
});

app.STEPS.forEach(function (step, index) {
  assert.ok(step.text && step.text.length > 40, 'step ' + (index + 1) + ' needs spoken text');
  assert.ok(step.image && step.image.indexOf('img/') === 0, 'step ' + (index + 1) + ' missing screenshot');
  var file = path.join(dir, step.image);
  assert.ok(fs.existsSync(file), 'missing screenshot ' + step.image);
  assert.ok(fs.statSync(file).size > 1000, step.image + ' is too small');
});

var spoken = app.STEPS.map(function (step) { return step.title + ' ' + step.text; }).join('\n') + '\n' +
  app.QUIZ.map(function (item) { return item.q + ' ' + item.explain; }).join('\n');
assert.ok(/Thomasville Chevron/.test(spoken));
assert.ok(/Thomasville Outrun/.test(spoken));
assert.ok(/Never give a fuel refund/.test(spoken));
assert.ok(/short by more than ten dollars/.test(spoken));
assert.ok(/WhatsApp group/.test(spoken));
assert.ok(/counts as a shortage/.test(spoken));
assert.ok(/three hundred dollars/.test(spoken));
assert.ok(/behind the old/.test(spoken) || /behind old/.test(spoken));
assert.ok(/Scan button/.test(spoken));
assert.ok(/Acknowledge/.test(spoken));
assert.strictEqual(/sunshine/i.test(spoken), false);

app.QUIZ.forEach(function (item, index) {
  assert.ok(item.q, 'quiz ' + (index + 1) + ' missing question');
  assert.strictEqual(item.choices.length, 4, 'quiz ' + (index + 1) + ' needs 4 choices');
  assert.ok(item.answer >= 0 && item.answer < 4, 'quiz ' + (index + 1) + ' answer out of range');
  assert.ok(item.explain, 'quiz ' + (index + 1) + ' missing explanation');
});

function scoreFor(correctCount) {
  app.state.answers = app.QUIZ.map(function (item, index) {
    return index < correctCount ? item.answer : (item.answer + 1) % 4;
  });
  return app.quizScore();
}
assert.strictEqual(scoreFor(15), 15);
assert.strictEqual(scoreFor(12), 12);
assert.ok(scoreFor(12) >= app.PASS_SCORE);
assert.ok(scoreFor(11) < app.PASS_SCORE);

assert.ok(tools.cashierMenu('training', 'cashier').tools.some(function (tool) {
  return tool.id === 'employee-portal-training' && tool.href === 'training/portal/';
}));

assert.ok(js.indexOf("err === 'interrupted'") >= 0);
assert.ok(js.indexOf("err === 'canceled'") >= 0);
assert.ok(js.indexOf('Tap Play to hear this step.') >= 0);
assert.ok(js.indexOf('splitSentences') >= 0);
assert.ok(js.indexOf('unlockSpeech') >= 0);
assert.strictEqual(js.indexOf('Math.min(9000'), -1);

var longText = app.STEPS.map(function (step) { return step.title + '. ' + step.text; }).sort(function (a, b) {
  return b.length - a.length;
})[0];
var longWords = longText.trim().split(/\s+/).length;
assert.ok(longWords * 450 > 9000, 'need a long step to prove the old 9s cap is gone');
assert.strictEqual(app.readingMs(longText), Math.max(2000, longWords * 450));
assert.ok(app.readingMs(longText) > 9000, 'long text reading time must not be capped at 9s');

var sentences = app.splitSentences('Do a till close at the end of every shift. This is a till close, not a store close. Count the till.');
assert.strictEqual(sentences.length, 3);
assert.strictEqual(sentences[0], 'Do a till close at the end of every shift.');
assert.strictEqual(sentences[1], 'This is a till close, not a store close.');
assert.strictEqual(sentences[2], 'Count the till.');

console.log('training/portal/portal.test.js ok (' + app.STEPS.length + ' steps, ' + app.QUIZ.length + ' questions, pass ' + app.PASS_SCORE + ')');
