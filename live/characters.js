'use strict';
// CHARACTERS (DECISIONS #182). BOO, the sheet ghost, stays the default. The rest of the cast are the same drawing:
// the B SHEET's 5 lines of 8 columns (plus the spare one on the right), re-dressed. Every page keeps building BOO's
// own text exactly as before (fun.js faces and eggs, dances.js bodies and hems, the TV ghost's steps), and ONE pure
// function, dress(text, id), swaps the structural glyphs by where they sit:
//   row 1   the crown   `  .--.  `, or the headphones crown ` _.--._ ` (a party hat stays a party hat)
//   row 2   the shoulders `/` and `\` (the eyes, the headphone cups and the sweat drop are never touched)
//   rows 3-4 the walls `|` (arms, grins, the coffee stay); a plain row may carry the character's chest mark
//   row 5   the hem, glyph by glyph (`\` and `/`), so every dance hem, swish and kick still works
// So any face, egg, dance or hem step works for any character with no special cases, and a character can never have
// a face BOO doesn't. BOO is the identity: the same text, untouched. An unknown name, a text that isn't the ghost, or
// any error: BOO. The cast never talks. With GHOST MOODS off there are no reactions, whoever is picked.
// Picked per phone (localStorage `character`), `?character=` on a link, or the owner's pick for the box
// (GET /api/look → character). Order: the link, this phone, the box, BOO.
// The brand's own ghost (the logo, the sticker, GHOST WRAPPED, BOO'S ARCADE) is always BOO.
const Characters = (() => {
  // crown / phones: 8 columns. sh = shoulders, wall = sides, hem = what `\` and `/` become.
  // chest: what a plain body row shows between the walls (6 columns each), or null.
  const CAST = [
    { id: 'boo', name: 'BOO', line: 'THE HOUSE GHOST. READS EVERY DECK. NEVER SAYS A WORD.' },
    { id: 'crate', name: 'CRATE', line: 'A RECORD CRATE. CARRIES THE WHOLE NIGHT. NEVER PICKS A SONG.',
      crown: ' |||||| ', phones: '_||||||_', sh: ['[', ']'], wall: ['|', '|'], hem: ['=', '-'], chest: null },
    { id: 'cat', name: 'CAT', line: 'SHORT FOR CAT6. SLEEPS ON THE WARM AMP. NEVER UNPLUGGED.',
      crown: ' /\\__/\\ ', phones: '_/\\__/\\_', sh: ['(', ')'], wall: ['|', '|'], hem: ['u', 'u'], chest: null },
    { id: 'echo', name: 'ECHO', line: 'A BAT. FINDS THE BEAT BY EAR. HANGS AROUND AFTER.',
      crown: '/\\.--./\\', phones: '/\\_--_/\\', sh: ['/', '\\'], wall: ['<', '>'], hem: ['v', 'v'], chest: null },
    { id: 'moth', name: 'MOTH', line: 'HERE FOR THE LIGHTS. STAYS FOR THE BLACKOUT.',
      crown: ' \\.--./ ', phones: '_\\.--./_', sh: ['(', ')'], wall: ['{', '}'], hem: ["'", '.'], chest: null },
    { id: 'pilot', name: 'PILOT', line: 'A PILOT LIGHT. STILL ON AFTER LOAD-OUT. SOMEONE HAS TO BE.',
      crown: '  ./\\.  ', phones: ' _./\\._ ', sh: ['(', ')'], wall: ['(', ')'], hem: ['~', '-'], chest: null },
    { id: 'switch', name: 'SWITCH', line: 'EIGHT PORTS. KNOWS WHO IS PLUGGED IN. TELLS NOBODY.',
      crown: ' ______ ', phones: '_======_', sh: ['|', '|'], wall: ['|', '|'], hem: ['[', ']'], chest: ['      ', ' .:.: '] },
    { id: 'fader', name: 'FADER', line: 'UP. DOWN. THAT IS THE WHOLE JOB. LOVES IT.',
      crown: '--[==]--', phones: '_-[==]-_', sh: ['|', '|'], wall: ['|', '|'], hem: ["'", '|'], chest: null },
    { id: 'bars', name: 'BARS', line: 'COLOUR BARS. FIRST ON EVERY SCREEN. NEVER IN THE SHOW.',
      crown: ' .----. ', phones: '_.----._', sh: ['|', '|'], wall: ['[', ']'], hem: ['_', '_'], chest: ['||||||', '||||||'] },
  ];
  const BY = {};
  CAST.forEach(c => { BY[c.id] = c; });
  const ID = /^[a-z0-9]{1,16}$/;
  const known = id => typeof id === 'string' && ID.test(id) && Object.prototype.hasOwnProperty.call(BY, id);

  const CROWN = '  .--.  ', PHONES = ' _.--._ ';
  const HEM = /^[\\/ _.]+$/; // the hem row: zigzags, with a kick, a toe or a ripple in it

  /** Is this text the ghost as every page draws it (4 or 5 lines, the sheet's crown or a hat, a zigzag hem)? Pure. */
  function isGhost(text) {
    if (typeof text !== 'string' || text.length > 200) return false;
    const L = text.split('\n');
    if (L.length < 4 || L.length > 5) return false;
    const hem = L[L.length - 1];
    return HEM.test(hem) && hem.replace(/[^\\/]/g, '').length >= 4 && L[1].indexOf('/') >= 0 && L[1].lastIndexOf('\\') > L[1].indexOf('/');
  }

  /** BOO's text as `id`. Pure. Anything unexpected comes back exactly as it went in. */
  function dress(text, id) {
    try {
      const c = BY[known(id) ? id : 'boo'];
      if (!c || c.id === 'boo' || !isGhost(text)) return text;
      const L = text.split('\n'), last = L.length - 1;
      // the crown: only the two the sheet has; a hat (or anything else up there) stays
      const short = L[0].length < 8, head = L[0].padEnd(8).slice(0, 8), tail = L[0].slice(8);
      if (head === CROWN) L[0] = c.crown + tail;
      else if (head === PHONES) L[0] = c.phones + tail;
      if (short && !tail) L[0] = L[0].replace(/\s+$/, '');
      // the shoulders: the first `/` and the last `\` of the face row
      const a = L[1].indexOf('/'), b = L[1].lastIndexOf('\\');
      if (a >= 0 && a <= 2 && b > a) L[1] = L[1].slice(0, a) + c.sh[0] + L[1].slice(a + 1, b) + c.sh[1] + L[1].slice(b + 1);
      // the walls (and the chest mark, only on a row the pose left plain)
      for (let i = 2; i < last; i++) {
        const x = L[i].indexOf('|'), y = L[i].lastIndexOf('|');
        if (x < 0 || y <= x) continue;
        let mid = L[i].slice(x + 1, y);
        const mark = c.chest && c.chest[i - 2];
        if (mark && mid === '      ') mid = mark;
        L[i] = L[i].slice(0, x) + c.wall[0] + mid + c.wall[1] + L[i].slice(y + 1);
      }
      // the hem, glyph by glyph
      let hem = '';
      for (const ch of L[last]) hem += ch === '\\' ? c.hem[0] : ch === '/' ? c.hem[1] : ch;
      L[last] = hem;
      return L.join('\n');
    } catch (e) { return text; }
  }

  /** Which one, from a link's pick, this phone's, the box's. Pure. */
  function resolve(url, phone, box) {
    for (const v of [url, phone, box]) if (known(v)) return v;
    return 'boo';
  }

  if (typeof document === 'undefined') return { CAST, known, dress, isGhost, resolve };

  // ---------- the page ----------
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
  const fromUrl = (() => { try { return (new URLSearchParams(location.search).get('character') || '').toLowerCase(); } catch (e) { return ''; } })();
  let box = store('characterBox') || '';
  let cur = resolve(fromUrl, store('character'), box);
  const dressed = new Set(); // every element we've put the ghost on, to re-dress when the pick changes

  /** Put BOO's text on an element, dressed. The text itself is kept beside it (see read). */
  function put(el, text) {
    if (!el) return;
    let out = text;
    try { el.__boo = text; dressed.add(el); out = dress(text, cur); } catch (e) {}
    if (el.textContent !== out) el.textContent = out;
    el.__booOut = out;
  }
  /** BOO's own text for an element (what the page's code wrote), whoever is on screen. */
  function read(el) {
    if (!el) return '';
    const t = el.textContent;
    return typeof el.__boo === 'string' && t === el.__booOut ? el.__boo : t;
  }
  /** Dress the ghosts a page has in its own HTML (the header's first paint, the TV pages' corners). */
  function sweep(root) {
    try {
      (root || document).querySelectorAll('pre').forEach(p => {
        if (p.closest && p.closest('[data-boo-only], .char-pick')) return; // the brand's own ghost stays BOO
        const t = read(p);
        if (isGhost(t)) put(p, t);
      });
    } catch (e) {}
  }
  function redraw() {
    dressed.forEach(el => { if (!el.isConnected) { dressed.delete(el); return; } put(el, read(el)); });
    sweep();
    try { document.documentElement.dataset.character = cur; } catch (e) {}
    paintPick();
  }
  function pick(id) {
    if (!known(id)) return false;
    store('character', id);
    cur = resolve(fromUrl, id, box);
    redraw();
    return true;
  }
  /** The owner's pick for the box: phones that never picked one get it. Read quietly; no answer = no change. */
  async function loadBox() {
    try {
      const r = await fetch('/api/look', { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json(), v = j && typeof j.character === 'string' ? j.character : '';
      const next = known(v) ? v : '';
      if (next === box) return;
      box = next; store('characterBox', box || null);
      const was = cur; cur = resolve(fromUrl, store('character'), box);
      if (cur !== was) redraw(); else paintPick();
    } catch (e) { /* no answer: carry on as we are */ }
  }

  // ---------- the picker (HELP → DISPLAY → CHARACTERS) ----------
  const FACES = ['oo', 'oo', '^^', 'oo', '..', 'oo', '▀▀', 'oo', '**'];
  const face = eyes => ['  .--.  ', ' / ' + eyes + ' \\ ', '|      |', '|      |', ' \\/\\/\\/ '].join('\n');
  let mount = null, note = null, tick = 0, timer = 0;
  function paintPick() {
    if (!mount) return;
    mount.querySelectorAll('[data-character]').forEach(b => {
      const id = b.dataset.character, on = id === cur;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      const tag = b.querySelector('i');
      if (tag) tag.textContent = id === (box || 'boo') ? 'THE BOX' : '';
    });
    const c = BY[cur];
    if (note) note.textContent = c.name + ' · ' + c.line;
  }
  function picker(el) {
    if (!el || mount) return;
    mount = el; el.classList.add('char-pick');
    const row = document.createElement('div'); row.className = 'char-row';
    CAST.forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.character = c.id; b.title = c.line;
      const p = document.createElement('pre'); p.setAttribute('aria-hidden', 'true'); p.textContent = dress(face('oo'), c.id);
      const n = document.createElement('b'); n.textContent = c.name;
      const tag = document.createElement('i');
      b.append(p, n, tag);
      b.addEventListener('click', () => pick(c.id));
      row.appendChild(b);
    });
    note = document.createElement('div'); note.className = 'note char-line';
    const acts = document.createElement('div'); acts.className = 'buttons';
    const set = document.createElement('button'); set.type = 'button'; set.textContent = 'SET FOR THE BOX';
    set.title = 'Owner: phones that have not picked one get this one.';
    const said = document.createElement('span'); said.className = 'note char-said'; said.setAttribute('role', 'status');
    set.addEventListener('click', async () => {
      if (typeof post !== 'function') return;
      const want = cur, r = await post('/api/look/default', { character: want });
      let j = {}; try { j = await r.json(); } catch (e) {}
      if (r.ok) { box = want; store('characterBox', box); said.textContent = BY[want].name + ' is the box\'s now.'; paintPick(); }
      else { const why = typeof glWhy === 'function' ? glWhy : null; said.textContent = why ? why(r.status, j) : (j.error || 'Didn\'t save.'); } // plainwhy.js on the dashboard; the TV pages have no picker
    });
    acts.append(set, said);
    el.append(row, note, acts);
    paintPick();
    // a little life in the tiles: a face now and then, never for phones that ask for less motion
    let still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (!still) timer = setInterval(() => {
      if (document.hidden || !mount.offsetParent) return;
      tick++;
      mount.querySelectorAll('[data-character]').forEach((b, i) => {
        const p = b.querySelector('pre'), t = dress(face(FACES[(tick + i * 2) % FACES.length]), b.dataset.character);
        if (p && p.textContent !== t) p.textContent = t;
      });
    }, 1600);
  }

  function start() {
    try { document.documentElement.dataset.character = cur; } catch (e) {}
    sweep();
    picker(document.getElementById('charPick'));
    loadBox();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // another tab picked one: follow it
  try { addEventListener('storage', e => { if (e.key === 'character') { cur = resolve(fromUrl, store('character'), box); redraw(); } }); } catch (e) {}

  return { CAST, known, dress, isGhost, resolve, put, read, sweep, pick, picker, get id() { return cur; }, get box() { return box || 'boo'; } };
})();
if (typeof module !== 'undefined') module.exports = Characters;
