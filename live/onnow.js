'use strict';
/*
 * ON NOW, said one way (DECISIONS #178, "the late DJ stays NEXT"). When the DJ on the decks runs past the next DJ's
 * start and that DJ isn't on yet, that slot is still NEXT (WAS DUE 23:30) and the time left reads OVER: the same on
 * NOW, the TV, the CREW SCREEN and the STAGE CLOCK. The box works it out once (core/StageClock.compute, read by
 * /api/stageclock and /api/hardstop/live); this file is the one place the pages turn that reading into words.
 *   read(live, now)   the reading from /api/hardstop/live: {dj, over, overMin, leftMs, minsLeft, next {dj, start, due}}
 *   fromPlan(...)     the same reading from a plan alone (the dashboard's NOW before the feed has answered); the same
 *                     rules as StageClock.compute for a lineup without per-act ends (OnNowParityTest holds them together)
 *   nextSay(next)     "LIL TICK 23:30" / "LIL TICK (WAS DUE 23:30)"
 *   leftSay(r, fmt)   "OVER", else fmt(r), else ""
 *   mins(r)           whole minutes left, counted the box's way (76:40 left = 76), so no two screens are a minute apart
 * Pure; runs under Node (src/test/js/onnow.test.js).
 */
const OnNow = (() => {
  /** The previous DJ still on after the next act's start counts as OVER for this long (the box moves on by itself then). */
  const LATE_KEEP_MS = 15 * 60000;
  /** After MUSIC OFF: OVER for at most this long while the music plays. */
  const OVER_KEEP_MS = 60 * 60000;
  const same = (a, b) => !!a && !!b && String(a).trim() !== '' && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

  /** The reading from /api/hardstop/live (set + plan), at box time `now` (ms). */
  function read(live, now) {
    const st = (live && live.set) || {}, p = (live && live.plan) || {};
    const over = !!st.over;
    return {
      dj: st.dj || null,
      over,
      overMin: over && st.overMin != null ? st.overMin : null,
      leftMs: !over && st.endsAt != null ? st.endsAt - now : null,
      minsLeft: !over && st.minsLeft != null ? st.minsLeft : null,
      next: p.nextDj ? { dj: p.nextDj, start: p.nextAt || '', due: !!p.nextDue } : null,
    };
  }

  /**
   * The same reading from a plan alone.
   * @param slots     tonight's timed acts [{dj, at (box ms), start "HH:mm"}], any order
   * @param musicOff  MUSIC OFF in box ms, or null
   * @param onDecks   who the box has on the decks, or null
   * @param musicOn   music is on air right now
   */
  function fromPlan(slots, musicOff, onDecks, musicOn, now) {
    const a = (slots || []).filter(s => s && s.dj && s.at != null).slice().sort((x, y) => x.at - y.at);
    const nx = s => s ? { dj: s.dj, start: s.start || '', due: s.at <= now } : null;
    const out = (dj, end, over, next) => ({ dj: dj || null, over, overMin: over ? Math.floor((now - end) / 60000) : null,
      leftMs: !over && end != null ? end - now : null, minsLeft: !over && end != null ? Math.floor(Math.ceil((end - now) / 1000) / 60) : null, next: nx(next) });
    const none = { dj: onDecks || null, over: false, overMin: null, leftMs: null, minsLeft: null, next: null };
    if (!a.length) {
      if (musicOff == null) return none;
      if (now < musicOff) return out(onDecks, musicOff, false, null);
      return musicOn && now - musicOff < OVER_KEEP_MS ? out(onDecks, musicOff, true, null) : none;
    }
    const end = i => i + 1 < a.length ? a[i + 1].at : musicOff != null && musicOff > a[i].at ? musicOff : null;
    if (now < a[0].at) return { ...none, next: nx(a[0]) };
    for (let i = 0; i < a.length; i++) {
      const x = a[i], e = end(i);
      if (now < x.at || (e != null && now >= e)) continue;
      // the DJ before is still on past this act's start: they're OVER, this act is still NEXT (was due)
      if (i > 0 && musicOn && same(onDecks, a[i - 1].dj) && !same(onDecks, x.dj) && now - x.at < LATE_KEEP_MS) return out(a[i - 1].dj, x.at, true, x);
      // the next DJ is already on (early): it's their set
      if (i + 1 < a.length && same(onDecks, a[i + 1].dj) && !same(onDecks, x.dj)) return out(a[i + 1].dj, end(i + 1), false, a[i + 2]);
      return out(x.dj, e, false, a[i + 1]);
    }
    // after the last set (past MUSIC OFF)
    const last = a.length - 1, le = end(last);
    return musicOn && le != null && now - le < OVER_KEEP_MS ? out(onDecks || a[last].dj, le, true, null) : { ...none, dj: null };
  }

  /** "LIL TICK 23:30", or "LIL TICK (WAS DUE 23:30)" when their start has passed and they aren't on yet. */
  const nextSay = n => !n || !n.dj ? '' : n.dj + (n.start ? (n.due ? ' (WAS DUE ' + n.start + ')' : ' ' + n.start) : (n.due ? ' (DUE)' : ''));
  /** The time left: OVER once the set is past its end, else the page's own way of writing the minutes. */
  const leftSay = (r, fmt) => !r ? '' : r.over ? 'OVER' : r.leftMs != null || r.minsLeft != null ? fmt(r) : '';

  /** Whole minutes left, the box's way (StageClock: seconds rounded up, minutes rounded down). */
  const mins = r => !r || r.over ? null : r.leftMs != null ? Math.max(0, Math.floor(Math.ceil(r.leftMs / 1000) / 60)) : r.minsLeft != null ? r.minsLeft : null;

  return { read, fromPlan, nextSay, leftSay, mins, same, LATE_KEEP_MS, OVER_KEEP_MS };
})();
if (typeof module !== 'undefined') module.exports = OnNow;
