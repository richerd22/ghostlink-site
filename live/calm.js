'use strict';
/*
 * CALM (DECISIONS #145, Nov 24). Two days of feature rounds put a lot on the screens; Richard: "cover every use case
 * ... without being annoying or losing the plot", "it's a lot rn". This file holds the show-when rules, in one place:
 *
 *  - STATUS order: the most-used sections first (TONIGHT, THIS VENUE, WHO SEES WHAT, THE BOX); the specialist ones
 *    (LIGHTS, SHOW CONTROL, OSC, DECK CONTROLS, ANNOUNCEMENTS, API KEYS, HARD STOP HUB, ROOMS, GET READY TO SELL) in one
 *    MORE fold, shut by default. Its line names what's inside and which are ON, so nothing is lost. GO TO, the
 *    #status/<k> links and ALL SETTINGS' OPEN still land on them (the fold opens by itself). FIRST RUN's YOUR NIGHTS
 *    (#136) still lifts the sections for the owner's kinds of nights up front, out of MORE too. A section this file
 *    doesn't know yet goes in MORE (CalmJsTest names it so someone decides).
 *  - ALL SETTINGS (settings.js) uses the same names: TONIGHT, THIS VENUE, WHO SEES WHAT, THE BOX, THIS PHONE, then MORE
 *    (shut unless you search). #204: TONIGHT split into TONIGHT, NIGHT SAFETY, THE EAR + RECORDING, ON THE DECKS, and a
 *    SCREENS heading; CUES moved into MORE. A setting this box doesn't have (no sound card, no lights part) goes in MORE as
 *    NOT ON THIS BOX instead of a row of its own up top.
 *  - NOW: a block with nothing to say hides (ON NOW with no plan and no DJ, the LINEUP with none, SHOW CONTROL all
 *    off, ROOM without a panel mic, SOUND IN without a card). EDIT still lists and shows every block.
 *    SHOW STOP / HOLD sit on NOW for a phone with the crew code or the owner password (or while the box's HOLD is on:
 *    RESUME); a locked phone doesn't get two big buttons it can't use. #152: the owner's WHO SEES SHOW STOP / HOLD
 *    (ALL SETTINGS → TONIGHT) can put them on EVERY PHONE; pressing still needs the code. The picker and WEATHER's
 *    HOLD? are unchanged.
 * Nothing here turns anything on or off, sends or records: it only orders, folds and hides empty cards.
 * Loaded after app.js, settings.js, firstrun.js and safetyctl.js; the pure parts load under Node for the tests.
 */
