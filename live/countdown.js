'use strict';
/*
 * #267 MIDNIGHT COUNTDOWN (core/Countdown.java). Off until the owner turns it on (STATUS → MIDNIGHT COUNTDOWN).
 *   Countdown.start('dash')  the DJ's dashboard: one calm line (MIDNIGHT IN 9:59 ... 0:08, then HAPPY NEW YEAR), folded
 *                            by THE LINE RULE (lines.js) like MOMENTS; never over the decks. + the owner's card.
 *   Countdown.start('tv')    a TV screen (NOW PLAYING, NEXT UP, HOUSE SCREEN, MY SCREEN, COUNTER CARD, COMING UP ...):
 *                            the last N seconds big over the page, then the words for a while. Sized from the screen
 *                            (vw / vh), so it fits a phone, a TV, an LED wall. NIGHT SAFETY's covers stay on top.
 *   Countdown.start('stage') STAGE CLOCK: a line above the crew calls (like MOMENTS). 'crew': a COUNTDOWN row on the
 *                            CREW SCREEN. 'line': a small box at the top left (any other page). The crew keeps its calls in sight.
 * The box's clock counts, never the screen's own: each answer carries the box's `now`, and the page keeps the skew.
 * ?countdown=test on any of these pages runs a pretend one (13 s) on that screen only; ?countdown=0 = never here.
 * #274 BARS TO GO (owner's pick, off by default): the DJ's line adds "· 32 BARS" at the tempo playing now (dash only).
 * ?countdown=test&bars=124 tries it (a pretend 63 s at 124 BPM).
 * #282 FUN ROUND (owner's picks, off by default; core/NewYear.java): THE YEAR ON THE TV (after the New Year's words,
 * the year that just ended on this box for 30 s: nights, hours, tracks, BOO in a party hat; a title only with the
 * owner's MOST PLAYED) and FIRST TRACK OF THE YEAR (a tag on its row in PLAYED). ?countdown=test&year=1 tries the card.
 * Text nodes only. Own file: if it fails, every page carries on without it. Pure parts run under Node.
 */
