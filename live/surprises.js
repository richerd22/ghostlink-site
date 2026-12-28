'use strict';
/*
 * GHOST SURPRISES (DECISIONS #300): a little more magic in the dashboard's header ghost that doesn't get old. Owner
 * switch (ALL SETTINGS → GHOST SURPRISES, off as it comes: no unasked behaviour); GHOST MOODS off on a phone = none.
 * Faces only, inside the same five lines (fun.js draws them); nothing over the decks, a warning, a call or a countdown.
 *
 *  - RARE MOMENTS: twelve small ones (a shooting star, a wink, peekaboo, humming, a bow tie for a track, a glance up at
 *    the lights, a yawn after 1 a.m., a glint, a slow turn, going see-through, a flutter of the hem, a heart). Each
 *    night picks its own four (from the night's date, so the same night is the same on every phone and no two nights
 *    in a row match); the first comes 20 to 50 minutes into the music, then 40 to 80 minutes apart. Each once a night.
 *  - THE NIGHT'S MILESTONES (once a night each): the first time the tempo reaches 140 (!!) and 170, the 10th / 25th /
 *    50th / 100th drop (shades and the number on his sheet), two hours of one set (or of music: 2H on his sheet), a
 *    long blend in key (a heart after the sparkle) and, booth only, a blend in clashing keys (one curious ?).
 *  - NEW YEAR'S EVE: when the night's plan crosses midnight on Dec 31 and MIDNIGHT COUNTDOWN is off, his eyes count the
 *    last ten seconds (10, 09 ... 01), then ** in a party hat. With MIDNIGHT COUNTDOWN on he leaves the seconds to it.
 *  - Asked for, so with GHOST MOODS alone (no box switch): a long press on him plays one of the rare moments now.
 * A screen that asks for less motion gets no turn and no see-through. The pure engine is Surprises.make (tests drive it
 * with their own clock, dice and memory). Own file: without it the ghost is exactly as before.
 */
