/* $300 cash box shift handover guide. Direct link stays open on a phone. */
(function () {
  'use strict';
  function demo() {
    return /(?:\?|&)demo=1(?:&|$)/.test(location.search);
  }
  function homeHref() { return demo() ? '../../?demo=1' : '../../'; }
  function backHref() {
    var nav = window.VARSA_CASHIER_NAV;
    if (nav && nav.isLeader && nav.isLeader()) return homeHref();
    return '../../cashier-ops/?menu=shift' + (demo() ? '&demo=1' : '');
  }
  var home = document.getElementById('home');
  var back = document.getElementById('back');
  var brand = document.querySelector('.brand-home');
  if (home) home.setAttribute('href', homeHref());
  if (brand) brand.setAttribute('href', homeHref());
  if (back) back.setAttribute('href', backHref());
  var printBtn = document.getElementById('print-guide');
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
})();
