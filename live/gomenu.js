'use strict';
/*
 * GO MENU (DECISIONS #311, Dec 30). Richard: "the menus getting a lil scary n bloated ... making everything easier ...
 * but not losing anything". Nothing moves: every tab, fold, #hash and page stays where it was (the HARD STOP app and
 * the panels quote paths like STATUS > MORE > HARD STOP HUB > LINK PANELS TONIGHT). Instead GO TO becomes the one
 * place that reaches everything, from every screen:
 *
 *  - the GO button shows at every size (it was hidden under 560 px: a phone had to open STATUS first);
 *  - opened with nothing typed it lists RECENT (this phone) and EVERYTHING grouped by what you're doing: TONIGHT,
 *    THE BOOTH, THE ROOM, AFTER THE NIGHT, SETUP, THIS PHONE. Every feature is two taps away (GO, then its line);
 *  - typing also finds every ALL SETTINGS line (opens ALL SETTINGS searched for it) and the box's other pages (TV,
 *    STAGE CLOCK, SET INSIGHTS ...);
 *  - a path as the help and the HARD STOP app write it ("STATUS > MORE > HARD STOP HUB > LINK PANELS TONIGHT") finds
 *    its last part;
 *  - SHOW EVERYTHING (this phone) also lists what HIDE WHAT I DON'T USE hid, marked HIDDEN: tapping one opens WHAT'S
 *    TONIGHT? where it can be shown again. Off by default, so hidden stays out of the way;
 *  - the owner of the phone picks BY TASK (default), A-Z or CLASSIC (GO TO exactly as before: no button on a small
 *    screen, nothing listed until you type). One tap, on the menu itself.
 * Nothing here turns a feature on or off, sends or records. The pure parts load under Node (gomenu.test.js).
 */
