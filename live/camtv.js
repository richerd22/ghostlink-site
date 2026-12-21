'use strict';
// #256 BOOTH CAM ON THE TV: a camera's newest still (a new one every 1-2 s; stills, not video) in the bottom-right corner
// of the room's screens (NOW PLAYING, NEXT UP) when the owner picked CORNER, or filling boothcam.html (the BOOTH CAM
// screen) when it's on at all. Reads the open GET /api/cams/tv ({show, mode, secs}) every 10 s; the box only says show
// while the CAMERAS ON sign shows and CAMERAS isn't hidden. ?boothcam=0 leaves one screen out. Own file, no words from
// the network on the page; if it is missing or throws, the screens are as before.
const CamTv = (() => {
  /** Where the picture goes: 'none', 'corner' (TV screens, CORNER picked) or 'full' (the BOOTH CAM screen). Pure. */
  function place(j, own) {
    if (!j || !j.show) return 'none';
    if (own) return 'full';
    return j.mode === 'corner' ? 'corner' : 'none';
  }
  /** How often the still changes (ms): 1 or 2 s, never faster. Pure. */
  function every(j) { return (j && j.secs === 1 ? 1 : 2) * 1000; }

  if (typeof document === 'undefined' || typeof location === 'undefined') return { place, every };
  const q = new URLSearchParams(location.search);
  if (/^(0|off|no|false)$/i.test(q.get('boothcam') || '')) return { place, every };
  const own = /boothcam\.html$/.test(location.pathname);

  let box, img, timer = 0, cfg = null, where = 'none';
  function build() {
    const st = document.createElement('style');
    st.textContent = `
      #glBoothCam { position: fixed; z-index: 2147482700; background: #000; pointer-events: none; }
      #glBoothCam[hidden] { display: none; }
      #glBoothCam.corner { right: 1.5vw; bottom: 1.5vh; width: min(26vw, 480px); aspect-ratio: 16 / 9; border: 1px solid rgba(255,255,255,.5); }
      #glBoothCam.full { inset: 0; }
      #glBoothCam img { width: 100%; height: 100%; object-fit: contain; display: block; }`;
    document.head.appendChild(st);
    box = document.createElement('div');
    box.id = 'glBoothCam';
    box.hidden = true;
    img = document.createElement('img');
    img.alt = 'Booth camera';
    box.append(img);
    document.body.appendChild(box);
  }
  function refresh() {
    const n = new Image();
    n.onload = () => { img.src = n.src; box.hidden = false; };
    n.onerror = () => { if (own) box.hidden = true; };
    n.src = '/api/cams/tv/still?t=' + Date.now();
  }
  function apply() {
    const w = place(cfg, own);
    if (!box) build();
    clearInterval(timer);
    where = w;
    box.className = w === 'none' ? '' : w;
    if (w === 'none') { box.hidden = true; document.documentElement.removeAttribute('data-boothcam'); return; }
    document.documentElement.setAttribute('data-boothcam', w);
    refresh();
    timer = setInterval(() => { if (!document.hidden) refresh(); }, every(cfg));
  }
  async function poll() {
    try {
      const r = await fetch('/api/cams/tv', { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        const changed = !cfg || place(j, own) !== where || every(j) !== every(cfg);
        cfg = j;
        if (changed) apply();
      }
    } catch (e) { /* the box is restarting: keep what's shown */ }
  }
  poll();
  setInterval(poll, 10000);
  return { place, every, state: () => where };
})();
if (typeof module !== 'undefined') module.exports = CamTv;
