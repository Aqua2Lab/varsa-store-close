/* Home returns to the hub. Back uses the page you came from, or the hub if there is nowhere to go. */
(function () {
  var back = document.getElementById('backBtn');
  if (!back) return;
  back.addEventListener('click', function () {
    var here = location.href;
    if (history.length > 1) {
      history.back();
      setTimeout(function () {
        if (location.href === here) location.href = 'home.html';
      }, 400);
      return;
    }
    location.href = 'home.html';
  });
})();
