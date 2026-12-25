'use strict';
/*
 * #278 LINK: WHY (Richard, Dec 24: "noticed booth link says ok at 12:25 - no reason why or easy way to troubleshoot
 * given"). Every place the dashboard shows the DJ link's state (the address / LISTENING / NO DJ LINK in the header,
 * BOOTH CHECK's DJ CABLE, JOINED and PLAYERS) now says, on hover or a tap, WHY: what the box saw (the state and since
 * when, the last DJ Link packet and how long ago, which players and mixer it hears, the cable), WHAT CHANGED last,
 * and WHAT TO CHECK, in plain words. All from what the status already carries (why.link, djLinkTraffic, djCable,
 * the devices list, the black box's link lines): no new request, nothing sent, nothing changed.
 * Own file: if it fails, the header and BOOTH CHECK are exactly as before. Text nodes only (names come off the network).
 * Pure part (explain) runs under Node: src/test/js/linkwhy.test.js.
 */
const LinkWhy = (() => {
  const MIN = 60000;
  /** "4 s" / "3 MIN" / "2 H 5 MIN" (#278: every span with its units). Pure. */
  function span(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + ' s';
    const m = Math.round(s / 60), h = Math.floor(m / 60);
    return h ? h + ' H' + (m % 60 ? ' ' + (m % 60) + ' MIN' : '') : m + ' MIN';
  }
  const two = n => String(n).padStart(2, '0');
  const hm = at => { const d = new Date(at); return two(d.getHours()) + ':' + two(d.getMinutes()); };

  /**
   * What to say about the link right now. s = /api/status, devices = the devices list, events = the box's recent
   * lines, now = the box's clock (ms), clockOf(at) = "HH:MM" on this phone's clock. Pure.
   * @return {head, saw: [line], changed: line|'', check: [line], ok: bool}
   */
  function explain(s, devices, events, now, clockOf) {
    if (!s) return null;
    const at = clockOf || hm;
    const w = (s.why && s.why.link) || {}, tr = s.djLinkTraffic || {}, dc = s.djCable || null;
    const state = s.link || w.state || 'OFFLINE';
    const heard = tr.lastPacketAt || w.heardAt || null;
    const fresh = !!heard && now - heard < 5000;
    let head = state === 'LINKED' ? 'JOINED AS DEVICE ' + s.deviceNumber
      : state === 'LISTENING' ? 'LISTENING'
      : state === 'BACKED_OFF' ? 'BACKED OFF · REJOINING'
      : state === 'LISTEN_ONLY' ? 'LISTEN ONLY'
      : tr.arriving ? 'LISTENING' : 'NO DJ LINK';
    if (dc && dc.problem && dc.head) head = String(dc.head);
    else if (dc && dc.waiting) head = 'CABLE OK · WAITING TO JOIN';

    const saw = [];
    const since = w.since || (dc && dc.since) || null;
    if (since && since <= now) saw.push('Like this since ' + at(since) + ' (' + span(now - since) + ').');
    if (heard) saw.push(fresh ? 'Last DJ Link packet from the decks: ' + span(now - heard) + ' ago.' : 'Nothing heard from the decks for ' + span(now - heard) + ' (last at ' + at(heard) + ').');
    else saw.push('No DJ Link packet heard yet since the box started.');
    const gear = (devices || []).filter(d => d && d.kind !== 'GHOSTLINK');
    if (gear.length) {
      const who = gear.slice(0, 6).map(d => {
        const name = String(d.name || d.kind || 'DEVICE');
        const what = d.kind === 'PLAYER' ? name + ' as deck ' + d.number : d.kind === 'MIXER' ? name + ' (mixer)' : name + ' (' + d.number + ')';
        const age = d.lastSeen ? now - d.lastSeen : 0;
        return age > 60000 ? what + ', last heard ' + span(age) + ' ago' : what; // the list is re-sent on a change, not every packet
      });
      saw.push('Hears: ' + who.join('; ') + (gear.length > 6 ? '; +' + (gear.length - 6) + ' more' : '') + '.');
    } else if (state !== 'LISTEN_ONLY') saw.push('No players or mixer seen on the DJ network.');
    if (dc) {
      if (dc.carrier === false || dc.carrier === 0) saw.push("DJ cable: no link light on the box's network port.");
      else if (dc.address) saw.push('DJ cable: link light on, address ' + dc.address + '.');
    } else if (s.cable === false) saw.push('DJ cable: unplugged.');
    if (w.why) saw.push('The box says: ' + String(w.why));

    // what changed: the box's own link / cable lines, newest last
    const lines = (events || []).filter(e => e && (e.kind === 'link' || e.kind === 'cable') && typeof e.at === 'number' && e.at <= now);
    let changed = '';
    const last = lines[lines.length - 1], before = lines[lines.length - 2];
    if (last) {
      changed = 'Last change ' + at(last.at) + ' (' + span(now - last.at) + ' ago): ' + String(last.text || '').replace(/^GHOST LINK on the DJ network: /, '') + '.';
      if (before && last.at - before.at < 30 * MIN) changed += ' Before that, ' + at(before.at) + ': ' + String(before.text || '').replace(/^GHOST LINK on the DJ network: /, '') + '.';
      else changed += ' Nothing else changed since.';
    } else if (since) changed = 'No change since ' + at(since) + '.';

    const check = [];
    const ok = state === 'LINKED' && fresh && !(dc && dc.problem);
    if (dc && dc.problem && dc.fix) check.push(String(dc.fix));
    else if (dc && dc.waiting) check.push(String(dc.waiting));
    else if (ok) {
      check.push('Nothing to do: the decks are talking to the box.');
      check.push("If a deck goes missing: its network cable at the switch or the mixer's LINK port.");
    } else if (state === 'LINKED') {
      check.push('Joined, but the decks went quiet: are the players on? Check the cable from the box to the switch or the mixer\'s LINK port.');
    } else if (state === 'LISTENING' || (state === 'OFFLINE' && tr.arriving)) {
      check.push('The box hears the decks and joins by itself (it listens for about 10 s first).');
      check.push('Still like this after a minute: JOIN NOW, or look for another computer using the same player number.');
    } else if (state === 'BACKED_OFF') {
      check.push("Another device used the box's number, so it stepped off; it rejoins by itself.");
      check.push('A laptop running rekordbox or Beat Link on the same network can do this.');
    } else if (state === 'LISTEN_ONLY') {
      check.push('The box is set to listen only: it never joins the DJ network. Nothing is wrong.');
    } else {
      check.push("The DJ cable from the box's network port to the switch or the mixer's LINK port: is its light on?");
      check.push('The players are switched on and plugged into the same switch.');
      check.push('Just powered on? Players can take up to a minute to start talking.');
    }
    return { head, saw, changed, check, ok };
  }
  /** The whole explanation as plain lines (a hover title). Pure. */
  function text(x) {
    if (!x) return '';
    return [x.head, ...x.saw, x.changed, 'WHAT TO CHECK: ' + x.check.join(' ')].filter(Boolean).join('\n');
  }

  if (typeof document === 'undefined') return { explain, text, span };

  const el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t != null) e.textContent = t; return e; };
  const css = document.createElement('style');
  css.textContent = `
    .lw-pop { position: fixed; z-index: 65; right: 8px; top: 56px; width: min(380px, calc(100vw - 16px)); max-height: calc(100vh - 72px); overflow: auto;
      background: var(--bg, #000); color: var(--fg, #fff); border: 1px solid var(--line, #333); padding: 10px 12px; font-size: 12px; line-height: 1.45; }
    .lw-pop[hidden] { display: none; }
    .lw-pop b { display: block; letter-spacing: .1em; margin-bottom: 4px; }
    .lw-pop b.ok { color: var(--ok, #3ddc84); }
    .lw-pop small { display: block; color: var(--grey, #9a9a9a); letter-spacing: .1em; margin-top: 8px; }
    .lw-pop p { margin: 2px 0; }
    .lw-pop .lw-x { float: right; font: inherit; font-size: 11px; background: none; color: var(--fg, #fff); border: 1px solid var(--line, #333); padding: 2px 8px; cursor: pointer; }
    #boothCheck dd[data-lw], #boothCheck dt[data-lw] { cursor: help; }
    .link[data-lw="1"] { cursor: help; }`;
  document.head.appendChild(css);

  const pop = el('div', 'lw-pop'); pop.hidden = true; pop.id = 'linkWhy';
  pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'DJ link: why');
  document.body.appendChild(pop);
  let openAt = 0;
  const boxNow = () => Date.now() - ((typeof S !== 'undefined' && S && S.skew) || 0);
  const clockOf = at => (typeof clock === 'function' ? clock(at) : hm(at));
  const now = () => (typeof S !== 'undefined' && S && S.status ? explain(S.status, S.devices, S.events, boxNow(), clockOf) : null);

  function fill() {
    const x = now();
    if (!x) return;
    pop.textContent = '';
    const close = el('button', 'lw-x', 'OK'); close.type = 'button'; close.addEventListener('click', () => { pop.hidden = true; });
    pop.append(close, el('b', x.ok ? 'ok' : null, 'DJ LINK · ' + x.head));
    pop.append(el('small', null, 'WHAT THE BOX SEES'));
    x.saw.forEach(t => pop.append(el('p', null, t)));
    if (x.changed) { pop.append(el('small', null, 'WHAT CHANGED')); pop.append(el('p', null, x.changed)); }
    pop.append(el('small', null, 'WHAT TO CHECK'));
    x.check.forEach(t => pop.append(el('p', null, t)));
  }
  /** Opens the box next to what was tapped (under it, or over it when there's no room below). */
  function open(anchor) {
    fill(); pop.hidden = false; openAt = Date.now();
    const a = anchor || document.querySelector('header');
    const r = a ? a.getBoundingClientRect() : { top: 0, bottom: 56 }, h = pop.offsetHeight;
    let top = r.bottom + 6;
    if (top + h > innerHeight - 8) top = r.top - h - 6;
    pop.style.top = Math.round(Math.max(8, Math.min(top, innerHeight - h - 8))) + 'px';
  }

  // the header: hover = the whole why; a tap on a state that isn't the address or JOIN NOW opens it
  const link = document.getElementById('link');
  if (link) link.addEventListener('click', () => {
    if (link.dataset.joinnow === '1' || link.classList.contains('addr')) return; // the QR sheet / JOIN NOW stay
    if (pop.hidden) open(link); else pop.hidden = true;
  });
  // BOOTH CHECK: DJ CABLE, JOINED, PLAYERS say why on a tap (and on hover)
  const LINK_ROWS = ['DJ CABLE', 'JOINED', 'PLAYERS'];
  const bc = document.getElementById('boothCheck');
  if (bc) bc.addEventListener('click', e => {
    const t = e.target.closest('[data-lw]');
    if (!t) return;
    if (pop.hidden) open(t.closest('dd') || t.nextElementSibling || t); else pop.hidden = true;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') pop.hidden = true; });
  document.addEventListener('pointerdown', e => {
    if (pop.hidden || Date.now() - openAt < 300) return;
    if (!pop.contains(e.target) && !e.target.closest('#link, [data-lw]')) pop.hidden = true;
  });

  function tick() {
    const x = now();
    if (!x) return;
    const t = text(x) + '\n(tap for this in a box)';
    if (link) {
      const mine = !link.classList.contains('addr') && link.dataset.joinnow !== '1';
      link.dataset.lw = mine ? '1' : '';
      // the address keeps its own first line (tap: the QR)
      const tt = link.classList.contains('addr') ? "This box's address (tap for the QR).\n\n" + text(x) : mine ? t : link.title;
      if (link.title !== tt) link.title = tt;
    }
    if (bc) bc.querySelectorAll('dt').forEach(dt => {
      if (!LINK_ROWS.includes(dt.textContent)) return;
      const dd = dt.nextElementSibling;
      [dt, dd].forEach(n => { if (!n) return; n.dataset.lw = '1'; if (n.title !== t) n.title = t; });
    });
    if (!pop.hidden) fill();
  }
  setInterval(tick, 1000);
  tick();
  return { explain, text, span, open, tick };
})();
if (typeof module !== 'undefined') module.exports = LinkWhy;
