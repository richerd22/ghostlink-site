'use strict';
/*
 * SEND TO A SCREEN (DECISIONS #246; docs/ideas/screens-everywhere.md). STATUS → SCREENS: pick a GHOST LINK screen and
 * the kind of display (a TV, a stick, an LED wall, a projector, OBS, Resolume, a Mac's other screen), and get the
 * exact link (at the box's number address: most TVs can't find .local names), its QR, and three plain steps.
 * Nothing is saved, nothing is sent to the box: it only writes a link (screenfit.js reads it on the screen).
 * In GHOST LINK for Mac's window it also offers SHOW IT ON A SCREEN OF THIS MAC (the app's SCREEN OUT).
 * Text nodes only. Without this file the SCREENS buttons are as before.
 */
const SendScreen = (() => {
  // The same list as screenfit.js's SCREENS (sendscreen.test.js checks): id, page, name.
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
  const KINDS = [
    ['tv', 'SMART TV'],
    ['stick', 'TV STICK'],
    ['led', 'LED WALL'],
    ['projector', 'PROJECTOR'],
    ['obs', 'OBS'],
    ['vj', 'RESOLUME / VJ'],
    ['mac', 'A MAC\'S OTHER SCREEN'],
  ];
  const DEFAULT = { screen: 'karaoke', kind: 'tv', w: '', h: '', x: '', y: '', safe: '', hc: false, rotate: '' };
  const num = (v, lo, hi) => { const s = String(v == null ? '' : v).trim(); return /^\d{1,5}$/.test(s) && +s >= lo && +s <= hi ? +s : 0; };

  /** The best address for a screen: a number address first (TVs and sticks rarely find .local names). Pure. */
  function base(rows, here) {
    const l = (rows || []).filter(a => a && /^http:\/\/[a-z0-9.:\[\]-]+\/$/i.test(a.url || ''));
    const ip = l.find(a => /^http:\/\/\d{1,3}(\.\d{1,3}){3}(:\d+)?\/$/.test(a.url));
    const pick = ip || l[0];
    return (pick ? pick.url : String(here || '') + '/').replace(/\/+$/, '');
  }

  /** The link and the steps for one screen on one kind of display. o: DEFAULT's keys. Pure. */
  function build(o, root) {
    const s = SCREENS.find(x => x[0] === o.screen) || SCREENS[1];
    const k = KINDS.some(x => x[0] === o.kind) ? o.kind : 'tv';
    const [file, own] = s[1].split('?');
    const p = new URLSearchParams(own || '');
    const w = num(o.w, 16, 16384), h = num(o.h, 16, 16384), x = num(o.x, 0, 16384), y = num(o.y, 0, 16384);
    const safe = num(o.safe, 0, 15), rot = [90, 180, 270].includes(+o.rotate) ? +o.rotate : 0;
    p.set('tv', '1');
    if (k === 'led') p.set('black', '1');
    if (k === 'led' && w && h) { p.set('w', w); p.set('h', h); if (x) p.set('x', x); if (y) p.set('y', y); }
    if ((k === 'tv' || k === 'stick' || k === 'projector') && safe) p.set('safe', safe);
    if (k === 'projector' && !o.safe && o.safe !== 0 && o.safe !== '0') p.set('safe', 5); // projectors cut the edges: 5 % unless told
    if (o.hc) p.set('hc', '1');
    if (rot && k !== 'obs' && k !== 'vj') p.set('rotate', rot);
    const url = root + '/' + file + '?' + p.toString();
    const size = w && h ? w + ' x ' + h : '1920 x 1080';
    const steps = {
      tv: ['On the TV, open its web browser (Samsung: Internet, LG: Web Browser, Android TV: a browser app).',
        'Type the address below (the numbers, exactly), or scan the QR with a phone and send it to the TV.',
        'Press OK on the screen once to fill it. Turn the TV\'s screen saver off in its settings for a long night.'],
      stick: ['Plug the stick into the TV and join the same Wi-Fi as the box (or the box\'s own Wi-Fi).',
        'Open a web browser on the stick (Fire TV: Silk; Google TV: install one) and type the address below.',
        'Press OK once to fill the screen. For a screen that comes back after a power cut, a kiosk browser app can open this address at start.'],
      led: ['Feed the wall\'s processor a picture: a Mac (GHOST LINK for Mac, SCREEN OUT), a TV stick or any computer on HDMI.',
        'Type the wall\'s size in pixels above: the screen is drawn at exactly that size at the top left (X / Y move it), black everywhere else.',
        'Open the address below full screen on that output. Black is off on LEDs: nothing glows around the words.'],
      projector: ['Plug a laptop, a stick or a Mac into the projector and open the address below.',
        'Everything stays 5% in from the edges (projectors cut them off); change MARGIN if the edges still go.',
        'In a lit room, tick HIGH CONTRAST. Press OK or click once to fill the screen.'],
      obs: ['In OBS: Sources, +, Browser. Paste the address below.',
        'Width and height: ' + size + '. Clear the Custom CSS box (it makes the background see-through).',
        'For words over your video use STREAM OVERLAY or WHAT\'S ON instead: they are made see-through.'],
      vj: ['Words only: LIGHTS FEED → RESOLUME sends the DJ name, the track and the singer into Resolume\'s text clips.',
        'The whole screen: OBS (Browser source, this address, ' + size + ') with its NDI plugin, then Resolume\'s NDI source. Or a capture card from any HDMI out.',
        'Resolume on the same Mac: GHOST LINK for Mac\'s SCREEN OUT onto a spare output, and a capture card back in.'],
      mac: ['Open GHOST LINK for Mac (the menu-bar ghost) with the other screen plugged in (HDMI, a projector, an LED processor).',
        'Ghost menu → SCREEN OUT…: pick this screen, the box, and the display. It fills that display: no edges, no menu bar, no pointer.',
        'ESC or STOP SCREEN OUT ends it. Without the app: open the address below in any browser on that screen, full screen.'],
    }[k];
    return { url, steps, name: s[2], kind: k };
  }

  if (typeof document === 'undefined') return { SCREENS, KINDS, DEFAULT, base, build };

  const host = document.getElementById('sendScreen');
  if (!host) return { SCREENS, KINDS, DEFAULT, base, build };
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const css = el('style');
  css.textContent = [
    '.ss { border: 1px solid var(--line); margin: 8px 0 12px; }',
    '.ss > summary { cursor: pointer; padding: 10px 12px; font-size: 12px; letter-spacing: .1em; font-weight: 600; list-style: none; }',
    '.ss > summary::-webkit-details-marker { display: none; }',
    '.ss > summary small { font-weight: 400; color: var(--grey); letter-spacing: .06em; margin-left: .6em; }',
    '.ss-body { display: grid; gap: 10px; padding: 0 12px 12px; min-width: 0; }',
    '.ss-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-width: 0; }',
    '.ss-row > span { flex: 0 0 100%; font-size: 11px; letter-spacing: .1em; color: var(--grey); }',
    '.ss-row button { padding: 6px 10px; font-size: 12px; }',
    '.ss-row button.on { background: var(--fg); color: var(--bg); }',
    '.ss-row input { width: 6.5em; }',
    '.ss-row label { font-size: 12px; letter-spacing: .06em; display: inline-flex; gap: 6px; align-items: center; }',
    '.ss-url { font-size: 13px; font-weight: 600; overflow-wrap: anywhere; border: 1px solid var(--line); padding: 8px 10px; }',
    '.ss-qr { width: 150px; height: 150px; background: #fff; padding: 6px; image-rendering: pixelated; }',
    '.ss-steps { margin: 0; padding-left: 1.4em; display: grid; gap: 6px; font-size: 13px; }',
    '.ss-note { font-size: 11px; color: var(--grey); }',
  ].join('\n');
  document.head.appendChild(css);

  const o = Object.assign({}, DEFAULT);
  let root = location.origin;
  fetch('/api/addresses', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
    .then(j => { if (j) { root = base(j.addresses, location.origin); render(); } }).catch(() => {});
  const mac = () => !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.gl);

  const d = el('details', 'ss');
  const sm = el('summary', null, 'SEND TO A SCREEN');
  sm.append(el('small', null, 'ANY TV, LED WALL, PROJECTOR, OBS, RESOLUME'));
  const body = el('div', 'ss-body');
  d.append(sm, body);
  host.append(d);
  d.addEventListener('toggle', () => { if (d.open) render(); });

  function pick(label, list, now, key) {
    const r = el('div', 'ss-row');
    r.append(el('span', null, label));
    for (const [id, name] of list) {
      const b = el('button', id === now ? 'on' : '', name);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(id === now));
      b.addEventListener('click', () => { o[key] = id; render(); });
      r.append(b);
    }
    return r;
  }
  function field(label, key, ph) {
    const l = el('label', null, label);
    const i = el('input');
    i.inputMode = 'numeric'; i.value = o[key]; i.placeholder = ph || ''; i.setAttribute('aria-label', label);
    i.addEventListener('change', () => { o[key] = i.value.trim(); render(); });
    l.append(i);
    return l;
  }
  function render() {
    if (!d.open) return;
    const b = build(o, root);
    body.textContent = '';
    body.append(pick('WHICH SCREEN', SCREENS.map(s => [s[0], s[2]]), o.screen, 'screen'));
    body.append(pick('ONTO WHAT', KINDS, b.kind, 'kind'));
    const opts = el('div', 'ss-row');
    if (b.kind === 'led') { opts.append(el('span', null, 'THE WALL\'S SIZE IN PIXELS (BLANK = THE WHOLE PICTURE)'), field('W', 'w', '1152'), field('H', 'h', '576'), field('X', 'x', '0'), field('Y', 'y', '0')); }
    if (b.kind === 'obs' || b.kind === 'vj') { opts.append(el('span', null, 'SIZE IN OBS (BLANK = 1920 X 1080)'), field('W', 'w', '1920'), field('H', 'h', '1080')); }
    if (b.kind === 'tv' || b.kind === 'stick' || b.kind === 'projector') opts.append(el('span', null, 'MARGIN FROM THE EDGES, % (TVS AND PROJECTORS THAT CUT THEM OFF)'), field('MARGIN', 'safe', b.kind === 'projector' ? '5' : '0'));
    if (b.kind !== 'obs' && b.kind !== 'vj') {
      const rl = el('label', null, 'ON ITS SIDE');
      const rs = el('select');
      for (const [v, n] of [['', 'NO'], ['90', 'TURN RIGHT'], ['270', 'TURN LEFT'], ['180', 'UPSIDE DOWN']]) { const op = el('option', null, n); op.value = v; rs.append(op); }
      rs.value = o.rotate; rs.addEventListener('change', () => { o.rotate = rs.value; render(); });
      rl.append(rs); opts.append(rl);
      const hl = el('label');
      const hc = el('input'); hc.type = 'checkbox'; hc.checked = !!o.hc; hc.style.width = 'auto';
      hc.addEventListener('change', () => { o.hc = hc.checked; render(); });
      hl.append(hc, document.createTextNode('HIGH CONTRAST'));
      opts.append(hl);
    }
    body.append(opts);
    const ol = el('ol', 'ss-steps');
    for (const t of b.steps) ol.append(el('li', null, t));
    body.append(ol);
    body.append(el('div', 'ss-url', b.url));
    const q = el('img', 'ss-qr'); q.alt = ''; q.src = '/api/qr.svg?text=' + encodeURIComponent(b.url);
    const btns = el('div', 'buttons');
    const copy = el('button', null, 'COPY LINK'); copy.type = 'button';
    copy.addEventListener('click', () => { try { navigator.clipboard.writeText(b.url).then(() => { copy.textContent = 'COPIED'; }, () => {}); } catch (e) {} });
    const open = el('a', 'btn', 'OPEN IT HERE'); open.href = b.url; open.target = '_blank'; open.rel = 'noopener';
    btns.append(copy, open);
    if (mac()) {
      const so = el('button', null, 'SHOW IT ON A SCREEN OF THIS MAC'); so.type = 'button';
      so.addEventListener('click', () => { try { window.webkit.messageHandlers.gl.postMessage({ screenOut: b.url, title: b.name }); } catch (e) {} });
      btns.append(so);
    }
    body.append(q, btns);
    body.append(el('div', 'ss-note', 'A PRIVATE box: make a SCREEN LINK first (STATUS → WHICH NETWORK) and open that on the screen. The screen must be on the box\'s Wi-Fi.'));
  }
  return { SCREENS, KINDS, DEFAULT, base, build, render };
})();
if (typeof module !== 'undefined') module.exports = SendScreen;
