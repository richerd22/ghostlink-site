'use strict';
// #231 STUDIO: the one big screen (studio.html). Asks the box twice a second (GET /api/studio) and shows one of:
// READY (YOUR NAME + START), RECORDING (the timer, the level, the tracklist as it builds, STOP), TAKE YOUR SET (a QR and
// a short code for the pickup page, DONE) or a plain message (STUDIO off, no sound card, the box nearly full). START,
// STOP and DONE need no password in STUDIO; nothing else is reachable from here. Text nodes only; the pure words run
// under Node (src/test/js/studio231.test.js).
const StudioScreen = (() => {
  /** 0:07 / 12:04 / 1:02:09. Pure. */
  function clock(ms) {
    const s = Math.max(0, Math.floor((ms || 0) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0');
  }

  /** The level hint: {text, cls}. lv = {peak, loud, music, warn, clipsMin}. Pure. */
  function hint(lv, recording) {
    if (!lv) return { text: '', cls: '' };
    if (lv.warn === 'hot' || lv.clipsMin >= 4 || (lv.peak != null && lv.peak > -0.5)) return { text: 'TOO HOT: turn the level into the box down a little', cls: 'bad' };
    if (lv.loud == null || lv.loud < -55) return { text: recording ? 'NO SOUND: play something, or check the cable' : 'NO SOUND YET: play something to check the level', cls: 'warn' };
    if (lv.warn === 'quiet' || lv.loud < -30) return { text: 'TOO QUIET: turn the level into the box up', cls: 'warn' };
    return { text: 'LEVEL GOOD', cls: '' };
  }

  /** Width of the meter (0-100) from dBFS: -60 dB = empty, 0 dB = full. Pure. */
  function fill(db) {
    if (db == null || !isFinite(db)) return 0;
    return Math.max(0, Math.min(100, (db + 60) / 60 * 100));
  }

  /** How long the link works, in words. Pure. */
  function ends(t, now) {
    if (!t || !t.endsAt) return '';
    const left = t.endsAt - (now || Date.now());
    const day = new Date(t.endsAt).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    if (t.life === 'download') return 'Works until you download the recording (then one more hour for the tracklist).';
    if (left < 26 * 3600000) return 'Works until ' + day + '.';
    return 'Works for ' + Math.round(left / 86400000) + ' days.';
  }

  /** "00:12 Artist - Title" for the screen's tracklist. Pure. */
  function line(t) {
    return clock(t.at) + '  ' + (t.artist ? t.artist + ' - ' : '') + (t.title || '');
  }

  /** "8:00 PM" / "20:00" in the box's time, the phone's way. Pure enough (the phone's locale). */
  function hm(ms) {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  /**
   * #235 BOOKINGS: the line over READY / RECORDING: {text, cls}. "NOW: Mara, until 21:00" / "5 MIN LEFT · NEXT: Juno at
   * 21:00" / "TIME'S UP · NEXT: Juno" / "NEXT: Juno at 21:00". fmt = time words (tests pass their own). Pure.
   */
  function slotLine(v, now, fmt) {
    const f = fmt || hm;
    if (!v) return { text: '', cls: '' };
    const nx = v.next ? 'NEXT: ' + (v.next.name || 'A BOOKING') + ' at ' + f(v.next.startAt) : '';
    if (v.recording && v.over) return { text: "TIME'S UP" + (nx ? ' · ' + nx : ''), cls: 'bad' };
    if (v.slot && v.warn) {
      const left = Math.max(0, Math.ceil((v.slot.endAt - now) / 60000));
      return { text: (left <= 1 ? '1 MIN LEFT' : left + ' MIN LEFT') + (nx ? ' · ' + nx : ''), cls: 'warn' };
    }
    if (v.slot) return { text: 'NOW: ' + (v.slot.name || 'BOOKED') + ', until ' + f(v.slot.endAt), cls: '' };
    return { text: nx, cls: '' };
  }

  /** #235 NO TAPS: what READY says. Pure. */
  function readyWords(v) {
    if (v.full) return 'The box is nearly full (' + v.freeGb + ' GB free). Ask the studio to clear old sets.';
    if (v.auto) return 'Just play: it records by itself on the first sound and stops after ' + (v.quietMins || 3) + ' min of quiet. Or tap START.';
    return 'Type your name if you like, then START. STOP when you are done: you get a link to take your set home.';
  }

  /** #235 NO TAPS: "Quiet for 1:20: stops by itself at 3:00" while recording, else ''. Pure. */
  function quietWords(v) {
    if (!v || !v.recording || v.quietFor == null || !v.auto) return '';
    return 'Quiet for ' + clock(v.quietFor * 1000) + ': it stops by itself at ' + clock((v.quietMins || 3) * 60000) + '.';
  }

  /**
   * #235 YOUR MIX REPORT on TAKE YOUR SET (brief = {coach, mixes, onPhrase, phraseKnown, lufs, clips, src}): the chips
   * and the coach lines. Pure.
   */
  function reportBits(b) {
    if (!b) return { chips: [], coach: [] };
    const chips = [];
    if (b.mixes != null) chips.push(b.mixes + (b.mixes === 1 ? ' MIX' : ' MIXES'));
    if (b.phraseKnown) chips.push(b.onPhrase + ' / ' + b.phraseKnown + ' ON THE PHRASE');
    if (b.lufs != null) chips.push(b.lufs + ' LUFS');
    if (b.clips != null) chips.push(b.clips ? b.clips + (b.clips === 1 ? ' CLIP' : ' CLIPS') : 'NO CLIPS');
    if (b.src === 'ear') chips.push('BY EAR');
    return { chips, coach: (b.coach || []).slice(0, 3) };
  }

  /** Which screen: off | msg | ready | rec | take. Pure. */
  function which(v) {
    if (!v || !v.on) return 'off';
    if (v.take && !v.recording) return 'take';
    if (v.recording) return 'rec';
    return 'ready';
  }

  if (typeof document === 'undefined') return { clock, hint, fill, ends, line, which, slotLine, readyWords, quietWords, reportBits };

  const $ = id => document.getElementById(id);
  const show = id => ['stReady', 'stRec', 'stTake', 'stMsg'].forEach(x => { $(x).hidden = x !== id; });
  let v = null, skew = 0, qrFor = null, busy = false, timer = 0;

  function meter(box, lv, recording) {
    if (!box.firstChild) {
      box.innerHTML = '<div class="bar"><i></i><b style="left:50%" title="-30 dB"></b></div><div class="hint"></div>';
    }
    const i = box.querySelector('i'), h = box.querySelector('.hint'), hn = hint(lv, recording);
    i.style.width = fill(lv && lv.peak) + '%';
    i.className = hn.cls === 'bad' ? 'hot' : hn.cls === 'warn' ? 'low' : '';
    h.textContent = hn.text;
    h.className = 'hint ' + hn.cls;
    // #254 STEMS: a MIC channel (talkover) gets its own small meter
    let mc = box.querySelector('.micbar');
    if (lv && lv.mic != null) {
      if (!mc) { mc = document.createElement('div'); mc.className = 'micbar'; mc.innerHTML = '<span>MIC</span><div class="bar"><i></i></div>'; box.appendChild(mc); }
      mc.querySelector('i').style.width = fill(lv.mic) + '%';
    } else if (mc) mc.remove();
  }

  function msg(h, t) { $('stMsgH').textContent = h; $('stMsgT').textContent = t; show('stMsg'); }

  function slot(id) {
    const s = slotLine(v, Date.now() + skew);
    $(id).textContent = s.text;
    $(id).className = 'slot ' + s.cls;
  }

  function report(t) {
    const box = $('stRep'), b = reportBits(t.report);
    box.textContent = '';
    if (!b.chips.length && !b.coach.length) return;
    const c = document.createElement('div');
    c.className = 'chips';
    b.chips.forEach(x => { const i = document.createElement('b'); i.textContent = x; c.appendChild(i); });
    box.appendChild(c);
    b.coach.forEach(x => { const d = document.createElement('div'); d.className = 'coach'; d.textContent = x; box.appendChild(d); });
  }

  function paint() {
    const w = which(v);
    $('stAir').hidden = !(v && v.onAir);
    $('stRoom').textContent = v && v.roomMins != null ? 'ROOM FOR ' + (v.roomMins >= 120 ? Math.floor(v.roomMins / 60) + ' H' : v.roomMins + ' MIN') : '';
    if (w === 'off') return msg('STUDIO IS OFF', "The box's owner turns STUDIO on (STATUS, MORE, STUDIO).");
    if (w === 'take') {
      const t = v.take;
      if (t.nothing) {
        msg('NOTHING RECORDED', 'No sound came in, so there is no set to take. Check the cable and try again.');
        return;
      }
      show('stTake');
      $('stTakeH').textContent = 'TAKE YOUR SET';
      $('stTakeWho').textContent = (t.name ? t.name + ' · ' : '') + clock((t.stopAt || 0) - (t.startAt || 0)) + (t.why && t.why !== 'stopped' ? ' · ' + t.why : '');
      const host = String(v.base || location.origin).replace(/^https?:\/\//, '');
      $('stCode').textContent = host + '/t/' + t.code;
      $('stEnds').textContent = ends(t, Date.now() + skew);
      if (qrFor !== t.code) { qrFor = t.code; $('stQr').src = '/api/studio/qr?code=' + encodeURIComponent(t.code); }
      const left = Math.max(0, Math.round(((t.until || 0) - Date.now() - skew) / 60000));
      $('stClears').textContent = 'This screen clears in ' + (left <= 1 ? 'a minute' : left + ' min') + ', or tap DONE.';
      report(t);
      return;
    }
    if (!v.card && !v.recording) return msg('PLUG IN THE SOUND CARD', "No sound is coming into the box. Plug the sound card into the box and the mixer's REC OUT into the card.");
    if (v.busy) return msg('RECORDING ALREADY ON', 'Someone started a recording from the box itself. It stops from there (SOUND IN).');
    if (w === 'ready') {
      show('stReady');
      meter($('stMeter1'), v.level, false);
      $('stStart').disabled = !!v.full || busy;
      $('stReadySay').className = 'say' + (v.full ? ' bad' : '');
      $('stReadySay').textContent = readyWords(v);
      slot('stSlot');
      return;
    }
    show('stRec');
    $('stWho').textContent = v.name ? v.name : 'RECORDING';
    const n2 = $('stName2');
    if (v.name) { n2.hidden = true; } else if (n2.hidden) { n2.hidden = false; n2.value = ''; }
    slot('stRecSlot');
    const q = quietWords(v);
    if (q && !$('stRecSlot').textContent) { $('stRecSlot').textContent = q; $('stRecSlot').className = 'slot warn'; }
    meter($('stMeter2'), v.level, true);
    const tl = $('stTl');
    const tracks = v.tracks || [];
    tl.textContent = '';
    if (!tracks.length) {
      const d = document.createElement('div');
      d.textContent = v.decks ? 'The tracklist builds here as tracks go on air.' : 'BY EAR: no decks on the link, so no track names. The recording is fine.';
      tl.appendChild(d);
    } else tracks.slice(-6).forEach(t => { const d = document.createElement('div'); d.textContent = line(t); tl.appendChild(d); });
    tick();
  }

  function tick() {
    if (v && v.recording && v.startAt) $('stTimer').textContent = clock(Date.now() + skew - v.startAt);
  }

  async function load() {
    clearTimeout(timer);
    try {
      const r = await fetch('/api/studio', { cache: 'no-store' });
      if (r.ok) {
        v = await r.json();
        if (v.now) skew = v.now - Date.now(); // the box's clock, so the timer is the recording's
        $('stNote').textContent = '';
        paint();
      }
      else if (r.status === 401) { msg('THIS BOX IS PRIVATE', 'Open this screen with a SCREEN LINK from the owner.'); }
    } catch (e) {
      $('stNote').textContent = "Can't reach the box. Trying again...";
    }
    timer = setTimeout(load, 500);
  }

  async function post(path, body) {
    busy = true;
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) $('stNote').textContent = j.error || "That didn't work. Try again.";
      return j;
    } catch (e) {
      $('stNote').textContent = "Can't reach the box. Try again.";
      return {};
    } finally { busy = false; load(); }
  }

  $('stStart').addEventListener('click', () => { if (!busy) post('/api/studio/start', { name: $('stName').value.trim() }); });
  $('stStop').addEventListener('click', () => { if (!busy) post('/api/studio/stop'); });
  $('stDone').addEventListener('click', () => { $('stName').value = ''; post('/api/studio/done'); });
  $('stName').addEventListener('keydown', e => { if (e.key === 'Enter') $('stStart').click(); });
  // #235 NO TAPS: the typed name waits for the first sound; a name added while recording goes on the set
  let readyT = 0;
  $('stName').addEventListener('input', () => {
    clearTimeout(readyT);
    readyT = setTimeout(() => fetch('/api/studio/ready', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('stName').value.trim() }) }).catch(() => {}), 600);
  });
  $('stName2').addEventListener('keydown', e => {
    if (e.key === 'Enter' && $('stName2').value.trim()) { post('/api/studio/name', { name: $('stName2').value.trim() }); $('stName2').blur(); }
  });
  $('stName2').addEventListener('change', () => { if ($('stName2').value.trim()) post('/api/studio/name', { name: $('stName2').value.trim() }); });
  setInterval(tick, 250);
  load();
  return { clock, hint, fill, ends, line, which, slotLine, readyWords, quietWords, reportBits };
})();
if (typeof module !== 'undefined') module.exports = StudioScreen;