const Surprises = (() => {
  const MIN = 60000;
  // frames: eyes (2 characters), side: [row, char] in the spare right column, mid: row 3, hem: row 5, hat
  const RARE = [
    { id: 'star', frames: [{ ms: 400, side: [0, '*'] }, { ms: 400, side: [1, '*'] }, { ms: 400, side: [2, '.'] }, { ms: 300, side: [3, '.'] }] },
    { id: 'wink', frames: [{ ms: 600, eyes: 'o-' }] },
    { id: 'peek', frames: [{ ms: 900, eyes: '  ' }, { ms: 900, eyes: '^^' }] },
    { id: 'hum', frames: [0, 1, 0, 1, 0].map(r => ({ ms: 700, side: [r, '~'] })) },
    { id: 'bowtie', frames: [{ ms: 20000, mid: '|  ><  | ' }] },
    { id: 'lookup', frames: [{ ms: 2500, eyes: "''" }] },
    { id: 'yawn', hours: [1, 6], frames: [{ ms: 700, eyes: '-o' }, { ms: 1300, eyes: '--', mid: '|  O   | ' }, { ms: 500, eyes: '-o' }] },
    { id: 'glint', frames: [{ ms: 300, side: [1, '+'] }, { ms: 400, side: [1, '*'] }, { ms: 300, side: [1, '+'] }] },
    { id: 'spin', motion: 'spin', frames: [{ ms: 1400, eyes: '^^' }] },
    { id: 'fade', motion: 'fade', frames: [{ ms: 2400 }] },
    { id: 'hem', frames: [{ ms: 600, hem: ' /\\/\\/\\  ' }, { ms: 600, hem: ' \\/\\/\\/  ' }, { ms: 600, hem: ' /\\/\\/\\  ' }] },
    { id: 'heart', frames: [{ ms: 2500, eyes: '<3' }] },
  ];
  const BY = Object.fromEntries(RARE.map(r => [r.id, r]));
  const DROPS = [10, 25, 50, 100];
  /** "|  10  | ": a number on his sheet (row 3), centred in six columns. Pure. */
  const badge = s => { s = String(s).slice(0, 6); const l = Math.floor((6 - s.length) / 2); return '|' + ' '.repeat(l) + s + ' '.repeat(6 - s.length - l) + '| '; };
  /** The night a moment belongs to: the evening's date (a night runs to noon). Pure. */
  function nightOf(t) { const d = new Date(t - 12 * 3600000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  /** Tonight's four rare moments, from the night's date (the same on every phone). still = less motion asked. Pure. */
  function tonight(night, still) {
    const pool = RARE.filter(r => !(still && r.motion)).map(r => r.id);
    let h = hash('ghost ' + night);
    const out = [];
    while (out.length < 4 && pool.length) { out.push(pool.splice(h % pool.length, 1)[0]); h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; }
    return out;
  }
  /** Eyes for the last ten seconds of the year: "10" ... "01", then "**"; '' otherwise. d = the box's Date. Pure. */
  function yearEyes(d) {
    const mo = d.getMonth() + 1, day = d.getDate(), h = d.getHours(), mi = d.getMinutes(), s = d.getSeconds();
    if (mo === 12 && day === 31 && h === 23 && mi === 59 && s >= 50) return String(60 - s).padStart(2, '0');
    if (mo === 1 && day === 1 && h === 0 && mi === 0 && s < 10) return '**';
    return '';
  }

  /**
   * The engine. o = {rand, store: {get(): obj or null, set(obj)}}. Its face(ctx) answers the frame to draw now or null.
   * ctx = {t (the box's ms), still, music, m (the deck he follows), vibe (fun.js's readRoom), air (decks on air),
   *        dj (a person's name or ''), keysMix (a, b): true, false or null, camelot (key): '8A'|null}
   */
  function make(o) {
    o = o || {};
    const rand = o.rand || Math.random, store = o.store || { get: () => null, set() {} };
    const st = { on: false, nye: false, countdown: false };
    let mem = null, active = null, lastVibe = null, musicSince = 0, quietAt = 0, djName = '', djSince = 0, pair = '', pairSince = 0;
    function memory(night) {
      if (mem && mem.night === night) return mem;
      const m = store.get();
      mem = m && m.night === night && Array.isArray(m.done) ? m : { night, done: [], drops: 0, minBpm: 999, nextAt: 0 };
      return mem;
    }
    const save = () => { try { store.set(mem); } catch (e) {} };
    const once = (key) => { if (mem.done.includes(key)) return false; mem.done.push(key); if (mem.done.length > 60) mem.done.shift(); save(); return true; };
    function start(r, t, delay) { active = { r, at: t + (delay || 0), key: r.id + '@' + (t + (delay || 0)) }; }
    function frameNow(t) {
      if (!active) return null;
      let dt = t - active.at;
      if (dt < 0) return null;
      for (const f of active.r.frames) { if (dt < f.ms) return Object.assign({ motion: active.r.motion || '', key: active.key, id: active.r.id }, f); dt -= f.ms; }
      active = null;
      return null;
    }
    /** A rare moment now, asked for (a long press). Any of the twelve (no motion for less motion). */
    function play(t, still) {
      const pool = RARE.filter(r => !(still && r.motion) && !r.hours);
      start(pool[Math.floor(rand() * pool.length) % pool.length], t);
    }
    function face(ctx) {
      const t = ctx.t, d = new Date(t);
      if (st.on) {
        // New Year's Eve: the eyes count, unless MIDNIGHT COUNTDOWN has the seconds
        if (st.nye && !st.countdown) { const y = yearEyes(d); if (y) return { eyes: y, hat: y === '**', id: 'newyear', key: 'newyear' }; }
        const night = nightOf(t);
        memory(night);
        // music: since when (a gap under 5 minutes is the same music)
        if (ctx.music) { if (!musicSince || (quietAt && t - quietAt > 5 * MIN)) musicSince = t; quietAt = 0; }
        else if (!quietAt) quietAt = t;
        const dj = ctx.dj || '';
        if (dj !== djName) { djName = dj; djSince = t; }
        const m = ctx.m;
        const bpm = m && m.playing && m.effectiveBpm > 0 ? m.effectiveBpm : 0;
        if (!active && bpm) {
          if (bpm < 135) { if (bpm < mem.minBpm) { mem.minBpm = bpm; } }
          if (bpm >= 170 && mem.minBpm < 160 && once('bpm170')) start({ id: 'bpm170', frames: [{ ms: 3000, eyes: '!!', side: [0, '!'] }] }, t);
          else if (bpm >= 140 && mem.minBpm < 135 && once('bpm140')) start({ id: 'bpm140', frames: [{ ms: 3000, eyes: '!!' }] }, t);
        }
        // the drops of the night (a CHORUS / UP starting on the deck he follows: fun.js's 'chorus')
        if (ctx.vibe === 'chorus' && lastVibe !== 'chorus') {
          mem.drops = (mem.drops || 0) + 1; save();
          if (DROPS.includes(mem.drops) && once('drops' + mem.drops)) start({ id: 'drops', frames: [{ ms: 5000, eyes: '▀▀', mid: badge(mem.drops) }] }, t, 8200); // after the drop's own shades
        }
        // a long blend: in key, a heart after the sparkle; clashing keys, one curious ? (both once per pair)
        const air = (ctx.air || []).filter(x => x && x.info && x.info.key);
        const cm = ctx.camelot || (k => k), mix = ctx.keysMix;
        if (air.length === 2 && mix) {
          const k = air.map(x => x.trackKey).sort().join('|'), a = cm(air[0].info.key), b = cm(air[1].info.key), fit = a && b ? mix(a, b) : null;
          if (k !== pair) { pair = k; pairSince = t; }
          if (ctx.vibe === 'blend' && lastVibe !== 'blend' && fit === true && once('key ' + k)) start({ id: 'inkey', frames: [{ ms: 2500, eyes: '<3' }] }, t, 4200);
          if (fit === false && ctx.vibe !== 'wreck' && t - pairSince > 10000 && ctx.inTempo && once('clash ' + k)) start({ id: 'clash', frames: [{ ms: 3000, side: [0, '?'] }] }, t);
        } else pair = '';
        lastVibe = ctx.vibe;
        // two hours of one set (or of music, with no names)
        const since = dj ? djSince : musicSince;
        if (!active && ctx.music && since && t - since >= 120 * MIN && once('2h ' + (dj || 'room') + ' ' + Math.floor((since - musicSince) / MIN))) start({ id: 'set2h', frames: [{ ms: 8000, eyes: '^^', mid: badge('2H') }] }, t);
        // tonight's rare moments
        if (!active && ctx.music && musicSince) {
          if (!mem.nextAt) { mem.nextAt = musicSince + (20 + rand() * 30) * MIN; save(); }
          if (t >= mem.nextAt) {
            const h = d.getHours();
            const left = tonight(night, ctx.still).filter(id => !mem.done.includes('rare ' + id) && (!BY[id].hours || (h >= BY[id].hours[0] && h < BY[id].hours[1])));
            mem.nextAt = t + (40 + rand() * 40) * MIN;
            if (left.length) { once('rare ' + left[0]); start(BY[left[0]], t); }
            save();
          }
        }
      } else lastVibe = ctx.vibe;
      const fr = frameNow(t);
      // #303 JAM playing a synth: headphones on, a nod on the beat (only with GHOST SURPRISES on; a moment wins)
      if (!fr && st.on && ctx.jam && ctx.jam.bpm > 0 && typeof ctx.jam.beat === 'number') {
        return { id: 'jam', key: 'jam', phones: true, eyes: ctx.still ? '^^' : (Math.floor(ctx.jam.beat) % 2 ? '--' : '^^') };
      }
      return fr;
    }
    return { face, play, st, frameNow };
  }

  const api = { make, tonight, yearEyes, badge, nightOf, RARE };
  if (typeof document === 'undefined') return api;

  const engine = make({ store: { get: () => { try { return JSON.parse(localStorage.getItem('ghostSurprises') || 'null'); } catch (e) { return null; } },
    set: v => { try { localStorage.setItem('ghostSurprises', JSON.stringify(v)); } catch (e) {} } } });
  async function load() {
    try {
      const r = await fetch('/api/fun', { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); engine.st.on = j.surprises === true; engine.st.nye = j.nye === true; engine.st.countdown = j.countdown === true; }
    } catch (e) { /* keep the last answer */ }
  }
  load(); setInterval(load, 60000);
  return Object.assign(api, { face: ctx => engine.face(ctx), play: (t, still) => engine.play(t, still), engine });
})();
if (typeof module !== 'undefined') module.exports = Surprises;
