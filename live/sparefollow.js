'use strict';
/*
 * #223 SPARE: the screens follow the main (CREW SCREEN, STAGE CLOCK, the crowd's TV, TV). Every 5 s this page asks its
 * own box /api/spare/where. When that box is the spare and another box is the main, the page moves to the main (same
 * page, same options). When its own box stops answering for 20 s, the page tries the other box it last heard of, and
 * moves there once it answers as the main. A calm line shows "SPARE TOOK OVER AT 01:12 - MAIN WENT QUIET" while it
 * is true. Nothing here when SPARE is off. Own file, text nodes only; the pure part runs under Node
 * (src/test/js/spare223.test.js).
 */
const SpareFollow = (() => {
  const QUIET_MS = 20000, EVERY_MS = 5000;
  /** A box address as the box gives it: host or host:port, nothing else (never a path, never another scheme). */
  function okAddr(a) { return typeof a === 'string' && /^[A-Za-z0-9.\-]{1,253}(:\d{1,5})?$/.test(a); }
  /**
   * Where this page should be. here = this page's host:port; where = the box's answer (or null when it didn't answer);
   * last = the other box last heard of; quietFor = ms since this page's box last answered. Pure.
   * @return {go: address or null, last: the other box to remember}
   */
  function decide(here, where, last, quietFor) {
    if (where && where.on) {
      const other = where.role === 'spare' ? where.mainAddr : where.spareAddr;
      const keep = okAddr(other) && other !== here ? other : last;
      if (where.role === 'spare' && okAddr(where.mainAddr) && where.mainAddr !== here) return { go: where.mainAddr, last: keep };
      return { go: null, last: keep };
    }
    if (!where && quietFor >= QUIET_MS && okAddr(last) && last !== here) return { try: last, go: null, last };
    return { go: null, last: where && !where.on ? null : last };
  }
  if (typeof document === 'undefined') return { decide, okAddr, QUIET_MS };

  const KEY = 'gl.spare.other';
  let last = null, okAt = Date.now(), lineEl = null;
  try { last = localStorage.getItem(KEY); } catch (e) {}
  function line(text) {
    if (!text) { if (lineEl && !lineEl.hidden) { lineEl.hidden = true; document.body.style.paddingBottom = ''; } return; }
    if (!lineEl) {
      lineEl = document.createElement('div');
      lineEl.id = 'spareTook';
      lineEl.setAttribute('role', 'status');
      lineEl.style.cssText = 'position:fixed;left:0;right:0;bottom:0;padding:6px 12px;font-family:inherit;font-weight:600;font-size:clamp(14px,2.2vw,26px);line-height:1.3;letter-spacing:.04em;background:#111;color:#bbb;border-top:1px solid #333;text-align:center;z-index:50';
      document.body.appendChild(lineEl);
    }
    lineEl.hidden = false;
    if (lineEl.textContent !== text) lineEl.textContent = text;
    document.body.style.paddingBottom = lineEl.offsetHeight + 'px'; // never over the screen's own bottom row
  }
  function move(addr) { location.href = 'http://' + addr + location.pathname + location.search + location.hash; }
  async function ask(base) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 3000);
    try {
      const r = await fetch(base + '/api/spare/where', { cache: 'no-store', signal: ctl.signal });
      return r.ok ? await r.json() : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }
  async function tick() {
    const here = location.host;
    const where = await ask('');
    if (where) okAt = Date.now();
    const d = decide(here, where, last, Date.now() - okAt);
    if (d.last !== last) { last = d.last; try { last ? localStorage.setItem(KEY, last) : localStorage.removeItem(KEY); } catch (e) {} }
    line(where && where.on ? where.line : null);
    if (d.go) return move(d.go);
    if (d.try) { const w = await ask('http://' + d.try); if (w && w.on && w.role === 'main') move(d.try); }
  }
  setInterval(() => { tick().catch(() => {}); }, EVERY_MS);
  tick().catch(() => {});
  return { decide, okAddr };
})();
if (typeof module !== 'undefined') module.exports = SpareFollow;
