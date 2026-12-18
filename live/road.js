'use strict';
// #250 MANY ROOMS / ON THE ROAD on the dashboard. Own file (if it throws, the dashboard carries on); uses app.js's
// post() and unlocked when they are there.
//  1. STATUS → ALL MY BOXES (#boxesBox): the owner's list of other boxes, "NAME = address" a line (POST /api/boxes).
//  2. STATUS → MOBILE DJ (#mobileBox) and one line on NOW (#roadNow, a link to gig.html): BACK AT <room> with the
//     newest note from last time, or STILL TO PACK at load-out. Only while MOBILE DJ is on; never a tap the night needs.
// Text nodes only; the pure words run under Node (src/test/js/road250.test.js).
const Road = (() => {
  /** "MAIN STAGE = ghostlink-2.local" lines to [{name, address}] (a bare address keeps an empty name). Pure. */
  function parseList(text) {
    return String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const i = l.indexOf('=');
      return i >= 0 ? { name: l.slice(0, i).trim(), address: l.slice(i + 1).trim() } : { name: '', address: l };
    });
  }

  /** The list back as text, the owner's own boxes only (ROOMS' are listed under ROOMS). Pure. */
  function listText(boxes) {
    return (boxes || []).filter(b => b.from !== 'rooms').map(b => b.name + ' = ' + b.address).join('\n');
  }

  /** NOW's one line, or '' (MOBILE DJ off, nothing to say). v = /api/mobile. Pure. */
  function nowLine(v) {
    if (!v || !v.on) return '';
    if (v.loadOut && v.left && v.left.length) return 'STILL TO PACK: ' + v.left.join(', ');
    if (v.back && v.venue) {
      const c = v.card || {}, last = c.last && c.last[0];
      return 'BACK AT ' + String(v.venue.name || '').toUpperCase() + (last ? ' · LAST TIME: ' + last.text : c.rules ? ' · RULES: ' + c.rules : '');
    }
    return '';
  }

  if (typeof document === 'undefined') return { parseList, listText, nowLine };

  const $ = id => document.getElementById(id);
  const isUnlocked = () => typeof unlocked !== 'undefined' && unlocked;

  async function loadBoxes() {
    try {
      const j = await (await fetch('/api/boxes', { cache: 'no-store' })).json();
      const ta = $('boxesList');
      if (ta && document.activeElement !== ta) ta.value = listText(j.boxes);
    } catch (e) { /* the box is restarting: next time */ }
  }
  const form = $('boxesForm');
  if (form) form.addEventListener('submit', async e => {
    e.preventDefault();
    if (typeof post !== 'function') return;
    const r = await post('/api/boxes', { boxes: parseList($('boxesList').value) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { $('boxesNote').textContent = 'Saved: ' + (j.boxes || []).length + ' other box' + ((j.boxes || []).length === 1 ? '' : 'es') + '.'; loadBoxes(); }
    else if (r.status === 400) $('boxesNote').textContent = j.error || "Didn't save.";
  });

  async function loadMobile() {
    const a = $('roadNow');
    if (!a) return;
    if (!isUnlocked()) { a.hidden = true; return; }
    try {
      const r = await fetch('/api/mobile', { cache: 'no-store' });
      if (!r.ok) { a.hidden = true; return; }
      const v = await r.json(), t = nowLine(v);
      a.hidden = !t;
      a.textContent = t;
      a.classList.toggle('warn', !!(v.loadOut && v.left && v.left.length));
    } catch (e) { /* next time */ }
  }

  loadBoxes();
  loadMobile();
  setInterval(() => { if (!document.hidden) loadMobile(); }, 30000);
  return { parseList, listText, nowLine };
})();
if (typeof module !== 'undefined') module.exports = Road;
