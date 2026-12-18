'use strict';
// #250 ALL MY BOXES (boxes.html): every box the owner has, one card each. This phone reads each box's own open card
// (GET http://<address>/api/boxcard, CORS open, read-only); an older box without it is read from /api/status instead.
// Nothing is sent to any box; a card is a link into that box. Every 5 s; a box that doesn't answer in 3 s says
// CAN'T REACH. Text nodes only; the pure words run under Node (src/test/js/road250.test.js).
const Boxes = (() => {
  const two = n => String(n).padStart(2, '0');
  const hhmm = ms => { const d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); };

  /** An older box (no /api/boxcard): the same card from its /api/status, as far as it goes. Pure. */
  function fromStatus(s) {
    if (!s || typeof s !== 'object') return null;
    const warn = [];
    const sf = s.safety || {};
    if (sf.showStop) warn.push('SHOW STOP');
    if (sf.hold) warn.push('HOLD');
    (s.alerts || []).forEach(a => { if (a && a.title) warn.push(String(a.title).toUpperCase()); });
    (s.problems || []).forEach(p => { if (p && p.title) warn.push(String(p.title).toUpperCase()); });
    const u = [...new Set(warn)];
    return { v: 0, name: s.unit && s.unit.label ? s.unit.label : 'GHOST LINK', unit: s.unit ? s.unit.label : null, mode: null,
      state: null, on: s.djName || null, endsAt: null, minsLeft: null, over: false, next: null, music: !!(s.music && s.music.on),
      warnings: u.slice(0, 4), more: Math.max(0, u.length - 4), stop: !!sf.showStop, hold: !!sf.hold, healthy: !u.length, version: s.version || null };
  }

  /**
   * One card's words. c = a box card (or null), reach = 'ok' | 'wait' | 'no'. Pure.
   * {cls: ok|warn|bad|stop|off, st, on, left, leftCls, warn, small}
   */
  function words(c, reach, now) {
    if (reach === 'no') return { cls: 'off', st: "CAN'T REACH", on: 'No answer from this box.', left: 'Same Wi-Fi? Box on?', leftCls: '', warn: '', small: '' };
    if (!c) return { cls: '', st: '...', on: '', left: '', leftCls: '', warn: '', small: '' };
    const cls = c.stop ? 'stop' : c.hold ? 'bad' : c.healthy === false ? 'warn' : 'ok';
    const st = c.stop ? 'SHOW STOP' : c.hold ? 'HOLD' : c.healthy === false ? (c.warnings.length + (c.more || 0)) + ' WARNING' + ((c.warnings.length + (c.more || 0)) > 1 ? 'S' : '') : 'OK';
    let on;
    if (c.on) on = 'ON: ' + c.on;
    else if (c.state === 'CHANGEOVER') on = 'CHANGEOVER';
    else if (c.state === 'DONE') on = 'DONE FOR TONIGHT';
    else if (c.music) on = 'MUSIC ON';
    else on = 'QUIET';
    let left = '', leftCls = '';
    if (c.over) { left = 'OVER' + (c.overMin != null ? ' +' + c.overMin + ' MIN' : ''); leftCls = 'red'; }
    else if (c.minsLeft != null) { left = c.minsLeft + ' MIN LEFT'; leftCls = c.minsLeft < 5 ? 'red' : c.minsLeft < 10 ? 'amber' : ''; }
    else if (c.state === 'BEFORE' && c.startsAt) left = 'STARTS ' + hhmm(c.startsAt);
    if (c.next && c.next.dj) left += (left ? ' · ' : '') + 'NEXT: ' + c.next.dj + (c.next.at ? ' ' + c.next.at : '');
    const warn = (c.warnings || []).filter(w => w !== 'SHOW STOP' && w !== 'HOLD').join(' · ') + (c.more ? ' · +' + c.more + ' MORE' : '');
    const small = [c.mode, c.unit && c.unit !== c.name ? c.unit : null].filter(Boolean).join(' · ');
    return { cls, st, on, left, leftCls, warn, small };
  }

  /** The head line over all of them: {text, cls}. list = [{card, reach}]. Pure. */
  function summary(list) {
    if (!list || !list.length) return { text: 'LOOKING...', cls: '' };
    const n = list.length, no = list.filter(x => x.reach === 'no').length;
    const stop = list.filter(x => x.reach === 'ok' && x.card && (x.card.stop || x.card.hold)).length;
    const warn = list.filter(x => x.reach === 'ok' && x.card && x.card.healthy === false && !x.card.stop && !x.card.hold).length;
    const bits = [n + (n === 1 ? ' BOX' : ' BOXES')];
    if (stop) bits.push(stop + ' STOPPED / HELD');
    if (warn) bits.push(warn + ' WITH A WARNING');
    if (no) bits.push(no + " CAN'T REACH");
    if (!stop && !warn && !no) bits.push(list.some(x => x.reach !== 'ok') ? 'CHECKING' : 'ALL OK');
    return { text: bits.join(' · '), cls: stop ? 'bad' : warn || no ? 'warn' : list.every(x => x.reach === 'ok') ? 'ok' : '' };
  }

  if (typeof document === 'undefined') return { words, summary, fromStatus };

  const $ = id => document.getElementById(id);
  const span = (cls, text) => { const e = document.createElement('div'); e.className = cls; e.textContent = text; return e; };
  let list = []; // [{name, address, here, card, reach}]
  let timer = 0;

  async function getJson(url) {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined });
    if (!r.ok) { const e = new Error('http ' + r.status); e.status = r.status; throw e; }
    return r.json();
  }

  async function read(b) {
    const base = b.here ? '' : 'http://' + b.address;
    try { b.card = await getJson(base + '/api/boxcard'); b.reach = 'ok'; }
    catch (e) {
      if (e.status === 404) { // an older box: its status, read the same way ROOMS does
        try { b.card = fromStatus(await getJson(base + '/api/status')); b.reach = 'ok'; return; } catch (x) { /* below */ }
      }
      b.reach = 'no';
    }
    if (b.card && !b.here && b.name) b.card.name = b.name; // the owner's own name for that box wins
  }

  function paint() {
    const g = $('bxGrid');
    g.textContent = '';
    list.forEach(b => {
      const w = words(b.card, b.reach, Date.now());
      const a = document.createElement('a');
      a.className = 'bx-card ' + w.cls;
      a.href = b.here ? '/' : 'http://' + b.address + '/';
      const top = document.createElement('div'); top.className = 'top';
      top.append(span('nm', (b.card && b.card.name) || b.name || b.address), span('st', w.st));
      a.append(top, span('on', w.on));
      if (w.left) { const l = span('left', w.left); if (w.leftCls) l.classList.add(w.leftCls); a.append(l); }
      if (w.warn) a.append(span('w', w.warn));
      a.append(span('sm', (b.here ? 'THIS BOX' : b.address) + (w.small ? ' · ' + w.small : '')));
      g.append(a);
    });
    const s = summary(list);
    $('bxSum').textContent = s.text;
    $('bxSum').className = 'sum ' + s.cls;
  }

  async function load() {
    clearTimeout(timer);
    try {
      const j = await getJson('/api/boxes');
      $('bxOff').hidden = !!j.on;
      const keep = {};
      list.forEach(b => { keep[b.address] = b; });
      list = [{ name: j.here ? j.here.name : 'THIS BOX', address: '', here: true }]
        .concat((j.boxes || []).map(x => Object.assign(keep[x.address] || {}, { name: x.name, address: x.address, here: false })));
      if (keep['']) { list[0].card = keep[''].card; list[0].reach = keep[''].reach; }
      $('bxEmpty').hidden = list.length > 1;
    } catch (e) { $('bxSum').textContent = "CAN'T REACH THIS BOX"; $('bxSum').className = 'sum bad'; }
    paint();
    await Promise.all(list.map(read));
    paint();
    timer = setTimeout(load, 5000);
  }

  load();
  return { words, summary, fromStatus };
})();
if (typeof module !== 'undefined') module.exports = Boxes;
