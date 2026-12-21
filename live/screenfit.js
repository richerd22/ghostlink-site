'use strict';
/*
 * SCREENS EVERYWHERE (DECISIONS #246; docs/ideas/screens-everywhere.md): every house screen ready for any display, a
 * smart TV, a stick, an LED wall's processor, a projector, OBS, a capture card into Resolume. Loaded in the <head> of
 * each screen page (tv, sing, crewtv, stage, crowd, party, onair, studio, #249 slides, counter) and by screen.html. Only the screen's own
 * link changes anything (nothing is saved; nothing set = the page exactly as before):
 *
 *   ?tv=1       clean: no buttons, links or hints, no pointer (the screen is for looking at)
 *   ?black=1    true black behind everything (an LED wall shows black as off: no glow)
 *   ?hc=1       high contrast: white on black, the grey words lighter (a projector in a lit room)
 *   ?safe=5     keep everything 5 % in from each edge (TVs and projectors that cut the edges off); 0-15
 *   ?w=&h=      exactly that many pixels of the picture (an LED wall's size inside a 1920x1080 signal), at the top left,
 *   &x=&y=      or moved this far in; the rest black
 *   ?rotate=90  a screen on its side (180, 270): every screen (stage clock and NEXT UP turn themselves, as before)
 *
 * safe / w+h / rotate need a box around the page: the page reloads itself inside screen.html (a black page holding it
 * at that size, a frame, same box). Inside, the page's vh / vmin are the box's, so every screen fits as it would on a
 * display of that size. Also here: layouts for very wide (32:9) and very tall (9:16) displays, only at those shapes.
 * Text nodes only; no fetch; if this file is missing or throws, every screen is exactly as before.
 */
