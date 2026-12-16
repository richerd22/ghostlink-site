'use strict';
// #236 PRIVATE EVENT, NOISE LOG, BAR / BACKGROUND (STATUS → MORE; each off by default, the owner's switch).
// The booth's lines (this dashboard only, never the crowd's screens):
//   - DO NOT PLAY - DECK 2: <the host's line>  (loud, the moment it is LOADED) + WRONG ONE?
//   - TOASTS IN 5 MIN - MIC CHECK  + DONE / SKIP / +5     (the run of show's next line, from 30 min before)
//   - 5 dB UNDER LIMIT / AT LIMIT / OVER FOR 3 MIN        (NOISE LOG; BAR's is gentle: A BIT LOUD FOR NOW)
//   - MUST PLAY 3 OF 8 · HOST: No explicit lyrics.         (calm)
// Own file: if anything here throws, the rest of the dashboard carries on. Text nodes only for anything typed; the pure
// words run under Node (src/test/js/event236.test.js).
const EventCards = (() => {
  /** "21:30 First dance - mic check" lines into run-of-show rows. Bad lines come back in `bad`. Pure. */
  function showFromText(text, lead, crew) {
    const rows = [], bad = [];
    String(text || '').split('\n').forEach((raw, i) => {
      const line = raw.trim();
      if (!line) return;
      const m = /^(\d{1,2})[:.h]?(\d{2})\s+(.+)$/i.exec(line);
      if (!m || +m[1] > 23 || +m[2] > 59) { bad.push(i + 1); return; }
      const rest = m[3], cut = rest.search(/\s[-–—]\s/);
      rows.push({ t: m[1].padStart(2, '0') + ':' + m[2], n: (cut < 0 ? rest : rest.slice(0, cut)).trim(),
        note: cut < 0 ? '' : rest.slice(cut + 3).trim(), lead: lead == null ? 5 : lead, crew: crew !== false });
    });
    return { rows, bad };
  }
  /** Rows back to the text a person edits. Pure. */
  function showToText(rows) {
    return (rows || []).map(r => r.t + ' ' + r.n + (r.note ? ' - ' + r.note : '')).join('\n');
  }
  /** "23:00-07:00 80" lines into quiet hours. Pure. */
  function quietFromText(text) {
    const rows = [], bad = [];
    String(text || '').split('\n').forEach((raw, i) => {
      const line = raw.trim();
      if (!line) return;
      const m = /^(\d{1,2}:\d{2})\s*(?:-|to|–)\s*(\d{1,2}:\d{2})\s+(\d{2,3})(?:\s*db)?$/i.exec(line);
      if (!m) { bad.push(i + 1); return; }
      rows.push({ from: m[1], to: m[2], db: +m[3] });
    });
    return { rows, bad };
  }
  function quietToText(rows) { return (rows || []).map(w => w.from + '-' + w.to + ' ' + w.db).join('\n'); }

  /** What the booth shows from status.event / status.soundLimit. Pure. */
  function boothLines(s) {
    const ev = s && s.event, sl = s && s.soundLimit;
    const out = { warns: [], run: null, limit: null, info: null };
    if (ev) {
      out.warns = (ev.warn || []).map(w => ({ deck: w.deck, text: w.line + (w.air ? ' · ON AIR' : ''), air: !!w.air }));
      const n = ev.next;
      if (n) out.run = { id: n.id, text: n.line, soon: !!n.soon, due: !!n.due };
      const bits = [];
      if (ev.must && ev.must.total) bits.push('MUST PLAY ' + ev.must.done + ' OF ' + ev.must.total);
      if (ev.rules) bits.push('HOST: ' + ev.rules);
      if (bits.length) out.info = bits.join(' · ');
    }
    if (sl && sl.text) {
      const hot = ['NEAR', 'AT', 'OVER'].includes(sl.state);
      out.limit = { text: sl.text + (sl.srcLabel ? ' · ' + sl.srcLabel : ''), warn: hot && !sl.gentle, soft: hot && !!sl.gentle, over: sl.state === 'OVER' };
    }
    return out;
  }
  if (typeof document === 'undefined') return { showFromText, showToText, quietFromText, quietToText, boothLines };

  const st = document.createElement('style');
  st.textContent = `
    #evDnp { background: var(--warn); color: #000; border-color: var(--warn); font-weight: 800; font-size: 18px; display: grid; gap: 6px; }
    #evDnp .ev-w { display: flex; align-items: center; gap: 10px; min-width: 0; }
    #evDnp .ev-w span { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #evDnp button { flex: none; font: inherit; font-size: 12px; padding: 4px 8px; background: #000; color: var(--warn); border: 1px solid #000; }
    @media (max-height: 480px), (max-width: 520px) { #evDnp { font-size: 14px; } #evDnp button { font-size: 10px; padding: 2px 6px; } }
    #evRun { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--fg); border-color: var(--dim); font-weight: 700; }
    #evRun.soon { color: var(--warn); border-color: var(--warn); }
    #evRun.due { background: var(--fg); color: var(--bg); }
    #evRun .ev-t { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
    #evRun button { font: inherit; font-size: 11px; padding: 3px 7px; }
    #evLimit { color: var(--grey); border-color: var(--dim); font-weight: 600; }
    #evLimit.warn { color: var(--warn); border-color: var(--warn); }
    #evLimit.over { background: var(--warn); color: #000; }
    #evLimit.soft { color: var(--fg); border-color: var(--grey); }
    #evInfo { color: var(--grey); border-color: var(--dim); font-size: 13px; }
    .ev-card textarea { width: 100%; min-height: 6em; font: inherit; font-size: 13px; box-sizing: border-box; }
    .ev-card input[type=text] { font: inherit; padding: 6px; width: 100%; box-sizing: border-box; }
    .ev-card label { display: block; margin: 8px 0 2px; font-size: 12px; letter-spacing: .04em; color: var(--grey); }
    .ev-card .ev-list { margin: 6px 0; padding-left: 0; list-style: none; font-size: 13px; }
    .ev-card .ev-list li { padding: 2px 0; overflow-wrap: anywhere; }
    .ev-card .ev-list li.done { color: var(--grey); }
    .ev-card .ev-line { font-weight: 700; margin: 6px 0; }
    .ev-card select { font: inherit; padding: 4px; max-width: 100%; }
    .ev-card .seg button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }`;
  document.head.appendChild(st);

  // ---------------- the booth's lines ----------------
  const mk = (id, cls) => { const d = document.createElement('div'); d.id = id; d.className = cls; d.hidden = true; return d; };
  const dnpEl = mk('evDnp', 'alert'), runEl = mk('evRun', 'alert'), limEl = mk('evLimit', 'alert'), infoEl = mk('evInfo', 'alert');
  dnpEl.setAttribute('role', 'alert'); runEl.setAttribute('aria-live', 'polite'); limEl.setAttribute('role', 'status');
  const away = $('away');
  if (away && away.parentNode) { let at = away; [dnpEl, runEl, limEl, infoEl].forEach(e => { at.parentNode.insertBefore(e, at.nextSibling); at = e; }); }
  const runText = document.createElement('span'); runText.className = 'ev-t';
  runEl.append(runText);
  [['done', 'DONE'], ['skip', 'SKIP'], ['plus5', '+5']].forEach(([a, w]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = w; b.dataset.act = a;
    b.addEventListener('click', async e => {
      e.stopPropagation();
      const id = runEl.dataset.id; if (!id) return;
      const r = await post('/api/event/cue', { id, act: a });
      const j = await r.json().catch(() => ({}));
      sayOnce(r.ok ? j.said || 'Done.' : j.error || 'Not done.');
    });
    runEl.append(b);
  });
  let dnpKey = '';
  function paintBooth(s) {
    const L = boothLines(s);
    const k = JSON.stringify(L.warns);
    if (k !== dnpKey) {
      dnpKey = k;
      dnpEl.replaceChildren(...L.warns.map(w => {
        const row = document.createElement('div'); row.className = 'ev-w';
        const t = document.createElement('span'); t.textContent = w.text;
        const b = document.createElement('button'); b.type = 'button'; b.textContent = 'WRONG ONE?'; b.title = 'Not the song on the list: hide this for this track tonight';
        b.addEventListener('click', async e => { e.stopPropagation(); const r = await post('/api/event/wrong', { deck: w.deck }); if (!r.ok) sayOnce('Not done.'); });
        row.append(t, b); return row;
      }));
    }
    dnpEl.hidden = !L.warns.length;
    runEl.hidden = !L.run;
    if (L.run) {
      runEl.dataset.id = L.run.id;
      if (runText.textContent !== L.run.text) runText.textContent = L.run.text;
      runEl.classList.toggle('soon', L.run.soon && !L.run.due);
      runEl.classList.toggle('due', L.run.due);
    }
    limEl.hidden = !L.limit;
    if (L.limit) {
      if (limEl.textContent !== L.limit.text) limEl.textContent = L.limit.text;
      limEl.classList.toggle('warn', L.limit.warn && !L.limit.over);
      limEl.classList.toggle('over', L.limit.warn && L.limit.over);
      limEl.classList.toggle('soft', L.limit.soft);
    }
    infoEl.hidden = !L.info;
    if (L.info && infoEl.textContent !== L.info) infoEl.textContent = L.info;
  }

  // ---------------- the STATUS cards ----------------
  const evBox = $('eventBox'), nzBox = $('noiseBox'), barBox = $('barBox');
  if (evBox) {
    evBox.classList.add('ev-card');
    evBox.innerHTML = `
      <div class="note">A wedding, a birthday, a company party: the run of show with MC cues, the host's MUST PLAY and DO NOT PLAY lists, their rules. Nothing here touches the decks.</div>
      <div class="buttons seg" role="group" aria-label="PRIVATE EVENT"><button type="button" data-on="false">OFF</button><button type="button" data-on="true">ON</button></div>
      <div class="ev-line" id="evState"></div>
      <label for="evTitle">THE EVENT'S NAME</label><input type="text" id="evTitle" maxlength="40" placeholder="e.g. SAM &amp; ALEX">
      <label for="evShow">RUN OF SHOW: one a line, the time then the name (- a note for the MC)</label>
      <textarea id="evShow" placeholder="21:30 First dance&#10;22:00 Toasts - mic check&#10;22:30 Cake&#10;00:45 Last dance"></textarea>
      <label for="evLead">CREW HEADS-UP</label>
      <select id="evLead"><option value="0">AT THE MOMENT</option><option value="2">2 MIN BEFORE</option><option value="5" selected>5 MIN BEFORE</option><option value="10">10 MIN BEFORE</option><option value="15">15 MIN BEFORE</option></select>
      <label><input type="checkbox" id="evCrew" checked> SEND EACH ONE AS A CREW CALL (HARD STOP's panels, the crew screen)</label>
      <label for="evMust">MUST PLAY: one song a line, "Artist - Title" (or paste a list, or pick a .txt / .csv)</label>
      <textarea id="evMust"></textarea><input type="file" id="evMustFile" accept=".txt,.csv,text/plain,text/csv">
      <label for="evDnp2">DO NOT PLAY: same as above. The DJ is told the moment one is loaded on a deck.</label>
      <textarea id="evDnp2"></textarea><input type="file" id="evDnpFile" accept=".txt,.csv,text/plain,text/csv">
      <label for="evRules">THE HOST'S RULES (shown to the DJ)</label>
      <textarea id="evRules" maxlength="300" style="min-height:3em" placeholder="No explicit lyrics. No country. Requests welcome."></textarea>
      <div class="buttons"><button type="button" id="evSave">SAVE</button><a class="btn" id="evSum" href="/api/event/summary.txt" target="_blank" rel="noopener">THE SUMMARY</a></div>
      <ul class="ev-list" id="evTonight"></ul>
      <div class="note" id="evNote"></div>`;
    const fileInto = (inp, ta) => inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; if (!f) return; const t = await f.text(); ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + t; inp.value = ''; });
    fileInto($('evMustFile'), $('evMust'));
    fileInto($('evDnpFile'), $('evDnp2'));
    evBox.querySelectorAll('[data-on]').forEach(b => b.addEventListener('click', async () => {
      if (!unlocked) return needUnlock();
      const r = await post('/api/event/switch', { on: b.dataset.on === 'true' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return note('evNote', j.error || glWhy(r.status, j), true);
      paintEvent(j); note('evNote', j.on ? 'PRIVATE EVENT is on.' : 'PRIVATE EVENT is off.');
    }));
    $('evSave').addEventListener('click', async () => {
      if (!unlocked) return needUnlock();
      const sh = showFromText($('evShow').value, +$('evLead').value, $('evCrew').checked);
      if (sh.bad.length) return note('evNote', 'RUN OF SHOW line ' + sh.bad.join(', ') + ': start with a time, like 21:30 Toasts.', true);
      const r = await post('/api/event', { title: $('evTitle').value, rules: $('evRules').value, show: sh.rows, must: $('evMust').value, dnp: $('evDnp2').value });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return note('evNote', j.error || glWhy(r.status, j), true);
      evLoaded = true; paintEvent(j, true);
      note('evNote', 'Saved: ' + j.show.length + ' on the run of show, ' + j.must.length + ' MUST PLAY, ' + j.dnp.length + ' DO NOT PLAY.');
    });
  }
  let evLoaded = false, evAt = 0;
  function paintEvent(v, fill) {
    if (!v || !evBox) return;
    evBox.querySelectorAll('[data-on]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.on === 'true') === !!v.on)));
    const must = v.must || [], played = must.filter(m => m.played).length;
    $('evState').textContent = !v.on ? 'PRIVATE EVENT: OFF' : 'ON' + (v.title ? ' · ' + v.title : '') + ' · MUST PLAY ' + played + ' OF ' + must.length + ' · DO NOT PLAY ' + (v.dnp || []).length
      + (v.aired ? ' · ' + v.aired + ' AIRED' : '');
    if (fill || !evLoaded) {
      $('evTitle').value = v.title || '';
      $('evRules').value = v.rules || '';
      $('evShow').value = showToText(v.show);
      $('evMust').value = v.mustText || '';
      $('evDnp2').value = v.dnpText || '';
      if (v.show && v.show[0]) { $('evLead').value = String(v.show[0].lead); $('evCrew').checked = v.show[0].crew !== false; }
      evLoaded = true;
    }
    const li = (v.show || []).map(r => { const e = document.createElement('li'); e.textContent = (r.now || r.t) + '  ' + r.n + '  ' + (r.st === 'done' ? 'DONE' : r.st === 'skip' ? 'SKIPPED' : r.st === 'due' ? 'DUE' : '') + (r.called ? ' · CREW CALLED' : ''); if (r.st === 'done' || r.st === 'skip') e.className = 'done'; return e; });
    must.forEach(m => { const e = document.createElement('li'); e.textContent = (m.played ? '✓ ' : '· ') + m.entry; if (m.played) e.className = 'done'; li.push(e); });
    $('evTonight').replaceChildren(...li);
  }
  async function loadEvent() {
    evAt = Date.now();
    try {
      const r = await fetch('/api/event', { cache: 'no-store' });
      if (r.ok) paintEvent(await r.json());
      else if (r.status === 401 || r.status === 403) $('evState').textContent = 'Crew code or the password: unlock above to set up the event.';
    } catch (e) { /* the box is restarting */ }
  }

  if (nzBox) {
    nzBox.classList.add('ev-card');
    const opts = (a, f) => a.map(v => `<option value="${v}">${f(v)}</option>`).join('');
    nzBox.innerHTML = `
      <div class="note">The level every minute for a licence or a sound engineer: from HARD STOP's panels and the box's line, each kept apart, never averaged. A limit line on the booth, a CSV and a printable report.</div>
      <div class="buttons seg" role="group" aria-label="NOISE LOG"><button type="button" data-on="false">OFF</button><button type="button" data-on="true">ON</button></div>
      <div class="ev-line" id="nzLine"></div>
      <ul class="ev-list" id="nzSrcs"></ul>
      <label for="nzLimit">THE LIMIT</label><select id="nzLimit">${opts(Array.from({ length: 41 }, (_, i) => 70 + i), v => v + ' dB')}</select>
      <label for="nzBasis">MEASURED OVER</label><select id="nzBasis">${opts([1, 5, 15], v => v + ' MIN')}</select>
      <label for="nzWarn">WARN FROM</label><select id="nzWarn">${opts([1, 2, 3, 5, 6, 10], v => v + ' dB UNDER')}</select>
      <label for="nzSrc">WHICH METER DECIDES</label><select id="nzSrc"><option value="auto">AUTO: THE ROOM'S PANEL, ELSE THE LINE</option><option value="panels">HARD STOP PANELS ONLY</option><option value="line">THE LINE (WITH AN OFFSET)</option></select>
      <label for="nzOff">LINE OFFSET (optional): a meter's dB minus the line's dBFS, read at the same moment</label><input type="text" id="nzOff" inputmode="decimal" placeholder="e.g. 112">
      <div class="buttons"><button type="button" id="nzSave">SAVE</button></div>
      <label for="nzNight">EXPORT A NIGHT</label><select id="nzNight"></select>
      <div class="buttons"><a class="btn" id="nzCsv" href="/api/noise/export.csv" download>CSV</a><a class="btn" id="nzRep" href="/api/noise/report" target="_blank" rel="noopener">PRINTABLE REPORT</a></div>
      <div class="note" id="nzNote"></div>`;
    const send = async body => {
      if (!unlocked) return needUnlock();
      const r = await post('/api/noise/settings', body);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return note('nzNote', j.error || glWhy(r.status, j), true);
      note('nzNote', 'Saved.'); loadNoise(true);
    };
    nzBox.querySelectorAll('[data-on]').forEach(b => b.addEventListener('click', () => send({ on: b.dataset.on === 'true' })));
    $('nzSave').addEventListener('click', () => send({ limit: +$('nzLimit').value, basis: +$('nzBasis').value, warn: +$('nzWarn').value, source: $('nzSrc').value, lineOffset: $('nzOff').value.trim() }));
    $('nzNight').addEventListener('change', () => { const n = $('nzNight').value; $('nzCsv').href = '/api/noise/export.csv?night=' + n; $('nzRep').href = '/api/noise/report?night=' + n; });
  }
  let nzAt = 0, nzFilled = false;
  async function loadNoise(fill) {
    nzAt = Date.now();
    try {
      const r = await fetch('/api/noise', { cache: 'no-store' });
      if (!r.ok) { if (r.status === 401 || r.status === 403) $('nzLine').textContent = 'Crew code or the password: unlock above.'; return; }
      const v = await r.json();
      nzBox.querySelectorAll('[data-on]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.on === 'true') === !!v.on)));
      if (fill || !nzFilled) {
        $('nzLimit').value = String(v.limit); $('nzBasis').value = String(v.basis); $('nzWarn').value = String(v.warn); $('nzSrc').value = v.source;
        $('nzOff').value = v.lineOffset == null ? '' : String(v.lineOffset); nzFilled = true;
        const nights = (v.nights || []).length ? v.nights : [v.night];
        $('nzNight').replaceChildren(...nights.map(n => { const o = document.createElement('option'); o.value = n; o.textContent = n; return o; }));
      }
      paintNoise(v.live, v.on);
    } catch (e) { /* restarting */ }
  }
  function paintNoise(lv, on) {
    if (!nzBox) return;
    $('nzLine').textContent = !lv ? (on === false ? 'NOISE LOG: OFF' : 'Listening: the first reading comes in a few seconds.')
      : (lv.text || 'NO LIMIT ON') + (lv.db != null ? ' · ' + lv.db + ' dB over ' + lv.basis + ' min' : '') + (lv.minutesOver ? ' · ' + lv.minutesOver + ' min over tonight' : '');
    $('nzSrcs').replaceChildren(...((lv && lv.sources) || []).map(x => { const e = document.createElement('li');
      e.textContent = x.label + ': ' + x.db + ' ' + x.unit + (x.leq1 != null ? ' · 1 MIN ' + x.leq1 : '') + (x.unit === 'dBFS' ? ' (the line, not the room)' : x.cal ? ' (calibrated)' : '') + (x.decides ? ' · DECIDES' : ''); return e; }));
  }

  if (barBox) {
    barBox.classList.add('ev-card');
    barBox.innerHTML = `
      <div class="note">Music in the background: a sound ceiling, quieter hours, gentle words on the booth only (never the crowd's screens), and a plain house clock.</div>
      <div class="buttons seg" role="group" aria-label="BAR"><button type="button" data-on="false">OFF</button><button type="button" data-on="true">ON</button></div>
      <div class="ev-line" id="barLine"></div>
      <label for="barCeil">THE CEILING</label><select id="barCeil">${Array.from({ length: 41 }, (_, i) => 60 + i).map(v => `<option value="${v}">${v} dB</option>`).join('')}</select>
      <label for="barQuiet">QUIET HOURS: one a line, "23:00-07:00 78" (start-end then the ceiling in dB; across midnight is fine)</label>
      <textarea id="barQuiet" style="min-height:3em" placeholder="23:00-07:00 78"></textarea>
      <div class="buttons"><button type="button" id="barSave">SAVE</button><a class="btn" href="/house.html" target="_blank" rel="noopener">HOUSE CLOCK</a></div>
      <div class="note">BAR uses the same meter as NOISE LOG (a HARD STOP panel, or the line with an offset).</div>
      <div class="note" id="barNote"></div>`;
    const send = async body => {
      if (!unlocked) return needUnlock();
      const r = await post('/api/bar/settings', body);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return note('barNote', j.error || glWhy(r.status, j), true);
      note('barNote', 'Saved.'); paintBar(j, true);
    };
    barBox.querySelectorAll('[data-on]').forEach(b => b.addEventListener('click', () => send({ on: b.dataset.on === 'true' })));
    $('barSave').addEventListener('click', () => {
      const q = quietFromText($('barQuiet').value);
      if (q.bad.length) return note('barNote', 'QUIET HOURS line ' + q.bad.join(', ') + ': like 23:00-07:00 78.', true);
      send({ ceiling: +$('barCeil').value, quiet: q.rows });
    });
  }
  let barAt = 0, barFilled = false;
  function paintBar(v, fill) {
    if (!barBox || !v) return;
    barBox.querySelectorAll('[data-on]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.on === 'true') === !!v.on)));
    $('barLine').textContent = (v.on ? 'ON · NOW ' : 'OFF · ') + v.now.label + ' ' + v.now.db + ' dB';
    if (fill || !barFilled) { $('barCeil').value = String(v.ceiling); $('barQuiet').value = quietToText(v.quiet); barFilled = true; }
  }
  async function loadBar() {
    barAt = Date.now();
    try { const r = await fetch('/api/bar', { cache: 'no-store' }); if (r.ok) paintBar(await r.json()); } catch (e) { /* restarting */ }
  }

  const orig = renderStatus;
  renderStatus = function () {
    orig.apply(this, arguments);
    try {
      paintBooth(S.status);
      if (!$('status').hidden) {
        const now = Date.now();
        if (evBox && now - evAt > 8000) loadEvent();
        if (nzBox && now - nzAt > 5000) loadNoise();
        if (barBox && now - barAt > 15000) loadBar();
        if (nzBox && S.status.soundLimit) paintNoise(S.status.soundLimit);
      }
    } catch (e) { console.warn('event', e); }
  };
  return { boothLines };
})();
if (typeof module !== 'undefined') module.exports = EventCards;
