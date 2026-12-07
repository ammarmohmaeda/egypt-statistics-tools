/* تبديل الأدوات الثلاث */
(function () {
  'use strict';
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.panel'));
  if (!tabs.length) return;

  function show(id, push) {
    tabs.forEach(function (t) {
      t.setAttribute('aria-selected', t.getAttribute('data-target') === id ? 'true' : 'false');
    });
    panels.forEach(function (p) { p.hidden = p.id !== id; });
    if (push && history.replaceState) history.replaceState(null, '', '#' + id);
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { show(t.getAttribute('data-target'), true); });
  });

  var hash = (location.hash || '').replace('#', '');
  var known = panels.some(function (p) { return p.id === hash; });
  show(known ? hash : 'panel-map', false);
})();