const Calm = (() => {
  // ---------- STATUS ----------
  const TOP = ['modes', 'presets']; // #234 WHAT'S TONIGHT? first
  const GROUPS = [
    ['g-tonight', 'TONIGHT', ['nights', 'night-safety', 'record']], // #174: RECORD = one row that jumps to the recorder
    ['g-venue', 'THIS VENUE', ['venue', 'wifi']],
    ['g-screens', 'WHO SEES WHAT', ['screens', 'share', 'watch', 'which-network']], // #174: who sees it first; #213 WHICH NETWORK (PRIVATE, HIDE THE NAME)
    ['g-crowd', 'FOR THE CROWD', ['ask-dj', 'song-id', 'wantlist']], // #191: the crowd's three under their own heading
    ['g-box', 'THE BOX', ['controls', 'box', 'updates', 'backup', 'tools', 'setup']], // #174: the everyday ones first
  ];
  // #191: NIGHT DATA and YOUR ACCOUNT moved here from THE BOX (set once, rarely opened); GO and #status/<k> still find them
  const MORE = ['lights', 'lights-listen', 'show-control', 'osc', 'lights-feed', 'jam', 'deck-controls', 'announce', 'player', 'api-keys', 'events-out', 'hardstop-hub', 'spare', 'private-event', 'noise-log', 'bar', 'house-screen', 'room-posters', 'my-screen', 'holiday-looks', 'midnight-countdown', 'cameras', 'practice', 'studio', 'stems', 'radio', 'acts', 'soundcheck', 'battle', 'fitness', 'party', 'share-card', 'set-videos', 'multicam', 'rooms', 'boxes', 'mobile', 'nightdata', 'account', 'sell'];
  const KNOWN = new Set([...TOP, ...GROUPS.flatMap(g => g[2]), ...MORE]);

  /** Where each STATUS section goes: {top, groups: [{id, title, keys}], more}. Unknown keys go in MORE, in page order. */
  function statusPlan(keys) {
    const have = new Set(keys);
    return {
      top: TOP.filter(k => have.has(k)),
      groups: GROUPS.map(([id, title, ks]) => ({ id, title, keys: ks.filter(k => have.has(k)) })),
      more: MORE.filter(k => have.has(k)).concat(keys.filter(k => !KNOWN.has(k))),
    };
  }

  /** Which MORE sections are switched on, from ALL SETTINGS' list (the owner's or crew's read). */
  function onSections(list) {
    const on = new Set();
    (list || []).forEach(x => {
      const yes = x.kind === 'bool' ? x.value === true : x.kind === 'text' ? !!String(x.value || '').trim() : false;
      if (!yes || x.available === false) return;
      const k = x.key || '';
      if (k === 'ghostdeck.on') on.add('deck-controls');
      else if (k === 'announce.on') on.add('announce');
      else if (k === 'lights.on') on.add('lights');
      else if (k === 'osc.targets') on.add('osc');
      else if (k === 'rooms.self') on.add('rooms');
      else if (k === 'event.on') on.add('private-event'); // #236
      else if (k === 'noise.on') on.add('noise-log');
      else if (k === 'bar.on') on.add('bar');
      else if (k === 'player.on') on.add('player'); // #246
      else if (k === 'boxes.on') on.add('boxes'); // #250
      else if (k === 'mobile.on') on.add('mobile');
      else if (k === 'clips.on') on.add('set-videos'); // #253
      else if (k === 'multicam.on') on.add('multicam'); // #255
      else if (k === 'slides.on') on.add('house-screen'); // #249
      else if (k === 'roomposters.on') on.add('room-posters'); // #299
      else if (k === 'jam.on') on.add('jam'); // #302
      else if (k === 'stems.on') on.add('stems'); // #254
      else if (k === 'cameras.on') on.add('cameras'); // #252
      else if (k.startsWith('showctl.') && x.kind === 'bool') on.add('show-control');
    });
    return on;
  }

  /** The MORE fold's line: what's inside, the ones ON first. */
  function moreLine(sections) {
    const on = sections.filter(s => s.on), off = sections.filter(s => !s.on);
    return on.map(s => s.name + ' (ON)').concat(off.map(s => s.name)).join(' · ');
  }
  /** #311: the same names, one short line per task (GO MENU's TONIGHT, THE BOOTH ...), so 40 names aren't one wall.
   * sections: [{name, on, key}]; taskOf(key) gives the task; tasks = their order. The ON ones lead each line. */
  function moreLines(sections, taskOf, tasks) {
    const by = new Map();
    sections.forEach(s => { const t = taskOf('status/' + s.key); if (!by.has(t)) by.set(t, []); by.get(t).push(s); });
    const order = (tasks || []).filter(t => by.has(t)).concat([...by.keys()].filter(t => !(tasks || []).includes(t)));
    return order.map(t => t + ': ' + moreLine(by.get(t).map(s => Object.assign({}, s, { name: s.name.startsWith(t + ': ') ? s.name.slice(t.length + 2) : s.name })))).join('\n'); // AFTER THE NIGHT: VIDEOS, not AFTER THE NIGHT: AFTER THE NIGHT: VIDEOS
  }

  // ---------- ALL SETTINGS ----------
  // #204 sense-check: TONIGHT had grown to some 22 lines (recording, the ear, safety, cues, deck tags all in one). Now
  // each has its own short heading; CUES (specialist, nothing happens until a night has one) went to MORE.
  const SHEET = [
    ['TONIGHT', false, k => ['tonight.home', 'tonight.nudge', 'tonight.doors', 'power.auto', 'crew.autoDrop', 'moments.crewCall'].includes(k) || k.startsWith('deadair.') || k === 'room.afterOff'], // #277 DEAD AIR at MUSIC OFF, #286 music after it
    ['NIGHT SAFETY', false, k => k.startsWith('safety.')], // ladder, hearing card, door, WHO SEES SHOW STOP / HOLD (#152)
    ['THE EAR + RECORDING', false, k => k === 'ear' || k.startsWith('ear.') || k.startsWith('tempo.') || k.startsWith('rec.')], // the sound card's two jobs (#159, #195); #258 TEMPO SOURCES
    ['ON THE DECKS', false, k => k.startsWith('hints.') || k === 'keys.shown'], // #147 deck tags: SAME TRACK TONIGHT, PLAYED HERE BEFORE, OFTEN NEXT; #311 follow-up KEYS SHOWN AS
    ['SCREENS', false, k => k.startsWith('screens.') || k.startsWith('tv.') || ['fun.tvGhost', 'fun.tvFaces', 'fun.tvSleepy', 'asides.screens', 'room.onNow', 'myscreen.autoHide'].includes(k)], // #204 SCREENS LOOK + the TV's extras; #270 TV: WHERE THE BPM CAME FROM, MY SCREEN's tiles
    ['CALM', false, k => k.startsWith('calm.')], // #270 how much pops up (never whether a warning shows)
    ['WHO SEES WHAT', false, k => ['stream.hideIds', 'watch.olderNights', 'asides.on'].includes(k) || k.startsWith('transitions.')],
    ['FOR THE CROWD', false, k => ['songid', 'wantlist', 'fun.spot'].includes(k) || k.startsWith('requests.')], // #191; #199 SPOT THE CAST
    ['THIS VENUE', false, k => k === 'wifi.mode'],
    ['THE BOX', false, k => k === 'unit' || k === 'password' || k === 'fun.milestones' || k === 'djlink.join' || k.startsWith('drops.')], // #193, #196
    ['CUES', true, k => k.startsWith('cues.')], // #163; in MORE since #204
    ['LIGHTS', true, k => k.startsWith('lights.')],
    ['SHOW CONTROL', true, k => k.startsWith('showctl.') || k.startsWith('osc.')],
    ['JAM WITH THE DECKS', true, k => k.startsWith('jam.')], // #302
    ['DECK CONTROLS', true, k => k.startsWith('ghostdeck.') || k.startsWith('autostop.') || k.startsWith('house.')],
    ['ANNOUNCEMENTS', true, k => k.startsWith('announce.') || k.startsWith('pa.') || k.startsWith('soundboard.')],
    ['THE PLAYER', true, k => k.startsWith('player.')], // #246
    ['ALL MY BOXES', true, k => k.startsWith('boxes.')], // #250
    ['MOBILE DJ', true, k => k.startsWith('mobile.')],
    ['AFTER THE NIGHT: VIDEOS', true, k => k.startsWith('clips.')], // #253
    ['MULTICAM DIRECTOR', true, k => k.startsWith('multicam.')], // #255
    ['WEATHER', true, k => k.startsWith('weather.')],
    ['PRIVATE EVENT', true, k => k.startsWith('event.')], // #236
    ['NOISE LOG + BAR', true, k => k.startsWith('noise.') || k.startsWith('bar.')], // #236
    ['HOUSE SCREEN', true, k => k.startsWith('slides.')], // #249
    ['HOLIDAY LOOKS', true, k => k.startsWith('holiday.')], // #260
    ['THE GHOST', true, k => k.startsWith('ghost.') || k === 'fun.surprises'], // #280 GHOST DANCES: CHANGE MOVES, GHOST SMELLS RIPS: WHERE; #300 GHOST SURPRISES
    ['ROOM POSTERS', true, k => k.startsWith('roomposters.')], // #299
    ['MIDNIGHT COUNTDOWN', true, k => k.startsWith('countdown.')], // #267
    ['STEMS', true, k => k.startsWith('stems.')], // #254
    ['CAMERAS', true, k => k.startsWith('cameras.') || k.startsWith('camlive.') || k.startsWith('replay.') || k.startsWith('crowdmove.') || k.startsWith('timelapse.')], // #252 + #256 + #261
    ['HARD STOP', true, k => k.startsWith('goodnight.') || k === 'hsapp.banner' || k.startsWith('usbpanel.')], // #162 USE IN THE HARD STOP APP; #287 USB PANEL
    ['ROOMS', true, k => k.startsWith('rooms.')],
    ['RADIO', true, k => k.startsWith('radio.')], // #235
    ['OPEN MIC', true, k => k.startsWith('acts.')], // #235 the ACT TIMER
    ['BATTLE', true, k => k.startsWith('battle.')], // #237
    ['FITNESS', true, k => k.startsWith('fitness.')], // #237
    ['LISTENING PARTY', true, k => k.startsWith('party.')], // #237
  ];
  const NOT_HERE = 'NOT ON THIS BOX';

  /** The section a setting goes in: [name, more]. A key no rule knows: its own group, in MORE. */
  function sheetSection(x) {
    if (x.available === false) return [NOT_HERE, true];
    const k = x.key || '';
    const hit = SHEET.find(s => s[2](k));
    return hit ? [hit[0], hit[1]] : [x.group || 'OTHER', true];
  }
  const knownKey = k => SHEET.some(s => s[2](k));

  // #234 HIDE WHAT I DON'T USE: modes.js tells which keys are in a hidden family; ALL SETTINGS leaves them out (kept on the box)
  let hideKey = null;
  const setHideKey = f => { hideKey = typeof f === 'function' ? f : null; };
  /** ALL SETTINGS in sections: [{name, more, items}], the main ones first, then MORE's, NOT ON THIS BOX last. */
  function sheet(list) {
    const order = SHEET.map(s => s[0]), by = new Map();
    (list || []).forEach(x => {
      if (hideKey && hideKey(x.key || '')) return;
      const [name, more] = sheetSection(x);
      if (!by.has(name)) by.set(name, { name, more, items: [] });
      by.get(name).items.push(x);
    });
    const rank = s => s.name === NOT_HERE ? 1e4 : (s.more ? 1000 : 0) + (order.includes(s.name) ? order.indexOf(s.name) : 500);
    return [...by.values()].sort((a, b) => rank(a) - rank(b));
  }

  // ---------- NOW ----------
  /** True when a NOW block has nothing to say and hides. c: what the page knows now. */
  function quietBlock(block, c) {
    switch (block) {
      case 'night': return !c.dj && c.left == null && !c.next && !c.off && !c.lineup && !c.musicOff;
      case 'lineup': return !c.lineup && !c.musicOff;
      case 'showctl': return !!c.scLoaded && !c.scOn;
      case 'room': return !c.room;
      case 'sound': return !c.card;
      default: return false;
    }
  }
  /**
   * SHOW STOP / HOLD on NOW. c: {unlocked, hold, holdSrc, phones}. A phone with the crew code or the password always
   * (it can press them). #152 phones 'all' (EVERY PHONE, the owner's choice): every phone. While a HOLD is on its RESUME
   * shows to whoever can use it: the box's own HOLD on any phone (pressing asks for the code); a HARD STOP HOLD ends in
   * HARD STOP, so a locked phone doesn't get a button it can't use. hold true without holdSrc = the box's (as before).
   */
  const safetyRowShown = c => !!(c.unlocked || c.phones === 'all' || (c.hold && (c.holdSrc == null || c.holdSrc === 'box')));

  const pure = { statusPlan, onSections, moreLine, moreLines, sheet, sheetSection, knownKey, quietBlock, safetyRowShown, setHideKey, KNOWN, NOT_HERE };
  if (typeof document === 'undefined') return pure;

  // ================= on the page =================
  const $id = id => document.getElementById(id);
  const status = $id('status');
  let more = null, moreNames = null;

  function arrangeStatus() {
    if (!status) return;
    // By element (the folds app.js built). #152: PLAYED's WANTLIST list is #go-played-wantlist, so ids are unique now.
    const secs = [...status.querySelectorAll(':scope > details.sect[id^="go-"]')];
    const byKey = new Map(secs.map(d => [d.id.slice(3), d]));
    const sec = k => byKey.get(k);
    const p = statusPlan([...byKey.keys()]);
    const top = p.top.length ? sec(p.top[p.top.length - 1]) : null;
    let last = top || $id('lock');
    p.groups.forEach(g => {
      const h = $id(g.id);
      if (!h || !g.keys.length) return;
      if (h.textContent !== g.title) h.textContent = g.title;
      last.after(h); last = h;
      g.keys.forEach(k => { const d = sec(k); if (d) { last.after(d); last = d; } });
    });
    if (!p.more.length) return;
    more = document.createElement('details');
    more.className = 'sect calm-more';
    more.id = 'go-more';
    const sm = document.createElement('summary');
    const t = document.createElement('span'); t.className = 'calm-more-t'; t.textContent = 'MORE';
    moreNames = document.createElement('small'); moreNames.className = 'calm-more-names';
    sm.append(t, moreNames);
    more.append(sm);
    last.after(more);
    p.more.forEach(k => { const d = sec(k); if (d) more.append(d); });
    try { more.open = localStorage.getItem('calmMoreOpen') === '1'; } catch (e) {}
    more.addEventListener('toggle', () => { try { localStorage.setItem('calmMoreOpen', more.open ? '1' : '0'); } catch (e) {} });
    refreshMore();
  }

  /** MORE's line: the sections still in it (FIRST RUN may have lifted some up front), the ones ON first. */
  function refreshMore() {
    if (!more || !moreNames) return;
    const list = typeof NightSettings !== 'undefined' && NightSettings.list ? NightSettings.list() : null;
    const on = onSections(list);
    const remote = document.body.classList.contains('remote');
    const secs = [...more.querySelectorAll(':scope > details.sect')]
      .filter(d => !d.hidden && !d.classList.contains('fam-off') && !(remote && d.classList.contains('local-only'))) // #234 a hidden family isn't named
      .map(d => {
        const k = d.id.slice(3), s = d.querySelector(':scope > summary');
        const name = (s ? s.dataset.calmName || s.textContent : k).trim();
        if (s && !s.dataset.calmName) s.dataset.calmName = name;
        if (s) { const want = name + (on.has(k) ? ' · ON' : ''); if (s.textContent !== want) s.textContent = want; }
        return { name: name.replace(/\s*\(.*\)$/, ''), on: on.has(k), key: k };
      });
    const txt = typeof GoMenu !== 'undefined' && GoMenu.mode && GoMenu.mode() !== 'classic' ? moreLines(secs, GoMenu.taskOf, GoMenu.TASKS) : moreLine(secs);
    if (moreNames.textContent !== txt) moreNames.textContent = txt;
    more.hidden = !secs.length;
  }

  /** Something inside MORE was asked for (GO TO, a #status/<k> link, ALL SETTINGS' OPEN): open MORE first. */
  function openFor(el) {
    if (!more || !el || !more.contains(el) || el === more || more.open) return;
    more.open = true;
    requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  }
  /** A #status/<k> link: MORE and the section around a part (#status/gdHouse is inside DECK CONTROLS) open too. */
  function fromHash() {
    const [v, sub] = location.hash.slice(1).split('/');
    if (v !== 'status' || !sub || !status) return;
    const el = status.querySelector('#go-' + CSS.escape(sub)) || $id(sub);
    if (!el || !status.contains(el)) return;
    for (let n = el.parentElement; n && n !== status; n = n.parentElement) if (n.tagName === 'DETAILS' && n !== more && !n.open) n.open = true;
    openFor(el);
  }

  arrangeStatus();
  fromHash();
  addEventListener('hashchange', fromHash);
  document.addEventListener('toggle', e => { if (e.target !== more && e.target.open) openFor(e.target); }, true);
  setInterval(refreshMore, 2000);

  // ---------- NOW ----------
  const CELLS = [['night', '.n-set'], ['lineup', '.n-lineup'], ['showctl', '.n-sc'], ['room', '.n-room'], ['sound', '.n-snd']];
  function nowContext() {
    const s = S.status, L = S.live, plan = S.plan;
    let on = null;
    try { on = onNow(); } catch (e) {}
    let planned = false;
    try { planned = (typeof nights !== 'undefined' ? nights : []).some(n => s && n.date === s.night && n.lineup && n.lineup.length); } catch (e) {}
    const c = S.sc;
    const scOn = !!c && (!!(c.link && c.link.on) || !!(c.midi && c.midi.on) || Object.values(c.targets || {}).some(t => t && t.on));
    return {
      dj: (on && on.dj) || (s && s.dj) || '', left: on ? on.left : null, next: on && on.next, off: on && on.off,
      lineup: !!(plan && plan.lineup && plan.lineup.length) || planned,
      musicOff: !!((plan && plan.musicOff) || (L && L.plan && L.plan.musicOff)),
      scLoaded: !!c, scOn, room: !!(s && s.room), card: !!(s && s.audio && s.audio.card),
    };
  }
  /** app.js frameNight calls this after it fills the blocks (20 times a second while NOW is up). */
  function now(q) {
    const all = typeof editing !== 'undefined' && editing;
    let c = null;
    CELLS.forEach(([b, sel]) => {
      const e = q(sel), cell = e && e.closest('.cell');
      if (!cell) return;
      if (!c && !all) c = nowContext();
      const quiet = !all && quietBlock(b, c);
      if (cell.classList.contains('calm-quiet') !== quiet) cell.classList.toggle('calm-quiet', quiet);
    });
    const row = document.querySelector('#safetyNow .sfc-row');
    if (row) {
      let hold = false, holdSrc = null, phones = 'crew';
      try { const sn = Safety.now(); hold = !!(sn && sn.hold); holdSrc = hold ? sn.hold.src || null : null; phones = (sn && sn.phones) || 'crew'; } catch (e) {}
      const hide = !safetyRowShown({ unlocked: typeof unlocked !== 'undefined' && unlocked, hold, holdSrc, phones });
      if (row.hidden !== hide) row.hidden = hide;
    }
  }

  return Object.assign({ now, refreshMore }, pure);
})();
if (typeof module !== 'undefined') module.exports = Calm;
