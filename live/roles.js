'use strict';
/*
 * ROLES PASS TWO (DECISIONS #197, Dec 12; pass one is #194). Each person who touches GHOST LINK walked through a
 * whole night at their real screen size (docs/wiki/roles.md). The fixes that live here, in their own file (a missing
 * roles.js leaves the dashboard exactly as before):
 *   1. WHO ARE YOU TONIGHT? A new phone's first open asks one question with big buttons (DJ, LIGHTS, VISUALS ...);
 *      the answer sets NOW for that job. JUST THE DECKS (or Escape, or a tap outside) skips to the decks; the tour is in HELP. Once per phone, never over FIRST RUN,
 *      never on a link that already says what to show (?role=, ?layout=, a #tab, ?notour, ?embed).
 *   2. THE NIGHT AT A GLANCE on DECKS: the bar above the decks had empty space; now it says who's on, how long is
 *      left and who's next ("Mara Vell · 23 MIN LEFT · NEXT Juno 02:00"), from the box's one reading (/api/stageclock,
 *      the same as the STAGE CLOCK and the crowd's NEXT UP). Whole minutes, so it changes once a minute, never flickers;
 *      amber in the last 10 minutes, red in the last 5 and when over. No new line (THE LINE RULE is untouched).
 *   3. The corner window's NOW: in a short window the role row is one button (LIGHTS ▾, tap for the others), so
 *      the readout fits beside Resolume (roles.css).
 *   4. SHARE: FOR ONE PERSON. The share sheet's QR can be one person's job (LIGHTS, SOUND, DOOR, CREW TV ...): their
 *      phone opens straight on what they need.
 * Pure parts (glance, PICKS, linkFor) run under Node: src/test/js/roles197.test.js. Text nodes only.
 */
