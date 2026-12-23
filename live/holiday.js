'use strict';
// #260 HOLIDAY LOOKS. Richard, Dec 20: "Slight tasteful but fun holiday overlays for GHOST LINK like HARD STOP has would
// be fun ... Make em optional." A small touch on the ghost on a few days a year: a knit hat and a little snow in late
// December, a party hat and sparkles on New Year's Eve, a witch's hat and a pumpkin at Halloween, a heart on
// Valentine's, a clover on St Patrick's, sparkles on July 4, a party hat on the box's own birthday.
// - OFF until the owner picks AUTO (by date) or one look (STATUS → HOLIDAY LOOKS, or ALL SETTINGS). The box decides
//   which look is on (GET /api/myscreen?look=1 → {look: {id, name} | null}); HARD STOP gets the same in /live `holiday`.
// - Pure CSS: two drawn layers on the ghost's own <pre> (::before = on his head, ::after = around him). Nothing is
//   downloaded, nothing covers words (the layers sit inside the ghost's corner, never across a title), and a screen
//   that asks for less motion gets them still. Never while he is BACKED OFF (amber means something then).
// - ?holiday=winter (or any id, or off) on a page's address shows that look on that screen only: for trying them out.
// - Own file: if anything here fails, every page carries on without it.
const Holiday = (() => {
  const IDS = ['winter', 'newyear', 'valentine', 'stpatrick', 'july4', 'halloween', 'birthday'];
  /** The look a page should wear: the address's ?holiday= wins, else the box's answer. Pure. */
  function pick(search, boxLook) {
    const m = /[?&]holiday=([a-z0-9]+)/.exec(search || '');
    if (m) return IDS.includes(m[1]) ? m[1] : null;
    return boxLook && IDS.includes(boxLook.id) ? boxLook.id : null;
  }
  /** #270 HOLIDAY LOOKS: HOW MUCH (the box's `motion`): full (as #260 shipped), still, or hat (the hat only). Pure. */
  const MOTIONS = ['full', 'still', 'hat'];
  function motion(boxAnswer) { const m = boxAnswer && boxAnswer.motion; return MOTIONS.includes(m) ? m : 'full'; }
  if (typeof document === 'undefined') return { pick, IDS, motion };

  const svg = s => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" ' + s + '</svg>') + '")';
  // Drawings: small, few colours, muted. (viewBox units; the CSS sizes them in em, so they scale with each ghost.)
  const HAT = {
    winter: svg('viewBox="0 0 28 15"><circle cx="14" cy="3" r="2.6" fill="#f2f2f2"/><path d="M5 12.5 Q6 5 14 5 Q22 5 23 12.5 Z" fill="#dcdcdc"/><path d="M9 6.6 L10 12 M14 5 L14 12 M19 6.6 L18 12" stroke="#9a9a9a" stroke-width=".9"/><rect x="3.5" y="11" width="21" height="3.6" fill="#f2f2f2"/>'),
    newyear: svg('viewBox="0 0 28 16"><path d="M9 15.5 L14 1.6 L19 15.5 Z" fill="#d8b45a"/><path d="M10.6 11 L17.6 11 M12 7 L16.2 7" stroke="#0b0b0c" stroke-width="1"/><circle cx="14" cy="1.6" r="1.6" fill="#f2f2f2"/>'),
    birthday: svg('viewBox="0 0 28 16"><path d="M9 15.5 L14 1.6 L19 15.5 Z" fill="#bcbcbc"/><circle cx="12.6" cy="12" r="1" fill="#7fa7d9"/><circle cx="15.6" cy="9" r="1" fill="#e58fa8"/><circle cx="13.8" cy="6" r=".9" fill="#d8b45a"/><circle cx="14" cy="1.6" r="1.6" fill="#f2f2f2"/>'),
    halloween: svg('viewBox="0 0 28 16"><path d="M10 13 L15 1 L19 13 Z" fill="#1c1c1e" stroke="#8a8a8a" stroke-width=".8"/><path d="M3 13.6 Q14 11.2 25 13.6 Q14 16 3 13.6 Z" fill="#1c1c1e" stroke="#8a8a8a" stroke-width=".8"/><rect x="11" y="10.4" width="7" height="1.6" fill="#b06a2a"/>'),
    stpatrick: svg('viewBox="0 0 28 16"><g fill="#5aa469"><circle cx="11.5" cy="7.5" r="2.8"/><circle cx="16.5" cy="7.5" r="2.8"/><circle cx="14" cy="4" r="2.8"/></g><path d="M14 8 Q14.5 12 16.5 14.5" stroke="#5aa469" stroke-width="1.1" fill="none"/>'),
  };
  const AROUND = {
    winter: svg('viewBox="0 0 30 30"><g fill="#f2f2f2"><circle cx="4" cy="5" r=".9"/><circle cx="19" cy="2" r=".7"/><circle cx="26" cy="13" r=".9"/><circle cx="11" cy="17" r=".6"/><circle cx="22" cy="25" r=".8"/><circle cx="6" cy="27" r=".7"/></g>'),
    newyear: svg('viewBox="0 0 30 30"><g fill="#d8b45a"><path d="M4 3 L4.6 5 L6.6 5.6 L4.6 6.2 L4 8.2 L3.4 6.2 L1.4 5.6 L3.4 5 Z"/><path d="M26 18 L26.5 19.6 L28.1 20.1 L26.5 20.6 L26 22.2 L25.5 20.6 L23.9 20.1 L25.5 19.6 Z"/></g><g fill="#f2f2f2"><circle cx="24" cy="5" r=".8"/><circle cx="5" cy="22" r=".7"/></g>'),
    july4: svg('viewBox="0 0 30 30"><g fill="#f2f2f2"><path d="M4 3 L4.6 5 L6.6 5.6 L4.6 6.2 L4 8.2 L3.4 6.2 L1.4 5.6 L3.4 5 Z"/><circle cx="24" cy="22" r=".8"/></g><g fill="#7fa7d9"><path d="M26 6 L26.5 7.6 L28.1 8.1 L26.5 8.6 L26 10.2 L25.5 8.6 L23.9 8.1 L25.5 7.6 Z"/><circle cx="6" cy="24" r=".8"/></g>'),
    birthday: svg('viewBox="0 0 30 30"><rect x="3" y="4" width="1.6" height=".9" fill="#7fa7d9" transform="rotate(30 3 4)"/><rect x="24" y="3" width="1.6" height=".9" fill="#e58fa8"/><rect x="26" y="20" width="1.6" height=".9" fill="#d8b45a" transform="rotate(-25 26 20)"/><rect x="5" y="23" width="1.6" height=".9" fill="#f2f2f2"/><rect x="15" y="27" width="1.4" height=".8" fill="#7fa7d9"/>'),
    valentine: svg('viewBox="0 0 30 30"><path d="M27 6 C27 4 29.8 4 29.8 6 C29.8 7.7 27 9.4 27 9.4 C27 9.4 24.2 7.7 24.2 6 C24.2 4 27 4 27 6 Z" fill="#e58fa8"/>'),
    halloween: svg('viewBox="0 0 30 30"><ellipse cx="26" cy="26.4" rx="3.2" ry="2.5" fill="#b06a2a"/><path d="M26 23.9 L26.4 22.4" stroke="#5aa469" stroke-width=".9"/><path d="M24.8 26 L25.4 25.4 L26 26 M26 26 L26.6 25.4 L27.2 26" stroke="#0b0b0c" stroke-width=".5" fill="none"/>'),
  };
  // Snow and confetti drift down (a repeating tile moving slowly); sparkles twinkle; the rest hold still.
  const MOVE = { winter: 'gl-hol-fall 9s linear infinite', birthday: 'gl-hol-fall 14s linear infinite',
    newyear: 'gl-hol-twinkle 2.8s ease-in-out infinite', july4: 'gl-hol-twinkle 2.4s ease-in-out infinite', valentine: 'gl-hol-twinkle 3.6s ease-in-out infinite' };
  const TILE = { winter: 1, birthday: 1 };
  const css = document.createElement('style');
  css.textContent = `
    :where(pre[data-hol]) { position: relative; }
    pre[data-hol]:not(.backed-off)::before, pre[data-hol]:not(.backed-off)::after { content: ""; position: absolute; pointer-events: none; }
    pre[data-hol]:not(.backed-off)::before { left: .9em; top: -1.05em; width: 3.05em; height: 1.75em; background: no-repeat center / contain; }
    pre[data-hol]:not(.backed-off)::after { left: -.9em; right: -.9em; top: -.6em; bottom: -.15em; background: no-repeat center / 100% 100%; opacity: .85; }
    @keyframes gl-hol-fall { from { background-position: 0 0; } to { background-position: .5em 3em; } }
    @keyframes gl-hol-twinkle { 50% { opacity: .3; } }
    ${Object.keys(HAT).map(k => `pre[data-hol="${k}"]:not(.backed-off)::before { background-image: ${HAT[k]}; }`).join('\n')}
    ${Object.keys(AROUND).map(k => `pre[data-hol="${k}"]:not(.backed-off)::after { background-image: ${AROUND[k]};${TILE[k] ? ' background-repeat: repeat; background-size: 3em 3em;' : ''}${MOVE[k] ? ' animation: ' + MOVE[k] + ';' : ''} }`).join('\n')}
    html.still pre[data-hol]::after { animation-play-state: paused; }
    pre[data-hol][data-hol-x="still"]::after { animation: none !important; }
    pre[data-hol][data-hol-x="hat"]::after { display: none; }
    @media (prefers-reduced-motion: reduce) { pre[data-hol]::after { animation: none !important; } }
    .hol-looks { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }
    .hol-looks button.on { border-color: var(--fg, #fff); }
    .hol-try { display: flex; gap: 18px; align-items: flex-end; flex-wrap: wrap; margin: 14px 0 6px; padding: 14px 6px 2px; }
    .hol-try figure { margin: 0; text-align: center; }
    .hol-try pre { margin: 0 auto; font-size: 10px; line-height: 10px; }
    .hol-try figcaption { color: var(--grey, #9a9a9a); font-size: 10px; letter-spacing: .08em; margin-top: 6px; }`;
  document.head.appendChild(css);

  const ghosts = () => document.querySelectorAll('pre.ghost, .top > pre, #idle pre, pre[data-hol-me]');
  let box = null; // the box's answer
  function apply() {
    const id = pick(location.search, box && box.look), x = motion(box);
    ghosts().forEach(p => {
      if (p.closest('.hol-try')) return;
      if (id) { if (p.dataset.hol !== id) p.dataset.hol = id; } else if (p.dataset.hol) delete p.dataset.hol;
      if (x !== 'full') { if (p.dataset.holX !== x) p.dataset.holX = x; } else if (p.dataset.holX) delete p.dataset.holX; // #270
    });
  }
  async function load() {
    try { const r = await fetch('/api/myscreen?look=1', { cache: 'no-store' }); if (r.ok) box = await r.json(); } catch (e) { /* keep the last */ }
    try { apply(); } catch (e) {}
    try { card(); } catch (e) {}
  }

  // ---------- the dashboard's STATUS → HOLIDAY LOOKS card (the owner's pick) ----------
  const host = document.getElementById('holidayBox');
  let built = false, noteEl = null;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function card() {
    if (!host || !box || !box.looks) return;
    if (!built) {
      built = true;
      host.appendChild(el('div', 'note', 'A small touch on the ghost on a few days a year. OFF until you pick: AUTO goes by the date, or keep one on. On the dashboard, the TV screens and HARD STOP.'));
      const row = el('div', 'hol-looks'); row.id = 'holLooks'; host.appendChild(row);
      const bd = el('form', 'row'); bd.id = 'holBdForm';
      const inp = el('input'); inp.id = 'holBd'; inp.placeholder = 'BOX BIRTHDAY, like 12-21'; inp.maxLength = 5; inp.setAttribute('aria-label', "The box's birthday (month-day)"); inp.autocomplete = 'off';
      const sv = el('button', null, 'SAVE'); sv.type = 'submit';
      bd.append(inp, sv); host.appendChild(bd);
      bd.addEventListener('submit', e => { e.preventDefault(); send({ birthday: inp.value.trim() }); });
      const tryRow = el('div', 'hol-try'); tryRow.setAttribute('aria-hidden', 'true');
      box.looks.forEach(l => {
        const f = el('figure'), p = el('pre', 'ghost-try', '  .--.  \n / oo \\ \n|      |\n|      |\n \\/\\/\\/ ');
        p.dataset.hol = l.id; f.append(p, el('figcaption', null, l.name)); tryRow.appendChild(f);
      });
      host.appendChild(tryRow);
      noteEl = el('div', 'note'); noteEl.id = 'holNote'; host.appendChild(noteEl);
    }
    const row = document.getElementById('holLooks');
    const want = [['off', 'OFF'], ['auto', 'AUTO (BY DATE)'], ...box.looks.map(l => [l.id, l.name])];
    if (row.childElementCount !== want.length) {
      row.textContent = '';
      want.forEach(([v, name]) => {
        const b = el('button', 'mini', name); b.type = 'button'; b.dataset.v = v;
        b.addEventListener('click', () => send({ holiday: v }));
        row.appendChild(b);
      });
    }
    row.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === box.holiday));
    const bdIn = document.getElementById('holBd');
    if (bdIn && document.activeElement !== bdIn && bdIn.value !== (box.birthday || '')) bdIn.value = box.birthday || '';
    if (noteEl && !noteEl.dataset.said) noteEl.textContent = box.look ? 'ON NOW: ' + box.look.name + '.' : box.holiday === 'off' ? 'Off.' : 'Nothing today.';
  }
  async function send(body) {
    let r;
    try { r = typeof post === 'function' ? await post('/api/myscreen/look', body) : await fetch('/api/myscreen/look', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) { return; }
    if (r.status === 401) return; // the lock opened; tap again once it's in
    const j = await r.json().catch(() => ({}));
    if (noteEl) { noteEl.dataset.said = '1'; noteEl.textContent = r.ok ? (j.look ? 'ON NOW: ' + j.look.name + '.' : j.holiday === 'off' ? 'Off.' : 'Saved. Nothing today.') : (j.error || "That needs the owner's password."); setTimeout(() => { delete noteEl.dataset.said; }, 6000); }
    if (r.ok) load();
  }

  apply();
  load();
  setInterval(() => { try { apply(); } catch (e) {} }, 3000); // pages redraw their ghost; put the look back
  setInterval(load, 10 * 60000);
  return { pick, apply, IDS, motion };
})();
if (typeof module !== 'undefined') module.exports = Holiday;
