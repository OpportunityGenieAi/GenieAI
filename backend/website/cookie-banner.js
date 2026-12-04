(function () {
  try { if (localStorage.getItem('cookieNotice')) return; } catch (e) {}
  var bar = document.createElement('div');
  bar.id = 'cookie-banner';
  bar.innerHTML =
    '<p>We use cookies, including third-party cookies from Google, to show ads and improve your experience. ' +
    'See our <a href="/cookie-policy/">Cookie Policy</a> and <a href="https://opportunitygenie.org/static/privacy-policy.html">Privacy Policy</a>.</p>' +
    '<button id="cookie-ok">Got it</button>';
  document.body.appendChild(bar);
  document.getElementById('cookie-ok').onclick = function () {
    try { localStorage.setItem('cookieNotice', 'seen'); } catch (e) {}
    bar.remove();
  };
})();
