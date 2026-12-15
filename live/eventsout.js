'use strict';
// #227 EVENTS OUT (STATUS → MORE → EVENTS OUT, owner). Tell other things what happens tonight: up to 8 WEBHOOKS (a
// Discord or Slack channel, Home Assistant, a script) with the events each wants, and the OBS LINK (scenes, a text
// source, recording). Everything is off until the owner adds it. Own file: if anything here throws, the rest of the
// dashboard carries on. Text nodes only; the pure words run under Node.
const EventsOutCard = (() => {
  /** The card's ticks: one box can cover two events (DEAD AIR + MUSIC BACK ...). */
  const GROUPS = [
    ['set_start', 'SET STARTS'], ['changeover', 'CHANGEOVER'], ['next_10,next_5,next_1', 'NEXT DJ IN 10 / 5 / 1 MIN'],
    ['track', 'TRACK ON AIR'], ['drop', 'DROP'], ['dead_air,dead_air_back', 'DEAD AIR + BACK'],
    ['crew_call', 'CREW CALL SENT'], ['crew_answer', 'CREW CALL ANSWERED'], ['hold,hold_end', 'HOLD / SHOW STOP + OVER'],
    ['doors', 'DOORS'], ['music_off', 'MUSIC OFF'], ['end_of_night', 'END OF NIGHT + BOX REPORT'],
    ['spare_took_over', 'SPARE TOOK OVER'], ['box_problem,box_ok', 'BOX PROBLEM + ALL GOOD'],
  ];
  const FORMATS = { json: 'PLAIN JSON', discord: 'DISCORD', slack: 'SLACK' };

  function ago(ms, now) {
    const s = Math.max(0, Math.round(((now || Date.now()) - ms) / 1000));
    return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago';
  }

  /** One hook's state line, plain. Pure. */
  function hookLine(h, now) {
    const x = (h && h.health) || {};
    if (!h.on) return 'PAUSED';
    if (x.state === 'failing') return 'NOT GOING: ' + x.failing + (x.waiting ? ' · ' + x.waiting + ' waiting, it keeps trying' : '');
    if (x.state === 'waiting') return x.waiting + ' waiting to go';
    if (x.state === 'ok') return (x.line || 'SENT') + ' · ' + ago(x.lastOkAt, now);
    return 'Nothing sent yet';
  }

  /** Which tick boxes are on for these event ids. Pure. */
  function ticked(events) {
    const on = new Set(events || []);
    return GROUPS.map(([ids]) => ids.split(',').some(i => on.has(i)));
  }

  /** The event ids from the ticks. Pure. */
  function fromTicks(ticks) {
    const out = [];
    GROUPS.forEach(([ids], i) => { if (ticks[i]) out.push(...ids.split(',')); });
    return out;
  }

  /** "ANNA = ANNA CAM" lines to {anna: "ANNA CAM"} and back. Pure. */
  function parseScenes(text) {
    const m = {};
    String(text || '').split('\n').forEach(l => {
      const i = l.indexOf('=');
      if (i < 1) return;
      const k = l.slice(0, i).trim(), v = l.slice(i + 1).trim();
      if (k && v) m[k] = v;
    });
    return m;
  }
  function scenesText(m) {
    return Object.keys(m || {}).map(k => k.toUpperCase() + ' = ' + m[k]).join('\n');
  }

  if (typeof document === 'undefined') return { GROUPS, hookLine, ticked, fromTicks, parseScenes, scenesText, ago };

  const box = $('eventsOutBox');
  if (!box) return {};
  const st = document.createElement('style');
  st.textContent = `
    #eventsOutBox h4 { margin: 14px 0 4px; font-size: 14px; letter-spacing: .06em; }
    #eventsOutBox .eo-list { display: grid; gap: 8px; margin: 8px 0; }
    #eventsOutBox .eo-item { border-top: 1px solid var(--dim); padding-top: 8px; display: grid; gap: 3px; }
    #eventsOutBox .eo-item b { font-size: 15px; overflow-wrap: anywhere; }
    #eventsOutBox small { color: var(--grey); font-size: 13px; overflow-wrap: anywhere; }
    #eventsOutBox .eo-warn { color: var(--warn, #f5a623); font-size: 13px; }
    #eventsOutBox form { border: 1px solid var(--dim); padding: 10px; margin: 8px 0; display: grid; gap: 8px; max-width: 520px; }
    #eventsOutBox form label { display: grid; gap: 3px; font-size: 13px; }
    #eventsOutBox input[type=text], #eventsOutBox input[type=password], #eventsOutBox input[type=number], #eventsOutBox select, #eventsOutBox textarea { font: inherit; padding: 7px; min-width: 0; width: 100%; box-sizing: border-box; }
    #eventsOutBox .eo-checks { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 4px 10px; }
    #eventsOutBox .eo-checks label, #eventsOutBox label.check { display: flex; gap: 8px; align-items: center; font-size: 13px; }
    #eventsOutBox .eo-checks input, #eventsOutBox label.check input { width: 18px; height: 18px; margin: 0; accent-color: var(--fg); flex: 0 0 18px; }
    #eventsOutBox .seg button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }
    #eventsOutBox .eo-two { display: grid; grid-template-columns: 1fr 90px; gap: 8px; }
    #eventsOutBox .eo-obsline { font-weight: 600; margin: 6px 0; }`;
  document.head.appendChild(st);
  const checks = GROUPS.map(([ids, name], i) => `<label><input type="checkbox" data-g="${i}"><span>${name}</span></label>`).join('');
  box.innerHTML = `
    <div class="note">Tell other things what happens tonight: a chat channel, a home automation, a script, OBS. Nothing goes out until you add it here. <button type="button" class="q" data-tip aria-label="More">?</button></div>
    <div class="note tip" hidden>A webhook is an address a service gives you (Discord: channel settings, Integrations, Webhooks; Slack: an incoming webhook). GHOST LINK posts to it when the things you tick happen. If the service is down, messages wait (up to 100, for 6 hours) and go when it's back; the box never slows down for it. Hidden IDs go out as ID - ID. How to: ghostlink.cold.fyi/help, HOW TO, EVENTS OUT.</div>
    <h4>WEBHOOKS</h4>
    <div class="eo-list" id="eoList"></div>
    <div class="buttons"><button type="button" id="eoAdd">ADD A WEBHOOK</button></div>
    <form id="eoForm" hidden autocomplete="off">
      <label>ADDRESS <input type="text" id="eoUrl" placeholder="https://..." inputmode="url" spellcheck="false"></label>
      <label>NAME <input type="text" id="eoName" maxlength="40" placeholder="e.g. CREW CHAT"></label>
      <div class="buttons seg" role="group" aria-label="Format"><button type="button" data-f="json">PLAIN JSON</button><button type="button" data-f="discord">DISCORD</button><button type="button" data-f="slack">SLACK</button></div>
      <div class="eo-checks" id="eoChecks">${checks}</div>
      <label class="check"><input type="checkbox" id="eoNoNames"> NO TRACK NAMES (just "new track on air")</label>
      <label class="check"><input type="checkbox" id="eoVenue"> SAY THE VENUE'S NAME</label>
      <label>SECRET (optional: signs each message, for your own scripts) <input type="password" id="eoSecret" placeholder="8 or more characters" spellcheck="false"></label>
      <label>AT MOST, A MINUTE <input type="number" id="eoPerMin" min="1" max="60" value="20"></label>
      <div class="note" id="eoFormNote"></div>
      <div class="buttons"><button type="submit">SAVE</button><button type="button" id="eoCancel">CANCEL</button></div>
    </form>
    <h4>OBS</h4>
    <div class="eo-obsline" id="eoObsLine" role="status"></div>
    <div class="buttons seg" role="group" aria-label="OBS link"><button type="button" data-obs="off">OFF</button><button type="button" data-obs="on">ON</button></div>
    <form id="eoObs" autocomplete="off">
      <div class="eo-two"><label>OBS COMPUTER'S ADDRESS <input type="text" id="eoHost" placeholder="e.g. 192.168.1.50" spellcheck="false"></label><label>PORT <input type="number" id="eoPort" min="1" max="65535" value="4455"></label></div>
      <label>PASSWORD (OBS: Tools, WebSocket Server Settings, Show Connect Info) <input type="password" id="eoPw" spellcheck="false"></label>
      <label>SCENE WHEN A DJ GOES ON <input type="text" id="eoDjScene" placeholder="e.g. DJ ON (blank: leave it)"></label>
      <label>A SCENE PER DJ (one a line: NAME = SCENE) <textarea id="eoPerDj" rows="2" placeholder="ANNA = ANNA CAM"></textarea></label>
      <label>CHANGEOVER SCENE (for 20 s, then the DJ's) <input type="text" id="eoChange"></label>
      <label>HOLD / SHOW STOP SCENE <input type="text" id="eoHold"></label>
      <label>END OF NIGHT SCENE <input type="text" id="eoEnd"></label>
      <div class="eo-two"><label>TEXT SOURCE'S NAME <input type="text" id="eoText" placeholder="e.g. NOW PLAYING"></label>
        <label>SHOWS <select id="eoWhat"><option value="now">TRACK</option><option value="dj">DJ</option><option value="next">NEXT</option><option value="all">ALL</option></select></label></div>
      <label class="check"><input type="checkbox" id="eoRecStart"> START RECORDING AT DOORS</label>
      <label class="check"><input type="checkbox" id="eoRecStop"> STOP RECORDING AT MUSIC OFF</label>
      <div class="buttons"><button type="submit">SAVE OBS</button><button type="button" id="eoRetry">TRY NOW</button></div>
    </form>
    <h4>LAST EVENTS</h4>
    <div id="eoRecent"><small>None yet.</small></div>
    <div class="note" id="eoNote"></div>`;
  box.querySelector('[data-tip]').addEventListener('click', () => { const t = box.querySelector('.tip'); t.hidden = !t.hidden; });

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const say = (t, warn) => note('eoNote', t || '', warn);
  let card = null, editing = null, fmt = 'json', loadedAt = 0, obsDirty = false;

  async function load() {
    loadedAt = Date.now();
    let r;
    try { r = await fetch('/api/events-out', { cache: 'no-store' }); } catch (e) { return; }
    if (!r.ok) {
      card = null;
      $('eoList').textContent = '';
      say(r.status === 403 ? "EVENTS OUT needs the owner's password, not tonight's crew code." : 'Owner only: unlock with the password to set up EVENTS OUT.');
      return;
    }
    const first = !card;
    card = await r.json();
    if (first) say('');
    paint();
  }

  function paint() {
    if (!card) return;
    const list = $('eoList');
    list.textContent = '';
    if (!card.hooks.length) list.append(el('small', null, 'No webhooks yet.'));
    card.hooks.forEach(h => {
      const it = el('div', 'eo-item');
      it.append(el('b', null, h.name + ' · ' + (FORMATS[h.format] || h.format)));
      it.append(el('small', null, h.address + (h.signed ? ' · signed' : '') + (h.noNames ? ' · no track names' : '')));
      it.append(el('small', null, hookLine(h)));
      if (h.warn) it.append(el('div', 'eo-warn', h.warn));
      const row = el('div', 'buttons');
      const t = el('button', null, 'TEST'); t.type = 'button';
      t.addEventListener('click', async () => {
        t.disabled = true; t.textContent = 'SENDING…';
        const j = await act({ action: 'test', id: h.id }, true);
        t.disabled = false; t.textContent = 'TEST';
        if (j && j.say) say(j.say, !j.ok);
      });
      const e = el('button', null, 'EDIT'); e.type = 'button';
      e.addEventListener('click', () => openForm(h));
      const p = el('button', null, h.on ? 'PAUSE' : 'RESUME'); p.type = 'button';
      p.addEventListener('click', () => act({ action: 'hook', id: h.id, on: !h.on }));
      const d = el('button', 'hold', 'REMOVE'); d.type = 'button';
      d.addEventListener('click', () => {
        if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = 'REMOVE: SURE?'; setTimeout(() => { d.dataset.sure = ''; d.textContent = 'REMOVE'; }, 4000); return; }
        act({ action: 'delete', id: h.id }, false, 'Removed.');
      });
      row.append(t, e, p, d);
      it.append(row);
      list.append(it);
    });
    $('eoAdd').hidden = card.hooks.length >= (card.max || 8);
    const o = card.obs || {};
    $('eoObsLine').textContent = (o.line || 'OBS: OFF') + (o.lastError ? ' · last no: ' + o.lastError : '');
    box.querySelectorAll('[data-obs]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.obs === 'on') === !!o.on)));
    if (!obsDirty) {
      $('eoHost').value = o.host || ''; $('eoPort').value = o.port || 4455;
      $('eoPw').value = ''; $('eoPw').placeholder = o.hasPassword ? 'saved (type to change)' : '';
      $('eoDjScene').value = o.djScene || ''; $('eoPerDj').value = scenesText(o.djScenes);
      $('eoChange').value = o.changeoverScene || ''; $('eoHold').value = o.holdScene || ''; $('eoEnd').value = o.endScene || '';
      $('eoText').value = o.textSource || ''; $('eoWhat').value = o.textWhat || 'now';
      $('eoRecStart').checked = !!o.recordAtDoors; $('eoRecStop').checked = !!o.stopAtMusicOff;
    }
    const rec = $('eoRecent');
    rec.textContent = '';
    if (!card.recent || !card.recent.length) rec.append(el('small', null, 'None yet.'));
    else card.recent.forEach(x => { rec.append(el('small', null, new Date(x.at).toTimeString().slice(0, 5) + '  ' + x.text)); rec.append(document.createElement('br')); });
  }

  async function act(body, raw, done) {
    const r = await post('/api/events-out', body);
    if (r.status === 401) return null; // post() asks for the password
    const j = await r.json().catch(() => ({}));
    if (j && j.card) { card = j.card; paint(); }
    if (raw) return j;
    if (!r.ok) { say(j.error || "Didn't work: " + glWhy(r.status, j), true); return null; }
    say(j.warn || done || '', !!j.warn);
    return j;
  }

  function setFmt(f) { fmt = f; box.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === f))); }
  function openForm(h) {
    if (!card) return needUnlock();
    editing = h || null;
    $('eoForm').hidden = false;
    $('eoUrl').value = ''; $('eoUrl').placeholder = h ? h.address + ' (type to change)' : 'https://...';
    $('eoName').value = h ? h.name : '';
    setFmt(h ? h.format : 'json');
    const t = ticked(h ? h.events : (card && card.defaults) || []);
    box.querySelectorAll('#eoChecks input').forEach((c, i) => { c.checked = t[i]; });
    $('eoNoNames').checked = !!(h && h.noNames); $('eoVenue').checked = !!(h && h.venueOk);
    $('eoSecret').value = ''; $('eoSecret').placeholder = h && h.signed ? 'saved (type to change)' : '8 or more characters';
    $('eoPerMin').value = h ? h.perMin : 20;
    note('eoFormNote', '');
    $('eoUrl').focus();
  }
  $('eoAdd').addEventListener('click', () => openForm(null));
  $('eoCancel').addEventListener('click', () => { $('eoForm').hidden = true; editing = null; });
  box.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => setFmt(b.dataset.f)));
  $('eoUrl').addEventListener('input', () => {
    const u = $('eoUrl').value;
    if (/discord(app)?\.com\/api\/webhooks/.test(u)) setFmt('discord'); else if (/hooks\.slack\.com/.test(u)) setFmt('slack');
  });
  $('eoForm').addEventListener('submit', async e => {
    e.preventDefault();
    const ticks = [...box.querySelectorAll('#eoChecks input')].map(c => c.checked);
    const events = fromTicks(ticks);
    if (!events.length) return note('eoFormNote', 'Tick at least one thing to send.', true);
    const body = { action: 'hook', name: $('eoName').value.trim(), format: fmt, events, noNames: $('eoNoNames').checked, venueOk: $('eoVenue').checked, perMin: +$('eoPerMin').value || 20 };
    if (editing) body.id = editing.id;
    if ($('eoUrl').value.trim()) body.url = $('eoUrl').value.trim();
    else if (!editing) return note('eoFormNote', 'Paste the address the service gave you.', true);
    if ($('eoSecret').value) body.secret = $('eoSecret').value;
    const r = await post('/api/events-out', body);
    if (r.status === 401) return;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return note('eoFormNote', j.error || "Didn't save: " + glWhy(r.status, j), true);
    $('eoForm').hidden = true; editing = null;
    if (j.card) { card = j.card; paint(); }
    say(j.warn || 'Saved. Tap TEST to send a test message.', !!j.warn);
  });
  function obsBody(on) {
    const b = { action: 'obs', on, host: $('eoHost').value.trim(), port: +$('eoPort').value || 4455, djScene: $('eoDjScene').value.trim(),
      djScenes: parseScenes($('eoPerDj').value), changeoverScene: $('eoChange').value.trim(), holdScene: $('eoHold').value.trim(),
      endScene: $('eoEnd').value.trim(), textSource: $('eoText').value.trim(), textWhat: $('eoWhat').value,
      recordAtDoors: $('eoRecStart').checked, stopAtMusicOff: $('eoRecStop').checked };
    if ($('eoPw').value) b.password = $('eoPw').value;
    return b;
  }
  $('eoObs').addEventListener('input', () => { obsDirty = true; });
  async function saveObs(on, done) {
    const j = await act(obsBody(on), false, done);
    if (j) { obsDirty = false; paint(); }
  }
  box.querySelectorAll('[data-obs]').forEach(b => b.addEventListener('click', () =>
    saveObs(b.dataset.obs === 'on', b.dataset.obs === 'on' ? 'OBS LINK on: it connects by itself.' : 'OBS LINK off.')));
  $('eoObs').addEventListener('submit', e => { e.preventDefault(); saveObs(!!(card && card.obs && card.obs.on), 'OBS saved.'); });
  $('eoRetry').addEventListener('click', () => act({ action: 'obsRetry' }, false, 'Trying OBS now.'));

  let was = null;
  setInterval(() => {
    if (document.body.classList.contains('remote')) return;
    const now = curView() === 'status'; // the box decides who sees it (401 / 403 say so), like SPARE's card
    if (now && (!was || Date.now() - loadedAt > (card ? 5000 : 15000)) && $('eoForm').hidden) load();
    was = now;
  }, 1000);
  return { load };
})();
if (typeof module !== 'undefined') module.exports = EventsOutCard;
