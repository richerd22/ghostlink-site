'use strict';
/*
 * CAMERAS (DECISIONS #252): the card on STATUS. The switch RECORD CAMERAS WITH THE SET (owner), every camera the box
 * sees (USB, network, BoothCam, phones) with how it records (COPY / ENCODING 720p) and a still every few seconds,
 * where the video goes and the room left, ADD A NETWORK CAMERA, BoothCams found on the network, PHONE AS A CAMERA
 * (cam.html), the CAMERAS ON poster, and the owner's VIDEO ON THE BOX (download, delete). Text nodes only (a camera's
 * name can come from a device or a phone). Without this file the STATUS page is as before.
 * #256 CAMERA LIVE: each camera's ROLE and health (fps, dropped), GO LIVE WITH A CAMERA (the stream key is typed, never
 * shown back), BOOTH CAM ON THE TV, the CAMERA HUB's copy-paste links, the CAMERA WALL and BOOTH CAM buttons.
 */
const CamCard = (() => {
  /** "1.2 GB" / "640 MB". Pure. */
  function size(bytes) {
    if (bytes == null) return '';
    return bytes >= 1 << 30 ? (bytes / (1 << 30)).toFixed(1) + ' GB' : Math.round(bytes / (1 << 20)) + ' MB';
  }

  /** "1 H 20 MIN" / "45 MIN". Pure. */
  function mins(m) {
    if (m == null) return '';
    return m >= 60 ? Math.floor(m / 60) + ' H ' + (m % 60) + ' MIN' : m + ' MIN';
  }

  /** Where video goes and the room left, in words. Pure. */
  function storageLine(v) {
    const s = v && v.storage;
    if (!s) return '';
    const where = s.where === 'USB DRIVE' ? 'ON THE USB DRIVE' + (s.label ? ' "' + s.label + '"' : '') : 'ON THE CARD (AT MOST ' + s.cardGb + ' GB)';
    if (s.full) return where + ' · FULL: video won\'t record (the sound still does)';
    return where + ' · ' + size(s.room) + ' FREE' + (s.mins != null ? ' · ROOM FOR ABOUT ' + mins(s.mins) : '');
  }

  /** The line under the switch. Pure. */
  function stateLine(v) {
    if (!v) return '';
    if (v.hidden) return 'HIDDEN (HIDE WHAT I DON\'T USE)';
    const n = (v.cams || []).filter(c => c.kind !== 'phone').length;
    if (!v.on) return 'OFF · ' + (n ? n + (n === 1 ? ' CAMERA' : ' CAMERAS') + ' SEEN, NOT RECORDING' : 'no cameras recording');
    if (v.recording) return 'ON · RECORDING WITH THE SET';
    if (!n) return 'ON · no camera yet: plug one in, add a network camera, or use a phone';
    return 'ON · READY: records when a set recording starts';
  }

  /** One camera's line: "COPY · 1920x1080 · RECORDING 12 MIN". Pure. */
  function camLine(c, now) {
    const bits = [];
    if (c.mode) bits.push(c.mode);
    if (c.size) bits.push(c.size);
    if (c.state === 'RECORDING' && c.since != null) bits.push('RECORDING ' + Math.max(0, Math.floor((now - c.since) / 60000)) + ' MIN');
    else if (c.state) bits.push(c.state);
    if (c.live) bits.push('● LIVE');
    if (c.fps != null) bits.push(c.fps + ' FPS');
    if (c.dropped != null) bits.push(c.dropped + ' DROPPED');
    return bits.join(' · ');
  }

  /** #256 GO LIVE's line: "● LIVE · 12 MIN · 4.1 MBIT/S · 0 DROPPED · 0 RECONNECTS". Pure. */
  function liveLine(l, now) {
    if (!l) return '';
    if (!l.live) {
      if (l.state === 'STOPPED' && l.why) return 'STOPPED · ' + l.why;
      return l.keySet && l.server ? 'READY · GOES TO ' + l.server : 'NOT SET UP: paste the stream address and the stream key';
    }
    const bits = [l.state === 'LIVE' ? '● LIVE' : l.state];
    if (l.since != null) bits.push(Math.max(0, Math.floor((now - l.since) / 60000)) + ' MIN');
    if (l.kbps != null) bits.push((l.kbps / 1000).toFixed(1) + ' MBIT/S');
    if (l.dropped != null) bits.push(l.dropped + ' DROPPED');
    bits.push((l.reconnects || 0) + (l.reconnects === 1 ? ' RECONNECT' : ' RECONNECTS'));
    if (l.sound === 'SILENT') bits.push('NO SOUND IN: SILENT SOUND');
    if (l.why && l.state === 'RECONNECTING') bits.push(l.why);
    return bits.join(' · ');
  }

  /** #256 CAMERA HUB: a camera's link for OBS / VLC (the box's address, the camera, the link key). Pure. */
  function hubLink(origin, id, key) {
    return String(origin || '').replace(/\/+$/, '') + '/api/cams/hub/' + encodeURIComponent(id) + '?k=' + encodeURIComponent(key || '');
  }

  /** #256 the streaming sites' addresses (the owner can paste any rtmp:// or rtmps:// one). */
  const PRESETS = [['YOUTUBE', 'rtmp://a.rtmp.youtube.com/live2'], ['TWITCH', 'rtmp://live.twitch.tv/app']];

  const KIND = { usb: 'USB', net: 'NETWORK', boothcam: 'BOOTHCAM', phone: 'PHONE' };

  const pure = { size, mins, storageLine, stateLine, camLine, liveLine, hubLink, PRESETS };
  if (typeof document === 'undefined') return pure;
  const host = document.getElementById('camBox');
  if (!host) return pure;

  const st = document.createElement('style');
  st.textContent = `
    .cam-card .cam-line { font-weight: 700; margin: 6px 0; overflow-wrap: anywhere; }
    .cam-card .seg button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }
    .cam-card .cam-list { list-style: none; margin: 8px 0; padding: 0; display: grid; gap: 10px; }
    .cam-card .cam { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 10px; align-items: start; border-top: 1px solid var(--line, #333); padding-top: 8px; }
    .cam-card .cam .pic { width: 112px; height: 63px; background: #000; display: flex; align-items: center; justify-content: center; font-size: 10px; color: var(--grey); text-align: center; overflow: hidden; }
    .cam-card .cam .pic img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .cam-card .cam .nm { font-weight: 700; overflow-wrap: anywhere; }
    .cam-card .cam .md { font-size: 12px; overflow-wrap: anywhere; }
    .cam-card .cam .md.rec { color: #ff5a5a; }
    .cam-card .cam .nt { font-size: 12px; color: var(--grey); overflow-wrap: anywhere; }
    .cam-card .cam-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .cam-card .cam-add { display: grid; gap: 6px; margin: 8px 0; }
    .cam-card .cam-add input, .cam-card select { font: inherit; font-size: 13px; padding: 4px; max-width: 100%; box-sizing: border-box; min-width: 0; }
    .cam-card .cam-opts { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 12px; margin: 8px 0; }
    .cam-card .cam-opts label { display: grid; gap: 2px; color: var(--grey); }
    .cam-card .cam-files { list-style: none; margin: 6px 0; padding: 0; display: grid; gap: 8px; }
    .cam-card .cam-files li { border-top: 1px solid var(--line, #333); padding-top: 6px; overflow-wrap: anywhere; }
    .cam-card .cam-files .seglist { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 12px; margin-top: 4px; }
    .cam-card h3 { font-size: 12px; letter-spacing: .08em; color: var(--grey); margin: 12px 0 4px; font-weight: 700; }
    .cam-card .cam-live { display: grid; gap: 6px; margin: 8px 0; }
    .cam-card .cam-live .live-line { font-weight: 700; overflow-wrap: anywhere; }
    .cam-card .cam-live input, .cam-card .cam-live select, .cam-card .cam select { font: inherit; font-size: 13px; padding: 4px; max-width: 100%; box-sizing: border-box; min-width: 0; }
    .cam-card .cam-live .live-line.on { color: #ff5a5a; }
    .cam-card .cam-hub li { display: grid; gap: 4px; border-top: 1px solid var(--line, #333); padding-top: 6px; }
    .cam-card .cam-hub input { font: inherit; font-size: 12px; width: 100%; box-sizing: border-box; min-width: 0; }
    @media (max-width: 420px) { .cam-card .cam { grid-template-columns: 84px minmax(0, 1fr); } .cam-card .cam .pic { width: 84px; height: 47px; } }`;
  document.head.appendChild(st);

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn, attrs) => { const b = el('button', null, text); b.type = 'button'; b.addEventListener('click', fn); Object.assign(b, attrs || {}); return b; };
  const say = (t, warn) => { const n = host.querySelector('#camNote'); n.textContent = t; n.classList.toggle('warn', !!warn); };
  const why = (r, j) => j.error || (typeof glWhy === 'function' ? glWhy(r.status, j) : 'Didn\'t save (' + r.status + ').');
  const locked = () => { if (typeof unlocked !== 'undefined' && !unlocked) { if (typeof needUnlock === 'function') needUnlock(); return true; } return false; };
  const open = (href, text) => { const a = el('a', 'btn', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };

  host.classList.add('cam-card');
  host.replaceChildren();
  host.append(el('div', 'note', 'Cameras start and stop with the set recording. A camera that sends H.264 is copied as it is; one that doesn\'t is re-encoded, one at a time, smaller if the box gets busy. The sound and the decks come first.'));
  const seg = el('div', 'buttons seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'RECORD CAMERAS WITH THE SET');
  const offB = btn('OFF', () => settings({ on: false })), onB = btn('RECORD CAMERAS WITH THE SET', () => settings({ on: true }));
  seg.append(offB, onB);
  const line = el('div', 'cam-line');
  const cant = el('div', 'note warn');
  const store = el('div', 'note');
  const list = el('ul', 'cam-list');
  const foundBox = el('div');
  const links = el('div', 'buttons');
  links.append(open('/camwall.html', 'CAMERA WALL'), open('/cam.html', 'PHONE AS A CAMERA'), open('/boothcam.html', 'BOOTH CAM SCREEN'),
    open('/api/modes/poster?id=cameras&size=a4', 'CAMERAS ON POSTER'), open('/cameras-on.html', 'WHAT THE ROOM SEES'));
  const add = el('div', 'cam-add');
  const nameIn = el('input'); nameIn.type = 'text'; nameIn.placeholder = 'NAME (e.g. WIDE SHOT)'; nameIn.maxLength = 40; nameIn.setAttribute('aria-label', 'Camera name');
  const urlIn = el('input'); urlIn.type = 'url'; urlIn.placeholder = 'rtsp://... or http://... (from the camera\'s app)'; urlIn.setAttribute('aria-label', 'Camera address');
  add.append(el('h3', null, 'ADD A NETWORK CAMERA'), nameIn, urlIn, el('div', 'buttons'));
  add.lastChild.append(btn('ADD', async () => {
    const j = await api('/api/cams/add', { name: nameIn.value, url: urlIn.value });
    if (j) { nameIn.value = ''; urlIn.value = ''; say('Added. It records with the next set.'); paint(j); }
  }));
  const opts = el('div', 'cam-opts');
  const sel = (text, key, vals, unit) => {
    const l = el('label', null, text); const s = el('select'); s.dataset.k = key;
    for (const v of vals) { const o = el('option', null, v + unit); o.value = v; s.append(o); }
    s.addEventListener('change', () => settings({ [key]: +s.value })); l.append(s); return l; };
  opts.append(sel('ON THE CARD AT MOST', 'cardGb', [1, 2, 4, 8], ' GB'), sel('RE-ENCODED SIZE', 'size', [720, 540], 'p'));
  // #256 GO LIVE WITH A CAMERA (owner)
  const live = el('div', 'cam-live');
  const liveL = el('div', 'live-line');
  const srvIn = el('input'); srvIn.type = 'url'; srvIn.placeholder = 'STREAM ADDRESS (rtmp://...)'; srvIn.setAttribute('aria-label', 'Stream address');
  const keyIn = el('input'); keyIn.type = 'password'; keyIn.autocomplete = 'off'; keyIn.placeholder = 'STREAM KEY'; keyIn.setAttribute('aria-label', 'Stream key');
  const presets = el('div', 'buttons');
  for (const [n, u] of PRESETS) presets.append(btn(n, () => { srvIn.value = u; srvIn.focus(); }));
  const liveCam = el('select'); liveCam.setAttribute('aria-label', 'The camera that goes live');
  const liveBtns = el('div', 'buttons');
  const goB = btn('GO LIVE', async () => {
    if (!confirm('Go live with this camera? It goes out on the stream address with the box\'s own sound.')) return;
    const j = await api('/api/cams/live/go', { cam: liveCam.value }); if (j) { say('Going live.'); load(); } });
  const swB = btn('SWITCH', async () => { const j = await api('/api/cams/live/switch', { cam: liveCam.value }); if (j) { say('Switching (a few seconds).'); load(); } });
  const stopB = btn('STOP', async () => { const j = await api('/api/cams/live/stop', {}); if (j) { say('Stopped.'); load(); } });
  liveBtns.append(goB, swB, stopB);
  const saveLive = el('div', 'buttons');
  saveLive.append(btn('SAVE THE ADDRESS AND KEY', async () => {
    const b = { server: srvIn.value.trim() };
    if (keyIn.value.trim()) b.key = keyIn.value.trim();
    const j = await api('/api/cams/live/settings', b);
    if (j) { keyIn.value = ''; say('Saved. The key stays on the box; it is never shown again.'); load(); }
  }), btn('FORGET THE KEY', async () => { if (!confirm('Forget the stream key?')) return; const j = await api('/api/cams/live/settings', { key: '' }); if (j) { say('Forgotten.'); load(); } }));
  live.append(el('h3', null, 'GO LIVE WITH A CAMERA'), liveL, presets, srvIn, keyIn, saveLive, liveCam, liveBtns,
    el('div', 'note', 'Only a camera that already sends H.264 can go live (copied, never re-encoded). The sound is the box\'s own from SOUND IN, not the camera\'s mic. If the box gets too busy or hot, live stops and the night carries on.'));
  liveCam.addEventListener('focus', () => { editing = Date.now(); });

  // #256 BOOTH CAM ON THE TV (owner)
  const tvBox = el('div', 'cam-opts');
  const tvMode = el('select'); tvMode.setAttribute('aria-label', 'BOOTH CAM ON THE TV');
  for (const [k, n] of [['off', 'OFF'], ['corner', 'CORNER OF THE TV SCREENS'], ['screen', 'OWN SCREEN ONLY']]) { const o = el('option', null, n); o.value = k; tvMode.append(o); }
  const tvCam = el('select'); tvCam.setAttribute('aria-label', 'The camera on the TV');
  const tvSecs = el('select'); tvSecs.setAttribute('aria-label', 'A new picture every');
  for (const n of [1, 2]) { const o = el('option', null, n + ' S'); o.value = n; tvSecs.append(o); }
  const houseL = el('label', null); const houseC = el('input'); houseC.type = 'checkbox'; houseL.append(houseC, document.createTextNode(' IN THE HOUSE SCREEN ROTATION'));
  const lab = (t, x) => { const l = el('label', null, t); l.append(x); return l; };
  tvBox.append(lab('BOOTH CAM ON THE TV', tvMode), lab('CAMERA', tvCam), lab('A NEW PICTURE EVERY', tvSecs), houseL);
  const tvSave = async b => { const j = await api('/api/cams/live/settings', b); if (j) { say('Saved.'); load(); } };
  tvMode.addEventListener('change', () => tvSave({ tv: tvMode.value, tvCam: tvCam.value }));
  tvCam.addEventListener('change', () => tvSave({ tvCam: tvCam.value }));
  tvSecs.addEventListener('change', () => tvSave({ tvSecs: +tvSecs.value }));
  houseC.addEventListener('change', () => tvSave({ house: houseC.checked }));
  [tvMode, tvCam, tvSecs].forEach(x => x.addEventListener('focus', () => { editing = Date.now(); }));
  const tvNote = el('div', 'note', 'Stills, not video (cheap for the box). Only while CAMERAS ON shows on the TVs. Own screen: SEND TO A SCREEN, BOOTH CAM. A screen with ?boothcam=0 never shows it.');

  // #256 CAMERA HUB (owner switches; crew code sees the links)
  const hubSeg = el('div', 'buttons seg'); hubSeg.setAttribute('role', 'group'); hubSeg.setAttribute('aria-label', 'CAMERA HUB');
  const hubOff = btn('OFF', () => tvSave({ hub: false })), hubOn = btn('CAMERA HUB ON', () => tvSave({ hub: true }));
  hubSeg.append(hubOff, hubOn);
  const hubList = el('ul', 'cam-files cam-hub');
  const hubNew = btn('NEW LINKS', async () => { if (!confirm('Make new links? The old ones stop working.')) return; tvSave({ hub: true, newHubKey: true }); });
  const hubNote = el('div', 'note', 'Each camera on this network for OBS (+ Media Source, untick Local File, paste the link), VLC (Open Network) or a laptop. Copied as it is, never re-encoded; up to 4 at once. Resolume: bring it in through OBS (NDI, Syphon or Spout). A USB camera is in the hub while it records with the set or goes live.');

  const filesHead = el('h3', null, 'VIDEO ON THE BOX');
  const files = el('ul', 'cam-files');
  const filesBtn = btn('SHOW VIDEO ON THE BOX', () => loadFiles());
  const tip = el('div', 'note', 'People are told: while this is on, the TV screens show CAMERAS ON in a corner, and the poster says what is filmed. Only the owner can turn it on, download or delete. Nothing leaves the box unless you download it.');
  host.append(seg, line, cant, store, list, foundBox, links, add, opts, live, el('h3', null, 'BOOTH CAM ON THE TV'), tvBox, tvNote,
    el('h3', null, 'CAMERA HUB (OBS / RESOLUME / A LAPTOP)'), hubSeg, hubList, hubNew, hubNote, filesHead, filesBtn, files, tip, el('div', 'note'));
  host.lastChild.id = 'camNote';

  let v = null, at = 0, editing = 0;
  const shots = new Map();

  async function api(path, body) {
    if (locked()) return null;
    const r = await post(path, body);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { say(why(r, j), true); return null; }
    return j;
  }
  async function settings(b) {
    const j = await api('/api/cams/settings', b);
    if (j) { say('Saved.'); paint(j); }
  }

  function camRow(c) {
    const li = el('li', 'cam');
    const pic = el('div', 'pic');
    if (c.preview) {
      let img = shots.get(c.id);
      if (!img) { img = el('img'); img.alt = 'Still from ' + c.name; img.onerror = () => { img.hidden = true; }; img.onload = () => { img.hidden = false; }; shots.set(c.id, img); }
      pic.append(img);
    } else pic.append(document.createTextNode(c.kind === 'phone' ? 'SENDS AFTER THE SET' : 'NO STILL'));
    const right = el('div');
    right.append(el('div', 'nm', c.name + ' · ' + (KIND[c.kind] || c.kind.toUpperCase())), el('div', 'md' + (c.state === 'RECORDING' ? ' rec' : ''), camLine(c, Date.now())));
    if (c.note) right.append(el('div', 'nt', c.note));
    if (c.url) right.append(el('div', 'nt', c.url));
    if (v && v.roles) {                                                   // #256 ROLE: what the angle is for
      const r = el('select'); r.setAttribute('aria-label', 'Role of ' + c.name);
      const o0 = el('option', null, 'ROLE: NONE'); o0.value = ''; r.append(o0);
      for (const x of v.roles) { const o = el('option', null, 'ROLE: ' + x.toUpperCase()); o.value = x; r.append(o); }
      r.value = c.role || '';
      r.addEventListener('focus', () => { editing = Date.now(); });
      r.addEventListener('change', async () => { const j = await api('/api/cams/role', { id: c.id, role: r.value }); if (j) { say('Saved.'); paint(j); } });
      right.append(r);
    }
    if (c.kind !== 'usb') {
      const row = el('div', 'cam-row');
      row.append(btn('REMOVE', async () => { if (!confirm('Take ' + c.name + ' off the list? Its video stays.')) return; const j = await api('/api/cams/remove', { id: c.id }); if (j) { say('Removed.'); paint(j); } }));
      right.append(row);
    }
    li.append(pic, right);
    return li;
  }

  function paint(j) {
    v = j;
    offB.setAttribute('aria-pressed', String(!j.on)); onB.setAttribute('aria-pressed', String(!!j.on));
    line.textContent = stateLine(j);
    cant.textContent = j.cant || ''; cant.hidden = !j.cant;
    store.textContent = storageLine(j);
    opts.querySelectorAll('[data-k]').forEach(x => { x.value = String(j[x.dataset.k]); });
    const cams = j.cams || [];
    paint256(j, cams);
    if (!cams.length) list.replaceChildren(el('li', 'note', j.cant ? 'No cameras here.' : 'No camera seen yet. Plug a USB camera or an HDMI capture stick into the box, add a network camera below, or open PHONE AS A CAMERA on a phone.'));
    else list.replaceChildren(...cams.map(camRow));
    const f = j.found || [];
    foundBox.replaceChildren();
    if (f.length) {
      foundBox.append(el('h3', null, 'FOUND ON THE NETWORK'));
      for (const x of f) {
        const row = el('div', 'cam-row');
        row.append(el('span', null, x.name + ' · ' + x.url), btn('ADD', async () => { const r = await api('/api/cams/found', { key: x.key }); if (r) { say('Added.'); paint(r); } }));
        foundBox.append(row);
      }
    }
    refreshShots();
  }

  /** #256: GO LIVE, BOOTH CAM ON THE TV, the CAMERA HUB from the card's view (the key is never in it). */
  function paint256(j, cams) {
    const l = j.live;
    live.hidden = !l; tvBox.hidden = !l; tvNote.hidden = !l; hubSeg.hidden = !l; hubNote.hidden = !l; hubNew.hidden = !(l && l.hub);
    if (!l) return;
    liveL.textContent = liveLine(l, Date.now());
    liveL.classList.toggle('on', !!l.live);
    if (document.activeElement !== srvIn && l.serverFull && !srvIn.value) srvIn.value = l.serverFull;
    keyIn.placeholder = l.keySet ? 'STREAM KEY (SAVED: type a new one to change it)' : 'STREAM KEY';
    const real = cams.filter(c => c.kind !== 'phone');
    const opt = (sel, list, cur, none) => {
      if (Date.now() - editing < 3000 && document.activeElement === sel) return;
      sel.replaceChildren(...(none ? [Object.assign(el('option', null, none), { value: '' })] : []),
        ...list.map(c => { const o = el('option', null, c.name + (c.role ? ' · ' + c.role.toUpperCase() : '') + (c.canLive === false && sel === liveCam ? ' (CAN\'T GO LIVE)' : '')); o.value = c.id; return o; }));
      sel.value = cur || (list[0] ? list[0].id : '');
    };
    opt(liveCam, real, l.liveCam || l.cam);
    opt(tvCam, real, l.tvCam, 'PICK A CAMERA');
    goB.hidden = !!l.live; swB.hidden = !l.live; stopB.hidden = !l.live;
    if (document.activeElement !== tvMode) tvMode.value = l.tv || 'off';
    if (document.activeElement !== tvSecs) tvSecs.value = String(l.tvSecs || 2);
    houseC.checked = !!l.house;
    hubOff.setAttribute('aria-pressed', String(!l.hub)); hubOn.setAttribute('aria-pressed', String(!!l.hub));
    if (!l.hub || !j.hubKey) { hubList.replaceChildren(); return; }
    hubList.replaceChildren(...real.map(c => {
      const li = el('li');
      const inp = el('input'); inp.readOnly = true; inp.value = hubLink(location.origin, c.id, j.hubKey); inp.setAttribute('aria-label', 'Link for ' + c.name);
      const row = el('div', 'cam-row');
      row.append(btn('COPY', async () => { inp.select(); try { await navigator.clipboard.writeText(inp.value); say('Copied.'); } catch (e) { document.execCommand && document.execCommand('copy'); say('Copied.'); } }));
      li.append(el('div', 'nm', c.name + (c.kind === 'usb' && !c.hub ? ' · WHILE IT RECORDS OR IS LIVE' : '')), inp, row);
      return li;
    }));
  }

  function refreshShots() {
    const t = Date.now();
    for (const [id, img] of shots) {
      if (!(v && (v.cams || []).some(c => c.id === id))) { shots.delete(id); continue; }
      img.src = '/api/cams/preview/' + encodeURIComponent(id) + '?t=' + t;
    }
  }

  async function loadFiles() {
    if (locked()) return;
    const r = await fetch('/api/cams/files', { cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { say(why(r, j), true); return; }
    const nights = j.nights || [];
    if (!nights.length) { files.replaceChildren(el('li', 'note', 'No video on the box yet.')); return; }
    files.replaceChildren(...nights.map(n => {
      const li = el('li');
      li.append(el('div', 'nm', n.night + ' · ' + n.where + ' · ' + n.mb + ' MB'));
      for (const c of n.cams || []) {
        const segs = el('div', 'seglist');
        segs.append(el('span', null, c.name + ':'));
        for (const f of c.files || []) {
          const a = el('a', null, new Date(+f.name.replace('.mp4', '')).toTimeString().slice(0, 5) + ' (' + f.mb + ' MB)');
          a.href = '/api/cams/file?night=' + encodeURIComponent(n.night) + '&cam=' + encodeURIComponent(c.id) + '&name=' + encodeURIComponent(f.name);
          a.setAttribute('download', '');
          segs.append(a);
        }
        li.append(segs);
      }
      const row = el('div', 'cam-row');
      row.append(btn('DELETE THIS NIGHT\'S VIDEO', async () => {
        if (!confirm('Delete all the video of ' + n.night + '? The sound recordings stay.')) return;
        const d = await api('/api/cams/delete', { night: n.night });
        if (d) { say('Deleted ' + d.deleted + ' files.'); loadFiles(); load(); }
      }));
      li.append(row);
      return li;
    }));
  }

  async function load() {
    at = Date.now();
    try {
      const r = await fetch('/api/cams', { cache: 'no-store' });
      if (r.ok) paint(await r.json());
      else if (r.status === 401 || r.status === 403) { line.textContent = 'LOCKED: enter the password or a crew code to see the cameras.'; }
    } catch (e) { /* restarting */ }
  }
  [nameIn, urlIn].forEach(x => x.addEventListener('focus', () => { editing = Date.now(); }));

  // the stills: every 5 s while STATUS shows and the CAMERAS section is in view (a closed section costs the box nothing)
  const visible = () => { const s = document.getElementById('status'); if (!s || s.hidden || document.hidden) return false; const r = host.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
  setInterval(() => { if (visible() && Date.now() - at > 5000 && Date.now() - editing > 3000) load(); }, 1000);
  load();
  return Object.assign({ load }, pure);
})();
if (typeof module !== 'undefined') module.exports = CamCard;
