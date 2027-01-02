'use strict';
// GHOST MOODS: a little life in the header ghost. All of it lives in this file and only touches the ghost.
// - Nods on the master deck's downbeat while music plays (instead of the slow float).
// - Eyes go ^ ^ for a few seconds when a new track goes on air; longer on round-number tracks (25, 50, 100...).
// - Tap the ghost: a happy face. He never talks (Richard, Nov 6): expressions only, words stay for the data.
// - Reacts (see face()): eyes follow the master deck, headphones while cueing, @@ on a loop, coffee after 3 a.m.,
//   shades on the drop, an eyebrow for a repeat, a wince on a tempo drift, sparkles on a long blend (readRoom).
// - Easter eggs (DECISIONS #63 lists them all; never on the public site): see eggs() below. Faces only, inside the
//   ghost, rare, never on top of the data, and off with GHOST MOODS like everything here.
// Off: STATUS → TOOLS → GHOST MOODS. Remembered per phone. Reduced-motion phones get no nod.
const Fun = (() => {
  let on = true;
  try { on = localStorage.getItem('fun') !== '0'; } catch (e) {}
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = $('ghost');
  // CHARACTERS (#182, characters.js): the page always writes BOO's own text; it is dressed on the way to the screen.
  const put = (el, t) => { if (typeof Characters !== 'undefined') Characters.put(el, t); else if (el.textContent !== t) el.textContent = t; };
  const read = el => typeof Characters !== 'undefined' ? Characters.read(el) : el.textContent;
  let happyUntil = 0, lastBeat = 0, seen = null;
  let pose = null, backT = 0; // GHOST DANCES (#92): the pose he's in (see onBeat below)
  const duo = Dance.duo(); let partner = null; // #291 TWO GHOSTS, ONE DANCE: the little one's answer (see danceBeat)
  const dancing = () => !!pose && performance.now() - lastBeat < 3000;

  // Small reactions, all inside the same 5-line ghost (one spare column on the right):
  //   eyes follow the MASTER deck (1/3 look left, 2/4 right) · ^^ new track · @@ master looping
  //   headphones while someone cues a deck that isn't on air · a sweat drop past 6% pitch · a coffee after 3 a.m.
  let shownFace = '', heldP = 0, heldAt = 0, candP = 0, candAt = 0, plainFace = '';
  // #291 (Dec 26 night: "ghost still doesn't go down to lower deck", "frozen and briefly not moving"). The players' flags
  // were unreliable that night (ON AIR stuck on a stopped deck, PLAY lagging the music, now and then no MASTER for
  // seconds), so the ghosts follow the best word there is: the MASTER deck, else the one ON AIR, else the one playing;
  // a deck whose beats are still arriving counts as playing whatever its flag says.
  function liveDeck(d, now) {
    if (!d || d.load !== 'LOADED') return false;
    const b = typeof beats !== 'undefined' && beats[d.player];
    return !!d.playing || !!(b && now - b.at < 2500);
  }
  function leadOf(decks, now) {
    const live = decks.filter(d => liveDeck(d, now));
    return live.find(d => d.master) || live.find(d => d.onAir) || live.find(d => d.player === heldP) || live[0] || null;
  }
  function face() {
    if (!on || !S.status || S.status.ghost !== 'linked' || S.status.goodnight) { shownFace = ''; roam(null); return; } // #174: asleep after GOODNIGHT
    const decks = Object.values(S.decks);
    // The XZ flips MASTER between its two decks every second or so while both play (Nov 7 box log), so hold on to
    // the last master for 4 s, and only move to a new one after it has been master for 2 s.
    const now0 = performance.now();
    const raw = leadOf(decks, now0); // #291: MASTER, else ON AIR, else the deck playing
    if (raw && raw.player !== heldP) { if (candP !== raw.player) { candP = raw.player; candAt = now0; } }
    else candP = 0;
    if (raw && (heldP === 0 || raw.player === heldP || now0 - candAt > 2000)) { heldP = raw.player; heldAt = now0; }
    const held = S.decks[heldP];
    if (!raw && (!held || !liveDeck(held, now0) || now0 - heldAt > 4000)) heldP = 0;
    const m = heldP && held && liveDeck(held, now0) ? held : raw;
    const cueing = decks.some(d => d.onAir) && decks.some(d => d.load === 'LOADED' && d.playing && !d.onAir);
    const hour = new Date(Date.now() - S.skew).getHours();
    const L = ['  .--.   ', ' / oo \\  ', '|      | ', '|      | ', ' \\/\\/\\/  '];
    let eyes = 'oo', pad = [' / ', ' \\ '];
    const smelly = m && sniff(m);
    const vibe = readRoom(decks, m);
    const egg = eggs(m, new Date(Date.now() - (S.skew || 0)));
    const sp = surprise(decks, m, vibe, now0);         // #300 GHOST SURPRISES (surprises.js): a rare moment, a milestone, the year's last seconds
    if (drag && drag.moved) eyes = 'Oo';
    else if (now0 < dizzyUntil) eyes = '@@';
    else if (now0 < peekUntil) eyes = '  ';           // #300: three quick taps, peekaboo
    else if (now0 < flashUntil) eyes = flashEyes;     // #174: a short face asked for by the page (MARK DROP, ALL GOOD, a cue's GO)
    else if (sp && sp.eyes) eyes = sp.eyes;
    else if (egg.eyes && egg.first) eyes = egg.eyes;  // a timed egg beats the happy face it came with
    else if (now0 < happyUntil) eyes = '^^';
    else if (egg.eyes) eyes = egg.eyes;
    else if (smelly) { eyes = '--'; L[0] = '  .--.  ~'; } // unimpressed, with a little stink line
    else if (vibe === 'wreck') eyes = '><';            // two tracks on air, drifting apart in tempo
    else if (vibe === 'chorus') eyes = '▀▀';           // shades on for the drop
    else if (vibe === 'repeat') { eyes = 'oO'; L[0] = "  .--. '"; } // one eyebrow up: played already tonight
    else if (vibe === 'blend') eyes = '**';            // a long, clean blend
    else if (m && m.info && m.info.looping) eyes = '@@';
    else if (m) pad = m.player % 2 ? [' /', '  \\ '] : [' /  ', '\\ '];
    L[1] = (pad[0] + eyes + pad[1]).padEnd(9);
    if (egg.hat) L[0] = HAT;
    if (egg.side) L[0] = L[0].slice(0, 8) + egg.side;
    // #189 TELLS (cast.js): the picked character's own mark in the spare column on the drop, a long blend, its own day.
    // Never BOO's (BOO has none), never over another mark, nothing when cast.js says the night needs the screen.
    let tl = ''; try { tl = typeof Cast !== 'undefined' && Cast.tellNow ? Cast.tellNow(vibe) : ''; } catch (e) {}
    if (tl && L[0].length <= 9 && (L[0][8] || ' ') === ' ') L[0] = L[0].slice(0, 8) + tl;
    if (egg.mid) L[2] = egg.mid;
    if (sp) { // #300: inside the same five lines; the spare column only where nothing else is
      if (sp.hat) L[0] = HAT;
      if (sp.phones) { L[0] = ' _.--._  '; L[1] = '[' + L[1].slice(1, 7) + '] '; } // #303 JAM: headphones on
      if (sp.mid) L[2] = sp.mid;
      if (sp.hem) L[4] = sp.hem;
      if (sp.side && L[sp.side[0]] && (L[sp.side[0]][8] || ' ') === ' ') L[sp.side[0]] = L[sp.side[0]].padEnd(8).slice(0, 8) + sp.side[1];
      if (sp.motion && sp.key !== spMotion && !still && !document.documentElement.classList.contains('still')) {
        spMotion = sp.key;
        try { g.animate(sp.motion === 'spin' ? [{ rotate: 'y 0deg' }, { rotate: 'y 360deg' }] : [{ opacity: 1 }, { opacity: 0.3, offset: 0.3 }, { opacity: 0.3, offset: 0.7 }, { opacity: 1 }], { duration: sp.motion === 'spin' ? 1200 : 2400, easing: 'ease-in-out' }); } catch (e) { /* no animation: the face is enough */ }
      }
    }
    if (cueing) { L[0] = ' _.--._  '; L[1] = '[' + L[1].slice(1, 7) + '] '; }
    if (m && Math.abs(m.pitch) > 6) L[1] = L[1].slice(0, 8) + "'";
    if (hour >= 3 && hour < 7) L[3] = '|      |c';
    plainFace = L.join('\n'); // #291: the little one gets its own steps on the same face
    if (dancing()) Dance.dress(L, pose); // GHOST DANCES (#92): body and hem, where the moods left them plain
    const t = L.join('\n');
    put(g, t);
    shownFace = t;
    roam(m);
  }

  // #300 GHOST SURPRISES (surprises.js, the owner's switch): what the engine wants drawn now, or null.
  let spMotion = '', peekUntil = 0;
  function surprise(decks, m, vibe, now) {
    if (typeof Surprises === 'undefined' || !Surprises.face) return null;
    try {
      const mixer = mixerHere();
      const air = decks.filter(d => d.playing && d.load === 'LOADED' && (d.onAir || !mixer));
      const inTempo = air.length === 2 && Math.abs(air[0].effectiveBpm - air[1].effectiveBpm) / Math.max(1, air[1].effectiveBpm) < 0.003;
      return Surprises.face({ t: Date.now() - (S.skew || 0), still, music: air.length > 0, m, vibe, air, inTempo,
        dj: (S.status && S.status.djName) || '', jam: (typeof window !== 'undefined' && window.GLJam) || null, keysMix: typeof keysMix === 'function' ? keysMix : null, camelot: typeof camelot === 'function' ? camelot : null });
    } catch (e) { return null; }
  }

  // READING THE ROOM (Nov 6): more reactions from the live data, faces only, about the music and never the DJ.
  //   chorus  shades for the first 8 s of a CHORUS / UP on the MASTER deck (needs rekordbox phrase analysis)
  //   repeat  one eyebrow up, 6 s in every 30, while the MASTER track was already played earlier tonight
  //   wreck   a wince while two playing decks are both ON AIR (needs a mixer) more than 1% apart in tempo, unsynced
  //   blend   sparkle eyes for 4 s once two decks have been on air together, in tempo, for 30 s
  // #280 SEEN LIVE: with no mixer on the DJ network (Dec 12-24: every night but one) the players never say ON AIR, so the
  // blend sparkle never came. Then a playing deck counts as heard, as the box does (Hub.decksOnAir). The wince still
  // needs the mixer's word: without it a DJ beatmatching in the headphones would look like a train wreck.
  const mixerHere = () => (S.devices || []).some(x => x.kind === 'MIXER');
  let blendSince = 0, blendShown = '', phraseKey = '', phraseAt = 0;
  function readRoom(decks, m) {
    if (!m) return null;
    const now = performance.now();
    const mixer = mixerHere();
    const air = decks.filter(d => d.playing && d.load === 'LOADED' && (d.onAir || !mixer));
    if (air.length === 2) {
      const [a, b] = air, off = Math.abs(a.effectiveBpm - b.effectiveBpm) / Math.max(1, b.effectiveBpm);
      const synced = (a.info && a.info.synced) || (b.info && b.info.synced);
      if (off > 0.01 && !synced && mixer) return 'wreck';
      if (off < 0.003) {
        blendSince = blendSince || now;
        const k = a.trackKey + '|' + b.trackKey;
        if (now - blendSince > 30000 && blendShown !== k) { blendShown = k; blendUntil = now + 4000; }
      } else blendSince = 0;
    } else blendSince = 0;
    if (now < blendUntil) return 'blend';
    try {
      const ph = typeof phraseNow === 'function' ? phraseNow(m, position(m)) : null;
      if (ph && ph.cur && /CHORUS|UP/.test(ph.cur.kind)) {
        // #280: one pair of shades per section. rekordbox splits a long chorus into many phrases (13 in a row on Dec 24),
        // and each split put the shades back on: the section starts where the run of the same kind starts.
        const k = m.trackKey + '|' + sectionStart(m, ph.cur);
        if (k !== phraseKey) { phraseKey = k; phraseAt = now; }
        if (now - phraseAt < 8000) return 'chorus';
      }
    } catch (e) { /* no phrases: no shades */ }
    // Played earlier tonight = logged more than 15 minutes ago (this play itself gets logged within a minute).
    const boxNow = Date.now() - (S.skew || 0);
    const again = !!m.title && S.played.some(t => t.title === m.title && (t.artist || '') === (m.artist || '') && boxNow - t.at > 15 * 60000);
    if (again && (now / 1000) % 30 < 6) return 'repeat';
    return null;
  }
  let blendUntil = 0;
  /** Where the run of phrases of this one's kind starts (CHORUS, CHORUS, CHORUS = one section). */
  function sectionStart(m, cur) {
    const st = S.structs && S.structs[m.player], ph = st && st.trackKey === m.trackKey && Array.isArray(st.phrases) ? st.phrases : null;
    if (!ph) return cur.startMs;
    const fam = k => Dance.sectionOf(k);
    let i = ph.findIndex(p => p.startMs === cur.startMs);
    if (i < 0) return cur.startMs;
    while (i > 0 && fam(ph[i - 1].kind) === fam(cur.kind)) i--;
    return ph[i].startMs;
  }

  // EASTER EGGS (#63). All quiet, all inside the same 5 lines. Timed ones show once per trigger:
  //   Konami code (keyboard)  party hat + ** for 8 s        10 taps on him in 5 s   dizzy @@ for 3 s
  //   1:11 / 11:11            ** (make a wish), 15 s        3:33 a.m.               OO wide awake (the ghost hour), 15 s
  //   4:20                    == with a little ~, 15 s      master at exactly 128.00 BPM   ++ dead on, 5 s (once a track)
  //   a title with ghost / boo / spooky / haunted / phantom on the master: OO and a ! for 6 s (once a track)
  //   the 100th (200th...) track tonight: party hat for 30 s
  // And all day: Oct 31 (Halloween, and GHOST LINK's birthday: day one of the project) = party hat + a grin; Friday the
  // 13th = a hockey mask; New Year's Eve: OO for the last 10 s of the year, then party hat + ** (hat until 00:15).
  const HAT = '  _/\\_   ';
  let eggT = { until: 0, eyes: '', hat: false, side: '', at: 0 }, dizzyUntil = 0, taps = [];
  const eggDone = new Set();
  function eggOnce(key, ms, eyes, o) {
    if (eggDone.has(key)) return;
    eggDone.add(key);
    if (eggDone.size > 200) eggDone.clear();
    const now = performance.now();
    eggT = { until: now + ms, eyes: eyes || '', hat: !!(o && o.hat), side: (o && o.side) || '', at: now };
  }
  const SPOOKY = /\b(ghosts?|ghostly|boo|spooky|haunt(ed|ing|s)?|phantoms?|poltergeist)\b/i;
  function eggs(m, d) {
    const now = performance.now(), h = d.getHours(), mi = d.getMinutes(), s = d.getSeconds(), h12 = h % 12 || 12;
    const mo = d.getMonth() + 1, day = d.getDate(), stamp = d.toDateString() + ' ' + h + ':' + mi;
    if (s < 15) {
      if (mi === 11 && (h12 === 1 || h12 === 11)) eggOnce('wish ' + stamp, 15000, '**');
      else if (h === 3 && mi === 33) eggOnce('ghost hour ' + stamp, 15000, 'OO');
      else if (h12 === 4 && mi === 20) eggOnce('420 ' + stamp, 15000, '==', { side: '~' });
    }
    if (m && m.playing && Math.abs((m.effectiveBpm || 0) - 128) < 0.005) eggOnce('128 ' + m.trackKey + ' ' + m.pitch, 5000, '++');
    if (m && m.title && SPOOKY.test(m.title)) eggOnce('spooky ' + m.trackKey, 6000, 'OO', { side: '!' });
    const e = { eyes: '', hat: false, side: '', mid: '', first: false };
    if (now < eggT.until) { e.eyes = eggT.eyes; e.hat = eggT.hat; e.side = eggT.side; e.first = true; }
    // the calendar
    if (mo === 10 && day === 31) { e.hat = true; e.mid = '|  ww  | '; }
    else if (d.getDay() === 5 && day === 13) e.mid = '| .  . | ';
    if (mo === 12 && day === 31 && h === 23 && mi === 59 && s >= 50) e.eyes = e.eyes || 'OO';
    if (mo === 1 && day === 1 && h === 0 && mi < 15) { e.hat = true; if (mi === 0) e.eyes = e.eyes || '**'; }
    return e;
  }
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let konami = 0;
  document.addEventListener('keydown', e => {
    if (!on || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    konami = k === KONAMI[konami] ? konami + 1 : k === KONAMI[0] ? 1 : 0;
    if (konami === KONAMI.length) { konami = 0; eggDone.delete('konami'); eggOnce('konami', 8000, '**', { hat: true }); face(); }
  });

  // TWO GHOSTS (Richard, Nov 8: "love how he floats down but hate the open space ... have him multiply"). The one up
  // top never leaves now. While music plays, a little copy splits off and floats down to the MASTER deck: on top of
  // its tile (tiles / waves) or in the top-right corner of its row in STACKED (the far future of the waveform), so it
  // never covers the playhead or the numbers. On rare occasions the two say hi, and now and then the little one pops
  // up to visit. Drag the little one anywhere (it parks there for a while, out of the way, then floats back); tap it
  // for a boop; drop it on the big one and they both light up. GHOST: STAYS UP TOP turns the little one off;
  // GHOST SIZE sets both. Remembered per phone.
  let mode = 'roam';
  try { mode = localStorage.getItem('ghostMode') === 'corner' ? 'corner' : 'roam'; } catch (e) {}
  const SIZES = { S: 0.8, M: 1, L: 1.4, XL: 1.9 };
  let size = 'M';
  try { const s0 = localStorage.getItem('ghostSize'); if (SIZES[s0]) size = s0; } catch (e) {}
  function applySize() {
    const k = SIZES[size];
    g.style.fontSize = 10 * k + 'px'; g.style.lineHeight = 10 * k + 'px';
    if (rover) { const f = 8 * k * roverFit; rover.style.fontSize = f + 'px'; rover.style.lineHeight = f + 'px'; }
  }
  let lastSpot = null, lastSpotAt = 0, roverFit = 1, slotRow = null, slotMode = 'all', slotW = 0;
  const GHOST_MIN = 5; // #325: the little one's smallest font (px a line, 5 lines): under it he can't be made out on a phone
  // Where someone parked the little one (fractions of the window), kept across reloads: on a small desktop window
  // beside Resolume you park it once where it covers nothing. Drop it on the big one to send it back to the decks.
  const loadPark = () => { try { const p = JSON.parse(localStorage.getItem('ghostPark') || 'null'); return p && p.fx >= 0 && p.fy >= 0 ? p : null; } catch (e) { return null; } };
  const savePark = p => { try { p ? localStorage.setItem('ghostPark', JSON.stringify(p)) : localStorage.removeItem('ghostPark'); } catch (e) {} };
  let rover = null, parked = loadPark(), parkedUntil = Infinity, rdrag = null, roverFace = null, roverFaceUntil = 0;
  let visitUntil = 0, nextChat = performance.now() + 90000 + Math.random() * 120000;
  const faceWith = (t, eyes) => { const L = t.split('\n'); if (L[1]) L[1] = L[1].replace(/^(\s*[/\\]?\s*)(..)/, (m0, a) => a + eyes); return L.join('\n'); };
  function setRoverFace(eyes, ms) { roverFace = eyes; roverFaceUntil = performance.now() + ms; }

  function perch(m) {
    const onDecks = !location.hash || location.hash.startsWith('#decks');
    if (!(on && mode === 'roam' && m && onDecks)) return null;
    const w = rover ? rover.offsetWidth : 40, h = rover ? rover.offsetHeight : 35;
    const row = DV.mode === 'stack' && document.querySelector(`#stack [data-player="${m.player}"]`);
    // EVERY DECK FITS (app.js FIT): the line under each waveform is the deck's facts (he'd cover the time left), so
    // until Nov 21 he stayed home there: that's why GOES TO THE DECKS never showed in a small STACKED window (a club
    // Nov 20, switched on all night). #90: he sits in the top-left corner of the master deck's waveform, the part
    // already played (the playhead is in the middle), sized to about half its height. Under 16 px: he stays home.
    // a club, Nov 28 ("little ghost over waveform"): the played half is where the DJ checks phase, loops and cues while
    // beatmatching. In FIT he stays home again; the corner of the window is his.
    // #278 (Dec 24, a part window: "the little deck ghost doesn't load"): staying home meant he never came out in
    // the window people actually use. Now he sits in a free gap of the DECKS bar (left of LAYOUT), sized to the bar,
    // covering no waveform, no title and no time; no gap wide enough: he stays home as before.
    // #291 (Dec 26 night: "ghost still doesn't go down to lower deck"): in the bar he sat by the top deck whichever
    // deck played. Now he sits on the line under the deck he follows, in a free gap between its words (ON AIR /
    // MASTER, the title, the numbers), sized to the gap; no gap there: the bar as before.
    if (row && FIT.on) return rowSpot(row) || barSpot();
    if (row && !row.hidden && row.offsetParent) { // STACKED with its waveform row showing
      // Bottom right of its row, sitting on the status line under the waveform. a club Nov 8 (small desktop window):
      // at the top right it covered the waveform. In a short row it shrinks so it overlaps the waveform by <= 8 px.
      const r = row.getBoundingClientRect(), cv = row.querySelector('canvas');
      const free = cv ? Math.max(0, r.bottom - cv.getBoundingClientRect().bottom) : h;
      const full = 40 * SIZES[size]; // its height at this size, unshrunk
      // Home test Nov 10: it still hung over the second waveform. Now it never overlaps: it fits in the space under
      // the waveform, and when that's too small to see (under 14 px) it stays up with the big one instead.
      if (free < 14) return null;
      const fit = Math.max(0.3, Math.min(1, free / full));
      if (Math.abs(fit - roverFit) > 0.02) { roverFit = fit; applySize(); }
      return { left: r.right + scrollX - (rover ? rover.offsetWidth : w) - 4, top: r.bottom + scrollY - (rover ? rover.offsetHeight : h) - 1 };
    }
    if (roverFit !== 1) { roverFit = 1; applySize(); }
    const t = tiles[m.player];
    if (!t || t.root.hidden || !t.root.offsetParent) return null;
    const r = t.root.getBoundingClientRect();
    return { left: r.left + scrollX + r.width / 2 - w / 2, top: r.top + scrollY + 4 };
  }
  /** #278: the first free gap in the DECKS bar for the little one (page coordinates, he's shrunk to the bar), or null. */
  function barSpot() {
    const bar = document.querySelector('#decks .deckbar');
    if (!bar || !bar.offsetParent) return null;
    const br = bar.getBoundingClientRect();
    const fit = Math.max(0.3, Math.min(1, (br.height - 2) / (40 * SIZES[size])));
    if (br.height < 16 || 8 * SIZES[size] * fit < GHOST_MIN) return null; // #325: never a speck
    const f = 8 * SIZES[size] * fit, w = Math.ceil(f * 0.62 * 9) + 8, h = f * 5;
    // the ink, not the boxes: a text line in the bar stretches across the room it may take
    const ink = e => { if (e.tagName === 'BUTTON') return e.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const blocks = [...bar.children].filter(c => !c.hidden && c.getClientRects().length && (c.tagName === 'BUTTON' || c.textContent.trim()))
      .map(ink).filter(r => r.width > 0 && r.height > 0).sort((a, b) => a.left - b.left);
    let x = br.left + 4;
    for (const r of blocks) {
      if (r.left - x >= w + 8) break; // this gap fits
      x = Math.max(x, r.right + 6);
    }
    if (x + w > Math.min(br.right, innerWidth) - 4) return null;
    if (Math.abs(fit - roverFit) > 0.02) { roverFit = fit; applySize(); }
    return { left: x + 2 + scrollX, top: br.top + (br.height - h) / 2 + scrollY };
  }
  /** #291: the words line under the deck he follows. #325 (Jan 1, Richard's iPhone: "CLU[ghost]BU REMIX", and "Ghost is
   * tiny. Lmao"): hunting for a gap between the words missed in Safari (a title that wraps, numbers that change width)
   * and squeezed him to a few pixels. Now the line gives him his own slot: a column at its right end (padding on that
   * row's words, .gslot in app.css), so the words wrap before it and never under him, and he is at least GHOST_MIN px
   * a line (5 lines) to be seen on a phone. A line too short for that: the DECKS bar, else he stays home. */
  function rowSpot(row) {
    const st = row.querySelector('.st');
    if (!st || row.hidden || !st.offsetParent) return null;
    const k = SIZES[size];
    if (slotRow !== row || slotW !== innerWidth) { slotOff(); slotMode = 'all'; slotW = innerWidth; }
    // 'all': a column the whole height of the words; if that pushes the numbers onto a line of their own, 'title':
    // a column beside the title's lines only (the numbers keep their line)
    for (const mode of slotMode === 'all' ? ['all', 'title'] : ['title']) {
      const band = mode === 'all' ? st : st.querySelector('.stt');
      if (!band || !band.getClientRects().length) continue;
      const f = Math.min(8 * k, (band.getBoundingClientRect().height - 2) / 5);
      if (f < GHOST_MIN || st.getBoundingClientRect().width < 200) continue;
      const fit = f / (8 * k);
      if (Math.abs(fit - roverFit) > 0.02) { roverFit = fit; applySize(); }
      const w = Math.max(rover ? rover.offsetWidth : 0, Math.ceil(f * 0.6 * 9) + 6), h = rover ? rover.offsetHeight : f * 5;
      const slot = w + 6, cls = mode === 'all' ? 'gslot' : 'gslot-t';
      if (!row.classList.contains(cls) || row.style.getPropertyValue('--gslot') !== slot + 'px') {
        const sn = st.querySelector('.sn'), y0 = sn && sn.getBoundingClientRect().top;
        slotOff(); slotRow = row; row.classList.add(cls); row.style.setProperty('--gslot', slot + 'px');
        if (mode === 'all' && sn && Math.abs(sn.getBoundingClientRect().top - y0) > 2) { slotMode = 'title'; slotOff(); slotRow = row; continue; }
      }
      slotMode = mode;
      const r = band.getBoundingClientRect(), sr = st.getBoundingClientRect(); // with the slot
      return { left: Math.round(sr.right - slot + (slot - w) / 2) + scrollX, top: Math.round(r.top + (r.height - h) / 2) + scrollY, slot: row };
    }
    return null;
  }
  function slotOff() { if (slotRow) { slotRow.classList.remove('gslot', 'gslot-t'); slotRow.style.removeProperty('--gslot'); slotRow = null; } }
  function home() { const r = g.getBoundingClientRect(); return { left: r.left + scrollX + 4, top: r.top + scrollY + 4 }; }
  // THE VISIT (#106, a club Nov 21: "small ghost is going behind the GHOST LINK logo text when popping up to the top").
  // He used to land right after the big one, which is where the wordmark is. Now he lands in the first free gap of
  // the top bar to the right of the big one (after the wordmark, between the tabs and the link, wherever it fits at
  // this window size), level with the big one. No gap wide enough (a narrow phone): no visit, they just say hi.
  function visitSpot() { return rover ? gapFor(rover.offsetWidth, rover.offsetHeight) : null; }
  /** The first free gap of w x h in the top bar right of the big one (page coordinates), or null. #189: the cast's drop-by too. */
  function gapFor(w, h) {
    const hb = g.getBoundingClientRect(), bar = g.parentElement.getBoundingClientRect();
    const top = hb.top + 4;
    // the ink, not the boxes: the wordmark's button stretches across its whole grid column
    const ink = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const blocks = [...g.parentElement.querySelectorAll('.mark, nav a, .link')]
      .map(ink)
      .filter(r => r.width > 0 && r.height > 0 && r.bottom > top && r.top < top + h)
      .sort((a, b) => a.left - b.left);
    let x = hb.right + 6;
    for (const r of blocks) {
      if (r.right + 6 <= x) continue;
      if (r.left >= x + w + 6) break;
      x = r.right + 8;
    }
    if (x + w > Math.min(bar.right, innerWidth) - 4) return null;
    return { left: x + scrollX, top: top + scrollY };
  }
  /** Pop up to visit the big one for ms (also from the console: Fun.visit()). False = no room up top right now. */
  function visit(ms) {
    if (!rover || parked || rdrag || !visitSpot()) return false;
    visitUntil = performance.now() + ms; setRoverFace('^^', ms); happy(ms);
    return true;
  }

  function roam(m) {
    const now = performance.now();
    // #174: the little one belongs to DECKS. On any other tab he is put away at once (he sat on NETWORK's numbers
    // for 4 s, and for good when parked); a parked one comes back with DECKS.
    const onDecks = typeof curView === 'function' ? curView() === 'decks' : (!location.hash || location.hash.startsWith('#decks'));
    if (rover) rover.style.visibility = onDecks ? '' : 'hidden';
    let spot = perch(m);
    if (spot) { lastSpot = spot; lastSpotAt = now; }
    else if (rover && onDecks && now - lastSpotAt < 4000) spot = lastSpot; // a blip (master flip, a re-render): stay put
    if (!spot && !parked) {
      slotOff(); // #325
      if (rover) {
        // float back up into the big one, then go
        const h0 = home(); rover.style.left = h0.left + 'px'; rover.style.top = h0.top + 'px'; rover.style.opacity = '0';
        const r0 = rover; rover = null; setTimeout(() => r0.remove(), 1400);
      }
      return;
    }
    if (!rover) {
      rover = el('pre', 'ghost rover'); rover.setAttribute('aria-hidden', 'true');
      const h0 = home(); rover.style.left = h0.left + 'px'; rover.style.top = h0.top + 'px'; rover.style.opacity = '0';
      document.body.appendChild(rover); applySize(); hookRover(rover);
      rover.getBoundingClientRect(); rover.style.opacity = '1';
      spot = perch(m) || spot;
    }
    // Rare moments between the two.
    if (now > nextChat && !rdrag && !parked) {
      nextChat = now + 150000 + Math.random() * 240000;
      if (Math.random() < 0.5 || !visit(3500)) { setRoverFace('^^', 2500); setTimeout(() => happy(1800), 700); } // hi / hi back
    }
    let text = read(g);
    if (dancing() && partner && plainFace && shownFace && text === shownFace) text = Dance.dress(plainFace.split('\n'), partner).join('\n'); // #291 TWO GHOSTS, ONE DANCE
    if (roverFace && now < roverFaceUntil) text = faceWith(text, roverFace);
    put(rover, text);
    if (rdrag) return;
    const vs = !parked && now < visitUntil ? visitSpot() : null;
    rover.classList.toggle('visiting', !!vs);
    const at = parked ? { left: Math.max(2, Math.min(innerWidth - rover.offsetWidth - 2, parked.fx * innerWidth)) + scrollX,
                          top: Math.max(0, Math.min(innerHeight - rover.offsetHeight - 2, parked.fy * innerHeight)) + scrollY } : (vs || spot);
    if (!(at && at.slot && at.slot === slotRow)) slotOff(); // #325: his slot only while he sits in it
    if (!at) return;
    rover.style.left = Math.round(at.left) + 'px';
    rover.style.top = Math.round(at.top) + 'px';
  }

  function hookRover(r) {
    r.style.touchAction = 'none';
    r.addEventListener('pointerdown', e => {
      const b = r.getBoundingClientRect();
      rdrag = { x: e.clientX, y: e.clientY, l: b.left + scrollX, t: b.top + scrollY, moved: false };
      r.style.transition = 'none';
      try { r.setPointerCapture(e.pointerId); } catch (err) {}
      e.stopPropagation();
    });
    r.addEventListener('pointermove', e => {
      if (!rdrag) return;
      const dx = e.clientX - rdrag.x, dy = e.clientY - rdrag.y;
      if (!rdrag.moved && Math.hypot(dx, dy) < 6) return;
      if (!rdrag.moved) { rdrag.moved = true; setRoverFace('Oo', 60000); }
      const maxL = document.documentElement.scrollWidth - r.offsetWidth - 2;
      r.style.left = Math.max(2, Math.min(maxL, rdrag.l + dx)) + 'px';
      r.style.top = Math.max(scrollY, rdrag.t + dy) + 'px';
    });
    const up = () => {
      if (!rdrag) return;
      const moved = rdrag.moved; rdrag = null;
      r.style.transition = '';
      if (!moved) { setRoverFace('><', 600); setTimeout(() => setRoverFace('^^', 1400), 600); return; } // boop
      const b = r.getBoundingClientRect(), hb = g.getBoundingClientRect();
      if (Math.hypot(b.left - hb.left, b.top - hb.top) < 70) { // dropped on the big one
        parked = null; savePark(null); setRoverFace('^^', 2500); happy(2500); return;
      }
      parked = { fx: b.left / innerWidth, fy: b.top / innerHeight }; savePark(parked);
      setRoverFace('^^', 1200);
    };
    r.addEventListener('pointerup', up);
    r.addEventListener('pointercancel', up);
  }
  function roamLabel() {
    document.querySelectorAll('[data-roam]').forEach(b => { b.textContent = 'GHOST: ' + (mode === 'roam' ? 'GOES TO THE DECKS' : 'STAYS UP TOP'); });
    document.querySelectorAll('[data-gsize]').forEach(b => { b.textContent = 'GHOST SIZE: ' + size; });
  }
  document.querySelectorAll('[data-roam]').forEach(b => b.addEventListener('click', () => {
    mode = mode === 'roam' ? 'corner' : 'roam';
    try { localStorage.setItem('ghostMode', mode); } catch (e) {}
    parked = null; savePark(null); roamLabel();
  }));
  document.querySelectorAll('[data-gsize]').forEach(b => b.addEventListener('click', () => {
    const k = Object.keys(SIZES); size = k[(k.indexOf(size) + 1) % k.length];
    try { localStorage.setItem('ghostSize', size); } catch (e) {}
    applySize(); roamLabel();
  }));
  roamLabel(); applySize();
  // SMELLS RIPS (STATUS → TOOLS, or the owner's GHOST SMELLS RIPS: WHERE = EVERY SCREEN): when the MASTER track looks
  // ripped he goes unimpressed for 6 s in every 20 while it plays. About the file, never the DJ, never in words. Only
  // what the player reports: title, artist, album, label, genre, the file's comment tag, and its bitrate. ripLooks is
  // pure (src/test/js/seenlive280.test.js reads it from this file).
  // #280 SEEN LIVE: it never fired live because it was only ever on per phone (the booth's browser never had it on), and
  // ".com" / "www." in a comment also counted, so a store's own "Purchased at ..." note looked like a rip. Now the
  // converter and download sites are named (the Dec 24 night: 52 of 127 tracks carried one in their comment tag), the
  // owner can turn it on for every screen, and a phone's own switch still wins.
  // ripLooks: begin
  const RIP_SITES = /spotisongdownloader|spoti(fy)?[- ]?down(loader)?|spotdl|spotimate|soundloaders|mediahuman|4kdownload|klickaud|y2mate|ytmp3|yt1s|yt5s|ytbmp3|320ytmp3|mp3juices?|tubidy|notube|cnvmp3|ezmp3|savefrom|snapsave|ssyoutube|onlymp3|flvto|loader\.to|yout\.com|convert2mp3|mp3convert|sclouddownloader|soundcloud(mp3|downloader)|scdownloader|sc-?downloader/i;
  const RIP_WORDS = /free\s*(download|dl)\b|\[free\]|\(free\)|320\s?kbps|\bkbps\b|[(\[]official (music |lyrics? )?(video|audio)( video)?[)\]]|[(\[]lyrics?( video)?[)\]]|\(audio\)|\bvisuali[sz]er\b/i;
  // #291 (Dec 26 night): download-site watermarks in the title itself ("<title> Acesse: www.<site>.com.br - WhatsApp:
  // (64) 9xxxx-xxxx") never counted: a web address in the track's own name (title, artist, album; a store's address
  // in the comment tag still doesn't count), or a promo in any of them: WhatsApp, a phone number, "Acesse" / "Baixe"
  // (visit / download), a few big download sites by name, a file type in brackets.
  const RIP_ADDR = /\bwww\.|https?:\/\/|[a-z0-9-]{2,}\.(com|net|org|info|biz|xyz|top|site|online|club|ru)(\.[a-z]{2})?(?![a-z])/i;
  const RIP_PROMO = /whats\s?app|\bwpp\b|\bzap\s*:|\bacess[ea]m?\b|\bbaix(e|ar|em)\b|\bdescarga(r)?\s+gratis|suamusica|sua m[uú]sica\.|palco\s?mp3|\(\d{2,3}\)\s?\d{4,5}[-\s.]?\d{4}\b|\b9\d{4}-\d{4}\b|\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,5}[\s-]?\d{4}\b|[(\[](mp3|m4a|webm|128k|320k)[)\]]/i;
  function ripLooks(d) {
    if (!d) return false;
    const i = d.info || {};
    // Very low quality counts too: 160 kbps or less (a 128 kbps rip). Lossless files report 1411 and up.
    if (i.bitRate > 0 && i.bitRate <= 160) return true;
    const text = [d.title, d.artist, i.album, i.label, i.genre, i.comment].filter(Boolean).join(' | ');
    const name = [d.title, d.artist, i.album].filter(Boolean).join(' | ');
    return RIP_SITES.test(text) || RIP_WORDS.test(text) || RIP_PROMO.test(text) || RIP_ADDR.test(name);
  }
  // ripLooks: end
  let ripsPhone = null; // '1' on, '0' off on this phone, null = follow the box
  try { ripsPhone = localStorage.getItem('rips'); } catch (e) {}
  const ripsOn = () => ripsPhone === '1' || (ripsPhone !== '0' && !!(S.status && S.status.way && S.status.way['ghost.rips'] === 'all'));
  function sniff(d) {
    if (!ripsOn() || !ripLooks(d)) return false;
    return (performance.now() / 1000) % 20 < 6;
  }
  function ripLabel() { document.querySelectorAll('[data-rips]').forEach(b => { b.textContent = 'GHOST SMELLS RIPS: ' + (ripsOn() ? 'ON' : 'OFF'); }); }
  document.querySelectorAll('[data-rips]').forEach(b => b.addEventListener('click', () => {
    ripsPhone = ripsOn() ? '0' : '1';
    try { localStorage.setItem('rips', ripsPhone); } catch (e) {}
    ripLabel(); face();
  }));
  ripLabel();
  setInterval(ripLabel, 5000); // the owner's EVERY SCREEN arrives with the box's status

  /** #174: one short face from outside this file (Fun.flash('^^', 2000)). Faces only; nothing with GHOST MOODS off. */
  let flashEyes = '', flashUntil = 0;
  function flash(eyes, ms) { if (!on || !/^.{2}$/u.test(eyes || '')) return; flashEyes = eyes; flashUntil = performance.now() + Math.min(ms || 2000, 5000); face(); }
  function happy(ms) {
    happyUntil = performance.now() + ms;
    face();
  }

  // TOUCH (Richard, Nov 6): pick him up and drag him around the top bar; let go and he springs back home with a little
  // overshoot. He can't leave the top bar, so he never ends up over the decks. A tap without dragging = happy face.
  // WANDER: while nobody holds him he drifts a few pixels around his own spot now and then, and always comes home.
  let drag = null, dragged = false;
  g.style.touchAction = 'none';
  let pressT = 0, pressed = false; // #300: a long press plays one of the rare moments now (asked for: GHOST MOODS is enough)
  g.addEventListener('pointerdown', e => {
    if (!on) return;
    clearTimeout(pressT);
    pressT = setTimeout(() => { if (drag && !drag.moved && typeof Surprises !== 'undefined' && Surprises.play && Surprises.engine && Surprises.engine.st && Surprises.engine.st.on) { pressed = true; Surprises.play(Date.now() - (S.skew || 0), still); face(); } }, 900);
    const t = g.style.translate; g.style.transition = 'none'; g.style.translate = '';
    const home = g.getBoundingClientRect(), bar = g.parentElement.getBoundingClientRect();
    g.style.translate = t;
    drag = { x: e.clientX, y: e.clientY, moved: false,
      minX: bar.left - home.left + 2, maxX: bar.right - home.right - 2, minY: bar.top - home.top, maxY: bar.bottom - home.bottom };
    try { g.setPointerCapture(e.pointerId); } catch (err) {}
  });
  g.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) { drag.moved = true; clearTimeout(pressT); face(); }
    const cx = Math.max(drag.minX, Math.min(drag.maxX, dx)), cy = Math.max(drag.minY, Math.min(drag.maxY, dy));
    g.style.translate = cx + 'px ' + cy + 'px';
  });
  const letGo = () => {
    clearTimeout(pressT);
    if (!drag) return;
    dragged = drag.moved;
    drag = null;
    g.style.transition = still ? 'none' : 'translate .7s cubic-bezier(.34,1.56,.64,1)';
    g.style.translate = '';
    if (dragged) happy(1200);
  };
  g.addEventListener('pointerup', letGo);
  g.addEventListener('pointercancel', letGo);
  setInterval(() => {
    if (!on || still || drag || document.hidden || Math.random() < 0.4) return;
    if (document.documentElement.classList.contains('still')) return; // #206: nothing playing, nothing heard: he rests (no wandering)
    const home = Math.random() < 0.35;
    g.style.transition = 'translate 2.4s ease-in-out';
    g.style.translate = home ? '' : Math.round(Math.random() * 10 - 3) + 'px ' + Math.round(Math.random() * 4 - 2) + 'px';
  }, 6000);
  setInterval(() => { try { face(); } catch (e) {} }, 500);

  const origHeader = renderHeader;
  renderHeader = function () { origHeader.apply(this, arguments); face(); };

  const origPlayed = renderPlayed;
  renderPlayed = function () {
    origPlayed.apply(this, arguments);
    const n = S.played.length;
    if (seen !== null && n > seen && on) {
      happy(n % 25 === 0 ? 8000 : 3000);
      if (n % 100 === 0) eggOnce('track ' + n, 30000, '^^', { hat: true });
    }
    seen = n;
  };

  // GHOST DANCES (#92, dances.js): on every beat of the MASTER deck a pose from the move he's on; a new move every 8
  // bars (#280, the owner's choice) or when a new section has settled, never the same twice in a row. The little one on
  // the decks dances along.
  const dancer = Dance.make();
  // #291 TWO GHOSTS, ONE DANCE (Richard, Dec 26: "would be cute if the ghosts don't just do the same dance but do
  // complementary moves ... feed off each other"): the little one answers the big one's every step (dances.js duo).
  function sectionNow(m) {
    try { const ph = phraseNow(m, position(m)); return ph && ph.cur ? ph.cur.kind : null; } catch (e) { return null; /* no phrases */ }
  }
  function strike(t, ms) {
    const k = SIZES[size];
    g.style.transition = drag ? 'none' : `transform ${ms}ms ${pose && pose.snap ? 'steps(1, start)' : 'ease-out'}, translate 2.4s ease-in-out`;
    if (!drag) g.style.transform = t;
    if (rover) { rover.classList.add('dancing'); if (!rdrag) rover.style.transform = Dance.css(partner, k * 0.8 * roverFit); }
  }
  // #291 NEVER FROZEN: a beat from the deck he follows, as a packet (onBeat) or, when packets stop coming over the
  // Wi-Fi for a beat and a half while it plays, from its own clock (the beat grid, else the last beat counted on).
  let pktAt = 0, pktP = 0, struckN = -1;
  function danceBeat(m, b) {
    lastBeat = performance.now();
    g.style.animation = 'none';
    Dance.setHold(S.status && S.status.way && S.status.way['ghost.dance']); // #280 the owner's GHOST DANCES: CHANGE MOVES
    const kind = sectionNow(m);
    const next = dancer.step(b, Dance.tierOf(kind, m.effectiveBpm), m.effectiveBpm, kind);
    if (!next) return; // half time, or waiting for the downbeat
    pose = next;
    partner = rover ? duo.step(pose) : null;
    const ms = Dance.ease(m.effectiveBpm);
    strike(Dance.css(pose, SIZES[size]), ms);
    clearTimeout(backT);
    if (pose.back || (partner && partner.back)) backT = setTimeout(() => {
      if (!drag && pose && pose.back) g.style.transform = '';
      if (rover && !rdrag && partner && partner.back) rover.style.transform = '';
    }, Math.min(150, ms + 40));
    face();
  }
  const origBeat = onBeat;
  onBeat = function (p, b) {
    origBeat.apply(this, arguments);
    if (!on || still) return;
    // #280: the steady master (face() holds it through the XZ's flips), so two decks' sections don't take turns
    const held = heldP && S.decks[heldP] && liveDeck(S.decks[heldP], performance.now()) ? S.decks[heldP] : null;
    const m = held || leadOf(Object.values(S.decks), performance.now());
    if (!m || m.player !== p) return;
    pktAt = performance.now(); pktP = p;
    try { const bn = beatNow(m); struckN = bn ? bn.n : -1; } catch (e) { struckN = -1; }
    danceBeat(m, b);
  };
  setInterval(() => {
    try {
      if (!on || still || document.hidden || !heldP) return;
      const m = S.decks[heldP], now = performance.now();
      if (!m || !m.effectiveBpm || !liveDeck(m, now) || !m.playing) return; // its own clock only while the player says it plays
      if (pktP === m.player && now - pktAt < 1.5 * 60000 / m.effectiveBpm) return; // the packets lead while they come
      const bn = beatNow(m);
      if (!bn || bn.n === struckN) return;
      struckN = bn.n;
      danceBeat(m, bn.inBar);
    } catch (e) { /* a dance step never breaks the page */ }
  }, 60);
  // Music stopped: back to the slow float.
  setInterval(() => {
    if (g.style.animation && performance.now() - lastBeat > 3000) {
      g.style.animation = ''; g.style.transform = ''; pose = null; partner = null; dancer.reset(); duo.reset();
      if (rover) rover.style.transform = '';
    }
  }, 1000);

  g.addEventListener('click', () => {
    if (!on) return;
    if (pressed) { pressed = false; return; } // that was a long press
    const now = performance.now();
    taps = taps.filter(t => now - t < 5000); taps.push(now);
    // #300 the more you tap, the more he does: 3 quick taps peekaboo, 6 a party hat, 10 dizzy (#63)
    const more = typeof Surprises !== 'undefined' && Surprises.engine && Surprises.engine.st && Surprises.engine.st.on; // review Dec 27: new taps only with GHOST SURPRISES on
    if (taps.length >= 10) { taps = []; dizzyUntil = now + 3000; }
    else if (!more) { /* as before #300 */ }
    else if (taps.length === 6) eggOnce('taps ' + now, 3000, '^^', { hat: true });
    else if (taps.length === 3 && now - taps[0] < 2000) peekUntil = now + 700;
    happy(1500);
  });
  g.style.cursor = 'pointer';

  document.documentElement.classList.toggle('fun-off', !on); // #174: CSS-drawn faces (.boo-empty) follow the switch
  function label() { document.documentElement.classList.toggle('fun-off', !on); document.querySelectorAll('[data-fun]').forEach(b => { b.textContent = 'GHOST MOODS: ' + (on ? 'ON' : 'OFF'); }); }
  document.querySelectorAll('[data-fun]').forEach(b => b.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem('fun', on ? '1' : '0'); } catch (e) {}
    g.style.animation = ''; g.style.transform = ''; g.style.translate = ''; happyUntil = 0;
    g.style.cursor = on ? 'pointer' : '';
    label(); renderHeader();
  }));
  label();
  return { get on() { return on; }, visit: ms => visit(ms || 3500), flash, gap: (w, h) => { try { return gapFor(w, h); } catch (e) { return null; } } };
})();
