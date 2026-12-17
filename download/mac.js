// GHOST LINK FOR MAC: fills in the download's details from mac.json (written by bin/desktop-release with the file).
// With no mac.json (or no JavaScript) the page still reads: the button always points at the newest download.
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function set(id, text) { var e = $(id); if (e && text) e.textContent = text; }
  function mb(bytes) { return bytes > 0 ? Math.round(bytes / 1048576) + ' MB' : ''; }
  fetch('mac.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
    if (!m || !m.version) return;
    set('v-version', m.version);
    set('v-build', m.build);
    set('v-size', mb(m.size));
    set('v-date', m.date);
    set('v-sha', m.sha256);
    set('v-needs', (m.arch || 'Apple silicon') + ' Mac, macOS ' + (m.minMacOS || '13') + ' or newer.');
    var notes = $('v-notes');
    if (notes && m.notes && m.notes.length) {
      notes.textContent = '';
      m.notes.forEach(function (n) { var li = document.createElement('li'); li.textContent = n; notes.appendChild(li); });
      $('whats-new-box').hidden = false;
    }
    var d = $('v-details'); if (d) d.hidden = false;
  }).catch(function () { /* the page reads fine without it */ });
})();
