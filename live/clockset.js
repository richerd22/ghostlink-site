'use strict';
/*
 * THE BOX'S CLOCK (DECISIONS #211), one line right under BOOTH CHECK's CLOCK row on STATUS (#212: it sat under the
 * whole list, below the fold in the 480 x 300 corner window), only when the phones set the box's clock
 * tonight (or offered a time the box didn't take by itself):
 *   Set from HARD STOP's phone at 21:04 (the box was 3 min 10 s behind).   [USE THE BOX'S OWN TIME]
 * The box keeps its own time and the difference, so the owner can switch back with one tap, and back again. Nothing
 * needs a tap. From status.clockSet (ClockSync.view). Text nodes only; fail closed (no status = no line).
 */
const ClockSet = (() => {
  const two = n => String(n).padStart(2, '0');
  const hm = ms => { const d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  function span(ms) {
    const s = Math.round(Math.abs(ms) / 1000);
    if (s >= 2 * 86400) return Math.floor(s / 86400) + ' days';
    if (s >= 3600) return Math.floor(s / 3600) + ' h ' + Math.floor((s % 3600) / 60) + ' min';
    if (s >= 60) return Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '');
    return s + ' s';
  }
  const off = d => span(d) + (d >= 0 ? ' behind' : ' ahead');
  function who(c) {
    const many = (c.phones || 1) > 1;
    return c.kind === 'hardstop' ? (many ? "HARD STOP's phones" : "HARD STOP's phone") : many || c.kind === 'both' ? 'the phones' : 'a phone';
  }
  /** {text, button, use} for status.clockSet, or null. Pure. button null = nothing to switch (internet time has it). */
  function words(c) {
    if (!c || typeof c.diffMs !== 'number') return null;
    let text, button = null, use = null;
    if (c.using === 'phones') {
      text = 'Set from ' + who(c) + (c.at ? ' at ' + hm(c.at) : '') + ' (the box was ' + off(c.diffMs) + ').';
      button = "USE THE BOX'S OWN TIME"; use = 'box';
    } else if (c.chosen) {
      text = "On the box's own time (picked on STATUS). " + who(c).replace(/^./, x => x.toUpperCase()) + ' say' + ((c.phones || 1) > 1 || c.kind === 'both' ? '' : 's') + ' it is ' + off(c.diffMs) + '.';
      button = "USE THE PHONES' TIME"; use = 'phones';
    } else if (c.by === 'battery') {
      text = "The clock battery's time is kept. " + who(c).replace(/^./, x => x.toUpperCase()) + ' say' + ((c.phones || 1) > 1 || c.kind === 'both' ? '' : 's') + ' the box is ' + off(c.diffMs) + '.';
      button = "USE THE PHONES' TIME"; use = 'phones';
    } else {
      text = 'The phones say the box is ' + off(c.diffMs) + ". The box doesn't move its clock back that far by itself.";
      button = "USE THE PHONES' TIME"; use = 'phones';
    }
    if (c.internet || c.canSwitch === false) { text += ' Internet time has it now.'; button = null; use = null; }
    return { text, button, use };
  }
  if (typeof document === 'undefined') return { words };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const css = document.createElement('style');
  css.textContent = `
    .clock-set { margin: 6px 0 10px; display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: 13px; }
    .clock-set[hidden] { display: none; }
    .clock-set span { flex: 1 1 18em; min-width: 0; color: var(--grey, #9a9a9a); }
    .clock-set button { font: inherit; font-size: 12px; letter-spacing: .06em; min-height: 40px; padding: 4px 12px; background: transparent; color: var(--fg, #fff); border: 1px solid var(--fg, #fff); cursor: pointer; }
    .clock-set small { flex-basis: 100%; color: var(--warn, #ffb000); }
    .booth-check dl > .clock-set { grid-column: 1 / -1; margin: 0 0 4px; font-size: 12px; }
    .booth-check dl > .clock-set button { min-height: 32px; }`;
  document.head.appendChild(css);
  const line = el('div', 'clock-set'); line.id = 'clockSet'; line.hidden = true;
  const at = document.getElementById('boothCheck');
  /** #212: right under the CLOCK row (BOOTH CHECK redraws its list now and then: put it back at once). */
  function place() {
    if (!at) return;
    const dts = at.querySelectorAll('dl > dt');
    const dt = [...dts].find(d => d.textContent === 'CLOCK');
    const dd = dt && dt.nextElementSibling;
    if (dd) { if (line.previousElementSibling !== dd) dd.after(line); }
    else if (line.parentNode !== at.parentNode || line.previousElementSibling !== at) at.after(line); // no list yet: under the box, as before
  }
  if (at) { place(); try { new MutationObserver(place).observe(at, { childList: true }); } catch (e) { /* placed every 2 s below */ } }
  let sig = '', msg = '';
  async function act(use) {
    if (typeof unlocked !== 'undefined' && !unlocked) { if (typeof needUnlock === 'function') needUnlock(); return; }
    try {
      const r = await post('/api/clock/use', { use });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { msg = ''; if (S.status && j.clockSet) S.status.clockSet = j.clockSet; }
      else msg = r.status === 403 ? 'Only the owner can switch the clock.' : (j.error || "Didn't go through.");
    } catch (e) { msg = 'No answer from the box.'; }
    sig = '';
    render();
  }
  function render() {
    place();
    const w = typeof S !== 'undefined' && S.status && !S.demo ? words(S.status.clockSet) : null;
    line.hidden = !w;
    if (!w) { sig = ''; return; }
    const s = w.text + '|' + w.button + '|' + msg;
    if (s === sig) return;
    sig = s;
    const parts = [el('span', null, w.text)];
    if (w.button) { const b = el('button', null, w.button); b.type = 'button'; b.addEventListener('click', () => act(w.use)); parts.push(b); }
    if (msg) parts.push(el('small', null, msg));
    line.replaceChildren(...parts);
  }
  if (at) setInterval(render, 2000);
  return { words, render };
})();
if (typeof module !== 'undefined') module.exports = ClockSet;
