'use strict';
// #231 STUDIO + YOUR SET TO GO on the dashboard. Three things, own file (if it throws, the dashboard carries on):
//  1. STUDIO on: this dashboard (and the corner window) opens the one big studio screen (studio.html) instead.
//     THE BOX'S DASHBOARD there comes back with ?full=1 (kept for this tab).
//  2. YOUR SET TO GO on a normal night: when a recorded set ends, a TAKE YOUR SET card (QR + short code) for 10 minutes,
//     on crew / owner phones only (the box never shows it to a guest's phone).
//  3. The owner's card (STATUS → MORE → STUDIO, #studioBox): STUDIO on / off, YOUR SET TO GO, how long a link lasts,
//     the clean-up, the reset time, how much to keep free, KEEP A COPY, the sets waiting, CLEAN NOW.
// Text nodes only; the pure words run under Node.
const StudioCard = (() => {
  const LIFE = { '24h': '24 H', '7d': '7 DAYS', download: 'AFTER THE DOWNLOAD', reset: 'AT THE RESET' };

  /** Should this page open the studio screen? Pure. */
  function goStudio(v, search, kept) {
    if (!v || !v.on) return false;
    if (/(^|[?&])full=1(&|$)/.test(search || '')) return false;
    return !kept;
  }

  /** One set in the owner's list. Pure. */
  function setLine(s, now) {
    const when = new Date(s.stopAt || s.startAt).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    const bits = [(s.name || 'NO NAME'), when, s.kind === 'radio' ? 'RADIO' : s.studio ? 'STUDIO' : 'A NIGHT'];
    if (s.auto) bits.push('BY ITSELF');
    if (s.gone) bits.push('AUDIO DELETED');
    else if (s.linkLive) bits.push('LINK UNTIL ' + new Date(s.endsAt).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }));
    else bits.push('LINK ENDED');
    if (s.downloadedAt) bits.push('DOWNLOADED');
    return bits.join(' · ');
  }

  /** #235 THE WEEK in one line: "6.5 H · 9 SESSIONS · 2 SHOWS · 41 GB FREE (ROOM FOR 90 H)". Pure. */
  function weekLine(w) {
    if (!w) return '';
    const bits = [w.hours + ' H', w.sessions + (w.sessions === 1 ? ' SESSION' : ' SESSIONS')];
    if (w.shows) bits.push(w.shows + (w.shows === 1 ? ' SHOW' : ' SHOWS'));
    if (w.freeGb != null) bits.push(w.freeGb + ' GB FREE' + (w.roomMins != null ? ' (ROOM FOR ' + Math.floor(w.roomMins / 60) + ' H)' : ''));
    return bits.join(' · ');
  }

  /** #235 one booking in the owner's list: "TUE 20:00-21:00 Mara". Pure (fmt = the time words). */
  function bookLine(b, fmt) {
    const f = fmt || (ms => new Date(ms).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }));
    const end = new Date(b.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return f(b.startAt) + (fmt ? '' : '-' + end) + ' ' + (b.name || 'NO NAME');
  }

  if (typeof document === 'undefined') return { goStudio, setLine, LIFE, weekLine, bookLine };

  // ---- 1 + 2: the studio screen, and the YOUR SET TO GO card ----
  let shownCode = null;
  function toGoCard(t, base) {
    let c = document.getElementById('toGoCard');
    if (!t || t.studio || t.nothing) { if (c) c.remove(); shownCode = null; return; }
    if (shownCode === t.code && c) return;
    shownCode = t.code;
    if (!c) {
      c = document.createElement('aside');
      c.id = 'toGoCard';
      c.setAttribute('role', 'dialog');
      c.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:60;background:#000;border:2px solid var(--fg);padding:10px;display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;max-width:min(96vw,460px)';
      document.body.appendChild(c);
    }
    c.textContent = '';
    const q = document.createElement('img');
    q.alt = 'QR code: the DJ scans it to take their set';
    q.style.cssText = 'width:120px;height:120px;background:#fff;padding:4px;image-rendering:pixelated';
    q.src = '/api/studio/qr?code=' + encodeURIComponent(t.code);
    const side = document.createElement('div');
    side.style.cssText = 'display:grid;gap:6px;min-width:0';
    const h = document.createElement('b'); h.textContent = 'TAKE YOUR SET' + (t.name ? ': ' + t.name : '');
    const s = document.createElement('small'); s.style.cssText = 'color:var(--grey);overflow-wrap:anywhere';
    s.textContent = 'Show the DJ: their phone camera, on this Wi-Fi. Or type ' + String(base || location.origin).replace(/^https?:\/\//, '') + '/t/' + t.code;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'DONE';
    b.addEventListener('click', () => { c.remove(); });
    side.append(h, s, b);
    c.append(q, side);
  }

  async function look() {
    try {
      const r = await fetch('/api/studio', { cache: 'no-store' });
      if (!r.ok) return 0; // WATCH FROM HOME, an older box: nothing to do here
      const v = await r.json();
      let kept = false;
      try {
        if (/(^|[?&])full=1(&|$)/.test(location.search)) sessionStorage.setItem('gl-studio-full', '1');
        kept = sessionStorage.getItem('gl-studio-full') === '1';
      } catch (e) { /* private mode: ?full=1 still works */ }
      if (goStudio(v, location.search, kept)) { location.replace('/studio.html'); return 0; }
      toGoCard(v.take, v.base);
      return v.toGo ? 10000 : 60000;
    } catch (e) { return 60000; }
  }
  (async function loop() { const next = await look(); if (next) setTimeout(loop, next); })();

  // ---- 3: the owner's card ----
  const box = document.getElementById('studioBox');
  if (!box) return { goStudio, setLine, LIFE };
  const st = document.createElement('style');
  st.textContent = `
    #studioBox form { display: grid; gap: 8px; max-width: 520px; }
    #studioBox label { display: grid; gap: 3px; font-size: 13px; }
    #studioBox label.check { display: flex; gap: 8px; align-items: center; }
    #studioBox label.check input { width: 18px; height: 18px; margin: 0; accent-color: var(--fg); }
    #studioBox select, #studioBox input[type=text] { font: inherit; padding: 7px; }
    #studioBox .seg button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }
    #studioBox .sd-list { display: grid; gap: 4px; margin: 8px 0; font-size: 13px; }
    #studioBox .sd-list div { border-top: 1px solid var(--dim); padding-top: 4px; overflow-wrap: anywhere; }
    #studioBox h3 { margin: 14px 0 4px; font-size: 13px; letter-spacing: .12em; }
    #studioBox textarea { font: inherit; font-size: 13px; width: 100%; max-width: 520px; min-height: 84px; padding: 7px; }
    #studioBox .sd-book { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
    #studioBox .sd-days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; max-width: 520px; align-items: end; height: 48px; }
    #studioBox .sd-days i { display: block; background: var(--fg); min-height: 1px; }`;
  document.head.appendChild(st);
  box.innerHTML = `
    <div class="note">A box in a studio room: people record their own sets and take them home. <button type="button" class="q" data-tip aria-label="More">?</button></div>
    <div class="note tip" hidden>STUDIO turns this dashboard into one big screen: YOUR NAME, START, a timer, the level, STOP, then a QR code to take the set. START and STOP need no password; nothing else opens (no list of sets, no delete, no settings). Each set is reached only with its own link. Help: ghostlink.cold.fyi/help, HOW TO, RECORD YOUR OWN SET.</div>
    <div class="buttons seg" role="group" aria-label="STUDIO"><button type="button" data-on="false">OFF</button><button type="button" data-on="true">ON</button></div>
    <form id="sdForm" autocomplete="off">
      <label class="check"><input type="checkbox" id="sdToGo"> YOUR SET TO GO ON NORMAL NIGHTS TOO (a pickup link at the end of each recorded set, shown on crew phones)</label>
      <label>A PICKUP LINK LASTS <select id="sdLife"><option value="24h">24 H</option><option value="7d">7 DAYS</option><option value="download">AFTER THE DOWNLOAD (+1 H)</option><option value="reset">UNTIL THE DAILY RESET</option></select></label>
      <label>CLEAN UP STUDIO SETS <select id="sdClean"><option value="daily">DAILY, AT THE RESET TIME</option><option value="session">AFTER EACH SET (once its link ends)</option></select></label>
      <label>RESET TIME (24-HOUR) <input type="text" id="sdAt" maxlength="5" placeholder="06:00" inputmode="numeric"></label>
      <label>KEEP FREE (START is refused below this) <select id="sdFree"><option value="1">1 GB</option><option value="2">2 GB</option><option value="5">5 GB</option><option value="10">10 GB</option></select></label>
      <label class="check"><input type="checkbox" id="sdKeep"> KEEP A COPY ON THE BOX (off: a set's audio goes once its link has ended)</label>
      <div class="buttons"><button type="submit">SAVE</button><a class="btn" href="/studio.html">OPEN THE STUDIO SCREEN</a><button type="button" id="sdClean2">CLEAN NOW</button></div>
    </form>
    <div class="sd-list" id="sdList"></div>
    <div class="note" id="sdNote"></div>
    <h3>NO TAPS</h3>
    <label class="check"><input type="checkbox" id="sdAuto"> RECORD BY ITSELF: starts on the first sound, stops after a quiet (START / STOP still work)</label>
    <label>STOP AFTER A QUIET OF <select id="sdQuiet"><option value="1">1 MIN</option><option value="2">2 MIN</option><option value="3">3 MIN</option><option value="5">5 MIN</option><option value="10">10 MIN</option></select></label>
    <h3>BOOKINGS</h3>
    <div class="note">One a line: time, minutes, name. "20:00 60 Mara" · "2026-12-18 8pm 90 Juno" · "SAT 14:00 120 Open session". The screen says NEXT: Mara at 20:00, warns 5 minutes before the end, and names the set.</div>
    <textarea id="sdBookText" placeholder="20:00 60 Mara&#10;21:00 60 Juno"></textarea>
    <div class="buttons"><button type="button" id="sdBookAdd">ADD</button><button type="button" id="sdBookSet">REPLACE ALL</button></div>
    <div class="sd-list" id="sdBookList"></div>
    <h3>THE WEEK</h3>
    <label class="check"><input type="checkbox" id="sdNames"> SHOW NAMES (off: hours and sessions only)</label>
    <div class="note" id="sdWeek"></div>
    <div class="sd-days" id="sdDays" aria-hidden="true"></div>
    <div class="sd-list" id="sdWeekList"></div>`;
  box.querySelector('[data-tip]').addEventListener('click', () => { const t = box.querySelector('.tip'); t.hidden = !t.hidden; });
  const $$ = id => document.getElementById(id);
  const say = t => { $$('sdNote').textContent = t || ''; };
  let cfg = null;

  async function load() {
    let r;
    try { r = await fetch('/api/studio/settings', { cache: 'no-store' }); } catch (e) { return; }
    if (!r.ok) { cfg = null; say(r.status === 403 ? "STUDIO needs the owner's password, not tonight's crew code." : 'Owner only: unlock with the password to set up STUDIO.'); return; }
    cfg = await r.json();
    box.querySelectorAll('[data-on]').forEach(b => b.setAttribute('aria-pressed', String(String(cfg.on) === b.dataset.on)));
    $$('sdToGo').checked = !!cfg.toGo; $$('sdLife').value = cfg.life; $$('sdClean').value = cfg.clean;
    $$('sdAt').value = cfg.resetAt; $$('sdFree').value = String(cfg.minFreeGb); $$('sdKeep').checked = !!cfg.keep;
    const list = $$('sdList');
    list.textContent = '';
    (cfg.sets || []).slice(0, 30).forEach(s => { const d = document.createElement('div'); d.textContent = setLine(s, Date.now()); list.appendChild(d); });
    if (!(cfg.sets || []).length) { const d = document.createElement('div'); d.textContent = 'No sets yet.'; list.appendChild(d); }
    $$('sdAuto').checked = cfg.auto !== false; $$('sdQuiet').value = String(cfg.quietMins || 3); $$('sdNames').checked = !!cfg.names;
    plus();
  }

  // #235 BOOKINGS + THE WEEK
  async function plus() {
    try {
      const b = await fetch('/api/studio/bookings', { cache: 'no-store' });
      if (b.ok) {
        const j = await b.json(), l = $$('sdBookList');
        l.textContent = '';
        (j.upcoming || []).forEach(x => {
          const d = document.createElement('div'), t = document.createElement('span'), rm = document.createElement('button');
          d.className = 'sd-book'; t.textContent = bookLine(x); rm.type = 'button'; rm.textContent = 'REMOVE';
          rm.addEventListener('click', async () => { await post('/api/studio/bookings', { remove: x.id }); plus(); });
          d.append(t, rm); l.appendChild(d);
        });
        if (!(j.upcoming || []).length) { const d = document.createElement('div'); d.textContent = 'No bookings in the next two days. Walk-ins: just play (or START).'; l.appendChild(d); }
      }
      const w = await fetch('/api/studio/week', { cache: 'no-store' });
      if (w.ok) {
        const j = await w.json();
        $$('sdWeek').textContent = 'LAST 7 DAYS: ' + weekLine(j);
        const days = $$('sdDays'), top = Math.max(1, ...(j.days || []).map(d => d.mins));
        days.textContent = '';
        (j.days || []).forEach(d => { const i = document.createElement('i'); i.style.height = Math.round(d.mins / top * 100) + '%'; i.title = d.day + ': ' + d.mins + ' min'; days.appendChild(i); });
        const wl = $$('sdWeekList');
        wl.textContent = '';
        (j.list || []).slice(0, 12).forEach(x => { const d = document.createElement('div'); d.textContent = (x.name || 'NO NAME') + ' · ' + new Date(x.startAt).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + x.mins + ' MIN'; wl.appendChild(d); });
      }
    } catch (e) { /* next time */ }
  }

  async function book(replace) {
    const text = $$('sdBookText').value;
    if (!text.trim() && !replace) return;
    const r = await post('/api/studio/bookings', { text, replace });
    const j = await r.json().catch(() => ({}));
    say(r.ok ? 'Bookings saved.' + (j.skipped && j.skipped.length ? ' Skipped (no time found): ' + j.skipped.join('; ') : '') : (j.error || "Didn't save."));
    if (r.ok) $$('sdBookText').value = '';
    plus();
  }

  async function save(extra) {
    const body = Object.assign({ toGo: $$('sdToGo').checked, life: $$('sdLife').value, clean: $$('sdClean').value, resetAt: $$('sdAt').value.trim(),
      minFreeGb: Number($$('sdFree').value), keep: $$('sdKeep').checked,
      auto: $$('sdAuto').checked, quietMins: Number($$('sdQuiet').value), names: $$('sdNames').checked }, extra || {});
    const r = await post('/api/studio/settings', body);
    if (r.status === 401) return;
    const j = await r.json().catch(() => ({}));
    say(r.ok ? 'Saved.' : (j.error || "Didn't save."));
    load();
  }

  box.querySelectorAll('[data-on]').forEach(b => b.addEventListener('click', () => save({ on: b.dataset.on === 'true' })));
  $$('sdForm').addEventListener('submit', e => { e.preventDefault(); save(); });
  ['sdAuto', 'sdQuiet', 'sdNames'].forEach(id => $$(id).addEventListener('change', () => save()));
  $$('sdBookAdd').addEventListener('click', () => book(false));
  $$('sdBookSet').addEventListener('click', () => book(true));
  $$('sdClean2').addEventListener('click', async () => {
    const r = await post('/api/studio/clean', {});
    const j = await r.json().catch(() => ({}));
    say(r.ok ? 'Cleaned: ' + (j.deleted || 0) + ' set recording(s) deleted (only sets whose link had ended).' : (j.error || "Didn't clean."));
    load();
  });
  load();
  return { goStudio, setLine, LIFE, weekLine, bookLine };
})();
if (typeof module !== 'undefined') module.exports = StudioCard;
