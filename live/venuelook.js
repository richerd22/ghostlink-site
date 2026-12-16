'use strict';
/*
 * VENUE LOOK (DECISIONS #181): a venue's own logo and colour, set by the owner (HELP → VENUE LOOK), kept on the box.
 *  - On the dashboard: the owner's panel (per venue: accent, theme, AUTO, the logo, where it shows) and, where the
 *    owner said so, tonight's venue logo small in the top bar (wide windows; one tiny mark in a short window that
 *    is at least 720 px wide, only while it has clear room; never at 480 x 300 or on phones: #185).
 *  - On the screen pages (TV MODE, STAGE CLOCK, NEXT UP, CREW SCREEN): only the small logo in the top bar, only
 *    where its switch is on. Those pages load this file alone.
 * The logo is always an <img> whose address the box made (/api/look/logo/<16 hex>), with the venue's name as its
 * alt text; nothing typed by anyone is ever put in a style or in markup. A picture is checked here before it is
 * sent (PNG, JPEG or WebP, 512 KB) and again by the box, which looks at the bytes, not the name.
 * Own file: any failure here leaves the page as it was.
 */
const VenueLook = (() => {
  const MAX = 512 * 1024, TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  const LOGO = /^\/api\/look\/logo\/[0-9a-f]{16}(\?v=[A-Za-z0-9]{1,24})?$/;
  const PLACES = [['header', 'DASHBOARD TOP BAR'], ['tv', 'TV MODE'], ['stage', 'STAGE CLOCK'], ['nextup', 'NEXT UP'], ['crew', 'CREW SCREEN'], ['piece', 'THE PIECE CAPTION']];
  /** A picture someone chose: '' = fine to send, else why not, in plain words. Pure. */
  function refuse(type, size) {
    if (!TYPES.includes(String(type || '').toLowerCase())) return 'That is not a PNG, JPEG or WebP picture. Save the logo as one of those (not SVG).';
    if (!(size > 0)) return 'That file is empty.';
    if (size > MAX) return 'That picture is ' + Math.ceil(size / 1024) + ' KB. The most is 512 KB: make it smaller, then try again.';
    return '';
  }
  /** Which switch a page reads. Pure. */
  function placeOf(path) {
    const f = String(path || '').split('/').pop();
    return f === 'tv.html' ? 'tv' : f === 'stage.html' ? 'stage' : f === 'crowd.html' ? 'nextup' : f === 'crewtv.html' || f === 'whatson.html' ? 'crew' : f === '' || f === 'index.html' ? 'header' : null;
  }
  /** The logo to show in a place, or null. v = /api/look's venue. Pure. */
  function logoFor(v, place) {
    if (!v || !place || !v.on || v.on[place] !== true) return null;
    if (typeof v.logo !== 'string' || !LOGO.test(v.logo)) return null;
    return { src: v.logo, alt: String(v.name || '').replace(/[\u0000-\u001f]/g, '').slice(0, 60) };
  }
  if (typeof document === 'undefined') return { refuse, placeOf, logoFor, MAX, TYPES };

  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const place = placeOf(location.pathname);

  // ---------- the small logo ----------
  let img = null;
  function show(v) {
    const l = logoFor(v, place);
    if (!l) { if (img) img.hidden = true; return; }
    if (!img) {
      img = mk('img', place === 'header' ? 'venue-logo' : 'venue-logo-screen');
      img.decoding = 'async'; img.addEventListener('error', () => { img.hidden = true; });
      if (place === 'header') { const h = document.querySelector('header'); if (!h) return; h.appendChild(img); }
      else {
        const top = document.querySelector('.top'); if (!top) return;
        img.style.cssText = 'height:1.6em;max-width:6em;object-fit:contain;margin-left:.6em;flex:none';
        const sp = top.querySelector('.sp'); if (sp) top.insertBefore(img, sp); else top.appendChild(img);
      }
    }
    if (img.getAttribute('src') !== l.src) img.src = l.src;
    img.alt = l.alt; img.hidden = false;
    if (place === 'header') watchRoom();
  }
  // #185: in a short, wide window the mark sits at the end of the tab row. It is only there while it has clear room:
  // a longer link line (BACKED OFF ...) or bigger text can push the tabs under it, and then it steps out.
  const SHORT = '(min-width: 720px) and (max-height: 560px)';
  let watching = false;
  function fit() {
    try {
      if (!img || img.hidden) return;
      if (!matchMedia(SHORT).matches) { img.classList.remove('no-room'); return; }
      const r = img.getBoundingClientRect();
      let tight = r.width < 4;
      for (const e of document.querySelectorAll('header > *, header nav > *')) {
        if (tight) break;
        if (e === img || e.tagName === 'NAV' || e.hidden) continue;
        const q = e.getBoundingClientRect();
        if (q.width > 0 && q.height > 0 && q.left < r.right + 8 && q.right > r.left - 8 && q.top < r.bottom && q.bottom > r.top) tight = true;
      }
      img.classList.toggle('no-room', tight);
    } catch (e) { /* the mark stays as it is */ }
  }
  function watchRoom() {
    fit();
    if (watching) return;
    watching = true;
    try {
      img.addEventListener('load', fit);
      addEventListener('resize', fit);
      if ('ResizeObserver' in window) { const ro = new ResizeObserver(fit); document.querySelectorAll('header > *, header nav').forEach(e => ro.observe(e)); }
      else setInterval(fit, 5000);
    } catch (e) { /* no watching: the first look stands */ }
  }
  function ask() {
    if (!place) return;
    if (typeof Themes !== 'undefined' && Themes.refresh) { Themes.refresh().then(k => show(k && k.venue)).catch(() => {}); return; }
    fetch('/api/look', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => show(j && j.venue)).catch(() => {});
  }
  try { ask(); setInterval(ask, 5 * 60000); if (typeof Themes !== 'undefined' && Themes.onChange) Themes.onChange(() => show(Themes.look.venue)); } catch (e) {}

  // ---------- the owner's panel (dashboard only) ----------
  const host = document.getElementById('venueLook');
  if (!host) return { refuse, placeOf, logoFor, MAX, TYPES };
  const why = (r, j) => (j && j.error) || (typeof glWhy === 'function' ? glWhy(r && r.status, j) : 'the box did not take it.');
  async function send(method, path, body) {
    try {
      const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { ok: r.ok, r, j };
    } catch (e) { return { ok: false, r: null, j: { error: 'No answer from the box. Check this phone is on its Wi-Fi.' } }; }
  }
  const say = mk('div', 'th-say'); say.setAttribute('role', 'status');
  const tell = (t, warn) => { say.textContent = t || ''; say.classList.toggle('warn', !!warn); };
  let data = null, picked = '';
  const btn = (text, fn) => { const b = mk('button', '', text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  async function load() {
    let r;
    try { r = await fetch('/api/look/venues', { cache: 'no-store' }); } catch (e) { tell('No answer from the box.', true); return false; }
    if (!r.ok) { host.textContent = ''; host.append(mk('div', 'note', 'A logo and a colour for each venue, set by the owner. Unlock STATUS with the owner\'s password first.'), btn('OPEN VENUE LOOK', open)); return false; }
    data = await r.json();
    return true;
  }
  function render() {
    host.textContent = '';
    const names = [];
    for (const n of [data.tonight].concat(data.known || [], (data.venues || []).map(v => v.name))) if (n && !names.includes(n)) names.push(n);
    if (!names.length) { host.append(mk('div', 'note', 'No venues yet. Add one on STATUS → VENUE, then come back.')); return; }
    if (!names.includes(picked)) picked = names[0];
    const v = (data.venues || []).find(x => x.name === picked) || { name: picked, accent: null, theme: null, auto: false, logo: null, on: {} };
    const sel = mk('select'); sel.setAttribute('aria-label', 'Venue');
    for (const n of names) { const o = mk('option', '', n + (n === data.tonight ? ' (TONIGHT)' : '')); o.value = n; sel.append(o); }
    sel.value = picked; sel.addEventListener('change', () => { picked = sel.value; tell(''); render(); });
    const r1 = mk('div', 'th-row'); r1.append(mk('label', '', 'VENUE'), sel);

    const save = async patch => {
      const x = await send('POST', '/api/look/venue', Object.assign({ venue: picked }, patch));
      if (!x.ok) { tell('Not saved: ' + why(x.r, x.j), true); return; }
      tell('Saved.'); await load(); render(); if (typeof Themes !== 'undefined') Themes.refresh(true);
    };
    // accent
    const acc = mk('input'); acc.type = 'color'; acc.value = v.accent || '#9cc4d9'; acc.setAttribute('aria-label', 'Venue accent colour');
    acc.addEventListener('change', () => save({ accent: acc.value.toLowerCase() }));
    const r2 = mk('div', 'th-row'); r2.append(mk('label', '', 'ACCENT'), acc);
    if (v.accent) r2.append(btn('NO ACCENT', () => save({ accent: null })));
    // theme
    const th = mk('select'); th.setAttribute('aria-label', 'Venue theme');
    const none = mk('option', '', 'NO THEME (JUST THE ACCENT)'); none.value = ''; th.append(none);
    const all = typeof Themes !== 'undefined' ? Themes.LIST.map(t => [t.id, t.name]).concat(Themes.look.themes.map(t => [t.id, t.name + ' (ON THE BOX)'])) : [];
    for (const [id, n] of all) { const o = mk('option', '', n); o.value = id; th.append(o); }
    th.value = v.theme || ''; th.addEventListener('change', () => save({ theme: th.value || null }));
    const r3 = mk('div', 'th-row'); r3.append(mk('label', '', 'THEME'), th);
    // auto
    const auto = mk('label', 'check'); const ac = mk('input'); ac.type = 'checkbox'; ac.checked = !!v.auto;
    ac.addEventListener('change', () => save({ auto: ac.checked }));
    auto.append(ac, document.createTextNode(' AUTO: wear this look when ' + picked + ' is tonight\'s venue. A phone that picked its own theme keeps it.'));
    // logo
    const r4 = mk('div', 'th-row');
    if (v.logo && LOGO.test(v.logo)) { const im = mk('img', 'vl-logo'); im.src = v.logo; im.alt = picked + ' logo'; r4.append(im); }
    const file = mk('input'); file.type = 'file'; file.accept = TYPES.join(','); file.hidden = true;
    file.addEventListener('change', () => {
      const f = file.files && file.files[0]; file.value = '';
      if (!f) return;
      const no = refuse(f.type, f.size);
      if (no) { tell(no, true); return; }
      const rd = new FileReader();
      rd.onerror = () => tell('This phone could not read that file.', true);
      rd.onload = async () => {
        const s = String(rd.result || ''), i = s.indexOf(',');
        tell('Sending the logo...');
        const x = await send('POST', '/api/look/venue/logo', { venue: picked, type: f.type, data: i < 0 ? '' : s.slice(i + 1) });
        if (!x.ok) { tell('Not saved: ' + why(x.r, x.j), true); return; }
        tell('Logo saved. Turn on where it shows, below.'); await load(); render(); if (typeof Themes !== 'undefined') Themes.refresh(true);
      };
      rd.readAsDataURL(f);
    });
    r4.append(file, btn(v.logo ? 'CHANGE LOGO' : 'ADD A LOGO', () => file.click()));
    const ask = (b, w, go) => typeof glSure === 'function' ? glSure(b, w, go) : (confirm(w) && go()); // #233: one SURE? everywhere
    if (v.logo) { const rm = btn('REMOVE LOGO', () => ask(rm, 'Removes the logo for ' + picked + ' from every screen.', async () => {
      const x = await send('DELETE', '/api/look/venue/logo?venue=' + encodeURIComponent(picked));
      if (!x.ok) { tell('Not removed: ' + why(x.r, x.j), true); return; }
      tell('Logo removed.'); if (typeof glDone === 'function') glDone('REMOVED · the logo for ' + picked); await load(); render(); if (typeof Themes !== 'undefined') Themes.refresh(true);
    })); r4.append(rm); }
    r4.append(mk('label', '', 'PNG, JPEG OR WEBP, UP TO 512 KB. A LIGHT LOGO ON A CLEAR OR DARK BACKGROUND READS BEST.'));
    // where
    const on = mk('div', 'vl-on');
    for (const [k, label] of PLACES) {
      const l = mk('label', 'check'), c = mk('input'); c.type = 'checkbox'; c.checked = !!(v.on && v.on[k]); c.disabled = !v.logo;
      c.addEventListener('change', () => save({ on: { [k]: c.checked } }));
      l.append(c, document.createTextNode(' ' + label)); on.append(l);
    }
    host.append(r1, r2, r3, auto, mk('p', 'th-h', 'LOGO'), r4, mk('p', 'th-h', 'SHOW THE LOGO ON'), on);
    if ((data.venues || []).some(x => x.name === picked)) { const fg = btn('FORGET THIS VENUE\'S LOOK', () => ask(fg, 'Forgets the look for ' + picked + '. Its logo goes too.', async () => {
      const x = await send('POST', '/api/look/venue', { venue: picked, remove: true });
      tell(x.ok ? 'Forgotten.' : 'Not removed: ' + why(x.r, x.j), !x.ok); if (x.ok && typeof glDone === 'function') glDone('FORGOTTEN · the look for ' + picked); await load(); render(); if (typeof Themes !== 'undefined') Themes.refresh(true);
    })); host.append(fg); }
    host.append(say);
  }
  async function open() { try { if (await load()) render(); else if (typeof needUnlock === 'function') needUnlock(); } catch (e) { /* the note stays */ } }
  try {
    host.append(btn('OPEN VENUE LOOK', open));
    const routed = () => { if (/^#help\/venuelook\b/.test(location.hash)) open(); };
    addEventListener('hashchange', routed); routed();
  } catch (e) {}
  return { refuse, placeOf, logoFor, MAX, TYPES, open };
})();
if (typeof module !== 'undefined') module.exports = VenueLook;
