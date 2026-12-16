'use strict';
/*
 * THE NIGHT LOOKS OVER (DECISIONS #194; a club, Dec 11: "Ended the night early, started shutting stuff down ... it's
 * pretty obvious when cdjs get shut down"). When the box sees the night has ended before MUSIC OFF (every player left
 * the DJ network, or the music stopped near the end; core/NightEnd.java decides), one calm line on every dashboard:
 *   THE DECKS ARE OFF (00:40) · END THE NIGHT?   [GOODNIGHT]  [NOT YET]
 * GOODNIGHT = the END OF NIGHT card on the TV and every dashboard, ended at the last music (not at the tap). NOT YET =
 * quiet until the music or the players come back. Nothing ends by itself. Text nodes only; fail closed (no status = no line).
 */
const NightEnd = (() => {
  const two = n => String(n).padStart(2, '0');
  const hm = ms => { const d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  /** The words for status.nightEnd, or null. Pure. */
  function words(v) {
    if (!v || !v.why) return null;
    const when = v.why === 'players' ? v.since : v.lastMusicAt;
    const what = v.why === 'players' ? 'THE DECKS ARE OFF' : 'THE MUSIC STOPPED';
    return { t: what + (when ? ' (' + hm(when) + ')' : '') + ' · END THE NIGHT?',
      s: (v.why === 'players' ? 'DECKS OFF' : 'MUSIC STOPPED') + (when ? ' ' + hm(when) : '') + ' · END?',
      sub: 'GOODNIGHT puts the END OF NIGHT card on the TV and every screen, ended at ' + (v.lastMusicAt ? hm(v.lastMusicAt) : 'the last music') + '.' };
  }
  if (typeof document === 'undefined') return { words };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const css = document.createElement('style');
  css.textContent = `
    .night-end { margin: 8px 10px 0; padding: 6px 10px; border: 1px solid var(--fg, #fff); display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .night-end[hidden] { display: none; }
    .night-end b { flex: 1 1 14em; min-width: 0; letter-spacing: .05em; }
    .night-end small { flex-basis: 100%; color: var(--grey, #9a9a9a); }
    .night-end button { font: inherit; letter-spacing: .06em; min-height: 44px; min-width: 44px; padding: 6px 14px; background: transparent; color: var(--fg, #fff); border: 1px solid var(--line, #444); cursor: pointer; }
    .night-end button.go { border-color: var(--fg, #fff); font-weight: 700; }
    body.ln-small .night-end { margin: 3px 8px 0; padding: 2px 6px; gap: 6px; flex-wrap: nowrap; font-size: 12px; }
    body.ln-small .night-end b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .night-end .ne-short, body.ln-small .night-end .ne-long { display: none; }
    body.ln-small .night-end .ne-short { display: inline; }
    body.ln-small .night-end small { display: none; }
    body.ln-small .night-end button { min-height: 34px; padding: 2px 10px; font-size: 12px; flex: none; }`;
  document.head.appendChild(css);

  const line = el('div', 'night-end'); line.id = 'nightEndLine'; line.hidden = true; line.setAttribute('role', 'status');
  const at = document.getElementById('eonReady') || document.getElementById('crewCalls');
  if (at) at.before(line); else document.body.prepend(line);
  let sig = '', msg = '';
  const who = () => (typeof role !== 'undefined' && role !== 'dj' && typeof ROLES !== 'undefined' && ROLES[role]) ? ROLES[role].label : 'BOOTH';
  async function act(up) {
    if (typeof unlocked !== 'undefined' && !unlocked) { if (typeof needUnlock === 'function') needUnlock(); return; }
    const v = S.status && S.status.nightEnd;
    try {
      const r = up ? await post('/api/goodnight', { on: true, from: who(), at: v && v.lastMusicAt })
        : await post('/api/goodnight/notyet', {});
      if (!r.ok && r.status !== 401) { const j = await r.json().catch(() => ({})); msg = "Didn't go through: " + (typeof glWhy === 'function' ? glWhy(r.status, j) : r.status); sig = ''; }
      else {
        if (S.status) S.status.nightEnd = null;
        // #233: say it worked, across the top, and offer POWER OFF (hold 1 s) while it's fresh
        if (r.ok && typeof glDone === 'function') glDone(up ? 'NIGHT ENDED · the END OF NIGHT card is up on the TV and every dashboard' : 'NOT YET · the night carries on',
          up && typeof glPowerOffButton === 'function' ? { extra: [glPowerOffButton()], ms: 20000 } : undefined);
      }
    } catch (e) { msg = 'No answer from the box.'; sig = ''; }
    render();
  }
  function render() {
    const w = typeof S !== 'undefined' && S.status && !S.demo ? words(S.status.nightEnd) : null;
    line.hidden = !w;
    if (!w) { sig = ''; msg = ''; return; }
    const k = w.t + msg;
    if (k === sig) return;
    sig = k;
    const g = el('button', 'go', 'GOODNIGHT'); g.type = 'button'; g.onclick = () => typeof glSure === 'function' ? glSure(g, 'Ends the night: the END OF NIGHT card goes on the TV and every dashboard.', () => act(true)) : act(true); // #233
    const n = el('button', null, 'NOT YET'); n.type = 'button'; n.onclick = () => act(false);
    const t = el('b'); t.append(el('span', 'ne-long', w.t), el('span', 'ne-short', w.s));
    line.replaceChildren(t, g, n, el('small', null, msg || w.sub));
  }
  setInterval(render, 1000);
  return { words, render };
})();
if (typeof module !== 'undefined') module.exports = NightEnd;
