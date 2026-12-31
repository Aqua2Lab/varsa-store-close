/* Point cashier-tools back links at the parent sub-menu and keep the query string. */
(function () {
  function apply() {
    if (window.VARSA_CASHIER_NAV && VARSA_CASHIER_NAV.applyStaticNav) {
      VARSA_CASHIER_NAV.applyStaticNav();
      return;
    }
    var links = document.querySelectorAll('a.back');
    var i;
    for (i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href') || '';
      if (href.indexOf('cashier-ops') === -1) continue;
      links[i].setAttribute('href', href.split('?')[0] + (location.search || ''));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
