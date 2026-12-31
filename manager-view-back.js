/* When a manager opens a tool from Manager View, Back returns to Manager View. */
(function () {
  function demo() {
    return /(?:\?|&)demo=1(?:&|$)/.test(location.search);
  }
  function fromManagerView() {
    return /(?:\?|&)from=manager-view(?:&|$)/.test(location.search);
  }
  function managerHref() {
    var path = String(location.pathname || '');
    var depth = path.split('/').filter(Boolean).length;
    if (/\.html?$/i.test(path.split('/').pop() || '')) depth -= 1;
    var prefix = '';
    var i;
    for (i = 0; i < depth; i++) prefix += '../';
    return prefix + 'manager/' + (demo() ? '?demo=1' : '');
  }
  function apply() {
    if (!fromManagerView()) return;
    var href = managerHref();
    var backs = document.querySelectorAll('a.back, a.hub, [data-manager-back]');
    var i;
    for (i = 0; i < backs.length; i++) {
      if (backs[i].id === 'home') continue;
      if (backs[i].hasAttribute('data-cashier-back')) continue;
      backs[i].setAttribute('href', href);
      if (/manager tools/i.test(backs[i].textContent || '')) backs[i].textContent = '← Manager View';
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
  setTimeout(apply, 300);
  setTimeout(apply, 1200);
})();
