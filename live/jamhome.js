'use strict';
/*
 * #309 JAM, one page with tabs (jam.html). Richard: the menus were getting "a lil scary n bloated". Everything is still
 * here, in one place: the start screen (WHAT ARE YOU PLAYING ON?, jam3.js) first, then tabs inside the page:
 *   PLAY   PLAY ALONG, the parts, the pads, SCENES, HOLD FOR THE DROP, the big key / beat view (jam3.js + jam.js)
 *   SOUND  this phone's sound (THIS PHONE) or the synth's SOUND page (jam2.js)
 *   PADS   the PADS page (jam2.js; it can play on this phone, jam3.js)
 *   DRUMS  GHOST DRUMMER (jam2.js)        TAKES  GHOST TAKES (jam2.js)       GAMES  HIT THE ONE, CALL AND RESPONSE (jam308.js)
 *   SETUP  this phone's timing, SCENES A-D, FM-1 SETUP, ANY MIDI CONTROLLER (jam3.js, jam308.js)
 * The tab is in the address (#sound, #setup/controller), so the old pages (jam-sound.html ...) redirect straight to
 * their tab. Each tab is drawn the first time it's opened and only asks the box while it shows. One BACK (the header).
 * Tabs a phone can't use aren't shown (the owner's: SOUND for a synth, PADS, DRUMS, TAKES, SETUP for a synth).
 * Text nodes only. Pure parts run under Node (src/test/js/jam309.test.js).
 */
