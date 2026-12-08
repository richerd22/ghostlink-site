'use strict';
// WHO PLAYED (DECISIONS #184): the one quiet place to check the names the box worked out. Each set of a night on one
// line with the box's answer and how it knew ("23:10-00:40 · TICK B2B LIL TICK · from the USBs"), and three taps:
// ✓ (right), a name, NOT A PERSON. On PLAYED (tonight or a past night) and under the END OF NIGHT card. Plus one
// small row in READY FOR TONIGHT when an earlier night has sets with no name ("2 SETS FROM FRIDAY NEED A NAME"):
// a row, never a pop-up, never on a guest's phone (the box answers only the crew code or the owner), gone for good
// with LEAVE AS IS. Nothing here is needed for anything to work. Own file: if it throws, the rest carries on.
const WhoPlayed = (() => {
  const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const hm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  /** One set's line: "23:10-00:40 · TICK B2B LIL TICK · from the USBs" (clock = ms to "HH:MM"). */
  function line(s, clock) {
    const f = clock || hm;
    return f(s.at) + (s.lastAt > s.at ? '-' + f(s.lastAt) : '') + ' · ' + s.label + (s.how && s.how !== 'no name yet' ? ' · ' + s.how : ''); // the label already says NO NAME YET
  }

  /** The night in the row's words: FRIDAY within the last week, else DEC 4. night "YYYY-MM-DD", today a Date. */
  function dayOf(night, today) {
    const p = String(night).split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2], 12);
    const days = Math.round(((today || new Date()).getTime() - d.getTime()) / 86400000);
    return days >= 0 && days < 7 ? DAYS[d.getDay()] : MONTHS[d.getMonth()] + ' ' + d.getDate();
  }

  /** "2 SETS FROM FRIDAY NEED A NAME" / "1 SET FROM DEC 4 NEEDS A NAME"; '' for none. */
  function askText(a, today) {
    if (!a || !a.n || !a.night) return '';
    return a.n + (a.n === 1 ? ' SET FROM ' : ' SETS FROM ') + dayOf(a.night, today) + (a.n === 1 ? ' NEEDS A NAME' : ' NEED A NAME');
  }

  /** Which taps a set gets: {tick, none}. A typed or checked name needs no tick; NOT A PERSON goes once said. */
  function taps(s) {
    return { tick: !!s.named && s.ok !== 'yes' && s.from !== 'typed', none: s.ok !== 'none' && !(s.named && (s.from === 'typed' || s.ok === 'yes')) };
  }

  if (typeof document === 'undefined') return { line, askText, dayOf, taps };

  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const why = (r, j) => (j && j.error) || (typeof glWhy === 'function' ? "Didn't save: " + glWhy(r.status, j) : "Didn't save.");
  async function send(body) {
    const r = await fetch('/api/who', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return { r, j };
  }

  /**
   * Draw one night's WHO PLAYED into box. opts: {night (null = tonight), past (show LEAVE AS IS), after (redraw the
   * page's own list after a change)}. Hidden when the box says no (a guest) or the night has no sets.
   */
  async function mount(box, opts) {
    const o = opts || {};
    let w;
    try {
      const r = await fetch('/api/who' + (o.night ? '?night=' + encodeURIComponent(o.night) : ''), { cache: 'no-store' });
      if (!r.ok) { box.hidden = true; return; }
      w = await r.json();
    } catch (e) { box.hidden = true; return; }
    draw(box, w, o);
  }

  function draw(box, w, o, said) {
    const sets = (w && w.sets) || [];
    if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && !said) return; // never under a name being typed
    box.hidden = !sets.length;
    if (!sets.length) return;
    box.textContent = '';
    const head = mk('div', 'wp-head');
    head.append(mk('small', null, 'WHO PLAYED'), mk('span', 'note', w.needs ? ' · ' + w.needs + (w.needs === 1 ? ' set has no name yet' : ' sets have no name yet') : ' · the box\'s answer for each set'));
    box.append(head);
    const listId = 'wpNames' + (o.night || '');
    const dl = mk('datalist'); dl.id = listId;
    (w.names || []).forEach(n => { const op = mk('option'); op.value = n; dl.append(op); });
    box.append(dl);
    const after = async (res) => {
      if (res.r.ok && res.j.who) { draw(box, res.j.who, o, true); if (o.after) o.after(); }
      else { const m = box.querySelector('.wp-msg') || box.appendChild(mk('div', 'wp-msg note warn')); m.textContent = why(res.r, res.j); }
    };
    for (const s of sets) {
      const row = mk('div', 'wp-set' + (s.needs ? ' needs' : ''));
      row.dataset.at = s.at;
      row.append(mk('span', 'wp-line', line(s)));
      const t = taps(s), acts = mk('span', 'wp-acts');
      if (t.tick) {
        const b = mk('button', 'mini', '✓'); b.type = 'button'; b.title = 'Right: ' + s.label; b.setAttribute('aria-label', 'Right: ' + s.label);
        b.onclick = async () => after(await send({ night: w.night, at: s.at, ok: true }));
        acts.append(b);
      }
      if (s.suggest) { // what the USBs say, one tap; never applied by itself
        const b = mk('button', 'mini', s.suggest + '?'); b.type = 'button'; b.title = 'From the USBs: name this set ' + s.suggest;
        b.onclick = async () => after(await send({ night: w.night, at: s.at, dj: s.suggest }));
        acts.append(b);
      }
      const f = mk('form', 'wp-name');
      const inp = mk('input'); inp.maxLength = 60; inp.autocomplete = 'off'; inp.setAttribute('list', listId);
      inp.placeholder = s.named ? 'SOMEONE ELSE' : "DJ'S NAME"; inp.setAttribute('aria-label', 'Who played the set at ' + hm(s.at));
      const go = mk('button', 'mini', 'SET'); go.type = 'submit';
      f.append(inp, go);
      f.onsubmit = async e => { e.preventDefault(); const v = inp.value.trim(); if (v) after(await send({ night: w.night, at: s.at, dj: v })); };
      acts.append(f);
      if (t.none) {
        const b = mk('button', 'mini', 'NOT A PERSON'); b.type = 'button';
        b.title = s.named ? 'That name is a USB\'s label, not a DJ: the set stays unnamed' : 'Nobody to name (a playlist, a test): stop asking about this set';
        b.onclick = async () => after(await send({ night: w.night, at: s.at, notPerson: true }));
        acts.append(b);
      }
      row.append(acts);
      box.append(row);
    }
    if (o.past && w.needs > 0) {
      const b = mk('button', 'mini', 'LEAVE AS IS'); b.type = 'button'; b.title = 'Never ask about this night again';
      b.onclick = async () => { const res = await send({ night: w.night, leave: true }); ask = null; askAt = 0; after(res); };
      const foot = mk('div', 'wp-foot'); foot.append(b, mk('span', 'note', ' Nothing needs a name to work: this only tidies the boards.'));
      box.append(foot);
    }
  }

  // ---------------------------------------------------------------- the dashboard: PLAYED + READY FOR TONIGHT
  let ask = null, askAt = 0, sig = '';
  function dashboard() {
    const box = document.getElementById('whoPlayed');
    if (!box || typeof renderPlayed !== 'function') return;
    const can = () => typeof unlocked !== 'undefined' && unlocked && !document.body.classList.contains('remote') && !(typeof S !== 'undefined' && S.demo);
    const refresh = force => {
      const night = typeof viewNight !== 'undefined' && viewNight ? viewNight : null;
      if (!can() || night === '__all') { box.hidden = true; sig = ''; return; }
      const list = typeof playedList === 'function' ? playedList() : [];
      const s = (night || '') + '/' + list.length + '/' + list.map(t => t.dj || '').join('|').length + '/' + (list.length ? list[list.length - 1].dj : '');
      if (s === sig && !force) return;
      sig = s;
      mount(box, { night, past: !!night, after: () => { if (night) reloadPast(night); } });
    };
    async function reloadPast(n) {
      try {
        const j = await (await fetch('/api/history?night=' + encodeURIComponent(n), { cache: 'no-store' })).json();
        if (viewNight === n && j && Array.isArray(j.tracks)) { pastTracks = j.tracks; renderPlayed(); }
      } catch (e) { /* keep what's shown */ }
    }
    const orig = renderPlayed;
    renderPlayed = function () {
      orig.apply(this, arguments);
      try {
        refresh(false);
        // an unnamed set's heading gets one tap to its name field
        document.querySelectorAll('#playedList li.dj-sep[data-unnamed]').forEach(li => {
          if (li.querySelector('.wp-go') || !can()) return;
          const b = mk('button', 'mini wp-go local-only', 'NAME THIS SET'); b.type = 'button';
          b.onclick = () => {
            const row = box.querySelector('.wp-set[data-at="' + li.dataset.set + '"]') || box.querySelector('.wp-set.needs');
            const inp = row && row.querySelector('input');
            if (inp) { box.scrollIntoView({ block: 'center' }); inp.focus(); }
          };
          li.append(' ', b);
        });
      } catch (e) { /* extras only */ }
    };

    // READY FOR TONIGHT's quiet row
    const ready = document.getElementById('ready');
    async function pollAsk() {
      if (!can()) { ask = null; return; }
      if (Date.now() - askAt < 60000) return;
      askAt = Date.now();
      try { const r = await fetch('/api/who/ask', { cache: 'no-store' }); ask = r.ok ? await r.json() : null; } catch (e) { ask = null; }
    }
    function renderAsk() {
      if (!ready) return;
      const text = can() ? askText(ask) : '';
      let row = ready.querySelector('.rd-who');
      if (!text) { if (row) row.remove(); return; }
      if (row && row.dataset.sig === text && row === ready.lastElementChild) return;
      if (row) row.remove();
      row = mk('div', 'rd-who');
      row.dataset.sig = text;
      const open = mk('button', 'mini', 'WHO PLAYED'); open.type = 'button';
      const night = ask.night;
      open.onclick = () => {
        const pick = document.getElementById('nightPick');
        location.hash = '#played';
        if (pick && [...pick.options].some(op => op.value === night)) { pick.value = night; pick.dispatchEvent(new Event('change')); }
        setTimeout(() => box.scrollIntoView({ block: 'center' }), 400);
      };
      const leave = mk('button', 'mini', 'LEAVE AS IS'); leave.type = 'button'; leave.title = 'Never ask about that night again';
      leave.onclick = async () => { await send({ night, leave: true }); ask = null; askAt = 0; renderAsk(); };
      row.append(mk('span', null, text + ' '), open, ' ', leave);
      ready.append(row);
    }
    setInterval(() => { pollAsk().then(renderAsk); }, 2000);
  }

  return { line, askText, dayOf, taps, mount, dashboard };
})();
if (typeof module !== 'undefined') module.exports = WhoPlayed;
else if (typeof document !== 'undefined' && document.getElementById('whoPlayed')) WhoPlayed.dashboard();
