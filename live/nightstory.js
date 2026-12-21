'use strict';
/*
 * NIGHT STORY (DECISIONS #259; core/NightStory, GET /api/story). Dec 20 (Richard): "On this screen being able to see
 * what happened with the night. Like when it went to laptop set or whatever. We have all that data."
 *   - NOW: one calm folded card, THE NIGHT SO FAR, under the room card: closed it is one line (how many moments, the
 *     latest one); open it is the list, oldest first: time, what, one plain line. Warnings (clipping, dead air, music in
 *     the room not on the feed) in the warning colour, nothing else coloured. It never opens or pops by itself.
 *   - PLAYED: the same card for the night picked there (a past night's story too).
 * Read every 60 s while NOW shows (and when it's opened); nothing is sent. Text nodes only. Optional: without this file
 * nothing changes. Pure parts (rows, line) run under Node (src/test/js/story259.test.js).
 */
const NightStory = (() => {
  const two = n => String(n).padStart(2, '0');
  const hm = (ms, skew) => { const d = new Date(ms + (skew || 0)); return two(d.getHours()) + ':' + two(d.getMinutes()); };

  /** The list as rows: {t "21:40" or "21:40-21:51", head, text, warn}. Pure. */
  function rows(items, skew) {
    return (items || []).map(i => ({
      t: hm(i.at, skew) + (i.to && i.to - i.at >= 60000 ? '-' + hm(i.to, skew) : ''),
      head: String(i.head || ''), text: String(i.text || ''), warn: !!i.warn,
    }));
  }

  /** The folded card's one line: "14 MOMENTS · LATEST 23:02 SOUND IN CLIPPING" (plus how many warnings). Pure. */
  function line(items, skew) {
    const n = (items || []).length;
    if (!n) return 'NOTHING YET TONIGHT';
    const last = items[n - 1], w = items.filter(i => i.warn).length;
    return n + (n === 1 ? ' MOMENT' : ' MOMENTS') + (w ? ' · ' + w + ' TO LOOK AT' : '') + ' · LATEST ' + hm(last.at, skew) + ' ' + last.head;
  }
  if (typeof document === 'undefined') return { rows, line };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const css = el('style');
  css.textContent = `
.story-card { border: 1px solid var(--line, #333); margin: 8px 0; padding: 0 12px; }
.story-card[hidden] { display: none; }
.story-card > summary { cursor: pointer; padding: 8px 0; list-style: none; display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
.story-card > summary::-webkit-details-marker { display: none; }
.story-card > summary b { letter-spacing: .12em; font-size: 12px; color: var(--grey, #9a9a9a); font-weight: 400; }
.story-card > summary span { font-size: 13px; overflow-wrap: anywhere; }
.story-card ol { list-style: none; margin: 0 0 8px; padding: 0; }
.story-card li { display: grid; grid-template-columns: 7.2em 1fr; gap: 2px 10px; padding: 4px 0; border-top: 1px solid var(--line, #333); font-size: 13px; }
.story-card li time { color: var(--grey, #9a9a9a); font-variant-numeric: tabular-nums; white-space: nowrap; }
.story-card li b { font-weight: 600; letter-spacing: .04em; }
.story-card li span { display: block; color: var(--grey, #9a9a9a); overflow-wrap: anywhere; }
.story-card li.warn b { color: var(--warn, #ffb000); }
@media (max-width: 420px) { .story-card li { grid-template-columns: 1fr; } }
@media (max-height: 460px) { .story-card { margin: 4px 0; } .story-card > summary { padding: 4px 0; } }`;
  document.head.append(css);

  function card(label) {
    const d = el('details', 'story-card'); d.hidden = true;
    const s = el('summary'), b = el('b', null, label), sp = el('span'), ol = el('ol');
    s.append(b, sp);
    d.append(s, ol);
    d._ = { sp, ol, sig: '', data: null, at: 0, night: null };
    return d;
  }
  function paint(c, data, skew) {
    const items = data && data.items;
    c.hidden = !data || (!items.length && !data.live);
    if (c.hidden) return;
    const sig = JSON.stringify(items) + '|' + c.open + '|' + skew;
    if (sig === c._.sig) return;
    c._.sig = sig;
    c._.sp.textContent = line(items, skew);
    if (!c.open) { c._.ol.replaceChildren(); return; }
    c._.ol.replaceChildren(...rows(items, skew).map(r => {
      const li = el('li', r.warn ? 'warn' : null);
      const t = el('time', null, r.t), w = el('div');
      w.append(el('b', null, r.head), el('span', null, r.text));
      li.append(t, w);
      return li;
    }));
  }
  async function load(c, night) {
    try {
      const r = await fetch('/api/story' + (night ? '?night=' + encodeURIComponent(night) : ''), { cache: 'no-store' });
      if (r.ok) { c._.data = await r.json(); c._.night = night; c._.at = Date.now(); }
      else c._.data = null;
    } catch (e) { /* keep the last */ }
  }

  const skew = () => (typeof S !== 'undefined' && S.skew) || 0;
  const remote = () => document.body.classList.contains('remote') || (typeof S !== 'undefined' && S.demo);
  function start() {
    const now = document.getElementById('now');
    if (!now) return;
    const nowCard = card('THE NIGHT SO FAR');
    const anchor = document.getElementById('nowBody');
    if (anchor) anchor.after(nowCard);
    const pick = document.getElementById('nightPick');
    const playedCard = card('THE NIGHT, IN ORDER');
    const pAnchor = document.getElementById('go-piece');
    if (pAnchor) pAnchor.before(playedCard);
    nowCard.addEventListener('toggle', () => { if (nowCard.open) load(nowCard, null).then(() => paint(nowCard, nowCard._.data, skew())); else paint(nowCard, nowCard._.data, skew()); });
    playedCard.addEventListener('toggle', () => paint(playedCard, playedCard._.data, skew()));
    setInterval(() => {
      try {
        if (remote()) { nowCard.hidden = playedCard.hidden = true; return; }
        if (!now.hidden && Date.now() - nowCard._.at > 60000) load(nowCard, null);
        paint(nowCard, nowCard._.data, skew());
        const pv = document.getElementById('played');
        if (pv && !pv.hidden) {
          const n = pick && /^\d{4}-\d{2}-\d{2}$/.test(pick.value) ? pick.value : null;
          if (n !== playedCard._.night || Date.now() - playedCard._.at > 60000) { playedCard._.at = Date.now(); load(playedCard, n); }
          paint(playedCard, playedCard._.data, skew());
        }
      } catch (e) { /* an extra: never break the dashboard */ }
    }, 1000);
  }
  start();
  return { rows, line };
})();
if (typeof module !== 'undefined') module.exports = NightStory;
