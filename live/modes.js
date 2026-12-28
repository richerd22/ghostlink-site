'use strict';
/*
 * MODES + HIDE WHAT I DON'T USE (DECISIONS #234). "WHAT'S TONIGHT?": four tiles the box suggests from what it sees
 * (MORE for the rest); tap one, read what changes, GO, "DONE - LAPTOP NIGHT is on", one tap BACK. Built on NIGHT
 * PRESETS (the same list, APPLY and UNDO underneath). HIDE WHAT I DON'T USE: a family switched off is gone from STATUS,
 * GO TO, NOW, the SCREENS buttons, HELP's links and ALL SETTINGS on every phone of this box; its settings are kept.
 * Never safety (the box refuses). The box offers, never nags: once per family after 30 unused nights, and the
 * "mostly for" pick once on an upgraded box, both on PLAYED under the MORNING AFTER card and on STATUS.
 * Where: STATUS → WHAT'S TONIGHT? (owner), a TONIGHT line on NOW, ?modes=1 opens the picker (the corner window), the
 * first run's MOSTLY FOR step (firstrun.js asks Modes.pickInto). Own file: if it throws, the rest carries on.
 */
const Modes = (() => {
  /** The CSS that hides the hidden families on the dashboard. fams: GET /api/modes families; hidden: [ids]. */
  function hideCss(fams, hidden) {
    const off = new Set(hidden || []), sel = [];
    const BLOCK = { crewcall: '.md-crew', rec: '.n-rec-cell', showctl: '.cell:has(.n-sc)', hslink: '.cell:has(.n-hs)' };
    (fams || []).forEach(f => {
      if (!off.has(f.id) || f.kind !== 'switch') return;
      const m = f.map || {};
      (m.sections || []).forEach(k => sel.push('#go-' + k, '#status > h2[data-k="' + k + '"]'));
      (m.blocks || []).forEach(b => { if (BLOCK[b]) sel.push('#now ' + BLOCK[b]); });
      (m.screens || []).forEach(p => sel.push('main a.btn[href^="' + p + '"]'));
      (m.help || []).forEach(h => sel.push('#help dd:has(a[href$="/' + h + '"])', '#help dt:has(+ dd a[href$="/' + h + '"])'));
    });
    return sel.length ? sel.join(',\n') + ' { display: none !important; }' : '';
  }
  /** The family an ALL SETTINGS key is in (the switchboard's own rule: "lights." = under it, else exact). */
  function familyOfKey(fams, key) {
    for (const f of fams || []) {
      if (f.kind !== 'switch') continue;
      for (const p of (f.map && f.map.settings) || []) if (p.endsWith('.') ? String(key).startsWith(p) : key === p) return f.id;
    }
    return null;
  }
  /** #248 every family a key is in (a CROSSOVER key, player.xLine, is THE PLAYER's and BAR's): hidden if any is. */
  function familiesOfKey(fams, key) {
    const out = [];
    for (const f of fams || []) {
      if (f.kind !== 'switch') continue;
      for (const p of (f.map && f.map.settings) || []) if (p.endsWith('.') ? String(key).startsWith(p) : key === p) { out.push(f.id); break; }
    }
    return out;
  }
  /** STATUS sections of the hidden families (GO TO's fixed entries to #status/<k> drop them). */
  function hiddenSections(fams, hidden) {
    const off = new Set(hidden || []), s = new Set();
    (fams || []).forEach(f => { if (off.has(f.id) && f.kind === 'switch') ((f.map && f.map.sections) || []).forEach(k => s.add(k)); });
    return s;
  }
  /** A GO TO entry [label, target, words] stays unless it goes to a hidden STATUS section. */
  const gotoKeep = (e, secs) => { const m = /^status\/([\w-]+)/.exec(e[1] || ''); return !(m && secs.has(m[1])); };
  /** A plan line in words: "LIGHTS MODE: PULSE → CALM" (the real arrow). */
  const lineWords = l => l.name + ': ' + (l.from == null ? '' : l.from + ' → ') + l.to + (l.blocked ? ' (' + l.blocked + ')' : '');

  const pure = { hideCss, familyOfKey, familiesOfKey, hiddenSections, gotoKeep, lineWords };
  if (typeof document === 'undefined') return pure;

  // ================= on the page =================
  const $id = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
  const say = (j, r) => (j && j.error) || (typeof glWhy === 'function' ? glWhy(r && r.status, j) : 'Didn\'t work.');
  let data = null, sheet = null, view = 'tiles', preview = null, done = null, msg = '', showMore = false;
  const style = el('style');
  const look = el('style');
  look.textContent = `
    .md-sheet .md-box { max-width: 560px; }
    .md-tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 10px 0; }
    .md-tile { text-align: left; padding: 10px; border: 1px solid var(--dim); background: none; color: var(--fg); font: inherit; cursor: pointer; display: grid; gap: 3px; }
    .md-tile b { font-size: 16px; letter-spacing: .04em; }
    .md-tile small { color: var(--dim); }
    .md-tile em { font-style: normal; font-size: 12px; color: var(--fg); }
    .md-tile.on { border-color: var(--fg); }
    .md-tile.on b::after { content: ' · ON NOW'; font-size: 11px; color: var(--dim); }
    .md-lines { list-style: none; padding: 0; margin: 8px 0; display: grid; gap: 4px; }
    .md-lines li { overflow-wrap: anywhere; }
    .md-done { font-size: 22px; font-weight: 600; letter-spacing: .03em; margin: 8px 0; }
    .md-fam { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: center; padding: 6px 0; border-top: 1px solid var(--line, #222); }
    .md-fam small { color: var(--dim); grid-column: 1; }
    .md-fam button { grid-row: 1 / span 2; grid-column: 2; min-width: 88px; }
    .md-fam .md-always { grid-row: 1 / span 2; grid-column: 2; color: var(--dim); font-size: 12px; }
    .md-fam.off b { color: var(--dim); text-decoration: line-through; }
    .md-now { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 6px 0; font-size: 13px; }
    .md-now b { letter-spacing: .04em; }
    .md-offer { border: 1px solid var(--dim); padding: 8px 10px; margin: 8px 0; font-size: 13px; display: grid; gap: 6px; }
    .md-chip { font: inherit; font-size: 12px; padding: 4px 8px; border: 1px solid var(--dim); background: none; color: var(--fg); cursor: pointer; }
    .md-msg { color: var(--warn); }
    @media (max-width: 420px) { .md-tiles { grid-template-columns: 1fr; } }
    @media (max-height: 340px) { .md-tile small, .md-sheet .fr-lead, .md-sheet .fr-step { display: none; } .md-tiles { gap: 4px; margin: 4px 0; } .md-tile { padding: 5px 8px; } .md-sheet .fr-h { margin: 0; font-size: 16px; } }`;
  document.head.append(look, style);

  async function load() {
    try {
      const r = await fetch('/api/modes', { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      if (!j || !Array.isArray(j.tiles)) return; // the website's demo answers {}
      data = j;
    } catch (e) { return; }
    hide();
    drawStatus();
    drawNow();
    drawMorning();
    if (sheet) draw();
  }
  async function send(path, body) {
    const r = typeof post === 'function' ? await post(path, body || {}) : await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, j };
  }

  // ---------- HIDE WHAT I DON'T USE on this page ----------
  let gotoAll = null;
  function hide() {
    const css = hideCss(data.families, data.hidden);
    if (style.textContent !== css) style.textContent = css;
    const secs = hiddenSections(data.families, data.hidden);
    document.querySelectorAll('.fam-off').forEach(d => d.classList.remove('fam-off'));
    secs.forEach(k => { const d = $id('go-' + k); if (d) d.classList.add('fam-off'); });
    try { // GO TO: its fixed entries, and the page index skips what's hidden
      if (typeof GOTO !== 'undefined' && Array.isArray(GOTO)) {
        if (!gotoAll) gotoAll = GOTO.slice();
        const keep = gotoAll.filter(e => gotoKeep(e, secs));
        GOTO.length = 0; keep.forEach(e => GOTO.push(e));
      }
    } catch (e) { /* GO TO as it was */ }
    try { if (typeof Calm !== 'undefined' && Calm.setHideKey) Calm.setHideKey(k => familiesOfKey(data.families, k).some(f => data.hidden.includes(f))); } catch (e) {}
    try { if (typeof Calm !== 'undefined' && Calm.refreshMore) Calm.refreshMore(); } catch (e) {}
  }
  try { // GO TO's page index never lists a control in a hidden family
    if (typeof goIndex === 'function') {
      const orig = goIndex;
      goIndex = function () { orig.apply(this, arguments); try { goAuto = goAuto.filter(x => !x.el.closest('.fam-off')); } catch (e) {} };
    }
    if (typeof GOTO !== 'undefined') GOTO.push(["WHAT'S TONIGHT? · modes, one tap", 'status/modes', 'mode modes tonight karaoke stream laptop practice lights show hide features what kind of night posters qr']);
  } catch (e) {}

  // ---------- STATUS → WHAT'S TONIGHT? ----------
  function nowName() { return data && data.now ? data.now.name : 'CLUB NIGHT'; }
  function drawStatus() {
    const host = $id('modesBox');
    if (!host || !data) return;
    host.textContent = '';
    const line = el('div', 'md-now');
    line.append(el('span', null, 'TONIGHT:'), el('b', null, nowName()));
    if (!data.now) line.append(el('small', null, '(as it came)'));
    host.append(line);
    if (!data.owner) { host.append(el('div', 'note', 'The owner picks what tonight is. Unlock with the owner password to change it.')); return; }
    offersInto(host);
    const b = el('div', 'buttons');
    b.append(btn("WHAT'S TONIGHT?", null, () => open('tiles')), btn("HIDE WHAT I DON'T USE", null, () => open('families')), btn('QR POSTERS', null, () => open('posters')),
      btn('MOSTLY FOR' + (data.use ? ': ' + data.use.name : '…'), null, () => open('uses')));
    host.append(b);
    if (data.hidden.length) host.append(el('div', 'note', 'Hidden on this box: ' + data.families.filter(f => data.hidden.includes(f.id)).map(f => f.name).join(' · ') + '. Their settings are kept.'));
  }
  function drawNow() {
    const now = $id('now');
    if (!now || !data) return;
    let c = $id('modesNow');
    if (!data.owner) { if (c) c.remove(); return; }
    if (!c) { c = el('div', 'md-now'); c.id = 'modesNow'; const roles = $id('roles'); if (roles) roles.before(c); else now.prepend(c); }
    c.textContent = '';
    c.append(el('span', null, 'TONIGHT:'), el('b', null, nowName()), btn('CHANGE', 'md-chip', () => open('tiles')));
  }
  function offersInto(host) {
    if (!data || !data.owner) return;
    if (data.pick === 'offer') {
      const o = el('div', 'md-offer');
      o.append(el('span', null, 'New: tell the box what it is mostly for, and it hides what you never use. Nothing is hidden until you pick.'));
      const r = el('div', 'buttons');
      r.append(btn('PICK', null, () => open('uses')), btn('NOT NOW', 'ghostbtn', async () => { await send('/api/modes/use', { later: true }); load(); }));
      o.append(r); host.append(o);
    }
    (data.offers || []).forEach(x => {
      const o = el('div', 'md-offer');
      o.append(el('span', null, x.line));
      const r = el('div', 'buttons');
      r.append(btn('HIDE IT', null, async () => { const a = await send('/api/modes/offer', { family: x.family, answer: 'hide' }); msg = a.ok ? a.j.text : say(a.j, a); load(); }),
        btn('KEEP', 'ghostbtn', async () => { await send('/api/modes/offer', { family: x.family, answer: 'keep' }); load(); }));
      o.append(r); host.append(o);
    });
  }
  // PLAYED, under the MORNING AFTER card: the same offers, once each.
  function drawMorning() {
    const m = $id('morningAfter');
    if (!m) return;
    let h = $id('modesMorning');
    if (!h) { h = el('div'); h.id = 'modesMorning'; m.after(h); }
    h.textContent = '';
    offersInto(h);
  }

  // ---------- the sheet ----------
  function open(v) {
    if (!data) return;
    view = v || 'tiles'; preview = null; done = null; msg = ''; showMore = false;
    if (!sheet) {
      sheet = el('div', 'share firstrun md-sheet');
      sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
      document.body.append(sheet);
    }
    draw();
  }
  function close() { if (sheet) sheet.remove(); sheet = null; }
  function frame(title, lead) {
    sheet.textContent = '';
    const box = el('div', 'share-box fr-box md-box');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', title);
    box.append(el('small', 'fr-step', 'GHOST LINK · TONIGHT: ' + nowName()), el('h2', 'fr-h', title));
    if (lead) box.append(el('p', 'fr-lead', lead));
    sheet.append(box);
    return box;
  }
  function foot(box, ...b) { if (msg) box.append(el('p', 'md-msg', msg)); const r = el('div', 'fr-row'); b.filter(Boolean).forEach(x => r.append(x)); box.append(r); }
  function tile(t) {
    const b = btn('', 'md-tile' + (t.on ? ' on' : ''), () => look1(t.id));
    b.append(el('b', null, t.name), el('small', null, t.line));
    if (t.why) b.append(el('em', null, t.why));
    return b;
  }
  function draw() {
    if (!sheet) return;
    if (view === 'families') return families();
    if (view === 'posters') return posters();
    if (view === 'uses') return uses();
    if (done) return doneView();
    if (preview) return previewView();
    const box = frame("WHAT'S TONIGHT?", data.owner ? 'One tap sets the box up for it. You see what changes first.' : 'The owner picks this (owner password).');
    const g = el('div', 'md-tiles');
    data.tiles.forEach(t => g.append(tile(t)));
    box.append(g);
    if (data.more.length) {
      if (showMore) { const m = el('div', 'md-tiles'); data.more.forEach(t => m.append(tile(t))); box.append(m); }
      else box.append(btn('MORE (' + data.more.length + ')', 'md-chip', () => { showMore = true; draw(); }));
    }
    if (data.undo) box.append(el('p', 'fr-lead', data.undo.mode + ' went on a moment ago. BACK puts it as it was.'));
    foot(box, btn('CLOSE', 'ghostbtn', close), data.undo ? btn('BACK', 'ghostbtn', back) : null, btn("HIDE WHAT I DON'T USE", 'ghostbtn', () => { view = 'families'; draw(); }));
  }
  async function look1(id) {
    msg = '';
    const r = await send('/api/modes/preview', { mode: id });
    if (!r.ok) { msg = say(r.j, r); return draw(); }
    preview = r.j; draw();
  }
  function previewView() {
    const p = preview;
    const box = frame(p.mode.name, p.mode.line);
    const changes = p.lines.filter(l => !l.blocked);
    if (!changes.length && !p.extras.length) box.append(el('p', 'fr-lead', p.on ? 'It is on already and set like this.' : 'Nothing needs changing: tap GO and it is on.'));
    else {
      box.append(el('small', null, 'WHAT CHANGES'));
      const ul = el('ul', 'md-lines');
      changes.forEach(l => ul.append(el('li', null, lineWords({ name: l.name, from: l.from, to: l.to }))));
      p.extras.forEach(x => ul.append(el('li', null, '+ ' + x)));
      box.append(ul);
    }
    const kept = p.lines.filter(l => l.blocked);
    if (kept.length) { const ul = el('ul', 'md-lines'); kept.forEach(l => ul.append(el('li', 'note', l.name + ': ' + l.blocked))); box.append(el('small', null, 'STAYS AS IT IS'), ul); }
    box.append(el('p', 'fr-lead', 'BACK for 10 minutes after, one tap.'));
    foot(box, btn('CANCEL', 'ghostbtn', () => { preview = null; draw(); }), btn('GO', 'fr-main', go));
  }
  async function go() {
    const r = await send('/api/modes/apply', { token: preview.token });
    if (r.status === 409 && r.j.again) return look1(preview.mode.id);
    if (!r.ok) { msg = say(r.j, r); return draw(); }
    done = Object.assign({}, r.j, { next: preview.next, posters: preview.posters }); preview = null;
    await load(); draw();
  }
  async function back() {
    const r = await send('/api/modes/back', {});
    if (!r.ok) { msg = say(r.j, r); return draw(); }
    done = Object.assign({}, r.j, { next: [], posters: [], backed: true });
    await load(); draw();
  }
  function doneView() {
    const box = frame("WHAT'S TONIGHT?", null);
    box.append(el('div', 'md-done', done.done));
    if (done.failed && done.failed.length) box.append(el('p', 'md-msg', "Didn't take: " + done.failed.join('; ')));
    else if (!done.lines.length && !(done.extras || []).length) box.append(el('p', 'fr-lead', 'Nothing needed changing.'));
    else box.append(el('p', 'fr-lead', done.lines.length + (done.extras || []).length + ' change' + (done.lines.length + (done.extras || []).length === 1 ? '' : 's') + '.'));
    if ((done.next || []).length) {
      box.append(el('small', null, 'NEXT, IF YOU WANT'));
      const r = el('div', 'buttons');
      done.next.forEach(n => { const a = el('a', 'btn', n.label); a.href = '#' + n.go; a.onclick = close; r.append(a); });
      box.append(r);
    }
    if ((done.posters || []).length) posterRows(box, done.posters);
    foot(box, done.backed ? null : btn('BACK', 'ghostbtn', back), btn('DONE', 'fr-main', close));
  }
  function posterRows(box, list) {
    box.append(el('small', null, 'QR POSTERS'));
    list.forEach(p => {
      const r = el('div', 'md-fam');
      const t = el('b', null, p.title);
      r.append(t, el('small', null, p.why || p.line));
      const links = el('div', 'buttons');
      [['A4', ''], ['PHONE', '&size=phone'], ['TV', '&size=tv']].forEach(([w, q]) => { const a = el('a', 'md-chip', w); a.href = '/api/modes/poster?id=' + encodeURIComponent(p.id) + q; a.target = '_blank'; a.rel = 'noopener'; links.append(a); });
      r.append(links);
      box.append(r);
    });
  }
  function posters() {
    const box = frame('QR POSTERS', 'Print one (A4) or show it on a phone or TV. The code opens the page on this Wi-Fi.');
    posterRows(box, data.posters);
    foot(box, btn('BACK', 'ghostbtn', () => { view = 'tiles'; draw(); }), btn('CLOSE', 'fr-main', close));
  }
  function families() {
    const box = frame("HIDE WHAT I DON'T USE", 'Hidden = gone from every menu, screen, help link and Companion button on this box. Settings are kept; one tap back.');
    box.append(el('p', 'fr-lead', data.never));
    data.families.forEach(f => {
      const r = el('div', 'md-fam' + (f.on ? '' : ' off'));
      r.append(el('b', null, f.name), el('small', null, f.line));
      if (f.kind !== 'switch') r.append(el('span', 'md-always', 'ALWAYS ON'));
      else if (data.owner) r.append(btn(f.on ? 'HIDE' : 'SHOW', f.on ? 'ghostbtn' : null, async () => {
        const a = await send('/api/modes/family', { id: f.id, on: !f.on });
        msg = a.ok ? '' : say(a.j, a);
        await load(); draw();
      }));
      box.append(r);
    });
    foot(box, btn('MOSTLY FOR…', 'ghostbtn', () => { view = 'uses'; draw(); }), btn('DONE', 'fr-main', close));
  }
  // ---------- "What is this box mostly for?" (here, and inside the first run) ----------
  function usesInto(box, after) {
    (data.uses || []).forEach(u => {
      const b = btn('', 'md-tile' + (data.use && data.use.id === u.id ? ' on' : ''), async () => {
        const a = await send('/api/modes/use', { use: u.id });
        if (!a.ok) { msg = say(a.j, a); return; }
        await load();
        after(a.j);
      });
      b.append(el('b', null, u.name), el('small', null, u.line), el('em', null, u.hides.length ? 'Hides ' + u.hides.join(', ') : 'Hides nothing'));
      box.append(b);
    });
  }
  function uses() {
    const box = frame('WHAT IS THIS BOX MOSTLY FOR?', 'It hides what that kind of box never uses. Change it any time; nothing turns on or off.');
    const g = el('div', 'md-tiles'); box.append(g);
    usesInto(g, j => {
      view = 'tiles';
      msg = '';
      if (j.mode) look1(j.mode.id); else draw();
    });
    foot(box, btn('NOT NOW', 'ghostbtn', async () => { await send('/api/modes/use', { later: true }); await load(); view = 'tiles'; draw(); }));
  }
  /** FIRST RUN's step: the uses as tiles in the walk's box; next() when picked. */
  async function pickInto(box, next) {
    if (!data) await load();
    if (!data) { next(); return; }
    const g = el('div', 'md-tiles'); box.append(g);
    usesInto(g, () => next());
  }

  load();
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  if (/[?&]modes=1\b/.test(location.search)) { const t = setInterval(() => { if (data) { clearInterval(t); open(data.owner ? 'tiles' : 'tiles'); } }, 200); setTimeout(() => clearInterval(t), 10000); }
  // #311 GO MENU's SHOW EVERYTHING: the GO TO lines HIDE WHAT I DON'T USE took out (still on the box, marked HIDDEN there)
  const gotoHidden = () => (gotoAll && typeof GOTO !== 'undefined' ? gotoAll.filter(e => !GOTO.includes(e)) : []);
  return Object.assign({ open, load, pickInto, gotoHidden, data: () => data }, pure);
})();
if (typeof module !== 'undefined') module.exports = Modes;
