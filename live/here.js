'use strict';
// SETTINGS WHERE THEY'RE USED + FIND THE ARCADE (DECISIONS #92).
// Richard, Nov 20: "good having all in one master place. But need to make that a lil less overwhelming ... And have
// access to all of them also like .. where they are needed". And: the arcade is "v buried rn".
// - A small ⚙ on NOW and on DECKS opens the few switches that change that screen. Each one is the same switch as in
//   STATUS / HELP → DISPLAY (a tap here taps that one), so there's still one master list and nothing can disagree.
// - BOO'S ARCADE: a small door at the bottom of NOW for every role but DJ (never in the DJ's face during a set), a
//   SHOW ITS CODE on the share card (tap GHOST LINK), and GO TO "arcade" opens it straight away.
const Here = (() => {
  const embed = /[?&]embed/.test(location.search);
  const arcadeHref = () => 'arcade.html' + (embed ? '?embed=1' : '');

  // ---------- ⚙ panels ----------
  // [label for a checkbox | null, selector of the master switch]. Buttons are mirrored: same words, same ON state.
  const PANELS = {
    now: [
      ['#help [data-fun]'], ['#themeBtns button'], ['#sizeBtns button'], ['#awake', 'KEEP SCREEN AWAKE'], ['#wantSwitch'],
    ],
    decks: [
      ['#help [data-roam]'], ['#help [data-gsize]'], ['#help [data-fun]'], ['#wantSwitch'],
      ['#themeBtns button'], ['#sizeBtns button'], // #315 MAKE IT MINE: the look and text size beside the decks too
    ],
  };
  // #315 MAKE IT MINE: the ways to make this phone yours, under the switches. Each opens the one that already exists
  // (EDIT on NOW, LAYOUT on DECKS, BUILD MY DASH), plus BACK TO HOW IT CAME: this phone's look, text size, NOW's
  // blocks, the DECKS layout and MY DASH pins back to the defaults, in one tap, with UNDO (kept until the next reset).
  const MINE_KEYS = ['theme', 'accent', 'liveStrength', 'size', 'deckview', 'dvName', 'viewChosen', 'deckColours', 'myDash', 'goMenu'];
  const mineKeys = () => { const k = MINE_KEYS.slice(); try { for (let i = 0; i < localStorage.length; i++) { const x = localStorage.key(i); if (x && x.startsWith('layout:')) k.push(x); } } catch (e) {} return k; };
  function resetMine() {
    const snap = {};
    try { mineKeys().forEach(k => { const v = localStorage.getItem(k); if (v != null) snap[k] = v; localStorage.removeItem(k); }); localStorage.setItem('mineUndo', JSON.stringify(snap)); } catch (e) {}
    location.reload();
  }
  function undoMine() {
    try {
      const snap = JSON.parse(localStorage.getItem('mineUndo') || 'null');
      if (!snap) return;
      mineKeys().forEach(k => localStorage.removeItem(k));
      Object.entries(snap).forEach(([k, v]) => localStorage.setItem(k, v));
      localStorage.removeItem('mineUndo');
    } catch (e) {}
    location.reload();
  }
  function mineRow(kind, p, gear) {
    const box = document.createElement('div'); box.className = 'here-mine';
    const h = document.createElement('small'); h.textContent = 'MAKE IT MINE · saved on this phone';
    const row = document.createElement('div'); row.className = 'buttons';
    const add = (text, fn, title) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (title) b.title = title; b.addEventListener('click', () => { p.hidden = true; gear.setAttribute('aria-expanded', 'false'); gear.classList.remove('on'); fn(); }); row.appendChild(b); return b; };
    if (kind === 'now') add('EDIT WHAT SHOWS', () => { const e = document.querySelector('#now [data-edit]'); if (e) { e.click(); const ed = $('nowEdit'); if (ed && !ed.hidden) ed.scrollIntoView({ block: 'nearest' }); } }, 'Turn NOW\'s blocks on or off and put them in your order');
    if (kind === 'decks') add('LAYOUT', () => { const l = $('layoutBtn'); if (l) l.click(); }, 'Tiles or waveforms, which decks, what shows, sizes');
    add('MY DASH PINS', () => { const b = document.querySelector('[data-build-dash]'); if (b) b.click(); }, 'Pin the things you use to the top of NOW and the DECKS bar');
    const back = add('BACK TO HOW IT CAME', resetMine, 'This phone\'s look, text size, NOW\'s blocks, the DECKS layout and MY DASH pins back to the defaults. UNDO puts them back.');
    back.className = 'here-reset';
    let has = false; try { has = !!localStorage.getItem('mineUndo'); } catch (e) {}
    if (has) add('UNDO THE RESET', undoMine, 'Put back what this phone had before BACK TO HOW IT CAME');
    box.append(h, row);
    return box;
  }
  function mirror(src, name) {
    const b = document.createElement('button');
    b.type = 'button';
    const sync = () => {
      const t = name ? name + ': ' + (src.checked ? 'ON' : 'OFF') : src.textContent.replace(/\s+/g, ' ').trim();
      if (b.textContent !== t) b.textContent = t;
      b.classList.toggle('on', name ? src.checked : src.classList.contains('on'));
      // a switch only for the box's own Wi-Fi (the owner's) isn't offered to WATCH FROM HOME either
      b.hidden = !!src.closest('.local-only') && document.body.classList.contains('remote');
    };
    b.addEventListener('click', () => {
      if (name) { src.checked = !src.checked; src.dispatchEvent(new Event('change')); }
      else src.click();
      setTimeout(sync, 50); setTimeout(sync, 600);
    });
    b._sync = sync;
    sync();
    return b;
  }
  function panel(kind, gear) {
    const p = document.createElement('div');
    p.className = 'here-set';
    p.id = 'here-' + kind;
    p.hidden = true;
    const row = document.createElement('div'); row.className = 'buttons';
    PANELS[kind].forEach(([sel, name]) => document.querySelectorAll(sel).forEach(src => {
      if (src.closest('.here-set')) return;
      if (src.id === 'awake' && src.parentElement.hidden) return; // no wake lock on this browser
      row.appendChild(mirror(src, name));
    }));
    p.appendChild(row);
    p.appendChild(mineRow(kind, p, gear)); // #315 MAKE IT MINE
    const more = document.createElement('div'); more.className = 'note';
    const a = document.createElement('a'); a.href = '#status'; a.textContent = 'ALL SETTINGS: STATUS';
    a.addEventListener('click', () => { p.hidden = true; gear.setAttribute('aria-expanded', 'false'); });
    more.appendChild(document.createTextNode('Same switches as in STATUS and HELP → DISPLAY. '));
    more.appendChild(a);
    p.appendChild(more);
    gear.addEventListener('click', () => {
      p.hidden = !p.hidden;
      gear.setAttribute('aria-expanded', String(!p.hidden));
      gear.classList.toggle('on', !p.hidden);
      if (!p.hidden) row.querySelectorAll('button').forEach(b => b._sync());
    });
    setInterval(() => { if (!p.hidden) row.querySelectorAll('button').forEach(b => b._sync()); }, 1000);
    return p;
  }
  function gearBtn(label) {
    const g = document.createElement('button');
    g.type = 'button'; g.className = 'here-gear'; g.textContent = '⚙︎';
    g.setAttribute('aria-label', label); g.title = label; g.setAttribute('aria-expanded', 'false');
    return g;
  }
  // NOW: the bar under the readout (index.html #nowHere holds + WANT and the arcade door)
  const nowBar = $('nowHere');
  if (nowBar) {
    const g = gearBtn('Settings for NOW');
    nowBar.appendChild(g);
    nowBar.after(panel('now', g));
  }
  // DECKS: a ⚙ at the left of the DECKS bar (LAYOUT stays where it is), its panel under the bar
  const bar = document.querySelector('#decks .deckbar');
  if (bar) {
    const g = gearBtn('Settings for DECKS (the ghost, WANTLIST)');
    g.id = 'decksGear';
    bar.insertBefore(g, bar.firstChild);
    bar.after(panel('decks', g));
  }

  // ---------- BOO'S ARCADE ----------
  const door = $('arcadeDoor');
  function doorTick() {
    if (!door) return;
    door.href = arcadeHref();
    door.hidden = role === 'dj'; // the DJ's NOW stays the DJ's
  }
  doorTick();
  setInterval(doorTick, 1000);
  document.querySelectorAll('[data-role]').forEach(b => b.addEventListener('click', () => setTimeout(doorTick)));

  // The share card (tap GHOST LINK): SHOW ITS CODE swaps the code and address for the arcade's, and back.
  const shareBox = document.querySelector('#share .share-box');
  if (shareBox) {
    const row = document.createElement('small');
    row.className = 'share-arcade';
    row.appendChild(document.createTextNode("BOO'S ARCADE · games on the live decks "));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mini'; b.id = 'shareArcade'; b.textContent = 'SHOW ITS CODE';
    row.appendChild(b);
    const btns = shareBox.querySelector('.buttons');
    shareBox.insertBefore(row, btns);
    let showing = false;
    const head = shareBox.querySelector('small'), headText = head ? head.textContent : '';
    const urlOf = on => { const base = typeof shareAddress === 'function' ? shareAddress() : location.origin + '/'; return on ? base + 'arcade.html' : base; };
    const show = on => {
      showing = on;
      const url = urlOf(on);
      $('shareAddr').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      $('shareQr').src = '/api/qr.svg?text=' + encodeURIComponent(url);
      if (head) head.textContent = on ? "BOO'S ARCADE ON THIS NETWORK" : headText;
      b.textContent = on ? 'BACK TO THE DASHBOARD' : 'SHOW ITS CODE';
      $('shareCopy').textContent = 'COPY';
    };
    b.addEventListener('click', () => show(!showing));
    $('shareBtn').addEventListener('click', () => { showing = false; b.textContent = 'SHOW ITS CODE'; if (head) head.textContent = headText; }); // app.js filled it in
    // COPY copies what's showing (app.js's own COPY copies the dashboard's address)
    $('shareCopy').addEventListener('click', async e => {
      if (!showing) return;
      e.stopImmediatePropagation();
      const a = urlOf(true);
      try { await navigator.clipboard.writeText(a); }
      catch (x) { const t = document.createElement('textarea'); t.value = a; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
      $('shareCopy').textContent = 'COPIED';
    }, true);
  }

  // GO TO: "arcade" opens it (not just the TOOLS row), plus the WANTLIST.
  if (typeof GOTO !== 'undefined') {
    GOTO.unshift(["BOO'S ARCADE · play now", 'arcade', 'arcade games game boo play wave ride fun']);
    GOTO.push(['WANTLIST · tracks you want (this phone)', 'played/wantlist', 'wantlist want id ids save find search buy beatport bandcamp discogs']);
    GOTO.push(['WANTLIST BUTTONS: ON / OFF (owner)', 'status/wantSwitchBox', 'wantlist want buttons switch owner']);
  }
  const goList = $('goList');
  if (goList) goList.addEventListener('click', e => {
    const a = e.target.closest('a[href="#arcade"]');
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    location.href = arcadeHref();
  }, true);
  addEventListener('hashchange', () => { if (location.hash === '#arcade') location.replace(arcadeHref()); });
  return { arcadeHref };
})();
