'use strict';
// #224 PRACTICE DECKS / REPLAY A NIGHT: the owner's panel. On the dashboard (STATUS → MORE → PRACTICE, #practiceBox) and
// as its own page (practice.html, which the Mac app opens with its key after #pk=). Pretend decks only: nothing here
// ever reaches a real player. Own file, text nodes only; the pure words run under Node.
const Practice = (() => {
  function mmss(ms) {
    if (ms == null || !isFinite(ms) || ms < 0) return '-:--';
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
  }
  /** One deck's lines, from the panel's view of it. Pure. */
  function deckWords(d) {
    if (!d || d.load === 'EMPTY') return { title: 'EMPTY', sub: 'LOAD a track from the practice crate', left: '', bpm: '', state: 'empty' };
    if (d.load === 'LOADING') return { title: 'LOADING…', sub: d.title || '', left: '', bpm: '', state: 'loading' };
    const t = d.tempo || 0;
    return {
      title: d.title, sub: d.artist || '',
      left: '-' + mmss((d.dur - d.pos) / (1 + t / 100)),
      bpm: (d.bpm != null ? d.bpm.toFixed(1) : '') + ' BPM' + (t ? ' (' + (t > 0 ? '+' : '') + t.toFixed(1) + '%)' : ''),
      state: d.playing ? (d.onAir ? 'air' : 'cue') : 'paused',
    };
  }
  /** The top line: what is running, or why it can't start. Pure. */
  function headline(v) {
    if (!v) return '';
    if (!v.on) return v.refuse || 'PRACTICE: OFF · the real night, as always.';
    if (v.kind === 'replay') return (v.label || 'REPLAY') + ' · every screen says REPLAY; the real night is kept apart.';
    return 'PRACTICE · every screen says PRACTICE; the real night is kept apart.';
  }
  /** Seconds left of a BAD NIGHT trouble, in words. Pure. */
  function trouble(t) {
    if (!t) return '';
    const on = [];
    if (t.cable) on.push('CABLE OUT ' + t.cable + ' S');
    if (t.silence) on.push('SILENCE ' + t.silence + ' S');
    if (t.flaky) on.push('FLAKY ' + t.flaky + ' S');
    return on.join(' · ');
  }
  if (typeof document === 'undefined') return { mmss, deckWords, headline, trouble };

  const box = document.getElementById('practiceBox');
  if (!box) return {};
  const KEY = (() => {
    const m = /(?:^|[#&])pk=([0-9a-f]{16,})/.exec(location.hash);
    if (m) { try { sessionStorage.setItem('practiceKey', m[1]); } catch (e) { } history.replaceState(null, '', location.pathname + location.search); return m[1]; }
    try { return sessionStorage.getItem('practiceKey') || ''; } catch (e) { return ''; }
  })();
  const own = !!document.getElementById('practicePage');

  async function call(path, body) {
    const opt = { cache: 'no-store', headers: { 'X-GhostLink-Dashboard': '1' } };
    if (KEY) opt.headers['X-Practice-Key'] = KEY;
    if (body !== undefined) { opt.method = 'POST'; opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    const r = await fetch(path, opt);
    let j = {};
    try { j = await r.json(); } catch (e) { }
    return { ok: r.ok, status: r.status, j };
  }

  const st = document.createElement('style');
  st.textContent = `
    #practiceBox { --pa: #ffb000; }
    #practiceBox .pr-line { font-weight: 600; margin: 6px 0; }
    #practiceBox .pr-line.wait { color: var(--pa); }
    #practiceBox .pr-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 6px 0; }
    #practiceBox .pr-row select { font: inherit; background: #000; color: #fff; border: 1px solid #555; padding: 6px; border-radius: 14px; max-width: 100%; }
    #practiceBox button { border-radius: 14px; }
    #practiceBox button[aria-pressed="true"] { background: #fff; color: #000; }
    #practiceBox .pr-decks { display: grid; gap: 8px; margin: 8px 0; }
    #practiceBox .pr-deck { border-left: 3px solid #333; padding: 2px 0 4px 10px; }
    #practiceBox .pr-deck.air { border-left-color: #fff; }
    #practiceBox .pr-deck.cue { border-left-color: #777; }
    #practiceBox .pr-top { display: flex; gap: 10px; align-items: baseline; min-width: 0; }
    #practiceBox .pr-n { font-size: 22px; font-weight: 700; width: 1.2em; flex: none; }
    #practiceBox .pr-t { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1; }
    #practiceBox .pr-s { color: #9a9a9a; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #practiceBox .pr-left { font-variant-numeric: tabular-nums; flex: none; }
    #practiceBox .pr-bar { position: relative; height: 4px; background: #222; border-radius: 2px; margin: 5px 0; }
    #practiceBox .pr-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #fff; border-radius: 2px; }
    #practiceBox .pr-bar b { position: absolute; top: -3px; width: 2px; height: 10px; background: var(--pa); }
    #practiceBox .pr-ctl { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
    #practiceBox .pr-ctl button { padding: 5px 9px; font-size: 12px; }
    #practiceBox .pr-ctl .pr-bpm { font-size: 12px; color: #9a9a9a; margin-left: 4px; font-variant-numeric: tabular-nums; }
    #practiceBox .pr-mixer { display: flex; gap: 18px; align-items: flex-end; padding: 8px 4px; margin: 6px 0; border-top: 1px solid #222; border-bottom: 1px solid #222; }
    #practiceBox .pr-ch { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 12px; }
    #practiceBox .pr-ch input { writing-mode: vertical-lr; direction: rtl; height: 86px; width: 26px; accent-color: #fff; }
    #practiceBox .pr-ch .on { color: #000; background: #fff; border-radius: 8px; padding: 0 5px; font-weight: 700; }
    #practiceBox .pr-ch .off { color: #555; padding: 0 5px; }
    #practiceBox .pr-trouble { color: var(--pa); font-weight: 600; min-height: 1.2em; }
    #practiceBox input[type=range].pr-seek { width: 100%; accent-color: #fff; }
    #practiceBox .pr-note { color: #9a9a9a; font-size: 12px; }
    #practiceBox .pr-err { color: #ff2a2a; min-height: 1.2em; font-size: 13px; }`;
  document.head.appendChild(st);
  box.innerHTML = `
    <div class="note">Pretend decks, or a recorded night played back, so the crew can rehearse: every screen shows it like a real night, with PRACTICE across the top. The real night's PLAYED, black box and dataset never see it.</div>
    <div class="pr-line" id="prLine" role="status"></div>
    <div class="pr-row" id="prStart">
      <button type="button" data-mode="practice">PRACTICE DECKS</button>
      <select id="prRec" aria-label="A recorded night"></select>
      <button type="button" data-mode="replay">REPLAY A NIGHT</button>
      <button type="button" data-mode="off">OFF</button>
    </div>
    <div id="prDecksPart" hidden>
      <div class="pr-row">
        <button type="button" id="prAuto" aria-pressed="false">AUTO MIX</button>
        <span class="pr-note">DECKS</span><button type="button" data-count="2">2</button><button type="button" data-count="3">3</button><button type="button" data-count="4">4</button>
      </div>
      <div class="pr-decks" id="prDecks"></div>
      <div class="pr-note">MIXER · a channel fader per deck: up = on air</div>
      <div class="pr-mixer" id="prMixer"></div>
      <div class="pr-note">BAD NIGHT · see what the screens do (the pretend decks only)</div>
      <div class="pr-row">
        <button type="button" data-trouble="cable" data-secs="20">PULL THE CABLE</button>
        <button type="button" data-trouble="silence" data-secs="20">SILENCE</button>
        <button type="button" data-trouble="flaky" data-secs="30">FLAKY LINK</button>
        <button type="button" data-trouble="clear" data-secs="5">ALL CLEAR</button>
      </div>
      <div class="pr-trouble" id="prTrouble"></div>
    </div>
    <div id="prReplayPart" hidden>
      <div class="pr-row">
        <button type="button" id="prPause">PAUSE</button>
        <button type="button" data-speed="1">1X</button><button type="button" data-speed="4">4X</button><button type="button" data-speed="30">30X</button>
        <button type="button" id="prLoop" aria-pressed="false">LOOP</button>
      </div>
      <input type="range" class="pr-seek" id="prSeek" min="0" max="1000" value="0" aria-label="Jump to a time in the night">
      <div class="pr-row"><span id="prAt">0:00</span><span class="pr-note" id="prLen"></span></div>
    </div>
    <div class="pr-err" id="prErr" role="alert"></div>`;

  let v = null, busy = false, seeking = false;
  const $p = (id) => document.getElementById(id);
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function err(t) { $p('prErr').textContent = t || ''; }

  async function load() {
    const r = await call('/api/practice').catch(() => null);
    if (!r) return;
    if (r.status === 401 || r.status === 403) { v = null; $p('prLine').textContent = 'Owner only: enter the owner password to use PRACTICE.'; $p('prStart').hidden = true; return; }
    if (!r.ok) { $p('prLine').textContent = r.j.error || 'PRACTICE isn\'t available here.'; return; }
    v = r.j;
    paint();
  }
  async function send(path, body) {
    if (busy) return;
    busy = true;
    try {
      const r = await call(path, body);
      if (!r.ok) err(r.j.error || ('Not done (' + r.status + ').'));
      else { err(''); v = r.j; paint(); }
    } catch (e) { err('The box didn\'t answer.'); } finally { busy = false; }
  }
  const act = (b) => send('/api/practice/act', b);

  function paintRecordings() {
    const sel = $p('prRec');
    const want = (v.recordings || []).map(r => r.file).join('|');
    if (sel.dataset.list === want) return;
    sel.dataset.list = want;
    sel.textContent = '';
    if (!v.recordings || !v.recordings.length) { sel.append(el('option', '', 'no recordings on this box yet')); sel.disabled = true; return; }
    sel.disabled = false;
    for (const r of v.recordings) { const o = el('option', '', (r.night ? 'night of ' + r.night : r.file) + ' · ' + Math.max(1, Math.round(r.bytes / 1048576)) + ' MB'); o.value = r.file; sel.append(o); }
  }

  function paintDecks(c) {
    $p('prAuto').setAttribute('aria-pressed', String(!!c.autoMix));
    box.querySelectorAll('[data-count]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.count === c.count)));
    const wrap = $p('prDecks'), mix = $p('prMixer');
    if (wrap.childElementCount !== c.decks.length) { wrap.textContent = ''; mix.textContent = ''; for (const d of c.decks) { wrap.append(makeDeck(d.deck, c)); mix.append(makeChannel(d.deck)); } }
    c.decks.forEach((d, i) => fillDeck(wrap.children[i], d, c));
    c.decks.forEach((d, i) => fillChannel(mix.children[i], d));
    $p('prTrouble').textContent = trouble(c.trouble);
  }
  function makeDeck(n, c) {
    const root = el('div', 'pr-deck');
    const top = el('div', 'pr-top');
    top.append(el('span', 'pr-n', String(n)), el('span', 'pr-t'), el('span', 'pr-left'));
    const sub = el('div', 'pr-s');
    const bar = el('div', 'pr-bar'); bar.append(el('i'), el('b'));
    const ctl = el('div', 'pr-ctl');
    const play = el('button', '', 'PLAY'); play.type = 'button'; play.addEventListener('click', () => act({ do: 'play', deck: n }));
    const cue = el('button', '', 'CUE'); cue.type = 'button'; cue.addEventListener('click', () => act({ do: 'cue', deck: n }));
    const mas = el('button', '', 'MASTER'); mas.type = 'button'; mas.addEventListener('click', () => act({ do: 'master', deck: n }));
    const dn = el('button', '', '−'); dn.type = 'button'; dn.setAttribute('aria-label', 'Tempo down'); dn.addEventListener('click', () => act({ do: 'tempo', deck: n, step: -1 }));
    const up = el('button', '', '+'); up.type = 'button'; up.setAttribute('aria-label', 'Tempo up'); up.addEventListener('click', () => act({ do: 'tempo', deck: n, step: 1 }));
    const sel = el('select'); sel.setAttribute('aria-label', 'Load on deck ' + n);
    sel.append(el('option', '', 'LOAD…'));
    for (const t of c.library) { const o = el('option', '', t.title + ' · ' + t.artist + ' · ' + t.bpm + ' BPM'); o.value = t.id; sel.append(o); }
    sel.addEventListener('change', () => { if (sel.value) act({ do: 'load', deck: n, id: +sel.value }); sel.selectedIndex = 0; });
    ctl.append(play, cue, mas, dn, up, el('span', 'pr-bpm'), sel);
    root.append(top, sub, bar, ctl);
    root._p = { title: top.children[1], left: top.children[2], sub, fill: bar.children[0], drop: bar.children[1], play, mas, bpm: ctl.children[5] };
    return root;
  }
  function fillDeck(root, d, c) {
    const w = deckWords(d), p = root._p;
    root.className = 'pr-deck ' + w.state;
    p.title.textContent = w.title;
    p.sub.textContent = w.sub;
    p.left.textContent = w.left;
    p.bpm.textContent = w.bpm;
    p.play.textContent = d.playing ? 'PAUSE' : 'PLAY';
    p.mas.setAttribute('aria-pressed', String(!!d.master));
    p.fill.style.width = d.dur ? Math.min(100, 100 * d.pos / d.dur) + '%' : '0';
    p.drop.hidden = !(d.dur && d.drop);
    if (d.dur && d.drop) p.drop.style.left = (100 * d.drop / d.dur) + '%';
  }
  function makeChannel(n) {
    const ch = el('label', 'pr-ch');
    const f = document.createElement('input');
    f.type = 'range'; f.min = 0; f.max = 100; f.step = 1; f.setAttribute('aria-label', 'Channel ' + n + ' fader');
    let t;
    f.addEventListener('input', () => { f._held = Date.now(); clearTimeout(t); t = setTimeout(() => act({ do: 'fader', deck: n, value: +f.value }), 60); });
    ch.append(el('span', 'off', 'ON AIR'), f, el('span', '', String(n)));
    ch._f = f;
    return ch;
  }
  function fillChannel(ch, d) {
    if (!ch._f._held || Date.now() - ch._f._held > 1500) ch._f.value = d.fader;
    ch.firstChild.className = d.onAir ? 'on' : 'off';
  }

  function paintReplay(c) {
    $p('prPause').textContent = c.paused ? 'PLAY' : 'PAUSE';
    box.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.speed === c.speed)));
    $p('prLoop').setAttribute('aria-pressed', String(!!c.loop));
    const s = $p('prSeek');
    if (!seeking) { s.max = c.length || 1000; s.value = c.at; s.disabled = !c.length; }
    $p('prAt').textContent = mmss(c.at);
    $p('prLen').textContent = c.length ? 'of ' + mmss(c.length) + (c.done ? ' · THE END' : '') : 'measuring the night…';
  }

  function paint() {
    if (!v) return;
    const line = $p('prLine');
    line.textContent = headline(v);
    line.className = 'pr-line' + (!v.on && v.refuse ? ' wait' : '');
    $p('prStart').hidden = false;
    box.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === (v.on ? v.kind : 'off'))));
    paintRecordings();
    const c = v.control;
    $p('prDecksPart').hidden = !(c && c.kind === 'practice');
    $p('prReplayPart').hidden = !(c && c.kind === 'replay');
    if (c && c.kind === 'practice') paintDecks(c);
    if (c && c.kind === 'replay') paintReplay(c);
  }

  // #233: starting or stopping PRACTICE / REPLAY changes every screen (they reload once): SURE? TAP AGAIN first where
  // the dashboard's glSure is there, then said across the top
  const WORDS = { off: 'Back to the real decks: every screen reloads once.', practice: 'Pretend decks on every screen (a PRACTICE strip on top): every screen reloads once.',
    replay: 'The recorded night plays on every screen (a REPLAY strip on top): every screen reloads once.' };
  const DONE = { off: 'PRACTICE OFF · the real decks are back', practice: 'PRACTICE ON · pretend decks on every screen', replay: 'REPLAY ON · a recorded night on every screen' };
  async function mode(m) {
    if (m === 'replay') { const f = $p('prRec').value; if (!f || $p('prRec').disabled) return err('No recording picked.'); await send('/api/practice', { mode: 'replay', file: f }); }
    else await send('/api/practice', { mode: m });
    if (!$p('prErr').textContent && typeof glDone === 'function') glDone(DONE[m] || 'Done');
  }
  box.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    const m = b.dataset.mode;
    if (b.getAttribute('aria-pressed') === 'true') return mode(m);
    if (typeof glSure === 'function') glSure(b, WORDS[m] || '', () => mode(m)); else mode(m);
  }));
  $p('prAuto').addEventListener('click', () => act({ do: 'automix', on: !(v && v.control && v.control.autoMix) }));
  box.querySelectorAll('[data-count]').forEach(b => b.addEventListener('click', () => act({ do: 'decks', count: +b.dataset.count })));
  box.querySelectorAll('[data-trouble]').forEach(b => b.addEventListener('click', () => act({ do: 'trouble', kind: b.dataset.trouble, secs: +b.dataset.secs })));
  $p('prPause').addEventListener('click', () => act({ do: 'pause' }));
  box.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => act({ do: 'speed', value: +b.dataset.speed })));
  $p('prLoop').addEventListener('click', () => act({ do: 'loop' }));
  const seek = $p('prSeek');
  seek.addEventListener('input', () => { seeking = true; $p('prAt').textContent = mmss(+seek.value); });
  seek.addEventListener('change', () => { act({ do: 'jump', at: +seek.value }).finally(() => { seeking = false; }); });

  // asks while it can be seen: every 0.7 s while on, every 5 s while off
  let last = 0;
  setInterval(() => {
    if (document.hidden || busy) return;
    if (!own && box.offsetParent === null) return;
    const every = v && v.on ? 700 : 5000;
    if (Date.now() - last < every) return;
    last = Date.now();
    load();
  }, 200);
  load();
  return { load, mmss, deckWords, headline, trouble };
})();
if (typeof module !== 'undefined') module.exports = Practice;
