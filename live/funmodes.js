'use strict';
// #237 FUN MODES on the dashboard: B2B / BATTLE, FITNESS / CLASS, LISTENING PARTY, SHARE CARD. Own file (if it throws,
// the dashboard carries on); uses app.js's S (status) and post(). Everything stays hidden until the owner turns a mode on.
//  1. Chips in a thin bar under the header (the corner window too): BATTLE (round / vote, a tap opens START ROUND ·
//     END ROUND · SWAP · + 1 MIN · CLOSE VOTE) and FITNESS (the BPM against the zone, green on target, amber off).
//  2. The owner's cards: STATUS → MORE → BATTLE (#battleBox: the names, the decks, the TV link), FITNESS (#fitnessBox),
//     LISTENING PARTY (#partyBox) and SHARE CARD (#shareCardBox).
//  3. WHO PLAYED: the B2B split under the night's sets (#b2bSplit: which DJ played which track).
// Text nodes only; the pure words run under Node (src/test/js/fun237.test.js).
const FunModes = (() => {
  const mmss = s => { const n = Math.max(0, Math.trunc(s || 0)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };

  /** The BATTLE chip: {text, cls} or null. b = /api/battle. Pure. */
  function battleChip(b) {
    if (!b || !b.on) return null;
    const r = 'R' + (b.round || 0) + '/' + b.rounds;
    if (b.phase === 'round' && b.timer) {
      const l = b.timer.left;
      return { text: 'BATTLE ' + r + ' ' + (b.onNow === 'b' ? b.b : b.a) + ' ' + (l <= 0 ? (b.overtime ? "TRACK'S END" : "TIME'S UP") : mmss(l)), cls: l <= 0 ? 'red' : l <= 60 ? 'amber' : 'green' };
    }
    if (b.phase === 'vote') return { text: 'BATTLE ' + r + ' VOTE ' + mmss(b.voteLeft) + ' ' + (b.live ? b.live.a + '-' + b.live.b : ''), cls: 'amber' };
    if (b.phase === 'done') return { text: 'BATTLE FINAL ' + (b.total ? b.total.a + '-' + b.total.b : ''), cls: '' };
    return { text: 'BATTLE ' + r + ' READY', cls: '' };
  }

  /** The FITNESS chip: {text, cls} or null. f = /api/fitness. Pure. */
  function fitnessChip(f) {
    if (!f || !f.on) return null;
    const z = f.zone;
    const words = z === 'slow' ? 'TOO SLOW' : z === 'fast' ? 'TOO FAST' : z === 'on' ? 'ON TARGET' : 'NO TEMPO';
    const iv = f.interval || {};
    const t = iv.phase === 'work' || iv.phase === 'rest' ? ' · ' + (iv.phase === 'work' ? 'WORK ' : 'REST ') + mmss(iv.left) : iv.phase === 'armed' ? ' · ON THE DROP' : '';
    return { text: (f.bpm ? Math.round(f.bpm) + ' BPM ' : '') + words + t, cls: z === 'on' ? 'green' : z ? 'amber' : '' };
  }

  /** The B2B split's head line: "Mara 14 · The Ferns 11 (2 not sure)". Pure. */
  function splitLine(s) {
    if (!s || !s.counts) return '';
    const c = s.counts;
    return s.a + ' ' + c.a + ' · ' + s.b + ' ' + c.b + (c.unknown ? ' (' + c.unknown + ' not sure)' : '');
  }

  if (typeof document === 'undefined') return { battleChip, fitnessChip, splitLine };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', 'mini', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const st = () => (typeof S !== 'undefined' && S.status) || {};
  const fm = () => st().funModes || null;
  const css = document.createElement('style');
  css.textContent = `
    .fm-bar { display: flex; gap: 6px; padding: 3px 8px; align-items: center; min-width: 0; }
    .fm-bar[hidden] { display: none; }
    .fm-chip { font-size: 11px; letter-spacing: .08em; padding: 2px 8px; border: 1px solid var(--line); background: transparent; color: var(--fg); white-space: nowrap; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; align-self: center; }
    .fm-chip[hidden] { display: none; }
    .fm-chip.green { border-color: #34c759; color: #34c759; }
    .fm-chip.amber { border-color: #ffb000; color: #ffb000; }
    .fm-chip.red { background: #d0021b; border-color: #d0021b; color: #fff; }
    .fm-panel { position: fixed; right: 8px; top: 72px; z-index: 50; background: var(--bg); border: 1px solid var(--fg); padding: 8px; display: flex; flex-wrap: wrap; gap: 6px; max-width: calc(100vw - 16px); }
    .fm-panel[hidden] { display: none; }
    #battleBox, #fitnessBox, #partyBox, #shareCardBox { display: grid; gap: 8px; max-width: 560px; }
    #battleBox label, #fitnessBox label, #partyBox label { display: flex; gap: 8px; align-items: center; font-size: 13px; flex-wrap: wrap; }
    #battleBox input[type=text] { font: inherit; font-size: 13px; padding: 5px 7px; min-width: 0; flex: 1 1 12ch; }
    #b2bSplit .fm-row { display: flex; gap: 8px; border-top: 1px solid var(--line); padding: 4px 0; font-size: 13px; min-width: 0; }
    #b2bSplit .fm-row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    #b2bSplit .fm-row b { flex: 0 0 auto; font-weight: 600; }`;
  document.head.appendChild(css);

  const tap = async (path, body) => { try { const r = await post(path, body || {}); return r; } catch (e) { return null; } };

  // ---- 1: the chips ----
  const bar = el('div', 'fm-bar'); bar.hidden = true;
  const bChip = el('button', 'fm-chip'); bChip.type = 'button'; bChip.hidden = true; bChip.title = 'BATTLE: the round now';
  const fChip = el('button', 'fm-chip'); fChip.type = 'button'; fChip.hidden = true; fChip.title = 'FITNESS: the tempo against the zone';
  bar.append(bChip, fChip);
  const bPanel = el('div', 'fm-panel'); bPanel.hidden = true;
  bPanel.append(btn('START ROUND', () => tap('/api/battle/round')), btn('END ROUND', () => tap('/api/battle/end')),
    btn('SWAP', () => tap('/api/battle/swap', {})), btn('+ 1 MIN', () => tap('/api/battle/plus', { mins: 1 })),
    btn('CLOSE VOTE', () => tap('/api/battle/close')), btn('CLOSE', () => { bPanel.hidden = true; }));
  const fPanel = el('div', 'fm-panel'); fPanel.hidden = true;
  fPanel.append(btn('START', () => tap('/api/fitness/start', { drop: false })), btn('START ON THE DROP', () => tap('/api/fitness/start', { drop: true })),
    btn('PAUSE', () => tap('/api/fitness/pause', { on: true })), btn('GO ON', () => tap('/api/fitness/pause', { on: false })),
    btn('STOP', () => tap('/api/fitness/stop')), btn('CLOSE', () => { fPanel.hidden = true; }));
  document.body.append(bPanel, fPanel);
  bChip.addEventListener('click', () => { bPanel.hidden = !bPanel.hidden; fPanel.hidden = true; });
  fChip.addEventListener('click', () => { fPanel.hidden = !fPanel.hidden; bPanel.hidden = true; });
  function place() {
    if (bar.parentNode) return;
    const at = document.getElementById('alert'), h = document.querySelector('header');
    if (at && at.parentNode) at.parentNode.insertBefore(bar, at);
    else if (h && h.parentNode) h.parentNode.insertBefore(bar, h.nextSibling);
  }
  let bv = null, fv = null, busy = false;
  async function poll() {
    const m = fm();
    if (busy) return;
    busy = true;
    try {
      bv = m && m.battle ? await (await fetch('/api/battle', { cache: 'no-store' })).json() : null;
      fv = m && m.fitness ? await (await fetch('/api/fitness', { cache: 'no-store' })).json() : null;
    } catch (e) { /* the next second */ } finally { busy = false; }
    paint();
  }
  function paint() {
    place();
    const b = battleChip(bv), f = fitnessChip(fv);
    bChip.hidden = !b; fChip.hidden = !f;
    if (b) { bChip.textContent = b.text; bChip.className = 'fm-chip ' + b.cls; }
    if (f) { fChip.textContent = f.text; fChip.className = 'fm-chip ' + f.cls; }
    if (!b) bPanel.hidden = true;
    if (!f) fPanel.hidden = true;
    bar.hidden = !b && !f;
    if (!bar.hidden) { const r = bar.getBoundingClientRect(); bPanel.style.top = fPanel.style.top = Math.round(r.bottom + 4) + 'px'; }
  }
  setInterval(() => { try { poll(); } catch (e) { /* never stops the page */ } }, 1000);

  // ---- 2: the owner's cards (settings through ALL SETTINGS' own route) ----
  async function settings() {
    try { const r = await fetch('/api/settings', { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(), v = {}; (j.list || []).forEach(x => { if (x && x.key) v[x.key] = x.value; }); return v; } catch (e) { return null; }
  }
  async function set(key, value, note) {
    const r = await tap('/api/settings/set', { key, value });
    const j = r ? await r.json().catch(() => ({})) : {};
    if (note) note.textContent = r && r.ok ? 'Saved.' : (j.error || "Didn't save (the owner's password).");
  }
  function check(id, label) { const l = el('label', 'check'), i = el('input'); i.type = 'checkbox'; i.id = id; l.append(i, document.createTextNode(' ' + label)); return l; }
  function pick(id, label, opts, unit) {
    const l = el('label'), s = el('select'); s.id = id;
    opts.forEach(o => { const x = el('option', null, o + (unit || '')); x.value = String(o); s.appendChild(x); });
    l.append(document.createTextNode(label + ' '), s); return l;
  }
  function wire(box, keys) {
    const note = el('div', 'note'); note.setAttribute('role', 'status'); box.appendChild(note);
    settings().then(v => {
      if (!v) { note.textContent = 'Unlock to set this up.'; return; }
      keys.forEach(([id, key]) => { const e = $(id); if (!e || v[key] == null) return; if (e.type === 'checkbox') e.checked = !!v[key]; else e.value = String(v[key]); });
    });
    keys.forEach(([id, key]) => { const e = $(id); if (e) e.addEventListener('change', () => set(key, e.type === 'checkbox' ? e.checked : e.value, note)); });
    return note;
  }

  const bb = $('battleBox');
  if (bb) {
    bb.append(el('div', 'note', 'Two DJs, timed rounds, then the crowd votes by QR. The round clock is green, amber in the last minute, red at time; then the vote opens on the TV. A ROUND ENDS (ALL SETTINGS): at the timer, or at the end of the track on air.'),
      check('fmBOn', 'BATTLE ON'), check('fmBVote', 'CROWD VOTE AFTER EACH ROUND'),
      pick('fmBMins', 'MINUTES PER ROUND', [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 30], ' MIN'), pick('fmBRounds', 'ROUNDS', [1, 2, 3, 4, 5, 6, 7, 8, 9]),
      pick('fmBVoteSecs', 'VOTE OPEN FOR', [30, 45, 60, 90, 120], ' S'));
    const names = el('div', 'buttons');
    const inp = (id, ph) => { const i = el('input'); i.type = 'text'; i.id = id; i.placeholder = ph; i.maxLength = 32; return i; };
    const la = el('label'); la.append(document.createTextNode('A '), inp('fmBA', 'Name'), document.createTextNode(' DECKS '), inp('fmBDA', '1 2'));
    const lb = el('label'); lb.append(document.createTextNode('B '), inp('fmBB', 'Name'), document.createTextNode(' DECKS '), inp('fmBDB', '3 4'));
    names.append(btn('SAVE NAMES', async () => {
      const r = await tap('/api/battle/setup', { a: $('fmBA').value, b: $('fmBB').value, decksA: $('fmBDA').value, decksB: $('fmBDB').value });
      $('fmBSay').textContent = r && r.ok ? 'Saved.' : "Didn't save (crew code or the owner).";
    }), btn('START ROUND', () => tap('/api/battle/round')), btn('RESET', () => tap('/api/battle/reset')));
    const tv = el('a', 'btn', 'OPEN THE BATTLE SCREEN'); tv.href = 'battle.html'; tv.target = '_blank'; tv.rel = 'noopener';
    names.append(tv);
    bb.append(el('div', 'note', 'Decks: which players each DJ uses. Leave blank and use SWAP on the BATTLE chip to say who is on.'), la, lb, names);
    const say = el('div', 'note'); say.id = 'fmBSay'; say.setAttribute('role', 'status'); bb.append(say);
    wire(bb, [['fmBOn', 'battle.on'], ['fmBVote', 'battle.vote'], ['fmBMins', 'battle.mins'], ['fmBRounds', 'battle.rounds'], ['fmBVoteSecs', 'battle.voteSecs']]);
    fetch('/api/battle', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => {
      if (!v) return;
      if (v.a !== 'A') $('fmBA').value = v.a; if (v.b !== 'B') $('fmBB').value = v.b;
      $('fmBDA').value = (v.decksA || []).join(' '); $('fmBDB').value = (v.decksB || []).join(' ');
    }).catch(() => {});
  }

  const fb = $('fitnessBox');
  if (fb) {
    fb.append(el('div', 'note', 'For a class: the BPM zone for the instructor (TOO SLOW, ON TARGET, TOO FAST) and an interval timer. It reads the deck on air, or the tempo by ear.'),
      check('fmFOn', 'FITNESS ON'),
      pick('fmFLow', 'ZONE FROM', [80, 90, 100, 110, 115, 120, 122, 124, 125, 126, 128, 130, 135, 140, 150, 160, 170], ' BPM'),
      pick('fmFHigh', 'TO', [90, 100, 110, 115, 120, 125, 126, 128, 130, 132, 135, 140, 145, 150, 160, 170, 180], ' BPM'),
      pick('fmFWork', 'WORK', [20, 30, 40, 45, 60, 90, 120, 180, 240, 300], ' S'), pick('fmFRest', 'REST', [0, 10, 15, 20, 30, 45, 60, 90, 120], ' S'),
      pick('fmFRounds', 'ROUNDS', [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20]), check('fmFDrop', 'START ON THE DROP'));
    const tv = el('a', 'btn', 'OPEN THE FITNESS SCREEN'); tv.href = 'fitness.html'; tv.target = '_blank'; tv.rel = 'noopener';
    const row = el('div', 'buttons'); row.append(tv); fb.append(row);
    wire(fb, [['fmFOn', 'fitness.on'], ['fmFLow', 'fitness.low'], ['fmFHigh', 'fitness.high'], ['fmFWork', 'fitness.work'], ['fmFRest', 'fitness.rest'], ['fmFRounds', 'fitness.rounds'], ['fmFDrop', 'fitness.onDrop']]);
  }

  const pb = $('partyBox');
  if (pb) {
    pb.append(el('div', 'note', 'The TV shows each track as it goes on air, calm, with the night so far underneath. With HIDE IDS on, a hidden track shows as ID.'),
      check('fmPOn', 'LISTENING PARTY ON'), check('fmPDj', "THE DJ'S NAME ON THE CARD"));
    const tv = el('a', 'btn', 'OPEN THE LISTENING PARTY SCREEN'); tv.href = 'party.html'; tv.target = '_blank'; tv.rel = 'noopener';
    const row = el('div', 'buttons'); row.append(tv); pb.append(row);
    wire(pb, [['fmPOn', 'party.on'], ['fmPDj', 'party.dj']]);
  }

  // ---- 3: WHO PLAYED, the B2B split ----
  const sp = $('b2bSplit');
  let spSig = '';
  async function split() {
    if (!sp) return;
    const night = typeof viewNight !== 'undefined' && viewNight && viewNight !== '__all' ? viewNight : '';
    const m = fm();
    if (!night && !(m && m.battle)) { sp.hidden = true; spSig = ''; return; }
    let j = null;
    try { const r = await fetch('/api/battle/split' + (night ? '?night=' + encodeURIComponent(night) : ''), { cache: 'no-store' }); if (r.ok) j = await r.json(); } catch (e) { /* keep */ }
    if (!j || !j.rows || !j.rows.length) { sp.hidden = true; spSig = ''; return; }
    const sig = night + '/' + j.rows.length + '/' + splitLine(j);
    if (sig === spSig) return;
    spSig = sig;
    sp.replaceChildren(el('small', null, 'B2B · WHO PLAYED WHAT'), el('div', null, splitLine(j)));
    j.rows.slice(-30).forEach(x => {
      const d = el('div', 'fm-row');
      d.append(el('b', null, x.who === 'a' ? j.a : x.who === 'b' ? j.b : '?'), el('span', null, (x.artist ? x.artist + ' - ' : '') + (x.title || '')));
      sp.appendChild(d);
    });
    sp.hidden = false;
  }
  setInterval(() => { try { split(); } catch (e) { /* never stops the page */ } }, 15000);
  setTimeout(split, 2500);
  return { battleChip, fitnessChip, splitLine };
})();
if (typeof module !== 'undefined') module.exports = FunModes;
