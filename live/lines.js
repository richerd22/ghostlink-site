'use strict';
/*
 * THE LINE RULE (DECISIONS #135, docs/wiki/rules.md "Lines that show by themselves"). The ONE place that decides which
 * of the lines that show themselves unasked (banners, offers, warnings) are on screen at once, in what order of
 * importance, and folds the rest into one "+2 MORE" that opens them all.
 *   - The corner window (any window up to 480 px tall, or STACKED WAVES fitted beside the decks): at most 2 lines.
 *   - Anywhere else: at most 4.
 *   - SHOW STOP is never counted or folded: it covers the whole screen and wins over everything.
 *   - A line never folds away a line above it in ORDER; a folded line is one tap away (+N MORE), never gone. The opened
 *     list folds itself again after 30 s (or on LESS).
 *   - Lines nobody wants twice can be put away for the night here (the MIXCLOUD CHECK line: tap = gone tonight).
 *   - ONE QUESTION AT A TIME (#177, BIJOU Dec 6: "and another popup for another thing and I was like mannn"): of the
 *     lines that ask the person something (ASKS: the venue from Wi-Fi, TONIGHT ISN'T SET UP, SOUND CARD FOUND, USE IN
 *     THE HARD STOP APP, a MILESTONE), only the most important shows. The others wait their turn (not folded behind
 *     +N MORE: simply not yet); each is still a quiet row where it lives (READY FOR TONIGHT, STATUS).
 * Each feature still draws its own line; this file only shows / folds them (class ln-fold). Pure parts (ORDER, pick,
 * cap) run under Node (src/test/js/lines.test.js). Text nodes only.
 */
