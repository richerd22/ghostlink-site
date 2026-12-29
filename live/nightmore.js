'use strict';
// #316 SET INSIGHTS extras (setinsights.html): THE NIGHT'S HIGHLIGHTS (longest on air, smoothest mix, the peak, the
// drops, the room's TRACK OF THE NIGHT), THE NIGHT IN ONE LINE (the whole night as rows of plain characters: energy,
// drops, handovers; SAVE AS TEXT) and THIS NIGHT VS USUAL (a few numbers against the box's other show nights), plus
// the journey as a spreadsheet. From GET /api/night/more (same lock as SET INSIGHTS). Read-only, text nodes only.
// Own file: if it fails, SET INSIGHTS carries on as before. Pure helpers tested in src/test/js/nightmore.test.js.
const NightMore = (() => {
  const pad = n => String(n).padStart(2, '0');
  function hhmm(ms) { if (ms == null) return '--:--'; const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  /** 552000 → "9:12". */
  function mmss(ms) { const s = Math.max(0, Math.round((ms || 0) / 1000)); return Math.floor(s / 60) + ':' + pad(s % 60); }
  const name = t => (t && t.title ? t.title : 'Unknown track') + (t && t.artist ? ' - ' + t.artist : '');
  /** A row's value in words, by its unit. Minutes from noon for clock: 720 → "00:00". */
  function val(v, unit) {
    if (v == null) return '--';
    if (unit === 'clock') { const m = ((Math.round(v) + 720) % 1440 + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
    if (unit === 'hour') return pad(v) + ':00';
    if (unit === 'h') return v + ' h';
    if (unit === 'BPM') return v + ' BPM';
    if (unit === '%') return Math.round(v) + '%';
    return String(v);
  }
  /**
   * THE NIGHT IN ONE LINE as plain text lines: the hours, ENERGY, DROPS, DJS. Each row gets the same 8-character
   * label so the columns line up. Pure.
   */
  function lineText(line) {
    if (!line || !line.bins) return [];
    const L = 8, n = line.bins;
    const hours = new Array(n).fill(' ');
    for (const m of line.marks || []) for (let k = 0; k < m.label.length && m.i + k < n; k++) hours[m.i + k] = m.label[k];
    const lab = s => (s + '        ').slice(0, L);
    return [lab('') + hours.join(''), lab('ENERGY') + line.energy, lab('DROPS') + line.drops, lab('DJS') + line.djs];
  }
  /** The size that fits `chars` monospace characters in `px` pixels (0.6 em a character), 7-13 px. Pure. */
  const fit = (chars, px) => Math.max(7, Math.min(13, Math.floor(px / Math.max(1, chars) / 0.6 * 10) / 10));

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function row(host, a, b) { const r = el('div', 'row'); r.append(el('span', null, a), el('b', null, b)); host.append(r); return r; }

  function render(box, j, night) {
    const hi = j.highlights || {};
    box.append(el('h2', null, "THE NIGHT'S HIGHLIGHTS"));
    let any = false;
    if (hi.longest) { any = true; row(box, 'LONGEST ON AIR · ' + name(hi.longest), mmss(hi.longest.ms) + ' · ' + hhmm(hi.longest.at)); }
    if (hi.smoothest) { any = true; row(box, 'SMOOTHEST MIX · ' + name(hi.smoothest.from) + ' into ' + name(hi.smoothest.to), (hi.smoothest.words || '') + ' · ' + hhmm(hi.smoothest.at)); }
    if (hi.peak) { any = true; row(box, 'THE PEAK (the highest energy, a rough feel)', 'around ' + hhmm(hi.peak.at)); }
    if (hi.drops) { any = true; row(box, 'DROPS THE BOX HEARD OR CALLED', hi.drops.count + (hi.drops.busiest ? ' · busiest ' + hhmm(hi.drops.busiest.at) + ' (' + hi.drops.busiest.n + ' in 30 min)' : '')); }
    if (j.vote && j.vote.top && j.vote.top.length) { any = true; const t = j.vote.top[0]; row(box, "THE ROOM'S TRACK OF THE NIGHT · " + name(t), t.votes + (t.votes === 1 ? ' pick' : ' picks') + ' of ' + j.vote.votes); }
    if (!any) box.append(el('div', 'line', 'Not enough on file that night for highlights yet.'));

    const lines = lineText(j.line);
    if (lines.length) {
      box.append(el('h2', null, 'THE NIGHT IN ONE LINE'));
      const pre = el('pre', 'nightline', lines.join('\n'));
      pre.setAttribute('aria-label', 'The night as characters: energy, drops and DJ changes every 10 minutes');
      pre.style.cssText = 'margin:6px 0 0;white-space:pre;overflow:hidden;line-height:1.25;font-family:inherit';
      box.append(pre);
      const size = () => { pre.style.fontSize = fit(lines[0].length, Math.max(200, box.clientWidth - 4)) + 'px'; };
      size();
      addEventListener('resize', size);
      box.append(el('div', 'line', 'One character = ' + (j.line.binMin || 10) + ' minutes. ENERGY: " . : - = + * # % @" from quiet to loud (a rough feel)' + (j.line.byEar ? ', ~ music heard by ear (no deck)' : '') + '. DROPS: v one, V two or three, W four or more' +
        (j.drops && j.drops.length ? '.' : ' (none on file: drops come from THE EAR and, with KEEP NIGHT DATA FOR TRAINING on, the decks).') + ' DJS: | a new DJ.'));
      const save = el('button', 'noprint', 'SAVE AS TEXT');
      save.type = 'button';
      save.onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['GHOST LINK · THE NIGHT IN ONE LINE · ' + night + '\n\n' + lines.join('\n') + '\n'], { type: 'text/plain' }));
        a.download = 'ghostlink-night-' + night + '.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      };
      box.append(save);
    }

    const u = j.usual;
    if (u && (u.rows || []).length) {
      box.append(el('h2', null, 'THIS NIGHT VS USUAL'));
      if (u.fewTracks) box.append(el('div', 'line', 'Only a track or two came from the decks that night (a laptop or by-ear night), so these numbers say little.'));
      if (!u.enough) box.append(el('div', 'line', u.practice ? 'A practice night: compared with show nights only.' : 'Once the box has two more show nights, each number here gets the usual next to it.'));
      const t = el('table', 'hours'), hd = el('tr');
      for (const h of ['', 'THIS NIGHT', 'USUAL', '']) hd.append(el('th', null, h));
      t.append(hd);
      for (const r of u.rows) {
        const tr = el('tr');
        tr.append(el('td', null, r.label), el('td', null, val(r.tonight, r.unit)), el('td', null, val(r.usual, r.unit)), el('td', null, r.words || ''));
        t.append(tr);
      }
      box.append(t);
      if (u.enough) box.append(el('div', 'line', 'USUAL = the middle of ' + u.nights + ' other show nights' + (u.scope === 'here' ? ' here' : ' on this box') + '. NEW TO THE BOX = tracks no earlier show night had.'));
    }

    box.append(el('h2', null, 'TAKE IT WITH YOU'));
    const bar = el('div', 'filters');
    const csv = el('a', 'btn', 'JOURNEY AS A SPREADSHEET (CSV)');
    csv.href = '/api/night/journey.csv?night=' + encodeURIComponent(night);
    bar.append(csv);
    box.append(bar);
    box.append(el('div', 'line', 'Every track with its time, deck, DJ, tempo, key, energy and time on air. It stays on your phone: nothing is sent anywhere.'));
  }

  /** Called by SET INSIGHTS after it draws a night: adds the extras before ON AIR / CHANGE-OVERS. */
  async function show(night, card) {
    if (!night || !card) return;
    let j;
    try { const r = await fetch('/api/night/more?night=' + encodeURIComponent(night), { cache: 'no-store' }); if (!r.ok) return; j = await r.json(); }
    catch (e) { return; }
    const old = card.querySelector('.nightmore');
    if (old) old.remove();
    const box = el('div', 'nightmore');
    render(box, j, night);
    const before = [...card.querySelectorAll('h2')].find(h => ['ON AIR', 'CHANGE-OVERS', 'ACROSS NIGHTS'].includes(h.textContent));
    if (before) card.insertBefore(box, before); else card.append(box);
  }

  return { hhmm, mmss, val, lineText, fit, show };
})();
if (typeof module !== 'undefined') module.exports = NightMore;
