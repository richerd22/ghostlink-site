// FOR LUMA (DECISIONS #226): OSC OUT's 0-1 profile for the Luma lighting app. STATUS → MORE → FOR LUMA.
// Loaded after app.js; uses its globals: $, post(), unlocked, pending, needUnlock(). Built with createElement +
// textContent only (the box's answers are data). Only the owner switches a computer or taps LEARN.
(() => {
  const root = $('luma');
  if (!root) return;
  let S = null, editing = false;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  const head = el('div', 'sc-head');
  const name = el('div', 'sc-name');
  const dot = el('span', 'sc-dot'); const state = el('small', null, 'OFF');
  name.append(dot, 'FOR LUMA', state);
  head.append(name);

  const help = el('div', 'note');
  help.append('Sends what GHOST LINK knows (the drop, sections, the changeover, HOLD) as 0 to 1 controls that Luma can learn. Off until you pick a computer. ');
  const q = el('button', 'q', '?'); q.type = 'button'; q.setAttribute('data-tip', ''); q.setAttribute('aria-label', 'More');
  help.append(q);
  const tip = el('div', 'note tip'); tip.hidden = true;
  tip.textContent = 'In Luma, set its OSC input port; type that computer\'s address and port here and tap FOR LUMA. A FOR LUMA computer gets only '
    + '/ghostlink/luma/... (one number from 0 to 1 each), never the normal OSC. To map one in Luma: start learn there, then tap LEARN on the '
    + 'same row here: the box sends that one alone, 1 then 0, three times. Luma joins the DJ network too: give it a free player number, '
    + 'or turn on GHOST LINK\'s LISTEN ONLY.';

  const rows = el('div', 'lu-targets');
  const addRow = el('div', 'll-uni');
  const addLabel = el('label', null, 'LUMA\'S COMPUTER');
  const add = el('input'); add.autocomplete = 'off'; add.placeholder = '192.168.1.30:8000'; add.setAttribute('aria-label', 'Luma computer address and port');
  add.addEventListener('input', () => { editing = true; });
  addLabel.append(add);
  addRow.append(addLabel, button('ADD', null, e => profile(add.value.trim(), 'luma', e.currentTarget).then(ok => { if (ok) { add.value = ''; editing = false; } })));

  const listHead = el('div', 'lu-listhead');
  const copy = button('COPY THE LIST', 'mini', async () => {
    const txt = (S && S.controls || []).map(c => c.address + '  ' + c.means).join('\n');
    try { await navigator.clipboard.writeText(txt); say('Copied ' + S.controls.length + ' addresses.'); }
    catch (e) { say('Couldn\'t copy here: the list is below.'); }
  });
  listHead.append(el('div', 'lt-sub', 'CONTROLS · ALL 0 TO 1'), copy);
  const list = el('div', 'lu-list');
  const said = el('div', 'note');
  root.append(head, help, tip, rows, addRow, listHead, list, said);

  function say(t, warn) { said.textContent = t; said.classList.toggle('warn', !!warn); }

  async function call(url, body, btn) {
    if (!unlocked) { pending = btn; needUnlock(); return null; }
    const r = await post(url, body);
    if (r.status === 401) return null;
    const j = await r.json().catch(() => ({}));
    if (r.status === 403) { say('Only the owner can change FOR LUMA.', true); return null; }
    if (!r.ok) { say(j.error || 'Not saved.', true); return null; }
    if (j.controls) { S = j; render(); }
    return j;
  }

  async function profile(target, p, btn) {
    const j = await call('/api/osc/profile', { target, profile: p }, btn);
    if (j) say(p === 'luma' ? target + ' gets the Luma controls now.' : target + ' gets the normal OSC again.');
    return !!j;
  }

  function render() {
    if (!S) return;
    const lumas = (S.targets || []).filter(t => t.profile === 'luma');
    state.textContent = lumas.length ? 'ON · ' + lumas.map(t => t.target).join(', ') : 'OFF';
    dot.classList.toggle('live', lumas.length > 0);
    rows.replaceChildren(...(S.targets || []).map(t => {
      const r = el('div', 'll-row lu-target');
      const seg = el('span', 'lu-seg');
      const std = button('STANDARD', 'mini' + (t.profile !== 'luma' ? ' on' : ''), e => profile(t.target, 'standard', e.currentTarget));
      const lu = button('FOR LUMA', 'mini' + (t.profile === 'luma' ? ' on' : ''), e => profile(t.target, 'luma', e.currentTarget));
      std.setAttribute('aria-pressed', t.profile !== 'luma'); lu.setAttribute('aria-pressed', t.profile === 'luma');
      seg.append(std, lu);
      r.append(el('span', null, t.target), seg);
      return r;
    }));
    const live = lumas.length > 0;
    list.replaceChildren(...(S.controls || []).map(c => {
      const r = el('div', 'lu-row');
      const v = typeof c.value === 'number' ? c.value : null;
      const meter = el('span', 'lu-meter'); const fill = el('span', null); fill.style.width = (v == null ? 0 : Math.round(v * 100)) + '%'; meter.append(fill);
      const txt = el('span', 'lu-txt');
      txt.append(el('span', 'lu-addr', '/' + c.address.slice(1).replace(/\//g, '/\u200b')), el('small', null, c.means)); // breaks after a slash only
      const learn = button(S.learning === c.key ? 'SENDING' : 'LEARN', 'mini' + (S.learning === c.key ? ' on' : ''), e => {
        call('/api/osc/luma/learn', { control: c.key }, e.currentTarget).then(j => { if (j) say(j.said); });
      });
      learn.disabled = !live;
      learn.title = live ? 'Send ' + c.address + ' alone, 1 then 0, three times' : 'Pick Luma\'s computer first';
      r.append(meter, txt, learn);
      return r;
    }));
    if (!editing && document.activeElement !== add) add.value = '';
  }

  async function load() {
    try {
      const r = await fetch('/api/osc/luma', { cache: 'no-store' });
      if (r.ok) { S = await r.json(); render(); }
    } catch (e) { /* offline */ }
  }
  load();
  setInterval(() => { if (!document.hidden && root.offsetParent !== null) load(); }, 1000);
})();
