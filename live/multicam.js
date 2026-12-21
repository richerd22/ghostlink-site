'use strict';
// #255 MULTICAM DIRECTOR card (STATUS, #multicamBox), owner only. Own file (if it throws, the dashboard carries on);
// uses app.js's post(), unlocked and needUnlock() when they are there.
//  - the switch, the six presets, how long a night takes (before MAKE THEM NOW);
//  - each camera: name, ROLE, weight, NEVER USE, the B2B side, sync nudge + AUTO SYNC, picture fixes, the 9:16 and 1:1
//    crop boxes (picked on a still);
//  - your logo and intro / outro pictures; EDIT THE CUT, LIVE DIRECTOR; DJ PACK links (with a QR).
// The rules themselves are ALL SETTINGS keys (multicam.*). Text nodes only; pure helpers run under Node.
const MulticamCard = (() => {
  const ROLE_ORDER = ['wide', 'decks', 'hands', 'dj', 'crowd', 'stage', 'singer', 'booth', 'other'];
  /** A crop box of this shape (9:16 or 1:1) on a picture w x h, as tall as it can be at size s (0..1), centred on cx, cy. Pure. */
  function box(shape, w, h, s, cx, cy) {
    const ratio = shape === 'tall' ? 9 / 16 : 1;
    let bh = Math.max(0.1, Math.min(1, s));
    let bw = bh * ratio * (h / Math.max(1, w));
    if (bw > 1) { bh = bh / bw; bw = 1; }
    const x = Math.min(1 - bw, Math.max(0, cx - bw / 2)), y = Math.min(1 - bh, Math.max(0, cy - bh / 2));
    return { x: +x.toFixed(4), y: +y.toFixed(4), w: +bw.toFixed(4), h: +bh.toFixed(4) };
  }
  /** "About 2 h 10 min on the box, 6.3 GB of room needed (40 GB free)." Pure. */
  function estimateLine(e) {
    if (!e) return '';
    const m = Number(e.minutes) || 0;
    const t = m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : Math.max(1, m) + ' min';
    const gb = b => (Math.max(0, Number(b) || 0) / 1e9).toFixed(1) + ' GB';
    return 'About ' + t + ' on the box, ' + gb(e.bytes) + ' of room needed' + (e.free >= 0 ? ' (' + gb(e.free) + ' free).' : '.');
  }
  if (typeof document === 'undefined') return { box, estimateLine, ROLE_ORDER };

  const $ = id => document.getElementById(id);
  const root = $('multicamBox');
  if (!root) return { box, estimateLine, ROLE_ORDER };
  const isUnlocked = () => typeof unlocked !== 'undefined' && unlocked;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const opt = (v, t) => { const o = el('option', null, t); o.value = v; return o; };
  const send = (p, b) => (typeof post === 'function' ? post(p, b) : fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }));
  root.classList.add('ev-card');
  root.replaceChildren();
  root.append(el('div', 'note', 'With two cameras or more, the set videos are cut like a director would: give each camera a role, and the cut follows the night (drops, mixing, singers, announcements). Made after the night, never live. The rules are in ALL SETTINGS under MULTICAM.'));
  const seg = el('div', 'buttons seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'MULTICAM DIRECTOR');
  const off = el('button', null, 'OFF'), on = el('button', null, 'ON');
  off.type = on.type = 'button';
  seg.append(off, on);
  const presets = el('div', 'buttons'); presets.setAttribute('role', 'group'); presets.setAttribute('aria-label', 'Preset');
  const links = el('div', 'buttons');
  [['cutedit.html', 'EDIT THE CUT'], ['director.html', 'LIVE DIRECTOR'], ['#settings/multicam', 'ALL THE RULES']].forEach(([h, t]) => { const a = el('a', 'btn', t); a.href = h; links.append(a); });
  const est = el('div', 'buttons'), estPick = el('select'), estLine = el('div', 'note');
  estPick.setAttribute('aria-label', 'Which night');
  const estBtn = el('button', 'mini', 'HOW LONG WILL IT TAKE?'); estBtn.type = 'button';
  est.append(estPick, estBtn);
  const camsBox = el('div', 'mc-cams'), picsBox = el('div', 'buttons'), djBox = el('div', 'mc-dj'), nt = el('div', 'note');
  root.append(seg, el('div', 'note', 'PRESET: sets the rules for this kind of night.'), presets, links, est, estLine,
    el('div', 'note', 'YOUR CAMERAS: what each one shows. WIDE the room · DECKS the players · MIXER / HANDS · DJ the face · CROWD the floor · STAGE · SINGER / MIC · BOOTH over the shoulder · OTHER.'),
    camsBox, el('div', 'note', 'YOUR PICTURES (JPG or PNG): a logo for a corner, and intro / outro cards.'), picsBox,
    el('div', 'note', 'DJ PACK: a private link and QR for a DJ to download their own set on the venue Wi-Fi. It ends by itself.'), djBox, nt);
  const say = (t, warn) => { nt.textContent = t || ''; nt.classList.toggle('warn', !!warn); };
  const guard = () => { if (!isUnlocked()) { if (typeof needUnlock === 'function') needUnlock(); return false; } return true; };

  async function setRule(b) {
    if (!guard()) return;
    const r = await send('/api/multicam/settings', b);
    const j = await r.json().catch(() => ({}));
    say(r.ok ? 'Saved.' : (j.error || 'Not saved.'), !r.ok);
    load();
  }
  off.addEventListener('click', () => setRule({ on: false }));
  on.addEventListener('click', () => setRule({ on: true }));
  estBtn.addEventListener('click', async () => {
    if (!estPick.value) return;
    const r = await fetch('/api/multicam/estimate?night=' + encodeURIComponent(estPick.value), { cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    estLine.textContent = r.ok ? estimateLine(j) : (j.error || '');
  });

  function camRow(c, roles) {
    const s = c.set;
    const d = el('details', 'mc-cam');
    d.append(el('summary', null, (s.name || c.found) + ' · ' + (roles[s.role] || s.role) + (s.never ? ' · NEVER USE' : '')));
    const f = {};
    const field = (label, input) => { const l = el('label', 'mc-f'); l.append(el('span', null, label + ' '), input); d.append(l); return input; };
    f.name = field('NAME', el('input')); f.name.value = s.name || ''; f.name.maxLength = 40;
    f.role = field('ROLE', el('select')); ROLE_ORDER.forEach(r => f.role.append(opt(r, roles[r] || r))); f.role.value = s.role;
    f.weight = field('HOW OFTEN', el('select')); [['less', 'LESS'], ['normal', 'NORMAL'], ['more', 'MORE']].forEach(([v, t]) => f.weight.append(opt(v, t))); f.weight.value = s.weight;
    f.side = field('B2B: FOLLOWS', el('select')); [['', 'ANY DJ'], ['1', 'SIDE 1 (DECKS 1 + 3)'], ['2', 'SIDE 2 (DECKS 2 + 4)']].forEach(([v, t]) => f.side.append(opt(v, t))); f.side.value = s.side || '';
    f.never = field('NEVER USE', el('input')); f.never.type = 'checkbox'; f.never.checked = !!s.never;
    f.sync = field('AUTO SYNC (BY ITS SOUND)', el('input')); f.sync.type = 'checkbox'; f.sync.checked = s.sync !== false;
    f.nudgeMs = field('SYNC NUDGE (MS, + = LATER)', el('input')); f.nudgeMs.type = 'number'; f.nudgeMs.step = '10'; f.nudgeMs.value = s.nudgeMs || 0;
    [['bright', 'BRIGHTNESS', -50, 50], ['contrast', 'CONTRAST', -50, 50], ['sat', 'COLOUR', -100, 100]].forEach(([k, t, lo, hi]) => {
      f[k] = field(t, el('input')); f[k].type = 'range'; f[k].min = lo; f[k].max = hi; f[k].value = s[k] || 0;
    });
    f.hflip = field('FLIP SIDEWAYS', el('input')); f.hflip.type = 'checkbox'; f.hflip.checked = !!s.hflip;
    f.vflip = field('FLIP UPSIDE DOWN', el('input')); f.vflip.type = 'checkbox'; f.vflip.checked = !!s.vflip;
    f.rotate = field('TURN', el('select')); [0, 90, 180, 270].forEach(v => f.rotate.append(opt(String(v), v ? v + ' DEGREES' : 'NONE'))); f.rotate.value = String(s.rotate || 0);
    const crops = { tall: s.tall || null, square: s.square || null };
    const pickRow = el('div', 'buttons');
    const still = el('div', 'mc-still'); still.hidden = true;
    const img = el('img'); img.alt = 'A still from this camera'; const frame = el('div', 'mc-box'); const size = el('input'); size.type = 'range'; size.min = 30; size.max = 100; size.value = 100;
    size.setAttribute('aria-label', 'Box size');
    still.append(img, frame);
    let shape = null, cx = 0.5, cy = 0.5;
    const draw = () => {
      if (!shape || !img.naturalWidth) return;
      const b = box(shape, img.naturalWidth, img.naturalHeight, size.value / 100, cx, cy);
      crops[shape] = b;
      Object.assign(frame.style, { left: b.x * 100 + '%', top: b.y * 100 + '%', width: b.w * 100 + '%', height: b.h * 100 + '%' });
    };
    [['tall', 'PICK THE 9:16 BOX'], ['square', 'PICK THE 1:1 BOX']].forEach(([k, t]) => {
      const b = el('button', 'mini', t); b.type = 'button';
      b.addEventListener('click', () => {
        shape = k; still.hidden = false; size.hidden = false;
        const c0 = crops[k]; if (c0) { cx = c0.x + c0.w / 2; cy = c0.y + c0.h / 2; }
        img.onload = draw; img.src = '/api/cams/preview/' + encodeURIComponent(c.id) + '?t=' + Date.now();
        say('Tap the picture where the ' + (k === 'tall' ? '9:16' : '1:1') + ' box goes; the slider sets its size. Then SAVE.');
      });
      pickRow.append(b);
    });
    img.addEventListener('click', ev => { const r = img.getBoundingClientRect(); cx = (ev.clientX - r.left) / r.width; cy = (ev.clientY - r.top) / r.height; draw(); });
    size.addEventListener('input', draw);
    size.hidden = true;
    d.append(pickRow, still, size);
    const save = el('button', null, 'SAVE'); save.type = 'button';
    save.addEventListener('click', async () => {
      if (!guard()) return;
      const b = { id: c.id, name: f.name.value, role: f.role.value, weight: f.weight.value, side: f.side.value, never: f.never.checked, sync: f.sync.checked,
        nudgeMs: Number(f.nudgeMs.value) || 0, bright: Number(f.bright.value), contrast: Number(f.contrast.value), sat: Number(f.sat.value),
        hflip: f.hflip.checked, vflip: f.vflip.checked, rotate: Number(f.rotate.value) };
      if (crops.tall) b.tall = crops.tall;
      if (crops.square) b.square = crops.square;
      const r = await send('/api/multicam/cam', b);
      const j = await r.json().catch(() => ({}));
      say(r.ok ? 'Saved ' + (f.name.value || c.id) + '.' : (j.error || 'Not saved.'), !r.ok);
      if (r.ok) load();
    });
    const sr = el('div', 'buttons'); sr.append(save); d.append(sr);
    return d;
  }

  function pics(p) {
    const kids = [];
    [['logo', 'LOGO'], ['intro', 'INTRO PICTURE'], ['outro', 'OUTRO PICTURE']].forEach(([k, t]) => {
      const inp = el('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png'; inp.hidden = true;
      const b = el('button', 'mini', (p[k] ? 'NEW ' : 'ADD ') + t); b.type = 'button';
      b.addEventListener('click', () => { if (guard()) inp.click(); });
      inp.addEventListener('change', async () => {
        const file = inp.files && inp.files[0];
        if (!file) return;
        say('Sending ' + t + '.');
        const r = await fetch('/api/multicam/pic?which=' + k, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
        const j = await r.json().catch(() => ({}));
        say(r.ok ? t + ' saved.' : (j.error || 'Not saved.'), !r.ok);
        load();
      });
      kids.push(b, inp);
      if (p[k]) {
        const x = el('button', 'mini', 'REMOVE ' + t); x.type = 'button';
        x.addEventListener('click', async () => { if (!guard()) return; await send('/api/multicam/pic/delete', { which: k }); load(); });
        kids.push(x);
      }
    });
    picsBox.replaceChildren(...kids);
  }

  function dj(v) {
    const kids = [];
    (v.djs || []).forEach(x => {
      const row = el('div', 'buttons');
      const b = el('button', 'mini', 'LINK FOR ' + x.dj + ' · ' + x.night); b.type = 'button';
      const out = el('div', 'note');
      b.addEventListener('click', async () => {
        if (!guard()) return;
        const r = await send('/api/multicam/djlink', { night: x.night, dj: x.dj });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { out.textContent = j.error || 'No link.'; return; }
        const a = el('a', null, j.url); a.href = j.path;
        const parts = [a];
        if (j.qr) { const q = el('img'); q.alt = 'QR code for the link'; q.width = 160; q.height = 160; q.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(j.qr); parts.push(el('br'), q); }
        out.replaceChildren(...parts);
        load();
      });
      row.append(b);
      kids.push(row, out);
    });
    (v.links || []).forEach(l => {
      const row = el('div', 'buttons');
      row.append(el('span', 'note', 'LIVE LINK: ' + l.dj + ' · ' + l.night + ' · until ' + new Date(l.exp).toLocaleDateString()));
      const x = el('button', 'mini', 'END IT NOW'); x.type = 'button';
      x.addEventListener('click', async () => { if (!guard()) return; await send('/api/multicam/djlink/revoke', { token: l.token }); load(); });
      row.append(x);
      kids.push(row);
    });
    if (!kids.length) kids.push(el('div', 'note', 'Once a night\'s videos are made, each DJ is listed here.'));
    djBox.replaceChildren(...kids);
  }

  let locked = false, built = '';
  function paint(v) {
    const r = v.rules || {};
    off.setAttribute('aria-pressed', String(!r.on)); on.setAttribute('aria-pressed', String(!!r.on));
    presets.replaceChildren(...Object.entries(v.presets || {}).map(([k, t]) => {
      const b = el('button', 'mini', t); b.type = 'button'; b.setAttribute('aria-pressed', String(r.preset === k));
      b.addEventListener('click', () => setRule({ preset: k }));
      return b;
    }));
    const key = JSON.stringify(v.cams);
    if (key !== built && !root.contains(document.activeElement)) {
      built = key;
      camsBox.replaceChildren(...(v.cams || []).map(c => camRow(c, v.roles || {})));
      if (!(v.cams || []).length) camsBox.replaceChildren(el('div', 'note', 'No cameras yet: add them in STATUS, CAMERAS.'));
    }
    pics(v.pics || {});
    dj(v);
  }
  async function nightsForEstimate() {
    const r = await fetch('/api/clips', { cache: 'no-store' }).catch(() => null);
    if (!r || !r.ok) return;
    const j = await r.json();
    if (document.activeElement !== estPick) estPick.replaceChildren(...(j.nights || []).map(n => opt(n, n)));
    est.hidden = !(j.nights || []).length;
  }
  async function load() {
    try {
      const r = await fetch('/api/multicam', { cache: 'no-store' });
      if (!r.ok) { if (r.status === 401 || r.status === 403) { locked = true; say('The owner\'s: unlock with the password above.'); } return; }
      locked = false;
      paint(await r.json());
      nightsForEstimate();
    } catch (e) { /* restarting: next time */ }
  }
  load();
  setInterval(() => { if (!document.hidden && root.offsetParent !== null && !root.contains(document.activeElement)) load(); }, 20000);
  setInterval(() => { if (locked && isUnlocked()) load(); }, 1500);
  return { box, estimateLine, ROLE_ORDER };
})();
if (typeof module !== 'undefined') module.exports = MulticamCard;
