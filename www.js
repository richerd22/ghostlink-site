// GHOST LINK site: the waitlist form. (SEE IT LIVE is the real dashboard in live/, built by bin/site.)
(function () {
  'use strict';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ---------- waitlist ----------
  var form = document.getElementById('wl-form');
  if (form) {
    var msg = document.getElementById('wl-msg'), note = form.elements.note, count = document.getElementById('wl-count');
    note.addEventListener('input', function () { count.textContent = note.value.length + ' / 500'; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var f = form.elements;
      if (f._honey.value) return; // a bot filled the hidden field
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'SENDING...';
      msg.className = 'form-msg'; msg.textContent = '';
      var body = {
        name: f.name.value.trim(),
        email: f.email.value.trim(),
        role: f.role.value,
        city: f.city.value.trim(),
        shows_per_month: f.shows.value,
        message: f.note.value.trim(),
        news: f.news.checked ? 'yes' : 'no',
        source: (function () { try { var q = new URLSearchParams(location.search); return (q.get('from') || q.get('utm_source') || 'site').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'site'; } catch (x) { return 'site'; } })(), // where they came from (?from=video)
        _subject: 'GHOST LINK waitlist',
        _template: 'table',
        _honey: ''
      };
      fetch('https://formsubmit.co/ajax/hello@thirdpolararch.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || j.success === false || j.success === 'false') throw new Error('not ok');
        });
      }).then(function () {
        var done = el('div', 'done');
        done.setAttribute('tabindex', '-1');
        done.appendChild(el('h3', '', "YOU'RE ON THE LIST."));
        done.appendChild(el('p', '', "We'll be in touch. - Third Polar Arch"));
        form.replaceWith(done); done.focus();
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'JOIN THE WAITLIST';
        msg.className = 'form-msg warn';
        // The list service didn't answer: one tap sends the same details by email instead, so nobody hits a dead end.
        var lines = ['Name: ' + body.name, 'Email: ' + body.email, 'I am a: ' + body.role];
        if (body.city) lines.push('City: ' + body.city);
        if (body.shows_per_month) lines.push('Shows per month: ' + body.shows_per_month);
        if (body.message) lines.push('', body.message);
        lines.push('', 'News emails: ' + body.news + ' (from: ' + body.source + ')');
        var href = 'mailto:hello@thirdpolararch.com?subject=' + encodeURIComponent('GHOST LINK waitlist') + '&body=' + encodeURIComponent(lines.join('\n'));
        msg.textContent = 'The list is busy right now. ';
        var a = el('a', '', 'SEND IT BY EMAIL INSTEAD'); a.href = href;
        msg.appendChild(a);
        msg.appendChild(document.createTextNode(' (your details are filled in, just press send).'));
      });
    });
  }
})();