const Lines = (() => {
  /** Most important first. [key, CSS selector, what it is]. HARD STOP's TIMELINE moment and every new line go in HERE. */
  const ORDER = [
    ['hold', '.sf-hold', 'HOLD: the show is held (NIGHT SAFETY)'],
    ['alert', '#alert', 'lost connection / a booth warning'],
    ['alerts', '#showAlerts', 'DEAD AIR, a USB pulled, a track ending'],
    ['quiet', '#quietNow', 'SILENCE PLANNED UNTIL 00:05 · COUNTDOWN (#315 PLANNED SILENCE; calm, END ends it)'],
    ['dnp', '#evDnp', 'DO NOT PLAY - DECK 2: ... loaded (#236, before it airs; WRONG ONE?)'],
    ['deaf', '#soundChip.warn', 'RECORDING BUT HEARING NOTHING'],
    ['recstop', '#recStop', 'MUSIC OFF, STILL RECORDING: STOP NOW / KEEP RECORDING (#159)'],
    ['nightend', '#nightEndLine', 'THE NIGHT LOOKS OVER: THE DECKS ARE OFF · END THE NIGHT? GOODNIGHT / NOT YET (#194)'],
    ['announce', '#annBar', 'an announcement playing (■ STOP)'],
    ['crew', '#crewCalls', 'CREW CALLS (one bar; +1 / +2 inside it)'],
    ['cue', '#cueLine', 'CUES: PREP CO2 / CO2 IN 4 · CONFIRM? / CO2 IN 4 - CONFIRMED (#163)'],
    ['runshow', '#evRun', 'RUN OF SHOW: TOASTS IN 5 MIN - MIC CHECK · DONE / SKIP / +5 (#236)'],
    ['noise', '#evLimit', 'NOISE LOG / BAR: 5 dB UNDER LIMIT / AT LIMIT / OVER FOR 3 MIN (#236; booth only)'],
    ['weather', '.wx-ask', 'WEATHER: HOLD? (safety ask)'],
    ['autostop', '#curfewBar', 'AUTO-STOP armed at MUSIC OFF'],
    ['asks', '#boothAsks', 'BOOTH ASKS from HARD STOP'],
    ['settime', '#setTimeNow, #setTimeDecks', 'SET TIME: fits / runs over / past MUSIC OFF / running late'],
    ['countdown', '#countdownNow', 'MIDNIGHT COUNTDOWN: MIDNIGHT IN 9:59, then HAPPY NEW YEAR (#267, owner switch)'],
    ['moment', '#momentNow', 'MOMENTS: SPEECHES IN 12'],
    ['jam', '#jamNow', 'JAM: E MINOR (9A) · 3/4 · BAR 5 OF 16 · FM-1 FOLLOWING 124.0 (#302, only while the owner has JAM on)'],
    ['setkind', '#setKindAsk', 'WHAT KIND OF SET? music with no decks on the link: LAPTOP / VINYL / CONTROLLER / NOT NOW (#197; an ask)'],
    ['venue', '#venueHintLine', "VENUE FROM WI-FI: YOU'RE AT X - SWITCH TONIGHT? (#160, nodecks.js)"],
    ['mixcloud', '#mixcloudNow', 'MIXCLOUD CHECK while recording'],
    ['recnow', '#recNow', '● RECORDING on NOW: who started it, how long (#159; the header pill shows it on every tab)'],
    ['eventinfo', '#evInfo', 'PRIVATE EVENT: MUST PLAY 3 OF 8 · HOST: no explicit lyrics (#236, calm)'],
    ['spare', '#spareLine', 'SPARE TOOK OVER AT 01:12 - MAIN WENT QUIET (#223; calm, never a warning colour)'],
    ['eon', '#eonReady', 'END OF NIGHT card ready'],
    ['tonight', '#tonightCard', "TONIGHT ISN'T SET UP (NOW; never while music plays; once a night; #162)"],
    ['sound', '#soundSetupLine, #soundChip:not(.warn)', 'SOUND CARD FOUND / IN · SET UP (goes by itself after 60 s)'],
    ['away', '#away', 'WHILE YOU WERE AWAY'],
    ['hsapp', '#hsAppBar', 'USE IN THE HARD STOP APP (phone browser, HARD STOP seen, × = never again on that phone; #162)'],
    ['milestone', '#milestoneLine', 'MILESTONE: 100TH TRACK (owner only, once, never while music plays; #146)'],
    ['demo', '#demoBar', 'DEMO (you started it)'],
  ];
  const SMALL_MAX = 2, MAX = 4;
  /** #177: the lines that ask something. At most one of them is on screen; the rest wait. */
  const ASKS = ['venue', 'setkind', 'tonight', 'sound', 'hsapp', 'milestone'];
  /** Of the wanted keys, the asks that must wait behind the most important ask. Pure. */
  function waiting(wanted) {
    const rank = k => ORDER.findIndex(o => o[0] === k);
    const asks = [...new Set(wanted)].filter(k => ASKS.includes(k)).sort((a, b) => rank(a) - rank(b));
    return asks.slice(1);
  }
  /**
   * #259 CALM, NEVER MISSING (Richard, Dec 21: "calmer must never mean missing something real"). The safety lines: they
   * are never folded behind +N MORE by a hint, and whatever of them is not on screen (a second warning, one put away
   * with OK, a line folded in the corner window) is counted in one NEEDS YOU chip that stays until it's fixed.
   */
  const SAFETY = ['hold', 'alert', 'alerts', 'dnp', 'deaf', 'recstop', 'noise', 'weather'];
  /** Hints that wait while music plays: never over the night (they show at the next quiet moment). */
  const NIGHT_WAIT = ['tonight', 'sound', 'hsapp', 'milestone'];
  /**
   * How many real things need someone, and how many of them aren't on screen now. st = /api/status; shown = the safety
   * keys on screen (not folded); alertShows = the top banner shows a booth problem (not put away); small = the corner
   * window (only the first DEAD AIR / USB line shows). Pure.
   */
  function needs(st, shown, alertShows, small) {
    const probs = (st && st.problems) || [], al = (st && st.alerts) || [];
    const other = (shown.wanted || []).filter(k => SAFETY.includes(k) && k !== 'alert' && k !== 'alerts');
    const n = probs.length + al.length + other.length;
    let seen = (alertShows && probs.length ? 1 : 0) + (shown.keys.includes('alerts') ? (small ? Math.min(1, al.length) : al.length) : 0)
      + other.filter(k => shown.keys.includes(k)).length;
    return { n, hidden: Math.max(0, n - seen) };
  }
  const needsText = n => 'NEEDS YOU · ' + n;

  /** Lines tapped away for the night on this phone: [key, the element, the words on its title]. */
  const NIGHT_AWAY = [['mixcloud', 'mixcloudNow', 'Tap to hide for tonight']];

  /** How many lines may show: 2 in the corner window, else 4. Pure. */
  function cap(w, h, fitted, want) { return (h <= 480 || fitted) ? SMALL_MAX : (want > 0 ? want : MAX); }
  /** #270 YOUR WAY: the owner's choice from /api/status `way` (null or missing = the default, today's behaviour). Pure. */
  function way(st, key, dflt) { const w = st && st.way; return w && w[key] != null ? String(w[key]) : dflt; }

  /**
   * Which of the wanted lines show and which fold. wanted = keys wanting to show (any order); extra = key → lines
   * inside it beyond its first (two show alerts = 1 extra). Pure.
   * @return {show: [keys], fold: [keys], more: lines behind +N MORE}
   */
  function pick(wanted, max, extra) {
    const rank = k => { const i = ORDER.findIndex(o => o[0] === k); return i < 0 ? ORDER.length : i; };
    const w = [...new Set(wanted)].sort((a, b) => rank(a) - rank(b));
    const show = w.slice(0, max), fold = w.slice(max);
    let more = fold.length;
    // a container that keeps only its first line in a small window: what it hides counts too
    if (extra) show.forEach(k => { more += extra[k] || 0; });
    if (extra) fold.forEach(k => { more += extra[k] || 0; });
    return { show, fold, more };
  }
  const moreText = n => '+' + n + ' MORE';

  if (typeof document === 'undefined') return { ORDER, pick, cap, moreText, SMALL_MAX, MAX, NIGHT_AWAY, ASKS, waiting, needs, needsText, SAFETY, NIGHT_WAIT, way };

  const css = document.createElement('style');
  css.textContent = `
    .ln-fold { display: none !important; }
    body.ln-small:not(.ln-open) #showAlerts > div:nth-child(n+2), body.ln-small:not(.ln-open) #boothAsks > .booth-ask:nth-child(n+2) { display: none; }
    .ln-more { display: block; margin: 4px 16px 0 auto; font: inherit; font-size: 11px; letter-spacing: .1em; background: none; color: var(--grey, #9a9a9a);
      border: 1px solid var(--line, #333); padding: 2px 10px; min-height: 24px; cursor: pointer; }
    .ln-more[hidden] { display: none !important; }
    body.ln-small .ln-more { margin: 3px 10px 0 auto; padding: 0 8px; min-height: 20px; }
    .deckbar .ln-more { display: inline-block; margin: 0 8px 0 auto; }
    #mixcloudNow { cursor: pointer; }
    .ln-needs { display: block; margin: 4px 16px 0 auto; font: inherit; font-size: 11px; letter-spacing: .1em; background: none; color: var(--warn, #ffb000);
      border: 1px solid var(--warn, #ffb000); padding: 2px 10px; min-height: 24px; cursor: pointer; }
    .ln-needs[hidden] { display: none !important; }
    body.ln-small .ln-needs { margin: 3px 10px 0 auto; padding: 0 8px; min-height: 20px; }`;
  document.head.appendChild(css);

  const more = document.createElement('button');
  more.type = 'button'; more.className = 'ln-more'; more.id = 'linesMore'; more.hidden = true;
  more.setAttribute('aria-expanded', 'false');
  const anchor = document.getElementById('eonReady') || document.getElementById('boothAsks');
  if (anchor) anchor.insertAdjacentElement('afterend', more);
  // #259 NEEDS YOU: the real warnings not on screen right now, one tap to STATUS where every one of them is listed
  const needBtn = document.createElement('button');
  needBtn.type = 'button'; needBtn.className = 'ln-needs'; needBtn.id = 'needsYou'; needBtn.hidden = true;
  needBtn.addEventListener('click', () => { location.hash = '#status'; });
  more.insertAdjacentElement('beforebegin', needBtn);
  let open = false, openAt = 0, lastSig = '';
  const OPEN_MS = 30000; // an opened list folds itself again after 30 s: the corner window goes back to the decks
  more.addEventListener('click', () => { open = !open; openAt = Date.now(); lastSig = ''; tick(); });

  const night = () => (typeof S !== 'undefined' && S.status && S.status.night) || '';
  const awayKey = k => 'ln-away:' + k + ':' + night();
  const isAway = k => { try { return !!night() && localStorage.getItem(awayKey(k)) === '1'; } catch (e) { return false; } };
  NIGHT_AWAY.forEach(([k, id, title]) => {
    const e = document.getElementById(id);
    if (!e) return;
    e.title = title;
    e.addEventListener('click', () => { try { localStorage.setItem(awayKey(k), '1'); } catch (x) {} lastSig = ''; tick(); });
  });

  /** Does this element want to show right now (as its own feature drew it)? Measured with our fold taken off. */
  function wants(e) {
    if (!e || e.hidden || !e.textContent.trim()) return false;
    const r = e.getBoundingClientRect();
    return r.height > 0 || r.width > 0;
  }
  function tick() {
    const els = {};
    ORDER.forEach(([k, sel]) => { els[k] = [...document.querySelectorAll(sel)]; });
    const stop = document.querySelector('.sf-stop');
    const all = Object.values(els).flat();
    all.forEach(e => e.classList.remove('ln-fold')); // measure as the features drew them (no paint in between)
    const away = new Set(NIGHT_AWAY.map(a => a[0]).filter(isAway));
    const wanted = [], extra = {};
    for (const [k] of ORDER) {
      const vis = els[k].filter(wants);
      if (!vis.length) continue;
      if (away.has(k)) continue;
      wanted.push(k);
      if (k === 'alerts' || k === 'asks') { // (crew calls keep their own +1 / +2 inside the bar)
        const n = vis.reduce((a, e) => a + e.querySelectorAll(k === 'alerts' ? ':scope > div' : ':scope > .booth-ask').length, 0);
        if (n > 1) extra[k] = n - 1;
      }
    }
    const wait = waiting(wanted); // #177: one question at a time
    const st = typeof S !== 'undefined' && S.status;
    if (st && st.music && st.music.on && way(st, 'calm.tips', 'wait') !== 'anytime') for (const k of NIGHT_WAIT) if (wanted.includes(k) && !wait.includes(k)) wait.push(k); // #259: hints wait for a quiet moment
    wait.forEach(k => { wanted.splice(wanted.indexOf(k), 1); delete extra[k]; });
    const fitted = document.body.classList.contains('fit-decks') && document.body.dataset.view === 'decks';
    // beside the decks the button sits in the DECKS bar (no extra row taken from the decks); elsewhere under the lines
    const bar = fitted && document.querySelector('#decks .deckbar'), lb = bar && document.getElementById('layoutBtn');
    if (lb && more.parentElement !== bar) bar.insertBefore(more, lb);
    else if (!lb && anchor && more.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', more);
    const small = cap(innerWidth, innerHeight, fitted) === SMALL_MAX;
    document.body.classList.toggle('ln-small', small);
    const real = pick(wanted, cap(innerWidth, innerHeight, fitted, +way(st, 'calm.lines', String(MAX))), small ? extra : null); // #270 CALM: LINES AT ONCE
    if (!real.more || Date.now() - openAt > OPEN_MS) open = false; // nothing folded, or 30 s gone: folded again
    const fold = open ? [] : real.fold.slice();
    if (stop && !stop.hidden) fold.splice(0, fold.length, ...wanted); // SHOW STOP covers it all: nothing else competes
    [...fold, ...away, ...wait].forEach(k => els[k].forEach(e => e.classList.add('ln-fold')));
    document.body.classList.toggle('ln-open', open);
    const sig = real.show.join() + '|' + fold.join() + '|' + wait.join() + '|' + real.more + '|' + open + '|' + small;
    more.hidden = !real.more || (stop && !stop.hidden);
    if (!more.hidden) {
      const t = open ? 'LESS' : moreText(real.more);
      if (more.textContent !== t) more.textContent = t;
      more.setAttribute('aria-expanded', String(open));
      more.title = open ? 'Fold the lower lines again' : 'Folded: ' + real.fold.concat(Object.keys(extra)).map(k => (ORDER.find(o => o[0] === k) || [])[2]).join(' · ');
    }
    // #259 NEEDS YOU: counted from the box's own lists, so a warning put away (OK) or folded stays counted until it's fixed
    const alertEl = document.getElementById('alert');
    const nd = st && !S.demo ? needs(st, { keys: real.show.filter(k => !fold.includes(k)), wanted }, !!(alertEl && !alertEl.hidden && !alertEl.classList.contains('compact')), small) : { n: 0, hidden: 0 };
    const always = way(st, 'calm.needs', 'hidden') === 'always'; // #270 CALM: NEEDS YOU COUNT (ALWAYS = whenever anything needs you)
    needBtn.hidden = !(nd.hidden || (always && nd.n)) || (stop && !stop.hidden) || document.body.dataset.view === 'status';
    if (!needBtn.hidden) {
      const t = needsText(nd.n);
      if (needBtn.textContent !== t) needBtn.textContent = t;
      needBtn.title = (nd.hidden ? nd.hidden + ' not on screen now: tap' : 'Tap') + ' for the list (STATUS). It stays until each one is fixed.';
      if (needBtn.parentElement !== more.parentElement) more.insertAdjacentElement('beforebegin', needBtn);
    }
    if (sig + nd.hidden !== lastSig) { lastSig = sig + nd.hidden; if (typeof FIT !== 'undefined') FIT.sig = ''; } // the corner window refits round it
  }
  setInterval(() => { try { tick(); } catch (e) { /* never break the dashboard */ } }, 500);
  addEventListener('resize', () => { try { tick(); } catch (e) {} });
  return { ORDER, pick, cap, moreText, tick, SMALL_MAX, MAX, NIGHT_AWAY, ASKS, waiting, needs, needsText, SAFETY, NIGHT_WAIT, way };
})();
if (typeof module !== 'undefined') module.exports = Lines;