const GoMenu = (() => {
  const TASKS = ['TONIGHT', 'THE BOOTH', 'THE ROOM', 'AFTER THE NIGHT', 'SETUP', 'THIS PHONE'];
  const TASK_LINE = {
    'TONIGHT': 'plan it, run it, keep it safe',
    'THE BOOTH': 'decks, mixer, panels, sound in',
    'THE ROOM': 'screens, the crowd, lights, cameras',
    'AFTER THE NIGHT': 'tracklists, numbers, videos',
    'SETUP': 'venue, Wi-Fi, the box',
    'THIS PHONE': 'how it looks here, help',
  };
  // A STATUS section key (or a tab/part) and the task it belongs to. Anything not listed falls back to its tab.
  const MAP = {
    'TONIGHT': ['modes', 'presets', 'nights', 'night-safety', 'record', 'midnight-countdown', 'soundcheck', 'practice', 'spare',
      'private-event', 'noise-log', 'announce', 'soundboard', 'player', 'ready', 'boothCheck', 'now', 'now/stop', 'now/quiet', 'played/djForm'],
    'THE BOOTH': ['network', 'network/sound', 'network/mixer', 'decks', 'decks/mix', 'decks/layout', 'hardstop-hub', 'deck-controls', 'jam',
      'studio', 'stems', 'radio', 'show-control', 'osc', 'lights-feed', 'lights', 'lights-listen'],
    'THE ROOM': ['screens', 'my-screen', 'house-screen', 'room-posters', 'holiday-looks', 'song-id', 'ask-dj', 'wantlist', 'cameras', 'bar',
      'acts', 'battle', 'fitness', 'party'],
    'AFTER THE NIGHT': ['played', 'played/alltime', 'played/insights', 'played/piece', 'played/playedMore', 'share-card', 'set-videos', 'multicam',
      'nightdata', 'watch', 'share', 'network/events'],
    'SETUP': ['venue', 'wifi', 'which-network', 'rooms', 'boxes', 'mobile', 'controls', 'box', 'updates', 'backup', 'tools', 'setup',
      'account', 'sell', 'api-keys', 'events-out', 'lock', 'openPhone', 'status'],
    'THIS PHONE': ['help', 'help/display', 'help/characters', 'help/themes', 'help/venuelook', 'help/wrong', 'now/mine'],
  };
  const TAB_TASK = { now: 'TONIGHT', decks: 'THE BOOTH', network: 'THE BOOTH', played: 'AFTER THE NIGHT', status: 'SETUP', help: 'THIS PHONE' };
  const LOOKUP = new Map();
  TASKS.forEach(t => MAP[t].forEach(k => LOOKUP.set(k, t)));

  // The box's own pages, for GO TO (most are linked from a card; this finds them by name). [label, page, task, words]
  const PAGES = [
    ['TV · the big screen page', 'tv.html', 'THE ROOM', 'tv screen projector big now playing'],
    ['NEXT UP · the crowd screen', 'crowd.html', 'THE ROOM', 'crowd next up screen tv lineup'],
    ['STAGE CLOCK · page', 'stage.html', 'THE ROOM', 'stage clock time booth monitor'],
    ['CREW SCREEN · page', 'crewtv.html', 'THE ROOM', 'crew screen tv calls'],
    ["WHAT'S ON · page", 'whatson.html', 'THE ROOM', 'whats on lineup tonight screen'],
    ['MY SCREEN · page', 'myscreen.html', 'THE ROOM', 'my screen tiles'],
    ["WHAT'S PLAYING · the song page", 'song.html', 'THE ROOM', 'song page whats playing id crowd phone'],
    ['STREAM OVERLAY · page for OBS', 'stream.html', 'THE ROOM', 'stream overlay obs twitch youtube'],
    ['NOW PLAYING · pocket page', 'pocket.html', 'THE BOOTH', 'pocket now playing small phone'],
    ['SET INSIGHTS · page', 'setinsights.html', 'AFTER THE NIGHT', 'set insights journey change over night against'],
    ['END OF NIGHT · page', 'endnight.html', 'AFTER THE NIGHT', 'end of night goodnight report'],
    ['NIGHT REPORT · page', 'night.html', 'AFTER THE NIGHT', 'night report morning how did it go'],
    ['WRAPPED · page', 'wrapped.html', 'AFTER THE NIGHT', 'wrapped recap year numbers'],
    ['YOUR YEAR · page', 'year.html', 'AFTER THE NIGHT', 'year your year numbers'],
    ['TRACK OF THE NIGHT · page', 'totn.html', 'AFTER THE NIGHT', 'track of the night vote pick best track crowd'], // #316
    ['THE DROP DATASET · page', 'dataset.html', 'AFTER THE NIGHT', 'drop dataset training learning drops guesses download'], // #316
    ['HALL OF FAME · transitions page', 'transitions.html', 'AFTER THE NIGHT', 'hall of fame transitions blends'],
    ['THE PIECE · page', 'piece.html', 'AFTER THE NIGHT', 'piece poster picture art'],
    ['FILES · recordings and downloads', 'files.html', 'AFTER THE NIGHT', 'files download recordings'],
    ["BOO'S ARCADE · games", 'arcade.html', 'THIS PHONE', 'arcade games boo play'],
  ];

  /** The task a GO TO target ("status/nights", "now/stop", "tv.html") belongs to. */
  function taskOf(to) {
    const t = String(to || '').replace(/^#/, '');
    const page = PAGES.find(p => p[1] === t.replace(/^\//, ''));
    if (page) return page[2];
    if (LOOKUP.has(t)) return LOOKUP.get(t);
    const [tab, sub] = t.split('/');
    if (tab === 'status' && sub && LOOKUP.has(sub)) return LOOKUP.get(sub);
    if (tab === 'status' && sub) return 'SETUP';
    return TAB_TASK[tab] || 'SETUP';
  }

  /** A-Z by the words, not a leading "+" or "●". */
  const sortKey = l => String(l).replace(/^[^\p{L}\p{N}]+/u, '');
  const byName = (a, b) => sortKey(a.label).localeCompare(sortKey(b.label));
  /** Entries [{label, to}] in task groups, in TASKS order, each group A-Z with duplicates (same label) dropped. */
  function grouped(entries) {
    const by = new Map(TASKS.map(t => [t, []])), seen = new Set();
    (entries || []).forEach(e => {
      const k = e.label.toUpperCase();
      if (seen.has(k)) return;
      seen.add(k);
      by.get(e.task && by.has(e.task) ? e.task : taskOf(e.to)).push(e);
    });
    return TASKS.map(name => ({ name, line: TASK_LINE[name], items: by.get(name).sort(byName) })).filter(g => g.items.length);
  }

  /** "STATUS > MORE > HARD STOP HUB > LINK PANELS TONIGHT" (or with →, &gt;, -&gt;): the part to search for = the last. */
  function pathTail(q) {
    const s = String(q || '').replace(/&gt;|&rarr;/g, '>').replace(/-?>|→/g, '>');
    if (!s.includes('>')) return null;
    const parts = s.split('>').map(x => x.trim()).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : null;
  }

  /** RECENT: newest first, one per place, at most n. */
  function remember(list, item, n = 5) {
    const key = x => x.to || ('set:' + x.set);
    return [item].concat((list || []).filter(x => key(x) !== key(item))).slice(0, n);
  }

  /** Settings that match the words (ALL SETTINGS' list: name, what, key). */
  function settingHits(list, q, n = 6) {
    const words = String(q || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (!words.length) return [];
    return (list || []).filter(x => x && x.name && x.available !== false).map(x => {
      const name = x.name.toLowerCase(), hay = name + ' ' + String(x.what || '').toLowerCase() + ' ' + String(x.key || '').toLowerCase();
      if (!words.every(w => hay.includes(w))) return null;
      return { x, s: words.every(w => name.includes(w)) ? 2 : 1 };
    }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, n).map(h => h.x);
  }

  const MODES = ['tasks', 'az', 'classic'];
  const pure = { TASKS, MAP, PAGES, taskOf, grouped, pathTail, remember, settingHits, MODES };
  if (typeof document === 'undefined') return pure;

  // ================= on the page (after app.js, settings.js, mydash.js, modes.js) =================
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let mode = MODES.includes(ls('goMenu', 'tasks')) ? ls('goMenu', 'tasks') : 'tasks';
  let everything = ls('goEverything', '0') === '1';
  let recent = [];
  try { recent = JSON.parse(ls('goRecent', '[]')).filter(x => x && x.label && (x.to || x.set)).slice(0, 5); } catch (e) { recent = []; }
  const q = () => document.getElementById('goQ');
  const list = () => document.getElementById('goList');
  const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hrefOf = to => /\.html/.test(to) ? to : '#' + to;

  function applyMode() {
    document.body.classList.toggle('go-classic', mode === 'classic');
  }

  /** Everything GO TO knows, as {label, to}: its fixed list, every STATUS section, the pages. */
  function catalogue() {
    const out = [], fixed = new Set();
    (typeof GOTO !== 'undefined' ? GOTO : []).forEach(([l, to]) => { out.push({ label: l, to }); fixed.add(to); });
    document.querySelectorAll('#status details.sect[id^="go-"]').forEach(d => {
      if (d.id === 'go-more' || d.classList.contains('fam-off') || d.hidden) return;
      if (document.body.classList.contains('remote') && d.classList.contains('local-only')) return;
      const s = d.querySelector(':scope > summary');
      const name = s ? (s.dataset.calmName || s.textContent).replace(/\s*·\s*ON$/, '').trim() : '';
      if (name && !fixed.has('status/' + d.id.slice(3))) out.push({ label: name, to: 'status/' + d.id.slice(3) }); // GO TO's own line says more
    });
    PAGES.forEach(([l, p, t]) => { if (!pageHidden(p)) out.push({ label: l, to: p, task: t }); });
    return out;
  }
  function hiddenEntries() {
    const out = [];
    try { if (typeof Modes !== 'undefined' && Modes.gotoHidden) Modes.gotoHidden().forEach(([l, to]) => out.push({ label: l, to, hidden: true })); } catch (e) {}
    PAGES.forEach(([l, p, t]) => { if (pageHidden(p)) out.push({ label: l, to: p, task: t, hidden: true }); });
    return out;
  }
  function pageHidden(p) {
    try {
      const d = typeof Modes !== 'undefined' && Modes.data && Modes.data();
      if (!d || !d.families) return false;
      const off = new Set(d.hidden || []);
      return d.families.some(f => off.has(f.id) && f.kind === 'switch' && ((f.map && f.map.screens) || []).some(s => p.startsWith(s)));
    } catch (e) { return false; }
  }

  function row(e, cls) {
    const where = e.hidden ? 'HIDDEN · tap to show it again (WHAT\'S TONIGHT?)' : e.where || '';
    const href = e.set ? '#' : e.hidden ? '#status/modes' : hrefOf(e.to);
    return `<li${cls ? ` class="${cls}"` : ''}><a href="${escH(href)}" data-gm="${escH(e.set ? 'set:' + e.set : e.to)}" data-gml="${escH(e.label)}"${e.set ? ` data-set="${escH(e.set)}"` : ''}${e.hidden ? ' data-hid="1"' : ''}>${escH(e.label)}${where ? `<small>${escH(where)}</small>` : ''}</a></li>`;
  }
  function head() {
    const b = (m, t) => `<button type="button" class="gm-mode${mode === m ? ' on' : ''}" data-gmode="${m}" aria-pressed="${mode === m}">${t}</button>`;
    return `<li class="gm-bar">${b('tasks', 'BY TASK')}${b('az', 'A-Z')}${b('classic', 'CLASSIC')}` +
      `<button type="button" class="gm-all${everything ? ' on' : ''}" data-gall="1" aria-pressed="${everything}">SHOW EVERYTHING${everything ? ' · ON' : ''}</button></li>`;
  }

  /** GO TO opened with nothing typed: RECENT, then everything by task (or A-Z). */
  function drawMenu() {
    const L = list();
    if (!L) return;
    let h = head();
    if (recent.length) { h += '<li class="gm-h">RECENT <small>this phone</small></li>'; recent.forEach(r => { h += row(r); }); }
    const all = catalogue().concat(everything ? hiddenEntries() : []);
    if (mode === 'az') {
      h += '<li class="gm-h">EVERYTHING A-Z</li>';
      const seen = new Set();
      all.sort(byName).forEach(e => { const k = e.label.toUpperCase(); if (seen.has(k)) return; seen.add(k); h += row(e); });
    } else {
      grouped(all).forEach(g => { h += `<li class="gm-h">${escH(g.name)} <small>${escH(g.line)}</small></li>`; g.items.forEach(e => { h += row(e); }); });
    }
    h += '<li class="none">Type to find any setting too. Esc closes.</li>';
    L.innerHTML = h;
    L.hidden = false;
    L.scrollTop = 0;
    menuOpen = true;
  }
  let menuOpen = false, closing = false;

  /** After app.js's own results: ALL SETTINGS lines and the pages (and what's hidden, with SHOW EVERYTHING). */
  function addHits(text) {
    const L = list();
    if (!L) return;
    const words = text.toLowerCase();
    const extra = [];
    const has = l => [...L.querySelectorAll('a')].some(a => a.textContent.toUpperCase().startsWith(l.toUpperCase().slice(0, 18)));
    const match = (label, w) => { const hay = (label + ' ' + w).toLowerCase(); return words.split(/\s+/).filter(Boolean).every(x => hay.includes(x)); };
    PAGES.forEach(([l, p, t, w]) => { if (match(l, w) && !has(l)) extra.push({ label: l, to: p, task: t, where: 'opens the page', hidden: pageHidden(p) }); });
    if (everything) hiddenEntries().forEach(e => { if (!e.to.endsWith('.html') && match(e.label, '') && !has(e.label)) extra.push(e); });
    const sl = typeof NightSettings !== 'undefined' && NightSettings.list ? NightSettings.list() : null;
    settingHits(sl, text).forEach(x => extra.push({ label: x.name, set: x.name, where: 'ALL SETTINGS' + (x.valueText ? ' · now ' + x.valueText : '') }));
    if (!extra.length) return;
    const none = L.querySelector('.none');
    if (none) none.remove();
    L.insertAdjacentHTML('beforeend', extra.filter(e => everything || !e.hidden).slice(0, 10).map(e => row(e, 'gm-x')).join(''));
    L.hidden = false;
  }

  // GO TO's filter, wrapped: an empty box draws the menu, a typed path searches its last part, settings and pages join.
  if (typeof goFilter === 'function' && typeof GOTO !== 'undefined') {
    const orig = goFilter;
        goFilter = function () {
      const box = q();
      const raw = box ? box.value : '';
      const tail = pathTail(raw);
      if (tail != null && box) { box.value = tail; try { orig(); } finally { box.value = raw; } addHits(tail); return; }
      if (!raw.trim()) {
        if (mode !== 'classic' && box && !closing && (document.activeElement === box || menuOpen)) { drawMenu(); return; }
        return orig();
      }
      orig();
      addHits(raw.trim());
    };
    const box = q(), L = list();
    if (box && L) {
      const btn = document.getElementById('goBtn'); // the GO button opens the menu even before the box has the focus
      if (btn) btn.addEventListener('click', () => { if (mode !== 'classic' && !box.value.trim()) requestAnimationFrame(() => { if (!box.value.trim()) drawMenu(); }); });
      box.addEventListener('focus', () => { if (!box.value.trim() && mode !== 'classic') drawMenu(); });
      // The menu shuts on a tap outside GO TO, or when the focus leaves it after one (app.js floats it back onto STATUS).
      // Scrolling the long list on a phone takes the focus off the box: a touch inside GO TO never shuts it.
      const g = document.getElementById('goto');
      let downInside = false;
      const shut = () => { if (box.value.trim() || !menuOpen) return; menuOpen = false; L.hidden = true; L.innerHTML = ''; if (typeof closeGoTo === 'function') closeGoTo(); };
      document.addEventListener('pointerdown', e => {
        downInside = !!((g && g.contains(e.target)) || (btn && btn.contains(e.target)));
        if (!downInside) shut();
      }, true);
      box.addEventListener('blur', () => setTimeout(() => {
        if (downInside || (g && g.contains(document.activeElement))) return;
        shut();
      }, 250));
      // Enter with nothing typed never jumps to the menu's first line (app.js clicks the first result)
      if (g) g.addEventListener('keydown', e => { if (e.key === 'Escape') { downInside = false; setTimeout(shut, 0); } }, true);
      if (g) g.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === box && !box.value.trim()) { e.preventDefault(); e.stopPropagation(); } }, true);
      L.addEventListener('mousedown', e => { if (e.target.closest('.gm-bar')) e.preventDefault(); }); // the switches keep the box focused
      L.addEventListener('click', e => {
        const m = e.target.closest('[data-gmode]'), all = e.target.closest('[data-gall]');
        if (m) { mode = m.dataset.gmode; lsSet('goMenu', mode); applyMode(); if (mode === 'classic') { L.hidden = true; L.innerHTML = ''; } else drawMenu(); box.focus(); return; }
        if (all) { everything = !everything; lsSet('goEverything', everything ? '1' : '0'); drawMenu(); box.focus(); return; }
        if (e.target.closest('a')) { // leaving for a place: app.js empties the box next; never redraw the menu behind it
          closing = true; menuOpen = false; downInside = false;
          setTimeout(() => { closing = false; if (!box.value.trim()) { L.hidden = true; L.innerHTML = ''; } }, 0);
        }
        const a = e.target.closest('a[data-gm]');
        if (!a) return;
        const item = { label: a.dataset.gml, to: a.dataset.set ? null : a.dataset.hid ? 'status/modes' : a.dataset.gm, set: a.dataset.set || null };
        if (!item.set && !a.dataset.hid) { recent = remember(recent, item); lsSet('goRecent', JSON.stringify(recent)); }
        if (a.dataset.set) { // an ALL SETTINGS line: open ALL SETTINGS searched for it
          e.preventDefault(); e.stopImmediatePropagation();
          box.value = ''; L.hidden = true; L.innerHTML = ''; box.blur(); if (typeof closeGoTo === 'function') closeGoTo();
          if (typeof NightSettings !== 'undefined' && NightSettings.openWith) NightSettings.openWith(a.dataset.set);
          return;
        }
        if (/\.html/.test(a.getAttribute('href'))) { e.stopImmediatePropagation(); return; } // a page: the link opens it
      }, true);
      // results app.js drew remember their place too (a tap on a fixed GO TO line)
      L.addEventListener('click', e => {
        const a = e.target.closest('a');
        if (!a || a.dataset.gm) return;
        const href = a.getAttribute('href') || '';
        if (href.length > 1) { recent = remember(recent, { label: a.firstChild ? a.firstChild.textContent : a.textContent, to: href.replace(/^#/, '') }); lsSet('goRecent', JSON.stringify(recent)); }
      }, true);
    }
  }
  applyMode();
  return Object.assign({ drawMenu, mode: () => mode }, pure);
})();
if (typeof module !== 'undefined') module.exports = GoMenu;
