'use strict';
// #246 THE PLAYER on the dashboard: STATUS → MORE → THE PLAYER (#playerBox) and a STOP bar under the header while it plays.
// The box plays the owner's own music out of the sound card (or HDMI) into a spare mixer channel; it shows as the BOX
// deck on DECKS. Own file (if it throws, the dashboard carries on); uses app.js's S, post(), note(). Text nodes only:
// titles came from files. The pure parts run under Node (src/test/js/player246.test.js).
const PlayerCard = (() => {
  const mmss = s => { const n = Math.max(0, Math.round(s || 0)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };

  /** The bar's words: "BOX ▶ Artist - Title · 2:31 LEFT". v = status.player. Pure. */
  function barText(v, elapsedMs) {
    if (!v || (!v.playing && !v.paused && !v.cart)) return '';
    const name = [v.artist, v.title].filter(Boolean).join(' - ') || 'MUSIC';
    const pos = (v.posMs || 0) + (v.playing ? (elapsedMs || 0) : 0);
    const left = v.secs ? ' · ' + mmss(v.secs - pos / 1000) + ' LEFT' : '';
    const why = v.net ? ' · DEAD AIR SAFETY NET' : v.from === 'cue' ? ' · CUE ' + v.cue : v.from === 'sing' ? ' · KARAOKE' : '';
    const cart = v.cart ? ' · CART: ' + v.cart : '';
    if (!v.playing && !v.paused) return 'BOX ▶ CART: ' + v.cart;
    return 'BOX ' + (v.paused ? '❚❚ ' : '▶ ') + name + left + why + cart + (v.ducked ? ' · DUCKED' : '');
  }

  /** A track's line in the library: "Artist - Title · 3:41 · 124 BPM". Pure. */
  function trackLine(t) {
    if (!t) return '';
    const name = [t.artist, t.title || t.name].filter(Boolean).join(' - ');
    const bits = [name];
    if (t.secs) bits.push(mmss(t.secs));
    if (t.bpm) bits.push(Math.round(t.bpm) + ' BPM');
    if (t.lrc) bits.push('LYRICS');
    if (t.src === 'usb') bits.push('USB');
    if (t.src === 'rec') bits.push('RECORDING');
    if (!t.ready) bits.push('MEASURING…');
    if (t.fail) bits.push('CAN\'T READ');
    return bits.join(' · ');
  }

  /** Files picked: the music to upload, and each .lrc matched to a track by its name (without the extension). Pure. */
  function splitPicked(names) {
    const base = n => String(n).replace(/\.[^.]+$/, '').toLowerCase();
    const music = [], lrc = {};
    names.forEach((n, i) => { if (/\.lrc$/i.test(n)) lrc[base(n)] = i; else if (/\.(mp3|m4a|aac|flac|wav)$/i.test(n)) music.push(i); });
    return { music, lrc, base };
  }

  if (typeof document === 'undefined') return { barText, trackLine, splitPicked, mmss };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'mini', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const st = () => (typeof S !== 'undefined' && S.status && S.status.player) || null;
  /** A tap that asks SURE? TAP AGAIN first (app.js glSure). */
  const sureBtn = (text, fire) => { const b = btn(text, () => (typeof glSure === 'function' ? glSure(b, text, fire) : fire())); return b; };
  const css = document.createElement('style');
  css.textContent = `
    .pl-bar { display: flex; gap: 8px; align-items: center; padding: 3px 8px; min-width: 0; }
    .pl-bar[hidden] { display: none; }
    .pl-bar span { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; letter-spacing: .06em; }
    .pl-card .pl-now { font-size: 15px; margin: 6px 0; overflow-wrap: anywhere; }
    .pl-card .pl-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin: 4px 0; }
    .pl-card .pl-row input[type=range] { flex: 1 1 120px; min-width: 80px; }
    .pl-card ol, .pl-card ul { margin: 4px 0; padding-left: 34px; max-height: 260px; overflow: auto; }
    .pl-card li { margin: 3px 0; overflow-wrap: anywhere; }
    .pl-card li.on { color: var(--accent, #34c759); }
    .pl-card li .mini { margin-left: 4px; }
    .pl-card .pl-carts { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; }
    .pl-card .pl-carts button { min-height: 44px; white-space: normal; overflow-wrap: anywhere; }
    .pl-card .pl-go { font-size: 18px; min-height: 48px; padding: 0 20px; }
    .pl-card select { max-width: 100%; }
    .pl-card input[type=search], .pl-card input[type=text] { max-width: 100%; }
  `;
  document.head.appendChild(css);

  // ---- the STOP bar: anyone here, any view ----
  const bar = el('div', 'alert pl-bar local-only');
  bar.id = 'plBar'; bar.hidden = true;
  const barWords = el('span');
  bar.append(barWords, btn('■ STOP', () => tap('/api/player/stop')));
  (($('annBar') || $('curfewBar') || $('link'))).insertAdjacentElement('afterend', bar);
  let seenAt = Date.now(), seenKey = '';
  function barTick() {
    const v = st();
    const k = v ? v.id + '|' + v.posMs + '|' + v.playing : '';
    if (k !== seenKey) { seenKey = k; seenAt = Date.now(); }
    const t = barText(v, Date.now() - seenAt);
    bar.hidden = !t;
    if (t) barWords.textContent = t;
  }
  setInterval(() => { try { barTick(); } catch (e) { /* never stops the page */ } }, 500);

  async function tap(path, body) {
    let r;
    try { r = await post(path, body || {}); } catch (e) { return null; }
    const j = await r.clone().json().catch(() => ({}));
    if (j.ask === 'DECK_ON_AIR' && path === '/api/player/play') { // the DJ wins unless someone here says so
      say(j.error, true);
      msg.append(' ', btn('PLAY ANYWAY', () => tap(path, Object.assign({}, body || {}, { over: true }))));
      return r;
    }
    if (!r.ok && r.status !== 401) say(j.error || 'Not done.', true);
    else if (j.say) say(j.say);
    load();
    return r;
  }

  // ---- the card ----
  const box = $('playerBox');
  if (!box) return { barText, trackLine, splitPicked, mmss };
  box.classList.add('pl-card');
  let data = null, filter = '', openParts = {};
  const msg = el('div', 'note');
  function say(t, warn) { msg.textContent = t || ''; msg.classList.toggle('warn', !!warn); }

  async function load() {
    try {
      const r = await fetch('/api/player', { cache: 'no-store' });
      if (r.status === 401 || r.status === 403) { data = { locked: true }; draw(); return; }
      if (!r.ok) return;
      data = await r.json();
      draw();
    } catch (e) { /* keep the last */ }
  }

  function part(key, title, fill) {
    const d = el('details', 'gd-house');
    d.open = !!openParts[key];
    d.addEventListener('toggle', () => { openParts[key] = d.open; });
    d.append(el('summary', null, title));
    fill(d);
    return d;
  }

  const lib = () => (data && data.library) || [];
  const byId = id => lib().find(t => t.id === id);
  function trackSelect(cur, empty) {
    const s = el('select');
    s.append(new Option(empty || 'PICK A TRACK', ''));
    lib().forEach(t => { const o = new Option(trackLine(t).slice(0, 70), t.id); if (t.id === cur) o.selected = true; s.append(o); });
    return s;
  }

  function draw() {
    // a <details> or input being used: don't redraw under the finger
    if (box.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const parts = [];
    if (!data) { box.replaceChildren(el('div', 'note', 'Loading…')); return; }
    if (data.locked) { box.replaceChildren(el('div', 'note', 'THE PLAYER: unlock with the crew code or the owner password to use it. Anyone here can STOP it from the bar at the top.')); return; }
    const c = data.config || {}, v = data.now || {};
    const head = el('div', 'note', 'The box plays your own music through the sound card into a spare mixer channel. It shows as the BOX deck on every screen. Anyone here can STOP it. The venue\'s music licence applies.');
    parts.push(head);
    if (!c.on) {
      parts.push(el('div', 'buttons'));
      parts[parts.length - 1].append(btn('TURN ON', () => tap('/api/player/settings', { on: true }), ''));
      parts.push(el('div', 'note', 'Off. The owner turns it on. Nothing plays until someone taps PLAY.'));
    }
    if (data.noCard) parts.push(el('div', 'note warn', data.noCard));
    else parts.push(el('div', 'note', 'SOUND OUT: ' + data.card));
    if (data.noFfmpeg) parts.push(el('div', 'note warn', data.noFfmpeg));
    // now playing + the taps
    const now = el('div', 'pl-now', v && v.title ? (v.paused ? '❚❚ ' : '▶ ') + [v.artist, v.title].filter(Boolean).join(' - ') + (v.secs ? ' · ' + mmss(v.posMs / 1000) + ' / ' + mmss(v.secs) : '') : 'Nothing playing.');
    parts.push(now);
    const taps = el('div', 'pl-row');
    taps.append(btn('◀◀', () => tap('/api/player/prev')), btn(v && v.playing ? '❚❚ PAUSE' : '▶ PLAY', () => tap(v && v.playing ? '/api/player/pause' : '/api/player/play')),
      btn('▶▶', () => tap('/api/player/next')), btn('■ STOP', () => tap('/api/player/stop')));
    parts.push(taps);
    const vol = el('div', 'pl-row');
    const r = el('input'); r.type = 'range'; r.min = 0; r.max = c.maxVol || 100; r.value = data.volume; r.setAttribute('aria-label', 'Volume');
    const rv = el('span', null, String(data.volume));
    r.addEventListener('input', () => { rv.textContent = r.value; });
    r.addEventListener('change', () => tap('/api/player/volume', { v: +r.value }));
    vol.append(el('span', null, 'VOLUME'), r, rv);
    parts.push(vol);
    parts.push(el('div', 'note', 'CROSSFADE ' + c.xfade + ' S · ' + (c.loud ? 'LOUDNESS MATCHED' : 'AS RECORDED') + ' · REPEAT ' + String(c.repeat).toUpperCase() + (c.shuffle ? ' · SHUFFLE' : '')
      + ' · ' + (c.onDeck === 'fade' ? 'FADES OUT FOR A DECK' : c.onDeck === 'duck' ? 'DUCKS FOR A DECK' : 'CARRIES ON OVER A DECK') + '. Change these in ALL SETTINGS → THE PLAYER.'));
    parts.push(msg);

    // QUEUE
    parts.push(part('queue', 'QUEUE (' + (data.queue || []).length + ')', d => {
      const ol = el('ol');
      (data.queue || []).slice(0, 200).forEach((id, i) => {
        const li = el('li', i === data.at ? 'on' : null, trackLine(byId(id)) || '(gone)');
        li.append(btn('▶', () => tap('/api/player/play', { i })), btn('↑', () => tap('/api/player/queue/move', { from: i, to: Math.max(0, i - 1) })),
          btn('↓', () => tap('/api/player/queue/move', { from: i, to: i + 1 })), btn('✕', () => tap('/api/player/queue/remove', { i })));
        ol.append(li);
      });
      d.append(ol);
      const row = el('div', 'pl-row');
      const name = el('input'); name.type = 'text'; name.placeholder = 'PLAYLIST NAME'; name.maxLength = 40;
      row.append(btn('CLEAR', () => tap('/api/player/queue/clear')), name, btn('SAVE AS A PLAYLIST', () => tap('/api/player/playlist', { name: name.value || 'HOUSE', ids: data.queue })));
      d.append(row);
    }));

    // LIBRARY
    parts.push(part('lib', 'YOUR MUSIC (' + lib().length + ')', d => {
      const add = el('div', 'pl-row');
      const pick = el('input'); pick.type = 'file'; pick.multiple = true; pick.accept = '.mp3,.m4a,.aac,.flac,.wav,.lrc,audio/*'; pick.hidden = true;
      const lbl = el('label', 'btn', '+ ADD MUSIC'); lbl.append(pick);
      pick.addEventListener('change', () => upload([...pick.files]));
      add.append(lbl, el('span', 'note', mb(data.used) + ' of ' + mb(data.budget) + ' used'));
      d.append(add, el('div', 'note', 'MP3, AAC, FLAC or WAV, your own files. An .lrc file with the same name adds lyrics (karaoke). Owner only.'));
      const f = el('input'); f.type = 'search'; f.placeholder = 'FIND'; f.value = filter;
      f.addEventListener('input', () => { filter = f.value; list(); });
      d.append(f);
      const ul = el('ul');
      function list() {
        const q = filter.toLowerCase();
        ul.replaceChildren(...lib().filter(t => !q || trackLine(t).toLowerCase().includes(q)).slice(0, 300).map(t => {
          const li = el('li', null, trackLine(t));
          li.append(btn('+ QUEUE', () => tap('/api/player/queue', { ids: [t.id], mode: 'add' })), btn('NEXT', () => tap('/api/player/queue', { ids: [t.id], mode: 'next' })),
            btn('LYRICS', () => lyricsFor(t)), sureBtn('DELETE', () => tap('/api/player/delete', { id: t.id })));
          return li;
        }));
      }
      list();
      d.append(ul, btn('QUEUE EVERYTHING', () => tap('/api/player/queue', { ids: lib().map(t => t.id), mode: 'replace' })));
    }));

    // PLAYLISTS
    parts.push(part('lists', 'PLAYLISTS (' + (data.playlists || []).length + ')', d => {
      const ul = el('ul');
      (data.playlists || []).forEach(p => {
        const li = el('li', null, p.name + ' · ' + p.ids.length + ' TRACKS' + (c.deadList === p.id ? ' · DEAD AIR LIST' : ''));
        li.append(btn('PLAY THIS', () => tap('/api/player/queue', { ids: p.ids, mode: 'replace' }).then(() => tap('/api/player/play', { i: 0 }))),
          btn('+ QUEUE', () => tap('/api/player/queue', { ids: p.ids, mode: 'add' })),
          btn(c.deadList === p.id ? 'ANY MUSIC FOR DEAD AIR' : 'USE FOR DEAD AIR', () => tap('/api/player/settings', { deadList: c.deadList === p.id ? '' : p.id })),
          sureBtn('DELETE', () => tap('/api/player/playlist/delete', { id: p.id })));
        ul.append(li);
      });
      d.append(ul, el('div', 'note', 'Make one from the QUEUE (SAVE AS A PLAYLIST), or send one from GHOST LINK for Mac.'));
    }));

    // OTHER SOURCES
    parts.push(part('src', 'FROM A USB STICK OR YOUR RECORDINGS', d => {
      const out = el('ul');
      d.append(el('div', 'note', 'The box only reads a stick, never writes to it. Your set recordings can play back too.'),
        btn('LOOK ON THE STICK', async () => {
          const j = await (await fetch('/api/player/stick', { cache: 'no-store' })).json().catch(() => ({ files: [] }));
          out.replaceChildren(...(j.files || []).slice(0, 300).map(f => { const li = el('li', null, f.stick + ' · ' + f.name); li.append(btn('ADD', () => tap('/api/player/stick/add', { paths: [f.path] }))); return li; }));
          if (!(j.files || []).length) out.replaceChildren(el('li', null, 'No stick with music found. Plug it into the box and look again.'));
        }),
        btn('MY RECORDINGS', async () => {
          const j = await (await fetch('/api/player/recordings', { cache: 'no-store' })).json().catch(() => ({ files: [] }));
          out.replaceChildren(...(j.files || []).slice(0, 200).map(f => { const li = el('li', null, (f.night || '') + ' · ' + (f.dj || f.name)); li.append(btn('ADD', () => tap('/api/player/recordings/add', { names: [f.name] }))); return li; }));
          if (!(j.files || []).length) out.replaceChildren(el('li', null, 'No set recordings on the box yet.'));
        }), out);
    }));

    // CUE LIST
    parts.push(part('cues', 'CUE LIST (' + (data.cues || []).length + ')', d => {
      const next = (data.cues || [])[data.cueAt];
      const go = btn(next ? 'GO · CUE ' + (data.cueAt + 1) + ' ' + next.label : 'GO (NO MORE CUES)', () => tap('/api/player/go'), 'pl-go');
      go.disabled = !next;
      d.append(el('div', 'note', 'For weddings, ceremonies and classes: GO plays the next cue, each with its own fade in and fade out.'), go);
      const ol = el('ol');
      const cues = (data.cues || []).map(x => Object.assign({}, x));
      const save = () => tap('/api/player/cues', { cues });
      cues.forEach((x, i) => {
        const li = el('li', i === data.cueAt - 1 ? 'on' : null, x.label + ' · IN ' + x.fadeIn + ' S · OUT ' + x.fadeOut + ' S');
        li.append(btn('GO', () => tap('/api/player/go', { n: i + 1 })), btn('✕', () => { cues.splice(i, 1); save(); }));
        ol.append(li);
      });
      const row = el('div', 'pl-row');
      const s = trackSelect('', 'ADD A CUE…');
      const lab = el('input'); lab.type = 'text'; lab.placeholder = 'NAME: WALK IN'; lab.maxLength = 40;
      const fi = el('select'), fo = el('select');
      [0, 1, 2, 3, 5, 8].forEach(n => { fi.append(new Option('IN ' + n + ' S', n)); fo.append(new Option('OUT ' + n + ' S', n)); });
      fo.value = 3;
      row.append(s, lab, fi, fo, btn('+ CUE', () => { if (!s.value) return; cues.push({ track: s.value, label: lab.value, fadeIn: +fi.value, fadeOut: +fo.value }); save(); }));
      d.append(ol, row, btn('BACK TO CUE 1', () => tap('/api/player/cues/reset')));
    }));

    // CART WALL
    parts.push(part('carts', 'CART WALL', d => {
      d.append(el('div', 'note', 'One tap each: idents, jingles, stings. They play over the music (which dips under them).'));
      const grid = el('div', 'pl-carts');
      const carts = (data.carts || []).map(x => Object.assign({}, x));
      for (let slot = 1; slot <= 12; slot++) {
        const k = carts.find(x => x.slot === slot);
        const b = btn(k ? k.label || ('CART ' + slot) : '+', () => k ? tap('/api/player/cart', { slot }) : null, '');
        b.disabled = !k;
        grid.append(b);
      }
      const row = el('div', 'pl-row');
      const slotSel = el('select');
      for (let i = 1; i <= 12; i++) slotSel.append(new Option('CART ' + i, i));
      const s = trackSelect('', 'PUT A SOUND ON IT…');
      row.append(slotSel, s, btn('SET', () => {
        const n = +slotSel.value;
        const keep = carts.filter(x => x.slot !== n);
        if (s.value) keep.push({ slot: n, track: s.value, label: '' });
        tap('/api/player/carts', { carts: keep });
      }));
      d.append(grid, row);
    }));

    // KARAOKE
    if (data.singing) {
      const sg = data.singing;
      parts.push(part('sing', 'KARAOKE: NOW SINGING ' + (sg.singer || ''), d => {
        const t = sg.track ? byId(sg.track) : null;
        d.append(el('div', 'note', (sg.song || '') + (sg.artist ? ' · ' + sg.artist : '') + ' → ' + (t ? trackLine(t) : 'no backing track found')));
        const s = trackSelect(sg.track, 'PICK THEIR TRACK…');
        s.addEventListener('change', () => tap('/api/player/sing', { entry: sg.id, track: s.value }));
        d.append(s, btn('▶ PLAY THEIR TRACK', () => tap('/api/player/sing/now')));
        d.append(el('div', 'note', c.lyricsTv ? 'A track with lyrics shows them big on the karaoke TV.' : 'LYRICS ON THE TV is off (ALL SETTINGS).'));
      }));
    }

    // DEAD AIR
    const da = data.deadAir || {};
    parts.push(el('div', 'note', c.deadAir
      ? 'DEAD AIR SAFETY NET: ON · after ' + c.deadSecs + ' s of silence' + (da.silentFor ? ' · silent ' + da.silentFor + ' s now' : '') + (da.byNet ? ' · playing now' : '')
      : 'DEAD AIR SAFETY NET: off (ALL SETTINGS → THE PLAYER). When on, the house music fades in if the room goes silent mid-night.'));
    box.replaceChildren(...parts);
  }

  function mb(b) { return b >= 1 << 30 ? (b / (1 << 30)).toFixed(1) + ' GB' : Math.round((b || 0) / (1 << 20)) + ' MB'; }

  function lyricsFor(t) {
    const p = el('input'); p.type = 'file'; p.accept = '.lrc,text/plain';
    p.addEventListener('change', async () => {
      const f = p.files[0];
      if (!f) return;
      const text = await f.text();
      tap('/api/player/lrc', { id: t.id, text });
    });
    p.click();
  }

  function send(file) {
    return new Promise(res => {
      const x = new XMLHttpRequest();
      x.open('POST', '/api/player/upload?name=' + encodeURIComponent(file.name));
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onprogress = e => { if (e.lengthComputable) say('ADDING ' + file.name + ' · ' + Math.round(e.loaded / e.total * 100) + '%'); };
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) { /* below */ } res({ ok: x.status === 200, j }); };
      x.onerror = () => res({ ok: false, j: { error: 'Couldn\'t reach the box.' } });
      x.send(file);
    });
  }

  async function upload(files) {
    const sp = splitPicked(files.map(f => f.name));
    let ok = 0;
    const made = {};
    for (const i of sp.music) {
      const r = await send(files[i]);
      if (!r.ok) { say(files[i].name + ': ' + (r.j.error || 'not added'), true); continue; }
      ok++;
      made[sp.base(files[i].name)] = r.j.track.id;
    }
    for (const [b, i] of Object.entries(sp.lrc)) {
      const id = made[b] || (lib().find(t => sp.base(t.name) === b) || {}).id;
      if (!id) { say(files[i].name + ': no track with that name to put the lyrics on.', true); continue; }
      await tap('/api/player/lrc', { id, text: await files[i].text() });
    }
    if (ok) say(ok + ' added. The box measures each one (loudness, BPM) in the background.');
    load();
  }

  // poll while the card is on screen (or the player plays)
  setInterval(() => {
    try {
      const shown = box.offsetParent !== null;
      if (shown) load();
    } catch (e) { /* never stops the page */ }
  }, 3000);
  load();
  return { barText, trackLine, splitPicked, mmss };
})();
if (typeof module !== 'undefined') module.exports = PlayerCard;
