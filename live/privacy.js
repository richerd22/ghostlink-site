'use strict';
/*
 * WHICH NETWORK (DECISIONS #213) on STATUS. Own optional file: without it the dashboard is whole.
 *  - Under READY: one calm line when the box thinks it joined a guest Wi-Fi (status.netPrivacy.guest), with the fix.
 *    GOT IT hides it on this phone for that network. Nothing needs a tap: the box keeps working either way.
 *  - The WHICH NETWORK card (under the lock): what GHOST LINK shows, the owner's PRIVATE and HIDE THE NAME switches,
 *    and SCREENS: house screens / HARD STOP's app showing a code (LET IT IN) and MAKE A SCREEN LINK.
 * Words from the box go in as text, never HTML. Pure words() for the Node test.
 */
const NetPrivacyCard = (() => {
  /** Pure: the lines for status.netPrivacy (null = nothing to show). */
  function words(np) {
    if (!np) return null;
    const out = {
      privateLine: np.private
        ? 'PRIVATE: ON · only the crew opens the dashboard and screens (crew code or password; a phone stays in until 10:00).'
        : 'PRIVATE: OFF · anyone on this Wi-Fi can watch. Changes always need the crew code or the password.',
      privateButton: np.private ? 'TURN PRIVATE OFF' : 'TURN PRIVATE ON',
      hideLine: '',
      hideButton: np.hideName ? 'SHOW THE NAME AGAIN' : 'HIDE THE NAME',
      notice: null,
    };
    switch (np.hideState) {
      case 'on': out.hideLine = 'HIDE THE NAME: ON · the box doesn’t announce ghostlink.local or its Bluetooth beacon on the Wi-Fi. Phones open it by its address (OPEN ON A PHONE, above).'; break;
      case 'waiting': out.hideLine = 'HIDE THE NAME: ON (saved) · the name is still announced until a small system step is installed on this box. Ask support.'; break;
      case 'failed': out.hideLine = 'HIDE THE NAME: the box couldn’t switch its name off just now; it may still be announced. It tries again at the next restart.'; break;
      default: out.hideLine = 'HIDE THE NAME: OFF · phones can find it as ghostlink.local, and HARD STOP’s app by Bluetooth.';
    }
    const g = np.guest;
    if (g && g.say) out.notice = { key: (g.ssid || '') + '|' + (g.codes || []).join(','), say: g.say, fix: g.fix || '' };
    return out;
  }
  if (typeof document === 'undefined') return { words };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const css = document.createElement('style');
  css.textContent = `
    .net-notice { margin: 6px 0 10px; border: 1px solid var(--warn, #ffb000); padding: 10px 12px; display: grid; gap: 6px; font-size: 14px; }
    .net-notice[hidden] { display: none; }
    .net-notice b { color: var(--warn, #ffb000); letter-spacing: .06em; }
    .net-notice .row { display: flex; flex-wrap: wrap; gap: 8px; }
    .net-box { display: grid; gap: 10px; margin: 6px 0 14px; font-size: 14px; }
    .net-box .lead { color: var(--fg, #fff); }
    .net-box .line { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
    .net-box .line span { flex: 1 1 18em; min-width: 0; color: var(--grey, #9a9a9a); }
    .net-box button, .net-notice button { font: inherit; font-size: 12px; letter-spacing: .06em; min-height: 40px; padding: 4px 12px; background: transparent; color: var(--fg, #fff); border: 1px solid var(--fg, #fff); cursor: pointer; }
    .net-box .wait { border-top: 1px solid var(--dim, #333); padding-top: 8px; display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
    .net-box .wait b { font-size: 18px; letter-spacing: .08em; }
    .net-box .made { border: 1px solid var(--dim, #333); padding: 10px; display: grid; gap: 8px; }
    .net-box .made img { width: 160px; height: 160px; background: #fff; }
    .net-box .made code { overflow-wrap: anywhere; font-size: 12px; }
    .net-box small { color: var(--warn, #ffb000); }`;
  document.head.appendChild(css);

  const notice = el('div', 'net-notice'); notice.id = 'netNotice'; notice.hidden = true; notice.setAttribute('role', 'status');
  const ready = document.getElementById('ready');
  if (ready) ready.after(notice);
  const box = document.getElementById('netBox');
  if (box) box.classList.add('net-box');

  const seen = () => { try { return localStorage.getItem('gl-net-seen') || ''; } catch (e) { return ''; } };
  let msg = '', waiting = [], made = null, sig = '';
  const isOwner = () => typeof unlocked !== 'undefined' && unlocked && document.getElementById('pwChangeBtn') && !document.getElementById('pwChangeBtn').hidden;

  async function send(path, body) {
    if (typeof unlocked !== 'undefined' && !unlocked) { if (typeof needUnlock === 'function') needUnlock(); return null; }
    try {
      const r = await post(path, body);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { msg = r.status === 403 ? 'Only the owner can change that (the password, not the crew code).' : (j.error || 'Didn’t go through.'); return null; }
      msg = '';
      return j;
    } catch (e) { msg = 'No answer from the box.'; return null; } finally { sig = ''; render(); }
  }
  async function loadWaiting() {
    if (!box || !isOwner() || (typeof curView === 'function' && curView() !== 'status')) return;
    try {
      const j = await (await fetch('/api/privacy')).json();
      const w = Array.isArray(j.waiting) ? j.waiting : [];
      if (JSON.stringify(w) !== JSON.stringify(waiting)) { waiting = w; sig = ''; render(); }
    } catch (e) { /* next time */ }
  }

  function render() {
    const np = typeof S !== 'undefined' && S.status && !S.demo ? S.status.netPrivacy : null;
    const w = words(np);
    // the notice under READY
    if (w && w.notice && seen() !== w.notice.key) {
      const k = w.notice.key;
      if (notice.dataset.k !== k) {
        notice.dataset.k = k;
        const ok = el('button', null, 'GOT IT'); ok.type = 'button';
        ok.addEventListener('click', () => { try { localStorage.setItem('gl-net-seen', k); } catch (e) {} notice.hidden = true; });
        const more = el('button', null, 'WHICH NETWORK'); more.type = 'button';
        more.addEventListener('click', () => { const h = document.querySelector('[data-k="which-network"]'); if (h) h.scrollIntoView({ block: 'start' }); });
        const row = el('div', 'row'); row.append(ok, more);
        notice.replaceChildren(el('b', null, 'WHICH NETWORK'), el('span', null, w.notice.say), el('span', null, w.notice.fix), row);
      }
      notice.hidden = false;
    } else notice.hidden = true;
    if (!box) return;
    if (!w) { box.replaceChildren(el('div', 'line', 'WHICH NETWORK shows here on the box’s own Wi-Fi.')); return; }
    const s = JSON.stringify([w, waiting, made && made.url, msg, isOwner()]);
    if (s === sig) return;
    sig = s;
    const parts = [el('div', 'lead', 'GHOST LINK belongs on the staff or production network, never the guest Wi-Fi. It shows the night’s track data, set times and crew calls; it never sends files off a USB.')];
    const line = (text, button, fn) => {
      const d = el('div', 'line'); d.append(el('span', null, text));
      if (button) { const b = el('button', null, button); b.type = 'button'; b.addEventListener('click', () => fn(b)); d.append(b); }
      return d;
    };
    // #233: both change what every phone can see: SURE? TAP AGAIN first, then said across the top
    const sure = (b, words, go) => typeof glSure === 'function' ? glSure(b, words, go) : go();
    const done = t => j => { if (j && typeof glDone === 'function') glDone(t); };
    parts.push(line(w.privateLine, w.privateButton, b => sure(b, np.private ? 'PRIVATE off: anyone on this Wi-Fi can watch again (changes still need the code or password).' : 'PRIVATE on: only the crew (crew code or password) and screens you let in can open GHOST LINK. Pages already open without them close.',
      () => send('/api/privacy', { private: !np.private }).then(done(np.private ? 'PRIVATE IS OFF · anyone on this Wi-Fi can watch' : 'PRIVATE IS ON · only the crew and screens you let in')))));
    parts.push(line(w.hideLine, w.hideButton, b => sure(b, np.hideName ? 'The box announces ghostlink.local and its Bluetooth beacon again.' : 'The box stops announcing ghostlink.local and its Bluetooth beacon. Phones open it by its address.',
      () => send('/api/privacy', { hideName: !np.hideName }).then(done(np.hideName ? 'THE NAME SHOWS AGAIN · ghostlink.local works' : 'THE NAME IS HIDDEN · open it by its address')))));
    // SCREENS: the owner lets a house screen / HARD STOP's app in; the codes are on the screens themselves
    for (const p of waiting) {
      const d = el('div', 'wait');
      d.append(el('span', null, p.what + ' is showing'), el('b', null, p.code));
      const yes = el('button', null, 'LET IT IN'); yes.type = 'button';
      yes.addEventListener('click', () => send('/api/privacy/approve', { code: p.code }).then(j => { if (j) { waiting = waiting.filter(x => x.code !== p.code); sig = ''; render(); } }));
      const no = el('button', null, 'NO'); no.type = 'button';
      no.addEventListener('click', () => send('/api/privacy/deny', { code: p.code }).then(() => { waiting = waiting.filter(x => x.code !== p.code); sig = ''; render(); }));
      d.append(yes, no);
      parts.push(d);
    }
    parts.push(line(np.private
      ? 'SCREENS: a house screen or HARD STOP’s app shows a code; LET IT IN here (check the code matches). It stays in for a year; REVOKE under SHARE LINKS.'
      : 'SCREENS: for PRIVATE nights. A house screen gets in once and stays in for a year.', 'MAKE A SCREEN LINK', async () => {
      const j = await send('/api/privacy/screen', { label: 'Screen' });
      if (j && j.url) { made = j; sig = ''; render(); }
    }));
    if (made) {
      const m = el('div', 'made');
      m.append(el('span', null, 'Open this on the screen (it opens the TV page). It works on this Wi-Fi only.'));
      const img = document.createElement('img'); img.alt = 'QR for the screen link'; img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(made.qr || '');
      const code = el('code', null, made.url);
      const copy = el('button', null, 'COPY'); copy.type = 'button';
      copy.addEventListener('click', () => { try { navigator.clipboard.writeText(made.url); copy.textContent = 'COPIED'; } catch (e) { /* select it by hand */ } });
      const done = el('button', null, 'DONE'); done.type = 'button'; done.addEventListener('click', () => { made = null; sig = ''; render(); });
      m.append(img, code, el('div', 'line'));
      m.lastChild.append(copy, done);
      parts.push(m);
    }
    if (msg) parts.push(el('small', null, msg));
    box.replaceChildren(...parts);
  }
  setInterval(render, 2000);
  setInterval(loadWaiting, 4000);
  return { words, render };
})();
if (typeof module !== 'undefined') module.exports = NetPrivacyCard;
