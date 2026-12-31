/* Point Cashier Tools back links at the current hub and keep the query string. */
(function () {
  function apply() {
    var links = document.querySelectorAll('a.back');
    var i;
    for (i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href') || '';
      if (href.indexOf('cashier-ops') === -1) continue;
      links[i].setAttribute('href', '../cashier-ops/' + (location.search || ''));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
