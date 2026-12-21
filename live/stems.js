'use strict';
/*
 * STEMS (DECISIONS #254): the card on STATUS. A mixer or interface with many USB channels: name the channels to keep
 * (DECK 1, DECK 2, MIC ...), pick MAIN (the two that are the set), and each named channel is its own file beside the
 * set recording, starting and stopping with it. The room it takes, where it goes (a USB drive when one is in), the
 * meters. Off by default; the owner changes it (the crew code reads). Every name goes in as text, never as HTML.
 * Without this file the STATUS page is as before.
 */
const StemsCard = (() => {
  /** "1,037 MB AN HOUR" etc. Pure. */
  function mb(n) { return Number(n || 0).toLocaleString('en-US'); }

  /** The line under the switch. Pure. */
  function stateLine(v) {
    if (!v) return '';
    if (!v.on) return 'OFF · SOUND IN records the set as always';
    const w = v.writing;
    if (w && w.stopped) return 'ON · STOPPED FOR THIS SET (' + ({ cap: 'THE CAP', room: 'THE BOX IS NEARLY FULL', full: 'THE DRIVE IS FULL', drive: 'THE DRIVE STOPPED' }[w.stopped] || w.stopped) + ') · the set recording carries on';
    if (w) return 'ON · RECORDING ' + (v.list || []).length + ' STEMS · ' + (w.bytes >= 1e9 ? (w.bytes / 1e9).toFixed(1) + ' GB' : Math.round(w.bytes / 1e6) + ' MB') + (w.where === 'drive' ? ' ON ' + w.drive : ' ON THE BOX');
    const p = v.plan || {};
    if (p.mode === 'none') return 'ON · WAITING: ' + (p.why || '');
    return 'ON · READY: ' + (p.why || '') + ' Stems start with the next set recording.';
  }

  /** "ABOUT 691 MB AN HOUR AS WAV (ABOUT 414 AS FLAC) · ROOM FOR ABOUT 6.2 H ON THE BOX". Pure. */
  function roomLine(e) {
    if (!e || !e.stems) return 'Name a channel to see how much room it takes.';
    const where = e.where === 'drive' ? 'ON THE USB DRIVE ' + e.drive : 'ON THE BOX (UP TO ' + e.capGb + ' GB A SET)';
    return 'ABOUT ' + mb(e.mbHour) + ' MB AN HOUR AS WAV (ABOUT ' + mb(e.flacMbHour) + ' AS FLAC) · '
      + (e.hours == null ? 'ROOM: CAN\'T TELL' : 'ROOM FOR ABOUT ' + e.hours + ' H') + ' ' + where;
  }

  /** The settings to send from the rows. Pure. */
  function collect(rows) {
    return rows.filter(r => r.ch > 0).map(r => ({ ch: r.ch, name: String(r.name || '').trim(), mic: !!r.mic }));
  }

  if (typeof document === 'undefined') return { stateLine, roomLine, collect };
  const host = document.getElementById('stemsBox');
  if (!host) return { stateLine, roomLine, collect };

  const st = document.createElement('style');
  st.textContent = `
    .st-card .st-line { font-weight: 700; margin: 6px 0; overflow-wrap: anywhere; }
    .st-card label { font-size: 12px; letter-spacing: .04em; color: var(--grey); display: grid; gap: 2px; }
    .st-card select, .st-card input { font: inherit; font-size: 13px; padding: 4px; max-width: 100%; box-sizing: border-box; }
    .st-card .st-grid { display: flex; flex-wrap: wrap; gap: 8px 14px; margin: 8px 0; }
    .st-card .st-rows { display: grid; gap: 6px; margin: 8px 0; }
    .st-card .st-row { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto auto; gap: 6px; align-items: center; }
    .st-card .st-row input[type=number] { width: 64px; }
    .st-card .st-row .mic { display: flex; gap: 4px; align-items: center; font-size: 12px; color: var(--fg); }
    .st-card .st-meter { height: 6px; background: var(--line, #333); grid-column: 1 / -1; }
    .st-card .st-meter i { display: block; height: 100%; background: #34c759; width: 0; }
    .st-card .st-meter i.hot { background: var(--bad); }
    .st-card .st-opts label { display: flex; gap: 8px; align-items: center; color: var(--fg); font-size: 13px; }`;
  document.head.appendChild(st);

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', 'mini', text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  host.classList.add('st-card');
  const line = el('div', 'st-line', 'LOOKING...');
  line.setAttribute('role', 'status');
  const onBtn = el('button', null, 'TURN ON'); onBtn.type = 'button';
  const head = el('div', 'buttons'); head.append(onBtn);
  const files = el('a', 'btn', 'FILES'); files.href = 'files.html'; head.append(files);
  const grid = el('div', 'st-grid');
  const cardSel = el('select'); cardSel.setAttribute('aria-label', 'Which sound card');
  const chSel = el('select'); chSel.setAttribute('aria-label', 'Channels to open');
  const mainL = el('input'); mainL.type = 'number'; mainL.min = 1; mainL.max = 32; mainL.setAttribute('aria-label', 'MAIN left channel');
  const mainR = el('input'); mainR.type = 'number'; mainR.min = 1; mainR.max = 32; mainR.setAttribute('aria-label', 'MAIN right channel');
  const lab = (t, ...kids) => { const l = el('label', null, t); kids.forEach(k => l.append(k)); return l; };
  const mainBox = el('span'); mainBox.append(mainL, document.createTextNode(' + '), mainR);
  grid.append(lab('THE CARD', cardSel), lab('CHANNELS', chSel), lab('MAIN (THE SET)', mainBox));
  const rowsBox = el('div', 'st-rows');
  const addRow = btn('+ ADD A CHANNEL', () => { rows.push({ ch: nextFree(), name: '', mic: false }); draw(); });
  const opts = el('div', 'st-grid st-opts');
  const fmt = el('select'); [['wav', 'WAV'], ['flac', 'FLAC AFTER THE NIGHT']].forEach(([v, t]) => fmt.append(new Option(t, v)));
  const cap = el('select'); [1, 2, 4, 8, 16].forEach(g => cap.append(new Option(g + ' GB', String(g))));
  const where = el('select'); [['auto', 'A USB DRIVE WHEN ONE IS IN'], ['box', 'ALWAYS ON THE BOX']].forEach(([v, t]) => where.append(new Option(t, v)));
  const micMix = el('input'); micMix.type = 'checkbox';
  const micLab = el('label'); micLab.append(micMix, document.createTextNode('ALSO MAKE THE SET WITH THE MIC MIXED IN (AFTER THE NIGHT)'));
  opts.append(lab('FILE TYPE', fmt), lab('MOST FOR ONE SET ON THE BOX', cap), lab('WHERE', where), micLab);
  const room = el('div', 'note');
  const save = el('button', null, 'SAVE STEMS'); save.type = 'button';
  const note = el('div', 'note');
  const help = el('div', 'note', 'Each named channel is its own file beside the set recording (mono WAV, 48 kHz). They start and stop with the set. Stems stop before the box gets full; the set recording always carries on. Mixers that send each channel over USB, and audio interfaces, work. FILES has them after.');
  const saveRow = el('div', 'buttons'); saveRow.append(save);
  host.append(line, head, grid, rowsBox, addRow, opts, room, saveRow, note, help);

  let v = null, rows = [], at = 0, dirty = false;
  const maxCh = () => Number(chSel.value) || ((v && (v.cards || []).find(c => c.id === cardSel.value)) || {}).channels || 32;
  function nextFree() { const used = new Set(rows.map(r => r.ch).concat([Number(mainL.value), Number(mainR.value)])); for (let c = 1; c <= 32; c++) if (!used.has(c)) return c; return 1; }

  function draw() {
    rowsBox.textContent = '';
    const lv = (v && v.levels) || [];
    rows.forEach((r, i) => {
      const row = el('div', 'st-row');
      const ch = el('input'); ch.type = 'number'; ch.min = 1; ch.max = 32; ch.value = r.ch; ch.setAttribute('aria-label', 'Channel number');
      ch.addEventListener('input', () => { r.ch = Number(ch.value) || 0; dirty = true; });
      const nm = el('input'); nm.type = 'text'; nm.maxLength = 20; nm.value = r.name; nm.placeholder = 'DECK ' + (i + 1); nm.setAttribute('aria-label', 'Name');
      nm.addEventListener('input', () => { r.name = nm.value; dirty = true; });
      const mic = el('label', 'mic'); const mc = el('input'); mc.type = 'checkbox'; mc.checked = r.mic;
      mc.addEventListener('change', () => { rows.forEach(x => { x.mic = false; }); r.mic = mc.checked; dirty = true; draw(); });
      mic.append(mc, document.createTextNode('MIC'));
      row.append(ch, nm, mic, btn('REMOVE', () => { rows.splice(i, 1); dirty = true; draw(); }));
      const m = lv.find(x => x.ch === r.ch);
      const meter = el('div', 'st-meter'); const bar = el('i');
      if (m) { const pct = Math.max(0, Math.min(100, (m.peak + 60) / 60 * 100)); bar.style.width = pct + '%'; bar.classList.toggle('hot', m.peak > -1); }
      meter.append(bar); row.append(meter);
      rowsBox.append(row);
    });
  }

  function fill() {
    line.textContent = stateLine(v);
    onBtn.textContent = v.on ? 'TURN OFF' : 'TURN ON';
    room.textContent = roomLine(v.estimate) + (v.toFlac ? ' · ' + v.toFlac + ' SET(S) STILL TO MAKE INTO FLAC AFTER THE NIGHT' : '');
    if (dirty) { draw(); return; }
    cardSel.textContent = '';
    cardSel.append(new Option('AUTO (THE CARD WITH THE MOST CHANNELS)', 'auto'));
    (v.cards || []).forEach(c => cardSel.append(new Option(c.name + ' (' + c.channels + ' CH)', c.id)));
    if (v.card !== 'auto' && ![...cardSel.options].some(o => o.value === v.card)) cardSel.append(new Option(v.card + ' (NOT PLUGGED IN)', v.card));
    cardSel.value = v.card;
    chSel.textContent = '';
    chSel.append(new Option('ALL THE CARD SENDS', '0'));
    [2, 4, 6, 8, 10, 12, 16, 18, 20, 24, 32].forEach(n => chSel.append(new Option(String(n), String(n))));
    chSel.value = String(v.channels || 0);
    mainL.value = (v.main || [1, 2])[0]; mainR.value = (v.main || [1, 2])[1];
    fmt.value = v.format; cap.value = String(v.capGb); where.value = v.where; micMix.checked = !!v.micMix;
    rows = (v.list || []).map(r => ({ ch: r.ch, name: r.name, mic: r.mic }));
    draw();
  }

  async function load() {
    at = Date.now();
    try {
      const r = await fetch('/api/stems', { cache: 'no-store' });
      if (r.status === 401 || r.status === 403) { line.textContent = 'LOCKED: enter the password or a crew code to see STEMS.'; return; }
      if (!r.ok) { line.textContent = 'NO SOUND IN ON THIS BOX'; return; }
      v = await r.json();
      fill();
    } catch (e) { line.textContent = 'CAN\'T REACH THE BOX'; }
  }

  async function post(body) {
    const r = await fetch('/api/stems/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 401) { if (typeof needUnlock === 'function') needUnlock(); return false; }
    const j = await r.json().catch(() => ({}));
    if (r.status === 403) { note.textContent = 'Only the owner changes STEMS.'; return false; }
    if (!r.ok) { note.textContent = j.error || 'Not saved.'; return false; }
    v = j; dirty = false; note.textContent = 'SAVED.'; fill();
    return true;
  }

  onBtn.addEventListener('click', () => post({ on: !(v && v.on) }));
  [cardSel, chSel, mainL, mainR, fmt, cap, where, micMix].forEach(x => x.addEventListener('change', () => { dirty = true; }));
  save.addEventListener('click', () => post({
    card: cardSel.value, channels: Number(chSel.value) || 0, main: [Number(mainL.value) || 1, Number(mainR.value) || 2],
    list: collect(rows), format: fmt.value, capGb: Number(cap.value), where: where.value, micMix: micMix.checked,
  }));

  setInterval(() => { const s = document.getElementById('status'); if (s && !s.hidden && Date.now() - at > (v && v.on ? 1000 : 10000)) load(); }, 1000);
  load();
  return { stateLine, roomLine, collect, load, maxCh };
})();
if (typeof module !== 'undefined') module.exports = StemsCard;
