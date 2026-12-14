'use strict';
/*
 * #214 MORE FROM THE PLAYERS' ANALYSIS, on this phone:
 *   - 3-BAND waveforms (LAYOUT → WAVEFORM COLOUR → 3-BAND): rekordbox's low / mid / high, CDJ-3000s with rekordbox 6+
 *     analysis. Only a phone that chose 3-BAND asks the box (GET /api/bands/{deck}, once per track); the box asks the
 *     player at most once per track and never while it is busy. Until the bands are here, or when a track has none,
 *     the waveform shows FULL COLOUR as before.
 *   - the DJ's cue points with their letter and colour (hot cues A-H, memory cues, saved loops), drawn by waves.js.
 * Read-only: it only GETs what the box already holds or may fetch; it never sends anything to a player.
 * Own file, loaded after app.js: missing or broken, the waveforms are exactly as before (FULL COLOUR, white cues).
 */
const TrackData = (() => {
  const RETRY_MS = 20000, TRIES = 3;

  // ---------- pure (tested in src/test/js/bands214.test.js) ----------

  /** base64 → bytes ('' → empty). */
  function bytes(b64) {
    if (!b64) return new Uint8Array(0);
    const s = atob(b64), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  /**
   * Should this phone ask the box for deck d's bands now? state: trackKey → { n asks, at, done }. Once per track;
   * a 202 (the box is fetching) is looked at again after RETRY_MS, at most TRIES times; an answer (bands or none) ends it.
   */
  function shouldAsk(state, d, have, now) {
    if (!d || d.load !== 'LOADED' || !d.trackKey || /:(CD_DIGITAL_AUDIO|UNANALYZED|NO_TRACK):/.test(d.trackKey)) return false; // the box says the rest
    if (have && have.key === d.trackKey) return false;
    const s = state[d.trackKey];
    if (!s) return true;
    if (s.done || s.busy) return false;
    return s.n < TRIES && now - s.at >= RETRY_MS;
  }

  /** Remember the answer: 200 with bands or none ends it; 202 waits for the box's notice (or the retry). */
  function answered(state, key, status, body, now) {
    const s = state[key] || (state[key] = { n: 0, at: 0 });
    s.busy = false; s.at = now;
    if (status === 200 || status === 304) { s.done = true; s.none = body && body.none ? body.none : null; }
    if (Object.keys(state).length > 300) for (const k of Object.keys(state).slice(0, 100)) delete state[k];
    return s;
  }

  const pure = { bytes, shouldAsk, answered, RETRY_MS, TRIES };
  if (typeof document === 'undefined' || typeof S === 'undefined') return pure;

  // ---------- the page ----------
  const bands = {};   // deck → { key, detail, overview, perSec, mock }
  const cues = {};    // deck → { trackKey, cues }
  const state = {};   // trackKey → asks
  const chosen = () => typeof DV !== 'undefined' && DV && DV.color === '3band';

  async function ask(d) {
    const s = state[d.trackKey] || (state[d.trackKey] = { n: 0, at: 0 });
    s.n++; s.at = Date.now(); s.busy = true;
    let status = 0, body = null;
    try {
      const r = await fetch('/api/bands/' + d.player, { cache: 'no-store' });
      status = r.status;
      body = status === 200 ? await r.json() : null;
    } catch (e) { status = 0; }
    answered(state, d.trackKey, status, body, Date.now());
    if (status === 200 && body && body.detail && body.trackKey === d.trackKey) {
      bands[d.player] = { key: body.trackKey, detail: bytes(body.detail), overview: bytes(body.overview), perSec: body.perSecond || 150, mock: !!body.mock };
    }
  }

  function tick() {
    try {
      if (!chosen() || document.hidden) return;
      const now = Date.now();
      for (const d of Object.values(S.decks || {})) if (shouldAsk(state, d, bands[d.player], now)) ask(d);
    } catch (e) { /* extras only */ }
  }
  setInterval(tick, 1000);

  /** A "bands" notice from the box: this deck's bands are in (or there are none): ask now if this phone shows them. */
  function msg(type, data) {
    if (!data) return;
    if (type === 'cuepoints') { cues[data.player] = { trackKey: data.trackKey, cues: data.cues || [] }; return; }
    if (type === 'bands') {
      const s = state[data.trackKey];
      if (s && !s.done && !s.busy) s.at = 0; // look again on the next tick (still at most TRIES asks)
      if (s && data.ok === false) { s.done = true; s.none = data.none || 'none'; }
    }
  }

  function hello(data) {
    Object.keys(cues).forEach(k => delete cues[k]);
    Object.entries((data && data.cuepoints) || {}).forEach(([p, c]) => { cues[p] = c; });
  }

  /** For waves.js: the deck's bands while 3-BAND is chosen and they are for its track; else null (FULL COLOUR). */
  function forDeck(d) {
    const b = d && bands[d.player];
    return chosen() && b && b.key === d.trackKey ? b : null;
  }
  const cuesFor = d => { const c = d && cues[d.player]; return c && c.trackKey === d.trackKey ? c : null; };
  /** What LAYOUT says under 3-BAND for the decks now: how many show it, and the reason one doesn't. */
  function note() {
    const decks = Object.values(S.decks || {}).filter(d => d && d.load === 'LOADED');
    const on = decks.filter(d => forDeck(d)).length, why = decks.map(d => (state[d.trackKey] || {}).none).find(Boolean);
    return { on, of: decks.length, why: why || null, mock: decks.some(d => forDeck(d) && forDeck(d).mock) };
  }

  return Object.assign({}, pure, { msg, hello, forDeck, cuesFor, note, tick });
})();
if (typeof module !== 'undefined') module.exports = TrackData;
