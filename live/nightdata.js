'use strict';
/*
 * NIGHT DATA (DECISIONS #168): STATUS → MORE → NIGHT DATA (#191). Owner only. What the box keeps from each night
 * (drop timing, how the players talked, gear: numbers, no titles), each night's size, VIEW / DOWNLOAD (a zip of the
 * night's NIGHT DATA and its PLAYED files), DELETE, and the one switch: KEEP ON THE BOX (default) / SHARE NUMBERS
 * WITH THE TEAM (a numbers-only pack waits in the box's outbox at END OF NIGHT; nothing is sent yet). #203: each
 * night's BOX REPORT (what the box saw and missed, written by the box itself) opens under the night.
 * Own file; uses app.js globals ($, needUnlock, glWhy). Everything goes in as text nodes.
 */
const NightData = (() => {
  const host = typeof document !== 'undefined' && document.getElementById('nightData');
  const kb = b => b >= 1 << 20 ? (b / (1 << 20)).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const day = n => { try { const [y, m, d] = n.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase(); } catch (e) { return n; } };
  const line = x => {
    const parts = [kb(x.bytes || 0)];
    if (x.historyBytes) parts.push('+ PLAYED ' + kb(x.historyBytes));
    const c = [];
    if (x.drops) c.push(x.drops + (x.drops === 1 ? ' drop' : ' drops'));
    if (x.marks) c.push(x.marks + (x.marks === 1 ? ' mark' : ' marks'));
    if (x.minutes) c.push(x.minutes + ' min');
    return parts.join(' ') + (c.length ? ' · ' + c.join(', ') : '');
  };
  // #203 BOX REPORT: the report's plain words for the night's row: a summary line and what a person probably noticed.
  const reportView = r => {
    if (!r || r.empty) return { head: 'The box wrote nothing that night.', noticed: [] };
    const m = r.minutes || {};
    const bits = [];
    if (m.night != null) bits.push(m.night + ' min of night');
    if (m.notJoined) bits.push(m.notJoined + ' min not joined');
    if (m.blind) bits.push(m.blind + ' min blind (no deck playing, no ears)');
    if (m.boxOff) bits.push(m.boxOff + ' min off');
    if (m.deadAir) bits.push(m.deadAir + ' min dead air');
    const d = r.drops || {};
    if (d.checked) bits.push('drops heard ' + d.heard + ' of ' + d.checked);
    const noticed = (r.noticed || []).map(x => String(x.text || ''));
    // #221 HARD STOP REC: the phone's recordings, in the box's time, with how far the phone's clock was off
    const hm = ms => typeof ms === 'number' ? new Date(ms).toTimeString().slice(0, 5) : '?';
    const recs = (Array.isArray(r.recs) ? r.recs : []).map(x => {
      const o = x.offsetMs != null ? x.offsetMs : x.stopOffsetMs;
      return hm(x.startAt) + '-' + (x.stopAt == null ? 'still going' : hm(x.stopAt)) + ' ' + String(x.file || '')
        + (x.from ? ' (' + x.from + ')' : '') + (typeof o === 'number' ? ', phone clock ' + (o >= 0 ? o + ' ms behind' : -o + ' ms ahead') : '');
    });
    return { head: (r.whole ? '' : 'SO FAR: ') + (bits.join(', ') || 'Nothing to count yet.'), noticed, recs };
  };
  const pure = { kb, line, reportView };
  if (!host) return pure;

  const st = document.createElement('style');
  st.textContent = `
    #nightData .nd-kept { margin: 6px 0 10px; padding-left: 18px; font-size: 14px; line-height: 1.4; }
    #nightData .nd-list { display: grid; gap: 8px; margin: 10px 0; }
    #nightData .nd-item { border-top: 1px solid var(--dim); padding-top: 8px; display: grid; gap: 6px; min-width: 0; }
    #nightData .nd-item b { font-size: 15px; }
    #nightData .nd-item small { color: var(--grey); font-size: 13px; overflow-wrap: anywhere; }
    #nightData .nd-item .buttons { margin: 0; }
    #nightData .nd-files { font-size: 13px; color: var(--grey); margin: 0; padding-left: 18px; }
    #nightData .nd-switch button.on { outline: 2px solid var(--fg); }
    #nightData .nd-report { display: grid; gap: 4px; min-width: 0; }
    #nightData .nd-report b { font-size: 13px; letter-spacing: .04em; }`;
  document.head.appendChild(st);

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
  const link = (text, href) => { const a = el('a', 'btn', text); a.href = href; a.setAttribute('download', ''); return a; };
  const row = (...k) => { const r = el('div', 'buttons'); r.append(...k); return r; };
  const send = async (path, body) => {
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-GhostLink-Dashboard': '1' }, body: JSON.stringify(body || {}) });
      return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
    } catch (e) { return { ok: false, status: 0, j: { error: "The box didn't answer." } }; }
  };
  const why = (r) => (r.j && r.j.error) || (typeof glWhy === 'function' ? glWhy(r.status, r.j) : 'Didn\'t work.');

  let st8 = null, msg = '', open = {}, reports = {};

  async function load() {
    try {
      const r = await fetch('/api/nightdata', { cache: 'no-store' });
      st8 = r.ok ? await r.json() : { status: r.status };
    } catch (e) { st8 = { status: 0 }; }
    draw();
  }

  function draw() {
    host.textContent = '';
    if (!st8 || st8.status) {
      host.append(el('div', 'note', 'Numbers the box keeps from each night (drop timing, how the players talked, gear) to make GHOST LINK better. '
        + (st8 && st8.status === 403 ? 'It needs the owner\'s password, not tonight\'s crew code.' : st8 && st8.status === 401 ? 'Owner only: unlock to see it.' : 'The box didn\'t answer.')));
      return;
    }
    const n1 = el('div', 'note', 'Numbers from each night, kept on this box for ' + st8.keepNights + ' nights. No titles, no DJ names, no audio. ');
    const q = el('button', 'q', '?'); q.type = 'button'; q.setAttribute('data-tip', ''); q.setAttribute('aria-label', 'More');
    n1.append(q);
    const tip = el('div', 'note tip');
    tip.hidden = true;
    tip.append(el('span', null, 'WHAT\'S KEPT:'));
    const ul = el('ul', 'nd-kept');
    (st8.kept || []).forEach(k => ul.append(el('li', null, k)));
    tip.append(ul);
    tip.append(el('span', null, 'Each file stops at ' + kb(st8.capBytes) + ' a night. DOWNLOAD is the night\'s NIGHT DATA plus its PLAYED files, for you. DELETE removes the NIGHT DATA only; PLAYED and the black box stay.'));
    host.append(n1, tip);

    const share = !!st8.share;
    const keep = btn('KEEP ON THE BOX', share ? '' : 'on', () => setShare(false));
    const team = btn('SHARE NUMBERS WITH THE TEAM', share ? 'on' : '', () => setShare(true));
    keep.setAttribute('aria-pressed', String(!share));
    team.setAttribute('aria-pressed', String(share));
    const sw = row(keep, team);
    sw.classList.add('nd-switch');
    host.append(sw);
    host.append(el('div', 'note', share
      ? 'ON: at END OF NIGHT the box makes a numbers-only pack (no titles, artists, DJ, venue or Wi-Fi names, no audio). It waits on the box: nothing is sent yet.'
      : 'Nothing leaves the box. (Off unless you turn it on.)'));
    // #196 KEEP NIGHT DATA FOR TRAINING: drop calls and the tracks behind them, to make drop finding better
    const kp = !!st8.keep;
    const kOn = btn('KEEP FOR TRAINING', kp ? 'on' : '', () => setKeep(true));
    const kOff = btn('DON\'T KEEP', kp ? '' : 'on', () => setKeep(false));
    kOn.setAttribute('aria-pressed', String(kp));
    kOff.setAttribute('aria-pressed', String(!kp));
    const ksw = row(kOn, kOff);
    ksw.classList.add('nd-switch');
    host.append(el('div', 'note', 'KEEP NIGHT DATA FOR TRAINING: ' + (kp
      ? 'ON. Every drop call, how it went, and each played track\'s beat grid and waveform are kept on this box (no titles, no audio) so drop finding can get better.'
      : 'OFF. Nothing is kept for training.') + (st8.trainingTracks ? ' Kept now: ' + st8.trainingTracks + ' tracks.' : '')), ksw);
    { const ds = el('a', 'btn', 'THE DROP DATASET'); ds.href = 'dataset.html'; host.append(row(ds), el('div', 'note', 'How many nights and drops the box has learned from, how good its guesses are getting, and the whole set as one private download.')); } // #316
    if (st8.trainingTracks || (st8.nights || []).some(x => x.files && x.files['calls.jsonl'])) {
      let armedT = 0;
      const delT = btn('DELETE TRAINING DATA', 'stop', async () => {
        if (Date.now() - armedT > 4000) { armedT = Date.now(); delT.textContent = 'SURE? TAP AGAIN'; setTimeout(() => { if (delT.isConnected) delT.textContent = 'DELETE TRAINING DATA'; }, 4000); return; }
        delT.disabled = true;
        const r = await send('/api/nightdata/training/delete', {});
        if (r.status === 401 && typeof needUnlock === 'function') { needUnlock(); return; }
        msg = r.ok ? '' : why(r);
        load();
      });
      host.append(row(delT));
    }
    if (msg) host.append(el('div', 'note warn', msg));

    const list = el('div', 'nd-list');
    const ns = st8.nights || [];
    if (!ns.length) list.append(el('div', 'note', 'Nothing yet: the first rows come with the first drop, MARK or minute of a night.'));
    ns.forEach(x => {
      const it = el('div', 'nd-item');
      const head = el('b', null, day(x.night) + (x.night === st8.tonight ? ' · TONIGHT' : ''));
      it.append(head, el('small', null, line(x)));
      if (open[x.night]) {
        const f = el('ul', 'nd-files');
        Object.entries(x.files || {}).forEach(([k, v]) => f.append(el('li', null, k + ' · ' + kb(v))));
        if (x.historyBytes) f.append(el('li', null, 'PLAYED files · ' + kb(x.historyBytes)));
        if (x.sharePack != null) f.append(el('li', null, 'numbers pack (outbox) · ' + kb(x.sharePack)));
        it.append(f);
      }
      if (reports[x.night]) { // #203 BOX REPORT
        const v = reportView(reports[x.night]);
        const box = el('div', 'nd-report');
        box.append(el('small', null, v.head));
        box.append(el('b', null, v.noticed.length ? 'WHAT A PERSON PROBABLY NOTICED' : 'NOTHING A PERSON WOULD HAVE NOTICED'));
        const ul = el('ul', 'nd-files');
        v.noticed.forEach(t => ul.append(el('li', null, t)));
        if (v.noticed.length) box.append(ul);
        if (v.recs.length) { // #221
          box.append(el('b', null, 'HARD STOP REC'));
          const rl = el('ul', 'nd-files');
          v.recs.forEach(t => rl.append(el('li', null, t)));
          box.append(rl);
        }
        box.append(row(link('AS TEXT', '/api/nightdata/report?format=txt&night=' + encodeURIComponent(x.night))));
        it.append(box);
      }
      const rep = btn(reports[x.night] ? 'HIDE REPORT' : 'BOX REPORT', '', async () => {
        if (reports[x.night]) { delete reports[x.night]; draw(); return; }
        try {
          const r = await fetch('/api/nightdata/report?night=' + encodeURIComponent(x.night), { cache: 'no-store' });
          if (r.status === 401 && typeof needUnlock === 'function') { needUnlock(); return; }
          if (r.ok) reports[x.night] = await r.json(); else msg = why({ status: r.status, j: await r.json().catch(() => ({})) });
        } catch (e) { msg = "The box didn't answer."; }
        draw();
      });
      const view = btn(open[x.night] ? 'HIDE' : 'VIEW', '', () => { open[x.night] = !open[x.night]; draw(); });
      const dl = link('DOWNLOAD', '/api/nightdata/pack.zip?night=' + encodeURIComponent(x.night));
      const kids = [rep, view, dl];
      if (x.sharePack != null) kids.push(link('NUMBERS PACK', '/api/nightdata/share.zip?night=' + encodeURIComponent(x.night)));
      let armed = 0;
      const del = btn('DELETE', 'stop', async () => {
        if (Date.now() - armed > 4000) { armed = Date.now(); del.textContent = 'SURE? TAP AGAIN'; setTimeout(() => { if (del.isConnected) del.textContent = 'DELETE'; }, 4000); return; }
        del.disabled = true;
        const r = await send('/api/nightdata/delete', { night: x.night });
        if (r.status === 401 && typeof needUnlock === 'function') { needUnlock(); return; }
        msg = r.ok ? '' : why(r);
        load();
      });
      kids.push(del);
      it.append(row(...kids));
      list.append(it);
    });
    host.append(list);
  }

  async function setKeep(on) {
    if (st8 && !!st8.keep === on) return;
    const r = await send('/api/nightdata/keep', { keep: on });
    if (r.status === 401 && typeof needUnlock === 'function') { needUnlock(); return; }
    msg = r.ok ? (on ? '' : 'Turned off. What was kept stays until you tap DELETE TRAINING DATA.') : why(r);
    load();
  }

  async function setShare(on) {
    if (st8 && !!st8.share === on) return;
    const r = await send('/api/nightdata/share', { share: on });
    if (r.status === 401 && typeof needUnlock === 'function') { needUnlock(); return; }
    msg = r.ok ? '' : why(r);
    load();
  }

  // Opening the fold (after an unlock, say) reads it fresh; so does locking or unlocking STATUS.
  document.addEventListener('toggle', e => { if (e.target && e.target.id === 'go-nightdata' && e.target.open) load(); }, true);
  const stEl = document.getElementById('status');
  if (stEl && typeof MutationObserver === 'function') {
    let was = stEl.classList.contains('locked');
    new MutationObserver(() => { const now = stEl.classList.contains('locked'); if (now !== was) { was = now; load(); } })
      .observe(stEl, { attributes: true, attributeFilter: ['class'] });
  }
  load();
  return Object.assign({ load }, pure);
})();
if (typeof module !== 'undefined') module.exports = NightData;
