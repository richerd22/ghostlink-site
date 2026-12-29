'use strict';
/*
 * MIX VIEW (DECISIONS #209, Dec 13; Richard: "other views ... what other products have there too"). rekordbox's 2-deck
 * waveform and the CDJ's phase meter, for the corner window beside Resolume and a phone:
 *   - the deck on air and the next deck, their scrolling waveforms one above the other at the SAME real-time scale
 *     (each drawn at its own pitch), playheads lined up in the middle: beats that line up, line up on screen;
 *   - a PHASE meter: which beat of the bar each deck is on, and how far apart their beats are right now
 *     (IN PHASE within 4 % of a beat, the same CLEAN as TRANSITIONS; SLIGHTLY OFF to 12 %; then OFF THE BEAT),
 *     and whether the bars line up too (ON THE ONE);
 *   - BPM, pitch and key side by side, with the match at a glance (same tempo ✓, key fits ✓ / ✕).
 * Read-only: it only reads what the dashboard already has (S.decks, S.waves, S.grids, S.structs). It never sends
 * anything to a player.
 *
 * DECKS → MIX (the button beside LAYOUT) shows it; LAYOUT → MIX VIEW: OFF / ON / AUTO (AUTO = by itself while two
 * decks play). A link can ask for it: ?mix=1 or ?mix=auto (this window only), #decks/mix. Saved per phone.
 * #212 (Richard Dec 13: "sure ya but also have an option to turn that off. make sure it looks good"): AUTO is the
 * default in the corner window (STACKED, wider than tall, under 900 x 600: defaultFor); phones held upright and big
 * screens stay OFF until chosen. AUTO shows 1 s after two decks play and stays 4 s after (no flicker). Tapping MIX
 * while AUTO shows it hides it until the next mix; tapping while hidden shows it until the end of the next mix. AUTO
 * never squeezes it under an alert, DEAD AIR or a crew call: with too little room left the stacked decks stay.
 * Own file, loaded after app.js: if it is missing or throws, DECKS is exactly as before.
 */
