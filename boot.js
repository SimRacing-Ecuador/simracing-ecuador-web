/* Runs before first paint: flags JS + motion so the hero can be choreographed without a flash. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');

  // Sin una elección guardada saldrá el aviso de cookies: la portada le deja sitio desde ya. Lo retira analytics.js.
  try {
    if (!window.localStorage.getItem('sre-consent-v1') && !window.sessionStorage.getItem('sre-consent-v1')) root.classList.add('consent-due');
  } catch (error) {
    /* Storage blocked: the hero makes room when the notice opens. */
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  root.classList.add('motion-pending');

  // En móviles la portada entra directa: la animación de luces retrasaba unos 3 s el texto principal.
  var mobile = window.matchMedia && window.matchMedia('(max-width: 960px)').matches;

  if (root.getAttribute('data-page') === 'home' && !window.location.hash && !mobile) {
    try {
      if (window.sessionStorage.getItem('sre-intro') !== '1') root.classList.add('intro-pending');
    } catch (error) {
      /* Storage blocked: skip the intro rather than replaying it on every load. */
    }
  }

  // Failsafe: if the motion engine never boots, reveal everything.
  window.setTimeout(function () {
    if (!root.classList.contains('motion-ready')) {
      root.classList.remove('motion-pending', 'intro-pending');
    }
  }, 4500);
})();