const JamHome = (() => {
  const TABS = [['play', 'PLAY'], ['sound', 'SOUND'], ['pads', 'PADS'], ['drums', 'DRUMS'], ['takes', 'TAKES'], ['games', 'GAMES'], ['setup', 'SETUP']];
  /** The old pages and the tab each one opens now. */
  const OLD = { 'jam-sound.html': 'sound', 'jam-pads.html': 'pads', 'jam-drums.html': 'drums', 'jam-takes.html': 'takes',
    'jam-fm1.html': 'setup/fm1', 'jam-games.html': 'games', 'jam-controller.html': 'setup/controller' };
  /** Which tabs show for an output ('phone', 'fm1', 'synth', 'box'; null = the start screen) and who's asking. Pure. */
  function tabsFor(out, owner) {
    if (!out) return [];
    const phone = out === 'phone';
    const own = { sound: !phone, pads: true, drums: true, takes: true, setup: !phone };
    return TABS.map(t => t[0]).filter(id => {
      if (phone && id === 'drums') return false; // the synth's drum machine: the band's DRUMS part plays here instead
      return owner || !own[id];
    });
  }
  /** "#setup/controller" = {tab: 'setup', sub: 'controller'}; "" = {tab: null}. Pure. */
  function parseHash(h) {
    const m = /^#?([a-z]+)(?:\/([a-z0-9]+))?/.exec(String(h || ''));
    if (!m || !TABS.some(t => t[0] === m[1])) return { tab: null, sub: null };
    return { tab: m[1], sub: m[2] || null };
  }
  /** The tab to show: the asked one when this output has it, else PLAY. Pure. */
  function pickTab(asked, tabs) { return tabs.includes(asked) ? asked : (tabs[0] || null); }
  /** An old address with a tab and no pick yet: what to play on meanwhile (not kept). Pure. */
  function guessOut(h) { const p = parseHash(h); return p.tab === 'setup' && p.sub === 'fm1' ? 'fm1' : 'synth'; }
  /** Tabs per row: #324 always one row (two rows on a phone pushed the pads down a whole row). Pure. */
  function cols(n) { return n; }
  const PURE = { TABS, OLD, tabsFor, parseHash, pickTab, guessOut, cols };
  if (typeof document === 'undefined') return PURE;

  const testing = /[?&]jam=test\b/.test(location.search);
  // the other files' top-level consts are globals, not window properties
  const J2 = () => typeof Jam2 !== 'undefined', J3 = () => typeof Jam3 !== 'undefined';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const set = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const css = document.createElement('style');
  css.textContent = `
    .jt-tabs { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 6px; position: sticky; top: 0; z-index: 5; background: var(--bg, #000); padding: 4px 0; }
    .jt-tabs button { min-height: 44px; font-size: 13px; font-weight: 700; letter-spacing: .08em; padding: 4px 2px; white-space: nowrap; overflow: hidden; text-overflow: clip; }
    @media (max-width: 459px) { .jt-tabs { gap: 4px; } .jt-tabs button { min-height: 40px; font-size: 11px; letter-spacing: 0; padding: 2px 0; } }
    .jt-tabs button[aria-selected="true"] { background: var(--fg, #fff); color: var(--bg, #000); border-color: var(--fg, #fff); }
    .jt-panel { display: grid; gap: 12px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
    .jt-panel[hidden] { display: none !important; }
    .jt-panel .j2, .jt-panel .j8 { max-width: none; margin: 0; padding: 0; }
    .jt-panel .j3, .jt-panel .j8, .jt-panel .j2 { gap: 10px; }
    .jt-panel h2, .jt-panel .j8 h2, .jt-panel .j2-col h2 { margin: 0; font-size: 13px; letter-spacing: .14em; color: var(--grey, #9a9a9a); font-weight: 700; }
    .jt-panel button.mini, .jt-panel a.btn.mini, .jt-panel select { min-height: 44px; }
    .jt-panel .j3-sec, .jt-panel .j8 section { display: grid; gap: 10px; min-width: 0; }
    .jt-panel .j8 section { border-top: 1px solid var(--line, #333); padding-top: 10px; }
    .jt-sub { display: grid; gap: 10px; min-width: 0; }
    .jt-sub + .jt-sub { border-top: 1px solid var(--line, #333); padding-top: 12px; }
    .jt-out { margin-left: auto; }
    body.jam-iknow .jhelp, body.jam-iknow .j2 .note.jhelp, body.jam-iknow .j8-small.jhelp { display: none !important; }
    @media (max-height: 460px) { .jt-tabs button { min-height: 36px; } }`;
  document.head.appendChild(css);

  let owner = testing, out = null, tab = null, asked = null, askedSub = null, built = {}, outChip = null, tabsEl = null, startEl = null;
  const panels = {};

  function mount(id) {
    if (built[id]) return;
    built[id] = true;
    const P = panels[id];
    const sub = (cls, hid) => { const d = el('div', 'jt-sub' + (cls ? ' ' + cls : '')); if (hid) d.id = hid; P.appendChild(d); return d; };
    try {
      if (id === 'sound') { built.soundSynth = sub('jt-synth'); if (out !== 'phone' && J2()) Jam2.page('sound', built.soundSynth, { embedded: true }); else built.soundLater = true; }
      else if (id === 'pads') {
        try { if (out === 'phone' && localStorage.getItem('glPadsOut') == null) localStorage.setItem('glPadsOut', JSON.stringify('phone')); } catch (e) {}
        const h = sub('', 'j2');
        if (J2()) Jam2.page('pads', h, { embedded: true });
        if (J3() && Jam3.pads) Jam3.pads(); // THE BOX / THIS PHONE / BOTH
      }
      else if (id === 'drums' && J2()) Jam2.page('drums', sub(), { embedded: true });
      else if (id === 'takes' && J2()) Jam2.page('takes', sub(), { embedded: true });
      else if (id === 'games' && (typeof Jam308 !== 'undefined')) Jam308.page('games', sub(), { embedded: true });
      else if (id === 'setup' && (typeof Jam308 !== 'undefined')) {
        built.fm1 = sub('', 'jtFm1'); // the FM-1's steps first: that's what SETUP is for on an FM-1
        built.scenes = sub('', 'jtScenes');
        built.ctl = sub('', 'jtController');
        setupOwner();
      }
    } catch (e) { /* a tab that fails leaves the others */ }
  }

  /** SETUP's owner parts, once the box says this is the owner (a guest's SETUP is the phone's timing only). */
  function setupOwner() {
    if (!owner || !built.fm1 || built.ownerSetup || typeof Jam308 === 'undefined') return;
    built.ownerSetup = true;
    Jam308.page('fm1', built.fm1, { embedded: true });
    Jam308.page('scenes', built.scenes, { embedded: true });
    Jam308.page('control', built.ctl, { embedded: true });
  }

  function drawTabs() {
    const list = tabsFor(out, owner);
    tabsEl.textContent = '';
    tabsEl.style.gridTemplateColumns = 'repeat(' + cols(list.length, innerWidth) + ', minmax(0, 1fr))';
    list.forEach(id => {
      const b = el('button', null, TABS.find(t => t[0] === id)[1]); b.type = 'button'; b.id = 'jt-' + id + '-tab';
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'jt-' + id);
      b.addEventListener('click', () => go(id, null, true));
      tabsEl.appendChild(b);
    });
    return list;
  }

  function go(id, subId, user) {
    const list = tabsFor(out, owner);
    if (id && id !== asked && list.includes(id)) asked = null; // a tap on a tab: that's the pick now
    tab = pickTab(id, list);
    Object.keys(panels).forEach(k => { panels[k].hidden = k !== tab; });
    tabsEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.id === 'jt-' + tab + '-tab' ? 'true' : 'false'));
    if (!tab) return;
    mount(tab);
    if (tab === 'sound' && built.soundLater && out !== 'phone' && J2()) { built.soundLater = false; Jam2.page('sound', built.soundSynth, { embedded: true }); }
    if (built.soundSynth) built.soundSynth.hidden = out === 'phone';
    if (built.fm1) built.fm1.hidden = out !== 'fm1';
    if (built.ctl) built.ctl.hidden = out === 'phone';
    const h = '#' + tab + (subId ? '/' + subId : '');
    if (location.hash !== h) { try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) { location.hash = h; } }
    if (subId) { const t = document.getElementById(subId === 'controller' ? 'jtController' : subId === 'fm1' ? 'jtFm1' : subId === 'scenes' ? 'jtScenes' : ''); if (t) setTimeout(() => t.scrollIntoView({ block: 'start' }), 50); }
    else if (user) window.scrollTo(0, 0);
  }

  function onOutput(which) {
    out = which;
    const has = !!which;
    tabsEl.hidden = !has;
    if (outChip) { outChip.hidden = !has; set(outChip, has ? ({ phone: 'THIS PHONE', fm1: 'FM-1', synth: 'SYNTH', box: 'THE BOX' }[which] || 'SYNTH') + ': CHANGE' : ''); }
    if (!has) {
      Object.keys(panels).forEach(k => { panels[k].hidden = true; });
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      return;
    }
    drawTabs();
    const p = parseHash(location.hash);
    if (p.tab) { asked = p.tab; askedSub = p.sub; } // kept until the box says who this is (an owner's tab)
    go(p.tab || tab || 'play', p.sub, false);
  }

  /** jam.html: build the tabs and the panels; returns the slots jam3.js fills. */
  function start() {
    startEl = document.getElementById('jStart');
    tabsEl = document.getElementById('jTabs');
    outChip = document.getElementById('jamOutChip');
    TABS.forEach(t => { panels[t[0]] = document.getElementById('jt-' + t[0]); });
    if (outChip) outChip.addEventListener('click', () => { const c = J3() && Jam3.ctl; if (c) c.change(); });
    const off = document.getElementById('jamOff');
    // JAM off: no tabs, nothing to tap (jam.js shows the note; jam3.js hides the start screen)
    setInterval(() => { const isOff = !!off && !off.hidden; tabsEl.hidden = isOff || !out; if (isOff) Object.keys(panels).forEach(k => { panels[k].hidden = true; }); else if (out && tab && panels[tab].hidden) go(tab, null, false); }, 500);
    window.addEventListener('resize', () => { if (out) tabsEl.style.gridTemplateColumns = 'repeat(' + cols(tabsEl.children.length, innerWidth) + ', minmax(0, 1fr))'; });
    window.addEventListener('hashchange', () => { const p = parseHash(location.hash); if (out && p.tab) go(p.tab, p.sub, false); });
    if (!testing) fetch('/api/auth', { cache: 'no-store' }).then(r => r.json()).then(a => { const was = owner; owner = !!(a && a.owner); if (owner !== was && out) { setupOwner(); drawTabs(); go(asked || tab, asked ? askedSub : null, false); } asked = null; }).catch(() => {});
    return { start: startEl, play: document.getElementById('j3play'), sound: document.getElementById('j3sound'), setup: document.getElementById('j3setup'), onOutput };
  }
  /** After jam3.js: an old address (#sound ...) with no pick yet goes straight to its tab. */
  function after() {
    const c = J3() && Jam3.ctl;
    if (!c) return;
    const p = parseHash(location.hash);
    if (p.tab && !c.output()) c.showFor(guessOut(location.hash));
  }
  return Object.assign({ start, after }, PURE);
})();
if (typeof module !== 'undefined') module.exports = JamHome;
