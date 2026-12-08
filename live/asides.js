'use strict';
/*
 * ASIDES (DECISIONS #180): one short, true, dry line the box says now and then from its own history
 * ("16TH TIME THIS ONE HAS PLAYED IN THIS ROOM"). The box works out what and when (core/Asides.java: true or silent,
 * never a title, paced, never while something that matters is up); this file only shows it, quietly:
 *   - the dashboard: one line on NOW (every role) and, on DECKS, inside the DECKS bar (no row of its own, so no deck
 *     moves in the corner window). From `aside` on the status every dashboard already gets: no extra requests.
 *   - TV MODE, NEXT UP, the CREW SCREEN: one small line at the bottom, only while the owner has ASIDES ON THE SCREENS on
 *     (GET /api/asides, every 10 s; every minute while it is off).
 *   - PLAYED: TONIGHT'S ASIDES, the night's lines with their times. END OF NIGHT lists the best few (endnight.js).
 * It is not one of THE LINE RULE's lines (lines.js): it never folds another line away and never makes a +N MORE. It
 * simply isn't there while SHOW STOP, HOLD, a warning, a crew call, a cue or a full stack of lines is up.
 * Each phone can hide it (HELP → DISPLAY → ASIDES, or in the PLAYED fold). The ghost makes a face (Fun.flash); he
 * never talks: the line is the box's. Where less motion is asked the line simply appears. Text nodes only.
 */
