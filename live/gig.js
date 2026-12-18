'use strict';
// #250 MOBILE DJ (gig.html): GET /api/mobile (crew code or owner) every 10 s. LOAD-IN / LOAD-OUT: a tap ticks a thing
// (POST /api/mobile/tick); at LOAD-OUT anything ticked in and not out is named in red. The room card is tonight's venue
// (the box's own VENUE list): rules, power, Wi-Fi notes, notes from last time, and what the VENUE card already has.
// Text nodes only; the pure words run under Node (src/test/js/road250.test.js).
const Gig = (() => {
  /** The head line: {text, cls}. v = /api/mobile, phase = in | out. Pure. */
  function headline(v, phase) {
    if (!v || !v.ticked) return { text: 'LOOKING...', cls: '' };
    const t = v.ticked, of = t.of;
    if (!of) return { text: 'NO GEAR ON THE LIST', cls: '' };
    if (phase === 'out') {
      if (!t.in) return { text: 'LOAD-OUT ' + t.out + ' OF ' + of, cls: '' };
      const left = (v.left || []).length;
      return left ? { text: 'LOAD-OUT · ' + left + ' STILL TO PACK', cls: 'bad' } : { text: 'ALL PACKED', cls: 'ok' };
    }
    return { text: 'LOAD-IN ' + t.in + ' OF ' + of, cls: t.in === of ? 'ok' : '' };
  }

  /** The load-out warning: {text, cls} or null. Shown on LOAD-OUT, or once anything is ticked out. Pure. */
  function leftWords(v, phase) {
    if (!v || !v.ticked || !v.ticked.in) return null;
    if (phase !== 'out' && !v.loadOut) return null;
    const l = v.left || [];
    if (!l.length) return { text: 'ALL PACKED: everything that came in is ticked out.', cls: 'ok' };
    return { text: 'STILL TO PACK: ' + l.join(', '), cls: '' };
  }

  /** "LAST GIG (2026-12-12): never ticked out: USB STICKS." or ''. Pure. */
  function lastWords(v) {
    if (!v || !v.lastLeft || !v.lastLeft.length) return '';
    return 'LAST GIG' + (v.lastNight ? ' (' + v.lastNight + ')' : '') + ': never ticked out: ' + v.lastLeft.join(', ') + '. Found ' + (v.lastLeft.length > 1 ? 'them' : 'it') + '?';
  }

  /** The room card: {head, rows [[label, text]], none}. Pure. */
  function room(v) {
    if (!v || !v.venue) return { head: 'THE ROOM', rows: [], none: 'No venue picked for tonight. Pick one on the dashboard (NIGHTS → VENUE) and its card shows here.' };
    const name = String(v.venue.name || '').toUpperCase();
    const c = v.card || {}, vc = v.venueCard || {};
    const rows = [];
    const add = (k, t) => { if (t && String(t).trim()) rows.push([k, String(t).trim()]); };
    add('RULES', c.rules);
    add('POWER', c.power);
    add('WI-FI', [c.wifi, vc.wifi && vc.wifi.length ? 'Saved: ' + vc.wifi.join(', ') : ''].filter(Boolean).join('\n'));
    add('NOTES', c.notes);
    (c.last || []).forEach((n, i) => add(i ? '' : 'LAST TIME', (n.night ? n.night + ': ' : '') + n.text));
    add('BOOTH', vc.notes);
    add('ADDRESS', vc.address);
    add('ROOMS', vc.rooms);
    add('THEIR GEAR', vc.gear);
    add('CONTACTS', vc.contacts);
    return { head: (v.back ? 'BACK AT ' : '') + name, rows, none: rows.length ? '' : 'Nothing noted for this room yet. EDIT THE ROOM CARD, or a NOTE FOR NEXT TIME after the night.' };
  }

  if (typeof document === 'undefined') return { headline, leftWords, lastWords, room };

  const $ = id => document.getElementById(id);
  let v = null, phase = 'in', timer = 0, editing = false;

  function say(t, warn) { $('ggNoteLine').textContent = t || ''; $('ggNoteLine').classList.toggle('warn', !!warn); }
  const why = r => r.status === 401 ? "Unlock the dashboard with the crew code or the owner's password, then open this again."
    : r.status === 403 ? 'Only the owner can change this: unlock as the owner on the dashboard.' : "Didn't save.";

  async function send(path, body) {
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j && j.ticked) { v = j; paint(); return true; }
      say(j.error || why(r), true);
    } catch (e) { say("Can't reach the box.", true); }
    return false;
  }

  function paint() {
    if (!v) return;
    $('ggOff').hidden = !!v.on;
    const h = headline(v, phase);
    $('ggV').textContent = h.text; $('ggV').className = 'v ' + h.cls;
    document.querySelectorAll('[data-ph]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ph === phase)));
    const lw = leftWords(v, phase), le = $('ggLeft');
    le.hidden = !lw;
    if (lw) { le.textContent = lw.text; le.className = 'left ' + lw.cls; }
    const lt = lastWords(v);
    $('ggLast').hidden = !lt; $('ggLastT').textContent = lt;
    const ul = $('ggList');
    ul.textContent = '';
    (v.gear || []).forEach(g => {
      const li = document.createElement('li'), b = document.createElement('button'), bx = document.createElement('span'), t = document.createElement('span');
      const on = phase === 'out' ? g.out != null : g.in != null;
      const miss = phase === 'out' && g.in != null && g.out == null;
      b.type = 'button'; b.setAttribute('aria-pressed', String(on));
      if (miss) b.className = 'miss';
      bx.className = 'bx'; bx.dataset.mark = on ? '✓' : '○'; bx.setAttribute('aria-hidden', 'true'); // the mark is CSS: the button's text is the thing's name
      t.className = 't'; t.textContent = g.name;
      b.append(bx, t);
      b.addEventListener('click', () => send('/api/mobile/tick', { phase, name: g.name, on: !on }));
      li.append(b); ul.append(li);
    });
    const rm = room(v);
    $('ggRoomH').textContent = rm.head;
    const dl = $('ggRoomDl'); dl.textContent = '';
    rm.rows.forEach(r => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = r[0]; dd.textContent = r[1]; dl.append(dt, dd); });
    $('ggRoomNone').hidden = !rm.none; $('ggRoomNone').textContent = rm.none;
    $('ggNote').disabled = $('ggNoteSave').disabled = $('ggCardEdit').disabled = !v.venue;
  }

  async function load() {
    clearTimeout(timer);
    try {
      const r = await fetch('/api/mobile', { cache: 'no-store' });
      if (r.status === 401 || r.status === 403) { $('ggV').textContent = 'LOCKED'; say(why({ status: 401 })); }
      else if (r.ok) { v = await r.json(); if (!editing) paint(); }
    } catch (e) { say("Can't reach the box. Trying again..."); }
    timer = setTimeout(load, 10000);
  }

  document.querySelectorAll('[data-ph]').forEach(b => b.addEventListener('click', () => { phase = b.dataset.ph; paint(); }));
  $('ggLastOk').addEventListener('click', () => send('/api/mobile/seen'));
  $('ggNoteSave').addEventListener('click', async () => {
    if (await send('/api/mobile/note', { text: $('ggNote').value })) { $('ggNote').value = ''; say('Saved for next time at this room.'); }
  });
  $('ggCardEdit').addEventListener('click', () => {
    const c = (v && v.card) || {};
    $('ggRules').value = c.rules || ''; $('ggPower').value = c.power || ''; $('ggWifi').value = c.wifi || ''; $('ggNotes').value = c.notes || '';
    $('ggCardForm').hidden = false; editing = true;
  });
  $('ggCardCancel').addEventListener('click', () => { $('ggCardForm').hidden = true; editing = false; paint(); });
  $('ggCardForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (await send('/api/mobile/card', { rules: $('ggRules').value, power: $('ggPower').value, wifi: $('ggWifi').value, notes: $('ggNotes').value })) {
      $('ggCardForm').hidden = true; editing = false; say('Room card saved.'); paint();
    }
  });
  $('ggEdit').addEventListener('click', () => {
    $('ggGear').value = ((v && v.gear) || []).map(g => g.name).join('\n');
    $('ggGearForm').hidden = false; editing = true;
  });
  $('ggGearCancel').addEventListener('click', () => { $('ggGearForm').hidden = true; editing = false; paint(); });
  $('ggGearForm').addEventListener('submit', async e => {
    e.preventDefault();
    const items = $('ggGear').value.split('\n').map(x => x.trim()).filter(Boolean);
    if (await send('/api/mobile/gear', { items })) { $('ggGearForm').hidden = true; editing = false; say('Gear list saved.'); paint(); }
  });
  $('ggNew').addEventListener('click', async () => {
    if (!confirm('NEW GIG: clear tonight\'s LOAD-IN and LOAD-OUT ticks?')) return;
    if (await send('/api/mobile/reset')) { phase = 'in'; say('New gig: the ticks start again.'); paint(); }
  });
  $('ggPrint').addEventListener('click', () => window.print());
  load();
  return { headline, leftWords, lastWords, room };
})();
if (typeof module !== 'undefined') module.exports = Gig;
