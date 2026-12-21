'use strict';
/*
 * #261 CAMERAS, MORE (DECISIONS #261): what the CAMERAS card, the CAMERA WALL and the MOBILE DJ page show of the three
 * new uses. Each is its own family and its own switch (ALL SETTINGS), off by default; a part whose family is hidden or
 * whose switch is off isn't drawn. Nothing here records by itself:
 *   REPLAY BUFFER: SAVE THE LAST 2 MIN (crew code / owner), only while the cameras record with the set.
 *   CROWD MOVING: the level now and the last hour's curve from a CROWD camera (a rough reading, never who).
 *   TIME-LAPSE + LOAD-IN / LOAD-OUT PHOTOS: whether the time-lapse is being made, and the two photo buttons.
 * GET /api/cams/more, POST /api/cams/replay/save, POST /api/cams/photos. Text nodes only.
 */
const CamMore = (() => {
  /** CROWD MOVING's line: "CROWD MOVING · 42 · MOVING". Pure. */
  function crowdLine(c) {
    if (!c || !c.on) return '';
    if (c.level == null) return 'CROWD MOVING · WAITING FOR A CROWD CAMERA TO RECORD';
    return 'CROWD MOVING · ' + c.level + ' · ' + (c.words || '');
  }

  /** The curve as SVG points in a w x h box: x by time over the last hour, y by level (0-100). Pure. */
  function curvePoints(curve, now, w, h) {
    if (!curve || !curve.length) return '';
    const from = now - 3600000;
    return curve.filter(p => p[0] >= from).map(p => {
      const x = Math.max(0, Math.min(w, (p[0] - from) / 3600000 * w));
      const y = h - Math.max(0, Math.min(100, p[1])) / 100 * h;
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
  }

  /** REPLAY BUFFER's line. Pure. */
  function replayLine(r) {
    if (!r || !r.on) return '';
    if (r.saving) return 'REPLAY BUFFER · SAVING...';
    if (!r.ready) return 'REPLAY BUFFER · READY WHEN THE CAMERAS RECORD WITH THE SET';
    const last = r.last && r.last.at ? ' · LAST SAVED ' + new Date(r.last.at).toTimeString().slice(0, 5) + ' (' + r.last.cams + (r.last.cams === 1 ? ' CAMERA)' : ' CAMERAS)') : '';
    return 'REPLAY BUFFER · READY' + last;
  }

  /** TIME-LAPSE's line. Pure. */
  function lapseLine(l) {
    if (!l || !l.on) return '';
    return l.making ? 'TIME-LAPSE · BEING MADE NOW (SLOWLY)' : 'TIME-LAPSE · MADE AFTER THE NIGHT, ONE PICTURE EVERY ' + l.every + ' S';
  }

  /** The photos' result: "LOAD-IN PHOTOS: 2 OF 3 CAMERAS, IN FILES". Pure. */
  function photosLine(p) {
    if (!p || !p.shots) return '';
    return (p.when === 'in' ? 'LOAD-IN' : 'LOAD-OUT') + ' PHOTOS: ' + p.ok + ' OF ' + p.shots.length + ' CAMERAS, IN FILES';
  }

  const pure = { crowdLine, curvePoints, replayLine, lapseLine, photosLine };
  if (typeof document === 'undefined') return pure;

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', null, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const NS = 'http://www.w3.org/2000/svg';
  const send = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, j };
  };

  /** One block (the card, the wall or the gig page): paints itself from GET /api/cams/more every few seconds. */
  function block(host, opts) {
    const box = el('div', 'cm-more');
    const st = document.createElement('style');
    st.textContent = `
      .cm-more { display: grid; gap: 6px; margin: 8px 0; }
      .cm-more .cm-line { font-weight: 700; overflow-wrap: anywhere; }
      .cm-more .cm-line.moving { color: #ffb020; }
      .cm-more svg { width: 100%; max-width: 420px; height: 48px; display: block; border: 1px solid var(--line, #333); }
      .cm-more svg polyline { fill: none; stroke: currentColor; stroke-width: 1.5; }
      .cm-more .buttons { display: flex; flex-wrap: wrap; gap: 6px; }
      .cm-more .cm-note { font-size: 12px; color: var(--grey); overflow-wrap: anywhere; }
      [hidden] { display: none !important; }`;
    document.head.appendChild(st);
    const head = el('h3', null, 'MORE WITH THE CAMERAS');
    const rpL = el('div', 'cm-line'), rpB = el('div', 'buttons');
    const saveB = btn('SAVE THE LAST 2 MIN', async () => {
      const { ok, j } = await send('/api/cams/replay/save', {});
      note.textContent = ok ? 'Saving the last minutes of every camera. They land in FILES.' : (j.error || 'Didn\'t save.');
      load();
    });
    rpB.append(saveB);
    const crL = el('div', 'cm-line');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 300 48'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-label', 'CROWD MOVING over the last hour');
    const poly = document.createElementNS(NS, 'polyline');
    svg.append(poly);
    const crN = el('div', 'cm-note');
    const lpL = el('div', 'cm-line'), phB = el('div', 'buttons');
    phB.append(btn('LOAD-IN PHOTOS', () => photos('in')), btn('LOAD-OUT PHOTOS', () => photos('out')));
    const note = el('div', 'cm-note');
    note.setAttribute('role', 'status');
    const only = opts && opts.only;
    if (!only) box.append(head, rpL, rpB, crL, svg, crN, lpL, phB, note);
    else if (only === 'crowd') box.append(crL, svg, crN);
    else if (only === 'photos') box.append(el('h2', null, 'PHOTOS OF THE GEAR'), phB, note);
    host.append(box);
    box.hidden = true;

    async function photos(when) {
      note.textContent = 'Taking a picture from every camera...';
      const { ok, j } = await send('/api/cams/photos', { when });
      note.textContent = ok ? photosLine(j.photos) : (j.error || 'Didn\'t take them.');
    }

    function paint(m) {
      const r = m.replay || {}, c = m.crowd || {}, l = m.lapse || {};
      const rp = !!(r.shown && r.on), cr = !!(c.shown && c.on), lp = !!(l.shown && l.on), ph = !!(l.shown && l.photos);
      rpL.hidden = rpB.hidden = !rp;
      rpL.textContent = replayLine(r);
      saveB.textContent = 'SAVE THE LAST ' + (r.minutes || 2) + ' MIN';
      saveB.disabled = !r.ready || !!r.saving;
      crL.hidden = svg.hidden = crN.hidden = !cr;
      crL.textContent = crowdLine(c);
      crL.classList.toggle('moving', c.level != null && c.level >= 30);
      poly.setAttribute('points', curvePoints(c.curve, Date.now(), 300, 48));
      crN.textContent = (c.limits || '') + (c.cut ? ' It steers the MULTICAM cut (your switch).' : ' It doesn\'t steer the MULTICAM cut unless you turn that on.');
      lpL.hidden = !lp;
      lpL.textContent = lapseLine(l);
      phB.hidden = !ph;
      head.hidden = !(rp || cr || lp || ph);
      const any = only === 'crowd' ? cr : only === 'photos' ? ph : (rp || cr || lp || ph);
      box.hidden = !any;
      if (only === 'photos' && !note.textContent && l.lastPhotos) note.textContent = photosLine(l.lastPhotos);
    }

    let at = 0;
    async function load() {
      at = Date.now();
      try {
        const r = await fetch('/api/cams/more', { cache: 'no-store' });
        if (r.ok) paint(await r.json()); else box.hidden = true;
      } catch (e) { /* restarting */ }
    }
    setInterval(() => { if (!document.hidden && Date.now() - at > ((opts && opts.every) || 5000)) load(); }, 1000);
    load();
  }

  const card = document.getElementById('camBox');
  if (card) block(card);
  const wall = document.getElementById('crowdMore');
  if (wall) block(wall, { only: 'crowd', every: 5000 });
  const gig = document.getElementById('ggPhotos');
  if (gig) block(gig, { only: 'photos', every: 15000 });
  return pure;
})();
if (typeof module !== 'undefined') module.exports = CamMore;
