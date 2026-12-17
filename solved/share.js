// SEND THIS PAGE (GHOST LINK /solved/): the phone's own share sheet, or copy the link. Self-contained: copy this
// file to any site. Markup: <button data-share hidden>...</button> and an element with data-share-note beside it.
// No tracking: nothing is sent anywhere; the address only goes where the person sends it.
(function () {
  'use strict';

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, fail) {
      var t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      document.body.removeChild(t);
      if (done) ok(); else fail();
    });
  }

  function setUp(btn) {
    var note = btn.parentNode.querySelector('[data-share-note]');
    function say(text) { if (note) note.textContent = text; }
    btn.hidden = false;
    say('');
    btn.addEventListener('click', function () {
      var url = location.href.split('#')[0];
      if (navigator.share) {
        navigator.share({ title: document.title, url: url }).catch(function () {});
        return;
      }
      copy(url).then(function () { say('LINK COPIED. Paste it in a message.'); },
                     function () { say(url); });
    });
  }

  function start() {
    var all = document.querySelectorAll('[data-share]');
    for (var i = 0; i < all.length; i++) setUp(all[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
