'use strict';
/*
 * #315 PLANNED SILENCE (core/Hub.planSilence, POST /api/safety/quiet). New Year's Eve: the DJ stops the music for the
 * countdown and DEAD AIR used to go off 10 s later. Now one tap says "the music stops on purpose":
 *  - on the DEAD AIR line itself: PLANNED? NO DEAD AIR FOR 5 MIN (the owner's minutes, YOUR WAY deadair.planned);
 *  - on the MIDNIGHT COUNTDOWN line (MIDNIGHT IN 9:59): PLAN THE SILENCE covers up to the moment + those minutes;
 *  - on NOW under SHOW STOP / HOLD: PLANNED SILENCE (a fold: why, how long, START / END). GO finds it ("countdown").
 * While it lasts every dashboard shows one calm line, "SILENCE PLANNED UNTIL 00:05 · COUNTDOWN", with END. It ends by
 * itself at that time or when the music is back after the silence; a silence still going then is DEAD AIR at once.
 * Nothing here touches the players. Crew code or owner (like HOLD). Text nodes only; own file: without it, as before.
 * Pure parts load under Node (src/test/js/quiet.test.js).
 */
const Quiet = (() => {
  const MINS = [2, 5, 10, 15];
  const WHY = ['COUNTDOWN', 'SPEECH', 'TOAST'];
  /** The planned silence on now (status.plannedSilence), else null. Pure. */
  function planned(st, now) { const p = st && st.plannedSilence; return p && typeof p.until === 'number' && p.until > now ? p : null; }
  /** The owner's one-tap minutes (YOUR WAY deadair.planned; 5 = the default). Pure. */
  function mins(st) { const m = st && st.way && +st.way['deadair.planned']; return MINS.includes(m) ? m : 5; }
  /** The button on the DEAD AIR line. Pure. */
  function hushText(st) { return 'PLANNED? NO DEAD AIR FOR ' + mins(st) + ' MIN'; }
  /** Minutes from now that cover a countdown at `at` plus `after` minutes past it (1-30); null = too far off or past. Pure. */
  function aroundCountdown(at, now, after) {
    if (typeof at !== 'number' || at <= now) return null;
    const m = Math.ceil((at - now) / 60000) + after;
    return m <= 30 ? Math.max(1, m) : null;
  }
  /** "hh:mm" in the phone's 12 / 24 h choice is app.js's; the box's own words come in p.text. Pure. */
  function lineText(p) { return p ? (p.heard ? 'MUSIC STOPPED ON PURPOSE · ' : '') + p.text : ''; }

  if (typeof document === 'undefined') return { MINS, WHY, planned, mins, hushText, aroundCountdown, lineText };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const st = () => (typeof S !== 'undefined' && S.status) || null;
  const boxNow = () => Date.now() - ((typeof S !== 'undefined' && S.skew) || 0);
  const who = () => { const r = typeof role === 'string' ? role : 'dj'; return r === 'dj' ? 'BOOTH' : ((typeof ROLES !== 'undefined' && ROLES[r] && ROLES[r].label) || 'CREW'); };
  const css = document.createElement('style');
  css.textContent = `
    .qs-line { margin: 8px 16px 0; padding: 4px 10px; border-left: 3px solid var(--grey, #9a9a9a); display: flex; gap: 8px; align-items: center; }
    .qs-line[hidden] { display: none !important; }
    .qs-line b { font-weight: 600; letter-spacing: .06em; flex: 1 1 auto; min-width: 0; }
    .qs-line small { color: var(--grey, #9a9a9a); }
    .qs-line button { margin: 0; min-height: 28px; padding: 0 10px; flex: none; }
    body.ln-small .qs-line { margin: 3px 10px 0; padding: 1px 8px; font-size: 12px; line-height: 16px; white-space: nowrap; }
    body.ln-small .qs-line b { overflow: hidden; text-overflow: ellipsis; }
    body.ln-small .qs-line small { display: none; }
    body.ln-small .qs-line button { min-height: 18px; padding: 0 6px; font-size: 11px; }
    .show-alerts div.dead-air .qs-hush { display: block; margin: 6px 0 0; background: #000; color: var(--warn, #ffb000); border: 1px solid #000; font-weight: 600; min-height: 36px; letter-spacing: .04em; }
    .show-alerts div.dead-air .qs-short { display: none; }
    body.fit-decks[data-view=decks] .show-alerts div.dead-air.qs, body.ln-small .show-alerts div.dead-air.qs { display: flex; align-items: center; gap: 8px; }
    body.fit-decks[data-view=decks] .show-alerts div.qs .qs-d, body.ln-small .show-alerts div.qs .qs-d { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    body.fit-decks[data-view=decks] .show-alerts div.qs b, body.ln-small .show-alerts div.qs b { flex: none; }
    body.fit-decks[data-view=decks] .show-alerts div.dead-air .qs-hush, body.ln-small .show-alerts div.dead-air .qs-hush { flex: none; margin: 0; min-height: 0; padding: 0 6px; font-size: 11px; }
    body.ln-small .show-alerts div.dead-air .qs-long { display: none; }
    body.ln-small .show-alerts div.dead-air .qs-short { display: inline; }
    .cd-dash .qs-cd { margin: 0 0 0 10px; min-height: 24px; padding: 0 8px; font-size: 11px; letter-spacing: .06em; }
    body.ln-small .cd-dash .qs-cd { min-height: 16px; padding: 0 5px; }
    .qs-pick { margin: 0 0 8px; border: 1px solid var(--line, #333); padding: 0 10px; }
    .qs-pick summary { cursor: pointer; padding: 10px 0; letter-spacing: .08em; font-weight: 600; }
    .qs-pick summary small { font-weight: 400; color: var(--grey, #9a9a9a); letter-spacing: .02em; margin-left: .6em; }
    .qs-pick .qs-opts { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; }
    .qs-pick .qs-opts .mini.on { background: var(--fg); color: var(--bg); }
    .qs-pick p { margin: 0 0 8px; color: var(--grey, #9a9a9a); font-size: .85em; }
    body.remote .qs-hush, body.remote .qs-line button, body.remote .qs-cd { display: none !important; }`;
  document.head.appendChild(css);

  async function plan(body, from) {
    if (typeof unlocked !== 'undefined' && !unlocked) { pending = from; needUnlock(); return null; }
    const r = await post('/api/safety/quiet', Object.assign({ from: who() }, body));
    const j = await r.clone().json().catch(() => ({}));
    if (r.ok) {
      if (typeof glDone === 'function') glDone(body.end ? 'PLANNED SILENCE ENDED · DEAD AIR WATCHES AGAIN' : (j.text || 'SILENCE PLANNED'));
      if (j && j.until && S.status) S.status.plannedSilence = j; else if (body.end && S.status) S.status.plannedSilence = null;
      draw();
    } else if (r.status !== 401 && typeof glDone === 'function') glDone(j.error || 'PLANNED SILENCE didn\'t go through. Try again.');
    return r.ok;
  }

  // ---- the calm line: SILENCE PLANNED UNTIL 00:05 · COUNTDOWN  [END] ----
  const line = el('div', 'qs-line'); line.id = 'quietNow'; line.hidden = true; line.setAttribute('role', 'status');
  const lt = el('b'), by = el('small');
  const end = btn('END', 'mini', () => plan({ end: true }, end));
  end.title = 'End it now: DEAD AIR watches again';
  line.append(lt, by, end);
  const alerts = document.getElementById('showAlerts');
  if (alerts) alerts.insertAdjacentElement('afterend', line);

  // ---- the DEAD AIR line's button (app.js renderAlerts draws it when Quiet is here) ----
  if (alerts) alerts.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.qs-hush');
    if (b) plan({ mins: mins(st()), why: 'PLANNED SILENCE' }, b);
  });

  // ---- NOW: the fold under SHOW STOP / HOLD ----
  const safety = document.getElementById('safetyNow');
  let pickWhy = WHY[0], pickMins = null, pickState = null;
  if (safety) {
    const d = el('details', 'qs-pick local-only'); d.id = 'go-now-quiet'; // GO TO's now/quiet (id="go-now-quiet")
    const sum = el('summary', null, 'PLANNED SILENCE'); sum.append(el('small', null, 'a countdown, a speech: no DEAD AIR'));
    const p = el('p', null, 'The music stops on purpose. DEAD AIR waits until the time you pick, or until the music is back. Every screen says SILENCE PLANNED.');
    const whyRow = el('div', 'qs-opts'), minRow = el('div', 'qs-opts');
    const mark = (row, b) => row.querySelectorAll('.mini').forEach(x => x.classList.toggle('on', x === b));
    WHY.forEach(w => { const b = btn(w, 'mini', () => { pickWhy = w; mark(whyRow, b); }); if (w === pickWhy) b.classList.add('on'); whyRow.append(b); });
    MINS.forEach(m => { const b = btn(m + ' MIN', 'mini', () => { pickMins = m; mark(minRow, b); }); b.dataset.m = m; minRow.append(b); });
    const acts = el('div', 'qs-opts');
    const go = btn('START', 'mini', () => plan({ mins: pickMins || mins(st()), why: pickWhy }, go));
    const stop = btn('END NOW', 'mini', () => plan({ end: true }, stop));
    acts.append(go, stop);
    d.append(sum, p, whyRow, minRow, acts);
    safety.insertAdjacentElement('afterend', d);
    pickState = { minRow, go, stop, mark };
  }

  // ---- the countdown line's button: PLAN THE SILENCE (up to the moment + the owner's minutes) ----
  let cd = null, cdAt = 0;
  async function loadCountdown() {
    const l = document.getElementById('countdownNow');
    if (!l || l.hidden) { cd = null; return; }
    try { const r = await fetch('/api/countdown', { cache: 'no-store' }); cd = r.ok ? await r.json() : null; cdAt = Date.now(); } catch (e) { /* keep */ }
  }
  const cdBtn = btn('PLAN THE SILENCE', 'mini qs-cd', () => {
    const m = cd && aroundCountdown(cd.at, (typeof cd.now === 'number' ? cd.now + (Date.now() - cdAt) : boxNow()), mins(st()));
    if (m) plan({ mins: m, why: 'COUNTDOWN' }, cdBtn);
  });
  cdBtn.title = 'No DEAD AIR from now until a few minutes after the countdown';

  function draw() {
    const s = st(), now = boxNow(), p = planned(s, now);
    const t = lineText(p);
    line.hidden = !t;
    if (lt.textContent !== t) lt.textContent = t;
    const b = p && p.by ? 'by ' + p.by : '';
    if (by.textContent !== b) by.textContent = b;
    if (pickState) {
      const m = pickMins || mins(s);
      pickState.minRow.querySelectorAll('.mini').forEach(x => x.classList.toggle('on', +x.dataset.m === m));
      pickState.go.textContent = p ? 'MOVE IT: ' + m + ' MIN FROM NOW' : 'START';
      pickState.stop.hidden = !p;
    }
    const l = document.getElementById('countdownNow');
    if (l) {
      const ok = !p && l.querySelector('b') && l.querySelector('b').textContent && cd && aroundCountdown(cd.at, now, mins(s));
      if (ok && cdBtn.parentElement !== l) l.append(cdBtn);
      if (!ok && cdBtn.parentElement) cdBtn.remove();
    }
  }
  setInterval(() => { try { draw(); } catch (e) { /* never in the way */ } }, 1000);
  setInterval(() => { if (!document.hidden) loadCountdown(); }, 15000);
  setTimeout(loadCountdown, 3000);
  return { MINS, WHY, planned, mins, hushText, aroundCountdown, lineText, draw };
})();
if (typeof module !== 'undefined') module.exports = Quiet;