const MixView = (() => {
  const CLEAN = 0.04, FLAM = 0.12;  // share of a beat, as TRANSITIONS rates a blend (#74)
  const MODES = ['off', 'on', 'auto'];
  const ENTER_MS = 1000, HOLD_MS = 4000; // #212 AUTO: two decks playing for 1 s brings it in, it stays 4 s after
  const ROOM_IN = 120, ROOM_OUT = 100;   // #212 px it needs under the alerts (in / to stay)

  // ---------- pure (tested in src/test/js/mixview.test.js) ----------

  const isLoud = d => !!(d && d.load === 'LOADED' && d.onAir && d.playing);

  /** Remember when each deck's track was loaded and first heard. since: player → { k, at, loudAt }. */
  function note(since, decks, now) {
    for (const d of decks) {
      if (!d || d.load !== 'LOADED') { if (d) delete since[d.player]; continue; }
      let s = since[d.player];
      if (!s || s.k !== d.trackKey) s = since[d.player] = { k: d.trackKey, at: now, loudAt: 0 };
      if (isLoud(d) && !s.loudAt) s.loudAt = now;
    }
    return since;
  }

  /**
   * Which two decks: A on top = the deck on air (with two out loud, the one heard first: the track going out),
   * B under it = the other one out loud, else the next one: playing (in the headphones), else cued, else the newest
   * load, never a track that has already been out loud. Nothing out loud: the MASTER deck leads. → { a, b, mixing }
   */
  function pair(decks, since) {
    const ok = decks.filter(d => d && d.load === 'LOADED');
    const s = p => since[p] || { at: 0, loudAt: 0 };
    const loud = ok.filter(isLoud).sort((x, y) => (s(x.player).loudAt - s(y.player).loudAt) || (y.master ? 1 : 0) - (x.master ? 1 : 0) || x.player - y.player);
    let a = loud[0] || ok.find(d => d.master) || ok[0] || null;
    if (!a) return { a: null, b: null, mixing: false, both: false };
    // #251: the BOX player (deck 9) playing beside a live deck is not a DJ mix: both shown ON AIR, never MIXING
    if (loud.length >= 2) return { a, b: loud[1], mixing: loud.filter(d => +d.player !== 9).length >= 2, both: true };
    const rest = ok.filter(d => d !== a);
    const fresh = rest.filter(d => !s(d.player).loudAt);
    const rank = d => (d.playing ? 2 : 0) + (d.info && d.info.cued ? 1 : 0);
    const pick = list => list.slice().sort((x, y) => rank(y) - rank(x) || s(y.player).at - s(x.player).at || x.player - y.player)[0] || null;
    const b = pick(fresh) || pick(rest);
    return { a, b, mixing: false, both: !!(b && a.playing && b.playing) };
  }

  /**
   * Where a deck is in its beat and bar, from the beats around the playhead: list = [{ ms, kind }] in order (kind 0
   * beat, 1 bar, 2 new section). → { frac 0-1 through the beat, inBar 0-3, bar 0-4 through the bar } or null.
   */
  function phaseFrom(list, pos) {
    if (!list || list.length < 2) return null;
    let i = -1;
    for (let k = 0; k < list.length; k++) { if (list[k].ms <= pos) i = k; else break; }
    if (i < 0 || i >= list.length - 1) return null;
    const t0 = list[i].ms, t1 = list[i + 1].ms;
    if (!(t1 > t0)) return null;
    const frac = Math.max(0, Math.min(0.999, (pos - t0) / (t1 - t0)));
    let since = -1;
    for (let k = i; k >= 0 && i - k < 8; k--) if (list[k].kind >= 1) { since = i - k; break; }
    if (since < 0) return { frac, inBar: null, bar: null };
    const inBar = since % 4;
    return { frac, inBar, bar: inBar + frac };
  }

  const wrap = (x, span) => { let v = ((x % span) + span) % span; if (v >= span / 2) v -= span; return v; };

  /**
   * B against A. beat: how far B's beat is from A's, in beats (-0.5 to 0.5; + = B ahead). beats: whole beats B's bar
   * is off A's (0 = ON THE ONE). state: in (≤ 4 %), close (≤ 12 %), off. Null when either deck's beat isn't known.
   */
  function compare(pa, pb) {
    if (!pa || !pb) return null;
    const beat = wrap(pb.frac - pa.frac, 1);
    const ab = Math.abs(beat);
    const state = ab <= CLEAN ? 'in' : ab <= FLAM ? 'close' : 'off';
    let beats = null;
    if (pa.bar != null && pb.bar != null) beats = Math.round(wrap(pb.bar - pa.bar - beat, 4));
    if (beats === -0) beats = 0;
    return { beat, state, beats };
  }

  /** The words under the meter. both = both decks playing. */
  function say(cmp, both, a, b) {
    if (!b) return { text: 'NO NEXT DECK', tone: 'grey' };
    if (!both) return { text: !b.playing ? (b.info && b.info.cued ? 'NEXT IS CUED' : 'NEXT IS STOPPED') : 'ON AIR IS STOPPED', tone: 'grey' };
    if (!cmp) return { text: 'NO BEAT GRID', tone: 'grey' };
    const ms = a && a.effectiveBpm ? Math.round(Math.abs(cmp.beat) * 60000 / a.effectiveBpm) : null;
    if (cmp.state === 'in') return { text: cmp.beats === 0 || cmp.beats == null ? 'IN PHASE' : 'ON THE BEAT · NOT ON THE ONE', tone: cmp.beats === 0 || cmp.beats == null ? 'ok' : 'warn' };
    const way = cmp.beat > 0 ? 'AHEAD' : 'BEHIND';
    return { text: (cmp.state === 'close' ? 'SLIGHTLY ' : 'NEXT ') + way + (ms != null ? ' ' + ms + ' MS' : ''), tone: 'warn' };
  }

  /**
   * BPM, pitch and key side by side. tempo: same (within 0.05 BPM), or B's difference. pitchTo: the pitch on B that
   * would match A's tempo now. key: { a, b, ok } in Camelot (ok null = unknown). cam / fits: app.js's camelot / keysMix.
   */
  function match(a, b, cam, fits) {
    if (!a || !b) return null;
    const ea = +a.effectiveBpm || 0, eb = +b.effectiveBpm || 0;
    const diff = ea && eb ? eb - ea : null;
    const same = diff != null && Math.abs(diff) < 0.05;
    const pitchTo = ea && b.trackBpm > 0 ? (ea / b.trackBpm - 1) * 100 : null;
    const ka = cam ? cam(a.info && a.info.key) : null, kb = cam ? cam(b.info && b.info.key) : null;
    const ok = ka && kb && fits ? fits(ka, kb) : null;
    return { diff, same, pitchTo, key: ka && kb ? { a: ka, b: kb, ok } : null };
  }

  /** One line for the match, short enough for the corner window. */
  function matchText(m) {
    if (!m) return '';
    const out = [];
    if (m.diff != null) out.push(m.same ? 'BPM ✓' : 'NEXT ' + (m.diff > 0 ? '+' : '−') + Math.abs(m.diff).toFixed(1) + ' BPM'
      + (m.pitchTo != null && Math.abs(m.pitchTo) <= 50 ? ' (PITCH ' + (m.pitchTo >= 0 ? '+' : '−') + Math.abs(m.pitchTo).toFixed(2) + '% MATCHES)' : ''));
    if (m.key) out.push('KEY ' + (typeof KeyShow !== 'undefined' ? KeyShow.pair(m.key.a, m.key.b, m.key.a + '→' + m.key.b) : m.key.a + '→' + m.key.b) + (m.key.ok === true ? ' ✓' : m.key.ok === false ? ' ✕' : ''));
    return out.join(' · ');
  }

  /** Seconds of each track across its waveform, so both show the same stretch of real time (A's zoom in bars). */
  function windows(a, b, bars, windowS) {
    const rate = d => 1 + ((d && +d.pitch) || 0) / 100;
    const wa = windowS(a, bars), real = wa / Math.max(0.2, rate(a));
    return [wa, b ? real * Math.max(0.2, rate(b)) : wa];
  }

  /**
   * #214 PHRASES: where the deck is in rekordbox's phrases and how far the next one is, from the beat grid (whole
   * beats; the phrase starts are beat numbers) or, without a grid, from the BPM. → { kind (now), next, beats, bars,
   * chorus (bars to the next CHORUS / DROP, or null) } or null (no phrase analysis for this track).
   */
  function phraseAhead(d, st, grid, pos) {
    if (!d || !st || st.trackKey !== d.trackKey || !Array.isArray(st.phrases) || !st.phrases.length) return null;
    const ph = st.phrases;
    let i = -1;
    for (let k = 0; k < ph.length; k++) { if (ph[k].startMs <= pos) i = k; else break; }
    const nx = ph[i + 1];
    if (!nx) return { kind: i >= 0 ? ph[i].kind : null, next: null, beats: null, bars: null, chorus: null };
    const g = grid && grid.trackKey === d.trackKey && grid.beatMs && grid.beatMs.length ? grid.beatMs : null;
    const beatNow = g ? (() => { let lo = 0, hi = g.length; while (lo < hi) { const m = (lo + hi) >> 1; if (g[m] <= pos) lo = m + 1; else hi = m; } return lo; })() : 0;
    const beatMs = d.trackBpm > 0 ? 60000 / d.trackBpm : 500;
    // beatNow: 1-based beat at pos. #216: a phrase without a beat number (or a time) never makes NaN on the screen
    const beatsTo = p => g && Number.isFinite(p.startBeat) ? Math.max(0, p.startBeat - beatNow)
      : Number.isFinite(p.startMs) ? Math.max(0, Math.ceil((p.startMs - pos) / beatMs)) : null;
    const beats = beatsTo(nx);
    let chorus = null;
    for (let k = i + 1; k < ph.length; k++) if (/CHORUS/.test(ph[k].kind || '')) { const c = beatsTo(ph[k]); chorus = c == null ? null : Math.ceil(c / 4); break; }
    return { kind: i >= 0 ? ph[i].kind : null, next: nx.kind, beats, bars: beats == null ? null : Math.ceil(beats / 4), chorus };
  }

  /**
   * The words, as parts: ["A → CHORUS IN 8 BARS", "B → UP IN 4 BARS", "PHRASES LINE UP"]. both = both decks playing.
   * #218 level = how short (the 480-wide corner window cut the long line with "…"): 0 everything; 1 without the
   * "(CHORUS IN 12)" (the least useful part goes first); 2 "A UP IN 4 BARS · B CHORUS IN 8 BARS · LINE UP"; 3 "A UP IN 4
   * · B CHORUS IN 8 · LINE UP"; 4 "A UP 4 · B CHORUS 8 · LINE UP". Every level says the same thing (bars); a word is
   * never cut.
   */
  function phraseParts(pa, pb, both, level) {
    const lv = level | 0;
    const bars = n => n + (n === 1 ? ' BAR' : ' BARS');
    // #216: no bar count (a phrase with no start beat) says nothing about when, never "NOW" or NaN; 0 bars = NOW
    const when = (p, f) => p.bars ? f(p.bars) : p.bars === 0 ? ' NOW' : '';
    const one = (n, p) => {
      if (!p || !p.next) return '';
      if (lv >= 4) return n + ' ' + p.next + when(p, b => ' ' + b);
      if (lv >= 3) return n + ' ' + p.next + when(p, b => ' IN ' + b);
      if (lv >= 2) return n + ' ' + p.next + when(p, b => ' IN ' + bars(b));
      return n + ' → ' + p.next + when(p, b => ' IN ' + bars(b))
        + (lv < 1 && p.chorus && !/CHORUS/.test(p.next) ? ' (CHORUS IN ' + p.chorus + ')' : '');
    };
    const out = [one('A', pa), one('B', pb)].filter(Boolean);
    if (both && pa && pb && pa.beats != null && pb.beats != null) {
      const off = pb.beats - pa.beats, n = Math.abs(off), way = off > 0 ? 'LATER' : 'SOONER';
      if (lv >= 2) out.push(off === 0 ? 'LINE UP' : 'B ' + n + (lv >= 4 ? ' ' : n === 1 ? ' BEAT ' : ' BEATS ') + way);
      else out.push(off === 0 ? 'PHRASES LINE UP' : 'B\'S PHRASE ' + n + (n === 1 ? ' BEAT ' : ' BEATS ') + way);
    }
    return out;
  }
  /** The words as one line: "A → CHORUS IN 8 BARS · B → UP IN 4 BARS · PHRASES LINE UP". */
  const phraseText = (pa, pb, both, level) => phraseParts(pa, pb, both, level).join(' · ');
  const PHRASE_LEVELS = 5;
  /**
   * #218 the longest level that fits on one line (width(text) → px, room in px). None fits: the shortest, which the
   * page lets wrap between its parts only (two lines, whole words). prev = the level shown now: a longer one needs 24 px
   * to spare, so the words don't flip back and forth as a count goes from 9 to 10. → { level, text, wrap }
   */
  function phraseFit(pa, pb, both, width, room, prev) {
    let text = '';
    for (let l = 0; l < PHRASE_LEVELS; l++) {
      text = phraseText(pa, pb, both, l);
      if (!text || width(text) <= room - (prev != null && l < prev ? 24 : 0)) return { level: l, text, wrap: false };
    }
    return { level: PHRASE_LEVELS - 1, text, wrap: true };
  }

  /**
   * #212 the mode nobody chose: AUTO in the corner window (STACKED, wider than tall, smaller than 900 x 600), else OFF.
   * Why phones held upright stay OFF: there every deck is one short row and the phone is in a hand, not watched mid-mix;
   * the two big waveforms would push the other decks off a screen that is scrolled anyway. A phone can pick AUTO.
   */
  function defaultFor(w, h, dvMode) { return dvMode === 'stack' && w >= h && (w < 900 || h < 600) ? 'auto' : 'off'; }

  /**
   * #242 (Richard Dec 16, on AUTO hiding decks 3-4: "if they're not being used [hide]. if they're being used then show
   * em"): is a deck outside the mix pair in use? inUse = status.decksInUse (players loaded, played or on air in the last
   * 10 minutes, worked out on the box). Then AUTO stays on every deck. No list (an older box): false, as before. Pure.
   */
  function othersInUse(decks, pr, inUse) {
    if (!Array.isArray(inUse) || !inUse.length || !pr) return false;
    const mine = [pr.a && pr.a.player, pr.b && pr.b.player];
    return (decks || []).some(d => d && !mine.includes(d.player) && inUse.includes(d.player));
  }

  /** #212 AUTO's own state: a mix starts after ENTER_MS of two decks playing and ends HOLD_MS after. */
  const autoState = () => ({ bothAt: 0, lastBoth: 0, active: false, id: 0, snooze: -1, pin: false, pinSaw: false });
  /** One step (4 a second). both = two decks playing now. → show it? */
  function autoStep(st, now, both) {
    if (both) { if (!st.bothAt) st.bothAt = now; st.lastBoth = now; } else st.bothAt = 0;
    if (!st.active && both && now - st.bothAt >= ENTER_MS) { st.active = true; st.id++; }
    else if (st.active && !both && now - st.lastBoth >= HOLD_MS) { st.active = false; if (st.pinSaw) st.pin = false; }
    if (st.active && st.pin) st.pinSaw = true;
    return st.pin || (st.active && st.snooze !== st.id);
  }
  /** A tap on MIX in AUTO: showing → hidden until the next mix; hidden → shown until the end of the next mix. */
  function autoTap(st, showing) {
    if (showing) { st.pin = false; st.pinSaw = false; if (st.active) st.snooze = st.id; }
    else { st.pin = true; st.pinSaw = st.active; st.snooze = -1; }
    return st;
  }
  /**
   * #218 which MIX VIEW is in effect and why, in words (LAYOUT → MIX VIEW and ALL SETTINGS → THIS PHONE). how: 'link'
   * (?mix= on this window's link), 'saved' (picked on this phone), else this window's default.
   */
  function stateWords(mode, how, def) {
    const name = String(mode || 'off').toUpperCase();
    if (how === 'link') return 'NOW: ' + name + ' (FROM THIS WINDOW\'S LINK). A TAP HERE IS SAVED ON THIS PHONE.';
    if (how === 'saved') return 'NOW: ' + name + ' (YOUR PICK, SAVED ON THIS PHONE).';
    return 'NOW: ' + name + ' (THIS WINDOW\'S DEFAULT' + (def === 'auto' ? ': A SMALL WINDOW OR A PHONE TURNED SIDEWAYS' : '') + ').'
      + (def === 'auto' ? ' OFF: ONE TAP, SAVED ON THIS PHONE.' : '');
  }

  /** #212 the words for what a tap on MIX does now (the button's title and the line under LAYOUT). */
  function tapWords(mode, showing) {
    if (mode !== 'auto') return showing ? 'Tap: MIX VIEW off (back to every deck).' : 'Tap: MIX VIEW on.';
    return showing ? 'Tap: hide MIX VIEW until the next mix. AUTO stays on.' : 'Tap: show MIX VIEW now, until the end of the next mix. AUTO stays on.';
  }

  const pure = { CLEAN, FLAM, MODES, ENTER_MS, HOLD_MS, ROOM_IN, ROOM_OUT, isLoud, note, pair, phaseFrom, compare, say, match, matchText, windows, phraseAhead, phraseParts, phraseText, phraseFit, PHRASE_LEVELS, stateWords, defaultFor, autoState, autoStep, autoTap, tapWords, othersInUse };
  if (typeof document === 'undefined') return pure;

  // ---------- the page ----------
  const $ = id => document.getElementById(id);
  const sec = $('decks');
  if (!sec || typeof S === 'undefined' || typeof Waves === 'undefined') return Object.assign({}, pure, { showing: () => false });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };

  const q = new URLSearchParams(location.search).get('mix');
  const linkMode = q == null ? null : q === 'auto' ? 'auto' : ['0', 'off', 'no'].includes(q) ? 'off' : 'on';
  const dvMode = () => (typeof DV !== 'undefined' && DV && DV.mode) || 'tiles';
  const saved = () => (MODES.includes(ls('mixView')) ? ls('mixView') : null);
  let mode = linkMode || saved() || defaultFor(innerWidth, innerHeight, dvMode());
  const chosen = () => !!((linkMode && !tapped) || saved()); // nobody chose: the mode follows the window (defaultFor)
  const since = {};
  let shown = false, auto = autoState(), cur = { a: null, b: null, mixing: false, both: false }, raf = 0, roomy = true;

  // ---------- DOM ----------
  const CSS = [
    '#decks.mix-on #stack, #decks.mix-on #deckgrid { display: none !important; }',
    '.mixv { display: flex; flex-direction: column; gap: 3px; min-height: 0; }',
    '.mixv[hidden], .mixv [hidden] { display: none !important; }',
    '.mv-deck { display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; gap: 1px; }',
    '.mv-head { display: flex; align-items: baseline; gap: 7px; font-size: 13px; line-height: 18px; white-space: nowrap; min-width: 0; }',
    '.mv-n { font-size: 17px; flex: none; min-width: 1ch; }',
    '.mv-tags { display: flex; gap: 4px; flex: none; align-self: center; }',
    '.mv-tags i { font-style: normal; font-size: 10px; letter-spacing: .08em; padding: 0 4px; line-height: 15px; }',
    '.mv-air { background: var(--air); color: #000; } .mv-next { background: var(--fg); color: var(--bg); } .mv-m { box-shadow: inset 0 0 0 1px var(--fg); }',
    '.mv-t { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--grey); }',
    '.mv-f { flex: none; font-variant-numeric: tabular-nums; }',
    '.mv-w { display: block; width: 100%; flex: 1 1 0; min-height: 28px; max-height: 170px; background: #050505; cursor: zoom-in; }',
    '.mv-deck.air .mv-w { box-shadow: inset 3px 0 0 var(--air); }',
    '.mv-mid { display: flex; align-items: center; gap: 10px; flex: none; flex-wrap: wrap; row-gap: 2px; font-size: 12px; line-height: 16px; }',
    '.mv-ph { width: 150px; height: 22px; flex: none; }',
    '.mv-say { font-weight: 700; letter-spacing: .06em; white-space: nowrap; }',
    '.mv-say[data-tone="warn"] { color: var(--warn); } .mv-say[data-tone="grey"] { color: var(--grey); }',
    '.mv-match { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 auto; }',
    // #218 PHRASES: its own line, as short as needed to fit (phraseFit); if even the shortest doesn't, it wraps only
    // between its parts (the spaces inside a part don't break): two lines, never "…", never half a word
    '.mv-match.mv-phr { flex: 1 0 100%; white-space: nowrap; overflow: visible; text-overflow: clip; }',
    '.mv-match.mv-phr.mv-wrap { white-space: normal; }',
    '.mv-mode { font-size: 11px; color: var(--fg); letter-spacing: .04em; margin-top: 6px; font-weight: 600; }',
    // #212 in and out without a jump: the view (or the decks coming back) fades in over a quarter second
    '@keyframes mvFade { from { opacity: 0; } }',
    '.mixv.mv-in, #decks #stack.mv-in, #decks #deckgrid.mv-in { animation: mvFade .25s ease-out; }',
    '@media (prefers-reduced-motion: reduce) { .mixv.mv-in, #decks #stack.mv-in, #decks #deckgrid.mv-in { animation: none; } }',
    '.mv-none { flex: 1 1 0; display: flex; align-items: center; justify-content: center; color: var(--grey); font-size: 12px; border: 1px dashed var(--line); min-height: 28px; }',
    '@media (min-width: 700px) { .mv-head { font-size: 15px; line-height: 21px; } .mv-n { font-size: 20px; } .mv-mid { font-size: 14px; } .mv-ph { width: 220px; height: 26px; } }',
  ].join('\n');
  try { const st = el('style'); st.id = 'mixViewCss'; st.textContent = CSS; document.head.appendChild(st); } catch (e) { /* unstyled, still there */ }
  const root = el('div', 'mixv'); root.id = 'mixView'; root.hidden = true;
  root.setAttribute('aria-label', 'Mix view: the deck on air and the next deck');
  function deckBox(cls) {
    const box = el('div', 'mv-deck ' + cls);
    const head = el('div', 'mv-head');
    const n = el('b', 'mv-n'), tags = el('span', 'mv-tags'), t = el('span', 'mv-t'), f = el('span', 'mv-f');
    head.append(n, tags, t, f);
    const c = el('canvas', 'mv-w');
    box.append(head, c);
    return { box, head, n, tags, t, f, c, last: {} };
  }
  const A = deckBox('mv-a'), B = deckBox('mv-b');
  B.box.append(B.head); // B: waveform first, its line under it (the two waveforms touch)
  const mid = el('div', 'mv-mid');
  const meter = el('canvas', 'mv-ph'), sayEl = el('span', 'mv-say'), matchEl = el('span', 'mv-match'), phEl = el('span', 'mv-match mv-phr');
  meter.setAttribute('aria-hidden', 'true');
  sayEl.setAttribute('aria-live', 'polite');
  phEl.title = 'rekordbox phrases: what comes next on each deck, in bars';
  mid.append(meter, sayEl, matchEl, phEl);
  const none = el('div', 'mv-none', 'NO NEXT DECK: load a track on another player.');
  root.append(A.box, B.box, none, mid);
  const bar = sec.querySelector('.deckbar');
  const stackEl = $('stack');
  (stackEl ? stackEl.parentNode : sec).insertBefore(root, stackEl || null);

  // the MIX button beside LAYOUT
  const btn = el('button', null, 'MIX'); btn.type = 'button'; btn.id = 'mixBtn';
  btn.title = 'MIX VIEW: the deck on air and the next one lined up, with a phase meter';
  if (bar) bar.insertBefore(btn, $('layoutBtn') || null);
  btn.addEventListener('click', () => {
    if (mode === 'auto') { autoTap(auto, shown); tick(); return; } // #212: AUTO stays; this mix only
    set(shown ? 'off' : 'on');
  });

  // LAYOUT → MIX VIEW: OFF / ON / AUTO
  const panel = $('layoutPanel');
  const modeEl = el('div', 'mv-mode'); modeEl.id = 'mixModeNow'; modeEl.setAttribute('role', 'status');
  let row = null;
  if (panel) {
    row = el('div', 'lp-row');
    row.append(el('small', null, 'MIX VIEW (AUTO: BY ITSELF WHILE TWO DECKS PLAY)'));
    const bs = el('div', 'buttons');
    for (const [v, name] of [['off', 'OFF'], ['on', 'ON'], ['auto', 'AUTO']]) {
      const b = el('button', null, name); b.type = 'button'; b.dataset.mixMode = v;
      b.addEventListener('click', () => set(v));
      bs.append(b);
    }
    row.append(bs);
    row.append(modeEl); // #218 which one is in effect, and why (the window's default, your pick, the link)
    row.append(el('div', 'note', 'AUTO: the MIX button hides it until the next mix, or shows it until the end of the next one. Alerts and crew calls always stay in view. Another deck in use (loaded, played or on air in the last 10 minutes) keeps every deck in view.'));
    const after = panel.querySelector('.lp-quick');
    panel.insertBefore(row, after ? after.nextSibling : null);
  }

  /** OFF / ON / AUTO for this phone (a ?mix= link is this window only until a tap here). */
  let tapped = false; // #218 a tap here beats a ?mix= link from then on (saved on this phone)
  function set(v) {
    if (!MODES.includes(v)) return;
    mode = v; ls('mixView', v); tapped = true;
    auto = autoState();
    tick();
  }
  /** #218 BACK TO DEFAULT (ALL SETTINGS → THIS PHONE): forget the pick; the mode follows the window again. */
  function reset() {
    ls('mixView', null); tapped = true;
    mode = defaultFor(innerWidth, innerHeight, dvMode());
    auto = autoState();
    tick();
  }
  const how = () => (linkMode && !tapped ? 'link' : saved() ? 'saved' : 'default');
  const nowWords = () => stateWords(mode, how(), defaultFor(innerWidth, innerHeight, dvMode()));
  function paintButtons() {
    btn.classList.toggle('on', shown);
    btn.setAttribute('aria-pressed', String(shown));
    btn.textContent = mode === 'auto' ? 'MIX · AUTO' : 'MIX';
    btn.title = 'MIX VIEW: the deck on air and the next one lined up, with a phase meter. ' + tapWords(mode, shown);
    if (row) {
      row.querySelectorAll('[data-mix-mode]').forEach(b => { b.classList.toggle('on', b.dataset.mixMode === mode); b.setAttribute('aria-pressed', String(b.dataset.mixMode === mode)); });
      const w = nowWords();
      if (modeEl.textContent !== w) modeEl.textContent = w;
    }
  }

  // ---------- show / hide ----------
  function decksList() {
    const hide = typeof DV !== 'undefined' && DV && Array.isArray(DV.hide) ? DV.hide : [];
    return Object.values(S.decks || {}).filter(d => d && d.player <= 6 && !hide.includes(d.player));
  }
  /** #212: the room under DECKS' bar, alerts and crew calls (they sit above it and always stay in view). */
  function room() {
    const at = [shown ? root : null, stackEl, $('deckgrid')].find(e => e && e.getClientRects().length);
    return at ? innerHeight - at.getBoundingClientRect().top : innerHeight;
  }
  function want() {
    if (!chosen()) mode = defaultFor(innerWidth, innerHeight, dvMode()); // follows the window until someone picks
    const a = autoStep(auto, Date.now(), !!(cur.a && cur.both));
    if (mode === 'off' || !cur.a) return false;
    if (mode === 'on') return true;
    roomy = room() >= (shown ? ROOM_OUT : ROOM_IN); // too little room under an alert: the stacked decks (they fit any height)
    if (a && !auto.pin && othersInUse(decksList(), cur, S.status && S.status.decksInUse)) return false; // #242: decks 3-4 in use stay in view (a MIX tap still shows it)
    return a && roomy;
  }
  function fadeIn(e) { if (!e) return; e.classList.remove('mv-in'); void e.offsetWidth; e.classList.add('mv-in'); }
  function tick() {
    try {
      const list = decksList();
      note(since, list, Date.now());
      cur = pair(list, since);
      const on = want() && !sec.hidden && !document.hidden;
      if (on !== shown) {
        shown = on;
        root.hidden = !on;
        sec.classList.toggle('mix-on', on);
        if (on) { size(); if (raf) { cancelAnimationFrame(raf); raf = 0; } draw(); fadeIn(root); } // drawn before the first paint: no empty frame
        else { if (typeof FIT !== 'undefined') FIT.sig = ''; fadeIn(stackEl); fadeIn($('deckgrid')); } // the decks refit at once
      }
      paintButtons();
    } catch (e) { shown = false; root.hidden = true; sec.classList.remove('mix-on'); }
  }
  setInterval(tick, 250);
  addEventListener('resize', () => { if (shown) size(); });
  if ('ResizeObserver' in window) { // #212 an alert or a crew call above: the view makes room at once
    const ro = new ResizeObserver(() => { if (shown) size(); });
    ['crewCalls', 'alert', 'away', 'curfewBar', 'demoBar', 'showAlerts', 'setTimeDecks'].forEach(id => { if ($(id)) ro.observe($(id)); });
  }
  addEventListener('hashchange', hash);
  function hash() { if (location.hash === '#decks/mix') { set('on'); } }

  /** The view fills the window under DECKS' bar, never past it (the corner window must not scroll). */
  let sizedTop = -1;
  function size() {
    const top = Math.round(root.getBoundingClientRect().top + (window.scrollY || 0));
    sizedTop = top;
    const h = Math.max(ROOM_OUT - 6, Math.min(innerHeight - top - 6, Math.max(300, innerWidth * 0.75))); // #212 under alerts too (was at least 170: pushed past the bottom)
    root.style.height = h + 'px';
  }

  // ---------- drawing ----------
  const opt = { fit: Waves.fit, windowS: 8, color: 'rgb', grid: null, struct: null, marks: null, sections: 'grey' };
  function optFor(d, w) {
    opt.windowS = w;
    opt.color = (typeof DV !== 'undefined' && DV.color) || 'rgb';
    opt.sections = (typeof DV !== 'undefined' && DV.sec) || 'grey';
    opt.look = (typeof DV !== 'undefined' && DV.wlook) || 'classic'; // #314 WAVEFORMS: CLASSIC / DETAILED
    opt.grid = (S.grids || {})[d.player] || null;
    opt.struct = (S.structs || {})[d.player] || null;
    opt.marks = typeof Cues !== 'undefined' && Cues.marks ? Cues.marks(d.player, d.trackKey) : null;
    const td = typeof TrackData !== 'undefined'; // #214 3-BAND, hot cue colours (trackdata.js)
    opt.bands = td ? TrackData.forDeck(d) : null; opt.cuePoints = td ? TrackData.cuesFor(d) : null;
    return opt;
  }
  const posOf = d => (typeof position === 'function' ? position(d) : d.positionMs || 0);
  function beatList(d, pos) {
    const list = [];
    const ok = Waves.beatsIn(d, pos - 6000, pos + 3000, (ms, kind) => list.push({ ms, kind }), (S.grids || {})[d.player] || null, (S.structs || {})[d.player] || null);
    return ok ? list : null;
  }
  const bpmText = v => (typeof glBpmText === 'function' ? glBpmText(v) : v.toFixed(1));
  const keyOf = d => { const k = d.info && d.info.key, was = k ? (typeof camelot === 'function' && camelot(k)) || k : ''; return k && typeof KeyShow !== 'undefined' ? KeyShow.text(k, was) : was; }; // #311 follow-up KEYS SHOWN AS
  const mmssOf = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function head(x, d, role, pos) {
    const loud = isLoud(d);
    const tagText = (loud ? (cur.mixing ? 'MIXING' : 'ON AIR') : role === 'b' ? (d.playing ? 'NEXT · PLAYING' : 'NEXT') : '') + '|' + (d.master ? 'M' : '') + '|' + (d.info && d.info.synced ? 'S' : '');
    if (x.last.tags !== tagText) {
      x.last.tags = tagText;
      x.tags.textContent = '';
      if (loud) x.tags.append(el('i', 'mv-air', cur.mixing ? 'MIXING' : 'ON AIR'));
      else if (role === 'b') x.tags.append(el('i', 'mv-next', d.playing ? 'NEXT · PLAYING' : 'NEXT'));
      if (d.master) x.tags.append(el('i', 'mv-m', 'MASTER'));
      if (d.info && d.info.synced) x.tags.append(el('i', 'mv-m', d.info.bpmSyncOnly ? 'BPM SYNC' : 'SYNC'));
    }
    if (x.box.dataset.player !== String(d.player)) { x.box.dataset.player = d.player; x.n.textContent = d.player; }
    x.box.classList.toggle('air', loud);
    const title = typeof Views !== 'undefined' && Views.title ? Views.title(x.t, d) : [d.artist, d.title].filter(Boolean).join(' - ');
    if (x.t.textContent !== title) x.t.textContent = title;
    const rate = 1 + (d.pitch || 0) / 100, k = keyOf(d);
    const f = (d.effectiveBpm ? bpmText(d.effectiveBpm) + ' BPM' : '-- BPM') + ' ' + ((d.pitch || 0) >= 0 ? '+' : '') + (d.pitch || 0).toFixed(2) + '%'
      + (k ? ' ' + k : '') + (d.durationMs ? ' -' + mmssOf((d.durationMs - pos) / rate) : '');
    if (x.f.textContent !== f) x.f.textContent = f;
  }

  function wave(x, d, pos, win) {
    const w = (S.waves || {})[d.player];
    if (w && w.key === d.trackKey) Waves.detail(x.c, w, pos, d, optFor(d, win));
    else Waves.wait(x.c, opt);
  }

  /** The phase meter: A's bar on top, B's under it (4 cells each, the beat lit), then the needle: B's beat against A's. */
  function drawMeter(pa, pb, cmp, both) {
    const [g, W, H, r] = Waves.fit(meter);
    if (!W || !H) return;
    if (!ink || frames - ink.at > 120) { // the theme's colours, read once every 2 s or so (never a style pass per frame, #205)
      const css = getComputedStyle(root), v = (k, d) => css.getPropertyValue(k).trim() || d;
      ink = { at: frames, fg: v('--fg', '#fff'), dim: v('--line', '#222'), amber: v('--warn', '#ffb000'), grey: v('--grey', '#9a9a9a') };
    }
    const { fg, dim, amber, grey } = ink;
    const sig = [W, H, pa && pa.inBar, pb && pb.inBar, cmp ? Math.round(cmp.beat * 100) + cmp.state : 'x', cmp && cmp.beats, both, fg, dim].join('|');
    if (meter._sig === sig) return;
    meter._sig = sig;
    g.clearRect(0, 0, W, H);
    const cellsW = Math.round(W * 0.42), gap = Math.round(3 * r), cw = (cellsW - 3 * gap) / 4, ch = Math.round((H - gap) / 2);
    for (const [k, p, y] of [[0, pa, 0], [1, pb, ch + gap]]) {
      for (let i = 0; i < 4; i++) {
        const lit = p && p.inBar === i && (k === 0 || both);
        g.fillStyle = lit ? (i === 0 ? fg : grey) : dim;
        g.fillRect(Math.round(i * (cw + gap)), y, Math.round(cw), ch);
      }
    }
    // the needle: half a beat each way across
    const x0 = cellsW + Math.round(10 * r), nw = W - x0, mid = x0 + nw / 2;
    g.fillStyle = dim; g.fillRect(x0, Math.round(H / 2 - r), nw, Math.max(2, Math.round(2 * r)));
    g.fillStyle = grey;
    for (const t of [-0.25, 0.25]) g.fillRect(Math.round(mid + t * nw), Math.round(H * 0.3), Math.max(1, Math.round(r)), Math.round(H * 0.4));
    g.fillStyle = fg; g.fillRect(Math.round(mid - r), 0, Math.max(2, Math.round(2 * r)), H);
    if (cmp && both) {
      const x = mid + Math.max(-0.5, Math.min(0.5, cmp.beat)) * nw, mw = Math.max(6 * r, nw * 0.04);
      g.fillStyle = cmp.state === 'in' ? fg : amber;
      g.fillRect(Math.round(x - mw / 2), Math.round(H * 0.15), Math.round(mw), Math.round(H * 0.7));
    }
  }

  let frames = 0, ink = null;
  // #218 the phrase line's width in px, from its own font (read with the theme's colours, not every frame)
  const measure = document.createElement('canvas').getContext('2d');
  let phFont = '', phFontAt = -999, phLevel = null;
  function textWidth(t) {
    if (!measure) return 0;
    if (frames - phFontAt > 120 || !phFont) { phFontAt = frames; const cs = getComputedStyle(phEl); phFont = cs.font || (cs.fontSize + ' ' + cs.fontFamily); measure.font = phFont; }
    return measure.measureText(t).width;
  }
  function draw() {
    raf = 0;
    if (!shown) return;
    try {
      if (++frames % 30 === 0) { const t = Math.round(root.getBoundingClientRect().top + (window.scrollY || 0)); if (t !== sizedTop) size(); }
      const a = cur.a, b = cur.b;
      if (a) {
        const bars = typeof DV !== 'undefined' ? DV.zoom : '8';
        const [wa, wb] = windows(a, b, bars, typeof Views !== 'undefined' ? Views.windowS : (d, n) => (+n || 8) * 240 / (d.trackBpm || 120));
        const pa = posOf(a), pb = b ? posOf(b) : 0;
        head(A, a, 'a', pa); wave(A, a, pa, wa);
        B.box.hidden = !b; none.hidden = !!b;
        let phA = null, phB = null, cmp = null;
        if (b) {
          head(B, b, 'b', pb); wave(B, b, pb, wb);
          phA = phaseFrom(beatList(a, pa), pa); phB = phaseFrom(beatList(b, pb), pb);
          cmp = cur.both ? compare(phA, phB) : null;
        } else phA = phaseFrom(beatList(a, pa), pa);
        drawMeter(phA, phB, cmp, cur.both);
        const s = say(cmp, cur.both, a, b);
        if (sayEl.textContent !== s.text) sayEl.textContent = s.text;
        if (sayEl.dataset.tone !== s.tone) sayEl.dataset.tone = s.tone;
        const mt = matchText(match(a, b, typeof camelot === 'function' ? camelot : null, typeof keysMix === 'function' ? keysMix : null));
        if (matchEl.textContent !== mt) matchEl.textContent = mt;
        const sts = S.structs || {}, grs = S.grids || {}; // #214 PHRASES
        const qa = phraseAhead(a, sts[a.player], grs[a.player], pa), qb = b ? phraseAhead(b, sts[b.player], grs[b.player], pb) : null;
        const fit = phraseFit(qa, qb, cur.both, textWidth, Math.max(0, mid.clientWidth - 2), phLevel); // #218 never "…": shorter, then two lines
        phLevel = fit.level;
        const pt = fit.wrap ? phraseParts(qa, qb, cur.both, fit.level).map(x => x.replace(/ /g, '\u00a0')).join(' · ') : fit.text;
        if (phEl.textContent !== pt) { phEl.textContent = pt; phEl.hidden = !pt; }
        phEl.classList.toggle('mv-wrap', fit.wrap);
        phEl.title = 'rekordbox phrases: what comes next on each deck, in bars. ' + phraseText(qa, qb, cur.both, 0);
      }
    } catch (e) { if (typeof oops === 'function') oops(e); }
    const playing = cur.a && (cur.a.playing || (cur.b && cur.b.playing));
    if (playing) raf = requestAnimationFrame(draw);
    else setTimeout(() => { if (shown && !raf) raf = requestAnimationFrame(draw); }, 250); // quiet: 4 a second (#205)
  }

  // tap a waveform: the zoom steps like on DECKS (LAYOUT's own buttons do the saving)
  root.addEventListener('click', e => {
    if (!e.target.closest('canvas.mv-w')) return;
    const z = ['4', '8', '16', '32'], now = typeof DV !== 'undefined' ? DV.zoom : '8';
    const b = document.querySelector('#layoutPanel [data-dv="zoom"] button[data-v="' + z[(z.indexOf(now) + 1) % z.length] + '"]');
    if (b) b.click();
  });

  hash();
  tick();
  return Object.assign({}, pure, { showing: () => shown, mode: () => mode, set, reset, how, nowWords, pairNow: () => cur, chosen, defaultMode: () => defaultFor(innerWidth, innerHeight, dvMode()), autoNow: () => auto, roomy: () => roomy });
})();
if (typeof module !== 'undefined') module.exports = MixView;
