'use strict';
/*
 * THEMES (DECISIONS #181): which look this window wears. Paint only (themes.css); the waveform colours, ON AIR red
 * and warning amber are never part of a theme.
 *
 * Who decides, first that says anything wins (resolve(), pure, node-tested):
 *   1. the window's own link:   ?theme=warm (also ?skin=)   never saved, so the corner window keeps its look
 *   2. this phone's pick:       HELP → DISPLAY → THEMES     (localStorage 'theme', the key NIGHT / DIM / DAYLIGHT always used)
 *   3. tonight's venue:         VENUE LOOK with AUTO on     (the owner's)
 *   4. the box's default:       SET AS THE BOX'S DEFAULT    (the owner's)
 *   5. NIGHT.
 * An unknown name is NIGHT. A theme of your own (MAKE YOUR OWN, themeedit.js) is seven colours set as custom
 * properties on <html>; nothing a theme carries is ever run, fetched or written into the page as markup.
 *
 * Loaded in <head> so the page never shows the wrong look first (the last answer from /api/look is kept on this
 * phone and used at once; the box is asked again in the background). Fail closed: if this file is missing or throws,
 * app.js's own three themes work as they always did.
 */
const Themes = (() => {
  // id, name, who it is for, light?, the seven colours. NIGHT / DIM / DAYLIGHT are app.css's, listed so the picker
  // and the editor know their colours. `ink` = text on the accent.
  const LIST = [
    { id: 'night', name: 'NIGHT', say: 'The one it came with. Black and white.', colors: { bg: '#000000', surface: '#111111', fg: '#ffffff', grey: '#9a9a9a', dim: '#555555', line: '#222222', accent: '#ffffff' } },
    { id: 'dim', name: 'DIM BOOTH', say: 'Everything turned down, waveforms too.', colors: { bg: '#000000', surface: '#111111', fg: '#a8a8a8', grey: '#6e6e6e', dim: '#444444', line: '#161616', accent: '#a8a8a8' } },
    { id: 'vj', name: 'BESIDE VISUALS', say: 'Nothing white next to the VJ screen. Waveforms stay bright.', colors: { bg: '#000000', surface: '#0a0a0a', fg: '#8f8f8f', grey: '#7c7c7c', dim: '#3a3a3a', line: '#131313', accent: '#8f8f8f' } },
    { id: 'oled', name: 'OLED', say: 'Pure black, no hairlines. Easy on a battery.', colors: { bg: '#000000', surface: '#000000', fg: '#cfcfcf', grey: '#8a8a8a', dim: '#444444', line: '#000000', accent: '#cfcfcf' } },
    { id: 'warm', name: 'WARM', say: 'Cream on warm black for the late hours.', colors: { bg: '#0b0806', surface: '#17110c', fg: '#f2e3cc', grey: '#a89886', dim: '#5e5145', line: '#2a2018', accent: '#f2e3cc' } },
    { id: 'live', name: 'LIVE GRADIENT', say: 'A slow field of colour behind it all, moving with the music.', colors: { bg: '#000000', surface: '#111111', fg: '#ffffff', grey: '#b8b8b8', dim: '#6a6a6a', line: '#2e2e2e', accent: '#ffffff' } },
    // #315 MAKE IT MINE: HIGH CONTRAST. Pure white on black, the second text and the hairlines turned well up; same size.
    { id: 'contrast', name: 'HIGH CONTRAST', say: 'Pure white on black, brighter second text and lines. Same size.', colors: { bg: '#000000', surface: '#000000', fg: '#ffffff', grey: '#e0e0e0', dim: '#9a9a9a', line: '#7a7a7a', accent: '#ffffff' } },
    { id: 'far', name: 'FAR', say: 'Heavier and bigger. Read it from across the booth.', colors: { bg: '#000000', surface: '#1a1a1a', fg: '#ffffff', grey: '#cfcfcf', dim: '#8a8a8a', line: '#4a4a4a', accent: '#ffffff' } },
    { id: 'safe', name: 'COLOUR SAFE', say: 'Every state has a shape or a mark as well as a colour.', colors: { bg: '#000000', surface: '#111111', fg: '#ffffff', grey: '#a6a6a6', dim: '#5c5c5c', line: '#2a2a2a', accent: '#6fb1ff' } },
    { id: 'day', name: 'DAYLIGHT', say: 'White, for load-in in a bright room.', light: true, colors: { bg: '#ffffff', surface: '#eeeeee', fg: '#000000', grey: '#555555', dim: '#999999', line: '#dddddd', accent: '#000000' } },
    { id: 'paper', name: 'PAPER', say: 'Warm paper and soft ink. Prints well.', light: true, colors: { bg: '#f3eee4', surface: '#e6dfd2', fg: '#1b1814', grey: '#5c544b', dim: '#9a9186', line: '#d6cdbf', accent: '#1b1814' } },
    { id: 'cold', name: 'COLD', say: 'Blue-black with one cold blue.', colors: { bg: '#0a0a10', surface: '#13131c', fg: '#ffffff', grey: '#8c8c94', dim: '#4a4a58', line: '#1d1d2a', accent: '#9cc4d9' } },
    { id: 'oxblood', name: 'OXBLOOD', say: 'Cream on deep red-black, like an old amp panel.', colors: { bg: '#17080a', surface: '#241012', fg: '#f0e3cf', grey: '#b59e90', dim: '#6e4c4a', line: '#371a1d', accent: '#f0e3cf' } },
    // #204: three more. GRAPHITE for a screen whose black glows grey anyway; UV for a room lit with ultraviolet (white
    // text glows there, lilac doesn't); MOSS, a quiet green-grey for long nights (sage, never a bright terminal green).
    { id: 'graphite', name: 'GRAPHITE', say: 'Dark grey, not black. Kinder to a screen that glows.', colors: { bg: '#17181a', surface: '#222326', fg: '#f0f0f0', grey: '#a9abaf', dim: '#5f6166', line: '#303236', accent: '#f0f0f0' } },
    { id: 'uv', name: 'UV LIGHT', say: 'Lilac on violet-black, for a room lit with UV.', colors: { bg: '#0c0812', surface: '#171020', fg: '#efe8ff', grey: '#aa9cc4', dim: '#5a4c70', line: '#261b36', accent: '#c4a8ff' } },
    { id: 'moss', name: 'MOSS', say: 'Soft green-grey on black. Calm for long nights.', colors: { bg: '#070a07', surface: '#111611', fg: '#e4ecdf', grey: '#9aa894', dim: '#4f5a4b', line: '#1c241b', accent: '#b8d0a8' } },
    // #225 three try-out LOOKS: each also changes the type and the frames (looks.css), not only the paint. Nothing default
    // changes until Richard picks one. RACK LABEL: engraved panel words, a narrow readout for numbers. SIGNAL: one soft
    // mono, rounded tiles, a lilac glow used sparingly. STAGE: big bold numbers, an easy-reading sans, a colour per deck.
    { id: 'rack', name: 'RACK LABEL', say: 'Engraved-panel words, a narrow readout for the numbers.', colors: { bg: '#0c0c0d', surface: '#161618', fg: '#ecebe6', grey: '#a3a19a', dim: '#5d5b56', line: '#2e2d2a', accent: '#ecebe6' } },
    { id: 'signal', name: 'SIGNAL', say: 'One soft mono, rounded tiles, a faint lilac glow.', colors: { bg: '#05060a', surface: '#0f1118', fg: '#eef0ff', grey: '#9da3bf', dim: '#4f5470', line: '#1f2335', accent: '#c9c2ff' } },
    { id: 'stage', name: 'STAGE', say: 'Big bold numbers, easy small text, a colour per deck.', colors: { bg: '#000000', surface: '#101010', fg: '#ffffff', grey: '#b3b3b3', dim: '#5e5e5e', line: '#262626', accent: '#ffffff' } },
  ];
  const BY = {}; LIST.forEach(t => { BY[t.id] = t; });
  const KEYS = ['bg', 'surface', 'fg', 'grey', 'dim', 'line', 'accent'];
  const AIR = '#ff2a2a', WARN = '#ffb000';
  const MAX_MINE = 12, MAX_TEXT = 2048, NAME_MAX = 24;
  const HEX = /^#[0-9a-f]{6}$/;

  // ---------- colour maths (pure) ----------
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  /** WCAG relative luminance of #rrggbb, 0..1. */
  function lum(h) { const [r, g, b] = rgb(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
  /** WCAG contrast ratio, 1..21. */
  function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  const hex2 = n => ('0' + Math.max(0, Math.min(255, Math.round(n))).toString(16)).slice(-2);
  /** a mixed with b: t = 0 is a, 1 is b. */
  function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + hex2(x[0] + (y[0] - x[0]) * t) + hex2(x[1] + (y[1] - x[1]) * t) + hex2(x[2] + (y[2] - x[2]) * t); }
  /** Black or white, whichever reads better on c. */
  const inkOn = c => contrast(c, '#000000') >= contrast(c, '#ffffff') ? '#000000' : '#ffffff';
  function hue(h) {
    const [r, g, b] = rgb(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 0.08 || d / mx < 0.3) return null; // a grey or a pale tint has no hue to mix up
    const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (x * 60 + 360) % 360;
  }
  const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

  /**
   * Can people read it? Pure. `stop` = it must not be saved (plain words, the first problem); `warn` = worth saying.
   * The same floors the box uses: text on the background and on surfaces 4.5 to 1, second text 3 to 1.
   */
  function check(c) {
    const out = { ok: true, stop: '', warn: [], text: +contrast(c.fg, c.bg).toFixed(2), grey: +contrast(c.grey, c.bg).toFixed(2) };
    const stop = s => { if (out.ok) { out.ok = false; out.stop = s; } };
    if (contrast(c.fg, c.bg) < 4.5) stop('The text is too close to the background to read. Make one lighter or the other darker.');
    else if (contrast(c.fg, c.surface) < 4.5) stop('The text is too close to the surface colour to read.');
    else if (contrast(c.grey, c.bg) < 3) stop('The second text is too faint on the background. Slide it toward the text colour.');
    else if (contrast(c.accent, c.bg) < 3) stop('The accent hardly shows on the background.');
    else if (contrast(AIR, c.bg) < 2) stop('ON AIR red would not show on this background. Pick another background.');
    const ah = hue(c.accent);
    if (ah != null && hueGap(ah, hue(AIR)) < 24) out.warn.push('The accent is close to ON AIR red. Someone could take a picked button for a live deck.');
    else if (ah != null && hueGap(ah, hue(WARN)) < 24) out.warn.push('The accent is close to warning amber. A warning could be missed.');
    if (lum(c.bg) > 0.4) out.warn.push('Amber is faint on a light background, so warnings sit on a dark label there.');
    return out;
  }

  // ---------- a theme of your own: the one strict door (pure) ----------
  const cleanName = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9 .+_\-]/g, '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, NAME_MAX);
  /**
   * A theme from outside (IMPORT, the box, this phone's storage) → { ok, theme } or { ok: false, error }.
   * Exactly: name (1-24 letters, digits, space . + _ -), base (a built-in id), colors with exactly the seven
   * #rrggbb values. `ghostlink: "theme"`, `v: 1` and an `id` are let through and dropped. Anything else: refused.
   * Takes text or an object. Never evaluates anything.
   */
  function clean(input) {
    let o = input;
    if (typeof input === 'string') {
      if (input.length > MAX_TEXT) return { ok: false, error: 'That is too long to be a theme.' };
      try { o = JSON.parse(input); } catch (e) { return { ok: false, error: 'That is not a theme. Paste the whole text from EXPORT.' }; }
    }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, error: 'That is not a theme. Paste the whole text from EXPORT.' };
    try { if (JSON.stringify(o).length > MAX_TEXT) return { ok: false, error: 'That is too long to be a theme.' }; } catch (e) { return { ok: false, error: 'That is not a theme.' }; }
    for (const k of Object.keys(o)) if (!['ghostlink', 'v', 'id', 'name', 'base', 'colors'].includes(k)) return { ok: false, error: 'This theme has something extra in it (' + cleanName(k).slice(0, 12) + '). Only a name and colours are allowed.' };
    if ('ghostlink' in o && o.ghostlink !== 'theme') return { ok: false, error: 'That is not a theme.' };
    if ('v' in o && o.v !== 1) return { ok: false, error: 'This theme is from a newer GHOST LINK.' };
    if ('id' in o && (typeof o.id !== 'string' || !/^[cp]-[0-9a-f]{8}$/.test(o.id))) return { ok: false, error: 'That is not a theme.' };
    if (typeof o.name !== 'string' || !cleanName(o.name)) return { ok: false, error: 'Give it a name: letters and numbers.' };
    if (typeof o.base !== 'string' || !BY[o.base]) return { ok: false, error: 'This theme starts from a look this box does not have.' };
    const c = o.colors;
    if (!c || typeof c !== 'object' || Array.isArray(c)) return { ok: false, error: 'This theme has no colours.' };
    const ks = Object.keys(c);
    if (ks.length !== KEYS.length || !KEYS.every(k => ks.includes(k))) return { ok: false, error: 'A theme has exactly seven colours. This one does not.' };
    const colors = {};
    for (const k of KEYS) {
      if (typeof c[k] !== 'string' || !HEX.test(c[k].toLowerCase())) return { ok: false, error: 'One of the colours is not a plain colour (like #1a2b3c).' };
      colors[k] = c[k].toLowerCase();
    }
    const t = { name: cleanName(o.name), base: o.base, colors };
    if (o.id) t.id = o.id;
    return { ok: true, theme: t };
  }
  /** The small text EXPORT hands out. */
  const exportText = t => JSON.stringify({ ghostlink: 'theme', v: 1, name: cleanName(t.name), base: t.base, colors: KEYS.reduce((m, k) => { m[k] = t.colors[k]; return m; }, {}) });

  /** What the box said (/api/look), cleaned: anything odd becomes "nothing said". Pure. */
  function cleanLook(j) {
    const out = { theme: null, accent: null, size: null, character: null, live: null, themes: [], venue: null };
    if (!j || typeof j !== 'object') return out;
    const lc = liveCode(j.live); if (lc) out.live = liveText(lc);
    if (typeof j.theme === 'string' && /^[a-z0-9-]{1,16}$/.test(j.theme)) out.theme = j.theme;
    if (typeof j.accent === 'string' && HEX.test(j.accent.toLowerCase())) out.accent = j.accent.toLowerCase();
    if (typeof j.size === 'string' && /^(s|m|l|xl)$/.test(j.size)) out.size = j.size;
    if (typeof j.character === 'string' && /^[a-z0-9]{1,16}$/.test(j.character)) out.character = j.character;
    if (Array.isArray(j.themes)) for (const t of j.themes.slice(0, 24)) { const r = clean(t); if (r.ok && r.theme.id && r.theme.id[0] === 'c') out.themes.push(r.theme); }
    const v = j.venue;
    if (v && typeof v === 'object' && typeof v.name === 'string' && v.name) {
      const on = v.on && typeof v.on === 'object' ? v.on : {};
      out.venue = {
        name: v.name.replace(/[\u0000-\u001f]/g, '').slice(0, 60),
        accent: typeof v.accent === 'string' && HEX.test(v.accent.toLowerCase()) ? v.accent.toLowerCase() : null,
        theme: typeof v.theme === 'string' && /^[a-z0-9-]{1,16}$/.test(v.theme) ? v.theme : null,
        auto: v.auto === true,
        logo: typeof v.logo === 'string' && /^\/api\/look\/logo\/[A-Za-z0-9._~%-]{1,120}(\?v=[A-Za-z0-9]{1,24})?$/.test(v.logo) ? v.logo : null,
        on: { header: on.header === true, tv: on.tv === true, stage: on.stage === true, nextup: on.nextup === true, crew: on.crew === true, piece: on.piece === true },
      };
    }
    return out;
  }

  /**
   * Which theme this window wears. Pure.
   * q = the page's query string; mine = this phone's pick (or null); mineAccent = this phone's accent (or null);
   * look = cleanLook(...); own = this phone's own themes. → { id (a built-in id, for data-theme), custom (or null),
   * accent (or null: the theme's own), from: 'link' | 'phone' | 'venue' | 'box' | 'default', key (what was asked) }
   */
  function resolve(o) {
    const look = o.look || cleanLook(null), own = o.own || [];
    const find = k => {
      if (!k || typeof k !== 'string') return null;
      if (BY[k]) return { id: k, custom: null };
      const c = (k[0] === 'p' ? own : look.themes).find(t => t.id === k);
      return c ? { id: c.base, custom: c } : null;
    };
    let q = null;
    try { const m = /[?&](?:theme|skin)=([A-Za-z0-9-]{1,16})(?:&|#|$)/.exec(o.q || ''); if (m) q = m[1].toLowerCase(); } catch (e) {}
    const venue = look.venue && look.venue.auto ? look.venue : null;
    const tries = [['link', q], ['phone', o.mine], ['venue', venue && venue.theme], ['box', look.theme]];
    let got = null, from = 'default', key = 'night';
    for (const [w, k] of tries) { const f = find(k); if (f) { got = f; from = w; key = k; break; } }
    if (!got) got = { id: 'night', custom: null };
    // the accent: this phone's, else the venue's (AUTO), else the box's; a link or a phone pick of a THEME keeps
    // the venue's accent out only when the phone set its own accent
    let accent = null;
    if (o.mineAccent && HEX.test(o.mineAccent)) accent = o.mineAccent;
    else if (venue && venue.accent && from !== 'link' && from !== 'phone') accent = venue.accent;
    else if (look.accent && from !== 'link' && from !== 'phone') accent = look.accent;
    return { id: got.id, custom: got.custom, accent, from, key };
  }

  /**
   * LIVE GRADIENT's strength for this window (#185): the link (?live=bold, never saved), else this phone's pick, else
   * SOFT (how it shipped). Pure. Only the built-in LIVE GRADIENT has strengths; a theme of your own made from it is SOFT.
   */
  const LIVE = ['soft', 'medium', 'bold'];
  /*
   * LIVE GRADIENT's settings (#190): how strong (0 = OFF to 100 = BOLD; SOFT 40 and MEDIUM 70 are the marked stops),
   * how fast (SLOW / NORMAL / LIVELY) and whose colours (THE MUSIC, THE ACCENT, or two or three of your own). One
   * short code carries all three, the same on a link, on this phone and on the box: "70-lively-ff3366.3366ff".
   * A plain word or number still works ("bold", "55"). livegradient.js clamps every one of them again: a setting
   * can only choose inside the #185 limits, never move them.
   */
  const LIVE_STOPS = { off: 0, soft: 40, medium: 70, bold: 100 };
  const LIVE_SPEEDS = ['slow', 'normal', 'lively'];
  const LIVE_DEFAULT = { n: 40, speed: 'normal', mode: 'music', colors: [] };
  /** A code (or word, or number) → { n 0..100, speed, mode: 'music' | 'accent' | 'own', colors: [#rrggbb x 2-3] }, or null. Pure. */
  function liveCode(x) {
    if (x == null || (typeof x !== 'string' && typeof x !== 'number')) return null;
    const t = String(x).toLowerCase().trim();
    if (!t || t.length > 40) return null;
    const m = /^(\d{1,3}|off|soft|medium|bold)(?:-(slow|normal|lively))?(?:-(music|accent|[0-9a-f]{6}(?:\.[0-9a-f]{6}){1,2}))?$/.exec(t);
    if (!m) return null;
    const n = LIVE_STOPS[m[1]] != null ? LIVE_STOPS[m[1]] : +m[1];
    if (!(n >= 0 && n <= 100)) return null;
    const c = m[3] || 'music', own = c !== 'music' && c !== 'accent';
    return { n, speed: m[2] || 'normal', mode: own ? 'own' : c, colors: own ? c.split('.').map(h => '#' + h) : [] };
  }
  /** Settings → their short code. Pure. */
  const liveText = o => o.n + '-' + o.speed + '-' + (o.mode === 'own' ? o.colors.map(h => h.slice(1)).join('.') : o.mode);
  /** Which of the three looks (second-text brightness, dark labels) covers a strength: up to 40 SOFT, to 70 MEDIUM, above BOLD. */
  const liveBucket = n => n <= 40 ? 'soft' : n <= 70 ? 'medium' : 'bold';
  /** Who decides LIVE GRADIENT's settings: the link (?live=, never saved), this phone, the box's default, then SOFT. Pure. */
  function liveOpts(q, mine, box) {
    let m = null;
    try { m = /[?&]live=([A-Za-z0-9.\-]{1,40})(?:&|#|$)/.exec(q || ''); } catch (e) {}
    for (const [from, v] of [['link', m && m[1]], ['phone', mine], ['box', box]]) { const o = liveCode(v); if (o) return Object.assign(o, { from }); }
    return Object.assign({}, LIVE_DEFAULT, { colors: [], from: 'default' });
  }
  /** The strength word for a window (#185's name for it, still used by themes.css). Pure. */
  const liveLevel = (q, mine, box) => liveBucket(liveOpts(q, mine, box).n);

  /** The custom properties a resolved theme puts on <html> (empty for a plain built-in). Pure. */
  function vars(r) {
    const v = {};
    if (r.custom) {
      const c = r.custom.colors;
      v['--bg'] = c.bg; v['--surface'] = c.surface; v['--fg'] = c.fg; v['--grey'] = c.grey; v['--dim'] = c.dim; v['--line'] = c.line;
      v['--accent'] = c.accent; v['--accent-ink'] = contrast(c.bg, c.accent) >= 4.5 ? c.bg : inkOn(c.accent);
    }
    if (r.accent) {
      const bg = r.custom ? r.custom.colors.bg : BY[r.id].colors.bg;
      if (contrast(r.accent, bg) >= 3) { v['--accent'] = r.accent; v['--accent-ink'] = inkOn(r.accent); } // an accent that would vanish is left out
    }
    return v;
  }
  /** The background a resolved theme ends up with (for the phone's status bar and the light rules). Pure. */
  const bgOf = r => r.custom ? r.custom.colors.bg : BY[r.id].colors.bg;

  const LIVE_API = { LIVE_STOPS, LIVE_SPEEDS, LIVE_DEFAULT, liveCode, liveText, liveBucket, liveOpts };
  if (typeof document === 'undefined') return { ...LIVE_API, LIST, BY, KEYS, LIVE, liveLevel, lum, contrast, mix, inkOn, hue, check, clean, cleanName, cleanLook, exportText, resolve, vars, bgOf, AIR, WARN, MAX_MINE };

  // ---------- the page ----------
  const root = document.documentElement;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
  let look = cleanLook(null), own = [], cur = null, preview = null, liveNow = null;
  try { look = cleanLook(JSON.parse(ls('glLook') || 'null')); } catch (e) {}
  function loadOwn() {
    own = [];
    try { for (const t of JSON.parse(ls('glThemes') || '[]').slice(0, MAX_MINE)) { const r = clean(t); if (r.ok && r.theme.id && r.theme.id[0] === 'p') own.push(r.theme); } } catch (e) {}
  }
  loadOwn();
  const SET = ['--bg', '--surface', '--fg', '--grey', '--dim', '--line', '--accent', '--accent-ink'];
  const listeners = [];

  /** Put the look on the page. Returns the data-theme it set (app.js lights the old three buttons from it). */
  function apply() {
    const r = preview || resolve({ q: location.search, mine: ls('theme'), mineAccent: ls('accent'), look, own });
    cur = r;
    if (root.dataset.theme !== r.id) root.dataset.theme = r.id;
    // LIVE GRADIENT's settings (#190). data-live is on whenever the built-in LIVE GRADIENT is (red words then always
    // get their dark ground); its value is the strength's look (second text, amber labels) in themes.css.
    liveNow = r.id === 'live' && !r.custom ? liveOpts(location.search, ls('liveStrength'), look.live) : null;
    if (liveNow) liveNow.accent = r.accent || null;
    const lv = liveNow ? liveBucket(liveNow.n) : null;
    if (!lv) delete root.dataset.live; else if (root.dataset.live !== lv) root.dataset.live = lv;
    const v = vars(r);
    for (const k of SET) { if (v[k]) root.style.setProperty(k, v[k]); else root.style.removeProperty(k); }
    const bg = bgOf(r), light = lum(bg) > 0.4 && r.id !== 'day'; // DAYLIGHT keeps its own shipped rules
    if (light) root.dataset.light = '1'; else delete root.dataset.light;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m && m.content !== bg) m.content = bg;
    for (const f of listeners) { try { f(r); } catch (e) {} }
    return r.custom ? 'custom' : r.id;
  }
  try { apply(); } catch (e) { /* app.js's own themes carry on */ }

  /** Ask the box what it says (owner default, box themes, tonight's venue). Quiet on any failure. */
  let asked = 0;
  function refresh(force) {
    const now = Date.now();
    if (!force && now - asked < 60000) return Promise.resolve(look);
    asked = now;
    return fetch('/api/look', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return look;
      const next = cleanLook(j), a = JSON.stringify(look), b = JSON.stringify(next);
      look = next; ls('glLook', b);
      if (a !== b) { try { if (typeof applyDisplay === 'function') applyDisplay(); else apply(); } catch (e) {} }
      return look;
    }).catch(() => look);
  }
  refresh();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  const reapply = () => { try { if (typeof applyDisplay === 'function') applyDisplay(); else apply(); } catch (e) {} };
  /** This phone's pick: a theme id, or null = follow the box. */
  function pick(id) { ls('theme', id); preview = null; reapply(); }
  /**
   * LIVE GRADIENT's settings on this phone: a code, a word ('soft' | 'medium' | 'bold' | 'off'), a number, or
   * settings { n, speed, mode, colors }; null = follow the box. Anything that doesn't read is refused (false).
   */
  function pickLive(x) {
    if (x == null) { ls('liveStrength', null); reapply(); return true; }
    const o = typeof x === 'object' ? liveCode(liveText(x)) : liveCode(x);
    if (!o) return false;
    ls('liveStrength', liveText(o)); reapply(); return true;
  }
  /** This phone's accent (#rrggbb), or null = the theme's own. */
  function pickAccent(h) { ls('accent', h && HEX.test(h) ? h : null); reapply(); }
  /** A look to try without saving (the editor): a custom theme object, or null to stop. */
  function tryOn(t) { preview = t ? { id: t.base, custom: t, accent: null, from: 'phone', key: 'preview' } : null; reapply(); }
  function saveOwn(t) {
    const r = clean(t);
    if (!r.ok) return r;
    loadOwn();
    const th = r.theme;
    if (!th.id || th.id[0] !== 'p') th.id = 'p-' + Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const i = own.findIndex(x => x.id === th.id);
    if (i < 0 && own.length >= MAX_MINE) return { ok: false, error: 'This phone holds ' + MAX_MINE + ' themes of its own. Delete one first.' };
    if (i < 0) own.push(th); else own[i] = th;
    ls('glThemes', JSON.stringify(own));
    return { ok: true, theme: th };
  }
  function dropOwn(id) { loadOwn(); own = own.filter(t => t.id !== id); ls('glThemes', JSON.stringify(own)); if (ls('theme') === id) ls('theme', null); reapply(); }

  return {
    ...LIVE_API,
    /** LIVE GRADIENT's settings as this window wears them ({ n, speed, mode, colors, accent, from }), or null when it is off. */
    liveSettings: () => liveNow ? Object.assign({}, liveNow, { colors: liveNow.colors.slice() }) : null,
    /** This phone's own LIVE GRADIENT pick (a code), or null. */
    liveMine: () => ls('liveStrength'),
    LIST, BY, KEYS, LIVE, liveLevel, lum, contrast, mix, inkOn, hue, check, clean, cleanName, cleanLook, exportText, resolve, vars, bgOf, AIR, WARN, MAX_MINE,
    apply, refresh, pick, pickAccent, pickLive, tryOn, saveOwn, dropOwn,
    /** LIVE GRADIENT's strength word as this window wears it. */
    live: () => root.dataset.live || 'soft',
    get look() { return look; }, get own() { return own.slice(); }, get current() { return cur; },
    /** The owner's size for the box when this phone never picked one (app.js asks). */
    size: () => look.size,
    onChange: f => { listeners.push(f); },
  };
})();
if (typeof module !== 'undefined') module.exports = Themes;
