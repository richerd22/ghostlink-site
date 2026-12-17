'use strict';
// #232 THE LINE's TV face (sing.html): NOW SINGING + UP NEXT + the three after, big, and the QR to join.
// Reads /api/requests/line/tv every 3 s and /api/requests/tv (the QR's address, only while QR ON THE TV is on) every
// 30 s. Text nodes only: songs and names came from guests' phones.
const SingTv = (() => {
  /** What the screen shows from a /api/requests/line/tv reading. Pure. */
  function board(t) {
    if (!t || !t.on) return { mode: 'off' };
    const k = t.mode === 'KARAOKE';
    const who = x => (k && x.singer) ? x.singer : x.song;
    return {
      mode: 'on', karaoke: k,
      label: k ? 'NOW SINGING' : 'NOW PLAYING',
      now: t.now ? { big: who(t.now), song: k && t.now.singer ? t.now.song : (t.now.artist || ''), artist: k && t.now.singer ? (t.now.artist || '') : '' } : null,
      up: (t.next || [])[0] ? { big: who(t.next[0]), small: k && t.next[0].singer ? t.next[0].song : (t.next[0].artist || '') } : null,
      after: (t.next || []).slice(1, 4).map(who),
      waiting: t.waiting || 0, paused: !!t.paused,
    };
  }
  if (typeof document === 'undefined') return { board };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const noQr = /[?&]noqr\b/.test(location.search);
  let key = '', url = '', urlAt = 0;

  async function where() {
    urlAt = Date.now();
    try { const r = await fetch('/api/requests/tv', { cache: 'no-store' }); if (r.ok) url = (await r.json()).url || ''; } catch (e) { /* keep */ }
  }

  async function tick() {
    let t = null;
    try {
      const r = await fetch('/api/requests/line/tv', { cache: 'no-store' });
      if (r.status === 401) { const j = await r.json().catch(() => ({})); if (j.private) location.replace('/private.html?screen=1&next=' + encodeURIComponent(location.pathname + location.search)); return; }
      if (!r.ok) return;
      t = await r.json();
    } catch (e) { return; /* the box restarting: keep the last screen */ }
    const b = board(t);
    if (b.mode === 'on' && !noQr && Date.now() - urlAt > 30000) where();
    const k = JSON.stringify([b, url]);
    if (k === key) return;
    key = k;
    draw(b);
  }

  function draw(b) {
    const k = b.karaoke;
    $('head').textContent = 'GHOST LINK · ' + (b.mode !== 'on' ? 'THE LINE' : k ? 'KARAOKE' : 'THE LINE') + (b.paused ? ' · PAUSED' : '');
    const now = $('now');
    if (b.mode !== 'on') {
      now.replaceChildren(el('div', 'empty', 'THE LINE IS CLOSED'));
      $('next').hidden = true;
    } else if (!b.now) {
      const e = el('div', 'empty', b.waiting ? (k ? 'FIRST SINGER UP SOON' : 'STARTING SOON') : (k ? 'WHO\'S FIRST?' : 'THE LINE IS OPEN'));
      e.append(el('small', null, k ? 'Scan the code, add your song and your name.' : 'Scan the code to add a song.'));
      now.replaceChildren(e);
    } else {
      const parts = [el('small', null, b.label), el('div', 'who', b.now.big)];
      if (b.now.song) parts.push(el('div', 'song', b.now.song));
      if (b.now.artist) parts.push(el('div', 'artist', b.now.artist));
      now.replaceChildren(...parts);
    }
    const nx = $('next');
    nx.hidden = !(b.mode === 'on' && b.up);
    if (b.up) {
      const up = $('up');
      up.replaceChildren(document.createTextNode(b.up.big + ' '));
      if (b.up.small) up.append(el('span', null, b.up.small));
      $('after').replaceChildren(...b.after.map((x, i) => { const d = el('div'); d.append(el('i', null, String(i + 2))); d.append(document.createTextNode(x)); return d; }));
      $('nextLbl').textContent = 'UP NEXT' + (b.waiting > 4 ? ' · ' + b.waiting + ' IN LINE' : '');
    }
    const show = b.mode === 'on' && !noQr && !!url;
    $('qrc').hidden = !show;
    $('wrap').classList.toggle('qr', show);
    if (show && $('qrImg').dataset.u !== url) { $('qrImg').dataset.u = url; $('qrImg').src = '/api/qr.svg?text=' + encodeURIComponent(url); }
    $('qrT').textContent = k ? 'SING TONIGHT' : 'ASK THE DJ';
    $('qrS').textContent = k ? 'SCAN · ADD YOUR SONG' : 'SCAN · JOIN THE LINE';
  }

  tick();
  setInterval(tick, 3000);
  return { board };
})();
if (typeof module !== 'undefined') module.exports = SingTv;
