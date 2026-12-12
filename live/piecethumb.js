'use strict';
// THE PIECE's quiet thumbnails (DECISIONS #183): a small strip of the night's picture on PLAYED (for the night being
// looked at) and on the END OF NIGHT page, each a link to the whole picture (piece.html). Own file. Fails closed:
// with piece.js missing, the route down or any error, there is simply no strip and the page carries on.
const PieceThumb = (() => {
  if (typeof document === 'undefined') return {};
  const ok = () => typeof Piece !== 'undefined' && Piece.svg;
  let seq = 0;
  /** Fill `box` (an empty element) with the strip for one night ('' = tonight). Hidden while there is nothing to show. */
  async function show(box, night) {
    if (!box || !ok()) return;
    const mine = ++seq;
    try {
      const n = /^\d{4}-\d{2}-\d{2}$/.test(night || '') ? night : '';
      const r = await fetch('/api/piece' + (n ? '?night=' + encodeURIComponent(n) : ''), { cache: 'no-store' });
      if (!r.ok) throw 0;
      const j = await r.json();
      if (mine !== seq) return; // a newer pick came in meanwhile
      if (!j || !(j.len > 0)) { box.hidden = true; box.replaceChildren(); return; }
      const a = document.createElement('a');
      a.className = 'piece-thumb'; a.href = 'piece.html?night=' + encodeURIComponent(j.night);
      a.title = 'The whole night as one picture. Open it to save a poster.';
      const img = new Image();
      img.alt = 'THE PIECE: ' + Piece.caption(j);
      let style = 'record'; try { style = Piece.styleOf({ style: localStorage.getItem('pieceStyle') }); } catch (e) {} // the style this phone picked on THE PIECE's page
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Piece.svg(j, { thumb: true, style }));
      const s = document.createElement('span'); s.textContent = 'THE PIECE';
      a.appendChild(img); a.appendChild(s);
      box.replaceChildren(a); box.hidden = false;
    } catch (e) { try { box.hidden = true; box.replaceChildren(); } catch (x) {} }
  }
  const CSS = '.piece-strip{margin:10px 0 4px}.piece-strip[hidden]{display:none}' +
    '.piece-thumb{display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--grey,#9a9a9a);font-size:12px;letter-spacing:.1em}' +
    '.piece-thumb img{display:block;height:44px;width:auto;max-width:min(60%,420px);object-fit:cover;object-position:left top;border:1px solid var(--line,#222);background:#0b0b0c}' +
    '.piece-thumb:hover span,.piece-thumb:focus-visible span{color:var(--fg,#fff)}';
  function style() {
    if (document.getElementById('pieceThumbCss')) return;
    const st = document.createElement('style'); st.id = 'pieceThumbCss'; st.textContent = CSS; document.head.appendChild(st);
  }
  /** The dashboard: the strip under PLAYED's bar follows the night picker. */
  function dashboard() {
    try {
      const box = document.getElementById('go-piece'), pick = document.getElementById('nightPick');
      if (!box || !ok()) return;
      style();
      let shown = null, t = 0;
      const now = () => { const n = (pick && pick.value) || ''; const onPlayed = /^#played/.test(location.hash); if (!onPlayed) return; if (n !== shown) { shown = n; show(box, n); } };
      if (pick) pick.addEventListener('change', () => { shown = null; now(); });
      addEventListener('hashchange', now);
      // tonight's picture grows: look again every 2 minutes while PLAYED is open on it
      setInterval(() => { if (!document.hidden && /^#played/.test(location.hash)) { shown = null; now(); } }, 120000);
      clearTimeout(t); t = setTimeout(now, 1500);
    } catch (e) { /* no strip */ }
  }
  /** END OF NIGHT's own page: the strip under the card, for that page's night. */
  function page(afterId) {
    try {
      const after = document.getElementById(afterId);
      if (!after || !ok()) return;
      style();
      const box = document.createElement('div'); box.className = 'piece-strip'; box.hidden = true;
      after.parentNode.insertBefore(box, after.nextSibling);
      show(box, new URLSearchParams(location.search).get('night') || '');
    } catch (e) { /* no strip */ }
  }
  return { show, dashboard, page };
})();
