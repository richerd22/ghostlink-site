'use strict';
// #253 AFTER THE NIGHT: VIDEOS on the dashboard (STATUS, #setVideosBox). Own file (if it throws, the dashboard carries
// on); uses app.js's post(), unlocked, needUnlock() and note() when they are there. Owner only: the box answers 401 / 403
// to anyone else, and the card says so.
//  - the switch (SET VIDEOS AFTER THE NIGHT), the CONTENT PACK switch, MAKE THEM NOW for a recorded night;
//  - what's being made (a progress bar, plain words, "waiting: a night is on");
//  - the ready files per night and set: each one to download, THE PACK as one zip, DELETE (hold).
// Text nodes only; the pure words run under Node (src/test/js/clips253.test.js).
const Clips = (() => {
  /** "1.2 GB", "340 MB", "12 KB". Pure. */
  function size(b) {
    b = Number(b) || 0;
    if (b >= 1e9) return (b / 1e9).toFixed(1) + ' GB';
    if (b >= 1e6) return Math.round(b / 1e6) + ' MB';
    return Math.max(1, Math.round(b / 1e3)) + ' KB';
  }

  /** The card's one line for what's going on (v.now), and its kind (ok | warn | idle). Pure. */
  function nowLine(v) {
    const n = (v && v.now) || {}, q = (v && v.queue) || [];
    const st = n.state || 'idle';
    if (st === 'making') return { cls: 'ok', text: 'MAKING ' + (n.night || '') + (n.set ? ' · ' + n.set : '') + ' · ' + (n.pct || 0) + '% · ' + (n.words || ''), pct: n.pct || 0 };
    if (st === 'paused') return { cls: 'idle', text: n.words || 'Waiting: a night is on.', pct: null };
    if (st === 'room' || st === 'noffmpeg') return { cls: 'warn', text: n.words || 'Not made.', pct: null };
    if (q.length) return { cls: 'idle', text: 'NEXT: ' + q.join(', ') + '. It starts when the box is quiet.', pct: null };
    if (st === 'done') return { cls: 'ok', text: 'READY: ' + (n.night || '') + '.', pct: 100 };
    return { cls: 'idle', text: v && v.config && v.config.on ? 'ON: after GOODNIGHT the box makes the videos by itself, slowly.' : 'OFF: tap MAKE THEM NOW for a night, or switch it on to make them after each GOODNIGHT.', pct: null };
  }

  /** The order a set's files are listed in, and their names on the card. Pure. */
  const ORDER = ['highlights.mp4', 'night60.mp4', 'set.mp4', 'square.mp4', 'thumbnail.jpg', 'set.mp3', 'youtube.txt', 'shorts.txt', 'shownotes.txt'];
  function sortFiles(files) {
    const rank = f => { const i = ORDER.indexOf(f.name); return i >= 0 ? i : f.name.startsWith('drop-') ? 2.5 : /^(singer|act)-/.test(f.name) ? 2.7 : f.name.startsWith('angle-') ? 10 : 11; };
    return (files || []).slice().sort((a, b) => rank(a) - rank(b) || (a.name < b.name ? -1 : 1));
  }
  function label(f) {
    if (f.name.startsWith('drop-')) return 'DROP CLIP ' + Number(f.name.slice(5, 7));
    if (f.name.startsWith('angle-')) return 'ANGLE: ' + f.name.slice(6, -4).toUpperCase();
    if (f.name.startsWith('singer-')) return 'SINGER ' + Number(f.name.slice(7, 9)); // #255 SINGER PACK
    if (f.name.startsWith('act-')) return 'ACT ' + Number(f.name.slice(4, 6)); // #255 ACT PACK
    return f.kind || f.name;
  }

  if (typeof document === 'undefined') return { size, nowLine, sortFiles, label };

  const $ = id => document.getElementById(id);
  const box = $('setVideosBox');
  if (!box) return { size, nowLine, sortFiles, label };
  const isUnlocked = () => typeof unlocked !== 'undefined' && unlocked;
  const say = (t, warn) => { const e = $('svNote'); if (e) { e.textContent = t || ''; e.classList.toggle('warn', !!warn); } };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  box.classList.add('ev-card');
  box.replaceChildren();
  box.append(el('div', 'note', "After the night, slowly, the box makes a video of each set with its own clean sound: the cameras lined up by the clock (the angle changes on the drops), or the sound as a picture when there's no camera. Plus DROP CLIPS for socials. Never while a night is on. Files only: nothing is posted."));
  const seg = el('div', 'buttons seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'SET VIDEOS AFTER THE NIGHT');
  const off = el('button', null, 'OFF'), on = el('button', null, 'ON');
  off.type = on.type = 'button'; off.dataset.on = 'false'; on.dataset.on = 'true';
  seg.append(off, on);
  box.append(seg);
  const packRow = el('div', 'buttons seg'); packRow.setAttribute('role', 'group'); packRow.setAttribute('aria-label', 'CONTENT PACK');
  const pOff = el('button', null, 'PACK: OFF'), pOn = el('button', null, 'PACK: ON');
  pOff.type = pOn.type = 'button'; pOff.dataset.pack = 'false'; pOn.dataset.pack = 'true';
  packRow.append(pOff, pOn);
  box.append(packRow);
  box.append(el('div', 'note', 'CONTENT PACK: YOUTUBE (the set, a thumbnail, title, times, tags), SHORTS / REELS (the clips + captions), PODCAST / MIX SITES (MP3 with chapters, the lossless file, show notes), SQUARE. Pick formats, pace and the corner mark in ALL SETTINGS.'));
  const line = el('div', 'ev-line'); line.id = 'svLine'; line.setAttribute('aria-live', 'polite');
  const bar = el('div', 'sv-bar'); const fill = el('span'); bar.append(fill); bar.hidden = true;
  box.append(line, bar);
  // #255 MULTICAM: the director's cut has its own card (roles, rules, pictures, DJ PACK links) and two pages
  const mcRow = el('div', 'buttons');
  [['#status/multicam', 'MULTICAM: CAMERA ROLES'], ['cutedit.html', 'EDIT THE CUT'], ['director.html', 'LIVE DIRECTOR']].forEach(([h, t]) => { const a = el('a', 'btn', t); a.href = h; mcRow.append(a); });
  box.append(mcRow);
  const pick = el('select'); pick.id = 'svNight'; pick.setAttribute('aria-label', 'Which night');
  const make = el('button', null, 'MAKE THEM NOW'); make.type = 'button';
  const row = el('div', 'buttons'); row.append(pick, make);
  box.append(row);
  const list = el('div', 'sv-list'); list.id = 'svList';
  box.append(list);
  const nt = el('div', 'note'); nt.id = 'svNote';
  box.append(nt);

  async function send(body) {
    if (!isUnlocked()) { if (typeof needUnlock === 'function') needUnlock(); return; }
    if (typeof post !== 'function') return;
    const r = await post('/api/clips/settings', body);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return say(j.error || "Didn't save.", true);
    say('Saved.');
    load();
  }
  [off, on].forEach(b => b.addEventListener('click', () => send({ on: b.dataset.on === 'true' })));
  [pOff, pOn].forEach(b => b.addEventListener('click', () => send({ pack: b.dataset.pack === 'true' })));
  make.addEventListener('click', async () => {
    if (!isUnlocked()) { if (typeof needUnlock === 'function') needUnlock(); return; }
    const r = await post('/api/clips/make', { night: pick.value });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return say(j.error || "Didn't start.", true);
    say('Queued: ' + pick.value + '. It starts when the box is quiet.');
    load();
  });

  async function del(body, what) {
    if (!confirm('Delete ' + what + '? This can\'t be undone.')) return;
    const r = await post('/api/clips/delete', body);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return say(j.error || "Didn't delete.", true);
    say('Deleted.');
    load();
  }

  function paint(v) {
    [off, on].forEach(b => b.setAttribute('aria-pressed', String((b.dataset.on === 'true') === !!(v.config && v.config.on))));
    [pOff, pOn].forEach(b => b.setAttribute('aria-pressed', String((b.dataset.pack === 'true') === !!(v.config && v.config.pack))));
    const nl = nowLine(v);
    line.textContent = nl.text;
    line.classList.toggle('warn', nl.cls === 'warn');
    bar.hidden = nl.pct == null || nl.cls !== 'ok' || nl.pct >= 100;
    fill.style.width = (nl.pct || 0) + '%';
    const nights = v.nights || [];
    if (document.activeElement !== pick) {
      const keep = pick.value;
      pick.replaceChildren(...nights.map(n => { const o = el('option', null, n); o.value = n; return o; }));
      if (nights.includes(keep)) pick.value = keep;
    }
    make.disabled = !nights.length;
    pick.hidden = make.hidden = !nights.length;
    if (!nights.length) say('No set recordings yet: the videos are made from them (RECORD THIS SET).');
    const kids = [];
    (v.made || []).forEach(n => {
      const h = el('div', 'sv-night');
      h.append(el('b', null, n.night), document.createTextNode(' · ' + size(n.bytes) + ' '));
      const dn = el('button', 'mini', 'DELETE NIGHT'); dn.type = 'button';
      dn.addEventListener('click', () => del({ night: n.night }, "every video of " + n.night));
      h.append(dn);
      kids.push(h);
      (n.sets || []).forEach(s => {
        const sd = el('div', 'sv-set');
        sd.append(el('div', 'sv-name', s.id === '_night' ? 'THE WHOLE NIGHT' : s.id.replace(/^\d{4}_/, '').replace(/-/g, ' ')));
        const links = el('div', 'buttons');
        sortFiles(s.files).forEach(f => {
          const a = el('a', 'btn', label(f) + ' · ' + size(f.bytes));
          a.href = '/api/clips/file?f=' + encodeURIComponent(n.night + '/' + s.id + '/' + f.name) + '&dl=1';
          a.setAttribute('download', '');
          links.append(a);
        });
        const pk = el('a', 'btn', 'DOWNLOAD THE PACK (ZIP)');
        pk.href = '/api/clips/pack.zip?night=' + encodeURIComponent(n.night) + '&set=' + encodeURIComponent(s.id);
        pk.setAttribute('download', '');
        const ds = el('button', 'mini', 'DELETE'); ds.type = 'button';
        ds.addEventListener('click', () => del({ night: n.night, set: s.id }, 'this set\'s videos'));
        links.append(pk, ds);
        sd.append(links);
        kids.push(sd);
      });
    });
    list.replaceChildren(...kids);
  }

  let locked = false;
  async function load() {
    try {
      const r = await fetch('/api/clips', { cache: 'no-store' });
      if (!r.ok) { if (r.status === 401 || r.status === 403) { locked = true; line.textContent = 'The owner\'s: unlock with the password above.'; } return; }
      locked = false;
      paint(await r.json());
    } catch (e) { /* restarting: next time */ }
  }
  load();
  setInterval(() => { if (!document.hidden && box.offsetParent !== null) load(); }, 10000);
  setInterval(() => { if (locked && isUnlocked()) load(); }, 1500); // just unlocked: show it now, not in 10 s
  return { size, nowLine, sortFiles, label };
})();
if (typeof module !== 'undefined') module.exports = Clips;
