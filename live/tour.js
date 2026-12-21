'use strict';
// First-open tour: four short cards, once per phone. SKIP or DONE and it never shows again (HELP → SHOW THE TOUR
// brings it back). Not shown on view-only watch links, crowd/role links, or when ?notour is in the address.
// #170 BUILD MY DASH: a second list of steps (HELP → BUILD MY DASH, and offered once on the first EDIT, mydash.js):
// MINE → EDIT → GO TO + PIN → LAYOUT → COPY LINK. Each step can set the page up (go) and flash a control
// (target, with GO TO's own flash, which always clears).
const Tour = (() => {
  const STEPS = [
    { view: 'decks', title: 'EVERY DECK, LIVE', text: 'Track, key, BPM, time left and the waveform on every player. Red = on air. LAYOUT (top right) makes it yours: giant waveforms, all waveforms stacked, decks side by side.' },
    { view: 'now', title: 'NOW', text: "What the room is hearing. Pick your job at the top (DJ, photo, lights, manager) and it shows what you need: next drop, set times, what's up next." },
    { view: 'played', title: 'PLAYED', text: 'Every track tonight with the time and who played it. Set the DJ here. COPY SETLIST when the night is done.' },
    { view: 'status', title: 'STATUS', text: "If anything's wrong, it says what and how to fix it, in plain words. Settings are behind the password, so nobody changes things by accident." },
  ];
  const editOn = () => { editing = true; $('nowEdit').hidden = false; renderEditor(); };
  const goAway = () => { if (typeof closeGoTo === 'function') { $('goQ').value = ''; goFilter(); closeGoTo(); } };
  const BUILD = [
    { view: 'now', go: () => { goAway(); setRole('mine'); }, target: () => document.querySelector('[data-role="mine"]'),
      title: 'BUILD MY DASH · 1 MINE', text: 'MINE is a NOW of your own, on this phone. It starts with ● RECORD, SEND A CREW CALL, the track, the night, the venue and HARD STOP.' },
    { view: 'now', go: () => { setRole('mine'); editOn(); }, target: () => $('nowEdit'),
      title: '2 · EDIT', text: 'EDIT turns each block ON or OFF; UP moves it higher. Keep what you look for at a show, drop the rest. DONE when it looks right.' },
    { view: 'now', go: () => { editing = false; $('nowEdit').hidden = true; openGoTo(); $('goQ').value = 'record'; goIndex(); goFilter(); },
      target: () => document.querySelector('#goList .go-pin'),
      title: '3 · GO TO + PIN', text: 'GO (or / on a keyboard, or STATUS → GO TO) finds any setting by name. PIN puts it in MY DASH: a row at the top of NOW, and a line over the decks in a small window.' },
    { view: 'decks', go: () => { goAway(); if (!$('layoutPanel').hidden) $('layoutBtn').click(); }, target: () => $('layoutBtn'),
      title: '4 · LAYOUT', text: 'DECKS → LAYOUT shapes the decks for this screen. STACKED fits the small window beside Resolume; your pins ride along in the bar up top.' },
    { view: 'decks', go: () => { if ($('layoutPanel').hidden) $('layoutBtn').click(); }, target: () => $('layoutLink'),
      title: '5 · THE CORNER WINDOW', text: "COPY LINK TO THIS LAYOUT copies an address with this layout, your pins and MINE in it. Open it in the corner window's browser and it looks just like this." },
  ];
  let i = 0, list = STEPS;
  const box = $('tour');
  function show() {
    const s = list[i];
    if (location.hash.slice(1).split('/')[0] !== s.view) location.hash = s.view;
    $('tourStep').textContent = (i + 1) + ' / ' + list.length;
    $('tourTitle').textContent = s.title;
    $('tourText').textContent = s.text;
    $('tourNext').textContent = i === list.length - 1 ? 'DONE' : 'NEXT';
    $('tourDemo').hidden = list !== STEPS || i !== list.length - 1;
    box.classList.toggle('build', list === BUILD);
    box.hidden = false;
    // after the tab has switched (showView runs on hashchange)
    setTimeout(() => {
      try { if (s.go) s.go(); } catch (e) { console.warn('tour', e); }
      setTimeout(() => { const t = s.target && s.target(); if (t) { t.scrollIntoView({ block: list === BUILD ? 'start' : 'nearest' }); goFlash(t); } }, 160);
    }, 60);
  }
  function done() {
    box.hidden = true;
    if (list === BUILD) { goAway(); box.classList.remove('build'); return; } // stays where it ends (the decks)
    try { localStorage.setItem('toured', '1'); } catch (e) {}
    location.hash = 'decks';
  }
  function start() { list = STEPS; i = 0; show(); }
  function build() { list = BUILD; i = 0; show(); }
  $('tourNext').addEventListener('click', () => { if (++i >= list.length) done(); else show(); });
  $('tourSkip').addEventListener('click', done);
  $('tourDemo').addEventListener('click', () => { done(); Demo.start(); });
  document.querySelectorAll('[data-tour]').forEach(b => b.addEventListener('click', start));
  document.querySelectorAll('[data-build-dash]').forEach(b => b.addEventListener('click', build));
  const q = new URLSearchParams(location.search);
  let tries = 0; const st0 = () => tries++ === 0;
  let seen = true;
  try { seen = localStorage.getItem('toured') === '1'; } catch (e) { /* no storage: don't nag */ }
  const viewOnly = document.body.classList.contains('remote') || location.hostname.endsWith('trycloudflare.com');
  if (!seen && !viewOnly && !q.has('notour') && !q.has('embed') && !q.has('role') && !q.has('layout') && !location.hash) (function later() { // #259: never over the main view while music plays (a phone opened mid-night): it waits for a quiet moment
    setTimeout(() => {
      if (document.body.classList.contains('firstrun-on')) return;
      const st = typeof S !== 'undefined' && S.status;
      if (!st || (st.music && st.music.on)) return later();
      if (typeof Roles197 !== 'undefined' && Roles197.pick) Roles197.pick(start); else start();
    }, st0() ? 600 : 3000);
  })(); // #136: never over FIRST RUN; #197: WHO ARE YOU TONIGHT? instead (JUST THE DECKS skips; this tour stays in HELP)
  return { start, build, BUILD };
})();
