// LIGHTS LISTEN (DECISIONS #169): read the lighting desk's colours from its Art-Net / sACN. Listen only: nothing is
// ever sent to the desk or the lights. STATUS -> MORE -> LIGHTS LISTEN. Loaded after app.js; uses its globals:
// $, post(), unlocked, pending, needUnlock(). Built with createElement + textContent only (the box's answers are data).
(() => {
  const root = $('lightsListen');
  if (!root) return;
  let S = null, editing = false;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  const head = el('div', 'sc-head');
  const name = el('div', 'sc-name');
  const dot = el('span', 'sc-dot'); const state = el('small', null, 'OFF');
  name.append(dot, 'LIGHTS LISTEN', state);
  const power = button('OFF', 'sc-power', e => change('/api/lightslisten', { on: !S.on }, e.currentTarget,
    S && S.on ? 'Not listening to the desk any more.' : 'Listening for the lighting desk.'));
  head.append(name, power);

  const swatches = el('div', 'll-mix');
  const moment = el('div', 'll-moment'); moment.hidden = true;
  const heard = el('div', 'll-heard');

  const learnBox = el('div', 'll-learn');
  const steps = {};
  const learnRow = el('div', 'buttons ll-steps');
  [['red', 'LEARN RED'], ['green', 'LEARN GREEN'], ['blue', 'LEARN BLUE']].forEach(([k, label]) => {
    const b = button(label, 'll-step ll-' + k, e => change('/api/lightslisten/learn', { step: k }, e.currentTarget, null));
    steps[k] = b; learnRow.append(b);
  });
  const extra = el('div', 'buttons ll-extra');
  const keepGuess = button('KEEP THE GUESS', 'mini', e => change('/api/lightslisten/learn', { step: 'guess' }, e.currentTarget, null));
  const clear = button('FORGET LEARNED', 'mini', e => change('/api/lightslisten/learn', { step: 'clear' }, e.currentTarget, null));
  const cancel = button('CANCEL', 'mini', e => change('/api/lightslisten/learn', { step: 'cancel' }, e.currentTarget, null));
  extra.append(keepGuess, clear, cancel);
  const learnWhat = el('div', 'note ll-what');
  learnBox.append(el('div', 'lt-sub', 'TAP TO LEARN'), learnWhat, learnRow, extra);

  const uniRow = el('div', 'll-uni');
  const uniLabel = el('label', null, 'SACN UNIVERSES');
  const uni = el('input'); uni.inputMode = 'numeric'; uni.autocomplete = 'off'; uni.placeholder = '1, 2, 3, 4';
  uni.setAttribute('aria-label', 'sACN universes');
  uni.addEventListener('input', () => { editing = true; });
  uniLabel.append(uni);
  const uniSave = button('SAVE', null, e => {
    const list = uni.value.split(/[\s,]+/).filter(Boolean).map(Number);
    change('/api/lightslisten', { universes: list }, e.currentTarget, 'Saved.').then(ok => { if (ok) editing = false; });
  });
  uniRow.append(uniLabel, uniSave);

  const say = el('div', 'note');
  const help = el('div', 'note');
  help.append('Reads the colours the lighting desk sends over the network (Art-Net or sACN). Only listens: it never sends anything to the desk or the lights. ');
  const q = el('button', 'q', '?'); q.type = 'button'; q.setAttribute('data-tip', ''); q.setAttribute('aria-label', 'More');
  help.append(q);
  const tip = el('div', 'note tip'); tip.hidden = true;
  tip.textContent = 'The box must be on the lighting network (the same switch or Wi-Fi as the desk\'s nodes; a USB network adapter '
    + 'if the lighting has its own cable). A USB link from the desk to its PC can\'t be heard. TAP TO LEARN: set every light on the desk '
    + 'to full RED and tap LEARN RED, then the same for GREEN and BLUE; the box saves which channels are each light\'s colours. '
    + 'Without that it guesses from channels that move like colour. The colour mix goes to HARD STOP (GEL). STROBE and BLACKOUT are noted.';

  root.append(head, swatches, moment, heard, learnBox, uniRow, say, help, tip);

  async function change(url, body, btn, ok) {
    if (!unlocked) { pending = btn; needUnlock(); return false; }
    const r = await post(url, body);
    if (r.status === 401) return false;
    const j = await r.json().catch(() => ({}));
    say.textContent = r.ok ? (ok || j.said || 'OK.') : (j.error || 'Not saved.');
    say.classList.toggle('warn', !r.ok);
    if (r.ok && j.universes) { S = j; render(); }
    return r.ok;
  }

  const ago = ms => ms < 2000 ? 'now' : ms < 60000 ? Math.round(ms / 1000) + ' s ago' : 'a while ago';

  function render() {
    if (!S) return;
    const live = (S.heard || []).filter(h => h.ago < 3000);
    state.textContent = !S.on ? 'OFF' : S.problem && !live.length ? 'CAN\'T LISTEN' : !live.length ? 'ON · nothing heard yet'
      : 'ON · ' + live.length + (live.length === 1 ? ' universe' : ' universes') + (S.mode === 'learned' ? ' · LEARNED' : S.mode === 'guess' ? ' · GUESSING' : '');
    dot.classList.toggle('live', S.on && live.length > 0);
    dot.classList.toggle('warn', S.on && !live.length);
    power.textContent = S.on ? 'ON' : 'OFF';
    power.classList.toggle('on', S.on);
    power.setAttribute('aria-pressed', S.on);

    const cols = S.colors || [];
    swatches.hidden = !S.on;
    swatches.replaceChildren(...(cols.length ? cols.map(c => {
      const w = el('div', 'll-sw');
      const chip = el('span', 'll-chip'); chip.style.background = c.hex;
      const t = el('span', 'll-txt');
      t.append(el('span', 'll-name', c.name), el('small', null, Math.round(c.share * 100) + ' %'));
      w.append(chip, t);
      return w;
    }) : [el('div', 'note', S.blackout ? 'BLACKOUT: every light is dark.' : S.mode === 'none' ? 'No colour yet: TAP TO LEARN below, or let the desk run for a minute.' : 'No colour on the lights right now.')]));

    const last = (S.moments || [])[S.moments.length - 1];
    moment.hidden = !S.on || !(S.strobe || S.blackout || last);
    moment.textContent = S.strobe ? 'STROBE NOW' : S.blackout ? 'BLACKOUT NOW'
      : last ? 'LAST: ' + last.kind + (last.secs != null ? ' · ' + last.secs + ' s' : '') + ' · ' + new Date(last.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    moment.classList.toggle('on', !!(S.strobe || S.blackout));

    heard.hidden = !S.on;
    heard.replaceChildren(...(S.heard || []).map(h => {
      const r = el('div', 'll-row');
      r.append(el('span', null, (h.proto === 'artnet' ? 'ART-NET ' : 'SACN ') + h.universe),
        el('small', null, (h.ago < 3000 ? Math.round(h.pps) + '/s' : ago(h.ago)) + (h.from ? ' · ' + h.from : '')));
      return r;
    }));
    if (S.on && S.problem) heard.append(el('div', 'note warn', S.problem));
    if (S.on && !(S.heard || []).length && !S.problem) heard.append(el('div', 'note', 'Listening on Art-Net (6454) and sACN (5568). Nothing from a desk yet.'));

    learnBox.hidden = !S.on;
    const done = new Set(S.steps || []);
    Object.entries(steps).forEach(([k, b]) => { b.classList.toggle('on', done.has(k)); b.textContent = (done.has(k) ? '✓ ' : '') + 'LEARN ' + k.toUpperCase(); });
    learnWhat.textContent = S.mode === 'learned' ? S.learned + (S.learned === 1 ? ' light' : ' lights') + ' learned. Learn again any time.'
      : S.mode === 'guess' ? 'Guessing ' + S.guess + (S.guess === 1 ? ' light' : ' lights') + '. For the real thing: full RED on the desk, tap LEARN RED, then GREEN, then BLUE.'
        : 'Set every light on the desk to full RED, tap LEARN RED, then the same for GREEN and BLUE.';
    keepGuess.hidden = S.mode !== 'guess';
    clear.hidden = S.mode !== 'learned';
    cancel.hidden = !done.size;
    uniRow.hidden = !S.on;
    if (!editing && document.activeElement !== uni) uni.value = (S.universes || []).join(', ');
  }

  async function load() {
    try {
      const r = await fetch('/api/lightslisten', { cache: 'no-store' });
      if (r.ok) { S = await r.json(); render(); }
    } catch (e) { /* offline */ }
  }
  load();
  setInterval(() => { if (!document.hidden && root.offsetParent !== null) load(); }, 1000);
})();
