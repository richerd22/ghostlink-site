'use strict';
// MY DASH (DECISIONS #170). a club, Nov 28 (Richard): "it's a maze and challenge to find anything" / "Allow designing
// custom dash and walk them thru it, make it super easy". Three parts, all on this phone only:
//  - PIN on every GO TO result: the pins are a MY DASH chip row at the top of NOW, and one scrollable line in the
//    DECKS bar when the decks are FIT (the corner window), "+N" for the ones that don't fit (it opens NOW).
//    A tap goes there (GO TO's jump + flash); ● RECORD and SEND A CREW CALL open their sheets directly.
//  - NOW → MINE: a role of your own (app.js ROLES.mine) with action blocks: ● RECORD / ● REC 12:03 · STOP (RecNight),
//    SEND A CREW CALL (the real form, moved into the block), VENUE + CHANGE, HARD STOP linked or not.
//  - COPY LINK TO THIS LAYOUT carries the pins and MINE (?dash=), so the corner window gets the same dash.
// Saved as localStorage myDash = [[label, target], ...]. Targets: "rec", "crew", "go:<hash>" (a GO TO entry),
// "el:<view>|<label>|<where>" (a control GO TO found on the page). Uses app.js globals (S, $, goIndex, goAuto, goShown,
// goJump, goFlash, layout, saveLayout, role, setRole, editing, curView, showView, clock). Text nodes only.
const MyDash = (() => {
  const KEY = 'myDash', MAX = 24;

  // ---------- pure (node test: src/test/js/mydash.test.js) ----------
  /** A chip's words: the part before " · " (GO TO's own explainer), at most 22 characters. */
  function chipLabel(label) {
    const t = String(label || '').split(' · ')[0].replace(/\s+/g, ' ').trim();
    return t.length > 22 ? t.slice(0, 21) + '…' : t;
  }
  /** A label that changes with state ("GHOST SMELLS RIPS: OFF") is kept by its stem. */
  const stem = l => String(l || '').split(':')[0].replace(/\s+/g, ' ').trim();
  /** What a GO TO hit pins as: RECORD and crew calls open their sheets, the rest go where GO TO goes. */
  function targetOf(hit) {
    const l = String(hit.label || '');
    if (/^●\s*RECORD\b|^RECORD THIS SET\b|^● REC\b/i.test(l)) return 'rec';
    if (/^SEND A CREW CALL\b/i.test(l)) return 'crew';
    if (hit.to != null) return 'go:' + hit.to;
    return 'el:' + (hit.view || '') + '|' + stem(l) + '|' + (hit.where || '');
  }
  function clean(l) {
    return (Array.isArray(l) ? l : []).filter(x => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string' && x[0] && x[1])
      .map(x => [x[0].slice(0, 60), x[1].slice(0, 200)]).slice(0, MAX);
  }
  /** Pin (new ones go last; the same target is never twice) or unpin. */
  function toggle(list, label, target) {
    const l = clean(list);
    if (l.some(x => x[1] === target)) return l.filter(x => x[1] !== target);
    return l.concat([[label, target]]).slice(-MAX);
  }
  /** "+N": how many chips end past the line's right edge (rights = each chip's right edge, x = the line's). */
  function overflow(rights, x) { return rights.filter(r => r > x + 1).length; }
  /** The address COPY LINK gives, with ?dash= (pins + MINE's blocks) before the #. */
  function withDashUrl(url, pins, mine) {
    if (!pins.length && !mine) return url;
    const v = encodeURIComponent(JSON.stringify(mine ? { p: pins, m: mine } : { p: pins }));
    const i = url.indexOf('#'), base = i < 0 ? url : url.slice(0, i), hash = i < 0 ? '' : url.slice(i);
    return base + (base.includes('?') ? '&' : '?') + 'dash=' + v + hash;
  }
  function readDash(param) {
    try { const j = JSON.parse(param); return { p: clean(j.p), m: Array.isArray(j.m) ? j.m.filter(b => typeof b === 'string').slice(0, 40) : null }; } catch (e) { return null; }
  }
  const pure = { chipLabel, targetOf, toggle, overflow, withDashUrl, readDash, clean };
  if (typeof document === 'undefined') return pure;

  // ---------- on the page ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let pins = [];
  try { pins = clean(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { pins = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pins)); } catch (e) {} render(); };

  // A layout link with ?dash= (from COPY LINK TO THIS LAYOUT): taken once per link, so later pins here aren't undone.
  (() => {
    const q = new URLSearchParams(location.search).get('dash');
    if (!q) return;
    let seen = null; try { seen = localStorage.getItem('myDashFrom'); } catch (e) {}
    if (seen === q) return;
    const d = readDash(q);
    if (!d) return;
    pins = d.p;
    try { localStorage.setItem(KEY, JSON.stringify(pins)); localStorage.setItem('myDashFrom', q); } catch (e) {}
    if (d.m && typeof saveLayout === 'function') saveLayout('mine', d.m.filter(b => BLOCKS[b]));
  })();

  const css = el('style');
  css.textContent = `
    .mydash { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin: 0 0 8px; }
    .mydash > small { color: var(--grey); font-size: 11px; letter-spacing: .12em; margin-right: 2px; }
    .md-chip { font: inherit; font-size: 12px; letter-spacing: .06em; padding: 5px 9px; margin: 0; min-height: 0; background: none;
      color: var(--fg); border: 1px solid var(--line); cursor: pointer; white-space: nowrap; }
    .md-chip.rec { color: var(--air, #c22); border-color: var(--air, #c22); }
    .md-chip .md-x { color: var(--grey); margin-left: 6px; }
    .mydash .md-empty { color: var(--grey); font-size: 12px; flex: 1 1 12em; min-width: 0; white-space: normal; overflow-wrap: anywhere; }
    .md-line { display: none; flex: 1 1 auto; min-width: 0; align-items: center; gap: 4px; margin-right: auto; }
    body.fit-decks .md-line:not([hidden]) { display: flex; }
    .md-line .md-scroll { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; min-width: 0; }
    .md-line .md-scroll::-webkit-scrollbar { display: none; }
    .md-line .md-chip { font-size: 11px; padding: 2px 7px; }
    .md-line .md-more { flex: none; color: var(--grey); font-size: 11px; padding: 2px 6px; border: 1px solid var(--line); background: none; margin: 0; min-height: 0; cursor: pointer; }
    body.fit-decks .deckbar:has(.md-line:not([hidden])) #deckPreset { display: none; }
    .go-list li { display: flex; align-items: stretch; }
    .go-list li > a { flex: 1 1 auto; min-width: 0; }
    .go-list .go-pin { flex: none; font: inherit; font-size: 11px; letter-spacing: .08em; margin: 0; min-height: 0; padding: 0 10px;
      background: var(--bg); color: var(--grey); border: 0; border-top: 1px solid var(--line); border-left: 1px solid var(--line); cursor: pointer; }
    .go-list .go-pin.on { color: var(--fg); }
    .md-act { font: inherit; font-size: 20px; font-weight: 600; letter-spacing: .06em; margin: 4px 0 2px; padding: 8px 14px; min-height: 44px;
      background: none; color: var(--air, #c22); border: 1px solid var(--air, #c22); cursor: pointer; }
    .md-act.on { background: var(--air, #c22); color: var(--bg); }
    .md-crew .crew-send { margin: 0; }
    .md-crew #crewSend { margin: 0; }
    .md-offer { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; border: 1px solid var(--fg); padding: 8px 10px; margin: 0 0 8px; }
    .md-offer span { flex: 1 1 200px; font-size: 13px; }
    .md-offer button { margin: 0; font-size: 12px; padding: 5px 10px; min-height: 0; }
    .tour.build { z-index: 61; } /* BUILD MY DASH step 3: over GO TO's list */
    @media (max-height: 560px) { /* the corner window: a slim card at the bottom, the control it points at stays in sight */
      .tour.build { padding: 6px 10px; gap: 2px; bottom: 4px; left: 6px; right: 6px; }
      .tour.build b { font-size: 13px; } .tour.build p { font-size: 12px; line-height: 1.3; margin: 0 0 2px; }
      .tour.build button { padding: 3px 10px; font-size: 12px; min-height: 0; } }
    @media (max-height: 560px) and (min-width: 420px) { .mydash { margin: 0 0 4px; gap: 4px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
      .mydash::-webkit-scrollbar { display: none; } .mydash > * { flex: none; } .mydash .md-chip { font-size: 11px; padding: 2px 7px; } .md-act { font-size: 16px; min-height: 34px; padding: 4px 10px; } }`;
  document.head.appendChild(css);

  // MY DASH row (top of NOW, under the roles) and the DECKS bar line.
  const row = el('div', 'mydash'); row.id = 'myDashNow'; row.hidden = true;
  const roles = $('roles');
  if (roles) roles.insertAdjacentElement('afterend', row);
  const line = el('div', 'md-line'); line.id = 'myDashDecks'; line.hidden = true;
  const scroll = el('div', 'md-scroll');
  const more = el('button', 'md-more'); more.type = 'button'; more.hidden = true; more.title = 'All of MY DASH (NOW)';
  more.addEventListener('click', () => { location.hash = '#now'; });
  line.append(scroll, more);
  const bar = document.querySelector('#decks .deckbar');
  if (bar) bar.insertBefore(line, bar.firstChild);

  function chip(p, small) {
    const b = el('button', 'md-chip' + (p[1] === 'rec' ? ' rec' : '')); b.type = 'button';
    b.textContent = chipLabel(p[0]);
    b.title = p[0];
    b.addEventListener('click', ev => {
      if (ev.target.closest('.md-x')) { pins = toggle(pins, p[0], p[1]); save(); return; }
      open(p[1]);
    });
    if (!small && typeof editing !== 'undefined' && editing) { const x = el('span', 'md-x', '×'); x.setAttribute('aria-label', 'Unpin'); b.append(x); }
    return b;
  }
  let rowSig = '', shownRole = null;
  function render() {
    const mine = typeof role !== 'undefined' && role === 'mine';
    if (roles && typeof role !== 'undefined' && role !== shownRole) { // the strip scrolls on a phone: keep the picked role in sight
      shownRole = role;
      const on = roles.querySelector('[data-role="' + role + '"]');
      if (on) roles.scrollLeft = Math.max(0, on.offsetLeft - roles.offsetLeft - roles.clientWidth / 2 + on.offsetWidth / 2);
    }
    const sig = JSON.stringify(pins) + mine + (typeof editing !== 'undefined' && editing);
    if (sig !== rowSig) {
      rowSig = sig;
      const kids = [el('small', null, 'MY DASH')];
      pins.forEach(p => kids.push(chip(p, false)));
      if (!pins.length) kids.push(el('span', 'md-empty', 'Empty. Find anything with GO TO (top of STATUS), then tap PIN.'));
      row.replaceChildren(...kids);
      row.hidden = !pins.length && !mine;
      scroll.replaceChildren(...pins.map(p => chip(p, true)));
      line.hidden = !pins.length;
    }
    fitMore();
  }
  function fitMore() {
    if (line.hidden || !document.body.classList.contains('fit-decks')) { more.hidden = true; return; }
    const r = scroll.getBoundingClientRect();
    const n = overflow([...scroll.children].map(c => c.getBoundingClientRect().right - scroll.scrollLeft), r.right);
    more.hidden = !n;
    if (n) more.textContent = '+' + n;
  }
  addEventListener('resize', () => fitMore());
  setInterval(() => { if (!$('decks').hidden) fitMore(); }, 2000); // FIT switches on / off with the window and LAYOUT

  /** Go to a pin. */
  function open(t) {
    if (t === 'rec') {
      const a = S.status && S.status.audio;
      if (a && a.card && typeof RecNight !== 'undefined' && RecNight.sheet) RecNight.sheet();
      else location.hash = '#network/sound';
      return;
    }
    if (t === 'crew') { openCrew(); return; }
    if (t.startsWith('go:')) {
      const h = '#' + t.slice(3);
      if (location.hash === h) showView(); else location.hash = h;
      return;
    }
    if (t.startsWith('el:')) {
      const [view, lab, where] = t.slice(3).split('|');
      goIndex();
      const x = goAuto.find(a => a.view === view && stem(a.label) === lab && a.where === where)
        || goAuto.find(a => a.view === view && stem(a.label) === lab);
      if (x) goJump(x); else location.hash = '#' + view;
    }
  }
  /** SEND A CREW CALL: NOW, the form open, the text box ready (in MINE's block when it's there). */
  function openCrew() {
    if (curView() !== 'now') location.hash = '#now';
    setTimeout(() => {
      const d = crewBox.querySelector('details.crew-send');
      if (!d) return;
      d.open = true;
      d.scrollIntoView({ block: 'start' });
      goFlash(d.querySelector('summary') || d);
    }, 150);
  }

  // PIN on GO TO's results (app.js goFilter draws them; this marks the pinned ones and handles the tap).
  function marks(list) {
    list.querySelectorAll('.go-pin').forEach(b => {
      const h = goShown[+b.dataset.pin];
      if (!h) return;
      const x = h.i != null ? goAuto[h.i] : null;
      const t = targetOf({ label: h.label, to: h.to, view: x && x.view, where: h.where });
      const on = pins.some(p => p[1] === t);
      b.classList.toggle('on', on);
      b.textContent = on ? 'PINNED' : 'PIN';
      b.setAttribute('aria-pressed', String(on));
    });
  }
  const goList = $('goList');
  if (goList) {
    goList.addEventListener('mousedown', e => { if (e.target.closest('.go-pin')) e.preventDefault(); }); // keep GO TO open
    goList.addEventListener('click', e => {
      const b = e.target.closest('.go-pin');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const h = goShown[+b.dataset.pin];
      if (!h) return;
      const x = h.i != null ? goAuto[h.i] : null;
      pins = toggle(pins, h.label, targetOf({ label: h.label, to: h.to, view: x && x.view, where: h.where }));
      save();
      marks(goList);
      const q = $('goQ'); if (q) q.focus();
    });
  }

  // ---------- MINE's action blocks (app.js BLOCKS rec / crewcall / venue / hslink; frameNow calls now(q)) ----------
  const crewBox = $('crewSend');
  const crewHome = document.createComment('crewSend');
  if (crewBox) crewBox.parentNode.insertBefore(crewHome, crewBox);
  const hms = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
  const txt = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  function now(q) {
    const s = S.status;
    const m = q('.n-crewcall');
    if (crewBox) {
      if (m && crewBox.parentNode !== m) { m.appendChild(crewBox); const d = crewBox.querySelector('details.crew-send'); if (d && !d.dataset.mdOpened) { d.dataset.mdOpened = '1'; d.open = true; } }
      else if (!m && crewHome.parentNode && crewBox.parentNode !== crewHome.parentNode) crewHome.after(crewBox);
    }
    const rb = q('.n-rec');
    if (rb && s) {
      const a = s.audio || {}, r = a.recording;
      const t = r ? '● REC ' + hms((Date.now() - (S.skew || 0) - r.since) / 1000) + ' · STOP' : a.recordOn ? '● RECORD IS ARMED' : '● RECORD';
      txt(rb, t);
      rb.classList.toggle('on', !!r);
      // #176: the level in plain words beside it (the meter's own rules: a peak at the top = TOO HOT)
      const lv = S.audioLv, pk = lv ? Math.max(lv.pl, lv.pr) : null, rms = lv ? Math.max(lv.rl, lv.rr) : null;
      const level = !lv || !a.card ? '' : lv.warn === 'hot' || pk > -1 ? 'TOO HOT · ' : lv.warn === 'quiet' ? 'TOO QUIET · ' : rms <= -60 ? 'NO SOUND YET · ' : 'LEVEL OK · ';
      txt(q('.n-rec-s'), !a.card ? 'No sound card in the box: plug one into the mixer\'s REC OUT (tap for SOUND IN).'
        : level + (r ? (r.clips ? 'CLIPPED ' + Number(r.clips).toLocaleString('en-US') + '× · ' : '') + (r.dj ? String(r.dj).toUpperCase() + ' · ' : '') + 'tap for who started it, STOP' : 'This set, the next sets or all night.'));
      q('.n-rec-s').classList.toggle('warn', /^TOO/.test(level));
      // MINE always shows it (it says how to get a card); DJ / SOUND only once a card is in
      const cell = rb.closest('.cell');
      if (cell) cell.hidden = !a.card && typeof role !== 'undefined' && role !== 'mine';
    }
    if (q('.n-venue') && s) {
      const v = s.venue;
      txt(q('.n-venue'), v && v.name ? v.name : 'NO VENUE SET');
      txt(q('.n-venue-s'), v && v.name ? (s.home ? 'home' : 'tonight') : 'Pick one: CHANGE');
    }
    if (q('.n-hs') && s) {
      txt(q('.n-hs'), s.hardstopAt ? 'LINKED' : 'NOT LINKED');
      txt(q('.n-hs-s'), s.hardstopAt ? 'heard from it at ' + clock(s.hardstopAt)
        : 'In the HARD STOP app, on the same Wi-Fi as this box: GHOST LINK. Panels: STATUS → HARD STOP HUB.');
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-md]');
    if (!b) return;
    if (b.dataset.md === 'rec') open('rec');
  });

  // EDIT / role changes redraw the row (× on chips while editing); the first EDIT offers BUILD MY DASH once.
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-role],[data-edit],[data-done],[data-reset],[data-toggle],[data-up]')) return;
    setTimeout(render, 0);
    if (!e.target.closest('[data-edit]') || typeof editing === 'undefined' || !editing) return;
    let offered = true; try { offered = localStorage.getItem('myDashOffered') === '1'; } catch (x) {}
    if (offered) return;
    try { localStorage.setItem('myDashOffered', '1'); } catch (x) {}
    const ed = $('nowEdit');
    const o = el('div', 'md-offer');
    const go = el('button', null, 'SHOW ME'); go.type = 'button';
    const no = el('button', 'ghostbtn', 'NO THANKS'); no.type = 'button';
    o.append(el('span', null, 'Make NOW your own? BUILD MY DASH: 5 short steps (HELP has it any time).'), go, no);
    go.addEventListener('click', ev => { ev.stopPropagation(); o.remove(); if (typeof Tour !== 'undefined' && Tour.build) Tour.build(); });
    no.addEventListener('click', ev => { ev.stopPropagation(); o.remove(); });
    setTimeout(() => ed.prepend(o), 0);
  });
  addEventListener('hashchange', () => setTimeout(render, 0));
  render();

  const withDash = url => withDashUrl(url, pins, (() => { try { return JSON.parse(localStorage.getItem('layout:mine')); } catch (e) { return null; } })());
  return Object.assign({ now, marks, render, open, withDash, pins: () => pins.slice() }, pure);
})();
if (typeof module !== 'undefined') module.exports = MyDash;
