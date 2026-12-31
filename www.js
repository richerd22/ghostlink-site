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
      if (f._honey.value) return; // a bot filled the hidden field (the relay's own honeypot field is 'website')
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'SENDING...';
      msg.className = 'form-msg'; msg.textContent = '';
      var body = {
        name: f.name.value.trim(),
        email: f.email.value.trim(),
        role: f.role.value,
        city: f.city.value.trim(),
        shows_per_month: f.shows.value,
        notes: f.note.value.trim(),
        updates_ok: !!f.news.checked,
        source: (function () { try { var q = new URLSearchParams(location.search); return (q.get('from') || q.get('utm_source') || 'site').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'site'; } catch (x) { return 'site'; } })(), // where they came from (?from=video)
        product: 'ghostlink', // always: without it the relay files them on HARD STOP's list
        website: ''
      };
      // Our own list (Dec 31: the old form service vanished). 201 = on the list; 400 = a field needs a fix (said next
      // to it); 429 = too many tries; anything else = the one-tap email below, so nobody hits a dead end.
      var fieldOf = { name: f.name, email: f.email, role: f.role };
      fetch('https://hardstop-relay.thirdpolararch.workers.dev/site/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 400 && j && j.fields) { var e = new Error('fields'); e.fields = j.fields; throw e; }
          if (r.status === 429) { var t = new Error('slow'); t.slow = true; throw t; }
          if (!r.ok || !j || j.ok !== true) throw new Error('not ok');
        });
      }).then(function () {
        var done = el('div', 'done');
        done.setAttribute('tabindex', '-1');
        done.appendChild(el('h3', '', "YOU'RE ON THE LIST."));
        done.appendChild(el('p', '', "We'll be in touch. - Third Polar Arch"));
        form.replaceWith(done); done.focus();
      }).catch(function (err) {
        btn.disabled = false; btn.textContent = 'JOIN THE WAITLIST';
        msg.className = 'form-msg warn';
        if (err && err.fields) {
          var first = null, said = [];
          Object.keys(err.fields).forEach(function (k) { said.push(String(err.fields[k])); if (!first && fieldOf[k]) first = fieldOf[k]; });
          msg.textContent = said.join(' ');
          if (first) first.focus();
          return;
        }
        if (err && err.slow) { msg.textContent = 'Lots of tries just now. Give it a minute and press JOIN again.'; return; }
        // The list service didn't answer: one tap sends the same details by email instead, so nobody hits a dead end.
        var lines = ['Name: ' + body.name, 'Email: ' + body.email, 'I am a: ' + body.role];
        if (body.city) lines.push('City: ' + body.city);
        if (body.shows_per_month) lines.push('Shows per month: ' + body.shows_per_month);
        if (body.notes) lines.push('', body.notes);
        lines.push('', 'News emails: ' + (body.updates_ok ? 'yes' : 'no') + ' (from: ' + body.source + ')');
        var href = 'mailto:hello@thirdpolararch.com?subject=' + encodeURIComponent('GHOST LINK waitlist') + '&body=' + encodeURIComponent(lines.join('\n'));
        msg.textContent = 'The list is busy right now. ';
        var a = el('a', '', 'SEND IT BY EMAIL INSTEAD'); a.href = href;
        msg.appendChild(a);
        msg.appendChild(document.createTextNode(' (your details are filled in, just press send).'));
      });
    });
  }
})();
