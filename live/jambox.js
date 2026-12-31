'use strict';
/*
 * #312 THE BOX: the box itself plays along on the PA (its own USB sound card into a spare mixer channel).
 *   JamBoxUI.render(hostEl, opts)  draws THE BOX's controls into hostEl and keeps them fresh (one GET a second while
 *                                  the page shows). Self-contained (own styles, own fetches) so any JAM page or tab can
 *                                  mount it. opts.parts: any of 'play', 'setup', 'sound' (all by default).
 *   Owner only (the box answers 403 to anyone else). Turning THE BOX ON THE PA on asks first (the box answers 409 with
 *   the words; this page asks, then sends sure:true). Nothing makes a sound until PLAY ALONG.
 * Pure parts run under Node (src/test/js/jam312.test.js).
 */
const JamBoxUI = (() => {
  const KNOBS = [['bright', 'BRIGHT'], ['dirt', 'DIRT'], ['space', 'SPACE'], ['move', 'MOVE'], ['punch', 'PUNCH'], ['wide', 'WIDE']];

  // ================= pure =================
  /** The OUTPUT choices: AUTO, then each card with its note. Pure. */
  function options(v) {
    const out = [{ value: 'auto', label: 'AUTO (THE FIRST USB SOUND CARD)' }];
    for (const d of (v && v.devices) || []) out.push({ value: d.id, label: String(d.name || d.id).toUpperCase() + (d.note ? ' (' + d.note + ')' : '') });
    if (v && v.device && v.device !== 'auto' && !out.some(o => o.value === v.device)) out.push({ value: v.device, label: String(v.device).toUpperCase() + ' (NOT PLUGGED IN)' });
    return out;
  }
  /** How loud it can get: the lower of LEVEL and the LEVEL CAP. Pure. */
  function levelWords(level, cap) {
    const l = Math.max(0, Math.min(100, Math.round(Number(level) || 0))), c = Math.max(0, Math.min(100, Math.round(Number(cap) || 0)));
    return 'LEVEL ' + l + '%' + (l > c ? ', HELD AT THE ' + c + '% CAP' : ' (CAP ' + c + '%)');
  }
  /** The small line under the button: the light, the CPU, the notes. Pure. */
  function cpuWords(v) {
    if (!v || !v.playing) return '';
    const g = v.guard >= 2 ? ' / BUSY: NO REVERB' : v.guard === 1 ? ' / BUSY: FEWER VOICES' : '';
    return 'CPU ' + (v.cpu || 0) + '% OF ONE CORE / ' + (v.voices || 0) + ' NOTES' + g;
  }
  /** The light: on while THE BOX is playing and sound is coming out. Pure. */
  function lightOn(v) { return !!(v && v.playing && v.sounding); }
  /** The big button's words. Pure. */
  function playWords(v) { return v && v.playing ? 'STOP THE BOX' : 'PLAY ALONG ON THE BOX'; }
  /** A pretend view for ?jam=test (nothing sent, nothing plays). Pure. */
  function demo(now) {
    const playing = Math.floor(now / 4000) % 2 === 1;
    return { jam: true, on: true, keep: false, playing, sounding: playing && Math.floor(now / 500) % 2 === 0, bandOn: true, device: 'auto', deviceName: 'USB AUDIO CODEC',
      devices: [{ id: 'CODEC', name: 'USB Audio CODEC', channels: 2 }, { id: 'Audio4', name: 'DJ Audio 4', channels: 4, note: '4 OUTPUTS: CUE IT CAN USE 3/4' }],
      cap: 30, caps: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], level: 70, cue: false, cueOk: false, offsetMs: 0, keys: false, scene: 'A',
      scenes: [{ name: 'A', words: 'WARM' }, { name: 'B', words: 'ACID' }, { name: 'C', words: 'FLOAT' }, { name: 'D', words: 'PEAK' }], padSound: 'GLASS KEYS',
      sounds: ['WARM BASS', 'GLASS KEYS', 'NIGHT PAD', 'ACID LINE', 'PLUCK', 'CHOIR-ISH', 'BELL', 'SUB', 'HOOVER-ISH', 'RAVE STAB', 'SOFT LEAD', 'NOISE SWEEP'],
      knobs: { bright: 64, dirt: 0, space: 32, move: 0, punch: 64, wide: 32 }, cpu: playing ? 3 : 0, guard: 0, voices: playing ? 5 : 0,
      line: playing ? 'PLAYING ON USB AUDIO CODEC / LEVEL CAP 30%' : 'READY ON USB AUDIO CODEC: TAP PLAY ALONG' };
  }
  const PURE = { options, levelWords, cpuWords, lightOn, playWords, demo, KNOBS };
  if (typeof document === 'undefined') return PURE;

  // ================= browser =================
  const testing = /[?&]jam=test\b/.test(location.search);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, id) => { const b = el('button', cls || null, text); b.type = 'button'; if (id) b.id = id; return b; };
  const set = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const css = document.createElement('style');
    css.textContent = `
      .jb { display: grid; gap: 10px; min-width: 0; font-variant-numeric: tabular-nums; }
      .jb [hidden], .jb[hidden] { display: none !important; }
      .jb h2 { margin: 0; font-size: 13px; letter-spacing: .14em; color: var(--grey, #9a9a9a); font-weight: 700; }
      .jb-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
      .jb-light { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--fg, #fff); flex: none; }
      .jb-light.on { background: var(--fg, #fff); box-shadow: 0 0 8px var(--fg, #fff); }
      .jb-play { min-height: 72px; width: 100%; font-size: clamp(20px, 6vw, 30px); font-weight: 700; letter-spacing: .08em; border: 3px solid var(--fg, #fff); }
      .jb-play.on { background: var(--fg, #fff); color: var(--bg, #000); }
      .jb-line { font-size: 13px; letter-spacing: .06em; color: var(--grey, #9a9a9a); overflow-wrap: anywhere; min-height: 1.2em; }
      .jb-warn { font-size: 15px; font-weight: 700; letter-spacing: .04em; border-left: 3px solid var(--fg, #fff); padding: 2px 8px; overflow-wrap: anywhere; }
      .jb-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-width: 0; }
      .jb-row label, .jb-k { font-size: 12px; letter-spacing: .08em; color: var(--grey, #9a9a9a); display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
      .jb select { max-width: 100%; min-width: 0; }
      .jb button.on { background: var(--fg, #fff); color: var(--bg, #000); border-color: var(--fg, #fff); }
      .jb-scenes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
      .jb-scenes button { min-height: 48px; font-weight: 700; letter-spacing: .06em; display: grid; place-items: center; padding: 4px; }
      .jb-scenes small { font-size: 11px; font-weight: 400; }
      .jb-knobs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px; }
      @media (min-width: 600px) { .jb-knobs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      .jb-k { display: grid; grid-template-columns: 4.5em 1fr; }
      .jb-k input, .jb-lv input { width: 100%; min-width: 0; }
      .jb-lv { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 10px; align-items: center; font-size: 12px; letter-spacing: .08em; color: var(--grey, #9a9a9a); }
      .jb-help { font-size: 13px; color: var(--grey, #9a9a9a); overflow-wrap: anywhere; }
      .jb-sep { border-top: 1px solid var(--line, #333); }
      body.j3-iknow .jb-help { display: none !important; }`;
    document.head.appendChild(css);
  }

  async function api(body) {
    if (testing) return { ok: true, status: 200, j: Object.assign(demo(Date.now()), { said: 'Pretend: nothing sent.' }) };
    try {
      const r = await fetch('/api/jam/box', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, j };
    } catch (e) { return { ok: false, status: 0, j: { error: 'No answer from the box.' } }; }
  }

  /** Draw THE BOX into host. Returns {refresh, stop}. */
  function render(host, opts) {
    if (!host) return null;
    style();
    const parts = (opts && opts.parts) || ['play', 'setup', 'sound'];
    const root = el('div', 'jb'); root.setAttribute('aria-label', 'THE BOX plays along');
    host.textContent = ''; host.appendChild(root);
    // ---- play ----
    const top = el('div', 'jb-top'), light = el('span', 'jb-light'), title = el('h2', null, 'THE BOX: ITS OWN SOUND, ON THE PA');
    light.setAttribute('role', 'img'); light.setAttribute('aria-label', 'THE BOX is quiet');
    top.append(light, title);
    const play = btn('PLAY ALONG ON THE BOX', 'jb-play', 'jbPlay');
    const line = el('div', 'jb-line'); line.setAttribute('role', 'status');
    const cpu = el('div', 'jb-line');
    const warn = el('div', 'jb-warn'); warn.hidden = true; warn.setAttribute('role', 'alert');
    const said = el('div', 'jb-line'); said.setAttribute('role', 'status');
    const help = el('div', 'jb-help', 'Plug a USB sound card into the box. Its output goes into a spare mixer channel, fader down. Start quiet, bring the fader up slowly. STOP, PANIC or JAM off silence it at once.');
    const playBox = el('div', 'jb'); playBox.append(top, play, line, cpu, warn, said, help);
    // ---- setup ----
    const setup = el('div', 'jb');
    const paRow = el('div', 'jb-row'), pa = btn('THE BOX ON THE PA: OFF', 'mini', 'jbOn'), keep = btn('KEEP ON AFTER A RESTART: OFF', 'mini', 'jbKeep');
    paRow.append(pa, keep);
    const outL = el('label', null, 'OUTPUT '), out = el('select'); out.id = 'jbOut'; out.setAttribute('aria-label', 'Output'); outL.appendChild(out);
    const outRow = el('div', 'jb-row'); outRow.append(outL);
    const lv = el('div', 'jb-lv'), lvIn = el('input'), capS = el('select');
    lvIn.type = 'range'; lvIn.min = '0'; lvIn.max = '100'; lvIn.setAttribute('aria-label', 'Level'); capS.setAttribute('aria-label', 'Level cap');
    lv.append(el('span', null, 'LEVEL'), lvIn, el('span', null, 'LEVEL CAP'), capS);
    const lvWords = el('div', 'jb-line');
    const cueRow = el('div', 'jb-row'), cue = btn('CUE IT: OUTPUTS 1/2', 'mini', 'jbCue'), cueHelp = el('span', 'jb-help', 'A 4-output DJ sound card: 3/4 is usually the headphone side.');
    cueRow.append(cue, cueHelp);
    const tRow = el('div', 'jb-row'), minus = btn('-10 MS', 'mini'), plus = btn('+10 MS', 'mini'), tWords = el('span', 'jb-line');
    tRow.append(el('span', 'jb-k', 'TIMING'), minus, plus, tWords);
    const keysRow = el('div', 'jb-row'), keysB = btn('THE SYNTH\'S KEYS PLAY THE BOX TOO: OFF', 'mini', 'jbKeys');
    keysRow.append(keysB);
    setup.append(el('h2', null, 'THE BOX: SETUP'), paRow, outRow, lv, lvWords, cueRow, tRow, keysRow);
    // ---- sound ----
    const sound = el('div', 'jb');
    const scenes = el('div', 'jb-scenes'), sceneB = {};
    const sndL = el('label', null, 'PADS SOUND '), snd = el('select'); snd.setAttribute('aria-label', 'Pads sound'); sndL.appendChild(snd);
    const knobs = el('div', 'jb-knobs'), knobIn = {};
    KNOBS.forEach(k => { const lab = el('label', 'jb-k'), r = el('input'); r.type = 'range'; r.min = '0'; r.max = '127'; r.setAttribute('aria-label', k[1]); lab.append(el('span', null, k[1]), r); knobs.appendChild(lab); knobIn[k[0]] = r; });
    const sndRow = el('div', 'jb-row'); sndRow.append(sndL);
    sound.append(el('h2', null, 'THE BOX: SOUND (SCENES CHANGE THE BAND\'S SOUNDS)'), scenes, sndRow, knobs);

    if (parts.includes('play')) root.append(playBox);
    if (parts.includes('setup')) { if (root.childNodes.length) root.append(el('div', 'jb-sep')); root.append(setup); }
    if (parts.includes('sound')) { if (root.childNodes.length) root.append(el('div', 'jb-sep')); root.append(sound); }

    let v = null, busy = false, editing = 0;
    const say = t => { set(said, t || ''); clearTimeout(say.t); if (t) say.t = setTimeout(() => set(said, ''), 6000); };
    async function send(body, askFirst) {
      if (busy) return null; busy = true;
      let r = await api(body);
      if (r.status === 409 && r.j && r.j.ask) {
        if (askFirst === false || !confirm(r.j.ask)) { busy = false; say('Nothing changed.'); return null; }
        r = await api(Object.assign({}, body, { sure: true }));
      }
      busy = false;
      if (r.status === 403) { say("THE BOX is the owner's: open this page with the owner's password."); return null; }
      if (!r.ok) { say((r.j && (r.j.error || r.j.ask)) || 'Not changed.'); return null; }
      v = r.j; draw(); say(r.j.said || '');
      return r.j;
    }
    play.addEventListener('click', () => send({ play: !(v && v.playing) }));
    pa.addEventListener('click', () => send({ on: !(v && v.on) }));
    keep.addEventListener('click', () => send({ keep: !(v && v.keep) }));
    out.addEventListener('change', () => send({ device: out.value }));
    lvIn.addEventListener('input', () => { editing = Date.now(); set(lvWords, levelWords(lvIn.value, v ? v.cap : 30)); });
    lvIn.addEventListener('change', () => send({ level: Number(lvIn.value) }));
    capS.addEventListener('change', () => send({ cap: Number(capS.value) }));
    cue.addEventListener('click', () => send({ cue: !(v && v.cue) }));
    minus.addEventListener('click', () => send({ offsetMs: ((v && v.offsetMs) || 0) - 10 }));
    plus.addEventListener('click', () => send({ offsetMs: ((v && v.offsetMs) || 0) + 10 }));
    keysB.addEventListener('click', () => send({ keys: !(v && v.keys) }));
    snd.addEventListener('change', () => send({ padSound: snd.value }));
    KNOBS.forEach(k => { const r = knobIn[k[0]]; r.addEventListener('input', () => { editing = Date.now(); }); r.addEventListener('change', () => send({ knobs: { [k[0]]: Number(r.value) } })); });

    function fill(sel, list, cur) {
      const sig = JSON.stringify(list);
      if (sel.dataset.sig !== sig) { sel.textContent = ''; list.forEach(o => { const x = el('option', null, o.label); x.value = o.value; sel.appendChild(x); }); sel.dataset.sig = sig; }
      if (document.activeElement !== sel) sel.value = cur;
    }
    function draw() {
      if (!v) return;
      const lit = lightOn(v);
      light.classList.toggle('on', lit); light.setAttribute('aria-label', lit ? 'THE BOX is playing' : 'THE BOX is quiet');
      set(play, playWords(v)); play.classList.toggle('on', !!v.playing);
      play.disabled = !v.jam;
      set(line, v.line || '');
      set(cpu, cpuWords(v));
      warn.hidden = !v.warn; set(warn, v.warn || '');
      set(pa, 'THE BOX ON THE PA: ' + (v.on ? 'ON' : 'OFF')); pa.classList.toggle('on', !!v.on);
      set(keep, 'KEEP ON AFTER A RESTART: ' + (v.keep ? 'ON' : 'OFF')); keep.classList.toggle('on', !!v.keep);
      fill(out, options(v), v.device || 'auto');
      fill(capS, (v.caps || [10, 20, 30, 40, 50]).map(c => ({ value: String(c), label: c + '%' })), String(v.cap));
      if (Date.now() - editing > 1500 && document.activeElement !== lvIn) lvIn.value = String(v.level);
      set(lvWords, levelWords(lvIn.value, v.cap));
      cueRow.hidden = !v.cueOk && !v.cue;
      set(cue, 'CUE IT: OUTPUTS ' + (v.cue ? '3/4' : '1/2')); cue.classList.toggle('on', !!v.cue);
      set(tWords, (v.offsetMs > 0 ? '+' : '') + (v.offsetMs || 0) + ' MS (+ = THE BOX PLAYS LATER)');
      set(keysB, 'THE SYNTH\'S KEYS PLAY THE BOX TOO: ' + (v.keys ? 'ON' : 'OFF')); keysB.classList.toggle('on', !!v.keys);
      const sc = v.scenes || [];
      if (scenes.dataset.sig !== JSON.stringify(sc)) {
        scenes.textContent = ''; sc.forEach(s => { const b = btn('', null, 'jbScene-' + s.name); b.append(el('span', null, 'SCENE ' + s.name), el('small', null, s.words)); b.addEventListener('click', () => send({ scene: s.name })); sceneB[s.name] = b; scenes.appendChild(b); });
        scenes.dataset.sig = JSON.stringify(sc);
      }
      Object.keys(sceneB).forEach(n => sceneB[n].classList.toggle('on', n === v.scene));
      fill(snd, (v.sounds || []).map(s => ({ value: s, label: s })), v.padSound);
      if (Date.now() - editing > 1500) KNOBS.forEach(k => { const r = knobIn[k[0]]; if (document.activeElement !== r && v.knobs && v.knobs[k[0]] != null) r.value = String(v.knobs[k[0]]); });
    }
    async function refresh() {
      if (busy) return;
      if (testing) { v = demo(Date.now()); draw(); return; }
      const r = await api(null);
      if (r.status === 403) { set(line, "THE BOX IS THE OWNER'S: OPEN THIS PAGE WITH THE OWNER'S PASSWORD"); play.disabled = true; return; }
      if (r.ok) { v = r.j; draw(); }
    }
    refresh();
    const iv = setInterval(() => { if (!document.hidden && host.isConnected && !host.closest('[hidden]')) refresh(); }, 1000);
    return { refresh, stop() { clearInterval(iv); } };
  }
  return Object.assign({ render }, PURE);
})();
if (typeof module !== 'undefined') module.exports = JamBoxUI;
