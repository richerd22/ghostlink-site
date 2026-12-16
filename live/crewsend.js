'use strict';
// SEND A CREW CALL (#82): the dashboard makes its own crew calls (LIGHTS ON in 2, THE DROP, LAST CALL, a photo
// count-in), as the phone's role (NOW → DJ / LIGHTS / PHOTO / MANAGER ...; DJ calls as BOOTH). Needs the crew code or
// the owner password. The box gives each one an id starting "gl-"; the HARD STOP app reads them from
// /api/hardstop/live `crew` and can pass them to its panels. Live calls can be cancelled here. Owner: THE DROP by itself.
// #107 AT THE DROP: the time row's last choice holds the call for the next drop of the deck on air (the box fires it on
// the downbeat); with no drop to aim at, the box says why and offers NEXT 16-BAR PHRASE / NOW here.
// Lives in NOW (#crewSend); uses app.js globals (role, ROLES, unlocked, post, needUnlock, pending, S). Text nodes only.
const CrewSend = (() => {
  const PICKS = [
    { txt: 'THE DROP', in: 16, mo: true },
    { txt: 'CO2', drop: true, mo: true },
    { txt: 'LIGHTS ON', in: 120, mo: false },
    { txt: 'LAST CALL', in: 60, mo: false },
    { txt: 'PHOTO COUNT-IN', in: 10, mo: true },
  ];
  const TIMES = [[0, 'NOW'], [10, '10 S'], [30, '30 S'], [60, '1 MIN'], [120, '2 MIN'], [300, '5 MIN']] // #174: one countdown style;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const who = () => { const r = typeof role === 'string' ? role : 'dj'; return r === 'dj' ? 'BOOTH' : ((ROLES[r] && ROLES[r].label) || 'CREW'); };
  const box = document.getElementById('crewSend');
  if (!box) return {};

  const wrap = el('details', 'crew-send');
  const sum = el('summary', null, 'SEND A CREW CALL');
  const as = el('div', 'cs-as');
  const picks = el('div', 'cs-picks');
  const txt = el('input', 'cs-txt'); txt.maxLength = 60; txt.placeholder = 'What to call (LIGHTS ON, RELEASING CO2 ...)';
  txt.setAttribute('aria-label', 'Crew call'); txt.autocomplete = 'off';
  const times = el('div', 'cs-times');
  const secs = el('input', 'cs-secs'); secs.type = 'number'; secs.min = '0'; secs.max = '3600'; secs.value = '30';
  secs.setAttribute('aria-label', 'Seconds to GO'); secs.inputMode = 'numeric';
  const ci = el('label', 'cs-check'); const ciBox = el('input'); ciBox.type = 'checkbox'; ci.append(ciBox, document.createTextNode(' COUNT-IN (the TV counts the last 10 s full screen)'));
  const send = el('button', 'cs-go', 'SEND'); send.type = 'button'; send.id = 'crewSendBtn';
  const note = el('div', 'note cs-note');
  const liveH = el('small', 'cs-liveh', 'LIVE CALLS'); const live = el('div', 'cs-live');
  const auto = el('label', 'cs-check cs-auto'); const autoBox = el('input'); autoBox.type = 'checkbox';
  auto.append(autoBox, document.createTextNode(' THE DROP BY ITSELF: 4 bars before the on-air deck\'s drop (owner; needs phrase-analysed tracks)'));

  PICKS.forEach(p => {
    const b = el('button', 'mini', p.txt); b.type = 'button';
    b.addEventListener('click', () => { txt.value = p.txt; atDrop = !!p.drop; if (!p.drop) secs.value = p.in; ciBox.checked = p.mo; mark(); });
    picks.append(b);
  });
  TIMES.forEach(([s, l]) => {
    const b = el('button', 'mini', l); b.type = 'button'; b.dataset.s = s;
    b.addEventListener('click', () => { secs.value = s; atDrop = false; mark(); });
    times.append(b);
  });
  times.append(secs, el('span', 'cs-unit', 's'));
  let atDrop = false;
  const dropBtn = el('button', 'mini cs-drop', 'AT THE DROP'); dropBtn.type = 'button';
  dropBtn.title = 'Held by the box, sent on the downbeat of the next drop of the deck on air';
  dropBtn.addEventListener('click', () => { atDrop = true; ciBox.checked = true; mark(); });
  times.append(dropBtn);
  const offer = el('div', 'cs-offer'); offer.hidden = true;
  secs.addEventListener('input', () => { atDrop = false; mark(); });
  function mark() {
    times.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', !atDrop && b.dataset.s === String(secs.value)));
    dropBtn.classList.toggle('on', atDrop);
    secs.disabled = atDrop;
    offer.hidden = true;
  }
  mark();

  // #127 URGENT: red and bigger on every screen and HARD STOP's panels (off again after each send, like HARD STOP's)
  const urg = el('label', 'cs-check cs-urgent'); const urgBox = el('input'); urgBox.type = 'checkbox';
  urg.append(urgBox, document.createTextNode(' URGENT (red, bigger, first on every screen)'));
  wrap.append(sum, as, picks, txt, times, ci, urg, send, note, offer, liveH, live, auto);
  box.append(wrap);

  function say(t, warn) { note.textContent = t; note.classList.toggle('warn', !!warn); }
  send.addEventListener('click', async () => {
    const t = txt.value.trim(), s = Number(secs.value);
    if (!t) { say('Type what to call, or tap one above.', true); return; }
    if (!(s >= 0 && s <= 3600)) { say('Seconds to GO: 0 to 3600.', true); return; }
    if (!unlocked) { pending = send; return needUnlock(); }
    if (atDrop) return sendAtDrop(t, '');
    const r = await post('/api/crew/call', { txt: t, in: s, mo: ciBox.checked, from: who(), urgent: urgBox.checked });
    if (r.ok) {
      const j = await r.json().catch(() => ({})), q = j.reach && j.reach.queued; // #162 NEVER A SILENT DROP
      say(q ? j.reach.say + ' CANCEL it under LIVE.' : 'Sent' + (urgBox.checked ? ' URGENT' : '') + ': ' + t + (s ? ' in ' + s + ' s' : ' NOW') + '.', q);
      // #233: the same across the top of every tab, with the clock time it goes (nobody wonders if it went)
      if (typeof glDone === 'function') glDone(q ? 'QUEUED · ' + t + ' · ' + j.reach.say : 'SENT · ' + t + (s ? ' · GOES AT ' + hhmm(new Date(Date.now() + s * 1000)) : ' · NOW'), { warn: !!q });
      txt.value = ''; urgBox.checked = false;
    }
    else if (r.status !== 401) { let e = 'Not sent.'; try { e = (await r.json()).error || e; } catch (x) {} say(e, true); }
  });

  /** AT THE DROP: held by the box. No drop to aim at: say why, offer what the box can do instead. */
  async function sendAtDrop(t, orElse) {
    offer.hidden = true;
    const r = await post('/api/crew/call', { txt: t, at: 'drop', orElse, mo: ciBox.checked, from: who() });
    let j = {}; try { j = await r.json(); } catch (x) {}
    if (r.ok) {
      txt.value = '';
      if (typeof glDone === 'function') glDone(j.at === 'now' ? 'SENT · ' + t + ' · NOW' : j.state === 'WAITING' ? 'HELD · ' + t + ' · AT THE DROP (waiting for one)' : 'HELD · ' + t + (j.at === 'phrase' ? ' · AT THE NEXT 16-BAR PHRASE' : ' · AT THE DROP') + ' · DECK ' + j.deck); // #233
      if (j.at === 'now') say((j.why || '') + ' ' + t + ' sent NOW.');
      else if (j.state === 'WAITING') say(t + ' AT THE DROP: waiting. ' + (j.why || ''));
      else say(t + (j.at === 'phrase' ? ' AT THE NEXT 16-BAR PHRASE' : ' AT THE DROP') + ': deck ' + j.deck + ', ' + j.bars + (j.bars === 1 ? ' bar' : ' bars') + ' away.');
      return;
    }
    if (r.status === 401) return;
    say(j.why || 'Not sent.', true);
    if (r.status !== 409 || !j.offer) return;
    const bs = j.offer.map(o => {
      const b = el('button', 'mini', o === 'phrase' ? 'NEXT 16-BAR PHRASE' + (j.phraseBars ? ' (' + j.phraseBars + ' BARS)' : '') : 'NOW');
      b.type = 'button';
      b.addEventListener('click', () => sendAtDrop(t, o));
      return b;
    });
    const x = el('button', 'mini', 'NOT NOW'); x.type = 'button'; x.addEventListener('click', () => { offer.hidden = true; say(''); });
    offer.replaceChildren(...bs, x);
    offer.hidden = false;
  }

  let liveKey = '';
  function renderLive() {
    as.textContent = 'AS ' + who() + ' · change it with the role buttons above';
    const calls = (S.crew || (S.status && S.status.crew) || []).filter(c => !c.go)
      .concat(((S.status && S.status.dropCalls) || []).filter(h => h.state === 'WAITING'));
    const k = calls.map(c => c.id + (c.state || '') + (Crew.marks ? Crew.marks(c) : '')).join('|') + unlocked;
    liveH.hidden = !calls.length;
    if (k === liveKey) return;
    liveKey = k;
    live.replaceChildren(...calls.map(c => {
      const row = el('div', 'cs-row');
      row.append(el('span', 'who', c.from || 'CREW'), el('b', null, Crew.label ? Crew.label(c) + (c.state === 'WAITING' ? ' · WAITING' : '') : c.txt));
      const m = Crew.marks ? Crew.marks(c) : ''; // #127: SEEN 23:41 (BOOTH) back to whoever sent it
      if (m) row.append(el('small', 'cs-marks', m));
      const x = el('button', 'mini', 'CANCEL'); x.type = 'button';
      x.addEventListener('click', async () => {
        if (!unlocked) { pending = x; return needUnlock(); }
        const r = await post('/api/crew/cancel', { id: c.id });
        say(r.ok ? 'Cancelled: ' + c.txt + '.' : r.status === 404 ? 'That call already went.' : 'Couldn\'t cancel.', !r.ok);
        if (typeof glDone === 'function' && r.status !== 401) glDone(r.ok ? 'CANCELLED · ' + c.txt : r.status === 404 ? 'That call already went: ' + c.txt : 'Couldn\'t cancel ' + c.txt, { warn: !r.ok }); // #233
      });
      row.append(x);
      return row;
    }));
  }
  setInterval(() => { if (!document.hidden && wrap.open) renderLive(); }, 1000);
  // #174: the fold stays as this phone left it (a crew call was 4 taps: open the fold again, every visit)
  try { if (localStorage.getItem('crewSendOpen') === '1') wrap.open = true; } catch (e) {}
  wrap.addEventListener('toggle', () => { try { localStorage.setItem('crewSendOpen', wrap.open ? '1' : '0'); } catch (e) {} if (wrap.open) { renderLive(); loadAuto(); } });

  async function loadAuto() {
    try { autoBox.checked = !!(await (await fetch('/api/crew/settings', { cache: 'no-store' })).json()).autoDrop; } catch (e) {}
  }
  autoBox.addEventListener('change', async () => {
    const want = autoBox.checked;
    if (!unlocked) { autoBox.checked = !want; pending = null; return needUnlock(); }
    const r = await post('/api/crew/settings', { autoDrop: want });
    if (r.status === 403) { autoBox.checked = !want; say('THE DROP BY ITSELF needs the owner\'s password, not the crew code.', true); return; }
    if (r.ok) say(want ? 'THE DROP BY ITSELF is on: a count-in call 4 bars before each drop.' : 'THE DROP BY ITSELF is off.');
  });
  return { renderLive };
})();
