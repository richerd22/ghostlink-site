'use strict';
/*
 * THE BOX TONIGHT (DECISIONS #211): a short, calm part under the END OF NIGHT card, folded shut. What the box noticed
 * during the night (the BOX REPORT's "what a person probably noticed", #203), in plain words, or "Nothing a person
 * would have noticed." Never a title, a DJ or a venue (the box report has none). From GET /api/hardstop/boxreport (the
 * same answer the HARD STOP app reads). On the venue Wi-Fi only: from outside the read is refused and nothing shows.
 * Not on the saved image. Text nodes only; fail closed (no answer = no part).
 */
const BoxTonight = (() => {
  /** {title, head, lines} for a /api/hardstop/boxreport answer, or null. Pure. */
  function view(b) {
    if (!b || typeof b !== 'object') return null;
    const lines = (Array.isArray(b.noticed) ? b.noticed : []).map(n => String(n && n.text || '')).filter(Boolean).slice(0, 12);
    const more = Array.isArray(b.noticed) && b.noticed.length > 12 ? b.noticed.length - 12 : 0;
    if (more) lines.push('+ ' + more + ' more (STATUS · NIGHT DATA · BOX REPORT).');
    return { title: b.tonight ? 'THE BOX TONIGHT' : 'THE BOX THAT NIGHT', head: String(b.said || (lines.length ? '' : 'Nothing a person would have noticed.')), lines };
  }
  if (typeof document === 'undefined') return { view };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const css = document.createElement('style');
  css.textContent = `
    details.box-tonight { margin-top: 14px; border: 1px solid var(--line, #222); padding: 10px 16px; }
    details.box-tonight summary { cursor: pointer; color: var(--grey, #9a9a9a); font-size: 11px; letter-spacing: .12em; list-style: none; display: flex; gap: 10px; flex-wrap: wrap; }
    details.box-tonight summary::-webkit-details-marker { display: none; }
    details.box-tonight summary b { color: var(--fg, #fff); font-weight: 400; font-size: 13px; letter-spacing: 0; }
    details.box-tonight ul { margin-top: 8px; }
    details.box-tonight li { font-size: 13px; color: var(--fg, #fff); }`;
  document.head.appendChild(css);

  async function mount(card) {
    const night = card && card.night;
    if (!night) return;
    let b = null;
    try {
      const r = await fetch('/api/hardstop/boxreport?night=' + encodeURIComponent(night), { cache: 'no-store' });
      if (r.ok) b = await r.json();
    } catch (e) { b = null; }
    const v = view(b);
    if (!v) return;
    const d = el('details', 'box-tonight'); d.id = 'boxTonight';
    const s = el('summary');
    s.append(el('span', null, v.title + (v.lines.length ? ' · TAP TO OPEN' : '')), el('b', null, v.head));
    d.append(s);
    if (v.lines.length) { const ul = el('ul'); v.lines.forEach(t => ul.append(el('li', null, t))); d.append(ul); }
    const at = document.getElementById('card');
    if (!at) return;
    const old = document.getElementById('boxTonight');
    if (old) old.remove();
    at.after(d);
  }
  try {
    document.addEventListener('endnight:card', e => { try { mount(e.detail); } catch (x) {} });
    if (typeof EndNight !== 'undefined' && EndNight.card) mount(EndNight.card); // loaded after the card was drawn
  } catch (e) {}
  return { view, mount };
})();
if (typeof module !== 'undefined') module.exports = BoxTonight;
