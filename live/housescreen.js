'use strict';
/*
 * HOUSE SCREEN (DECISIONS #249): the owner's card on STATUS. Add pictures (JPG, PNG, WEBP), give each a time window,
 * a last night, its own seconds; switch it on; CORNER STRIP, TONIGHT SLIDE, BEFORE DOORS, SECONDS, QUIET FOR. Links to
 * the two screens (HOUSE SCREEN, COUNTER CARD). Everything as text nodes (a slide's name comes from a file name).
 * Without this file the STATUS page is as before.
 */
const HouseCard = (() => {
  /** "6.2 MB OF 200 MB · 12 SLIDES (40 AT MOST)". Pure. */
  function spaceLine(v) {
    if (!v) return '';
    const n = (v.slides || []).length;
    return n + (n === 1 ? ' SLIDE' : ' SLIDES') + ' (' + v.max + ' AT MOST) · ' + v.usedMb + ' MB OF ' + v.budgetMb + ' MB';
  }

  /** The line under the switch. Pure. */
  function stateLine(v) {
    if (!v) return '';
    if (v.hidden) return 'HIDDEN (HIDE WHAT I DON\'T USE)';
    const c = v.config || {};
    if (!c.on) return 'OFF · the TVs show what they always show';
    const n = (v.slides || []).filter(s => s.now).length + (v.tonight && c.tonight ? 1 : 0);
    if (!n) return 'ON · nothing to show right now (add a picture, or check the times)';
    const say = { quiet: 'SHOWING NOW: nothing is playing', doors: 'SHOWING NOW: before doors', music: c.strip ? 'MUSIC PLAYING: in the corner' : 'MUSIC PLAYING: hidden until it\'s quiet' };
    return 'ON · ' + (say[v.state] || '') + ' · ' + n + ' IN THE LOOP';
  }

  /** When a slide shows, in words: "ALL DAY", "22:00 TO 02:00", "BEFORE 22:00", "AFTER 00:00", + "UNTIL 2027-01-31". Pure. */
  function whenLine(s) {
    const w = s.from && s.to ? s.from + ' TO ' + s.to : s.to ? 'BEFORE ' + s.to : s.from ? 'AFTER ' + s.from : 'ALL DAY';
    return w + (s.until ? ' · UNTIL ' + s.until : '') + (s.on === false ? ' · OFF' : '');
  }

  if (typeof document === 'undefined') return { spaceLine, stateLine, whenLine };
  const host = document.getElementById('houseBox');
  if (!host) return { spaceLine, stateLine, whenLine };

  const st = document.createElement('style');
  st.textContent = `
    .hs-card label { display: block; margin: 8px 0 2px; font-size: 12px; letter-spacing: .04em; color: var(--grey); }
    .hs-card .hs-line { font-weight: 700; margin: 6px 0; overflow-wrap: anywhere; }
    .hs-card .seg button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }
    .hs-card select, .hs-card input[type=time], .hs-card input[type=date], .hs-card input[type=text] { font: inherit; font-size: 13px; padding: 4px; max-width: 100%; box-sizing: border-box; }
    .hs-card .hs-list { list-style: none; margin: 8px 0; padding: 0; display: grid; gap: 10px; }
    .hs-card .hs-slide { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; align-items: start; border-top: 1px solid var(--line, #333); padding-top: 8px; }
    .hs-card .hs-slide img { width: 96px; height: 54px; object-fit: contain; background: #000; display: block; }
    .hs-card .hs-slide .hs-name { font-weight: 700; overflow-wrap: anywhere; }
    .hs-card .hs-slide .hs-when { font-size: 12px; color: var(--grey); overflow-wrap: anywhere; }
    .hs-card .hs-slide .hs-now { color: var(--fg); }
    .hs-card .hs-fields { display: flex; flex-wrap: wrap; gap: 6px 12px; margin-top: 6px; font-size: 12px; }
    .hs-card .hs-fields label { margin: 0; display: grid; gap: 2px; }
    .hs-card .hs-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .hs-card .hs-row button { min-width: 44px; }
    .hs-card .hs-opts label { display: flex; gap: 8px; align-items: center; color: var(--fg); font-size: 13px; }
    @media (max-width: 420px) { .hs-card .hs-slide { grid-template-columns: 72px minmax(0, 1fr); } .hs-card .hs-slide img { width: 72px; height: 40px; } }`;
  document.head.appendChild(st);

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn, attrs) => { const b = el('button', null, text); b.type = 'button'; b.addEventListener('click', fn); Object.assign(b, attrs || {}); return b; };
  const say = (t, warn) => { const n = host.querySelector('#houseNote'); n.textContent = t; n.classList.toggle('warn', !!warn); };
  const why = (r, j) => j.error || (typeof glWhy === 'function' ? glWhy(r.status, j) : 'Didn\'t save (' + r.status + ').');
  const locked = () => { if (typeof unlocked !== 'undefined' && !unlocked) { if (typeof needUnlock === 'function') needUnlock(); return true; } return false; };

  host.classList.add('hs-card');
  host.replaceChildren();
  host.append(el('div', 'note', 'Your own pictures on the TV screens while nothing plays: the next nights, specials, the Wi-Fi. Before doors and between sets they loop; when the music starts they fade out.'));
  const seg = el('div', 'buttons seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'HOUSE SCREEN');
  const offB = btn('OFF', () => settings({ on: false })), onB = btn('ON', () => settings({ on: true }));
  seg.append(offB, onB);
  const line = el('div', 'hs-line');
  const pick = el('input'); pick.type = 'file'; pick.multiple = true; pick.accept = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'; pick.hidden = true;
  const addRow = el('div', 'buttons');
  addRow.append(btn('ADD PICTURES', () => { if (!locked()) pick.click(); }), pick);
  const open = (href, text) => { const a = el('a', 'btn', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  addRow.append(open('/slides.html', 'OPEN HOUSE SCREEN'), open('/counter.html', 'COUNTER CARD'));
  const space = el('div', 'note');
  const hint = el('div', 'note', 'JPG, PNG or WEBP, up to 10 MB each. 1920 x 1080 (a TV\'s shape) looks best. The TONIGHT slide is made from tonight\'s times by itself.');
  const list = el('ul', 'hs-list');
  const opts = el('div', 'hs-opts');
  const chk = (text, key) => { const l = el('label'); const c = el('input'); c.type = 'checkbox'; c.dataset.k = key; c.addEventListener('change', () => settings({ [key]: c.checked })); l.append(c, text); return l; };
  const sel = (text, key, vals) => { const l = el('label', null, text); const s = el('select'); s.dataset.k = key; for (const v of vals) { const o = el('option', null, v + ' S'); o.value = v; s.append(o); } s.addEventListener('change', () => settings({ [key]: +s.value })); l.append(s); return l; };
  opts.append(chk(' CORNER STRIP WHILE MUSIC PLAYS (instead of going away)', 'strip'), chk(' TONIGHT SLIDE (doors, who plays when, music off)', 'tonight'),
    chk(' BEFORE DOORS, EVEN DURING A SOUNDCHECK', 'doors'), sel('SECONDS A SLIDE', 'secs', [4, 6, 8, 10, 15, 20, 30, 60]), sel('QUIET FOR (BEFORE THE SLIDES COME BACK)', 'after', [5, 10, 20, 30, 60, 120]));
  const tip = el('div', 'note', 'On any screen\'s link, ?slides=0 keeps the slides off that one screen. The slides show on NOW PLAYING, NEXT UP, LISTENING PARTY, the HOUSE SCREEN and the COUNTER CARD.');
  host.append(seg, line, addRow, hint, space, list, opts, tip, el('div', 'note'));
  host.lastChild.id = 'houseNote';

  let v = null, at = 0, editing = 0;

  async function api(path, body) {
    if (locked()) return null;
    const r = await post(path, body);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { say(why(r, j), true); return null; }
    return j;
  }
  async function settings(b) {
    const j = await api('/api/slides/settings', b);
    if (j) { say('Saved.'); paint(j); }
  }
  async function edit(id, b) {
    const j = await api('/api/slides/edit', Object.assign({ id }, b));
    if (j) { say('Saved.'); load(); }
  }

  function slideRow(s, i, n) {
    const li = el('li', 'hs-slide');
    const img = el('img'); img.alt = ''; img.loading = 'lazy'; img.src = s.src;
    const right = el('div');
    right.append(el('div', 'hs-name', s.name), el('div', 'hs-when' + (s.now ? ' hs-now' : ''), (s.now ? 'IN THE LOOP NOW · ' : '') + whenLine(s) + ' · ' + s.w + ' x ' + s.h));
    const f = el('div', 'hs-fields');
    const inp = (text, type, val, key) => {
      const l = el('label', null, text); const x = el('input'); x.type = type; x.value = val || '';
      x.addEventListener('focus', () => { editing = Date.now(); });
      x.addEventListener('change', () => edit(s.id, { [key]: x.value })); l.append(x); return l; };
    f.append(inp('FROM', 'time', s.from, 'from'), inp('TO', 'time', s.to, 'to'), inp('SHOW UNTIL', 'date', s.until, 'until'));
    const secs = el('label', null, 'SECONDS'); const ss = el('select');
    for (const x of [0, 4, 6, 8, 10, 15, 20, 30, 60]) { const o = el('option', null, x ? x + ' S' : 'THE USUAL'); o.value = x; ss.append(o); }
    ss.value = String(s.secs || 0); ss.addEventListener('change', () => edit(s.id, { secs: +ss.value })); secs.append(ss);
    f.append(secs);
    const row = el('div', 'hs-row');
    row.append(btn(s.on === false ? 'SHOW IT' : 'PAUSE IT', () => edit(s.id, { on: s.on === false })),
      btn('↑', async () => { if (await api('/api/slides/move', { id: s.id, to: i - 1 })) load(); }, { disabled: i === 0, title: 'Earlier in the loop', ariaLabel: 'Earlier in the loop' }),
      btn('↓', async () => { if (await api('/api/slides/move', { id: s.id, to: i + 1 })) load(); }, { disabled: i === n - 1, title: 'Later in the loop', ariaLabel: 'Later in the loop' }),
      btn('DELETE', async () => { if (!confirm('Delete "' + s.name + '" from the box?')) return; if (await api('/api/slides/delete', { id: s.id })) { say('Deleted.'); load(); } }));
    right.append(f, row);
    li.append(img, right);
    return li;
  }

  function paint(j) {
    v = j;
    const c = j.config || {};
    offB.setAttribute('aria-pressed', String(!c.on)); onB.setAttribute('aria-pressed', String(!!c.on));
    line.textContent = stateLine(j);
    space.textContent = spaceLine(j);
    opts.querySelectorAll('[data-k]').forEach(x => { if (x.type === 'checkbox') x.checked = !!c[x.dataset.k]; else x.value = String(c[x.dataset.k]); });
    if (Date.now() - editing < 15000 && host.contains(document.activeElement) && document.activeElement.closest('.hs-list')) return; // don't redraw under a typing finger
    const s = j.slides || [];
    list.replaceChildren(...s.map((x, i) => slideRow(x, i, s.length)));
  }

  async function load() {
    at = Date.now();
    try {
      const r = await fetch('/api/slides', { cache: 'no-store' });
      if (r.ok) paint(await r.json());
      else if (r.status === 401 || r.status === 403) { line.textContent = 'LOCKED: enter the password or a crew code to see the slides.'; }
    } catch (e) { /* restarting */ }
  }

  function send(file) {
    return new Promise(res => {
      const x = new XMLHttpRequest();
      x.open('POST', '/api/slides/upload?name=' + encodeURIComponent(file.name));
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onprogress = e => { if (e.lengthComputable) say('ADDING ' + file.name + ' · ' + Math.round(e.loaded / e.total * 100) + '%'); };
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) { /* below */ } res({ ok: x.status === 200, status: x.status, j }); };
      x.onerror = () => res({ ok: false, j: { error: 'Couldn\'t reach the box.' } });
      x.send(file);
    });
  }
  pick.addEventListener('change', async () => {
    const files = [...pick.files];
    pick.value = '';
    let ok = 0;
    const bad = [];
    for (const f of files) {
      const r = await send(f);
      if (r.status === 401) { if (typeof needUnlock === 'function') needUnlock(); return; }
      if (r.ok) ok++; else bad.push(f.name + ': ' + (r.j.error || 'not added'));
      if (r.status === 507) break; // full: the rest won't fit either
    }
    say((ok ? ok + (ok === 1 ? ' picture added.' : ' pictures added.') : '') + (bad.length ? ' ' + bad.join(' ') : ''), bad.length > 0);
    load();
  });

  setInterval(() => { const s = document.getElementById('status'); if (s && !s.hidden && Date.now() - at > 10000) load(); }, 2000);
  load();
  return { spaceLine, stateLine, whenLine, load };
})();
if (typeof module !== 'undefined') module.exports = HouseCard;
