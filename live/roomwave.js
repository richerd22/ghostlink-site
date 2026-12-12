'use strict';
/*
 * WHAT THE ROOM HEARS (DECISIONS #197; core/RoomWave.java, GET /api/roomwave). A waveform of SOUND IN, the last minute,
 * newest at the right edge ("NOW"). Past only: the box can't hear ahead, so nothing here is drawn ahead of now.
 * Colours like the players' RGB waveforms: red = low (kick, bass), green = mid, blue = high. White lines = drops THE
 * EAR heard, amber = MARK DROP taps.
 *   - Shown on DECKS by itself when the set has no decks (BY EAR, LAPTOP SET, VINYL SET, CONTROLLER SET): the deck
 *     area is empty then, so the corner window has room.
 *   - On a decks night only if this phone turned it on (DECKS → LAYOUT → ROOM WAVE), and never in a short window
 *     (the corner window beside Resolume stays the decks).
 * Optional: without this file nothing changes. Draws only when new columns arrive (twice a second).
 */
const RoomWaveUi = (() => {
  const SHOW_S = 60, KEEP = 1800;
  const NODECKS = ['byear', 'laptop', 'vinyl', 'controller']; // not mixed: its decks need the room
  /** One column's colour and height from its 4 bytes (all, low, mid, high). Pure. */
  function col(all, lo, mi, hi) {
    const m = Math.max(lo, mi, hi, 1), k = 0.45 + 0.55 * all / 255;
    return { h: all / 255, r: Math.round(lo / m * 255 * k), g: Math.round(mi / m * 255 * k), b: Math.round(hi / m * 255 * k) };
  }
  /** Show it? kind = status.setKind.kind; on = this phone's switch; short = a corner-sized window. Pure. */
  function wanted(kind, on, short, fresh) {
    if (!fresh) return false;
    if (NODECKS.includes(kind)) return true;
    return !!on && !short;
  }
  if (typeof document === 'undefined') return { col, wanted, SHOW_S };

  const $ = id => document.getElementById(id);
  const st = document.createElement('style');
  st.textContent = `
    .room-wave { position: relative; border: 1px solid var(--line, #333); margin: 0 0 10px; height: 120px; }
    .room-wave[hidden] { display: none; }
    .room-wave canvas { display: block; width: 100%; height: 100%; }
    .room-wave small { position: absolute; top: 4px; left: 8px; color: var(--grey, #9a9a9a); font-size: 11px; letter-spacing: .1em; pointer-events: none; background: rgba(0, 0, 0, .7); padding: 0 4px; z-index: 1; }
    .room-wave .rw-now { left: auto; right: 8px; }
    @media (max-height: 460px) { .room-wave { height: 72px; margin: 0 0 4px; } .room-wave small { font-size: 10px; top: 2px; } }
  `;
  document.head.append(st);

  const box = document.createElement('div'); box.className = 'room-wave'; box.id = 'roomWave'; box.hidden = true;
  const cv = document.createElement('canvas');
  const lbl = document.createElement('small'); lbl.textContent = 'WHAT THE ROOM HEARS · LAST MINUTE';
  const nowL = document.createElement('small'); nowL.className = 'rw-now'; nowL.textContent = 'NOW';
  box.append(cv, lbl, nowL);
  const stack = $('stack');
  if (stack) stack.before(box); else { const d = $('decks'); if (d) d.append(box); }

  let on = false; try { on = localStorage.getItem('roomwave') === 'on'; } catch (e) {}
  // DECKS → LAYOUT: one switch for this phone
  const gh = document.querySelector('#layoutPanel [data-roam]');
  const sw = document.createElement('button'); sw.type = 'button'; sw.id = 'roomWaveBtn';
  const swText = () => { sw.textContent = 'ROOM WAVE: ' + (on ? 'ON' : 'OFF'); sw.classList.toggle('on', on); };
  sw.title = 'What the sound card hears, the last minute, above the decks (this phone; never in a small window)';
  sw.addEventListener('click', () => { on = !on; try { localStorage.setItem('roomwave', on ? 'on' : 'off'); } catch (e) {} swText(); tick(); });
  swText();
  if (gh && gh.parentNode) gh.parentNode.append(sw);

  const ring = new Uint8Array(KEEP * 4);
  let seq = -1, n = 0, at = 0, got = 0, marks = [], busy = false, drawnSig = '';
  function add(bytes) {
    const c = bytes.length / 4;
    for (let i = 0; i < c; i++) { ring.set(bytes.subarray(i * 4, i * 4 + 4), (n % KEEP) * 4); n++; }
  }
  async function tick() {
    const d = $('decks'), s = typeof S !== 'undefined' ? S.status : null, sk = s && s.setKind;
    const short = matchMedia('(max-height: 460px)').matches;
    const fresh = got && Date.now() - got < 5000 && at;
    const want = wanted(sk && sk.kind, on, short, true);
    if (!d || d.hidden || document.hidden || !want || document.body.classList.contains('remote')) { if (!box.hidden) box.hidden = true; return; }
    if (busy) return;
    busy = true;
    try {
      const r = await fetch('/api/roomwave' + (seq >= 0 ? '?after=' + seq : ''), { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j.seq < seq) { n = 0; seq = -1; } // the box restarted
        const raw = atob(j.cols || ''), b = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
        add(b);
        if (b.length || j.at !== at) got = Date.now();
        seq = j.seq; at = j.at || 0; marks = j.marks || [];
      }
    } catch (e) { /* keep the last picture */ }
    busy = false;
    const live = !!at && Date.now() - got < 5000;
    box.hidden = !wanted(sk && sk.kind, on, short, live || fresh);
    if (!box.hidden) draw();
  }
  function draw() {
    const W = Math.max(1, Math.round(cv.clientWidth * devicePixelRatio)), H = Math.max(1, Math.round(cv.clientHeight * devicePixelRatio));
    const sig = n + '|' + W + '|' + H + '|' + marks.length;
    if (sig === drawnSig) return;
    drawnSig = sig;
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    const cols = Math.min(n, SHOW_S * 20), per = SHOW_S * 20 / W, mid = H / 2;
    for (let x = W - 1; x >= 0; x--) {
      const c1 = Math.floor((W - 1 - x) * per), c2 = Math.max(c1 + 1, Math.floor((W - x) * per));
      if (c1 >= cols) break;
      let a = 0, lo = 0, mi = 0, hi = 0, k = 0;
      for (let c = c1; c < c2 && c < cols; c++) {
        const i = ((n - 1 - c) % KEEP + KEEP) % KEEP * 4;
        if (ring[i] > a) a = ring[i];
        lo += ring[i + 1]; mi += ring[i + 2]; hi += ring[i + 3]; k++;
      }
      if (!k || a < 4) continue;
      const v = col(a, lo / k, mi / k, hi / k), h = Math.max(1, v.h * (mid - 2));
      g.fillStyle = `rgb(${v.r},${v.g},${v.b})`;
      g.fillRect(x, mid - h, 1, h * 2);
    }
    // marks: where they fell in the last minute (the newest column is "NOW" at the right edge)
    for (const m of marks) {
      const ago = (at - m.at) / 1000;
      if (ago < 0 || ago > SHOW_S) continue;
      const x = Math.round(W - 1 - ago * 20 / per);
      g.fillStyle = m.k === 'tap' ? '#ffb000' : '#ffffff';
      g.fillRect(x - devicePixelRatio, 0, 2 * devicePixelRatio, H);
    }
  }
  setInterval(tick, 500);
  addEventListener('resize', () => { drawnSig = ''; });
  return { col, wanted };
})();
if (typeof module !== 'undefined') module.exports = RoomWaveUi;
