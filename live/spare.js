'use strict';
// #223 SPARE (STATUS → MORE → SPARE, owner). A second GHOST LINK (or the Mac app) on the same network takes over by
// itself when the main goes quiet. OFF / THIS IS THE MAIN / THIS IS A SPARE, pairing (a spare code from the main, or
// the main's address + owner password), one state line, HAND BACK and TAKE OVER NOW (both hold to confirm). Also the
// calm line on the dashboard: "SPARE TOOK OVER AT 01:12 - MAIN WENT QUIET" (status.spare.line). Own file: if anything
// here throws, the rest of the dashboard carries on. Text nodes only; the pure words run under Node.
const SpareCard = (() => {
  /** The state line and which buttons show, from GET /api/spare. Pure. */
  function words(v) {
    if (!v) return null;
    const o = v.other || null;
    const w = {
      mode: v.mode,
      line: v.line || (v.mode === 'off' ? 'SPARE: OFF · this box works alone, as always.' : ''),
      other: o ? (o.name || 'THE OTHER BOX') + ' · ' + (o.addr || 'no address yet') + ' · ' + (o.ok ? (o.role === 'main' ? 'THE MAIN' : 'THE SPARE') + ', answering' : 'not heard for ' + ago(o.heardAgo)) : null,
      showCode: v.mode === 'main',
      showPair: v.mode === 'spare' && !v.paired,
      handBack: !!v.canHandBack,
      takeOver: !!v.canTakeOver,
      code: v.code ? (v.code.includes('-') ? v.code : v.code.slice(0, 3) + '-' + v.code.slice(3)) : null,
      mirror: v.mirror ? 'Copied from the main: ' + (v.mirror.lineup || 0) + ' on the lineup, ' + (v.mirror.played || 0) + ' played' + (v.mirror.panelKey ? ", tonight's panel key" : '') + '.' : null,
    };
    return w;
  }
  function ago(s) {
    if (s == null) return 'a while';
    return s < 90 ? s + ' S' : Math.round(s / 60) + ' MIN';
  }
  if (typeof document === 'undefined') return { words, ago };

  const box = $('spareBox');
  if (!box) return {};
  const st = document.createElement('style');
  st.textContent = `
    #spareBox .sp-line { font-size: 15px; margin: 6px 0; font-weight: 600; }
    #spareBox .sp-other, #spareBox .sp-mirror { font-size: 13px; color: var(--grey); margin: 4px 0; overflow-wrap: anywhere; }
    #spareBox .sp-code { font-size: 22px; font-weight: 700; letter-spacing: .08em; user-select: all; font-variant-numeric: tabular-nums; }
    #spareBox .sp-pair { display: grid; gap: 6px; margin: 8px 0; max-width: 420px; }
    #spareBox .sp-pair input { font: inherit; padding: 8px; min-width: 0; }
    #spareBox .seg button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }
    #spareLine { background: transparent; color: var(--grey); border: 1px solid var(--dim); font-weight: 600; }`;
  document.head.appendChild(st);
  box.innerHTML = `
    <div class="note">A second GHOST LINK on the same network takes over by itself if this one goes quiet. <button type="button" class="q" data-tip aria-label="More">?</button></div>
    <div class="note tip" hidden>The spare only listens: it never takes a player number. If the main stops answering for 15 seconds while the spare still hears the decks, the spare joins and the screens move to it. A main that comes back waits as the spare until you tap HAND BACK (best between sets) or the night ends.</div>
    <div class="buttons seg" role="group" aria-label="This box">
      <button type="button" data-mode="off">OFF</button><button type="button" data-mode="main">THIS IS THE MAIN</button><button type="button" data-mode="spare">THIS IS A SPARE</button>
    </div>
    <div class="sp-line" id="spLine" role="status"></div>
    <div class="sp-other" id="spOther" hidden></div>
    <div class="sp-mirror" id="spMirror" hidden></div>
    <div id="spCodeRow" hidden>
      <div class="buttons"><button type="button" id="spMake">MAKE A SPARE CODE</button></div>
      <div id="spCodeShow" hidden><small>Type this on the spare (10 minutes, once):</small><div class="sp-code" id="spCode"></div></div>
    </div>
    <form class="sp-pair" id="spPair" hidden autocomplete="off">
      <label>The main's address <input id="spAddr" placeholder="e.g. 192.168.1.20" inputmode="url" spellcheck="false"></label>
      <label>Its spare code, or its owner password <input id="spSecret" type="password" spellcheck="false"></label>
      <div class="buttons"><button type="submit">PAIR WITH THE MAIN</button></div>
    </form>
    <div class="buttons"><button type="button" id="spBack" class="hold" hidden>HAND BACK</button><button type="button" id="spTake" class="hold" hidden>TAKE OVER NOW</button></div>
    <div class="note" id="spareNote"></div>`;
  box.querySelector('[data-tip]').addEventListener('click', () => { const t = box.querySelector('.tip'); t.hidden = !t.hidden; });

  let view = null, loadedAt = 0;
  function paint() {
    const w = words(view);
    if (!w) return;
    box.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === w.mode)));
    $('spLine').textContent = w.line;
    $('spOther').hidden = !w.other; $('spOther').textContent = w.other || '';
    $('spMirror').hidden = !w.mirror; $('spMirror').textContent = w.mirror || '';
    $('spCodeRow').hidden = !w.showCode;
    $('spCodeShow').hidden = !w.code; $('spCode').textContent = w.code || '';
    $('spPair').hidden = !w.showPair;
    $('spBack').hidden = !w.handBack;
    $('spTake').hidden = !w.takeOver;
  }
  async function load() {
    loadedAt = Date.now();
    try {
      const r = await fetch('/api/spare', { cache: 'no-store' });
      if (r.ok) { view = await r.json(); paint(); }
      else if (r.status === 401 || r.status === 403) { view = null; $('spLine').textContent = 'Owner only: enter the password above to set up a spare.'; }
    } catch (e) { /* the box is restarting: the next status tries again */ }
  }
  async function act(body, done) {
    if (!unlocked) return needUnlock();
    const r = await post('/api/spare', body);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return note('spareNote', j.error || ('Not done: ' + glWhy(r.status, j)), true);
    if (j && j.mode) { view = j; paint(); }
    note('spareNote', done || '');
    if (done && typeof glDone === 'function') glDone(done); // #233: across the top, with the time
    loadedAt = 0; load();
  }
  box.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    const m = b.dataset.mode;
    act({ action: 'mode', mode: m }, m === 'off' ? 'SPARE is off. This box works alone.' : m === 'main' ? 'This box is the main. Now set up the spare.' : "This box is a spare. Pair it with the main.");
  }));
  $('spMake').addEventListener('click', () => act({ action: 'code' }));
  $('spPair').addEventListener('submit', e => {
    e.preventDefault();
    const addr = $('spAddr').value.trim(), sec = $('spSecret').value;
    const isCode = /^[A-Za-z0-9]{3}-?[A-Za-z0-9]{3}$/.test(sec.trim());
    act(isCode ? { action: 'pair', main: addr, code: sec.trim() } : { action: 'pair', main: addr, password: sec }, 'Paired. This box listens and copies the night from the main.')
      .then(() => { $('spSecret').value = ''; });
  });
  holdable($('spBack'), () => act({ action: 'handback' }, 'Handing back: the main joins at the next safe moment.'));
  holdable($('spTake'), () => act({ action: 'takeover' }, 'This box is the main now.'));

  // the calm line on every page of the dashboard (never a warning colour)
  const lineEl = document.createElement('div');
  lineEl.id = 'spareLine'; lineEl.className = 'alert'; lineEl.hidden = true; lineEl.setAttribute('role', 'status');
  const away = $('away');
  if (away && away.parentNode) away.parentNode.insertBefore(lineEl, away.nextSibling);

  const orig = renderStatus;
  renderStatus = function () {
    orig.apply(this, arguments);
    try {
      const sp = S.status && S.status.spare;
      const t = sp && sp.line ? sp.line : '';
      lineEl.hidden = !t;
      if (lineEl.textContent !== t) lineEl.textContent = t;
      if (!$('status').hidden && Date.now() - loadedAt > (view ? 5000 : 1500)) load();
    } catch (e) { console.warn('spare', e); }
  };
  return { load };
})();
if (typeof module !== 'undefined') module.exports = SpareCard;
