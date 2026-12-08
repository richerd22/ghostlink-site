'use strict';
/*
 * WHAT THE BOX HAS LEARNED HERE (DECISIONS #187): STATUS, under VENUE. Two quiet lines for the venue in use:
 *   DROP TIMING HERE: what MARK DROP taps have taught it (nothing changes before 8 taps agree; never over 400 ms)
 *   SOUND HERE: what the sound card heard on the last nights here (level, tempo, the line's own noise)
 * each with a RESET (owner). The box writes both lines (core/DropLearn, core/RoomSound); this only shows them.
 * Own file; uses app.js globals (needUnlock, glWhy) when they exist. Everything goes in as text nodes.
 */
const Learned = (() => {
  const host = typeof document !== 'undefined' && document.getElementById('learned');
  /** The rows to show: [{k, line, reset, use}] (pure: tests). Nothing learned and nothing heard = no rows at all. */
  const rows = v => {
    const out = [];
    if (!v) return out;
    if (v.drop && v.drop.line) {
      const d = v.drop.deck || {}, e = v.drop.ear || {};
      out.push({ k: 'drop', line: v.drop.line, reset: (d.tapsHere || 0) + (e.tapsHere || 0) > 0, use: (d.why === 'ok' || e.why === 'ok') ? !!v.drop.use : null });
    }
    if (v.room && v.room.line) out.push({ k: 'room', line: v.room.line, reset: (v.room.nights || 0) > 0 || !!v.room.tonight, use: null });
    return out;
  };
  const pure = { rows };
  if (!host) return pure;

  const st = document.createElement('style');
  st.textContent = `
    #learned { display: grid; gap: 8px; margin: 10px 0 4px; }
    #learned .ln-row { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; min-width: 0; }
    #learned .ln-row span { flex: 1 1 220px; min-width: 0; font-size: 13px; line-height: 1.35; color: var(--grey); overflow-wrap: anywhere; }
    #learned .ln-row button { flex: 0 0 auto; }`;
  document.head.appendChild(st);

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let last = '', msg = '';

  async function send(body) {
    try {
      const r = await fetch('/api/learned', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-GhostLink-Dashboard': '1' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 && typeof needUnlock === 'function') { needUnlock(); return null; }
      msg = r.ok ? '' : (j.error || (typeof glWhy === 'function' ? glWhy(r.status, j) : 'Didn\'t work.'));
      return r.ok ? j : null;
    } catch (e) { msg = 'The box didn\'t answer.'; return null; }
  }

  function draw(v) {
    const rs = rows(v), sig = JSON.stringify(rs) + msg;
    if (sig === last) return; // nothing changed: leave the page alone
    last = sig;
    host.textContent = '';
    host.hidden = !rs.length;
    rs.forEach(r => {
      const row = el('div', 'ln-row');
      row.append(el('span', null, r.line));
      if (r.use != null) {
        const u = el('button', null, r.use ? 'IN USE' : 'OFF');
        u.type = 'button';
        u.title = 'Use what MARK DROP taps taught the box for drop countdowns, or only count the taps';
        u.setAttribute('aria-pressed', String(r.use));
        u.onclick = async () => { const j = await send({ use: !r.use }); last = ''; if (j) draw(j); else load(); };
        row.append(u);
      }
      if (r.reset) {
        const b = el('button', null, 'RESET');
        b.type = 'button';
        let armed = 0;
        b.onclick = async () => {
          if (Date.now() - armed > 4000) { armed = Date.now(); b.textContent = 'SURE? TAP AGAIN'; setTimeout(() => { if (b.isConnected) b.textContent = 'RESET'; }, 4000); return; }
          const j = await send({ reset: r.k });
          last = '';
          if (j) draw(j); else load();
        };
        row.append(b);
      }
      host.append(row);
    });
    if (msg) host.append(el('div', 'note warn', msg));
  }

  async function load() {
    try {
      const r = await fetch('/api/learned', { cache: 'no-store' });
      if (r.ok) draw(await r.json());
    } catch (e) { /* keep what's shown */ }
  }

  // Only while STATUS is the page being looked at: once when it opens, then every 20 s.
  const stEl = document.getElementById('status');
  const showing = () => stEl && !stEl.hidden && !document.hidden;
  let was = false;
  setInterval(() => { if (showing()) load(); }, 20000);
  if (stEl && typeof MutationObserver === 'function')
    new MutationObserver(() => { const now = showing(); if (now && !was) load(); was = now; }).observe(stEl, { attributes: true, attributeFilter: ['hidden'] });
  if (showing()) { was = true; load(); }
  return Object.assign(pure, { load });
})();
if (typeof module !== 'undefined') module.exports = Learned;
