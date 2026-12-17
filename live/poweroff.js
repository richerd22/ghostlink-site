'use strict';
// #242 AUTO POWER OFF after GOODNIGHT: one plain line across the bottom of the dashboard, the TV and the crew screen
// while the box counts down to powering itself off ("POWERING OFF IN 4:12 - CANCEL"). On the dashboard CANCEL is a
// button (open: stopping a countdown is the safe direction, a tap anyone at the booth may make); the TV only says it.
// Reads status.powerOff ({state, at, inS, auto, can, why, by, say}). Own file, text nodes only; the words run under Node.
const PowerOffBar = (() => {
  const two = n => String(n).padStart(2, '0');
  /** 4:12 from seconds. Pure. */
  const clock = s => Math.floor(s / 60) + ':' + two(Math.max(0, Math.floor(s % 60)));
  /**
   * The line for status.powerOff at the box's time `boxNow` (ms); null = no line. tv = the room's screen (no CANCEL).
   * COUNTING counts down from `at`; OFF says it's going now. Pure.
   */
  function text(p, boxNow, tv) {
    if (!p || !p.state) return null;
    if (p.state === 'OFF') return 'POWERING OFF NOW';
    if (p.state !== 'COUNTING' || !(p.at > 0)) return null;
    const s = Math.max(0, Math.ceil((p.at - boxNow) / 1000));
    return 'POWERING OFF IN ' + clock(s) + (tv ? '' : ' - ANY MUSIC CANCELS IT');
  }
  if (typeof document === 'undefined') return { text, clock };

  const dash = () => !!(document.querySelector('header') && document.getElementById('status'));
  let bar, words, btn, last = null, skew = 0;
  function build() {
    const st = document.createElement('style');
    st.textContent = `
      #glPowerOff { position: fixed; left: 0; right: 0; bottom: 0; z-index: 2147482900; background: #000; color: #ffb000;
        border-top: 2px solid #ffb000; font: 600 14px/1.3 "JetBrains Mono", ui-monospace, Menlo, monospace;
        letter-spacing: .05em; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 4px 8px;
        min-width: 0; }
      #glPowerOff[hidden] { display: none; }
      #glPowerOff .po-w { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #glPowerOff button { flex: none; font: inherit; background: #ffb000; color: #000; border: 0; padding: 4px 12px; cursor: pointer; }
      html.gl-poweroff-pad body { padding-bottom: 34px; }`;
    document.head.appendChild(st);
    bar = document.createElement('div');
    bar.id = 'glPowerOff';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.hidden = true;
    words = document.createElement('span'); words.className = 'po-w';
    bar.appendChild(words);
    if (dash()) {
      btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'CANCEL';
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const r = await fetch('/api/poweroff/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
          if (typeof glDone === 'function') glDone(r.ok ? 'POWER OFF CANCELLED. The box stays on.' : "Couldn't cancel: " + ((await r.json().catch(() => ({}))).reason || r.status), r.ok ? {} : { warn: true });
          if (r.ok && last) last = Object.assign({}, last, { state: 'CANCELLED' });
          paint();
        } catch (e) { /* the box is going or restarting */ }
        btn.disabled = false;
      };
      bar.appendChild(btn);
    }
    document.body.appendChild(bar);
  }
  function paint() {
    const t = text(last, Date.now() - skew, !dash());
    if (!t) { if (bar) bar.hidden = true; document.documentElement.classList.remove('gl-poweroff-pad'); return; }
    if (!bar) build();
    bar.hidden = false;
    if (words.textContent !== t) words.textContent = t;
    if (btn) btn.hidden = last.state !== 'COUNTING';
    if (dash()) document.documentElement.classList.add('gl-poweroff-pad');
  }
  function seen(s) {
    if (!s) return;
    if (typeof s.time === 'number') skew = Date.now() - s.time;
    last = s.powerOff || null;
    paint();
  }
  async function poll() {
    try {
      const r = await fetch('/api/status', { cache: 'no-store' });
      if (r.ok) seen(await r.json());
    } catch (e) { /* the box is restarting or gone: keep the last line */ }
  }
  // the dashboard already has the status (its socket): follow that; other screens ask every 5 s
  if (typeof renderStatus === 'function' && typeof S !== 'undefined') {
    const orig = renderStatus;
    renderStatus = function () {
      orig.apply(this, arguments);
      try { seen(S.status); } catch (e) { console.warn('poweroff', e); }
    };
  } else {
    poll();
    setInterval(poll, 5000);
  }
  setInterval(() => { try { paint(); } catch (e) { /* never break a screen */ } }, 1000);
  return { text, clock };
})();
if (typeof module !== 'undefined') module.exports = PowerOffBar;
