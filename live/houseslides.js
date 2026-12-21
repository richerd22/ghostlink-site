'use strict';
/*
 * HOUSE SCREEN (DECISIONS #249): the venue's own slides on a TV page while nothing plays (before doors, between sets),
 * faded out when the music starts; with the owner's CORNER STRIP they keep going small in a corner instead. Loaded at
 * the end of tv.html, crowd.html and party.html, and by the two HOUSE SCREEN pages (slides.html: the slides all the
 * time; counter.html: the COUNTER CARD with the slides in the quiet).
 *
 *   ?slides=0   this screen never shows the slides
 *
 * Polls /api/slides/now every 3 s (the list only travels when it changed). On NOW PLAYING the deck itself (Live) says
 * when music starts, so the slides go the moment a deck plays. Pictures by address only, words as text nodes.
 * Without this file (or with HOUSE SCREEN off) every screen is exactly as before.
 */
const HouseSlides = (() => {
  const POLL = 3000, FADE = 1200;

  /** What to draw: 'full', 'strip' or 'none'. j = /api/slides/now; music = a deck on this page plays; always = slides.html; noStrip = counter.html. Pure. */
  function view(j, music, always, noStrip) {
    if (!j || !j.on) return 'none';
    const any = j.n > 0;
    if (!any) return 'none';
    if (always) return 'full';
    if (j.show && (j.state === 'doors' || !music)) return 'full'; // before doors: even while a soundcheck plays
    if (!noStrip && j.corner && (j.state === 'music' || j.state === 'doors' || music)) return 'strip';
    return 'none';
  }

  /** The TONIGHT slide's lines: [{k, a, b, now}] (k: head | doors | slot | off). Pure. */
  function tonightLines(t) {
    if (!t) return [];
    const out = [{ k: 'head', a: 'TONIGHT' }];
    if (t.doors) out.push({ k: 'doors', a: 'DOORS', b: t.doors });
    for (const s of t.lineup || []) out.push({ k: 'slot', a: s.at, b: s.dj, now: !!s.now });
    if (t.off) out.push({ k: 'off', a: 'MUSIC OFF', b: t.off });
    return out;
  }

  /** The loop: the pictures, then TONIGHT (when there is one). Pure. */
  function loop(j) {
    const l = (j.slides || []).map(s => ({ kind: s.cam ? 'cam' : 'pic', id: s.id, src: s.src, secs: s.secs })); // #256 cam: the booth cam's newest still
    if (j.tonight) l.push({ kind: 'tonight', id: 'tonight', t: j.tonight, secs: j.secs || 8 });
    return l;
  }

  if (typeof document === 'undefined') return { view, tonightLines, loop };

  const q = new URLSearchParams(location.search);
  const page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  if (/^(0|off|no|false)$/i.test(q.get('slides') || '')) return { view, tonightLines, loop };
  const always = page === 'slides';
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const st = document.createElement('style');
  st.textContent = [
    '#hsSlides { position: fixed; inset: 0; z-index: 4; background: #000; opacity: 0; pointer-events: none; overflow: hidden; }',
    '#hsSlides.on { opacity: 1; }',
    '#hsSlides.strip { inset: auto 2vw 2vh auto; width: min(16vw, 28vh); height: min(9vw, 15.75vh); border: 2px solid #fff; }',
    // the strip's corner stays clear: the page's bottom line wraps before it (NOW PLAYING's plan, NEXT UP, the party's list)
    'html[data-hs-strip] :is(.tv .plan, .stage .foot, .pt-line) { padding-right: calc(min(16vw, 28vh) + 3vw); box-sizing: border-box; }',
    '#hsSlides > div { position: absolute; inset: 0; opacity: 0; display: grid; place-items: center; overflow: hidden; }',
    '#hsSlides > div.on { opacity: 1; }',
    '#hsSlides img { width: 100%; height: 100%; object-fit: contain; display: block; }',
    '#hsSlides .hs-t { box-sizing: border-box; width: 100%; height: 100%; padding: 6% 8%; display: grid; grid-template-columns: max-content minmax(0, max-content);'
      + ' align-content: center; justify-content: center; column-gap: 1.4em; row-gap: .45em; text-align: left; color: #fff;'
      + ' font-family: "JetBrains Mono", ui-monospace, monospace; font-weight: 600; font-variant-numeric: tabular-nums; overflow: hidden; }',
    '#hsSlides .hs-head { grid-column: 1 / -1; font-size: 2.1em; letter-spacing: .14em; margin-bottom: .3em; }',
    '#hsSlides .hs-row { display: contents; }',
    '#hsSlides .hs-row b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }',
    '#hsSlides .hs-row span { color: #9a9a9a; font-weight: 400; letter-spacing: .06em; white-space: nowrap; }',
    '#hsSlides .hs-row.now b, #hsSlides .hs-row.now span { color: #ffb000; }',
    '#hsSlides .hs-row.dim span, #hsSlides .hs-row.dim b { color: #9a9a9a; font-weight: 400; }',
  ].join('\n') + (reduce ? '' : '\n#hsSlides, #hsSlides > div { transition: opacity ' + FADE + 'ms ease; }');
  (document.head || document.documentElement).appendChild(st);

  const box = document.createElement('div');
  box.id = 'hsSlides';
  box.setAttribute('aria-hidden', 'true');
  box.hidden = true;
  const layers = [document.createElement('div'), document.createElement('div')];
  box.append(...layers);
  const mount = () => document.body.appendChild(box);
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  let j = null, items = [], at = -1, cur = 0, timer = 0, mode = 'none', hideT = 0;

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function tonightCard(t) {
    const c = el('div', 'hs-t');
    for (const r of tonightLines(t)) {
      if (r.k === 'head') { c.append(el('div', 'hs-head', r.a)); continue; }
      const row = el('div', 'hs-row' + (r.now ? ' now' : r.k !== 'slot' ? ' dim' : ''));
      row.append(el('span', null, r.now ? r.a + ' NOW' : r.a), el('b', null, r.b || ''));
      c.append(row);
    }
    return c;
  }

  /** Font size of the TONIGHT card from the box it is drawn in (full screen or the strip). */
  function fit(card) {
    const h = box.clientHeight || innerHeight, w = box.clientWidth || innerWidth;
    const rows = card.childElementCount + 1.5;
    card.style.fontSize = Math.max(6, Math.min(h / (rows * 1.6), w / 30)) + 'px';
  }

  let camTimer = 0;
  async function show(it) {
    const next = layers[1 - cur];
    let node;
    clearInterval(camTimer);
    if (it.kind === 'pic' || it.kind === 'cam') {
      node = new Image();
      node.alt = '';
      node.src = it.kind === 'cam' ? it.src + '?t=' + Date.now() : it.src;
      try { await node.decode(); } catch (e) { return false; } // a picture that won't draw is skipped (a camera with no still too)
      if (it.kind === 'cam') camTimer = setInterval(() => { const n = new Image(); n.onload = () => { node.src = n.src; }; n.src = it.src + '?t=' + Date.now(); }, 2000);
    } else node = tonightCard(it.t);
    next.replaceChildren(node);
    if (it.kind === 'tonight') fit(node);
    next.classList.add('on');
    layers[cur].classList.remove('on');
    cur = 1 - cur;
    return true;
  }

  async function step() {
    clearTimeout(timer);
    if (mode === 'none' || !items.length) return;
    for (let k = 0; k < items.length; k++) {
      at = (at + 1) % items.length;
      if (await show(items[at])) break;
    }
    const it = items[at] || {};
    timer = setTimeout(step, Math.max(3, it.secs || 8) * 1000);
  }

  function setMode(m) {
    if (m === mode) return;
    const was = mode;
    mode = m;
    clearTimeout(hideT);
    if (m === 'none') {
      box.classList.remove('on');
      hideT = setTimeout(() => { if (mode === 'none') { box.hidden = true; clearTimeout(timer); } }, reduce ? 0 : FADE);
      return;
    }
    box.classList.toggle('strip', m === 'strip');
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('on'));
    if (was === 'none') { at = -1; step(); } else { const t = layers[cur].firstChild; if (t && t.className === 'hs-t') fit(t); }
  }

  function music() {
    try { return typeof Live !== 'undefined' && !!(Live.focus && Live.focus()); } catch (e) { return false; }
  }

  function apply() {
    const m = view(j, music(), always, page === 'counter'); // the COUNTER CARD has its own words where the strip would go
    setMode(m);
    document.documentElement.toggleAttribute('data-hs-slides', m === 'full');
    document.documentElement.toggleAttribute('data-hs-strip', m === 'strip');
  }

  async function poll() {
    try {
      const r = await fetch('/api/slides/now' + (j && j.rev ? '?rev=' + encodeURIComponent(j.rev) : ''), { cache: 'no-store' });
      if (r.ok) {
        const n = await r.json();
        if (n.same && j) j = Object.assign(j, { on: n.on, state: n.state, show: n.show, strip: n.strip, corner: n.corner, rev: n.rev });
        else {
          j = n;
          j.n = loop(n).length;
          const was = items.map(x => x.id + (x.src || '')).join('|');
          items = loop(n);
          if (items.map(x => x.id + (x.src || '')).join('|') !== was && mode !== 'none') { at = -1; step(); }
        }
      }
    } catch (e) { /* the box is restarting: keep what's on */ }
    apply();
  }
  poll();
  setInterval(poll, POLL);
  if (!always && typeof Live !== 'undefined') setInterval(() => { if (mode === 'full' && music()) apply(); }, 250); // a deck plays: the slides go now
  addEventListener('resize', () => { const t = layers[cur].firstChild; if (t && t.className === 'hs-t') fit(t); });
  return { view, tonightLines, loop, state: () => ({ mode, items: items.length }) };
})();
if (typeof module !== 'undefined') module.exports = HouseSlides;
