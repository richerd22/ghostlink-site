'use strict';
/*
 * THE CAST'S WORLD (DECISIONS #189; lore: docs/wiki/characters-lore.md). The nine characters of #182 have a life
 * when the decks don't need them. Everything here is off or out of the way until someone asks, and it follows the
 * same rules as HARD STOP's waiting room:
 *   - never in the last 10 minutes before MUSIC OFF, never after MUSIC OFF on the night, never at GOODNIGHT;
 *   - never while a warning, a crew call, a cue, SHOW STOP or HOLD is up (the same list as ASIDES);
 *   - GHOST MOODS off = no reactions; the small window beside Resolume (480 px tall or less) never gets a visit;
 *   - the cast never talks: a line is a caption, like a nameplate, never a word from the ghost mid-show.
 * What is here:
 *   THE GREEN ROOM   HELP → DISPLAY → CHARACTERS → THE GREEN ROOM: the cast hanging out (a roll call as they arrive,
 *                    two of them having a moment now and then). Tap one: its nameplate, what it does right now, SAVE
 *                    THE CARD (a 1080 x 1350 picture to post), PUT IT ON THIS PHONE. It shuts itself after 2 minutes
 *                    untouched and for any of the moments above. Built when it opens, removed when it shuts.
 *   DROPS BY         decks idle 10+ minutes, on DECKS, a big window: now and then one of the cast drops in beside the
 *                    header ghost for 12 s, with a one-line caption in the DECKS bar. Per phone; on by itself only
 *                    once this phone has picked a character that isn't BOO (picking one is asking).
 *   TELLS            each character's own small mark in the ghost's spare column on the drop and on a long blend,
 *                    and all day on its own day of the year (fun.js asks Cast.tellNow). BOO has none: BOO is unchanged.
 *   AFTER CLOSE      the END OF NIGHT page: three of the cast after load-out (PILOT is always one), under the card.
 * #199 FUN ROUND TWO adds:
 *   NOTES FROM THE GREEN ROOM  under AFTER CLOSE: two or three lines from the cast about the real night (notes()).
 *   THE 4 A.M. TRACK  music still playing at 4 on the box's clock: once a night, a caption in the DECKS bar (a window
 *                    taller than 480 px only), and THE GREEN ROOM and the NOTES remember it.
 *   GREEN ROOM EGGS  THE BLUETOOTH SPEAKER from the next room, the wall's things (tap the wall), the good cushion.
 * Pure parts run under Node (src/test/js/cast.test.js). Text nodes only. Without this file nothing else changes.
 */
