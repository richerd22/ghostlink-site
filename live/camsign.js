'use strict';
// #252 CAMERAS ON: a small plain sign in the top-left corner of the room's screens (TV MODE, the crowd page, LISTENING
// PARTY) while RECORD CAMERAS WITH THE SET is on and a camera can record: people are told. It reads the open
// GET /api/cams/sign ({on, recording}) every 15 s. ?camsign=0 leaves it off one screen (a stream overlay); the sign
// on the other screens and the poster still tell the room. Own file, text nodes only; the words run under Node.
const CamSign = (() => {
  /** The sign's words for /api/cams/sign; null = no sign. Pure. */
  function text(s) {
    if (!s || !s.on) return null;
    return s.recording ? '● CAMERAS ON' : 'CAMERAS ON TONIGHT';
  }
  if (typeof document === 'undefined' || typeof location === 'undefined') return { text };
  if (new URLSearchParams(location.search).get('camsign') === '0') return { text };

  let sign;
  function build() {
    const st = document.createElement('style');
    st.textContent = `
      #glCamSign { position: fixed; left: 10px; top: 10px; z-index: 2147482800; background: #000; color: #fff;
        border: 1px solid rgba(255,255,255,.55); font: 700 13px/1.2 "JetBrains Mono", ui-monospace, Menlo, monospace;
        letter-spacing: .08em; padding: 4px 8px; pointer-events: none; white-space: nowrap; }
      #glCamSign[hidden] { display: none; }
      #glCamSign.rec { color: #ff5a5a; border-color: #ff5a5a; }`;
    document.head.appendChild(st);
    sign = document.createElement('div');
    sign.id = 'glCamSign';
    sign.setAttribute('role', 'status');
    sign.hidden = true;
    document.body.appendChild(sign);
  }
  async function poll() {
    try {
      const r = await fetch('/api/cams/sign', { cache: 'no-store' });
      if (r.ok) {
        const s = await r.json();
        const t = text(s);
        if (!sign) build();
        sign.hidden = !t;
        sign.textContent = t || '';
        sign.classList.toggle('rec', !!(s && s.recording));
      }
    } catch (e) { /* the box is restarting: keep what's shown */ }
  }
  poll();
  setInterval(poll, 15000);
  return { text };
})();
if (typeof module !== 'undefined') module.exports = CamSign;
