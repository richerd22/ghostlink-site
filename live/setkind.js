'use strict';
/*
 * WHAT KIND OF SET (DECISIONS #197; core/SetKind.java). Laptop, vinyl and controller sets put nothing on the DJ link;
 * that is a kind of set, not a fault. This file:
 *   - THE CHIP on NOW (and in the DECKS bar's night line, roles.js): LAPTOP SET / VINYL SET / BY EAR, only when the
 *     set isn't plain decks. CHANGE beside it (crew code or owner).
 *   - ONE SOFT QUESTION, an ask in THE LINE RULE (lines.js 'setkind'): while the box hears music with no deck out loud
 *     and nothing is marked, "MUSIC, NO DECKS · WHAT KIND OF SET?" with LAPTOP / VINYL / CONTROLLER / NOT NOW. Only on a
 *     phone that can answer (unlocked); NOT NOW quiets it until the next DJ (for every phone: the box keeps it).
 *   - THIS SET on NOW's bottom for an unlocked phone on a decks night (DECKS + LAPTOP for a mixed set), quiet.
 * The box never marks by itself; a mark ends at the next DJ or when the decks are back (laptop / vinyl / controller).
 * Optional: without this file nothing changes. Text nodes only.
 */
const SetKindUi = (() => {
  const KINDS = [['laptop', 'LAPTOP'], ['vinyl', 'VINYL / DVS'], ['controller', 'CONTROLLER'], ['mixed', 'DECKS + LAPTOP']];
  /** The chip's words for a /api/status setKind, or '' (plain decks: nothing to say). Pure. */
  function chip(sk) {
    if (!sk || !sk.kind || sk.kind === 'decks') return '';
    if (sk.kind === 'offdecks') return (sk.words || 'OFF THE DECKS') + ' · ' + (sk.note || 'the decks are quiet'); // a club Dec 12
    return (sk.words || sk.kind.toUpperCase()) + (sk.marked ? '' : ' · no decks on the link');
  }
  if (typeof document === 'undefined') return { chip, KINDS };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const st = document.createElement('style');
  st.textContent = `
    .sk-chip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 0 0 10px; color: var(--grey, #9a9a9a); font-size: 13px; letter-spacing: .08em; }
    .sk-chip[hidden], .sk-ask[hidden], .sk-pick[hidden], .sk-this[hidden] { display: none; }
    .sk-chip b { color: var(--fg, #fff); border: 1px solid var(--fg, #fff); padding: 3px 8px; letter-spacing: .1em; font-weight: 600; }
    .sk-chip button, .sk-ask button, .sk-pick button, .sk-this button { font: inherit; font-size: 12px; letter-spacing: .08em; min-height: 40px; padding: 4px 12px; background: transparent; color: var(--fg, #fff); border: 1px solid var(--line, #444); cursor: pointer; position: relative; }
    .sk-pick { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 10px; }
    .sk-pick button.on { background: var(--fg, #fff); color: var(--bg, #000); }
    .sk-ask { margin: 8px 10px 0; padding: 4px 10px; font-size: .85em; border: 1px solid var(--line, #444); display: flex; gap: 6px 8px; align-items: center; flex-wrap: wrap; }
    .sk-ask span { flex: 1 1 14em; min-width: 0; color: var(--grey, #9a9a9a); }
    .sk-this { margin: 14px 0 0; color: var(--grey, #9a9a9a); font-size: 12px; letter-spacing: .08em; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
    @media (max-height: 480px) { .sk-chip { margin: 0 0 4px; font-size: 11px; } .sk-chip button, .sk-ask button { min-height: 32px; padding: 2px 8px; } .sk-ask { margin: 4px 6px 0; } }
  `;
  document.head.append(st);

  let busy = false;
  async function send(kind) {
    if (busy) return;
    busy = true;
    try {
      const r = await fetch('/api/setkind', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind }) });
      if (r.status === 401 || r.status === 403) { if (typeof needUnlock === 'function') needUnlock(); return; }
      const j = await r.json().catch(() => ({}));
      if (j.setKind && typeof S !== 'undefined' && S.status) S.status.setKind = j.setKind;
      pick.hidden = true;
      draw();
    } catch (e) { /* the next status says how it is */ } finally { busy = false; }
  }

  // NOW: the chip (top), the picker, THIS SET (bottom, unlocked)
  const now = $('now'), body = $('nowBody');
  const chipEl = el('div', 'sk-chip'); chipEl.id = 'setKindNow'; chipEl.hidden = true; chipEl.setAttribute('aria-live', 'polite');
  const chipB = el('b'), chipS = el('span'), chipBtn = el('button', null, 'CHANGE'); chipBtn.type = 'button';
  chipEl.append(chipB, chipS, chipBtn);
  const pick = el('div', 'sk-pick'); pick.hidden = true;
  KINDS.concat([['decks', 'DECKS'], ['close', 'CLOSE']]).forEach(([k, label]) => {
    const b = el('button', null, label); b.type = 'button'; b.dataset.k = k;
    b.addEventListener('click', () => { if (k === 'close') { pick.hidden = true; return; } send(k); });
    pick.append(b);
  });
  const thisEl = el('div', 'sk-this local-only'); thisEl.hidden = true;
  const thisBtn = el('button', null, 'THIS SET: DECKS · CHANGE'); thisBtn.type = 'button';
  thisBtn.title = 'Laptop, vinyl or a controller tonight? Mark it: no decks then reads as normal';
  thisEl.append(thisBtn);
  if (body) { body.before(chipEl); body.before(pick); }
  const nn = $('nnBox');
  if (nn) nn.before(thisEl); else if (now) now.append(thisEl);
  const togglePick = () => { pick.hidden = !pick.hidden; if (!pick.hidden) pick.scrollIntoView({ block: 'nearest' }); };
  chipBtn.addEventListener('click', togglePick);
  thisBtn.addEventListener('click', () => { if (body) { pick.hidden = false; pick.scrollIntoView({ block: 'nearest' }); } });

  // THE SOFT QUESTION (THE LINE RULE 'setkind', an ask: never two questions at once)
  const ask = el('div', 'sk-ask'); ask.id = 'setKindAsk'; ask.hidden = true; ask.setAttribute('role', 'status');
  const askT = el('span', null, 'MUSIC, NO DECKS ON THE LINK · WHAT KIND OF SET? (nothing is wrong)');
  ask.append(askT);
  [['laptop', 'LAPTOP'], ['vinyl', 'VINYL'], ['controller', 'CONTROLLER'], ['notnow', 'NOT NOW']].forEach(([k, label]) => {
    const b = el('button', null, label); b.type = 'button'; b.addEventListener('click', () => send(k)); ask.append(b);
  });
  const eon = $('eonReady');
  if (eon) eon.before(ask); else document.body.prepend(ask);

  let sig = '';
  function draw() {
    const s = typeof S !== 'undefined' ? S.status : null, sk = s && s.setKind;
    const can = typeof unlocked !== 'undefined' && unlocked && !document.body.classList.contains('remote');
    const words = chip(sk);
    const k = JSON.stringify([words, sk && sk.kind, sk && sk.ask, can, sk && sk.by, sk && sk.computer]);
    if (k === sig) return;
    sig = k;
    chipEl.hidden = !words;
    if (words) {
      chipB.textContent = sk.words || '';
      chipS.textContent = sk.marked ? (sk.by ? 'marked by ' + sk.by : 'marked') + ' · ends at the next DJ' : 'no decks on the link: normal for this set';
      chipBtn.hidden = !can;
    }
    ask.hidden = !(sk && sk.ask && can);
    askT.textContent = 'MUSIC, NO DECKS ON THE LINK' + (sk && sk.computer ? ' (a rekordbox computer is)' : '') + ' · WHAT KIND OF SET? (nothing is wrong)';
    thisEl.hidden = !(can && sk && sk.kind === 'decks');
    pick.querySelectorAll('button').forEach(b => b.classList.toggle('on', !!sk && b.dataset.k === sk.kind));
    if (!can) pick.hidden = true;
  }
  setInterval(draw, 1000);
  draw();
  return { chip, KINDS, draw };
})();
if (typeof module !== 'undefined') module.exports = SetKindUi;
