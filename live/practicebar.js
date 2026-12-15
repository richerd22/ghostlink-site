'use strict';
// #224 PRACTICE / REPLAY A NIGHT: one plain strip across the top of every screen (dashboard, stage clock, TV, crew screen)
// while the box plays pretend decks or a recorded night, so nobody mistakes it for the real night. When practice starts
// or stops, the screen reloads itself once (a clean start with the right decks). Own file, text nodes only; the words
// run under Node.
const PracticeBar = (() => {
  /** The strip's words for status.practice ({kind, label, night}); null = no strip. Pure. */
  function text(p) {
    if (!p || !p.kind) return null;
    if (p.kind === 'replay') return (p.label || 'REPLAY') + ' · a recorded night, not live';
    return 'PRACTICE · pretend decks, not a real night';
  }
  /** What a screen does when the status changes: 'reload' when practice started or stopped since the page loaded. Pure. */
  function change(first, now) {
    const a = first && first.kind ? first.kind + '|' + (first.since || '') : '';
    const b = now && now.kind ? now.kind + '|' + (now.since || '') : '';
    return a === b ? null : 'reload';
  }
  if (typeof document === 'undefined') return { text, change };

  let first, bar;
  function paint(p) {
    const t = text(p);
    if (!t) { if (bar) bar.hidden = true; document.documentElement.classList.remove('gl-practice'); return; }
    if (!bar) {
      const st = document.createElement('style');
      st.textContent = `
        #glPracticeBar { position: fixed; left: 0; right: 0; top: 0; z-index: 2147483000; background: #000; color: #ffb000;
          border-bottom: 2px solid #ffb000; font: 600 13px/1.25 "JetBrains Mono", ui-monospace, Menlo, monospace;
          letter-spacing: .06em; text-align: center; padding: 3px 8px; white-space: nowrap; overflow: hidden;
          text-overflow: ellipsis; pointer-events: none; }
        html.gl-practice.gl-practice-pad body { padding-top: 22px; }`;
      document.head.appendChild(st);
      bar = document.createElement('div');
      bar.id = 'glPracticeBar';
      bar.setAttribute('role', 'status');
      document.body.appendChild(bar);
    }
    bar.hidden = false;
    if (bar.textContent !== t) bar.textContent = t;
    document.documentElement.classList.add('gl-practice');
    // the dashboard makes room for it; full-screen pages (stage clock, TV) keep their layout and wear it on top
    if (document.querySelector('header') && document.getElementById('status')) document.documentElement.classList.add('gl-practice-pad');
  }
  function seen(p) {
    p = p || null;
    if (first === undefined) first = p;
    else if (change(first, p) === 'reload') { location.reload(); return; }
    paint(p);
  }
  async function poll() {
    try {
      const r = await fetch('/api/status', { cache: 'no-store' });
      if (r.ok) seen((await r.json()).practice);
    } catch (e) { /* the box is restarting: try again later */ }
  }
  // the dashboard already has the status (its socket): follow that; other screens ask every 10 s
  if (typeof renderStatus === 'function' && typeof S !== 'undefined') {
    const orig = renderStatus;
    renderStatus = function () {
      orig.apply(this, arguments);
      try { if (S.status) seen(S.status.practice); } catch (e) { console.warn('practicebar', e); }
    };
  } else {
    poll();
    setInterval(poll, 10000);
  }
  return { text, change };
})();
if (typeof module !== 'undefined') module.exports = PracticeBar;