const ScreenFit = (() => {
  // The screens, for SEND TO A SCREEN and the Mac app's SCREEN OUT (the same list there, in Swift).
  const SCREENS = [
    ['tv', 'tv.html', 'NOW PLAYING'],
    ['karaoke', 'sing.html', 'KARAOKE'],
    ['crew', 'crewtv.html', 'CREW SCREEN'],
    ['stage', 'stage.html', 'STAGE CLOCK'],
    ['nextup', 'crowd.html', 'NEXT UP'],
    ['party', 'party.html', 'LISTENING PARTY'],
    ['onair', 'onair.html', 'ON AIR'],
    ['studio', 'studio.html', 'STUDIO'],
    ['comingup', 'comingup.html', 'COMING UP'],
    ['vis', 'tv.html?vis=1', 'VISUALIZER'],
    ['house', 'slides.html', 'HOUSE SCREEN'],
    ['counter', 'counter.html', 'COUNTER CARD'],
    ['boothcam', 'boothcam.html', 'BOOTH CAM'],
    ['framing', 'camwall.html', 'FRAMING CHECK'],
    ['myscreen', 'myscreen.html', 'MY SCREEN'], // #260 the tiles that matter tonight
  ];
  const OWN_ROTATE = ['stage.html', 'crowd.html']; // these turn themselves (#128): no box needed for rotate alone
  const FRAME_KEYS = ['safe', 'w', 'h', 'x', 'y'];
  const int = (v, lo, hi) => { const n = /^\d{1,5}$/.test(v || '') ? +v : NaN; return n >= lo && n <= hi ? n : 0; };

  /** The screen's link, read: every value checked, anything odd is "not set". q = location.search. Pure. */
  function parse(q) {
    const p = new URLSearchParams(q || '');
    const on = k => p.has(k) && !/^(0|off|no|false)$/i.test(p.get(k) || '');
    const o = { tv: on('tv'), black: on('black'), hc: on('hc'), safe: int(p.get('safe'), 0, 15),
      w: int(p.get('w'), 16, 16384), h: int(p.get('h'), 16, 16384), x: int(p.get('x'), 0, 16384), y: int(p.get('y'), 0, 16384),
      rotate: /^(90|180|270)$/.test(p.get('rotate') || '') ? +p.get('rotate') : 0 };
    if (!o.w || !o.h) { o.w = 0; o.h = 0; o.x = 0; o.y = 0; }
    return o;
  }

  const fileOf = path => String(path || '').split('/').pop() || 'index.html';

  /** Does this screen need screen.html around it? Pure. */
  const needsFrame = (o, file) => o.safe > 0 || o.w > 0 || (o.rotate > 0 && !OWN_ROTATE.includes(file));

  /** A page screen.html may hold: one of this box's own pages by name, never screen.html itself. Pure. */
  const okPage = f => /^[a-z]{2,20}\.html$/.test(f || '') && f !== 'screen.html';

  /** screen.html's address for a page and its link (the page's own settings ride along). Pure. */
  function frameUrl(file, q) {
    const p = new URLSearchParams(q || '');
    p.delete('page');
    const rest = p.toString();
    return '/screen.html?page=' + encodeURIComponent(file) + (rest ? '&' + rest : '');
  }

  /** The page's address inside screen.html: its own settings, without the box's (no loop back out). Pure. */
  function innerUrl(file, q) {
    const p = new URLSearchParams(q || '');
    p.delete('page');
    for (const k of FRAME_KEYS) p.delete(k);
    if (!OWN_ROTATE.includes(file)) p.delete('rotate');
    p.set('framed', '1');
    return '/' + file + '?' + p.toString();
  }

  /**
   * Where the frame goes in a W x H window (CSS px), dpr = device pixels per CSS px (w / h / x / y are the signal's
   * pixels). Returns {left, top, width, height} of the box and {fw, fh, transform} of the frame inside it. Pure.
   */
  function place(o, W, H, dpr, file) {
    const d = dpr > 0 ? dpr : 1;
    let left = 0, top = 0, width = W, height = H;
    if (o.w && o.h) { left = o.x / d; top = o.y / d; width = o.w / d; height = o.h / d; }
    if (o.safe) { const mx = width * o.safe / 100, my = height * o.safe / 100; left += mx; top += my; width -= 2 * mx; height -= 2 * my; }
    const r = OWN_ROTATE.includes(file) ? 0 : o.rotate;
    const side = r === 90 || r === 270;
    const fw = side ? height : width, fh = side ? width : height;
    const transform = r === 90 ? `translateX(${width}px) rotate(90deg)` : r === 270 ? `translateY(${height}px) rotate(270deg)`
      : r === 180 ? `rotate(180deg)` : '';
    const rd = v => Math.round(v * 100) / 100;
    return { left: rd(left), top: rd(top), width: rd(width), height: rd(height), fw: rd(fw), fh: rd(fh), transform };
  }

  // ---- the looks: attributes on <html>, one stylesheet ----
  const CSS = [
    // ?tv=1: nothing to press on a screen nobody touches
    'html[data-sf-tv] :is(a[href], button, input, select, textarea, label) { visibility: hidden !important; }',
    'html[data-sf-tv], html[data-sf-tv] * { cursor: none !important; }',
    // ?black=1: true black (LED walls); the colours that mean something (ON AIR red, amber, the cover) stay
    'html[data-sf-black] { --bg: #000 !important; }',
    'html[data-sf-black], html[data-sf-black] body, html[data-sf-black] :is(.wrap, .pt, .oa:not(.live), .st, .stage, .wave, .art, .qrc, .crew-call:not(.go)) { background-color: #000 !important; }',
    // ?hc=1: white on black, the second words lighter, lines white
    'html[data-sf-hc] { --bg: #000 !important; --fg: #fff !important; --grey: #d8d8d8 !important; --dim: #d8d8d8 !important; --line: #8a8a8a !important; }',
    'html[data-sf-hc], html[data-sf-hc] body { background-color: #000 !important; color: #fff !important; }',
    'html[data-sf-hc] :is(.pt-top, .pt-words small, .pt-dj, .pt-line div, .pt-line div i, .pt-empty small, .oa-top, .oa small, .after div i) { color: #d8d8d8 !important; }',
    'html[data-sf-hc] * { text-shadow: none !important; }',
    // ---- very wide displays (32:9: an LED strip, two TVs side by side): every screen already sizes from the
    //      height and was checked there (Dec 17); nothing to change ----
    // ---- very tall displays (9:16: a portrait TV, a column of LED): one column, sized from the width ----
    '@media (max-aspect-ratio: 4/5) {',
    ' html[data-sf-page="sing"] .wrap { gap: 2vh; }',
    ' html[data-sf-page="sing"] .wrap.qr { padding-right: 5vw; padding-bottom: calc(4vh + 30vw + 11vh); }',
    ' html[data-sf-page="sing"] .now .who { font-size: max(10px, 9vw); line-height: 1.05; white-space: normal; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }',
    ' html[data-sf-page="sing"] .now .song { font-size: max(10px, 5vw); line-height: 1.15; }',
    ' html[data-sf-page="sing"] .now small { font-size: max(10px, 2.2vh); }',
    ' html[data-sf-page="sing"] .now .artist { font-size: max(10px, 4vw); }',
    ' html[data-sf-page="sing"] .next .up { font-size: max(10px, 5.5vw); }',
    ' html[data-sf-page="sing"] .next .up span { display: none; }',
    ' html[data-sf-page="sing"] .after { grid-template-columns: minmax(0, 1fr); gap: .8vh; }',
    ' html[data-sf-page="sing"] .after div { font-size: max(10px, 3.6vw); }',
    ' html[data-sf-page="sing"] .qrc { left: 50%; right: auto; bottom: 4vh; transform: translateX(-50%); padding: 1.6vh; gap: 1vh; }',
    ' html[data-sf-page="sing"] .qrc img { width: 30vw; height: 30vw; }',
    ' html[data-sf-page="sing"] .qrc b { font-size: max(10px, 3.4vw); white-space: nowrap; }',
    ' html[data-sf-page="sing"] .qrc small { font-size: max(10px, 2.2vw); white-space: nowrap; }',
    // NOW PLAYING: the ASK THE DJ / KARAOKE card goes under everything, not beside it (a column there is too narrow)
    ' html[data-sf-page="tv"] body.rq-card .tv { padding-right: 4vw; padding-bottom: calc(4vh + 24vw + 10vh); }',
    ' html[data-sf-page="tv"] .art { width: min(60vw, 15vh); height: min(60vw, 15vh); }',
    ' html[data-sf-page="tv"] .wave { height: 9vh; }',
    ' html[data-sf-page="tv"] .tv { gap: 2vh; }',
    ' html[data-sf-page="tv"] .foot { font-size: max(10px, min(3vh, 3.4vw)); }',
    ' html[data-sf-page="tv"] .plan { font-size: max(10px, min(2.6vh, 3vw)); }',
    ' html[data-sf-page="tv"] .rq-tv img { width: 24vw; height: 24vw; }',
    ' html[data-sf-page="tv"] .rq-tv { left: 50%; right: auto; transform: translateX(-50%); bottom: 3vh; }',
    '}',
  ].join('\n');

  if (typeof document === 'undefined') return { SCREENS, OWN_ROTATE, parse, needsFrame, okPage, frameUrl, innerUrl, place, fileOf, CSS };

  const root = document.documentElement;
  const file = fileOf(location.pathname);
  const o = parse(location.search);
  const top = (() => { try { return window.top === window; } catch (e) { return false; } })();

  // The box around the page (screen.html) when this link asks for one; inside it, never again.
  if (file !== 'screen.html' && top && needsFrame(o, file) && okPage(file)) {
    location.replace(frameUrl(file, location.search));
  }

  root.dataset.sfPage = file.replace(/\.html$/, '');
  if (o.tv) root.dataset.sfTv = '';
  if (o.black) root.dataset.sfBlack = '';
  if (o.hc) root.dataset.sfHc = '';
  const st = document.createElement('style');
  st.id = 'screenFit';
  st.textContent = CSS;
  (document.head || root).appendChild(st);

  // ?tv=1: keep the display awake where the browser allows it (a secure page only: on most TVs the TV's own
  // screen-saver setting decides; the help page says where).
  let lock = null;
  const awake = () => { if (!o.tv || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(l => { lock = l; }).catch(() => {}); };
  if (o.tv) { awake(); document.addEventListener('visibilitychange', awake); }

  /** screen.html: put the page in its box, again whenever the window changes size. */
  function frame() {
    const p = new URLSearchParams(location.search);
    const page = p.get('page') || 'tv.html';
    const f = document.getElementById('sfFrame');
    if (!f) return;
    if (!okPage(page)) { document.body.textContent = ''; return; }
    root.dataset.sfInner = page.replace(/\.html$/, '');
    const lay = () => {
      const b = place(o, innerWidth, innerHeight, window.devicePixelRatio || 1, page);
      const box = f.parentElement;
      Object.assign(box.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
      Object.assign(f.style, { width: b.fw + 'px', height: b.fh + 'px', transform: b.transform, transformOrigin: '0 0' });
    };
    lay();
    addEventListener('resize', lay);
    f.src = innerUrl(page, location.search);
    // a tap anywhere (inside the frame too): full screen, as each screen does on its own
    const full = () => { root.requestFullscreen && !document.fullscreenElement && root.requestFullscreen().catch(() => {}); awake(); };
    document.addEventListener('click', full);
    f.addEventListener('load', () => { try { f.contentWindow.document.addEventListener('click', full); } catch (e) { /* not ours */ } });
  }

  return { SCREENS, OWN_ROTATE, parse, needsFrame, okPage, frameUrl, innerUrl, place, fileOf, frame, opts: o };
})();
if (typeof module !== 'undefined') module.exports = ScreenFit;
