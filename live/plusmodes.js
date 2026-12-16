'use strict';
// #235 RADIO, OPEN MIC (ACT TIMER) and SOUNDCHECK DAY on the dashboard. Own file (if it throws, the dashboard carries on);
// uses app.js's S (status) and post(). All of it stays hidden until the owner turns the feature on.
//  1. ON AIR: a red chip (a thin bar under the header) while a RADIO show is on (status.radio.onAir), the show's name.
//  2. ACT: a chip beside it while an act is timed (status.acts): green / amber / red with the time left; a tap opens
//     START · + 1 MIN · PAUSE · NEXT ACT · STOP (the crew code or the owner).
//  3. The owner's cards: STATUS → MORE → RADIO (#radioBox: switches, the shows, the play logs with CSV) and OPEN MIC
//     (#actsBox: on / minutes / amber / crew call, the TV link) and the SOUNDCHECK DAY link (#soundcheckBox).
// Text nodes only; the pure words run under Node (src/test/js/plus235.test.js).
const PlusModes = (() => {
  /** 4:59 / -0:12 from seconds. Pure. */
  function left(s) {
    const n = Math.abs(Math.trunc(s || 0)), m = Math.floor(n / 60), x = n % 60;
    return (s < 0 ? '-' : '') + m + ':' + String(x).padStart(2, '0');
  }

  /** The ACT chip's words and colour from status.acts: {text, cls} or null (nothing timed). Pure. */
  function actChip(a) {
    if (!a || !a.on || !a.state || a.state === 'idle') return null;
    const who = a.name ? a.name + ' ' : '';
    if (a.state === 'red') return { text: who + "TIME'S UP " + left(a.left), cls: 'red' };
    return { text: who + left(a.left) + (a.paused ? ' PAUSED' : ''), cls: a.state };
  }

  /** The ON AIR chip: "ON AIR · Night Drive" or null. Pure. */
  function airChip(r) {
    if (!r || !r.on || !r.onAir) return null;
    return 'ON AIR' + (r.onAir.show ? ' · ' + r.onAir.show : '');
  }

  /** A show in the owner's list: "MON WED 18:00 · 120 MIN · Night Drive / Juno". Pure. */
  function showLine(s) {
    const when = s.date ? s.date : (s.days || []).length === 7 ? 'DAILY' : (s.days || []).join(' ');
    return when + ' ' + s.at + ' · ' + s.mins + ' MIN · ' + (s.name || 'NO NAME') + (s.host ? ' / ' + s.host : '');
  }

  if (typeof document === 'undefined') return { left, actChip, airChip, showLine };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', 'mini', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const st = () => (typeof S !== 'undefined' && S.status) || {};
  const css = document.createElement('style');
  css.textContent = `
    .pm-bar { display: flex; gap: 6px; padding: 3px 8px; align-items: center; min-width: 0; }
    .pm-bar[hidden] { display: none; }
    .pm-chip { font-size: 11px; letter-spacing: .08em; padding: 2px 8px; border: 1px solid var(--line); background: transparent; color: var(--fg); white-space: nowrap; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; align-self: center; }
    .pm-chip[hidden] { display: none; }
    .pm-chip.air { background: #d0021b; border-color: #d0021b; color: #fff; font-weight: 600; }
    .pm-chip.green { border-color: #34c759; color: #34c759; }
    .pm-chip.amber { border-color: #ffb000; color: #ffb000; }
    .pm-chip.red { background: #d0021b; border-color: #d0021b; color: #fff; }
    .pm-panel { position: fixed; right: 8px; top: 72px; z-index: 50; background: var(--bg); border: 1px solid var(--fg); padding: 8px; display: flex; flex-wrap: wrap; gap: 6px; max-width: calc(100vw - 16px); }
    .pm-panel[hidden] { display: none; }
    #radioBox, #actsBox { display: grid; gap: 8px; max-width: 560px; }
    #radioBox textarea { font: inherit; font-size: 13px; width: 100%; min-height: 84px; padding: 7px; }
    #radioBox label, #actsBox label { display: flex; gap: 8px; align-items: center; font-size: 13px; }
    #radioBox .pm-list, #actsBox .pm-list { display: grid; gap: 4px; font-size: 13px; }
    #radioBox .pm-list div { border-top: 1px solid var(--dim); padding-top: 4px; display: flex; gap: 8px; justify-content: space-between; align-items: center; overflow-wrap: anywhere; }`;
  document.head.appendChild(css);

  // ---- 1 + 2: the chips ----
  const air = el('span', 'pm-chip air');
  air.hidden = true;
  air.setAttribute('role', 'status');
  const act = el('button', 'pm-chip');
  act.type = 'button';
  act.hidden = true;
  act.title = 'OPEN MIC: the act on now';
  const panel = el('div', 'pm-panel');
  panel.hidden = true;
  const tap = async (path, body) => { try { await post(path, body || {}); } catch (e) { /* the next second says */ } };
  panel.append(btn('START', () => tap('/api/acts/start')), btn('+ 1 MIN', () => tap('/api/acts/plus', { mins: 1 })),
    btn('PAUSE', () => tap('/api/acts/pause', { on: !(st().acts && st().acts.paused) })),
    btn('NEXT ACT ▶', () => tap('/api/requests/line/next', {})), btn('STOP', () => tap('/api/acts/stop')), btn('CLOSE', () => { panel.hidden = true; }));
  document.body.appendChild(panel);
  act.addEventListener('click', () => { panel.hidden = !panel.hidden; });
  // a thin bar under the header (the nav is full on the corner window); hidden unless a show or an act is on
  const bar = el('div', 'pm-bar');
  bar.hidden = true;
  bar.append(air, act);
  function place() {
    if (bar.parentNode) return;
    const at = document.getElementById('alert'), h = document.querySelector('header');
    if (at && at.parentNode) at.parentNode.insertBefore(bar, at);
    else if (h && h.parentNode) h.parentNode.insertBefore(bar, h.nextSibling);
  }
  place();
  let actLocal = null, actAt = 0;
  function paint() {
    const s = st();
    const a = airChip(s.radio);
    air.hidden = !a;
    if (a) air.textContent = a;
    // the act's seconds count down here between status pushes
    if (s.acts && s.acts !== actLocal) { actLocal = s.acts; actAt = Date.now(); }
    const live = actLocal && !actLocal.paused && actLocal.left != null ? Object.assign({}, actLocal, { left: actLocal.left - Math.floor((Date.now() - actAt) / 1000) }) : actLocal;
    if (live && live.left != null && live.state !== 'idle') live.state = live.left <= 0 ? 'red' : live.left <= (live.warnMins || 1) * 60 ? 'amber' : 'green';
    const c = actChip(live);
    act.hidden = !c;
    if (c) { act.textContent = 'ACT ' + c.text; act.className = 'pm-chip ' + c.cls; }
    if (!c && !(s.acts && s.acts.on)) panel.hidden = true;
    bar.hidden = air.hidden && act.hidden;
    if (!bar.hidden) { const r = bar.getBoundingClientRect(); panel.style.top = Math.round(r.bottom + 4) + 'px'; }
  }
  setInterval(() => { try { place(); paint(); } catch (e) { /* never stops the page */ } }, 1000);

  // ---- 3: the owner's cards ----
  const rb = $('radioBox');
  if (rb) {
    rb.innerHTML = `
      <div class="note">A box in a radio studio: a show schedule, ON AIR on the screens while a show is on, each show recorded by itself, and a play log per show for the station's reporting.</div>
      <label class="check"><input type="checkbox" id="pmRadioOn"> RADIO ON</label>
      <label class="check"><input type="checkbox" id="pmRadioRec"> RECORD EACH SHOW (named by the show; the host gets a pickup link)</label>
      <div class="note">Shows, one a line: days, time, minutes, show / host. "MON WED 18:00 120 Night Drive / Juno" · "DAILY 7am 180 Breakfast / Sam" · "SAT 22:00 60 Club Hour".</div>
      <textarea id="pmShows" placeholder="MON WED 18:00 120 Night Drive / Juno"></textarea>
      <div class="buttons"><button type="button" id="pmShowAdd">ADD</button><button type="button" id="pmShowSet">REPLACE ALL</button><a class="btn" href="/onair.html" target="_blank" rel="noopener">OPEN THE ON AIR SCREEN</a></div>
      <div class="pm-list" id="pmShowList"></div>
      <b>PLAY LOGS</b>
      <div class="note">Each recorded show: date, start, artist, title, duration, label (when the players send it). Real titles: the owner's only.</div>
      <div class="pm-list" id="pmLogs"></div>
      <div class="note" id="pmRadioNote" role="status"></div>`;
    const say = t => { $('pmRadioNote').textContent = t || ''; };
    async function load() {
      let r;
      try { r = await fetch('/api/radio/settings', { cache: 'no-store' }); } catch (e) { return; }
      if (!r.ok) { say('Owner only: unlock with the password to set up RADIO.'); return; }
      const j = await r.json();
      $('pmRadioOn').checked = !!j.on; $('pmRadioRec').checked = j.record !== false;
      const l = $('pmShowList');
      l.textContent = '';
      (j.shows || []).forEach(s => {
        const d = el('div'), rm = btn('REMOVE', async () => { await post('/api/radio/settings', { remove: s.id }); load(); });
        d.append(el('span', null, showLine(s)), rm); l.appendChild(d);
      });
      if (!(j.shows || []).length) l.appendChild(el('div', null, 'No shows yet.'));
      const g = $('pmLogs');
      g.textContent = '';
      (j.logs || []).slice(0, 20).forEach(s => {
        const d = el('div'), a = el('a', 'btn mini', 'CSV');
        a.href = '/api/radio/log.csv?id=' + encodeURIComponent(s.id); a.setAttribute('download', '');
        d.append(el('span', null, (s.name || 'SHOW') + ' · ' + new Date(s.startAt).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + (s.code && s.linkLive ? ' · PICKUP ' + s.code : '')), a);
        g.appendChild(d);
      });
      if (!(j.logs || []).length) g.appendChild(el('div', null, 'No shows recorded yet.'));
    }
    async function set(body) {
      const r = await post('/api/radio/settings', body);
      const j = await r.json().catch(() => ({}));
      say(r.ok ? 'Saved.' + (j.skipped && j.skipped.length ? ' Skipped (no time found): ' + j.skipped.join('; ') : '') : (j.error || "Didn't save."));
      load();
      return r.ok;
    }
    $('pmRadioOn').addEventListener('change', () => set({ on: $('pmRadioOn').checked }));
    $('pmRadioRec').addEventListener('change', () => set({ record: $('pmRadioRec').checked }));
    $('pmShowAdd').addEventListener('click', async () => { if ($('pmShows').value.trim() && await set({ text: $('pmShows').value })) $('pmShows').value = ''; });
    $('pmShowSet').addEventListener('click', async () => { if (await set({ text: $('pmShows').value, replace: true })) $('pmShows').value = ''; });
    load();
  }

  const ab = $('actsBox');
  if (ab) {
    ab.innerHTML = `
      <div class="note">OPEN MIC, OPEN DECKS, COMEDY: a timer per act on the TV and here. Green, amber in the last minute, red at time. With ASK THE DJ as A LINE (or KARAOKE), NEXT starts the next act's timer by itself.</div>
      <label class="check"><input type="checkbox" id="pmActsOn"> ACT TIMER ON</label>
      <label>MINUTES PER ACT <select id="pmActsMins"></select></label>
      <label>AMBER <select id="pmActsWarn"><option value="1">1 MIN BEFORE</option><option value="2">2 MIN BEFORE</option></select></label>
      <label class="check"><input type="checkbox" id="pmActsCall"> A CREW CALL AT TIME (to HARD STOP panels)</label>
      <div class="buttons"><a class="btn" href="/acts.html" target="_blank" rel="noopener">OPEN THE ACT TIMER SCREEN</a></div>
      <div class="note" id="pmActsNote" role="status"></div>`;
    [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 30].forEach(m => { const o = el('option', null, m + ' MIN'); o.value = String(m); $('pmActsMins').appendChild(o); });
    const say = t => { $('pmActsNote').textContent = t || ''; };
    async function load() {
      let r;
      try { r = await fetch('/api/settings', { cache: 'no-store' }); } catch (e) { return; }
      if (!r.ok) { say('Unlock to set up the ACT TIMER.'); return; }
      const j = await r.json(), v = {};
      (j.list || []).forEach(x => { if (x && x.key) v[x.key] = x.value; });
      if (v['acts.on'] != null) $('pmActsOn').checked = !!v['acts.on'];
      if (v['acts.mins'] != null) $('pmActsMins').value = String(v['acts.mins']);
      if (v['acts.warnMins'] != null) $('pmActsWarn').value = String(v['acts.warnMins']);
      if (v['acts.call'] != null) $('pmActsCall').checked = !!v['acts.call'];
    }
    async function set(key, value) {
      const r = await post('/api/settings/set', { key, value });
      const j = await r.json().catch(() => ({}));
      say(r.ok ? 'Saved.' : (j.error || "Didn't save (the owner's password)."));
    }
    $('pmActsOn').addEventListener('change', () => set('acts.on', $('pmActsOn').checked));
    $('pmActsMins').addEventListener('change', () => set('acts.mins', $('pmActsMins').value));
    $('pmActsWarn').addEventListener('change', () => set('acts.warnMins', $('pmActsWarn').value));
    $('pmActsCall').addEventListener('change', () => set('acts.call', $('pmActsCall').checked));
    load();
  }
  return { left, actChip, airChip, showLine };
})();
if (typeof module !== 'undefined') module.exports = PlusModes;