const Roles197 = (() => {
  /** First-open picks: [label, role or null, where]. A role opens NOW for it; a page opens that page. */
  const PICKS = [
    ['DJ', 'dj', '#now'],
    ['LIGHTS', 'lights', '#now'],
    ['VISUALS', 'vj', '#now'],
    ['SOUND', 'sound', '#now'],
    ['CO2 / FX', 'fx', '#now'],
    ['PHOTOS', 'photo', '#now'],
    ['VENUE', 'manager', '#now'],
    ['HOST', 'host', '#now'],
    ['DOOR', null, 'door.html'],
    ['JUST THE DECKS', null, 'tour'],
  ];
  /** SHARE: FOR ONE PERSON: [label, the path after the box's address]. */
  const SHARE = [
    ['EVERYONE', ''],
    ['DJ', '?role=dj#now'],
    ['LIGHTS', '?role=lights#now'],
    ['VISUALS', '?role=vj#now'],
    ['CORNER WINDOW', '?layout=stack#decks'],
    ['SOUND', '?role=sound#now'],
    ['CO2 / FX', '?role=fx#now'],
    ['PHOTOS', '?role=photo#now'],
    ['VENUE', '?role=manager#now'],
    ['HOST', '?role=host#now'],
    ['DOOR', 'door.html'],
    ['CREW TV', 'crewtv.html'],
    ['STAGE CLOCK', 'stage.html'],
  ];
  /** The box's address + one person's path. base ends in "/". */
  function linkFor(base, path) { return String(base || '/').replace(/\/?$/, '/') + (path || ''); }

  /** "23 MIN" / "1 H 5 MIN" / "2 H" / "UNDER 1 MIN": whole minutes, rounded up (never "0 MIN" while time is left).
   *  #278 (Dec 24: "MUSIC OFF IN 2 H 34", "without unit it can be confusing"): every span says its units. */
  function mins(ms) {
    if (ms < 60000) return 'UNDER 1 MIN';
    const m = Math.ceil(ms / 60000), h = Math.floor(m / 60);
    return h ? h + ' H' + (m % 60 ? ' ' + (m % 60) + ' MIN' : '') : m + ' MIN';
  }
  /**
   * The night at a glance, one line, from a /api/stageclock reading. Pure.
   * @return {t, tone} (tone normal | soon | late) or null when there is nothing to say (no plan).
   */
  /** #291 (Dec 26 night: "<NAME> <TAG> · MUSIC OFF IN 3 H 55 MIN" from a USB named "<Name>_<TAG>": "confusing"): the
   *  name says it is the DJ on the decks, and stays short on the corner window (a name that starts with DJ says so itself). */
  function who(dj) {
    const s = dj == null ? '' : String(dj).trim().replace(/\s+/g, ' ');
    if (!s) return '';
    const n = s.length > 28 ? s.slice(0, 27).trimEnd() + '…' : s;
    return /^DJ\b/i.test(s) ? n : 'DJ: ' + n;
  }
  function glance(f0, now) {
    if (!f0 || !f0.state) return null;
    const f = Object.assign({}, f0, { dj: who(f0.dj) });
    const nx = f.next && f.next.dj ? f.next : null;
    const nextSay = nx ? 'NEXT ' + nx.dj + (nx.at ? ' ' + nx.at : '') : '';
    const join = a => a.filter(Boolean).join(' · ');
    if (f.hold && f.state !== 'DONE') return { t: join(['HOLD: ' + (f.hold.why || 'THE SHOW IS HELD'), f.dj || '']), tone: 'late' };
    switch (f.state) {
      case 'SET': {
        if (f.endsAt == null) return f.dj ? { t: join([f.dj, nextSay]), tone: 'normal' } : null;
        const left = f.endsAt - now, off = f.endIs === 'MUSIC OFF';
        const tone = left <= 5 * 60000 ? 'late' : left <= 10 * 60000 ? 'soon' : 'normal';
        if (left <= 0) return { t: join([f.dj, (off ? 'PAST MUSIC OFF' : 'OVER'), nextSay]), tone: 'late' };
        return { t: off ? join([f.dj, 'MUSIC OFF IN ' + mins(left)]) : join([f.dj || 'ON NOW', mins(left) + ' LEFT', nextSay]), tone };
      }
      case 'OVER': {
        const off = f.endIs === 'MUSIC OFF';
        const over = f.endsAt != null ? mins(Math.max(60000, now - f.endsAt)).replace('UNDER 1 MIN', '1 MIN') : '';
        return { t: join([f.dj, off ? 'PAST MUSIC OFF' : 'OVER' + (over ? ' ' + over : ''), nextSay]), tone: 'late' };
      }
      case 'BEFORE': return { t: join(['FIRST SET ' + (nx && nx.at ? nx.at : f.startsAt != null ? new Date(f.startsAt).toTimeString().slice(0, 5) : ''), nx ? nx.dj : '']), tone: 'normal' };
      case 'CHANGEOVER': return { t: join(['CHANGEOVER', nextSay]), tone: 'normal' };
      case 'DONE': return { t: "THAT'S THE NIGHT", tone: 'normal' };
      default: return null;
    }
  }

  if (typeof document === 'undefined') return { PICKS, SHARE, linkFor, glance, mins, who };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---- 1. WHO ARE YOU TONIGHT? ----
  let pickBox = null;
  function pick(tourStart) {
    if (pickBox) return;
    pickBox = el('div', 'role-pick');
    pickBox.setAttribute('role', 'dialog'); pickBox.setAttribute('aria-labelledby', 'rolePickT');
    const box = el('div', 'rp-box');
    const t = el('b', null, 'WHO ARE YOU TONIGHT?'); t.id = 'rolePickT';
    const p = el('p', null, 'GHOST LINK shows what your job needs. Change it any time at the top of NOW.');
    const grid = el('div', 'rp-grid');
    const done = () => { try { localStorage.setItem('toured', '1'); } catch (e) {} pickBox.remove(); pickBox = null; };
    PICKS.forEach(([label, r, where]) => {
      const b = el('button', where === 'tour' ? 'rp-look' : null, label); b.type = 'button';
      b.addEventListener('click', () => {
        if (where === 'tour') { done(); location.hash = 'decks'; return; } // straight to the decks; the tour stays in HELP
        done();
        if (r && typeof setRole === 'function') { setRole(r); location.hash = 'now'; }
        else if (!r) location.href = where;
      });
      grid.append(b);
    });
    box.append(t, p, grid);
    pickBox.append(box);
    pickBox.addEventListener('keydown', e => { if (e.key === 'Escape') done(); });
    pickBox.addEventListener('click', e => { if (e.target === pickBox) done(); }); // a tap outside = skip
    document.body.append(pickBox);
    setTimeout(() => { const f = grid.querySelector('button'); if (f) f.focus({ preventScroll: true }); }, 50);
  }

  // ---- 2. THE NIGHT AT A GLANCE on DECKS ----
  let feed = null, skew = 0, line = null;
  function mountGlance() {
    const bar = document.querySelector('#decks .deckbar');
    if (!bar || line) return;
    line = el('span', 'deck-night'); line.id = 'deckNight'; line.hidden = true;
    line.setAttribute('aria-live', 'polite');
    const pre = $('deckPreset');
    if (pre) pre.before(line); else bar.prepend(line);
  }
  async function loadGlance() {
    const d = $('decks');
    if (!line || document.hidden || !d || d.hidden || document.body.classList.contains('remote')) return;
    const t0 = Date.now();
    try {
      const r = await fetch('/api/stageclock', { cache: 'no-store' });
      if (!r.ok) return;
      const f = await r.json();
      skew = (t0 + Date.now()) / 2 - (f.at || Date.now());
      feed = f;
    } catch (e) { /* keep the last reading */ }
    drawGlance();
  }
  function drawGlance() {
    if (!line) return;
    let g = glance(feed, Date.now() - skew);
    // #197 WHAT KIND OF SET: LAPTOP SET / BY EAR first, so empty decks read as the plan
    const sk = typeof S !== 'undefined' && S.status && S.status.setKind;
    if (sk && sk.kind && sk.kind !== 'decks' && sk.words) g = g ? { t: sk.words + ' · ' + g.t, tone: g.tone } : { t: sk.words, tone: 'normal' };
    const show = !!(g && g.t);
    if (line.hidden === show) line.hidden = !show;
    line.closest('.deckbar').classList.toggle('has-night', show);
    if (!show) return;
    if (line.textContent !== g.t) { line.textContent = g.t; line.title = g.t; }
    line.dataset.tone = g.tone;
  }

  // ---- 3. the corner window: one role button, tap for the others ----
  const SHORT = '(max-height: 460px) and (min-width: 420px)';
  function mountRoles() {
    const r = $('roles');
    if (!r) return;
    r.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || !matchMedia(SHORT).matches) return;
      r.classList.toggle('open', b.classList.contains('on') && !r.classList.contains('open'));
    });
  }

  // ---- 4. SHARE: FOR ONE PERSON ----
  function mountShare() {
    const after = $('shareWifi'), sheet = $('share');
    if (!after || !sheet || $('shareFor')) return;
    const wrap = el('div', 'share-for'); wrap.id = 'shareFor';
    wrap.append(el('small', null, 'FOR ONE PERSON · their phone opens on their job'));
    const row = el('div', 'sf-row');
    const base = () => (typeof shareAddress === 'function' ? shareAddress() : location.origin + '/');
    const choose = (b, path) => {
      row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const link = linkFor(base(), path);
      sheet.dataset.link = path ? link : '';
      const a = $('shareAddr'), q = $('shareQr');
      if (a) a.textContent = link.replace(/^https?:\/\//, '').replace(/\/$/, '');
      if (q) q.src = '/api/qr.svg?text=' + encodeURIComponent(link);
      const c = $('shareCopy'); if (c) c.textContent = 'COPY';
    };
    SHARE.forEach(([label, path]) => {
      const b = el('button', label === 'EVERYONE' ? 'on' : null, label); b.type = 'button';
      b.addEventListener('click', () => choose(b, path));
      row.append(b);
    });
    wrap.append(row);
    after.after(wrap);
    const open = $('shareBtn');
    if (open) open.addEventListener('click', () => { sheet.dataset.link = ''; row.querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', i === 0)); });
  }

  function start() {
    try { mountGlance(); } catch (e) { console.warn('roles197 glance', e); }
    try { mountRoles(); } catch (e) { console.warn('roles197 roles', e); }
    try { mountShare(); } catch (e) { console.warn('roles197 share', e); }
    loadGlance();
    setInterval(loadGlance, 5000);
    setInterval(drawGlance, 15000);
    addEventListener('hashchange', () => setTimeout(loadGlance, 50));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return { PICKS, SHARE, linkFor, glance, mins, pick };
})();
if (typeof module !== 'undefined') module.exports = Roles197;
