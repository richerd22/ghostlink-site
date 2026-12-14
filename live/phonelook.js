'use strict';
/*
 * THIS PHONE: CLOCK AND DECK COLOURS (DECISIONS #209). Two small per-phone choices other DJ screens have:
 *   - CLOCK: 24 H (as always) or 12 H (11:14 PM). The format itself is app.js's (glClock12 / clock()), so every time
 *     the dashboard writes with clock() follows it; this file only offers the buttons.
 *   - DECK COLOURS: OFF (as always) or ON: each deck's number in its own colour on DECKS, STACKED and MIX VIEW, so
 *     deck 2 is the pink one at a glance. Tap a deck to pick its colour. Never red or amber (ON AIR and warnings keep
 *     those); each colour has a darker ink for the light themes. Checked in mixview.test.js against every theme.
 * Lives in HELP → DISPLAY and ALL SETTINGS → THIS PHONE. Saved on this phone only. Own file: without it, as before.
 */
const PhoneLook = (() => {
  // id, name, on a dark ground, on a light ground
  const COLOURS = [
    ['blue', 'BLUE', '#4f9cff', '#1f5fbf'],
    ['pink', 'PINK', '#ff6fcf', '#a8287f'],
    ['green', 'GREEN', '#5fd068', '#22702b'],
    ['violet', 'VIOLET', '#a993ff', '#5a34b8'],
    ['teal', 'TEAL', '#2ec4b6', '#0f6b62'],
    ['cyan', 'CYAN', '#3fd0ff', '#09607f'],
    ['white', 'WHITE', '#e8e8e8', '#333333'],
  ];
  const IDS = COLOURS.map(c => c[0]);
  const DEFAULT = { on: false, decks: ['blue', 'pink', 'green', 'violet', 'teal', 'white'] };

  /** Anything stored becomes a valid choice. Pure. */
  function clean(v) {
    const o = { on: false, decks: DEFAULT.decks.slice() };
    if (!v || typeof v !== 'object') return o;
    o.on = v.on === true;
    if (Array.isArray(v.decks)) for (let i = 0; i < 6; i++) if (IDS.includes(v.decks[i])) o.decks[i] = v.decks[i];
    return o;
  }
  const colour = id => COLOURS.find(c => c[0] === id) || COLOURS[0];
  /** The page's rules for these choices ('' when OFF). Pure. */
  function css(look) {
    if (!look || !look.on) return '';
    const out = [];
    look.decks.forEach((id, i) => {
      const n = i + 1, c = colour(id);
      const sel = pre => [pre + ' #decks .deck[data-player="' + n + '"] .top .num', pre + ' #stack .srow[data-player="' + n + '"] > b', pre + ' .mixv .mv-deck[data-player="' + n + '"] .mv-n'].join(', ');
      out.push(sel(':root') + ' { color: ' + c[2] + '; }');
      out.push(sel(':root[data-light]') + ', ' + sel(':root[data-theme="day"]') + ' { color: ' + c[3] + '; }');
    });
    return out.join('\n');
  }

  const pure = { COLOURS, IDS, DEFAULT, clean, css };
  if (typeof document === 'undefined') return pure;

  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let look = clean(null);
  try { look = clean(JSON.parse(ls('deckColours') || 'null')); } catch (e) {}
  const style = el('style'); style.id = 'phoneLookCss';
  document.head.appendChild(style);
  function paint() { style.textContent = css(look); }
  function save() { ls('deckColours', JSON.stringify(look)); paint(); render(); }

  const get = () => clean(look);
  function setOn(on) { look.on = !!on; save(); }
  function setDeck(n, id) { if (n >= 1 && n <= 6 && IDS.includes(id)) { look.decks[n - 1] = id; save(); } }
  function next(n) { setDeck(n, IDS[(IDS.indexOf(look.decks[n - 1]) + 1) % IDS.length]); }
  const clock12 = () => typeof glClock12 === 'function' && glClock12();
  function setClock(twelve) { if (typeof glClock12 === 'function') glClock12(!!twelve); render(); }

  /** Deck 1 to 4 as buttons in their colours (tap: the next colour). For HELP → DISPLAY and ALL SETTINGS. */
  function swatches(host, r) {
    const fresh = !r;
    if (fresh) r = el('div', 'buttons pl-decks'); else r.textContent = '';
    for (let n = 1; n <= 4; n++) {
      const c = colour(look.decks[n - 1]);
      const b = el('button', 'pl-deck'); b.type = 'button';
      const num = el('b', null, String(n)); num.style.color = c[2];
      b.append(num, document.createTextNode(' ' + c[1]));
      b.title = 'Deck ' + n + ': tap for the next colour';
      b.addEventListener('click', () => { next(n); swatches(host, r); });
      r.append(b);
    }
    if (fresh) host.append(r);
  }

  function pick(label, list, now, fn) {
    const r = el('div', 'pl-row');
    r.append(el('small', null, label));
    const bs = el('div', 'buttons');
    for (const [v, name] of list) {
      const b = el('button', v === now ? 'on' : '', name); b.type = 'button';
      b.setAttribute('aria-pressed', String(v === now));
      b.addEventListener('click', () => fn(v));
      bs.append(b);
    }
    r.append(bs);
    return r;
  }

  const host = document.getElementById('phoneLook');
  function render() {
    if (!host) return;
    host.textContent = '';
    host.append(pick('CLOCK', [['24', '24 H · 23:14'], ['12', '12 H · 11:14 PM']], clock12() ? '12' : '24', v => setClock(v === '12')));
    host.append(pick('DECK COLOURS (THE DECK NUMBERS)', [['off', 'OFF'], ['on', 'ON']], look.on ? 'on' : 'off', v => setOn(v === 'on')));
    if (look.on) swatches(host);
  }
  const st = el('style');
  st.textContent = '#phoneLook .pl-row { margin: 10px 0 4px; } #phoneLook .pl-row small { display: block; color: var(--grey); letter-spacing: .1em; font-size: 11px; margin-bottom: 4px; }'
    + ' .pl-deck b { font-size: 1.15em; } .pl-decks { margin-top: 4px; }';
  document.head.appendChild(st);
  try { paint(); render(); } catch (e) { /* as before */ }

  return Object.assign({}, pure, { get, setOn, setDeck, next, swatches, setClock, clock12, refresh: render });
})();
if (typeof module !== 'undefined') module.exports = PhoneLook;
