'use strict';
// #260 LONG NAMES + SAVED IDS on the dashboard. Richard, Dec 20 (on the panel's HISTORY): "It doesn't let you see the
// full name if it's too long. I clicked on it to try and see the full name and added to my saved, can't unadd also in
// any way easily."
// - A tap on a name that's cut short (a deck's title, a STACKED row, a PLAYED row, a saved one) opens a small card with
//   the whole name. Nothing else happens on that tap.
// - PLAYED rows: the card also has SAVE ID (a second, clear button) or, once saved, SAVED + UN-SAVE. Saved IDs live on
//   the box for tonight (GET/POST /api/saved; HARD STOP's panels use /api/hardstop/saved, the same list), so a save
//   from a panel can be undone here and the other way round.
// - PLAYED → SAVED IDS: tonight's list, whole names, who saved it, UN-SAVE on each, COPY.
// - HIDE IDS: a hidden track shows as ID - ID and can't be saved (the box refuses too).
// Text nodes only: names come from the network. Own file; if it fails the dashboard carries on.
const SavedIds = (() => {
  /** "Artist - Title" lines for COPY. Pure. */
  function text(list) {
    return ['SAVED IDS · ' + list.length, '', ...list.map(i => (i.artist ? i.artist + ' - ' : '') + i.title)].join('\n');
  }
  /** Is this element's text cut short? */
  const cut = e => !!e && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2);
  if (typeof document === 'undefined') return { text };

  const $id = id => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const css = document.createElement('style');
  css.textContent = `
    .gl-sheet { position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 60; width: min(560px, calc(100vw - 24px));
      background: var(--bg, #000); border: 1px solid var(--fg, #fff); padding: 12px 14px; display: grid; gap: 6px; }
    .gl-sheet small { color: var(--grey, #9a9a9a); font-size: 11px; letter-spacing: .1em; }
    .gl-sheet b { font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }
    .gl-sheet span { color: var(--grey, #9a9a9a); overflow-wrap: anywhere; }
    .gl-sheet .buttons { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
    .gl-sheet .gs-note { color: var(--grey, #9a9a9a); font-size: 12px; }
    .played li[data-at] { cursor: pointer; }
    .played li .saved-mark { color: var(--grey, #9a9a9a); font-size: 11px; letter-spacing: .08em; margin-left: 6px; }
    .saved-list { list-style: none; margin: 0; padding: 0; }
    .saved-list li { border-top: 1px solid var(--line, #222); padding: 8px 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; align-items: center; }
    .saved-list li b { font-weight: 600; overflow-wrap: anywhere; }
    .saved-list li span, .saved-list li small { color: var(--grey, #9a9a9a); overflow-wrap: anywhere; }
    .saved-list li small { font-size: 12px; }
    .saved-list li button { grid-row: 1 / span 3; grid-column: 2; }`;
  document.head.appendChild(css);

  let list = [], night = '';
  const keyOf = (at, p) => at + '|' + p;
  const has = (at, p) => list.some(i => keyOf(i.at, i.player) === keyOf(at, p));
  async function load() {
    try { const r = await fetch('/api/saved', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); list = j.list || []; night = j.night || ''; } } catch (e) { return; }
    render(); marks();
  }
  async function act(action, at, player) {
    let r;
    try { r = await fetch('/api/saved', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, at: +at, player: +player, by: 'DASHBOARD' }) }); }
    catch (e) { return { ok: false, reason: "COULDN'T REACH THE BOX" }; }
    const j = await r.json().catch(() => ({}));
    await load();
    return r.ok ? j : { ok: false, reason: j.reason || "DIDN'T SAVE" };
  }

  // ---------- the card ----------
  let sheet = null, closeT = 0;
  function close() { if (sheet) { sheet.remove(); sheet = null; } clearTimeout(closeT); }
  function open(o) { // {head, title, artist, at?, player?, hidden?}
    close();
    sheet = el('div', 'gl-sheet'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'The whole name');
    if (o.head) sheet.appendChild(el('small', null, o.head));
    sheet.appendChild(el('b', null, o.title || ''));
    if (o.artist) sheet.appendChild(el('span', null, o.artist));
    const row = el('div', 'buttons'), note = el('div', 'gs-note');
    if (o.at && !o.hidden && !viewingPast()) {
      const draw = () => {
        row.querySelectorAll('.gs-save').forEach(b => b.remove());
        const saved = has(o.at, o.player);
        const b = el('button', 'gs-save' + (saved ? ' on' : ''), saved ? 'UN-SAVE' : 'SAVE ID'); b.type = 'button';
        b.addEventListener('click', async () => {
          b.disabled = true;
          const j = await act(saved ? 'unsave' : 'save', o.at, o.player);
          note.textContent = j.ok ? (j.saved ? 'SAVED. It stays on the box for tonight: PLAYED → SAVED IDS.' : 'UN-SAVED.') : j.reason;
          draw();
        });
        row.insertBefore(b, row.firstChild);
        if (saved && !note.textContent) note.textContent = 'SAVED tonight.';
      };
      draw();
    } else if (o.hidden) note.textContent = 'HIDDEN BY THE DJ: nothing to save.';
    const c = el('button', 'ghostbtn', 'CLOSE'); c.type = 'button'; c.addEventListener('click', close);
    row.appendChild(c);
    sheet.append(row, note);
    document.body.appendChild(sheet);
    closeT = setTimeout(close, 60000);
  }
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  const viewingPast = () => typeof viewNight !== 'undefined' && !!viewNight;

  // PLAYED rows: a tap shows the whole name and SAVE ID (never saves on the first tap).
  const pl = $id('playedList');
  if (pl) pl.addEventListener('click', e => {
    const li = e.target.closest('li[data-at]');
    if (!li) return;
    const what = li.querySelector('.what'), art = what && what.querySelector('span');
    const artist = art ? art.textContent : '';
    const title = what && what.firstChild && what.firstChild.nodeType === 3 ? what.firstChild.textContent.trim() : '';
    const hidden = title === 'ID' && artist === 'ID';
    open({ head: 'DECK ' + li.dataset.p + ' · ' + (li.querySelector('time') || {}).textContent, title, artist, at: li.dataset.at, player: li.dataset.p, hidden });
  });
  // Names cut short anywhere else: the deck tiles, STACKED rows. Only when cut, so other taps keep their jobs.
  document.addEventListener('click', e => {
    const t = e.target.closest('.deck .title, .deck .artist, .stack .srow .st');
    if (!t || !cut(t)) return;
    const tile = t.closest('[data-player]');
    const d = tile && typeof S !== 'undefined' && S.decks ? S.decks[+tile.dataset.player] : null;
    open(d && d.title ? { head: 'DECK ' + d.player, title: d.title, artist: d.artist || '' } : { title: t.textContent });
  });

  // ---------- PLAYED → SAVED IDS ----------
  let box = null;
  function build() {
    const want = $id('go-played-wantlist'), pls = $id('playedList');
    if (!want && !pls) return;
    box = el('details', 'wantlist'); box.id = 'go-played-saved'; box.hidden = true;
    const sum = el('summary', null, 'SAVED IDS '); const n = el('span'); n.id = 'savedN'; sum.appendChild(n); box.appendChild(sum);
    box.appendChild(el('div', 'note', 'Tracks saved tonight from a HARD STOP panel, a phone or here: kept on the box for tonight. Tap a PLAYED row to save one. UN-SAVE takes it off for everyone.'));
    const b = el('div', 'buttons'); const cp = el('button', null, 'COPY'); cp.type = 'button'; cp.id = 'savedCopy'; b.appendChild(cp); box.appendChild(b);
    cp.addEventListener('click', async () => {
      const t = text(list);
      try { await navigator.clipboard.writeText(t); cp.textContent = 'COPIED'; } catch (e) { cp.textContent = "COULDN'T COPY"; }
      setTimeout(() => { cp.textContent = 'COPY'; }, 1500);
    });
    const ol = el('ol', 'saved-list'); ol.id = 'savedList'; box.appendChild(ol);
    (want || pls).parentNode.insertBefore(box, want || pls);
  }
  function render() {
    if (!box) build();
    if (!box) return;
    box.hidden = !list.length || viewingPast();
    $id('savedN').textContent = list.length ? '(' + list.length + ')' : '';
    const ol = $id('savedList'); ol.textContent = '';
    list.forEach(i => {
      const li = el('li');
      li.appendChild(el('b', null, i.title));
      const x = el('button', 'mini', 'UN-SAVE'); x.type = 'button';
      x.addEventListener('click', async () => { x.disabled = true; await act('unsave', i.at, i.player); });
      li.appendChild(x);
      li.appendChild(el('span', null, i.artist));
      const t = new Date(i.at + (typeof S !== 'undefined' ? S.skew || 0 : 0));
      li.appendChild(el('small', null, 'DECK ' + i.player + ' · ' + t.toTimeString().slice(0, 5) + ' · SAVED BY ' + i.by));
      ol.appendChild(li);
    });
  }
  // A small SAVED beside each saved PLAYED row.
  function marks() {
    if (!pl) return;
    pl.querySelectorAll('li[data-at]').forEach(li => {
      const on = !viewingPast() && has(li.dataset.at, li.dataset.p);
      let m = li.querySelector('.saved-mark');
      if (on && !m) { m = el('span', 'saved-mark', 'SAVED'); const w = li.querySelector('.what'); if (w) w.appendChild(m); }
      if (!on && m) m.remove();
    });
  }
  if (pl) new MutationObserver(() => { try { marks(); } catch (e) {} }).observe(pl, { childList: true });
  load();
  setInterval(load, 15000);
  return { text, load, open, get list() { return list.slice(); } };
})();
if (typeof module !== 'undefined') module.exports = SavedIds;