const Asides = (() => {
  const BLOCKERS = ['.sf-stop', '.sf-hold', '#alert', '#showAlerts', '#crewCalls', '#cueLine', '.wx-ask'];
  /** Pure: is something that matters showing? vis(selector) → true when an element for it is on screen. */
  const blocked = vis => BLOCKERS.some(vis);
  /** Pure: the line to show for this status `aside`, or '' (hidden on this phone, blocked, gone, not a string). */
  function lineFor(a, hidden, isBlocked) {
    if (!a || hidden || isBlocked || typeof a.text !== 'string') return '';
    return a.text.slice(0, 60);
  }
  /** Pure: "23:14" for a box time, on this phone's clock. */
  const hhmm = (at, skew) => new Date(at + (skew || 0)).toTimeString().slice(0, 5);
  if (typeof document === 'undefined') return { BLOCKERS, blocked, lineFor, hhmm };

  let phoneOff = false;
  try { phoneOff = localStorage.getItem('asides') === '0'; } catch (e) {}
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const onScreen = sel => [...document.querySelectorAll(sel)].some(e => !e.hidden && e.textContent.trim() && e.getClientRects().length > 0);

  const css = document.createElement('style');
  css.textContent = `
    .aside-line { margin: 2px 0 6px; padding: 2px 0 2px 8px; border-left: 2px solid var(--line, #333); color: var(--fg, #fff); font-size: 12px; letter-spacing: .08em;
      text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .aside-line[hidden], .aside-bar[hidden], .aside-screen[hidden] { display: none !important; }
    .aside-bar { flex: 1 1 0; min-width: 0; margin-right: auto; color: var(--fg, #fff); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      text-align: left; letter-spacing: .08em; text-transform: uppercase; font-variant-numeric: tabular-nums; }
    @media (max-width: 520px) and (min-height: 481px) { /* a phone held upright: its own row under the bar's buttons (the corner window never gets a row) */
      #decks .deckbar { flex-wrap: wrap; }
      .aside-bar { flex: 0 0 100%; order: 9; margin-top: 2px; }
    }
    .aside-screen { position: fixed; left: 0; right: 0; bottom: 1.2vh; text-align: center; color: #fff; font: inherit; font-size: clamp(12px, 1.5vw, 24px);
      letter-spacing: .1em; text-transform: uppercase; pointer-events: none; z-index: 5; padding: 0 2vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      text-shadow: 0 0 6px #000, 0 0 2px #000; }
    .aside-new { animation: aside-in .6s ease-out 1; }
    @keyframes aside-in { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .aside-new { animation: none; } }
    #asideList { list-style: none; margin: 6px 0 0; padding: 0; }
    #asideList li { display: flex; gap: 10px; padding: 3px 0; border-top: 1px solid var(--line, #333); font-size: .9em; }
    #asideList li span:first-child { color: var(--grey, #9a9a9a); font-variant-numeric: tabular-nums; }`;
  document.head.appendChild(css);

  const body = document.getElementById('nowBody');
  if (!body) { screen(); return { BLOCKERS, blocked, lineFor, hhmm }; }

  // ---------------------------------------------------------------- the dashboard
  const now = el('div', 'aside-line'); now.id = 'asideNow'; now.hidden = true; now.setAttribute('aria-live', 'off');
  body.insertAdjacentElement('beforebegin', now); // above the readout: NOW is long, under it nobody would see it
  const bar = el('span', 'aside-bar'); bar.id = 'asideDecks'; bar.hidden = true;
  const deckbar = document.querySelector('#decks .deckbar');
  if (deckbar) deckbar.insertBefore(bar, deckbar.firstChild);

  let shownId = '', listFor = '';
  function draw() {
    const st = typeof S !== 'undefined' && S && S.status;
    const a = st && st.aside;
    const more = document.getElementById('linesMore');
    const full = !!more && !more.hidden; // THE LINE RULE's stack is already at its cap: not one more thing
    const text = lineFor(a, phoneOff, full || blocked(onScreen));
    [now, bar].forEach(e => {
      if (e.textContent !== text) e.textContent = text;
      e.hidden = !text;
      if (text) e.title = 'ASIDES: the box\'s own one-liners. PLAYED has tonight\'s. Hide them: HELP, DISPLAY.';
    });
    if (text && a.id !== shownId) {
      shownId = a.id;
      [now, bar].forEach(e => { e.classList.remove('aside-new'); void e.offsetWidth; e.classList.add('aside-new'); });
      if (typeof Fun !== 'undefined' && Fun.flash && typeof a.eyes === 'string') Fun.flash(a.eyes, 2500);
      list(true);
    }
    const night = (st && st.night) || '';
    if (night && night !== listFor) list(true);
  }
  setInterval(draw, 1000);

  // ---- PLAYED: TONIGHT'S ASIDES ----
  const fold = document.getElementById('go-played-asides');
  const ol = document.getElementById('asideList'), count = document.getElementById('asideN'), mine = document.getElementById('asideMine');
  let busy = false;
  async function list(force) {
    if (!fold || busy) return;
    const st = typeof S !== 'undefined' && S && S.status;
    busy = true;
    try {
      const r = await fetch('/api/asides', { cache: 'no-store' });
      if (!r.ok) { fold.hidden = true; return; } // WATCH FROM HOME, or an older box
      const j = await r.json();
      listFor = (st && st.night) || listFor;
      const l = Array.isArray(j.list) ? j.list : [];
      fold.hidden = !j.on && !l.length;
      count.textContent = l.length ? '(' + l.length + ')' : '';
      ol.replaceChildren(...(l.length ? l.slice().reverse().map(a => {
        const li = el('li');
        li.append(el('span', '', hhmm(a.at, typeof S !== 'undefined' ? S.skew : 0)), el('span', '', String(a.text || '').slice(0, 60)));
        return li;
      }) : [el('li', '', j.on ? 'Nothing said yet tonight. The box only speaks when it has something true to say.' : 'ASIDES are off (the owner\'s switch: ALL SETTINGS).')]));
    } catch (e) { /* the next one */ } finally { busy = false; }
  }
  function label() {
    const t = 'ASIDES: ' + (phoneOff ? 'OFF' : 'ON');
    document.querySelectorAll('[data-asides]').forEach(b => { b.textContent = t; b.classList.toggle('on', !phoneOff); });
    if (mine) mine.textContent = phoneOff ? 'SHOW ON THIS PHONE' : 'HIDE ON THIS PHONE';
  }
  function flip() {
    phoneOff = !phoneOff;
    try { localStorage.setItem('asides', phoneOff ? '0' : '1'); } catch (e) {}
    label(); draw();
  }
  // HELP → DISPLAY (THIS PHONE): next to GHOST MOODS
  document.querySelectorAll('#help [data-fun]').forEach(f => {
    const b = el('button'); b.type = 'button'; b.dataset.asides = '';
    b.title = 'The box\'s dry one-liners on NOW and DECKS, on this phone';
    f.insertAdjacentElement('afterend', b);
    b.addEventListener('click', flip);
  });
  if (mine) mine.addEventListener('click', flip);
  if (fold) fold.addEventListener('toggle', () => { if (fold.open) list(true); });
  label();
  setTimeout(() => list(true), 3000);

  if (typeof GOTO !== 'undefined') {
    GOTO.push(["TONIGHT'S ASIDES · the box's dry one-liners", 'played/asides', 'asides aside facts fact trivia stats stat one liner liners lmao fun times played room said box says']);
    GOTO.push(['ASIDES: ON / OFF (this phone)', 'help/display', 'asides aside facts trivia stats hide show one liners display phone']);
  }

  // ---------------------------------------------------------------- TV MODE, NEXT UP, the CREW SCREEN
  function screen() {
    const line = el('div', 'aside-screen'); line.id = 'asideScreen'; line.hidden = true;
    document.body.appendChild(line);
    let cur = null, until = 0, every = 10000, last = '';
    async function poll() {
      try {
        const r = await fetch('/api/asides', { cache: 'no-store' });
        const j = r.ok ? await r.json() : null;
        const on = !!(j && j.on && j.screens);
        every = on ? 10000 : 60000;
        const nx = on ? j.now : null;
        if (nx && (!cur || cur.id !== nx.id)) until = Date.now() + Math.min(60, nx.ttlSec || 45) * 1000; // its time runs from when this screen first saw it
        cur = nx;
      } catch (e) { cur = null; }
      setTimeout(poll, every);
    }
    setInterval(() => {
      const text = lineFor(cur && Date.now() < until ? cur : null, false, blocked(onScreen));
      if (line.textContent !== text) line.textContent = text;
      line.hidden = !text;
      if (text && cur.id !== last) { last = cur.id; line.classList.remove('aside-new'); void line.offsetWidth; line.classList.add('aside-new'); }
    }, 1000);
    setTimeout(poll, 2500);
  }

  return { BLOCKERS, blocked, lineFor, hhmm, refresh: () => list(true) };
})();
if (typeof module !== 'undefined') module.exports = Asides;
