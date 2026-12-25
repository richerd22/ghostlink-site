'use strict';
// #260 MY SCREEN: the tiles that matter tonight. Richard, Dec 20: "not using half these things tonight (door count, the
// track count, lineup). Tons of useful info that could be good there. Or on additional screens ppl can add."
// The box decides which tiles mean something tonight (GET /api/myscreen → tiles {list [{id, name, value, unit, sub,
// relevant, pinned, hidden, show}], quiet}); the owner orders them, PINs one to keep it, or HIDEs one for good. The same
// list goes to HARD STOP (/live `tiles`), the MY SCREEN TV page (myscreen.html) and this card.
// Richard, Dec 21: nothing vanishes without a trace: "N HIDDEN (NOT USED TONIGHT)" and SHOW THEM, always.
// Text nodes only. Own file: if it fails, nothing else changes.
const Tiles = (() => {
  /** The tiles to draw: shown ones, or all but the owner's HIDDEN when `all`. Pure. */
  function visible(t, all) {
    const l = t && Array.isArray(t.list) ? t.list : [];
    return l.filter(x => x.show || (all && !x.hidden));
  }
  /** "3 HIDDEN (NOT USED TONIGHT)" or "". Pure. */
  function quietLine(t) {
    const n = t && typeof t.quiet === 'number' ? t.quiet : 0;
    return n ? n + ' HIDDEN (NOT USED TONIGHT)' : '';
  }
  /** Moves `id` one place earlier (or later) in the order of `ids`. Pure. */
  function move(ids, id, by) {
    const a = ids.slice(), i = a.indexOf(id), j = i + by;
    if (i < 0 || j < 0 || j >= a.length) return a;
    a.splice(i, 1); a.splice(j, 0, id);
    return a;
  }
  /** #278 (Dec 24: "without unit it can be confusing"): the box's hours:minutes spans (ON AIR, RECORDING, MUSIC OFF's
   *  IN 2:50) said with units on this screen: "1 H 15 MIN", "IN 2 H 50 MIN". The box's feed stays as it is (HARD STOP
   *  reads the same list). A copy, pure. */
  const hm = t => { const m = /^(\d+):(\d\d)$/.exec(t || ''); if (!m) return null; const h = +m[1], n = +m[2];
    return h ? h + ' H' + (n ? ' ' + n + ' MIN' : '') : n + ' MIN'; };
  function spans(x) {
    if (!x) return x;
    const y = Object.assign({}, x);
    if ((x.id === 'onair' || x.id === 'rec') && hm(x.value)) y.value = hm(x.value);
    if (x.id === 'musicoff' && typeof x.sub === 'string' && /^IN \d+:\d\d$/.test(x.sub)) y.sub = 'IN ' + hm(x.sub.slice(3));
    return y;
  }
  if (typeof document === 'undefined') return { visible, quietLine, move, spans };

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const css = document.createElement('style');
  css.textContent = `
    .gl-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(150px, 45%), 1fr)); gap: 8px; }
    .gl-tile { border: 1px solid var(--line, #222); padding: 8px 10px; min-width: 0; display: grid; gap: 2px; align-content: start; }
    .gl-tile small { color: var(--grey, #9a9a9a); font-size: 11px; letter-spacing: .1em; }
    .gl-tile b { font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; line-height: 1.15; }
    .gl-tile b i { font-style: normal; font-size: .55em; color: var(--grey, #9a9a9a); margin-left: 4px; }
    .gl-tile span { color: var(--grey, #9a9a9a); font-size: 12px; overflow-wrap: anywhere; }
    .gl-tile.quiet { opacity: .45; }
    .gl-tile .t-ctl { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px; }
    .gl-tile .t-ctl button { padding: 2px 6px; font-size: 10px; }
    .gl-tiles-quiet { color: var(--grey, #9a9a9a); font-size: 12px; margin-top: 6px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }`;
  document.head.appendChild(css);

  /** Draws tiles into `host`. opt: {all, edit (onState, onMove)}. */
  function draw(host, t, opt) {
    const o = opt || {};
    host.textContent = '';
    const grid = el('div', 'gl-tiles');
    visible(t, o.all).map(spans).forEach(x => {
      const d = el('div', 'gl-tile' + (x.show ? '' : ' quiet')); d.dataset.tile = x.id;
      d.appendChild(el('small', null, x.name + (x.pinned ? ' · PINNED' : '')));
      const b = el('b', null, x.value == null ? '--' : x.value);
      if (x.unit && x.value != null) b.appendChild(el('i', null, x.unit));
      d.appendChild(b);
      if (x.sub) d.appendChild(el('span', null, x.sub));
      else if (!x.show) d.appendChild(el('span', null, 'NOT USED TONIGHT'));
      if (o.edit) {
        const c = el('div', 't-ctl');
        [['<', () => o.edit.onMove(x.id, -1)], ['>', () => o.edit.onMove(x.id, 1)],
          [x.pinned ? 'UNPIN' : 'PIN', () => o.edit.onState(x.id, x.pinned ? 'auto' : 'pin')],
          ['HIDE', () => o.edit.onState(x.id, 'hide')]].forEach(([w, f]) => {
          const k = el('button', 'mini', w); k.type = 'button'; k.addEventListener('click', f); c.appendChild(k);
        });
        d.appendChild(c);
      }
      grid.appendChild(d);
    });
    host.appendChild(grid);
    return grid;
  }

  // ---------- the dashboard's STATUS → MY SCREEN card ----------
  const host = document.getElementById('myScreenBox');
  let data = null, all = false, editing = false, sayEl = null;
  async function load() {
    try { const r = await fetch('/api/myscreen', { cache: 'no-store' }); if (r.ok) data = await r.json(); } catch (e) { return; }
    render();
  }
  async function send(body) {
    let r;
    try { r = typeof post === 'function' ? await post('/api/myscreen/tiles', body) : await fetch('/api/myscreen/tiles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) { return; }
    if (r.status === 401) return;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (sayEl) sayEl.textContent = j.error || "That needs the owner's password."; return; }
    if (data) data.tiles = j.tiles;
    render();
  }
  function render() {
    if (!host || !data || !data.tiles) return;
    host.textContent = '';
    host.appendChild(el('div', 'note', 'The tiles that matter tonight: the box hides the ones not in use (no lineup, nobody counting the door, a laptop night). PIN one to keep it, HIDE one for good. HARD STOP and MY SCREEN on a TV show the same.'));
    const g = el('div'); host.appendChild(g);
    draw(g, data.tiles, { all, edit: editing ? {
      onState: (id, state) => send({ id, state }),
      onMove: (id, by) => send({ order: move(data.tiles.list.map(x => x.id), id, by) }),
    } : null });
    const q = el('div', 'gl-tiles-quiet');
    const ql = quietLine(data.tiles);
    if (ql) {
      q.appendChild(el('span', null, ql));
      const s = el('button', 'mini', all ? 'HIDE THEM AGAIN' : 'SHOW THEM'); s.type = 'button';
      s.addEventListener('click', () => { all = !all; render(); });
      q.appendChild(s);
    }
    const hid = data.tiles.list.filter(x => x.hidden);
    if (hid.length) {
      q.appendChild(el('span', null, hid.length + ' HIDDEN BY YOU: ' + hid.map(x => x.name).join(', ')));
      if (editing) hid.forEach(x => { const b = el('button', 'mini', 'SHOW ' + x.name); b.type = 'button'; b.addEventListener('click', () => send({ id: x.id, state: 'auto' })); q.appendChild(b); });
    }
    host.appendChild(q);
    const row = el('div', 'buttons');
    const e = el('button', null, editing ? 'DONE' : 'EDIT TILES'); e.type = 'button';
    e.addEventListener('click', () => { editing = !editing; if (editing) all = true; render(); });
    row.appendChild(e);
    if (editing && data.tiles.picked) { const r = el('button', 'ghostbtn', 'BACK TO THE BOX\'S ORDER'); r.type = 'button'; r.addEventListener('click', () => send({ reset: true })); row.appendChild(r); }
    const a = el('a', 'btn', 'OPEN MY SCREEN (FOR A TV)'); a.href = 'myscreen.html'; row.appendChild(a);
    host.appendChild(row);
    sayEl = el('div', 'note'); host.appendChild(sayEl);
  }
  if (host) {
    load();
    setInterval(() => { if (!editing && !host.closest('[hidden]')) load(); }, 10000);
  }
  return { visible, quietLine, move, spans, draw };
})();
if (typeof module !== 'undefined') module.exports = Tiles;
