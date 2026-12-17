'use strict';
// MORNING AFTER (DECISIONS #186): one small score card for the owner about the last show night. Honest numbers the box
// already keeps (core/MorningAfter): the DJ link, Wi-Fi drops, dead air, tracks logged and music by ear, the recording
// and its clipping, sets that need a name, and one line worth a look. On PLAYED (closed until tapped) and under the
// END OF NIGHT card. The box answers only the crew code or the owner, never a guest's phone, never WATCH FROM HOME;
// nothing shows when there was no show night. Own file: if it throws, the rest carries on.
const MorningAfter = (() => {
  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  /** "SUN DEC 6" for "2026-12-06". */
  function day(night) {
    const p = String(night || '').split('-').map(Number);
    if (p.length !== 3 || !p[0]) return '';
    const d = new Date(p[0], p[1] - 1, p[2], 12);
    return DAYS[d.getDay()] + ' ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  }
  /** The card's head: "MORNING AFTER · SUN DEC 6"; '' when there is no card. */
  const head = c => !c || c.none || !c.rows ? '' : 'MORNING AFTER · ' + day(c.night);
  /** The one line under it: "WORTH A LOOK: ..." (and how many more), or the calm line. */
  const look = c => !c || !c.look ? '' : 'WORTH A LOOK: ' + c.look + (!c.clean && c.more > 0 ? ' (+' + c.more + ' more below)' : '');

  if (typeof document === 'undefined') return { day, head, look };

  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const st = document.createElement('style');
  st.textContent = `
    .morning { border: 1px solid var(--dim); padding: 8px 10px; margin: 10px 0; font-size: 13px; }
    .morning summary { cursor: pointer; list-style: none; display: grid; gap: 2px; }
    .morning summary::-webkit-details-marker { display: none; }
    .morning summary small { letter-spacing: .08em; }
    .morning summary span { color: var(--dim); overflow-wrap: anywhere; }
    .morning.look summary span { color: var(--fg); }
    .morning dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; margin: 8px 0 2px; }
    .morning dt { color: var(--dim); white-space: nowrap; }
    .morning dd { margin: 0; overflow-wrap: anywhere; }
    .morning dd.look { color: var(--warn); }
    .morning dd.none { color: var(--dim); }
    .morning p { margin: 6px 0 0; color: var(--dim); }`;
  document.head.appendChild(st);

  function draw(box, c, o) {
    box.hidden = !head(c);
    if (box.hidden) { box.textContent = ''; return; }
    const sig = JSON.stringify(c);
    if (box.dataset.sig === sig) return;
    const open = !!(box.querySelector('details') && box.querySelector('details').open) || !!(o && o.open);
    box.dataset.sig = sig;
    box.textContent = '';
    const d = mk('details', 'morning' + (c.clean ? '' : ' look'));
    d.open = open;
    const s = mk('summary');
    s.append(mk('small', null, head(c) + (c.venue ? ' · ' + c.venue : '')), mk('span', null, look(c)));
    d.append(s);
    const dl = mk('dl');
    for (const r of c.rows) dl.append(mk('dt', null, r.k), mk('dd', r.tone === 'look' ? 'look' : r.tone === 'none' ? 'none' : '', r.v));
    d.append(dl);
    d.append(mk('p', null, 'From what the box kept that night. Nothing is sent anywhere.'));
    // #237 SHARE CARD: a tall picture of this night to post (owner). A relative link, so HIDE WHAT I DON'T USE's
    // screens rule (main a.btn[href^="sharecard.html"]) hides it with the SHARE CARD family.
    if (c.night) { const a = mk('a', 'btn mini', 'SHARE CARD'); a.href = 'sharecard.html?night=' + encodeURIComponent(c.night); d.append(a); }
    box.append(d);
  }

  /** Draw the card into box. opts: {night (null = the last show night), open}. Hidden when the box says no or has none. */
  async function mount(box, opts) {
    const o = opts || {};
    if (!box) return;
    try {
      const r = await fetch('/api/morning' + (o.night ? '?night=' + encodeURIComponent(o.night) : ''), { cache: 'no-store' });
      if (!r.ok) { box.hidden = true; return; }
      draw(box, await r.json(), o);
    } catch (e) { box.hidden = true; }
  }

  // The dashboard: on PLAYED, for the night being looked at (a past night) or the last show night.
  function dashboard() {
    const box = document.getElementById('morningAfter');
    if (!box || typeof renderPlayed !== 'function') return;
    const can = () => typeof unlocked !== 'undefined' && unlocked && !document.body.classList.contains('remote') && !(typeof S !== 'undefined' && S.demo);
    let key = '', at = 0;
    const orig = renderPlayed;
    renderPlayed = function () {
      orig.apply(this, arguments);
      try {
        const night = typeof viewNight !== 'undefined' && viewNight ? viewNight : null;
        if (!can() || night === '__all') { box.hidden = true; key = ''; return; }
        const k = night || 'last';
        if (k === key && Date.now() - at < 5 * 60000) return; // asked for this night already; again in five minutes
        key = k; at = Date.now();
        mount(box, { night });
      } catch (e) { /* extras only */ }
    };
  }
  try { dashboard(); } catch (e) { /* extras only */ }

  return { day, head, look, mount };
})();
if (typeof module !== 'undefined') module.exports = MorningAfter;
