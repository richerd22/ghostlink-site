'use strict';
// #232 THE LINE, the booth's side (ASK THE DJ in QUEUE / KARAOKE mode). Own file; uses app.js globals (S, post,
// unlocked, needUnlock, glWhy). Text nodes only: every song, artist, name and note came from a guest's phone.
//
// - One badge where ASK THE DJ's sits (beside LAYOUT on DECKS, else the end of the tab row): "SINGING Mara · NEXT
//   Juno" (KARAOKE) / "NOW <song> · NEXT <song>" (a line) / "LINE 4". No new line on the corner window (#135).
// - Tap it: THE LINE. NEXT (the one on is done, the first in line goes on), NOW SINGING with OPEN (the stored YouTube
//   video, or a YouTube search, on this computer: one tap instead of typing; it never plays anything by itself),
//   SKIP, DONE; the line with ▲ ▼ (or drag), START, EDIT, SKIP, ✕; + ADD (hand-my-phone: type it in for someone);
//   DONE TONIGHT with BACK IN LINE.
// - STATUS → ASK THE DJ (in QUEUE / KARAOKE): per phone, the name filter, KEEP A COUNT, YOUR OWN LIST, the SINGERS screen.
const LineBooth = (() => {
  /** The link OPEN uses: the stored video, else a YouTube search for "<song> <artist> karaoke". Pure. */
  function openUrl(row, karaoke) {
    if (row.url) return row.url;
    const q = [row.song, row.artist, karaoke ? 'karaoke' : ''].filter(Boolean).join(' ');
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  }
  /** The badge's words from status `karaoke`. Pure. */
  function badgeText(k) {
    if (!k || !k.on) return '';
    const kar = k.mode === 'KARAOKE';
    const who = x => (kar && x.singer) ? x.singer : x.song;
    const nx = (k.next || [])[0];
    if (k.now) return (kar ? 'SINGING ' : 'NOW ') + who(k.now) + (nx ? ' · NEXT ' + who(nx) : '');
    return (kar ? 'SINGERS ' : 'LINE ') + (k.waiting || 0);
  }
  if (typeof document === 'undefined') return { openUrl, badgeText };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const kq = () => (typeof S !== 'undefined' && S.status && S.status.karaoke) || null;
  const rqs = () => (typeof S !== 'undefined' && S.status && S.status.requests) || null;
  const lineMode = () => { const r = rqs(); return !!(r && r.mode && r.mode !== 'VOTES'); };
  const kar = () => { const r = rqs(); return !!(r && r.mode === 'KARAOKE'); };
  const link = (text, href, cls) => { const a = el('a', 'btn mini' + (cls ? ' ' + cls : ''), text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };

  // ---------- the badge ----------
  const badge = el('button', 'rq-badge ln-badge');
  badge.type = 'button';
  badge.id = 'lnBadge';
  badge.hidden = true;
  badge.title = 'THE LINE: who\'s on, who\'s next';
  const nav = document.querySelector('header nav'), layoutBtn = $('layoutBtn');
  function place() {
    const decks = typeof curView === 'function' ? curView() === 'decks' : location.hash.startsWith('#decks');
    const home = decks && layoutBtn ? layoutBtn.parentNode : nav;
    if (!home) return;
    if (decks && layoutBtn) { if (badge.nextSibling !== layoutBtn) home.insertBefore(badge, layoutBtn); }
    else if (badge.parentNode !== home) home.append(badge);
    badge.classList.toggle('in-bar', !!(decks && layoutBtn));
  }
  place();
  window.addEventListener('hashchange', place);
  badge.addEventListener('click', () => open(panel.hidden));

  // ---------- the panel ----------
  const panel = el('div', 'rq-panel ln-panel');
  panel.id = 'lnPanel';
  panel.hidden = true;
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'The line');
  const top = el('div', 'rq-top');
  const title = el('b', null, 'THE LINE');
  const nextB = btn('NEXT ▶', 'mini ln-next', () => act('/api/requests/line/next', {}));
  nextB.title = 'The one on now is done; the first in line goes on';
  const addB = btn('+ ADD', 'mini', () => form(null));
  const pauseB = btn('PAUSE', 'mini', () => act('/api/requests/pause', { paused: !(rqs() && rqs().paused) }, true));
  const closeB = btn('CLOSE', 'mini', () => open(false));
  top.append(title, el('span', 'sp'), nextB, addB, pauseB, closeB);
  const say = el('div', 'rq-say');
  const body = el('div', 'rq-list');
  panel.append(top, say, body);
  document.body.append(panel);

  let data = null, seen = -1, busy = false, editing = undefined, formMsg = '';
  function open(on) {
    panel.hidden = !on;
    badge.classList.toggle('on', on);
    if (on) { seen = -1; tick(); }
  }

  async function load() {
    try {
      const r = await fetch('/api/requests/line/all', { cache: 'no-store' });
      if (r.status === 401 || r.status === 403) { data = null; say.textContent = 'The line needs the password or tonight\'s crew code (STATUS, the lock).'; body.replaceChildren(); return; }
      if (r.ok) { data = await r.json(); say.textContent = ''; }
    } catch (e) { /* keep what's shown */ }
    draw();
  }

  async function act(path, b, keepData) {
    if (busy) return null;
    busy = true;
    let r = null;
    try {
      r = await post(path, b);
      const j = await r.json().catch(() => ({}));
      if (r.ok && !keepData) { data = j; draw(); }
      else if (!r.ok) { say.textContent = j.error || ('That didn\'t go through: ' + (typeof glWhy === 'function' ? glWhy(r.status, j) : r.status)); }
    } catch (e) { /* the next status brings it back */ }
    busy = false;
    return r;
  }

  function words(x) {
    const t = el('div', 'tx');
    t.append(el('b', null, x.song));
    const sub = (kar() ? [x.singer, x.artist] : [x.artist, x.singer]).filter(Boolean).join(' · '); // KARAOKE: the singer first
    if (sub) t.append(el('span', 'ar', sub));
    const tags = [x.note, x.video ? 'VIDEO LINK' : '', x.booth ? 'ADDED HERE' : '', x.fromList ? 'FROM YOUR LIST' : ''].filter(Boolean).join(' · ');
    if (tags) t.append(el('span', 'who', tags));
    return t;
  }

  let dragId = null;
  function draw() {
    const s = rqs();
    pauseB.textContent = s && s.paused ? 'OPEN AGAIN' : 'PAUSE';
    pauseB.classList.toggle('on', !!(s && s.paused));
    if (!data) return;
    const k = kar();
    const line = data.line || [];
    title.textContent = (k ? 'KARAOKE' : 'THE LINE') + ' · ' + line.length + ' WAITING' + (s && s.paused ? ' · PAUSED' : '');
    nextB.disabled = !data.now && !line.length;
    const parts = [];
    if (editing !== undefined) parts.push(formBox());
    // NOW
    const now = data.now;
    const nb = el('div', 'ln-nowrow');
    if (now) {
      nb.append(el('small', null, k ? 'NOW SINGING' : 'NOW'), words(now));
      const a = el('div', 'acts');
      a.append(link(now.url ? 'OPEN VIDEO ↗' : 'FIND IT ↗', openUrl(now, k), now.url ? 'on' : ''),
        btn('DONE', 'mini', () => act('/api/requests/line/next', {})),
        btn('SKIP', 'mini', () => act('/api/requests/line/next', { skip: true })),
        btn('EDIT', 'mini', () => form(now)),
        btn('BACK IN LINE', 'mini', () => act('/api/requests/line/state', { id: now.id, state: 'WAITING' })));
      nb.append(a);
    } else nb.append(el('small', null, line.length ? 'NOBODY ON YET · NEXT ▶ STARTS NUMBER 1' : (s && s.on ? 'THE LINE IS EMPTY. The QR is in STATUS → ASK THE DJ.' : 'ASK THE DJ is off tonight (STATUS → ASK THE DJ).')));
    parts.push(nb);
    // THE LINE
    line.forEach((x, i) => {
      const d = el('div', 'rq-row ln-row');
      d.draggable = true;
      d.addEventListener('dragstart', e => { dragId = x.id; e.dataTransfer.effectAllowed = 'move'; d.classList.add('drag'); });
      d.addEventListener('dragend', () => { dragId = null; d.classList.remove('drag'); });
      d.addEventListener('dragover', e => { if (dragId && dragId !== x.id) { e.preventDefault(); d.classList.add('over'); } });
      d.addEventListener('dragleave', () => d.classList.remove('over'));
      d.addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); if (dragId && dragId !== x.id) act('/api/requests/line/move', { id: dragId, to: x.n }); });
      d.append(el('span', 'v', String(x.n)), words(x));
      const a = el('div', 'acts');
      const up = btn('▲', 'mini', () => act('/api/requests/line/move', { id: x.id, dir: 'up' })); up.disabled = i === 0; up.setAttribute('aria-label', 'Move up');
      const dn = btn('▼', 'mini', () => act('/api/requests/line/move', { id: x.id, dir: 'down' })); dn.disabled = i === line.length - 1; dn.setAttribute('aria-label', 'Move down');
      const rm = btn('✕', 'mini', () => {
        if (rm.dataset.sure) act('/api/requests/line/remove', { id: x.id });
        else { rm.dataset.sure = '1'; rm.textContent = 'REMOVE?'; setTimeout(() => { delete rm.dataset.sure; rm.textContent = '✕'; }, 4000); }
      });
      rm.setAttribute('aria-label', 'Remove from the line');
      a.append(up, dn, link(x.url ? 'OPEN ↗' : 'FIND ↗', openUrl(x, k)), btn('START', 'mini', () => act('/api/requests/line/state', { id: x.id, state: 'NOW' })),
        btn('EDIT', 'mini', () => form(x)), btn('SKIP', 'mini', () => act('/api/requests/line/state', { id: x.id, state: 'SKIPPED' })), rm);
      d.append(a);
      parts.push(d);
    });
    // DONE TONIGHT
    const done = data.done || [];
    if (done.length) {
      const det = el('details', 'ln-done');
      det.open = doneOpen;
      det.addEventListener('toggle', () => { doneOpen = det.open; });
      det.append(el('summary', null, 'DONE TONIGHT (' + done.length + ')'));
      done.forEach(x => {
        const d = el('div', 'rq-row st-played');
        d.append(el('span', 'v', '·'), words(x));
        const a = el('div', 'acts');
        a.append(el('span', 'done', x.state === 'SUNG' ? (k ? 'SUNG' : 'DONE') : 'SKIPPED'), btn('BACK IN LINE', 'mini', () => act('/api/requests/line/state', { id: x.id, state: 'WAITING' })));
        d.append(a);
        det.append(d);
      });
      parts.push(det);
    }
    body.replaceChildren(...parts);
  }
  let doneOpen = false;

  // ---------- + ADD / EDIT (hand-my-phone: the booth types it in) ----------
  const f = {};
  function form(row) {
    editing = row;
    formMsg = '';
    ['song', 'artist', 'singer', 'note', 'video'].forEach(k => { f[k] = row ? (k === 'video' ? (row.url || '') : (row[k] || '')) : ''; });
    draw();
    setTimeout(() => { const i = panel.querySelector('.ln-form input'); if (i) i.focus(); }, 0);
  }
  function formBox() {
    const box = el('form', 'ln-form');
    box.autocomplete = 'off';
    const k = kar();
    const field = (key, label, max, ph) => {
      const l = el('label', null, label);
      const i = el('input'); i.maxLength = max; i.value = f[key] || ''; i.placeholder = ph || '';
      i.addEventListener('input', () => { f[key] = i.value; });
      l.append(i);
      return l;
    };
    box.append(el('b', null, editing ? 'EDIT' : (k ? 'ADD A SINGER' : 'ADD A SONG')),
      field('song', 'SONG', 80, 'Song title'), field('artist', 'ARTIST', 60, ''), field('singer', k ? 'SINGER' : 'NAME (OPTIONAL)', 24, ''),
      field('video', 'YOUTUBE LINK (OPTIONAL)', 300, 'youtube.com or youtu.be'), field('note', 'NOTE (OPTIONAL)', 80, ''));
    const row = el('div', 'acts');
    const send = async top => {
      const b = { song: f.song, artist: f.artist, singer: f.singer, note: f.note, video: f.video };
      const r = editing ? await act('/api/requests/line/edit', Object.assign({ id: editing.id }, b)) : await act('/api/requests/line/add', Object.assign({ top: !!top }, b));
      if (r && r.ok) { editing = undefined; draw(); }
    };
    if (editing) row.append(btn('SAVE', 'mini on', () => send()));
    else row.append(btn('ADD TO THE END', 'mini on', () => send(false)), btn('ADD AS NEXT', 'mini', () => send(true)));
    row.append(btn('CANCEL', 'mini', () => { editing = undefined; draw(); }));
    box.append(row);
    box.addEventListener('submit', e => { e.preventDefault(); send(false); });
    return box;
  }

  function tick() {
    const k = kq();
    const on = lineMode() && !!(k && k.on);
    const txt = on ? badgeText(k) : '';
    if (badge.textContent !== txt) badge.textContent = txt;
    badge.hidden = !on && panel.hidden;
    badge.classList.toggle('some', on && (!!k.now || k.waiting > 0));
    if (!lineMode() && !panel.hidden) open(false);
    if (!panel.hidden && k && k.changed !== seen) { seen = k.changed; if (editing === undefined) load(); }
    else if (!panel.hidden && editing === undefined) draw();
    settings();
  }
  setInterval(tick, 1000);

  // ---------- STATUS → ASK THE DJ, in QUEUE / KARAOKE: the line's own options ----------
  const host = $('rqSettings');
  let box = null, key = '', listBox = null;
  async function setting(b) {
    if (typeof unlocked !== 'undefined' && !unlocked) return needUnlock();
    const r = await post('/api/requests/settings', b);
    if (r.status === 403) sayNote('That needs the owner\'s password, not tonight\'s crew code.');
    key = '';
  }
  let noteText = '';
  function sayNote(t) { noteText = t; key = ''; }
  function settings() {
    if (!host) return;
    if (!box) { box = el('div', 'ln-settings local-only'); host.after(box); }
    const k = kq(), r = rqs();
    const show = lineMode() && !!k;
    box.hidden = !show;
    if (!show) { if (listBox) listBox.hidden = true; return; }
    const o = k.options || {};
    const kk = JSON.stringify([r.mode, o, k.songs, noteText]);
    if (kk === key) return;
    key = kk;
    const rows = [];
    const per = el('div', 'rq-opt');
    const pb = el('div', 'buttons');
    [[1, 'ONE'], [2, 'TWO'], [3, 'THREE'], [0, 'NO LIMIT']].forEach(([n, label]) => pb.append(btn(label, o.perPhone === n ? 'on' : '', () => setting({ perPhone: n }))));
    per.append(el('span', 'note', 'SONGS IN LINE PER PHONE: after a phone\'s song is ' + (r.mode === 'KARAOKE' ? 'sung' : 'done') + ', it can add the next.'), pb);
    rows.push(per);
    const opt = (label, field, val, what) => {
      const d = el('div', 'rq-opt');
      d.append(btn(label + ': ' + (val ? 'ON' : 'OFF'), val ? 'on' : '', () => setting({ [field]: !val })), el('span', 'note', what));
      return d;
    };
    rows.push(opt('NAME FILTER', 'nameFilter', o.nameFilter !== false, 'Refuses rude names and notes (a short list). Slurs and links are always refused.'));
    rows.push(opt('KEEP A COUNT', 'keepCount', o.keepCount !== false, 'The line and its names go at the end of the night. This keeps only how many joined and sang, as numbers.'));
    if (k.songs) rows.push(opt('ONLY FROM YOUR LIST', 'listOnly', !!o.listOnly, 'Guests can only pick songs from your list (no typing their own).'));
    const sc = el('div', 'rq-opt');
    sc.append(link(r.mode === 'KARAOKE' ? 'OPEN THE SINGERS SCREEN' : 'OPEN THE LINE SCREEN', 'sing.html'),
      el('span', 'note', 'For a TV: NOW ' + (r.mode === 'KARAOKE' ? 'SINGING' : 'PLAYING') + ', UP NEXT and the next three, big, with the QR to join.'));
    rows.push(sc);
    if (noteText) rows.push(el('div', 'note warn', noteText));
    box.replaceChildren(...rows);
    songList();
  }

  // YOUR OWN LIST: its own block (so typing isn't redrawn away), owner only
  function songList() {
    if (listBox) { listBox.hidden = false; sum.textContent = 'YOUR OWN LIST' + ((kq() || {}).songs ? ' (' + kq().songs + ' SONGS)' : ''); return; }
    listBox = el('details', 'rq-blocked ln-list local-only');
    sum = el('summary', null, 'YOUR OWN LIST');
    const ta = el('textarea'); ta.rows = 5; ta.setAttribute('aria-label', 'Your song list, one per line'); ta.placeholder = 'One song a line: Song - Artist\nor a CSV: song,artist,youtube link';
    const file = el('input'); file.type = 'file'; file.accept = '.txt,.csv,text/plain,text/csv';
    file.addEventListener('change', async () => { const fl = file.files && file.files[0]; if (fl) ta.value = await fl.text(); });
    const msgEl = el('div', 'note', 'Guests search it as they type, right on the box (no internet). Up to 5000 songs. Only you can change it.');
    const save = async text => {
      if (typeof unlocked !== 'undefined' && !unlocked) return needUnlock();
      const r = await post('/api/requests/line/songs', { text });
      const j = await r.json().catch(() => ({}));
      msgEl.textContent = r.ok ? (j.count ? 'Loaded: ' + j.count + ' songs.' : 'Your list is cleared.') : r.status === 403 ? 'That needs the owner\'s password, not tonight\'s crew code.' : (j.error || 'Didn\'t load: ' + glWhy(r.status, j));
      msgEl.classList.toggle('warn', !r.ok);
      if (r.ok) ta.value = '';
    };
    const row = el('div', 'buttons');
    row.append(btn('LOAD THE LIST', '', () => save(ta.value)), btn('CLEAR IT', '', () => { if (confirm('Clear your song list?')) save(''); }));
    listBox.append(sum, ta, file, row, msgEl);
    box.after(listBox);
    sum.textContent = 'YOUR OWN LIST' + ((kq() || {}).songs ? ' (' + kq().songs + ' SONGS)' : '');
  }
  let sum = null;

  return { open, openUrl, badgeText };
})();
if (typeof module !== 'undefined') module.exports = LineBooth;
