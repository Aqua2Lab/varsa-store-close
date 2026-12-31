/* Employee Portal Training: keep demo links and run the quick check. */
(function () {
  'use strict';

  function demo() {
    return /(?:\?|&)demo=1(?:&|$)/.test(location.search);
  }
  function withDemo(href) {
    if (!demo() || !href || href.charAt(0) === '#' || /^https?:/i.test(href)) return href;
    return href + (href.indexOf('?') >= 0 ? '&demo=1' : '?demo=1');
  }

  try {
    var session = JSON.parse(localStorage.getItem('varsa.portal.session.v1') || 'null');
    if (!session || !session.user || !session.exp || Date.now() > session.exp || session.demo !== demo()) {
      location.replace(demo() ? '../../?demo=1' : '../../');
      return;
    }
  } catch (e) {
    location.replace('../../');
    return;
  }

  var home = document.getElementById('home');
  var back = document.getElementById('back');
  var brand = document.querySelector('.brand-home');
  if (home) home.setAttribute('href', withDemo('../../'));
  if (brand) brand.setAttribute('href', withDemo('../../'));
  if (back) back.setAttribute('href', withDemo('../../cashier-ops/?menu=training'));

  var answers = {};
  document.getElementById('quick-check').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-answer]');
    if (!btn) return;
    var box = btn.closest('[data-quiz]');
    var id = box.getAttribute('data-quiz');
    answers[id] = (id === 'fuel') ? btn.getAttribute('data-answer') === 'no' : btn.getAttribute('data-answer') === 'yes';
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (el) {
      el.classList.remove('ok', 'bad');
    });
    var right = (id === 'fuel' && btn.getAttribute('data-answer') === 'no') || (id !== 'fuel' && btn.getAttribute('data-answer') === 'yes');
    btn.classList.add(right ? 'ok' : 'bad');
    var keys = ['fuel', 'short', 'payout', 'stock'];
    var done = keys.every(function (key) { return answers[key] != null; });
    var passed = keys.every(function (key) { return answers[key] === true; });
    var result = document.getElementById('quiz-result');
    if (!done) result.textContent = 'Keep going. Answer every question.';
    else result.textContent = passed ? 'All four store rules are correct.' : 'Review the store rules and try the missed question again.';
  });
})();
