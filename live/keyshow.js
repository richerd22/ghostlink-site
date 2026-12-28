'use strict';
/*
 * KEYS SHOWN AS (DECISIONS #311 follow-up): how a track's key reads on every screen, the owner's choice in ALL SETTINGS
 * (status.way['keys.shown']). before (the default) = each screen exactly as it was before #311: NOW and ALL DECKS the
 * player's own key ("C"), a DECKS tile both ("KEY C · 8B"), the MIX hints, the strip and PLAYED's KEYS in Camelot, the
 * JAM card "C MINOR (5A)". camelot = 8B everywhere, musical = C / Am everywhere, both = 8B · C everywhere.
 * Pure, own file, no DOM. Screens call KeyShow.text(raw, whatThisScreenShowedBefore); without this file they keep
 * their old words. A page without app.js (setinsights.html) sets the mode itself with KeyShow.set().
 */
const KeyShow = (() => {
  const CAM = {
    'Abm': '1A', 'G#m': '1A', 'Ebm': '2A', 'D#m': '2A', 'Bbm': '3A', 'A#m': '3A', 'Fm': '4A', 'Cm': '5A', 'Gm': '6A',
    'Dm': '7A', 'Am': '8A', 'Em': '9A', 'Bm': '10A', 'F#m': '11A', 'Gbm': '11A', 'Dbm': '12A', 'C#m': '12A',
    'B': '1B', 'Cb': '1B', 'F#': '2B', 'Gb': '2B', 'Db': '3B', 'C#': '3B', 'Ab': '4B', 'G#': '4B', 'Eb': '5B', 'D#': '5B',
    'Bb': '6B', 'A#': '6B', 'F': '7B', 'C': '8B', 'G': '9B', 'D': '10B', 'A': '11B', 'E': '12B',
  };
  /** Camelot to the usual musical name (one spelling each). */
  const MUS = {
    '1A': 'Abm', '2A': 'Ebm', '3A': 'Bbm', '4A': 'Fm', '5A': 'Cm', '6A': 'Gm', '7A': 'Dm', '8A': 'Am', '9A': 'Em',
    '10A': 'Bm', '11A': 'F#m', '12A': 'C#m',
    '1B': 'B', '2B': 'F#', '3B': 'Db', '4B': 'Ab', '5B': 'Eb', '6B': 'Bb', '7B': 'F', '8B': 'C', '9B': 'G', '10B': 'D',
    '11B': 'A', '12B': 'E',
  };
  const MODES = ['before', 'camelot', 'musical', 'both'];
  let own = null;

  const clean = k => String(k).trim().replace(/\s*minor$/i, 'm').replace(/\s*major$/i, '').replace('♯', '#').replace('♭', 'b');
  /** Any key label (C, Am, A minor, 8B) to Camelot, or null. */
  function camelot(k) {
    if (!k) return null;
    const s = clean(k);
    if (/^(1[0-2]|[1-9])[AB]$/i.test(s)) return s.toUpperCase();
    return CAM[s] || CAM[s.charAt(0).toUpperCase() + s.slice(1)] || null;
  }
  /** Any key label to its musical name (C, Am), or null. The player's own spelling stays when it is musical already. */
  function musical(k) {
    if (!k) return null;
    const s = clean(k);
    if (/^(1[0-2]|[1-9])[AB]$/i.test(s)) return MUS[s.toUpperCase()] || null;
    const u = s.charAt(0).toUpperCase() + s.slice(1);
    return CAM[u] ? u : null;
  }
  /** The owner's choice now: KeyShow.set() on a page of its own, else status.way, else before. */
  function mode() {
    if (own) return own;
    try { const w = typeof S !== 'undefined' && S.status && S.status.way; const m = w && w['keys.shown']; if (MODES.includes(m)) return m; } catch (e) {}
    return 'before';
  }
  function set(m) { own = MODES.includes(m) ? m : null; }
  /** One key in the owner's words. before = what this screen showed before (the raw key when not given). */
  function text(raw, before, m) {
    if (!raw) return '';
    m = m || mode();
    if (m === 'before') return before != null ? before : String(raw);
    const c = camelot(raw), u = musical(raw);
    if (m === 'camelot') return c || String(raw);
    if (m === 'musical') return u || String(raw);
    return c && u ? c + ' · ' + u : (c || u || String(raw));
  }
  /** A move from key a to key b ("8B→11A", "C→A", "8B→11A (C→A)"); before = this screen's own old words. */
  function pair(a, b, before, m) {
    m = m || mode();
    if (m === 'before') return before;
    const ca = camelot(a), cb = camelot(b), ua = musical(a), ub = musical(b);
    if (m === 'camelot' || !(ua && ub)) return (ca || a) + '→' + (cb || b);
    if (m === 'musical' || !(ca && cb)) return ua + '→' + ub;
    return ca + '→' + cb + ' (' + ua + '→' + ub + ')';
  }
  return { camelot, musical, mode, set, text, pair, MODES };
})();
if (typeof module !== 'undefined') module.exports = KeyShow;