const Countdown = (() => {
  /** Where we are, as the box's Countdown.phase. Pure. */
  function phase(v, now) {
    if (!v || !v.on || typeof v.at !== 'number') return 'off';
    const left = v.at - now;
    if (left <= -v.hold * 1000) return 'past';
    if (left <= 0) return 'done';
    if (left <= v.big * 1000) return 'big';
    if (left <= v.lead * 60000) return 'lead';
    return 'wait';
  }
  /** Whole seconds to go, rounded up (the box's secsLeft). Pure. */
  function secs(at, now) { const l = at - now; return l > 0 ? Math.ceil(l / 1000) : -Math.floor(-l / 1000); }
  /** "MIDNIGHT IN 9:59". Pure. */
  function leadLine(name, s) { s = Math.max(0, s); return name + ' IN ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  /** #274 BARS TO GO: whole 4-beat bars left at this tempo (rounded up, the box's Countdown.bars); null = none. Pure. */
  function bars(s, bpm) { return typeof bpm === 'number' && bpm > 0 && s > 0 ? Math.ceil(s * bpm / 240 - 1e-9) : null; }
  /** The DJ's line: + " · 32 BARS" when the owner turned BARS TO GO on and a tempo is playing. Pure. */
  function djLine(v, s) {
    const n = v && v.barsOn ? bars(s, v.bpm) : null;
    return leadLine(v.name, s) + (n == null ? '' : ' \u00b7 ' + n + (n === 1 ? ' BAR' : ' BARS'));
  }
  /** #282 THE YEAR ON THE TV: up from the end of the words for the card's seconds (30). Pure. */
  function yearUp(v, now) {
    if (!v || !v.yearCard || typeof v.at !== 'number') return false;
    const from = v.at + v.hold * 1000;
    return now >= from && now < from + (v.yearCard.secs || 30) * 1000;
  }
  /** #282: the PLAYED row's tag for a night ({label} kept by the box), matched by start ms and deck. Pure. */
  function firstFor(firsts, at, player) {
    return (firsts || []).find(f => f && f.at === at && f.player === player) || null;
  }
  /** BOO in a party hat (THE YEAR ON THE TV). */
  const PARTY = ['   /\\   ', '  /__\\  ', '  .--.  ', ' / ^^ \\ ', '|      |', ' \\/\\/\\/ '];
  /** What a screen shows now: {kind: 'none'|'line'|'big'|'words', text}. mode = dash | tv | line. Pure. */
  function show(v, now, mode) {
    const p = phase(v, now);
    if (p === 'past' && mode === 'tv' && yearUp(v, now)) return { kind: 'year', text: '' }; // #282
    if (p === 'off' || p === 'wait' || p === 'past') return { kind: 'none', text: '' };
    const s = secs(v.at, now);
    if (p === 'done') return { kind: mode === 'tv' ? 'words' : 'line', text: v.label || '' };
    const line = mode === 'dash' ? djLine(v, s) : leadLine(v.name, s); // #274: bars only on the DJ's own screen
    if (p === 'big') return mode === 'tv' ? { kind: 'big', text: String(Math.max(1, s)) } : { kind: 'line', text: line };
    return mode === 'tv' ? { kind: 'none', text: '' } : { kind: 'line', text: line };
  }
  /** A font size (in vmin-free px) so `text` fits one line of a w x h screen. Pure. */
  function fit(text, w, h, big) {
    const n = Math.max(1, String(text).length);
    const byW = (w * 0.92) / (n * 0.62);
    return Math.max(12, Math.floor(Math.min(byW, h * (big ? 0.62 : 0.3))));
  }
  /** The words on a tall screen (a phone, a portrait TV): one word a line when that is bigger. {text, size}. Pure. */
  function layout(text, w, h, big) {
    const one = fit(text, w, h, big), words = String(text).split(' ').filter(Boolean);
    if (big || words.length < 2 || h <= w) return { text: String(text), size: one };
    const n = Math.max(...words.map(x => x.length));
    const size = Math.max(12, Math.floor(Math.min((w * 0.92) / (n * 0.62), (h * 0.8) / (words.length * 1.15))));
    return size > one ? { text: words.join('\n'), size } : { text: String(text), size: one };
  }
  if (typeof document === 'undefined') return { phase, secs, leadLine, bars, djLine, show, fit, layout, yearUp, firstFor, PARTY };

  const q = location.search;
  if (/[?&]countdown=0\b/.test(q)) return { phase, secs, leadLine, bars, djLine, show, fit, layout, yearUp, firstFor, PARTY, start() {} };
  const testing = /[?&]countdown=test\b/.test(q);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const css = document.createElement('style');
  css.textContent = `
    .cd-line[hidden], .cd-cover[hidden] { display: none !important; }
    .cd-dash { margin: 8px 16px 0; padding: 4px 10px; border-left: 3px solid var(--fg, #fff); font-weight: 600; letter-spacing: .06em; font-variant-numeric: tabular-nums; }
    .cd-dash small { color: var(--grey, #9a9a9a); font-weight: 400; margin-left: .8em; letter-spacing: .02em; }
    body.ln-small .cd-dash { margin: 3px 10px 0; padding: 1px 8px; font-size: 12px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cd-stage { font-size: 4.2cqh; font-weight: 600; letter-spacing: .06em; color: var(--fg, #fff); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cd-stage small { display: none; }
    .cd-row[hidden] { display: none !important; }
    .cd-top { position: fixed; top: 1.2vh; left: 2vw; z-index: 2147479000; font-size: 2.6vh; font-weight: 600; letter-spacing: .06em; color: #fff; background: #000;
      border: 2px solid #fff; padding: .3vh 1vw; white-space: nowrap; max-width: 60vw; overflow: hidden; text-overflow: ellipsis;
      font-family: "JetBrains Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .cd-cover { position: fixed; inset: 0; z-index: 2147479500; background: #000; color: #fff; display: flex; flex-direction: column;
      align-items: center; justify-content: center; text-align: center; pointer-events: none; overflow: hidden;
      font-family: "JetBrains Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .cd-cover .cd-name { font-size: min(6vh, 6vw); letter-spacing: .2em; color: #9a9a9a; margin-bottom: 1vh; white-space: nowrap; }
    .cd-cover .cd-big { font-weight: 700; line-height: 1.1; white-space: pre; }
    .cd-cover.words .cd-big { letter-spacing: .04em; }
    .cd-year { display: flex; flex-direction: column; align-items: center; gap: min(2.4vh, 2vw); max-width: 92vw; }
    .cd-year[hidden], .cd-year [hidden] { display: none !important; }
    .cd-year pre { margin: 0; font-size: min(2.6vh, 2.4vw); line-height: 1.05; }
    .cd-year .cy-head { font-size: min(7vh, 6.4vw); font-weight: 700; letter-spacing: .12em; white-space: nowrap; }
    .cd-year .cy-nums { display: flex; flex-wrap: wrap; justify-content: center; gap: min(2vh, 5vw) min(6vh, 6vw); }
    .cd-year .cy-nums div { display: flex; flex-direction: column; align-items: center; }
    .cd-year .cy-nums b { font-size: min(11vh, 10vw); line-height: 1; }
    .cd-year .cy-nums small, .cd-year .cy-top small { font-size: min(2.4vh, 3vw); letter-spacing: .16em; color: #9a9a9a; }
    .cd-year .cy-top { font-size: min(3.4vh, 3.6vw); max-width: 90vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cd-year .cy-line { font-size: min(3vh, 3.4vw); letter-spacing: .12em; color: #9a9a9a; }
    .cd-card .cd-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 6px 0; }
    .cd-card label { font-size: 11px; letter-spacing: .08em; color: var(--grey, #9a9a9a); }
    .cd-card input { width: 11em; }
    .cd-card .warn { color: var(--amber, #e0a040); }`;
  document.head.appendChild(css);

  let v = null, ov = null, skew = 0; // v = what the screens show; ov = the owner's card (picks + words)
  const boxNow = () => Date.now() - skew;
  async function load(owner) {
    if (testing && !owner) return;
    const t0 = Date.now();
    try {
      const r = await fetch('/api/countdown' + (owner ? '?owner=1' : ''), { cache: 'no-store' });
      if (!r.ok) { if (r.status === 404 && !owner) v = null; return; }
      const j = await r.json(), t1 = Date.now();
      if (typeof j.now === 'number') skew = (t0 + t1) / 2 - j.now;
      if (owner) ov = j;
      if (!testing) v = j;
    } catch (e) { /* keep the last reading */ }
  }
  if (testing) {
    const tb = /[?&]bars=(\d{2,3})\b/.exec(q); // #274: ?countdown=test&bars=124 tries BARS TO GO at 124 BPM
    v = { on: true, at: Date.now() + (tb ? 63000 : 13000), name: 'MIDNIGHT', label: 'HAPPY NEW YEAR', big: 10, hold: 15, lead: 10, barsOn: !!tb, bpm: tb ? Number(tb[1]) : null };
    if (/[?&]year=1\b/.test(q)) { // #282: ?countdown=test&year=1 tries THE YEAR ON THE TV (pretend numbers; a title with &titles=1)
      const y = new Date().getFullYear() - (new Date().getMonth() === 0 ? 1 : 0);
      v.at = Date.now() + 4000; v.hold = 5;
      v.yearCard = { year: y, next: y + 1, nums: [{ k: 'NIGHTS', v: '48' }, { k: 'HOURS', v: '212' }, { k: 'TRACKS', v: '3,112' }],
        top: /[?&]titles=1\b/.test(q) ? 'A PRETEND TRACK - A PRETEND ARTIST' : null, line: 'THANK YOU FOR DANCING. HELLO ' + (y + 1) + '.', secs: 30 };
    }
  }

  function every(fn, owner) {
    load(owner).then(() => { try { fn(); } catch (e) {} });
    setInterval(() => { if (!document.hidden) load(owner); }, 10000);
    setInterval(() => { try { fn(); } catch (e) {} }, 100);
  }

  function lineBox(cls) {
    const box = el('div', 'cd-line ' + cls); box.hidden = true; box.setAttribute('role', 'status');
    const b = el('b'), small = el('small');
    box.append(b, small);
    return { box, draw(mode) {
      const s = show(v, boxNow(), mode), t = s.kind === 'line' ? s.text : '';
      box.hidden = !t;
      if (b.textContent !== t) b.textContent = t;
      // Honest about the clock: the DJ sees it on the line itself, never silently.
      const warn = t && mode === 'dash' && v && v.clockSure === false ? "BOX CLOCK NOT CONFIRMED" : '';
      if (small.textContent !== warn) small.textContent = warn;
      small.hidden = !warn;
    } };
  }

  function cover() {
    const c = el('div', 'cd-cover'); c.hidden = true; c.setAttribute('aria-live', 'polite');
    const name = el('div', 'cd-name'), big = el('div', 'cd-big'), yc = el('div', 'cd-year'); yc.hidden = true;
    c.append(name, big, yc);
    document.body.appendChild(c);
    let lastKey = '';
    function year(card) { // #282 THE YEAR ON THE TV: text nodes only
      yc.textContent = '';
      yc.appendChild(el('pre', null, PARTY.join('\n')));
      yc.appendChild(el('div', 'cy-head', card.year + ' ON THIS BOX'));
      const n = el('div', 'cy-nums');
      (card.nums || []).forEach(x => { const d = el('div'); d.append(el('b', null, String(x.v)), el('small', null, String(x.k))); n.appendChild(d); });
      yc.appendChild(n);
      if (card.top) { const t = el('div', 'cy-top'); t.append(el('small', null, 'MOST PLAYED  '), document.createTextNode(String(card.top))); yc.appendChild(t); }
      yc.appendChild(el('div', 'cy-line', String(card.line || '')));
    }
    return () => {
      const s = show(v, boxNow(), 'tv');
      const on = s.kind === 'big' || s.kind === 'words' || s.kind === 'year';
      if (c.hidden === on) c.hidden = !on;
      if (!on) { lastKey = ''; return; }
      const w = innerWidth, h = innerHeight, key = s.kind + '|' + s.text + '|' + w + 'x' + h + (s.kind === 'year' ? JSON.stringify(v.yearCard) : '');
      if (key === lastKey) return;
      lastKey = key;
      c.classList.toggle('year', s.kind === 'year');
      yc.hidden = s.kind !== 'year'; big.hidden = s.kind === 'year';
      if (s.kind === 'year') { name.hidden = true; year(v.yearCard); return; }
      c.classList.toggle('words', s.kind === 'words');
      const nm = s.kind === 'big' ? (v.name || '') : '';
      if (name.textContent !== nm) name.textContent = nm;
      name.hidden = !nm;
      const lay = layout(s.text, w, h, s.kind === 'big');
      big.textContent = lay.text;
      big.style.fontSize = lay.size + 'px';
    };
  }

  // ---------- the owner's card: STATUS → MIDNIGHT COUNTDOWN ----------
  function card() {
    const host = document.getElementById('countdownBox');
    if (!host) return;
    let built = false, note = null, lines = null, sw = null;
    const ids = { when: null, label: null, big: null, hold: null, lead: null, hs: null, bars: null, first: null, year: null, yt: null };
    async function send(body) {
      let r;
      try { r = typeof post === 'function' ? await post('/api/countdown', body) : await fetch('/api/countdown', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch (e) { if (note) note.textContent = 'No answer from the box.'; return; }
      if (r.status === 401) return; // the lock opened; tap again once it's in
      const j = await r.json().catch(() => ({}));
      if (note) { note.textContent = r.ok ? 'Saved.' : (j.error || "That needs the owner's password."); setTimeout(() => { if (note) note.textContent = ''; }, 6000); }
      if (r.ok) { await load(true); draw(); }
    }
    function sel(label, key, list, unit) {
      const w = el('label', null, label + ' ');
      const s = el('select'); s.setAttribute('aria-label', label);
      list.forEach(n => { const o = el('option', null, n + unit); o.value = String(n); s.appendChild(o); });
      s.addEventListener('change', () => send({ [key]: Number(s.value) }));
      w.appendChild(s);
      return { w, s };
    }
    function build() {
      if (built || !ov || !ov.choices) return;
      built = true;
      host.classList.add('cd-card');
      host.appendChild(el('div', 'note', "For New Year's Eve, or any moment you pick. The DJ gets a calm MIDNIGHT IN 9:59 line, the TV screens count the last seconds big, then show your words. Off until you turn it on."));
      const r1 = el('div', 'cd-row');
      sw = el('button', null, 'MIDNIGHT COUNTDOWN: OFF'); sw.type = 'button'; sw.id = 'cdSwitch';
      sw.addEventListener('click', () => send({ on: !(ov.pick && ov.pick.on) }));
      r1.appendChild(sw); host.appendChild(r1);
      const f = el('form', 'cd-row');
      ids.when = el('input'); ids.when.id = 'cdWhen'; ids.when.placeholder = 'WHEN: blank = midnight'; ids.when.maxLength = 16; ids.when.autocomplete = 'off'; ids.when.setAttribute('aria-label', 'When (blank = midnight into January 1st, or 00:30, or 2027-03-07 21:00)');
      ids.label = el('input'); ids.label.id = 'cdLabel'; ids.label.placeholder = 'THE WORDS AFTER'; ids.label.maxLength = 24; ids.label.autocomplete = 'off'; ids.label.setAttribute('aria-label', 'The words after');
      const save = el('button', null, 'SAVE'); save.type = 'submit';
      f.append(ids.when, ids.label, save);
      f.addEventListener('submit', e => { e.preventDefault(); send({ when: ids.when.value.trim(), label: ids.label.value.trim() }); });
      host.appendChild(f);
      const r2 = el('div', 'cd-row');
      const b = sel('BIG FOR THE LAST', 'big', ov.choices.big, ' S'), h = sel('WORDS STAY', 'hold', ov.choices.hold, ' S'), l = sel("DJ'S LINE FROM", 'lead', ov.choices.lead, ' MIN');
      ids.big = b.s; ids.hold = h.s; ids.lead = l.s;
      r2.append(b.w, h.w, l.w); host.appendChild(r2);
      const r3 = el('div', 'cd-row');
      ids.hs = el('button', 'mini', "USE HARD STOP'S TIME: ON"); ids.hs.type = 'button';
      ids.hs.addEventListener('click', () => send({ useHardStop: !(ov.pick && ov.pick.useHardStop) }));
      ids.bars = el('button', 'mini', 'BARS TO GO: OFF'); ids.bars.type = 'button'; ids.bars.id = 'cdBars'; // #274
      ids.bars.title = "The DJ's line also says how many bars are left at the tempo playing now.";
      ids.bars.addEventListener('click', () => send({ bars: !(ov.pick && ov.pick.bars) }));
      // #282 FUN ROUND: two small delights, each off by default
      ids.first = el('button', 'mini', 'FIRST TRACK OF THE YEAR: OFF'); ids.first.type = 'button'; ids.first.id = 'cdFirst';
      ids.first.title = 'The track on air when it lands gets a FIRST TRACK OF ... tag in PLAYED and a line on the END OF NIGHT card.';
      ids.first.addEventListener('click', () => send({ first: !(ov.fun && ov.fun.first) }));
      ids.year = el('button', 'mini', 'THE YEAR ON THE TV: OFF'); ids.year.type = 'button'; ids.year.id = 'cdYear';
      ids.year.title = "After the New Year's words, the TVs show the year on this box for 30 seconds: nights, hours, tracks. No titles.";
      ids.year.addEventListener('click', () => send({ year: !(ov.fun && ov.fun.year) }));
      ids.yt = el('button', 'mini', 'WITH THE MOST PLAYED: OFF'); ids.yt.type = 'button'; ids.yt.id = 'cdYearTitles';
      ids.yt.title = "THE YEAR ON THE TV also names the year's most played track (a hidden ID stays ID - ID).";
      ids.yt.addEventListener('click', () => send({ yearTitles: !(ov.fun && ov.fun.yearTitles) }));
      const r4 = el('div', 'cd-row'); r4.append(ids.first, ids.year, ids.yt);
      const tryYear = el('a', 'btn mini', 'TRY THE YEAR CARD'); tryYear.href = 'tv.html?countdown=test&year=1'; tryYear.target = '_blank'; tryYear.rel = 'noopener';
      r4.appendChild(tryYear);
      const tryIt = el('a', 'btn mini', 'TRY IT ON A SCREEN'); tryIt.href = 'tv.html?countdown=test'; tryIt.target = '_blank'; tryIt.rel = 'noopener';
      r3.append(ids.hs, ids.bars, tryIt); host.appendChild(r3); host.appendChild(r4);
      lines = el('div', 'note'); lines.id = 'cdLines'; host.appendChild(lines);
      note = el('div', 'note'); note.id = 'cdNote'; note.setAttribute('role', 'status'); host.appendChild(note);
    }
    function draw() {
      build();
      if (!built || !ov || !ov.pick) return;
      const p = ov.pick;
      sw.textContent = 'MIDNIGHT COUNTDOWN: ' + (p.on ? 'ON' : 'OFF');
      sw.classList.toggle('on', !!p.on);
      ids.hs.textContent = "USE HARD STOP'S TIME: " + (p.useHardStop ? 'ON' : 'OFF');
      ids.bars.textContent = 'BARS TO GO: ' + (p.bars ? 'ON' : 'OFF');
      const fun = ov.fun || {}; // #282
      ids.first.textContent = 'FIRST TRACK OF THE YEAR: ' + (fun.first ? 'ON' : 'OFF');
      ids.year.textContent = 'THE YEAR ON THE TV: ' + (fun.year ? 'ON' : 'OFF');
      ids.yt.textContent = 'WITH THE MOST PLAYED: ' + (fun.yearTitles ? 'ON' : 'OFF');
      ids.yt.hidden = !fun.year;
      if (document.activeElement !== ids.when && ids.when.value !== p.when) ids.when.value = p.when;
      if (document.activeElement !== ids.label && ids.label.value !== p.label) ids.label.value = p.label;
      [['big', ids.big], ['hold', ids.hold], ['lead', ids.lead]].forEach(([k, s]) => { if (document.activeElement !== s && s.value !== String(p[k])) s.value = String(p[k]); });
      const want = (ov.ownerLines || []).join('\n');
      if (lines.dataset.t !== want) {
        lines.dataset.t = want; lines.textContent = '';
        (ov.ownerLines || []).forEach(t => lines.appendChild(el('div', /^THE BOX'S CLOCK ISN'T|^THAT TIME|^That time/.test(t) ? 'warn' : null, t)));
      }
    }
    load(true).then(draw);
    setInterval(() => { if (!document.hidden && host.offsetParent !== null) load(true).then(draw); }, 15000);
  }

  // ---------- #282 FIRST TRACK OF THE YEAR: a tag on its row in PLAYED (owner's pick; the box keeps which row) ----------
  function played() {
    if (typeof renderPlayed !== 'function' || typeof playedList !== 'function') return;
    let sig = '[]';
    const tag = () => {
      const list = document.getElementById('playedList'), fs = (v && v.firsts) || [];
      if (!list || !fs.length) return;
      list.querySelectorAll('li[data-at]').forEach(li => {
        const f = firstFor(fs, Number(li.dataset.at), Number(li.dataset.p)), what = li.querySelector('.what');
        if (!f || !what || what.querySelector('.cd-first')) return;
        const t = el('span', 'cd-first', f.label);
        t.style.cssText = 'display:block;color:var(--fg,#fff);font-weight:600;letter-spacing:.06em;font-size:.75em;overflow:hidden;text-overflow:ellipsis'; // its own line: never cut by a long title
        what.appendChild(t);
      });
    };
    const orig = renderPlayed;
    renderPlayed = function () { orig.apply(this, arguments); try { tag(); } catch (e) { /* PLAYED as it was */ } };
    setInterval(() => {
      const s = JSON.stringify((v && v.firsts) || []);
      if (s !== sig) { sig = s; try { renderPlayed(); } catch (e) {} }
    }, 5000);
  }

  function start(mode) {
    try {
      if (mode === 'dash') {
        const l = lineBox('cd-dash'); l.box.id = 'countdownNow';
        const at = document.getElementById('momentNow') || document.getElementById('boothAsks');
        if (at) at.after(l.box); else document.body.appendChild(l.box);
        every(() => l.draw('dash'));
        card();
        played();
      } else if (mode === 'stage') {
        const l = lineBox('cd-stage');
        const at = document.getElementById('calls');
        if (at) at.before(l.box); else { l.box.className = 'cd-line cd-top'; document.body.appendChild(l.box); }
        every(() => l.draw('line'));
      } else if (mode === 'crew') {
        // a row like MOMENTS' (the crew keeps its calls in sight): COUNTDOWN · MIDNIGHT · IN 0:08
        const row = el('div', 'row cd-row'); row.hidden = true;
        const b = el('b'), sp = el('span');
        row.append(el('small', null, 'COUNTDOWN'), b, sp);
        const at = document.getElementById('dropRow');
        if (at) at.after(row); else return;
        every(() => {
          const s = show(v, boxNow(), 'line'), t = s.kind === 'line' ? s.text : '';
          row.hidden = !t;
          const i = t.lastIndexOf(' IN ');
          const name = i > 0 ? t.slice(0, i) : t, rest = i > 0 ? t.slice(i + 1) : '';
          if (b.textContent !== name) b.textContent = name;
          if (sp.textContent !== rest) sp.textContent = rest;
        });
      } else if (mode === 'line') {
        const l = lineBox('cd-top');
        document.body.appendChild(l.box);
        every(() => l.draw('line'));
      } else {
        every(cover());
      }
    } catch (e) { /* the page carries on */ }
  }
  return { phase, secs, leadLine, bars, djLine, show, fit, layout, yearUp, firstFor, PARTY, start };
})();
if (typeof module !== 'undefined') module.exports = Countdown;
