// SHOW IT OFF (GHOST LINK /solved/, Dec 17): TRY IT opens the real screen right on the page. The link already goes to
// SEE IT LIVE (the box's own pages on made-up data, ../../live/?as=<view>); here a tap puts that page in a frame
// instead, where the clip was. Nothing loads until the tap, nothing is sent anywhere, no tracking.
// The clip (a muted loop) plays by itself only when the reader hasn't asked for less motion; otherwise the still.
(function () {
  'use strict';
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function clip(v) {
    if (still) { v.removeAttribute('autoplay'); v.pause(); return; }
    v.muted = true;
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }

  function open(a, fig) {
    var box = fig.querySelector('.show-frame');
    var f = document.createElement('iframe');
    f.src = a.getAttribute('href');
    f.title = a.getAttribute('data-title') || 'GHOST LINK, live demo on made-up data';
    f.setAttribute('allow', 'fullscreen');
    box.textContent = '';
    box.appendChild(f);
    fig.classList.add('open');
    a.textContent = 'OPEN IT BIG';
    a.removeAttribute('data-try');
    var say = fig.querySelector('[data-try-say]');
    if (say && say.getAttribute('data-try-say')) say.textContent = say.getAttribute('data-try-say');
  }

  function start() {
    var vs = document.querySelectorAll('.show video');
    for (var i = 0; i < vs.length; i++) clip(vs[i]);
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-try]');
      if (!a) return;
      var fig = a.closest('.show');
      if (!fig || !fig.querySelector('.show-frame')) return;
      e.preventDefault();
      open(a, fig);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