const Cast = (() => {
  const LAST_MS = 10 * 60000, IDLE_MS = 10 * 60000, SHOW_MS = 12000, ROOM_IDLE_MS = 2 * 60000;
  const ORDER = ['boo', 'crate', 'cat', 'echo', 'moth', 'pilot', 'switch', 'fader', 'bars'];
  const NAME = { boo: 'BOO', crate: 'CRATE', cat: 'CAT', echo: 'ECHO', moth: 'MOTH', pilot: 'PILOT', switch: 'SWITCH', fader: 'FADER', bars: 'BARS' };

  // Who each one is, and what each does through a night. The lore page says the same, longer.
  const LORE = {
    boo: { who: 'CAME WITH THE BOX. HAS THE GOOD CUSHION. THE QUIET ONE WHO KNOWS THE MOST.',
      loadin: 'FLOATS IN WITH THE BOX. FINDS EVERY DECK BEFORE THE TAPE.',
      doors: 'WATCHES THE FIRST TRACK GO ON. NODS.',
      peak: 'DANCES. NEVER IN FRONT OF THE NUMBERS.',
      last: 'KNOWS WHICH ONE IS THE LAST BEFORE ANYONE SAYS.',
      after: 'ASLEEP. EYES AS TWO LINES. FIRST ONE BACK TOMORROW.' },
    crate: { who: 'TOURED WITH FADER FOR YEARS. KEEPS ONE RECORD IN THE BACK FOR 4 A.M. NOBODY KNOWS WHICH.',
      loadin: 'FIRST OUT OF THE VAN. HEAVIEST. NEVER COMPLAINS.',
      doors: 'OPEN. SPINES OUT. READY.',
      peak: 'LETS THE DJ DIG. NEVER SUGGESTS. WANTS TO.',
      last: 'THE 4 A.M. TRACK IS STILL IN THE BACK. MAYBE NEXT TIME.',
      after: 'PACKED. BY THE DOOR. READY BEFORE ANYONE.' },
    cat: { who: 'HAS NEVER UNPLUGGED A THING AND WOULD LIKE THAT ON THE RECORD. HAS NOTES ON BLUETOOTH.',
      loadin: 'INSPECTS EVERY CABLE. APPROVES THREE.',
      doors: 'ON THE WARM AMP. ONE EYE OPEN.',
      peak: 'ASLEEP. THE SUB IS VERY WARM TONIGHT.',
      last: 'STRETCHES. NOT A MOMENT BEFORE.',
      after: 'STAYS ON THE AMP UNTIL IT GOES COLD. THEN LEAVES.' },
    echo: { who: 'HANGS FROM THE TRUSS. HAS NEVER PRESSED SYNC. NO THUMBS. ARGUES THE GRID WITH FADER.',
      loadin: 'HANGS FROM THE TRUSS FOR SOUNDCHECK. HAS NOTES.',
      doors: 'COUNTS THE TEMPO BY EAR. RIGHT FIRST TIME.',
      peak: 'UPSIDE DOWN. EXACTLY ON THE BEAT.',
      last: 'HEARS THE OUTRO COMING FROM TWO ROOMS AWAY.',
      after: 'HANGS AROUND AFTER. IT IS THE WHOLE THING.' },
    moth: { who: 'GOES TO THE BRIGHTEST THING IN THE ROOM. EARLY ON THAT IS BARS. LATE, IT IS PILOT.',
      loadin: 'CIRCLES THE WORK LIGHT. HAS A GOOD FEELING.',
      doors: 'FINDS THE BRIGHTEST SCREEN. IT IS ALWAYS BARS.',
      peak: 'IN THE LASERS. LIVING.',
      last: 'WAITS FOR THE BLACKOUT. LOVES THE BLACKOUT.',
      after: 'SITS WITH PILOT. THE ONLY LIGHT LEFT.' },
    pilot: { who: 'SMALL, BLUE, ALWAYS ON. NOBODY KNOWS WHO LIT IT. NOBODY ASKS. MOTH\'S OLDEST FRIEND.',
      loadin: 'ALREADY ON. HAS BEEN ON SINCE LAST WEEK.',
      doors: 'SMALL. BLUE. STEADY.',
      peak: 'NOBODY NOTICES PILOT. PILOT PREFERS IT.',
      last: 'STILL ON.',
      after: 'STILL ON AFTER LOAD-OUT. SOMEONE HAS TO BE.' },
    switch: { who: 'COUNTS ITS PORTS EVERY NIGHT. EIGHT. PRETENDS NOT TO NOTICE CAT. NOTICES.',
      loadin: 'COUNTS THE PORTS. EIGHT. IT IS ALWAYS EIGHT.',
      doors: 'KNOWS WHO JUST PLUGGED IN. SAYS NOTHING.',
      peak: 'EVERY LIGHT BLINKING. VERY BUSY. VERY CALM.',
      last: 'ONE PORT GOES DARK. THEN ANOTHER.',
      after: 'KEEPS ONE LIGHT ON FOR THE BOX.' },
    fader: { who: 'TOURED WITH CRATE. ARGUES THE GRID WITH ECHO. ASKS ABOUT THE 4 A.M. TRACK EVERY NIGHT.',
      loadin: 'CHECKED FOR DUST. CLEAN. READY.',
      doors: 'UP.',
      peak: 'UP. UP. DOWN. UP. LOVES IT.',
      last: 'ALL THE WAY DOWN. SLOWLY. WITH FEELING.',
      after: 'DOWN. RESTING. STILL THINKING ABOUT ONE BLEND.' },
    bars: { who: 'LIVES ON THE GREEN ROOM TV. COMES WITH A 1 KHZ TONE. ECHO IS A FAN.',
      loadin: 'FIRST ON EVERY SCREEN. BRIEFLY THE STAR.',
      doors: 'GONE THE SECOND THE VISUALS START. NO HARD FEELINGS.',
      peak: 'WAITS BEHIND THE SHOW. JUST IN CASE.',
      last: 'READY IN CASE A SCREEN BLINKS.',
      after: 'BACK ON EVERY SCREEN. HOME.' },
  };
  const PHASES = [['loadin', 'LOAD-IN'], ['doors', 'DOORS'], ['peak', 'PEAK'], ['last', 'LAST TRACK'], ['after', 'AFTER CLOSE']];
  /** Where in a night the phone's clock is. Flavour only (the green room's "right now"). Pure. */
  function phaseAt(d) {
    const h = d.getHours();
    if (h >= 16 && h < 20) return 'loadin';
    if (h >= 20 && h < 23) return 'doors';
    if (h >= 23 || h < 3) return 'peak';
    if (h >= 3 && h < 5) return 'last';
    return 'after';
  }
  const phaseName = k => (PHASES.find(p => p[0] === k) || PHASES[4])[1];

  // Two of them, a moment. The host is the one on screen (or the one tapped); the guest drops by. ea / eb: their eyes.
  // Captions, not speech: nobody says a word on screen. 60 characters at most, plain ASCII.
  const MOMENTS = [
    { a: 'boo', b: 'pilot', text: 'PILOT DROPS BY. BOO NODS. NOBODY SAYS A WORD.', ea: 'oo', eb: 'oo' },
    { a: 'boo', b: 'cat', text: 'CAT CHECKS ON BOO. BOO IS FINE. CAT LEAVES.', ea: '^^', eb: '--' },
    { a: 'boo', b: 'crate', text: 'CRATE FOUND A STICK CALLED FINAL_FINAL. KEEPING IT SAFE.', ea: 'oO', eb: '..' },
    { a: 'boo', b: 'moth', text: 'MOTH LANDS ON BOO. BOO IS A SHEET. IT IS FINE.', ea: '..', eb: '**' },
    { a: 'boo', b: 'echo', text: 'ECHO HANGS OFF BOO\'S HEM. BOO FLOATS ANYWAY.', ea: '^^', eb: '^^' },
    { a: 'crate', b: 'fader', text: 'CRATE AND FADER. YEARS ON THE ROAD. ONE NOD.', ea: '..', eb: '..' },
    { a: 'crate', b: 'cat', text: 'CRATE HAS ONE SPACE LEFT. CAT IS IN IT.', ea: 'oO', eb: '--' },
    { a: 'crate', b: 'boo', text: 'BOO PEEKS AT THE 4 A.M. TRACK. CRATE TURNS AROUND.', ea: '..', eb: 'oo' },
    { a: 'cat', b: 'switch', text: 'CAT BATS AT A CABLE. SWITCH PRETENDS NOT TO NOTICE.', ea: 'OO', eb: '..' },
    { a: 'cat', b: 'crate', text: 'CAT SITS IN CRATE. CRATE ALLOWS IT.', ea: '--', eb: '..' },
    { a: 'cat', b: 'boo', text: 'A BLUETOOTH SPEAKER SAID CONNECTED. CAT HAS NOTES.', ea: '><', eb: 'oO' },
    { a: 'echo', b: 'fader', text: 'ECHO SAYS THE GRID IS OFF BY A HAIR. FADER CHECKS.', ea: 'oo', eb: 'oO' },
    { a: 'echo', b: 'bars', text: 'ECHO ASKS BARS FOR A TONE. 1 KHZ. ECHO KNEW.', ea: '^^', eb: '..' },
    { a: 'echo', b: 'switch', text: 'SWITCH ASKS ECHO ABOUT SYNC. ECHO HAS NO THUMBS.', ea: '..', eb: 'oO' },
    { a: 'moth', b: 'bars', text: 'MOTH FOUND THE BRIGHTEST SCREEN. IT IS BARS AGAIN.', ea: '**', eb: '..' },
    { a: 'moth', b: 'pilot', text: 'MOTH SITS WITH PILOT. NEITHER SAYS A WORD.', ea: '..', eb: 'oo' },
    { a: 'moth', b: 'boo', text: 'MOTH ASKS ABOUT THE FOG. IT IS THE NEIGHBOURS\'. NO.', ea: 'oo', eb: '--' },
    { a: 'pilot', b: 'moth', text: 'PILOT IS STILL ON. MOTH PULLS UP A CHAIR.', ea: 'oo', eb: '**' },
    { a: 'pilot', b: 'switch', text: 'TWO LIGHTS STILL ON. SWITCH AND PILOT. NIGHT SHIFT.', ea: 'oo', eb: 'oo' },
    { a: 'switch', b: 'cat', text: 'SWITCH BLINKS A PORT LIGHT. CAT IS ON IT AT ONCE.', ea: '..', eb: 'OO' },
    { a: 'switch', b: 'pilot', text: 'SWITCH KEEPS ONE LIGHT ON. PILOT RESPECTS THAT.', ea: 'oo', eb: '^^' },
    { a: 'fader', b: 'crate', text: 'FADER ASKS ABOUT THE 4 A.M. TRACK. CRATE SAYS NOT YET.', ea: 'oo', eb: '..' },
    { a: 'fader', b: 'echo', text: 'FADER COUNTS IN. ECHO HEARD IT A BAR AGO.', ea: 'oO', eb: '^^' },
    { a: 'bars', b: 'moth', text: 'BARS COMES ON. MOTH IS ALREADY HERE.', ea: '..', eb: '**' },
    { a: 'bars', b: 'echo', text: 'BARS PLAYS ITS TONE. ECHO SAYS 1 KHZ. IT IS.', ea: 'oo', eb: '^^' },
  ];
  const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  /** The host's moments (or every moment for an unknown host). Pure. */
  const momentsFor = host => { const m = MOMENTS.filter(x => x.a === host); return m.length ? m : MOMENTS; };
  /** The nth moment for this host, in a fixed order per day (seed). Pure. */
  function momentFor(host, n, seed) {
    const list = momentsFor(host);
    return list[(hash(seed || '') + (n | 0)) % list.length];
  }

  // Each one's own day. The tell shows all day in the ghost's spare column; THE GREEN ROOM says why.
  const EGGS = [
    { id: 'boo', on: d => d.getMonth() === 9 && d.getDate() === 31, text: 'OCT 31. BOO\'S BIRTHDAY. THE HAT IS NOT OPTIONAL.' },
    { id: 'crate', on: d => d.getMonth() === 3 && d.getDay() === 6 && d.getDate() >= 15 && d.getDate() <= 21, text: 'RECORD STORE DAY. CRATE HAS BEEN UP SINCE SIX.' },
    { id: 'cat', on: d => d.getMonth() === 7 && d.getDate() === 8, text: 'INTERNATIONAL CAT DAY. CAT IS AWARE. CAT IS ON THE AMP.' },
    { id: 'echo', on: d => d.getMonth() === 3 && d.getDate() === 17, text: 'BAT APPRECIATION DAY. ECHO HEARD ABOUT IT.' },
    { id: 'moth', on: d => d.getMonth() === 11 && d.getDate() === 21, text: 'THE LONGEST NIGHT. MOTH HAS WAITED ALL YEAR.' },
    { id: 'pilot', on: d => d.getMonth() === 5 && d.getDate() === 21, text: 'THE SHORTEST NIGHT. PILOT IS ON ANYWAY.' },
    { id: 'switch', on: d => d.getMonth() === 4 && d.getDate() === 22, text: 'ETHERNET\'S BIRTHDAY (1973). SWITCH LIT ONE PORT FOR IT.' },
    { id: 'fader', on: d => d.getMonth() === 2 && d.getDate() === 9, text: 'WORLD DJ DAY. FADER DOES NOT TAKE THE DAY OFF.' },
    { id: 'bars', on: d => d.getMonth() === 10 && d.getDate() === 21, text: 'WORLD TELEVISION DAY. BARS IS ON EVERY CHANNEL.' },
  ];
  /** Today's egg for this one, or null. Pure. */
  function eggFor(id, d) {
    if (!(d instanceof Date) || isNaN(d)) return null;
    const e = EGGS.find(x => x.id === id && x.on(d));
    return e ? e.text : null;
  }

  // The tell: one glyph in the ghost's spare column (the 9th of the crown row). BOO has none.
  const TELL = { crate: '+', cat: '~', echo: ')', moth: '*', pilot: '^', switch: ':', fader: '!', bars: '#' };

  /** The rules (HARD STOP's): '' = fine, or why not. Pure. c = {moods, goodnight, musicOff, offAt, now, blocked}. */
  function gate(c) {
    if (!c) return 'off';
    if (c.moods === false) return 'moods';
    if (c.goodnight) return 'goodnight';
    if (c.musicOff) return 'musicoff';
    if (typeof c.offAt === 'number' && typeof c.now === 'number' && c.offAt - c.now <= LAST_MS) return 'last10';
    if (c.blocked) return 'blocked';
    return '';
  }
  /** A drop-by on the dashboard: the rules, and the decks idle 10+ min, on DECKS, a big window, switched on. Pure. */
  function visitGate(c) {
    const g = gate(c);
    if (g) return g;
    if (!c.on) return 'switch';
    if (c.small) return 'small';
    if (c.embed) return 'embed';
    if (c.view !== 'decks') return 'view';
    if (c.hidden) return 'hidden';
    if (c.playing) return 'music';
    if (!(c.idleMs >= IDLE_MS)) return 'idle';
    if (c.aside) return 'aside';
    return '';
  }
  /** The tell for this character now: on the drop / a long blend, or all day on its own day. '' otherwise. Pure. */
  function tell(id, vibe, d, why) {
    if (why || !TELL[id]) return '';
    if (vibe === 'chorus' || vibe === 'blend') return TELL[id];
    return eggFor(id, d) ? TELL[id] : '';
  }
  /** THE GREEN ROOM's "shut" line for a reason. Pure. */
  const SHUT = { goodnight: 'SHUT: EVERYONE WENT HOME (GOODNIGHT).', musicoff: 'SHUT AFTER MUSIC OFF. BACK TOMORROW.',
    last10: 'SHUT FOR THE LAST 10 MINUTES. THE NIGHT COMES FIRST.', blocked: 'SHUT WHILE A CALL, A CUE OR A WARNING IS UP.' };

  // ---------- drawing (the same B SHEET, dressed by characters.js) ----------
  const C = () => (typeof Characters !== 'undefined' ? Characters : null);
  const face = eyes => ['  .--.  ', ' / ' + (eyes || 'oo') + ' \\ ', '|      |', '|      |', ' \\/\\/\\/ '].join('\n');
  /** Character `id` with these eyes (and its tell in the spare column when asked), as text. Pure (needs Characters). */
  function draw(id, eyes, withTell) {
    const ch = C();
    let t = face(eyes);
    if (withTell && TELL[id]) { const L = t.split('\n'); L[0] = L[0] + TELL[id]; t = L.join('\n'); }
    return ch ? ch.dress(t, id) : t;
  }
  const FLIP = { '/': '\\', '\\': '/', v: '^', '^': 'v', '.': '\'', '\'': '.', _: '-' };
  /** Upside down (ECHO hangs from the truss): rows reversed, the slopes swapped; the eyes stay. Pure. */
  const flip = t => t.split('\n').reverse().map(r => [...r].map(c => FLIP[c] || c).join('')).join('\n');

  /** The END OF NIGHT scene: the host (the box's character), PILOT always, one more picked by the night. Pure. */
  const AFTER_EYES = { boo: '__', crate: '..', cat: '--', echo: '^^', moth: '..', pilot: 'oo', switch: '..', fader: '--', bars: '..' };
  function afterScene(night, host) {
    const h = NAME[host] ? host : 'boo';
    const rest = ORDER.filter(id => id !== h && id !== 'pilot').sort((x, y) => hash(night + x) - hash(night + y));
    const ids = h === 'pilot' ? ['pilot', rest[0], rest[1]] : [h, rest[0], 'pilot'];
    const pics = ids.map(id => draw(id, AFTER_EYES[id]).split('\n').map(r => r.padEnd(9)));
    const art = [0, 1, 2, 3, 4].map(i => pics.map(p => p[i]).join('  ').replace(/\s+$/, '')).join('\n');
    return { ids, art, lines: ids.map(id => NAME[id] + ' · ' + LORE[id].after) };
  }
  /** A character's card, as rows (the picture draws these). Pure. */
  function cardLines(id, d) {
    const k = NAME[id] ? id : 'boo';
    const c = C(), cast = c && c.CAST ? c.CAST.find(x => x.id === k) : null;
    const rows = [['name', NAME[k]], ['line', cast ? cast.line : ''], ['who', LORE[k].who]];
    PHASES.forEach(([p, label]) => rows.push([label, LORE[k][p]]));
    const egg = eggFor(k, d);
    if (egg) rows.push(['TODAY', egg]);
    return rows;
  }

  // ---------- #199 FUN ROUND TWO ----------
  // NOTES FROM THE GREEN ROOM: under AFTER CLOSE, two or three lines from the cast about the real night, from the END
  // OF NIGHT card's own numbers. Never a name or a title, never at the DJ's expense (a night that ran over gets no
  // line about it). The same night, the same notes. Pure.
  const FOUR = {
    caption: '4 A.M. CRATE REACHES INTO THE BACK.',
    room: 'IT RAN PAST 4 A.M. CRATE PLAYED THE TRACK. NOBODY SAW WHICH.',
    note: 'THE NIGHT RAN PAST 4 A.M. CRATE PLAYED THE TRACK.',
  };
  const num = x => typeof x === 'number' && isFinite(x) ? x : null;
  /** Did the music run past 4 a.m. (last music between 4 and 7 in the morning, this clock)? Pure. */
  const ranPastFour = to => { if (!num(to)) return false; const h = new Date(to).getHours(); return h >= 4 && h < 7; };
  function notes(c, night) {
    if (!c || typeof c !== 'object') return [];
    const cand = [], add = (who, text) => cand.push({ who, text });
    const ear = c.source === 'ear', tracks = num(c.tracks), mins = num(c.minutes);
    const tr = c.transitions && typeof c.transitions === 'object' ? c.transitions : {};
    const longest = tr.longest && num(tr.longest.bars), mixes = num(tr.count);
    const lo = num(c.bpmLow), hi = num(c.bpmHigh), sets = num(c.sets);
    const fired = c.cues && num(c.cues.fired), drops = c.byEar && num(c.byEar.drops);
    if (ear) add('echo', 'ECHO COUNTED THE WHOLE NIGHT BY EAR. RIGHT FIRST TIME.');
    if (ear && drops >= 3) add('moth', 'MOTH WAS THERE FOR ALL ' + drops + ' DROPS. EVERY ONE.');
    if (tracks >= 40) add('crate', 'CRATE CARRIED ' + tracks + ' TRACKS. NEVER COMPLAINED.');
    else if (tracks >= 2) add('crate', 'CRATE CARRIED ' + tracks + ' TRACKS. WANTED TO PICK ONE.');
    if (longest >= 32) add('fader', 'FADER IS STILL THINKING ABOUT A ' + Math.round(longest) + '-BAR BLEND.');
    if (mixes >= 8) add('switch', 'SWITCH COUNTED ' + mixes + ' MIXES. TOLD NOBODY.');
    if (sets >= 2) add('cat', 'CAT CHECKED EVERY CABLE BETWEEN ' + sets + ' SETS. ALL STILL IN.');
    if (lo != null && hi != null && hi - lo >= 25) add('echo', 'ECHO KEPT UP FROM ' + Math.round(lo) + ' TO ' + Math.round(hi) + ' BPM. UPSIDE DOWN.');
    if (c.hardStop && c.hardStop.kept === true) add('pilot', 'THE NEIGHBOURS CHECKED THEIR CLOCKS. ON TIME. A NOD.');
    if (fired === 1) add('moth', 'ONE CUE WENT. MOTH WAS RIGHT IN THE MIDDLE OF IT.');
    else if (fired >= 2) add('moth', 'MOTH WAS RIGHT IN THE MIDDLE OF ALL ' + fired + ' CUES.');
    if (Array.isArray(c.records) && c.records.length) add('boo', 'A NEW BOX RECORD. BOO KNEW BEFORE ANYONE.');
    if (mins >= 300) add('pilot', 'PILOT WAS ON FOR ALL ' + Math.floor(mins / 60) + ' HOURS. NOBODY NOTICED.');
    if (c.home) add('cat', 'A NIGHT AT HOME. CAT NEVER LEFT THE AMP.');
    const out = [];
    if (ranPastFour(c.to)) out.push(FOUR.note);
    const used = new Set(out.length ? ['crate'] : []);
    cand.sort((x, y) => hash(night + x.text) - hash(night + y.text));
    for (const n of cand) { if (out.length >= 3) break; if (!used.has(n.who)) { used.add(n.who); out.push(n.text); } }
    if (!out.length) out.push('PILOT WAS ON THE WHOLE TIME. NOBODY NOTICED. PERFECT.');
    return out;
  }
  /** The 4 a.m. caption on the dashboard: once a night, music playing at 4, a big window, the rules. Pure. */
  function fourGate(c) {
    const g = gate(c);
    if (g) return g;
    if (c.hour !== 4) return 'hour';
    if (!c.playing) return 'quiet';
    if (c.small) return 'small';
    if (c.embed) return 'embed';
    if (c.view !== 'decks') return 'view';
    if (c.hidden) return 'hidden';
    if (c.aside) return 'aside';
    if (c.seen) return 'seen';
    return '';
  }
  // THE GREEN ROOM's eggs: THE BLUETOOTH SPEAKER from the next room (every 11th moment), the wall's things (tap the
  // wall), and the good cushion (tap BOO five times).
  const SPEAKER = { text: 'THE NEXT ROOM: CONNECTED. CAT HAS NOTES. BOO MAKES A FACE.', cat: '><', rest: 'oO', every: 11 };
  const WALL_LINES = [
    'THE RIDER: ROOM TEMPERATURE WATER, NOT COLD. STILL WAITING.',
    'THE SETLIST: LAST WEEK\'S. NOBODY TOOK IT DOWN.',
    'LOST AND FOUND: FINAL_FINAL. STILL NOT OPENED. PRIVACY.',
    'ALSO IN LOST AND FOUND: FINAL_FINAL_2. AND USE THIS ONE.',
    'ONE GLOVE. NOBODY HAS EVER COME BACK FOR A GLOVE.',
  ];
  const CUSHION = { taps: 5, withinMs: 4000, text: 'BOO GETS UP. NOBODY TAKES THE CUSHION. BOO SITS BACK DOWN.' };
  /** Is moment number n THE BLUETOOTH SPEAKER's? Pure. */
  const speakerAt = n => (n | 0) % SPEAKER.every === SPEAKER.every - 1;

  const pure = { ORDER, NAME, LORE, PHASES, MOMENTS, EGGS, TELL, SHUT, LAST_MS, IDLE_MS, SHOW_MS, ROOM_IDLE_MS,
    phaseAt, phaseName, momentsFor, momentFor, eggFor, gate, visitGate, tell, face, draw, flip, afterScene, cardLines, hash,
    FOUR, ranPastFour, notes, fourGate, SPEAKER, WALL_LINES, CUSHION, speakerAt };
  if (typeof document === 'undefined') return pure;

  // ================================================================ the page
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
  const still = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const onScreen = sel => [...document.querySelectorAll(sel)].some(e => !e.hidden && e.textContent.trim() && e.getClientRects().length > 0);
  const BLOCKERS = typeof Asides !== 'undefined' && Asides.BLOCKERS ? Asides.BLOCKERS : ['.sf-stop', '.sf-hold', '#alert', '#showAlerts', '#crewCalls', '#cueLine', '.wx-ask'];
  const boxNow = () => Date.now() - ((typeof S !== 'undefined' && S && S.skew) || 0);
  const pickedId = () => { const c = C(); return c ? c.id : 'boo'; };

  /** The live rules on the dashboard, from what the page already has (no requests). */
  function live(withMoods) {
    const st = typeof S !== 'undefined' && S ? S.status : null;
    let on = null;
    try { on = typeof onNow === 'function' ? onNow() : null; } catch (e) {}
    return {
      moods: withMoods ? !(typeof Fun !== 'undefined' && !Fun.on) : true,
      goodnight: !!(st && st.goodnight),
      musicOff: !!(st && st.eon && st.eon === st.night),
      offAt: on && on.off ? on.off.at : null, now: on ? on.now : boxNow(),
      blocked: BLOCKERS.some(onScreen),
    };
  }

  const css = el('style');
  css.textContent = `
    .cast-room { position: fixed; inset: 0; z-index: 60; background: var(--bg, #000); color: var(--fg, #fff); overflow: auto;
      font-family: "JetBrains Mono", ui-monospace, Menlo, monospace; padding: 10px 12px 16px; }
    .cast-room[hidden], .cast-bar[hidden], .cr-plate[hidden] { display: none !important; }
    .cr-top { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
    .cr-top b { letter-spacing: .14em; font-size: 14px; }
    .cr-top .cr-when { color: var(--grey, #9a9a9a); font-size: 11px; letter-spacing: .1em; flex: 1; }
    .cr-top button, .cr-plate button { font: inherit; font-size: 12px; color: var(--fg, #fff); background: var(--bg, #000); border: 1px solid var(--fg, #fff); padding: 5px 10px; cursor: pointer; }
    .cr-wall { display: block; width: 100%; text-align: left; font: inherit; background: none; border: 0; padding: 0; cursor: pointer;
      color: var(--grey, #9a9a9a); font-size: 10px; letter-spacing: .06em; margin: 4px 0 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .eon-after .eon-notes { color: var(--fg, #fff); }
    .cr-zone { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 10px; padding: 4px 0; border-bottom: 1px solid var(--line, #333); }
    .cr-zone small { flex-basis: 100%; color: var(--grey, #9a9a9a); font-size: 10px; letter-spacing: .14em; }
    .cr-t { display: grid; justify-items: center; background: none; border: 1px solid transparent; color: var(--fg, #fff); padding: 2px 4px; cursor: pointer; min-width: 72px; }
    .cast-room > * { max-width: 860px; margin-left: auto; margin-right: auto; }
    .cr-t:focus-visible, .cr-t.on, .cr-t.on:hover { border-color: var(--fg, #fff); background: none; color: var(--fg, #fff); }
    .cr-t pre { margin: 0; font: 400 10px/10px "JetBrains Mono", ui-monospace, Menlo, monospace; text-align: left; pointer-events: none; }
    .cr-t pre.prop { color: var(--grey, #9a9a9a); }
    .cr-t b { font-size: 10px; letter-spacing: .12em; font-weight: 600; margin-top: 2px; }
    .cr-t i { font-style: normal; font-size: 10px; letter-spacing: .1em; color: var(--grey, #9a9a9a); min-height: 9px; }
    .cr-t.mo { border-color: var(--grey, #9a9a9a); }
    .cr-in { animation: cr-in .5s ease-out both; }
    @keyframes cr-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
    .cr-say { min-height: 2.6em; margin: 8px auto 4px; font-size: 12px; letter-spacing: .08em; }
    .cr-plate { border: 1px solid var(--fg, #fff); padding: 8px 10px; display: grid; gap: 4px; font-size: 12px; }
    .cr-plate b { letter-spacing: .14em; font-size: 14px; }
    .cr-plate small { color: var(--grey, #9a9a9a); letter-spacing: .08em; }
    .cr-plate .cr-acts { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
    @media (min-width: 900px) and (min-height: 640px) { .cr-t pre { font-size: 14px; line-height: 14px; } .cr-t b { font-size: 12px; } .cr-t { min-width: 110px; } .cr-zone { gap: 8px 22px; padding: 8px 0; } }
    @media (max-height: 480px) { .cast-room { padding: 6px 8px; } .cr-t pre { font-size: 8px; line-height: 8px; } .cr-t { min-width: 60px; } .cr-wall { display: none; } .cr-say { min-height: 1.4em; margin: 4px 0; } }
    .cast-guest { position: absolute; z-index: 4; margin: 0; font: 400 8px/8px "JetBrains Mono", ui-monospace, Menlo, monospace; color: var(--fg, #fff);
      pointer-events: none; opacity: 0; transition: opacity .8s ease; white-space: pre; }
    .cast-guest.in { opacity: 1; }
    .cast-bar { flex: 1 1 0; min-width: 0; margin-right: auto; color: var(--grey, #9a9a9a); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: .08em; }
    @media (prefers-reduced-motion: reduce) { .cr-in { animation: none; } .cast-guest { transition: none; } }
    .eon-after { margin-top: 14px; border: 1px solid var(--line, #222); padding: 12px 16px; display: grid; gap: 6px; }
    .eon-after small { color: var(--grey, #9a9a9a); letter-spacing: .12em; font-size: 11px; }
    .eon-after pre { margin: 0; font-size: 10px; line-height: 10px; }
    .eon-after div { color: var(--grey, #9a9a9a); font-size: 12px; }`;
  document.head.appendChild(css);

  // ---------------------------------------------------------------- THE GREEN ROOM
  // Where each one hangs out, with its prop (grey): ECHO hangs from the truss, CAT is on the warm amp, PILOT by the door.
  const SPOTS = [
    ['THE TRUSS', [['echo', '=|====|=', '', true], ['moth', ' ( * ) ', '']]],
    ['THE SHELF', [['bars', '.------.', '\'------\''], ['switch', '', '[::::::]'], ['fader', '', '|======|']]],
    ['THE FLOOR', [['boo', '', '[_couch_]'], ['cat', '', '[~AMP~~]'], ['crate', '', '========'], ['pilot', ' EXIT ', '']]],
  ];
  const WALL = 'ON THE WALL: A RIDER (ROOM TEMPERATURE WATER, NOT COLD) · A SETLIST · LOST AND FOUND: A USB STICK CALLED FINAL_FINAL';
  let room = null;
  function openRoom(note, day) {
    if (room) return true;
    const why = gate(Object.assign(live(false), { moods: true }));
    if (why) { if (note) note.textContent = 'THE GREEN ROOM IS ' + SHUT[why]; return false; }
    if (note) note.textContent = '';
    const d = day instanceof Date && !isNaN(day) ? day : new Date(boxNow()), phase = phaseAt(d);
    const root = el('div', 'cast-room'); root.dataset.booOnly = ''; // characters.js never re-dresses these: each tile is who it is
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'THE GREEN ROOM');
    const top = el('div', 'cr-top'), shut = el('button', null, 'CLOSE'); shut.type = 'button';
    top.append(el('b', null, 'THE GREEN ROOM'), el('span', 'cr-when', 'RIGHT NOW: ' + phaseName(phase)), shut);
    const say = el('div', 'cr-say'); say.setAttribute('role', 'status');
    const plate = el('div', 'cr-plate'); plate.hidden = true;
    const wall = el('button', 'cr-wall', WALL); wall.type = 'button'; wall.title = 'What is on the wall';
    root.append(top, wall);
    let wallN = 0, booTaps = [];
    wall.addEventListener('click', () => { poke(); say.textContent = WALL_LINES[wallN++ % WALL_LINES.length]; }); // #199 the wall's things
    const tiles = {};
    let k = 0;
    SPOTS.forEach(([label, who]) => {
      const z = el('div', 'cr-zone'); z.append(el('small', null, label));
      who.forEach(([id, above, below, upside]) => {
        const b = el('button', 'cr-t' + (still ? '' : ' cr-in')); b.type = 'button'; b.dataset.id = id;
        if (!still) b.style.animationDelay = (k++ * 140) + 'ms';
        const pic = el('pre'); pic.setAttribute('aria-hidden', 'true');
        const egg = eggFor(id, d);
        const paint = eyes => { const t = draw(id, eyes, !!egg); const out = upside ? flip(t) : t; if (pic.textContent !== out) pic.textContent = out; };
        paint('oo');
        if (above) { const p = el('pre', 'prop', above); p.setAttribute('aria-hidden', 'true'); b.append(p); }
        b.append(pic);
        if (below) { const p = el('pre', 'prop', below); p.setAttribute('aria-hidden', 'true'); b.append(p); }
        b.append(el('b', null, NAME[id]), el('i', null, egg ? 'TODAY' : id === pickedId() ? 'ON SCREEN' : ''));
        b.addEventListener('click', () => { showPlate(id); if (id === 'boo') cushion(); });
        tiles[id] = { b, paint };
        z.append(b);
      });
      root.append(z);
    });
    root.append(say, plate);
    document.body.appendChild(root);
    let touched = Date.now(), n = hash(d.toDateString()) % MOMENTS.length, moTimer = 0;
    const poke = () => { touched = Date.now(); };
    root.addEventListener('pointerdown', poke); root.addEventListener('keydown', poke); root.addEventListener('scroll', poke, true);
    function showPlate(id) {
      poke();
      Object.entries(tiles).forEach(([i, t]) => t.b.classList.toggle('on', i === id));
      const rows = cardLines(id, d), egg = eggFor(id, d);
      const pick = el('button', null, id === pickedId() ? 'ON THIS PHONE' : 'PUT ' + NAME[id] + ' ON THIS PHONE'); pick.type = 'button';
      pick.disabled = id === pickedId();
      pick.addEventListener('click', () => { const c = C(); if (c && c.pick(id)) { pick.textContent = 'ON THIS PHONE'; pick.disabled = true; Object.entries(tiles).forEach(([i, t]) => { const tag = t.b.querySelector('i'); if (tag && tag.textContent !== 'TODAY') tag.textContent = i === id ? 'ON SCREEN' : ''; }); } });
      const save = el('button', null, 'SAVE THE CARD'); save.type = 'button';
      save.addEventListener('click', () => saveCard(id, d));
      const acts = el('div', 'cr-acts'); acts.append(pick, save);
      plate.replaceChildren(el('b', null, NAME[id]), el('div', null, rows[1][1]), el('small', null, LORE[id].who),
        el('div', null, 'RIGHT NOW (' + phaseName(phase) + '): ' + LORE[id][phase]), ...(egg ? [el('div', null, 'TODAY: ' + egg)] : []),
        ...(id === 'crate' && fourTonight() ? [el('div', null, 'TONIGHT: ' + FOUR.room)] : []), acts);
      plate.hidden = false;
      tiles[id].paint('^^'); setTimeout(() => tiles[id] && tiles[id].paint('oo'), 1500);
      say.textContent = '';
      try { plate.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    }
    function cushion() {
      const t = Date.now();
      booTaps = booTaps.filter(x => t - x < CUSHION.withinMs).concat(t);
      if (booTaps.length < CUSHION.taps) return;
      booTaps = [];
      say.textContent = CUSHION.text;
      tiles.boo.paint('..'); setTimeout(() => tiles.boo && tiles.boo.paint('oo'), 3000);
    }
    let said = 0;
    function moment() {
      if (speakerAt(said++)) { // #199 THE BLUETOOTH SPEAKER, from the next room
        Object.entries(tiles).forEach(([id, t]) => { t.paint(id === 'cat' ? SPEAKER.cat : SPEAKER.rest); setTimeout(() => t.paint('oo'), 3000); });
        say.textContent = SPEAKER.text;
        return;
      }
      const m = MOMENTS[n++ % MOMENTS.length];
      Object.values(tiles).forEach(t => t.b.classList.remove('mo'));
      [[m.a, m.ea], [m.b, m.eb]].forEach(([id, eyes]) => { const t = tiles[id]; if (t) { t.b.classList.add('mo'); t.paint(eyes); setTimeout(() => { t.paint('oo'); t.b.classList.remove('mo'); }, 4200); } });
      say.textContent = m.text;
    }
    // the roll call: names as they arrive, then a moment now and then (not where less motion is asked)
    if (still) say.textContent = 'EVERYONE IS IN. TAP ONE.';
    else {
      ORDER.forEach((id, i) => setTimeout(() => { if (room) say.textContent = 'ROLL CALL: ' + ORDER.slice(0, i + 1).map(x => NAME[x]).join('. ') + '.'; }, 140 * i));
      setTimeout(() => { if (room && say.textContent.startsWith('ROLL CALL')) say.textContent = 'EVERYONE IS IN. TAP ONE.'; }, 140 * ORDER.length + 1600);
      moTimer = setInterval(() => { if (room && !document.hidden) moment(); }, 7000);
    }
    const watch = setInterval(() => {
      const why2 = gate(Object.assign(live(false), { moods: true }));
      if (why2 || Date.now() - touched > ROOM_IDLE_MS) close();
    }, 1000);
    function close() {
      clearInterval(watch); clearInterval(moTimer);
      root.remove(); room = null;
      document.removeEventListener('keydown', esc);
    }
    const esc = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    shut.addEventListener('click', close);
    room = { close, showPlate, moment };
    try { shut.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  // ---- SAVE THE CARD: 1080 x 1350, ink on black, like END OF NIGHT ----
  function wrap(g, text, max) {
    const out = []; let line = '';
    String(text).split(' ').forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; });
    if (line) out.push(line);
    return out;
  }
  function cardImage(id, d) {
    const W = 1080, H = 1350, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), F = (w, px) => w + ' ' + px + 'px "JetBrains Mono", monospace';
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.textBaseline = 'top';
    const rows = cardLines(id, d);
    g.fillStyle = '#fff'; g.font = F(600, 56);
    draw(id, 'oo', !!eggFor(id, d)).split('\n').forEach((l, i) => g.fillText(l, 72, 80 + i * 58));
    g.font = F(600, 96); g.fillText(rows[0][1], 470, 120);
    g.fillStyle = '#9a9a9a'; g.font = F(400, 24); g.fillText('THE CAST OF GHOST LINK', 474, 236);
    let y = 420;
    g.fillStyle = '#fff'; g.font = F(600, 34);
    wrap(g, rows[1][1], W - 144).forEach(l => { g.fillText(l, 72, y); y += 46; });
    y += 14; g.fillStyle = '#9a9a9a'; g.font = F(400, 28);
    wrap(g, rows[2][1], W - 144).forEach(l => { g.fillText(l, 72, y); y += 38; });
    y += 24;
    rows.slice(3).forEach(([k, v]) => {
      g.fillStyle = '#333'; g.fillRect(72, y, W - 144, 2); y += 14;
      g.fillStyle = '#9a9a9a'; g.font = F(400, 22); g.fillText(k, 72, y); y += 30;
      g.fillStyle = '#fff'; g.font = F(600, 28);
      wrap(g, v, W - 144).forEach(l => { g.fillText(l, 72, y); y += 36; });
      y += 10;
    });
    g.fillStyle = '#555'; g.font = F(400, 20);
    g.fillText('GHOST LINK · made with <3 in Boston, MA by Third Polar Arch', 72, H - 72);
    return new Promise(res => cv.toBlob(res, 'image/png'));
  }
  async function saveCard(id, d) {
    try { await document.fonts.load('600 20px "JetBrains Mono"'); } catch (e) {}
    const b = await cardImage(id, d);
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = 'ghostlink-' + id + '.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------------------------------------------------------------- DROPS BY (the dashboard, decks idle)
  const VISIT_KEY = 'castVisits';
  const visitsOn = () => { const v = store(VISIT_KEY); return v === '1' ? true : v === '0' ? false : pickedId() !== 'boo'; };
  let idleSince = 0, nextAt = 0, shown = null, count = 0;
  function visitTick() {
    try {
      const st = typeof S !== 'undefined' && S ? S.status : null;
      if (!st) return;
      const now = Date.now();
      const playing = Object.values(S.decks || {}).some(d => d && d.playing) || !!(st.music && st.music.on);
      if (playing) idleSince = 0; else if (!idleSince) idleSince = now;
      const view = typeof curView === 'function' ? curView() : '';
      const aside = document.getElementById('asideDecks');
      const ctx = Object.assign(live(true), {
        on: visitsOn(), small: innerHeight <= 480, embed: /[?&](embed|app)=/.test(location.search), view,
        hidden: document.hidden, playing, idleMs: idleSince ? now - idleSince : 0,
        aside: !!(aside && !aside.hidden) || !!document.querySelector('.rover'),
      });
      const why = visitGate(ctx);
      if (shown) {
        const stop = shown.g ? why : (gate(ctx) || (ctx.small || ctx.embed || ctx.view !== 'decks' || ctx.hidden || ctx.aside ? 'away' : '')); // the 4 a.m. caption plays over music
        if (stop || now > shown.until) leave();
        return;
      }
      if (fourTick(ctx)) return;
      if (why) { if (why === 'music' || why === 'idle') nextAt = 0; return; }
      if (!nextAt) nextAt = idleSince + IDLE_MS + (hash(st.night || '') % 120000); // the first one: 10 to 12 min into the quiet
      if (now < nextAt) return;
      if (!drop()) nextAt = now + 60000; // no room up top right now: try again in a minute
    } catch (e) { /* the dashboard carries on */ }
  }
  // #199 THE 4 A.M. TRACK: music still playing at 4 on the box's clock. Once a night, a big window only, the rules.
  const FOUR_KEY = 'cast4am';
  const nightNow = () => (typeof S !== 'undefined' && S && S.status && S.status.night) || '';
  const fourTonight = () => !!nightNow() && store(FOUR_KEY) === nightNow();
  function fourTick(ctx) {
    if (shown) return false;
    const c = Object.assign({}, ctx, { hour: new Date(boxNow()).getHours(), seen: fourTonight() || !nightNow() });
    if (fourGate(c)) return false;
    return four();
  }
  function four() {
    const bar = document.querySelector('#decks .deckbar');
    if (!bar || !bar.offsetParent) return false;
    if (nightNow()) store(FOUR_KEY, nightNow());
    const cap = el('span', 'cast-bar', FOUR.caption); cap.title = 'The 4 a.m. track (THE GREEN ROOM knows). Off with GHOST MOODS.';
    bar.insertBefore(cap, bar.firstChild);
    if (typeof Fun !== 'undefined' && Fun.flash) Fun.flash('oO', 4000);
    shown = { g: null, cap, until: Date.now() + SHOW_MS };
    return true;
  }
  function drop() {
    const host = pickedId(), m = momentFor(host, count, new Date(boxNow()).toDateString());
    const guest = m.a === host ? m.b : m.a;
    const g = el('pre', 'cast-guest'); g.dataset.booOnly = ''; g.setAttribute('aria-hidden', 'true');
    g.textContent = draw(guest, m.a === host ? m.eb : m.ea);
    g.style.visibility = 'hidden';
    document.body.appendChild(g);
    const spot = typeof Fun !== 'undefined' && Fun.gap ? Fun.gap(g.offsetWidth, g.offsetHeight) : null;
    const bar = document.querySelector('#decks .deckbar');
    if (!spot || !bar || !bar.offsetParent) { g.remove(); return false; }
    g.style.left = Math.round(spot.left) + 'px'; g.style.top = Math.round(spot.top) + 'px'; g.style.visibility = '';
    requestAnimationFrame(() => g.classList.add('in'));
    const cap = el('span', 'cast-bar', m.text); cap.title = 'THE CAST DROPS BY. Off: HELP, DISPLAY, CHARACTERS.';
    bar.insertBefore(cap, bar.firstChild);
    if (typeof Fun !== 'undefined' && Fun.flash) Fun.flash(m.a === host ? m.ea : m.eb, 4000);
    count++;
    shown = { g, cap, until: Date.now() + SHOW_MS };
    nextAt = Date.now() + 15 * 60000 + (hash(String(count) + (S.status && S.status.night)) % 600000); // 15 to 25 min apart
    return true;
  }
  function leave() {
    if (!shown) return;
    const s = shown; shown = null;
    s.cap.remove();
    if (!s.g) return; // the 4 a.m. caption has no guest
    s.g.classList.remove('in');
    setTimeout(() => s.g.remove(), still ? 0 : 900);
  }

  // ---------------------------------------------------------------- HELP → DISPLAY → CHARACTERS
  function mountHelp() {
    const pickEl = document.getElementById('charPick');
    if (!pickEl || pickEl.querySelector('.cast-acts')) return;
    const acts = el('div', 'buttons cast-acts');
    const open = el('button', null, 'THE GREEN ROOM'); open.type = 'button'; open.dataset.greenroom = '';
    open.title = 'The cast, hanging out: who is who, and a card to save';
    const vis = el('button'); vis.type = 'button'; vis.dataset.castVisits = '';
    vis.title = 'With the decks quiet for 10 minutes, one of the cast drops by the ghost now and then (never in a small window, never near the end of the night)';
    const note = el('span', 'note'); note.setAttribute('role', 'status');
    const label = () => { vis.textContent = 'THE CAST DROPS BY: ' + (visitsOn() ? 'ON' : 'OFF'); };
    vis.addEventListener('click', () => { store(VISIT_KEY, visitsOn() ? '0' : '1'); label(); if (!visitsOn()) leave(); });
    open.addEventListener('click', () => openRoom(note));
    acts.append(open, vis, note);
    pickEl.append(acts);
    label();
    pickEl.addEventListener('click', () => setTimeout(label, 0)); // picking one changes the default
  }

  // ---------------------------------------------------------------- END OF NIGHT: AFTER CLOSE
  function afterClose(mount, c) {
    if (!mount || !c || !c.night) return;
    if (c.hardStop && c.hardStop.kept == null) { mount.hidden = true; return; } // the night isn't over yet
    const ch = C(), host = ch ? ch.box : 'boo';
    const s = afterScene(c.night, host);
    const pre = el('pre'); pre.setAttribute('aria-hidden', 'true'); pre.textContent = s.art;
    mount.className = 'eon-after';
    const said = notes(c, c.night); // #199 NOTES FROM THE GREEN ROOM: the cast on the real night
    mount.replaceChildren(el('small', null, 'AFTER CLOSE'), pre, ...s.lines.map(l => el('div', null, l)),
      ...(said.length ? [el('small', null, 'NOTES FROM THE GREEN ROOM'), ...said.map(l => el('div', 'eon-notes', l))] : []));
    mount.hidden = false;
  }
  function endNight() {
    const mount = document.getElementById('afterClose');
    if (!mount) return;
    if (typeof EndNight !== 'undefined' && EndNight.card) afterClose(mount, EndNight.card);
    document.addEventListener('endnight:card', e => afterClose(mount, e.detail));
  }

  function start() {
    endNight();
    if (!document.getElementById('nowBody')) return; // the dashboard only from here
    mountHelp();
    setInterval(visitTick, 2000);
    if (typeof GOTO !== 'undefined') GOTO.push(['THE GREEN ROOM · the cast, who is who, a card to save', 'help/characters', 'green room cast lore who is who characters friends story card share save drops by visits']);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /** tellNow(vibe): fun.js's one question (the header ghost's spare column). '' whenever the rules say no. */
  function tellNow(vibe) {
    try {
      const id = pickedId(), d = new Date(boxNow());
      if (!TELL[id] || (vibe !== 'chorus' && vibe !== 'blend' && !eggFor(id, d))) return ''; // the cheap answer first (asked every 500 ms)
      return tell(id, vibe, d, gate(live(true)));
    } catch (e) { return ''; }
  }
  // open / drop / leave / card: from the console too (a drop-by now, skipping the wait; a given day; the screenshots use them)
  return Object.assign(pure, { tellNow, open: day => openRoom(null, day), drop, leave, four, roomOpen: () => !!room, plate: id => room && room.showPlate(id),
    moment: () => room && room.moment(),
    card: (id, day) => cardImage(NAME[id] ? id : 'boo', day instanceof Date ? day : new Date(boxNow())) });
})();
if (typeof module !== 'undefined') module.exports = Cast;
