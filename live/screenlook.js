'use strict';
/*
 * SCREENS LOOK (DECISIONS #204): how the house screens look (TV MODE, STAGE CLOCK, NEXT UP, CREW SCREEN), for the whole
 * box. The dashboard keeps its own THEMES (#181); this is the screens on the wall.
 *
 *  - COLOURS: NIGHT (as shipped), DIM, WARM, COLD, OXBLOOD. Paint only: --bg, --fg, --grey, --line. Red and amber
 *    (ON AIR, a warning, overtime) are never touched, so they still mean what they mean.
 *  - SIZE: NORMAL, BIG, HUGE for a screen read from far away: fewer things, each bigger.
 *  - STAGE CLOCK: STANDARD, THIN DIGITS, TIME LEFT ONLY.
 *  - TV MODE SHOWS: cover art, waveform, the numbers, the ON NOW / NEXT line (each can go).
 *  - AT HUGE ALSO SHOW (#218): the STAGE CLOCK at HUGE keeps the time left, ENDS and NEXT; the owner can add the time of
 *    day, or the time of day and ON NOW (?huge=tod|todnow|none on one screen's link).
 *  - AT HUGE, WEATHER (#219): a short weather line up top, on its own beside the above: OFF, AUTO (what the crew typed,
 *    else the forecast), FORECAST or TYPED BY CREW (?wx=auto|sky|crew|none). Nothing fresh: no line at all.
 *    #220 what the forecast line shows (units, temperature, feels like, sky, rain chance, wind: only when it matters /
 *    always / never; the box builds the words) and its size (SMALL / SAME AS THE TIME), plus °C / °F and km/h / mph.
 *  - NAME UP TOP: words instead of GHOST LINK in the top line (text only, never markup).
 *  - LOOK (#225, try-outs): AS SHIPPED, RACK LABEL, SIGNAL, STAGE. Type and frames only (looks.css), never red / amber;
 *    the same three as the dashboard's themes of those names. ?face=rack|signal|stage|standard on one screen's link.
 *
 * Who decides, first that says anything wins: the screen's own link (?paint=warm&scale=big&clock=thin&hide=art,wave,
 * never saved: one screen can differ), then the box (GET /api/look `screens`, the owner's), then as shipped.
 * On the screen pages it only sets a few custom properties and data- attributes on <html> and the top line's text.
 * On the dashboard it adds the owner's small panel under STATUS → SCREENS. Own file, loaded last: if it is missing or
 * throws, every page looks exactly as it did.
 */
const ScreenLook = (() => {
  // the screens' paints: bg, fg, second text, lines. NIGHT is each page's own (nothing set). Checked in screenlook.test.js:
  // text 7 to 1 or better, second text 4.5 to 1 or better, ON AIR red still shows.
  const PAINTS = {
    night: { name: 'NIGHT', colors: null },
    dim: { name: 'DIM', colors: { bg: '#000000', fg: '#a8a8a8', grey: '#7a7a7a', line: '#1a1a1a' } },
    warm: { name: 'WARM', colors: { bg: '#0b0806', fg: '#f2e3cc', grey: '#a89886', line: '#2a2018' } },
    cold: { name: 'COLD', colors: { bg: '#0a0a10', fg: '#ffffff', grey: '#8c8c94', line: '#1d1d2a' } },
    oxblood: { name: 'OXBLOOD', colors: { bg: '#17080a', fg: '#f0e3cf', grey: '#b59e90', line: '#371a1d' } },
  };
  const SCALES = [['normal', 'NORMAL'], ['big', 'BIG'], ['huge', 'HUGE']];
  const CLOCKS = [['standard', 'STANDARD'], ['thin', 'THIN DIGITS'], ['time', 'TIME LEFT ONLY']];
  const PARTS = [['art', 'COVER ART'], ['wave', 'WAVEFORM'], ['nums', 'BPM, KEY, TIME'], ['plan', 'ON NOW / NEXT']];
  // #218 Richard: "HUGE, ya fine but give an option to show". One row, three answers; NOTHING MORE = #212 as it was.
  const HUGE_SHOWS = [['none', 'NOTHING MORE'], ['tod', 'TIME OF DAY'], ['todnow', 'TIME OF DAY + ON NOW']];
  // #219 Richard: "def as an option yes with diff sources, etc. and like .. ya easy hide if the data isnt avail"
  const HUGE_WX = [['none', 'OFF'], ['auto', 'AUTO'], ['sky', 'FORECAST'], ['crew', 'TYPED BY CREW']];
  // #220 Richard: "yes def F/C and customizations. def unit if poss and customizability if poss"
  const WX_LINE = { units: true, temp: true, sky: true, wind: 'matters', feels: false, rain: false };
  const WX_PARTS = [['units', 'SHOW UNITS'], ['temp', 'TEMPERATURE'], ['feels', 'FEELS LIKE'], ['sky', 'SKY'], ['rain', 'RAIN CHANCE']];
  const WX_WINDS = [['matters', 'ONLY WHEN IT MATTERS'], ['always', 'ALWAYS'], ['never', 'NEVER']];
  const WX_SIZES = [['small', 'SMALL'], ['same', 'SAME AS THE TIME']];
  const WX_UNITS = [['auto', 'AUTO'], ['c', '°C + KM/H'], ['f', '°F + MPH']];
  // #225 the try-out looks: type and frames (looks.css keys on data-sl-face). AS SHIPPED = nothing set.
  const FACES = [['standard', 'AS SHIPPED'], ['rack', 'RACK LABEL'], ['signal', 'SIGNAL'], ['stage', 'STAGE']];
  const DEFAULT = { face: 'standard', paint: 'night', scale: 'normal', clock: 'standard', hide: [], name: '', huge: 'none', wx: 'none', wxLine: WX_LINE, wxSize: 'small' };
  /** #220 the line's choices, cleaned: anything odd is the default. Pure. */
  function cleanLine(j) {
    const o = Object.assign({}, WX_LINE);
    if (!j || typeof j !== 'object') return o;
    for (const k of ['units', 'temp', 'sky', 'feels', 'rain']) if (typeof j[k] === 'boolean') o[k] = j[k];
    if (WX_WINDS.some(w => w[0] === j.wind)) o.wind = j.wind;
    return o;
  }
  /** #220 which units button is lit, from the WEATHER settings {temp, units}: auto / c / f, or '' when mixed by hand. Pure. */
  const unitsPick = w => !w ? '' : w.temp === 'auto' && w.units === 'auto' ? 'auto' : w.temp === 'c' && w.units === 'kmh' ? 'c' : w.temp === 'f' && w.units === 'mph' ? 'f' : '';
  /** #220 the WEATHER settings for a units button. Pure. */
  const unitsFor = id => id === 'c' ? { temp: 'c', units: 'kmh' } : id === 'f' ? { temp: 'f', units: 'mph' } : { temp: 'auto', units: 'auto' };
  const NAME_MAX = 24;
  const PART_IDS = PARTS.map(p => p[0]);

  /** The box's answer (GET /api/look `screens`), cleaned: anything odd is the default. Pure. */
  function clean(j) {
    const o = Object.assign({}, DEFAULT, { hide: [], wxLine: cleanLine(null) });
    if (!j || typeof j !== 'object') return o;
    if (typeof j.paint === 'string' && PAINTS[j.paint]) o.paint = j.paint;
    if (SCALES.some(s => s[0] === j.scale)) o.scale = j.scale;
    if (FACES.some(s => s[0] === j.face)) o.face = j.face; // #225
    if (CLOCKS.some(s => s[0] === j.clock)) o.clock = j.clock;
    if (HUGE_SHOWS.some(s => s[0] === j.huge)) o.huge = j.huge;
    if (HUGE_WX.some(s => s[0] === j.wx)) o.wx = j.wx;
    o.wxLine = cleanLine(j.wxLine);
    if (WX_SIZES.some(s => s[0] === j.wxSize)) o.wxSize = j.wxSize;
    if (Array.isArray(j.hide)) o.hide = PART_IDS.filter(p => j.hide.includes(p));
    if (typeof j.name === 'string') o.name = j.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).toUpperCase();
    return o;
  }

  /** This screen's look: the link first (never saved), then the box. q = location.search. Pure. */
  function resolve(q, box) {
    const r = clean(box);
    const get = k => { try { const m = new RegExp('[?&]' + k + '=([A-Za-z,]{1,40})(?:&|#|$)').exec(q || ''); return m ? m[1].toLowerCase() : null; } catch (e) { return null; } };
    const f = get('face'); // #225
    if (f && FACES.some(x => x[0] === f)) r.face = f;
    const p = get('paint'), s = get('scale'), c = get('clock'), h = get('hide'), u = get('huge'), w = get('wx');
    if (p && PAINTS[p]) r.paint = p;
    if (s && SCALES.some(x => x[0] === s)) r.scale = s;
    if (c && CLOCKS.some(x => x[0] === c)) r.clock = c;
    if (u && HUGE_SHOWS.some(x => x[0] === u)) r.huge = u;
    if (w && HUGE_WX.some(x => x[0] === w)) r.wx = w;
    if (h) r.hide = h === 'none' ? [] : PART_IDS.filter(x => h.split(',').includes(x));
    return r;
  }

  /** #218 the data-sl-huge words on <html>: '' / 'tod' / 'tod now' (CSS asks with ~=). Pure. */
  const hugeAttr = h => h === 'todnow' ? 'tod now' : h === 'tod' ? 'tod' : '';

  /** How much bigger the stage clock's time may be (its own fit then trims it). Pure. */
  // #212: HUGE 1.5 (was 1.1): on a wide screen the time now goes to the width; the fit keeps it on the screen.
  const boostFor = r => (r.clock === 'time' ? 1.4 : 1) * (r.scale === 'huge' ? 1.5 : 1);

  /** Which page this is. Pure. */
  function pageOf(path) {
    const f = String(path || '').split('/').pop();
    return f === 'tv.html' ? 'tv' : f === 'stage.html' ? 'stage' : f === 'crowd.html' ? 'crowd' : f === 'crewtv.html' ? 'crew' : f === 'overlay.html' ? 'overlay' : f === '' || f === 'index.html' ? 'dash' : null;
  }

  // The screens' rules: only sizes, hiding and weights. Colours come from the four custom properties above.
  const CSS = [
    // TV MODE: what it shows
    'html[data-sl-page="tv"][data-sl-hide~="art"] #art { display: none; }',
    'html[data-sl-page="tv"][data-sl-hide~="art"] .main { grid-template-columns: 1fr; }',
    'html[data-sl-page="tv"][data-sl-hide~="wave"] #wave { display: none; }',
    'html[data-sl-page="tv"][data-sl-hide~="nums"] .main :is(.nums, .beats) { display: none; }',
    'html[data-sl-page="tv"][data-sl-hide~="plan"] :is(#plan, #idlePlan) { display: none; }',
    // TV MODE: far away (landscape; a portrait TV keeps its own sizes)
    '@media (orientation: landscape) {',
    ' html[data-sl-page="tv"][data-sl-scale="big"] .title { font-size: 11vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="big"] .artist { font-size: 5.5vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="big"] .art { width: 34vh; height: 34vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="big"] .nums b { font-size: 10vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="big"] .nums small { font-size: 2.4vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="big"] :is(.top, .foot) { font-size: 3.2vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="big"] .plan { font-size: 3.4vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="big"] .idle { font-size: 4vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .art { display: none; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .main { grid-template-columns: 1fr; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .title { font-size: 14vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .artist { font-size: 7vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .nums { margin-top: 3vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .nums b { font-size: 13vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .nums small { font-size: 3vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] :is(.beats, .foot) { display: none; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .top { font-size: 3.6vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .plan { font-size: 4.4vh; }',
    ' html[data-sl-page="tv"][data-sl-scale="huge"] .idle { font-size: 5vh; }',
    ' html[data-sl-page="tv"][data-sl-scale]:not([data-sl-scale="normal"]) .crew-call { font-size: 4.2vh; }',
    // CREW SCREEN
    ' html[data-sl-page="crew"][data-sl-scale="big"] .top { font-size: 3vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="big"] :is(.off small, .row small) { font-size: 3vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="big"] .row b { font-size: 7.5vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="big"] .crew-call { font-size: 5vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="huge"] .top { font-size: 3.4vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="huge"] :is(.off small, .row small) { font-size: 3.4vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="huge"] .off b { font-size: 28vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="huge"] .row b { font-size: 9vh; }',
    ' html[data-sl-page="crew"][data-sl-scale="huge"] :is(.row span, .calls .none) { display: none; }',
    ' html[data-sl-page="crew"][data-sl-scale="huge"] .crew-call { font-size: 6vh; }',
    '}',
    // STAGE CLOCK (sized from its own box: works turned sideways too)
    'html[data-sl-page="stage"][data-sl-clock="thin"] :is(.big, .top .tod, .foot b) { font-weight: 400; }',
    'html[data-sl-page="stage"][data-sl-clock="time"] :is(.top pre, .top .name, .top .wx, .foot) { display: none !important; }',
    'html[data-sl-page="stage"][data-sl-scale="big"] .top .name { display: none; }',
    // #212: min(of the height, of the width): on an upright screen BIG's NEXT and ON NOW squeezed the time to nothing
    'html[data-sl-page="stage"][data-sl-scale="big"] .foot small { font-size: min(3.6cqh, 3.6cqw); }',
    'html[data-sl-page="stage"][data-sl-scale="big"] .foot b { font-size: min(10cqh, 11cqw); }',
    'html[data-sl-page="stage"][data-sl-scale="big"] .calls div { font-size: min(4cqh, 4.4cqw); }',
    // #212 HUGE = read from across the room: the time as big as the screen allows (boostFor + stage.html's fit), heavier,
    // and only two lines with it: ENDS 23:30 under the time and NEXT  LIL TICK at the foot. Gone: the ghost, the name,
    // the time of day, the weather, ON NOW, the "AT 23:30" line. Every size is min(of the height, of the width), so an
    // upright or turned screen never crops; NO BOX, wrap-up calls, crew calls, set notes and cues all stay.
    'html[data-sl-page="stage"][data-sl-scale="huge"] :is(.top pre, .top .name, .top .wx, .top .sp, .foot span) { display: none; }',
    // #218 AT HUGE ALSO SHOW: the time of day (tod) and ON NOW (now) only when the owner (or the link) asked
    'html[data-sl-page="stage"][data-sl-scale="huge"]:not([data-sl-huge~="tod"]) .top .tod { display: none; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"]:not([data-sl-huge~="now"]) .foot > div:first-child { display: none; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .top { justify-content: center; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .top .tod { font-size: min(10cqh, 9cqw); -webkit-text-stroke: .02em currentColor; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-clock="thin"] .top .tod { -webkit-text-stroke: 0; }',
    // #219 WEATHER at HUGE: one short line up top, beside the time of day (or alone), smaller than it; cut with "…"
    // rather than ever pushing the time off a wide screen; on an upright screen its own centred line (two at most)
    'html[data-sl-page="stage"][data-sl-scale="huge"] .top { gap: 3cqw; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .top .hwx { font-size: min(6.5cqh, 5cqw); letter-spacing: .02em; flex: 0 1 auto; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"]:not([data-sl-clock="thin"]) .top .hwx { -webkit-text-stroke: .015em currentColor; }',
    'html[data-sl-page="stage"][data-sl-clock="time"] .top .hwx { display: none !important; }',
    // #220 SAME AS THE TIME: the weather line as big as the time of day (the fit still shrinks a long one)
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-wx-size="same"] .top .hwx { font-size: min(10cqh, 9cqw); -webkit-text-stroke: .02em currentColor; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-wx-size="same"][data-sl-clock="thin"] .top .hwx { -webkit-text-stroke: 0; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .wrap { padding: 2.5cqh 3cqw; gap: 1.6cqh; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] body:not(.normal) .wrap { box-shadow: inset 0 0 0 2cqmin var(--tone); }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .top .lost { font-size: min(6cqh, 5cqw); font-weight: 600; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .mid small { font-size: min(5.5cqh, 3.3cqw); flex-wrap: wrap; justify-content: center; row-gap: 0; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"]:not([data-sl-clock="thin"]) .big { -webkit-text-stroke: .03em currentColor; line-height: .9; letter-spacing: -.03em; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .sub { font-size: min(11cqh, 8cqw); }',
    'html[data-sl-page="stage"][data-sl-scale="huge"]:not([data-sl-clock="thin"]) .sub { -webkit-text-stroke: .02em currentColor; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .foot { grid-template-columns: minmax(0, 1fr); border-top-width: 3px; padding-top: 1.6cqh; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .foot .nx { display: flex; justify-content: center; align-items: baseline; gap: 3cqw; text-align: center; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .foot small { font-size: min(5cqh, 4cqw); flex: none; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .foot b { font-size: min(13cqh, 13cqw); min-width: 0; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"]:not([data-sl-clock="thin"]) .foot b { -webkit-text-stroke: .02em currentColor; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"]:not([data-sl-huge~="now"]) :is(.foot.no-next, .setnote:not([hidden]) ~ .foot) { display: none; }', // the set note already says NEXT: LIL TICK
    // #218 with ON NOW: two names side by side (label over name, like NORMAL, each bigger); no next act or the set note
    // up = ON NOW alone
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] :is(.foot.no-next .nx, .setnote:not([hidden]) ~ .foot .nx) { display: none; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] .foot { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 4cqw; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] .foot .nx { display: block; text-align: right; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] .foot b { font-size: min(11cqh, 6.4cqw); }',
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] :is(.foot.no-next, .setnote:not([hidden]) ~ .foot) { grid-template-columns: minmax(0, 1fr); }',
    'html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] :is(.foot.no-next, .setnote:not([hidden]) ~ .foot) > div:first-child { display: flex; justify-content: center; align-items: baseline; gap: 3cqw; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .banner { font-size: min(11cqh, 6.5cqw); border-width: 1.2cqmin; }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .calls div { font-size: min(5cqh, 4.4cqw); }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .calls div small { font-size: min(3cqh, 3cqw); }',
    'html[data-sl-page="stage"][data-sl-scale="huge"] .setnote { font-size: min(6.5cqh, 5cqw); }',
    '@container stage (orientation: portrait) {',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .banner { font-size: min(7cqh, 11cqw); }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .wrap { padding: 3cqh 5cqw; }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .mid small { font-size: min(3cqh, 5cqw); }', // upright: the width caps the time, so the lines around it grow
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .sub { font-size: min(6cqh, 9.5cqw); }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .foot small { font-size: min(3cqh, 5cqw); }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .top .tod { font-size: min(6cqh, 12cqw); }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .top { flex-wrap: wrap; row-gap: .6cqh; }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .top .hwx { flex: 1 0 100%; font-size: min(3.6cqh, 7cqw); text-align: center; white-space: normal; overflow-wrap: anywhere;'
      + ' display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.1; }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"] .top .hwx[hidden] { display: none; }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-wx-size="same"] .top .hwx { font-size: min(6cqh, 12cqw); }',
    // #218 upright with ON NOW: one centred line each, ON NOW over NEXT
    ' html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] .foot { grid-template-columns: minmax(0, 1fr); gap: 1.4cqh; }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] :is(.foot > div:first-child, .foot .nx) { display: flex; justify-content: center; align-items: baseline; gap: 3cqw; text-align: center; }',
    ' html[data-sl-page="stage"][data-sl-scale="huge"][data-sl-huge~="now"] .foot b { font-size: min(7cqh, 11cqw); }',
    '}',
    // NEXT UP
    'html[data-sl-page="crowd"][data-sl-scale="big"] .mid small { font-size: 6cqh; }',
    'html[data-sl-page="crowd"][data-sl-scale="big"] .foot b { font-size: 10cqh; }',
    'html[data-sl-page="crowd"][data-sl-scale="big"] .foot span { font-size: 7cqh; }',
    'html[data-sl-page="crowd"][data-sl-scale="huge"] .top pre { display: none; }',
    'html[data-sl-page="crowd"][data-sl-scale="huge"] .mid small { font-size: 7cqh; }',
    'html[data-sl-page="crowd"][data-sl-scale="huge"] .foot b { font-size: 12cqh; }',
    'html[data-sl-page="crowd"][data-sl-scale="huge"] .foot span { font-size: 8cqh; }',
    // the dashboard's panel
    '.sl { border: 1px solid var(--line); padding: 0; margin: 8px 0 12px; }',
    '.sl > summary { cursor: pointer; padding: 10px 12px; font-size: 12px; letter-spacing: .1em; font-weight: 600; list-style: none; }',
    '.sl > summary::-webkit-details-marker { display: none; }',
    '.sl > summary small { font-weight: 400; color: var(--grey); letter-spacing: .06em; margin-left: .6em; }',
    '.sl-body { display: grid; gap: 10px; padding: 0 12px 12px; }',
    '.sl-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }',
    '.sl-row > span { flex: 0 0 100%; font-size: 11px; letter-spacing: .1em; color: var(--grey); }',
    '.sl-row button { padding: 6px 10px; font-size: 12px; }',
    '.sl-row button > i { display: inline-block; width: 10px; height: 10px; margin-right: 6px; border: 1px solid var(--dim); vertical-align: -1px; }',
    '.sl-row input { flex: 1 1 140px; max-width: 260px; text-transform: uppercase; }',
    '.sl-row > .sl-hint { flex: 0 0 100%; font-size: 11px; color: var(--grey); letter-spacing: .02em; }',
    '.sl-say { font-size: 12px; color: var(--grey); min-height: 1.2em; }',
    '.sl-say.warn { color: var(--warn); }',
    // #210 the little pictures of the screens (sizes in cqh: the same numbers as the screens' own vh / cqh)
    '.slm { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; width: 100%; }',
    '.slm figure { margin: 0; min-width: 0; }',
    '.slm figcaption { font-size: 10px; letter-spacing: .08em; color: var(--grey); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.slm-s { position: relative; aspect-ratio: 16 / 9; container-type: size; overflow: hidden; border: 1px solid #444; font-family: "JetBrains Mono", ui-monospace, monospace; font-weight: 600; line-height: 1.05; text-align: left; letter-spacing: 0; text-transform: none; }',
    '.slm-s > div { position: absolute; left: 4cqw; right: 4cqw; display: flex; align-items: center; gap: 2cqw; white-space: nowrap; }',
    '.slm-s i { font-style: normal; display: block; overflow: hidden; text-overflow: clip; width: auto; height: auto; border: 0; margin: 0; vertical-align: baseline; }',
    '.slm-wave { height: 16cqh; }',
    '.sl-sizes { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 6px; width: 100%; }',
    '.sl-sizes button { display: grid; gap: 4px; padding: 6px; text-align: left; margin: 0; }',
    '.sl-sizes button > b { font-size: 12px; letter-spacing: .08em; }',
    '@media (max-width: 560px) { .sl-sizes figcaption { display: none; } .sl-sizes { gap: 4px; } .sl-sizes button { padding: 4px; } }',
    '@media (max-width: 420px) { .sl-sizes { grid-template-columns: 1fr; } .sl-sizes .slm { max-width: 300px; } }',
  ].join('\n');

  // the screens' own sizes (tv.html vh, stage.html cqh, and the BIG / HUGE rules above), so the picture is true to scale
  const TV_SZ = {
    normal: { top: 2.2, art: 42, title: 9, artist: 4.5, lab: 1.8, nums: 8, plan: 2.6, beats: true },
    big: { top: 3.2, art: 34, title: 11, artist: 5.5, lab: 2.4, nums: 10, plan: 3.4, beats: true },
    huge: { top: 3.6, art: 0, title: 14, artist: 7, lab: 3, nums: 13, plan: 4.4, beats: false },
  };
  const ST_SZ = {
    normal: { name: true, tod: 7, lab: 4, digits: 30, small: 3, foot: 8 },
    big: { name: false, tod: 7, lab: 4, digits: 30, small: 3.6, foot: 10 },
    huge: { name: false, tod: 0, lab: 5.5, digits: 50, small: 5, foot: 13, onNow: false, heavy: true }, // #212
    // #218 HUGE + AT HUGE ALSO SHOW (mock picks these by look.huge)
    hugetod: { name: false, tod: 10, lab: 5.5, digits: 44, small: 5, foot: 13, onNow: false, heavy: true, todMid: true },
    hugetodnow: { name: false, tod: 10, lab: 5.5, digits: 40, small: 4, foot: 9, onNow: true, heavy: true, todMid: true },
  };
  const stSz = l => (l.scale === 'huge' && l.huge !== 'none' && ST_SZ['huge' + l.huge]) || ST_SZ[l.scale]; // #218
  /** #219 one plain line under the WEATHER row; w = GET /api/weather's answer (null: not known yet). Pure. */
  function wxHint(s, w) {
    const huge = s.scale === 'huge' ? '' : ' when SIZE is HUGE';
    if (s.wx === 'none') return 'Off. Pick a source for a short weather line up top' + huge + '.';
    const noSky = !!w && w.on === false;
    if (s.wx === 'sky' && noSky) return 'No forecast yet: set a place and turn it on in STATUS → NIGHT SAFETY → WEATHER.';
    if (s.wx === 'auto' && noSky) return 'The forecast needs a place (STATUS → NIGHT SAFETY → WEATHER). Until then only what the crew types shows.';
    if (s.wx === 'crew') return 'The crew types the line in STATUS → NIGHT SAFETY → WEATHER. Nothing typed: no line.';
    return 'Shown up top' + huge + '. Nothing fresh: no line, and the time gets the room.';
  }
  /** #220 what the line looks like with these choices (a made-up evening: 12°C, feels 9°C, clear, rain 20 %, wind 24 km/h). Pure. */
  function example(o) {
    o = cleanLine(o);
    const u = o.units, p = [];
    const t = o.temp ? '12' + (u ? '°C' : '°') : '', f = o.feels ? 'FEELS LIKE 9' + (u ? '°C' : '°') : '', k = o.sky ? 'CLEAR' : '';
    const h = (t + ' ' + k).trim(); if (h) p.push(h);
    if (o.wind !== 'never') p.push('WIND 24' + (u ? ' KM/H' : ''));
    if (o.rain) p.push('RAIN 20%');
    if (f) p.push(f);
    return p.length ? p.join(' · ') : 'nothing (the line hides)';
  }
  const pure = { FACES, example, wxHint, cleanLine, unitsPick, unitsFor, WX_LINE, WX_PARTS, WX_WINDS, WX_SIZES, WX_UNITS, PAINTS, SCALES, CLOCKS, PARTS, HUGE_SHOWS, HUGE_WX, hugeAttr, stSz, DEFAULT, NAME_MAX, clean, resolve, boostFor, pageOf, CSS, TV_SZ, ST_SZ };
  if (typeof document === 'undefined') return pure;

  const root = document.documentElement, page = pageOf(location.pathname);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
  let box = null, cur = resolve('', null);
  try { box = clean(JSON.parse(ls('glScreens') || 'null')); } catch (e) {}
  try { const st = document.createElement('style'); st.id = 'slCss'; st.textContent = CSS; document.head.appendChild(st); } catch (e) {}

  function paintPage() {
    if (!page || page === 'dash') return;
    cur = resolve(location.search, box);
    const c = PAINTS[cur.paint].colors;
    for (const k of ['bg', 'fg', 'grey', 'line']) { if (c) root.style.setProperty('--' + k, c[k]); else root.style.removeProperty('--' + k); }
    root.dataset.slPage = page;
    if (cur.face === 'standard') delete root.dataset.slFace; else root.dataset.slFace = cur.face; // #225 looks.css
    root.dataset.slScale = cur.scale;
    root.dataset.slClock = cur.clock;
    root.dataset.slHide = cur.hide.join(' ');
    root.dataset.slHuge = hugeAttr(cur.huge); // #218
    root.dataset.slWx = cur.wx === 'none' ? '' : cur.wx; // #219 stage.html reads it; the box only sends fresh lines
    root.dataset.slWxSize = cur.wxSize; // #220 SMALL / SAME AS THE TIME
    // the name up top: text only; the words after it (· STAGE CLOCK) stay
    document.querySelectorAll('[data-sl-name]').forEach(e => {
      if (e.dataset.slOrig == null) e.dataset.slOrig = e.textContent;
      const t = cur.name ? cur.name + (e.dataset.slName || '') : e.dataset.slOrig;
      if (e.textContent !== t) e.textContent = t;
    });
  }
  try { paintPage(); } catch (e) { /* the page as shipped */ }

  let asked = 0;
  function ask(force) {
    if (!force && Date.now() - asked < 20000) return Promise.resolve(box);
    asked = Date.now();
    return fetch('/api/look', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (!j || typeof j !== 'object' || !('screens' in j)) return box;
      const next = clean(j.screens);
      if (JSON.stringify(next) !== JSON.stringify(box)) { box = next; ls('glScreens', JSON.stringify(box)); try { paintPage(); render(); } catch (e) {} }
      return box;
    }).catch(() => box);
  }
  if (page && page !== 'dash') { ask(true); setInterval(() => ask(true), 20000); } // #210: a size flip shows within 20 s

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---------- #210 a little picture of the house screens (made-up words; decoration, read out as one line) ----------
  const NIGHT_COLORS = { bg: '#000000', fg: '#ffffff', grey: '#8a8a8a', line: '#1e1e1e' };
  /** look = {paint, scale}: a TV MODE and a STAGE CLOCK as they'd look. Never reads the night: words are made up. */
  function mock(look) {
    const l = clean(look), c = PAINTS[l.paint].colors || NIGHT_COLORS;
    const t = TV_SZ[l.scale], st = stSz(l);
    const wrap = el('div', 'slm');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', 'TV MODE and STAGE CLOCK at ' + l.scale.toUpperCase() + ', ' + PAINTS[l.paint].name + (st.todMid ? ', with the time of day' + (st.onNow ? ' and ON NOW' : '') : ''));
    const txt = (s, size, color, extra) => { const i = el('i', null, s); i.style.fontSize = size + 'cqh'; i.style.color = color; if (extra) Object.assign(i.style, extra); return i; };
    const at = (y, kids, extra) => { const d = el('div'); d.style.top = y + 'cqh'; d.append(...kids); if (extra) Object.assign(d.style, extra); return d; };
    const screen = (name, kids) => {
      const f = el('figure'), s = el('div', 'slm-s'); s.dataset.overlapOk = 'a miniature of a screen'; // #233: a picture, sized to fit
      s.style.background = c.bg; s.style.color = c.fg;
      s.append(...kids);
      f.append(s, el('figcaption', null, name));
      return f;
    };
    // TV MODE
    const tv = [];
    tv.push(at(5, [txt('GHOST LINK  DECK 2', t.top, c.grey), txt('ON AIR', t.top, '#000', { background: '#ff2a2a', padding: '0 1cqw' })]));
    const mainY = 13;
    if (t.art) { const a = el('div'); a.style.cssText = 'position:absolute;left:4cqw;top:' + mainY + 'cqh;width:' + t.art + 'cqh;height:' + t.art + 'cqh;'; a.style.background = c.line; tv.push(a); }
    const x0 = t.art ? 'calc(6cqw + ' + t.art + 'cqh)' : '4cqw';
    const col = el('div');
    col.style.cssText = 'position:absolute;right:4cqw;top:' + mainY + 'cqh;display:grid;gap:1.5cqh;align-items:start;';
    col.style.left = x0;
    col.append(txt('Low Ceiling', t.title, c.fg), txt('Mirelle', t.artist, c.grey, { fontWeight: '400' }));
    const nums = el('div');
    nums.style.cssText = 'display:flex;gap:4cqw;margin-top:1cqh;';
    for (const [k, v] of [['BPM', '126.1'], ['KEY', 'F#m'], ['LEFT', '-2:40']]) { const n = el('div'); n.append(txt(k, t.lab, c.grey, { fontWeight: '400' }), txt(v, t.nums, c.fg)); nums.append(n); }
    col.append(nums);
    tv.push(col);
    const wave = el('div', 'slm-wave');
    wave.style.cssText = 'position:absolute;left:4cqw;right:4cqw;bottom:' + (t.plan * 2 + 6) + 'cqh;height:14cqh;';
    wave.style.background = 'repeating-linear-gradient(90deg, ' + c.grey + ' 0 1px, transparent 1px 3px)';
    wave.style.opacity = '.7';
    tv.push(wave);
    const plan = at(0, [txt('ON NOW ', t.plan, c.grey, { fontWeight: '400' }), txt('DJ TICK', t.plan, c.fg), txt('  NEXT ', t.plan, c.grey, { fontWeight: '400' }), txt('LIL TICK', t.plan, c.fg)]);
    plan.style.top = ''; plan.style.bottom = '4cqh'; plan.style.gap = '0';
    tv.push(plan);
    // STAGE CLOCK
    const sk = [];
    const heavy = st.heavy ? { WebkitTextStroke: '.03em ' + c.fg } : null;
    const wxm = l.scale === 'huge' && l.wx !== 'none' ? txt(l.wx === 'crew' ? 'RAIN AT 1AM' : (l.wxLine && l.wxLine.units === false ? '12° CLEAR' : '12°C CLEAR'), l.wxSize === 'same' ? (st.tod || 10) : st.tod ? st.tod * 0.65 : 6.5, c.fg, heavy) : null; // #219
    if (st.todMid) sk.push(at(3, [txt('06:04', st.tod, c.fg, heavy)].concat(wxm ? [wxm] : []), { justifyContent: 'center', gap: '3cqw' })); // #218 HUGE: centred
    else if (wxm) sk.push(at(3, [wxm], { justifyContent: 'center' }));
    else if (st.tod) sk.push(at(4, [st.name ? txt('GHOST LINK', 2.6, c.grey, { fontWeight: '400' }) : el('i'), txt('06:04', st.tod, c.fg, { marginLeft: 'auto' })]));
    const mid = el('div');
    mid.style.cssText = 'position:absolute;left:0;right:0;display:grid;justify-items:center;gap:1cqh;';
    mid.style.top = st.todMid ? '16cqh' : st.tod ? '15cqh' : '4cqh';
    mid.append(txt('SET ENDS IN', st.lab, c.grey, { fontWeight: '400', letterSpacing: '.14em' }), txt('24:21', st.digits, c.fg, Object.assign({ lineHeight: '.9' }, heavy)));
    sk.push(mid);
    const line = el('div'); line.style.cssText = 'position:absolute;left:4cqw;right:4cqw;height:1px;'; line.style.bottom = (st.foot + (st.onNow === false ? 0 : st.small) + 8) + 'cqh'; line.style.background = c.line; sk.push(line);
    const foot = el('div');
    foot.style.cssText = 'position:absolute;left:4cqw;right:4cqw;bottom:4cqh;display:flex;justify-content:space-between;gap:2cqw;';
    if (st.onNow === false) { // #212 HUGE: NEXT only, on one line
      foot.style.justifyContent = 'center'; foot.style.alignItems = 'baseline'; foot.style.gap = '3cqw';
      foot.append(txt('NEXT', st.small, c.grey, { fontWeight: '400', letterSpacing: '.14em' }), txt('LIL TICK', st.foot, c.fg, heavy));
    } else for (const [k, v, r] of [['ON NOW', 'DJ TICK', false], ['NEXT', 'LIL TICK', true]]) {
      const d = el('div'); d.style.display = 'grid'; if (r) d.style.justifyItems = 'end';
      d.append(txt(k, st.small, c.grey, { fontWeight: '400', letterSpacing: '.14em' }), txt(v, st.foot, c.fg, heavy));
      foot.append(d);
    }
    sk.push(foot);
    wrap.append(screen('TV MODE', tv), screen('STAGE CLOCK', sk));
    return wrap;
  }

  // ---------- the owner's panel (STATUS → SCREENS) ----------
  const host = page === 'dash' ? document.getElementById('screenLook') : null;
  let open = false, sayText = '', sayWarn = false;
  function say(t, warn) { sayText = t || ''; sayWarn = !!warn; render(); }
  async function send(patch) {
    let r, j = null;
    try { r = await fetch('/api/look/screens', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }); j = await r.json().catch(() => null); }
    catch (e) { return say('No answer from the box. Check this phone is on its Wi-Fi.', true); }
    if (r.status === 401 || r.status === 403) { say('Owner password to change the screens.', true); if (typeof needUnlock === 'function') needUnlock(); return; }
    if (!r.ok) return say((j && j.error) || 'Not saved.', true);
    box = clean(j && j.screens); ls('glScreens', JSON.stringify(box));
    say('Saved. The screens change within 20 seconds.');
  }
  function pickRow(label, list, now, fn, swatch) {
    const r = el('div', 'sl-row');
    r.append(el('span', null, label));
    for (const [id, name] of list) {
      const b = el('button', id === now ? 'on' : '');
      b.type = 'button';
      if (swatch) { const c = PAINTS[id].colors || { bg: '#000000', fg: '#ffffff' }; const i = el('i'); i.style.background = c.bg; i.style.borderColor = c.fg; b.append(i); }
      b.append(document.createTextNode(name));
      b.setAttribute('aria-pressed', String(id === now));
      b.addEventListener('click', () => fn(id));
      r.append(b);
    }
    return r;
  }
  function sizeRow(s) {
    const r = el('div', 'sl-row');
    r.append(el('span', null, 'SIZE (BIG AND HUGE: READ FROM FAR AWAY)'));
    const g = el('div', 'sl-sizes');
    for (const [id, name] of SCALES) {
      const x = el('button', id === s.scale ? 'on' : '');
      x.type = 'button';
      x.setAttribute('aria-pressed', String(id === s.scale));
      x.append(el('b', null, name));
      try { x.append(mock({ paint: s.paint, scale: id, huge: s.huge, wx: s.wx, wxLine: s.wxLine, wxSize: s.wxSize })); } catch (e) {}
      x.addEventListener('click', () => send({ scale: id }));
      g.append(x);
    }
    r.append(g);
    return r;
  }
  // #219 what the owner needs to know about the weather source, in one line (GET /api/weather: open, never the place)
  let wxState = null, wxSet = null;
  function askWx() {
    // #220 the units are WEATHER's (owner): read them too (a locked phone just doesn't light a units button)
    fetch('/api/weather/settings', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      const was = unitsPick(wxSet) + (wxSet && wxSet.tempNow);
      if (j) wxSet = j;
      if (j && was !== unitsPick(wxSet) + wxSet.tempNow) render();
    }).catch(() => {});
    return fetch('/api/weather', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return;
      const was = wxState ? String(wxState.on) : '';
      wxState = j;
      if (was !== String(j.on)) render();
    }).catch(() => {});
  }
  async function sendUnits(id) {
    let r, j = null;
    try { r = await fetch('/api/weather/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(unitsFor(id)) }); j = await r.json().catch(() => null); }
    catch (e) { return say('No answer from the box. Check this phone is on its Wi-Fi.', true); }
    if (r.status === 401 || r.status === 403) { say('Owner password to change the units.', true); if (typeof needUnlock === 'function') needUnlock(); return; }
    if (!r.ok) return say((j && j.error) || 'Not saved.', true);
    wxSet = j;
    say('Saved. The screens change within 20 seconds.');
  }
  /** #220 the forecast line's choices (only while weather is on for HUGE). */
  function wxLineRows(s) {
    const out = [];
    if (s.wx === 'auto' || s.wx === 'sky') {
      const lr = el('div', 'sl-row sl-wxline');
      lr.append(el('span', null, 'THE WEATHER LINE SHOWS'));
      for (const [id, name] of WX_PARTS) {
        const on = !!s.wxLine[id], x = el('button', on ? 'on' : '', name);
        x.type = 'button'; x.setAttribute('aria-pressed', String(on));
        x.addEventListener('click', () => send({ wxLine: { [id]: !on } }));
        lr.append(x);
      }
      out.push(lr);
      out.push(pickRow('WEATHER LINE: WIND', WX_WINDS, s.wxLine.wind, v => send({ wxLine: { wind: v } })));
      const ur = pickRow('WEATHER LINE: UNITS', WX_UNITS.map(([id, n]) => [id, id === 'auto' && wxSet && wxSet.tempNow ? 'AUTO (' + wxSet.tempNow + ', ' + String(wxSet.unitsNow || '').toUpperCase() + ')' : n]), unitsPick(wxSet), sendUnits);
      ur.append(el('small', 'sl-hint', 'AUTO: °F and MPH in the US, °C and KM/H elsewhere. Example: ' + example(s.wxLine) + '.'));
      out.push(ur);
    }
    out.push(pickRow('WEATHER LINE: SIZE', WX_SIZES, s.wxSize, v => send({ wxSize: v })));
    return out;
  }
  function render() {
    if (!host) return;
    const s = box || clean(null);
    host.textContent = '';
    const d = el('details', 'sl');
    d.open = open;
    d.addEventListener('toggle', () => { open = d.open; if (open) { ask(true); askWx(); } });
    const sm = el('summary', null, 'SCREENS LOOK');
    sm.append(el('small', null, [PAINTS[s.paint].name, s.scale.toUpperCase() + (s.scale === 'huge' && s.huge !== 'none' ? ' + ' + (s.huge === 'tod' ? 'TIME OF DAY' : 'TIME OF DAY, ON NOW') : '') + (s.scale === 'huge' && s.wx !== 'none' ? ' + WEATHER' : ''), s.name || null].filter(Boolean).join(' · ')));
    d.append(sm);
    const b = el('div', 'sl-body');
    b.append(pickRow('COLOURS (RED AND AMBER STAY AS THEY ARE)', Object.keys(PAINTS).map(k => [k, PAINTS[k].name]), s.paint, v => send({ paint: v }), true));
    b.append(pickRow('LOOK (TRY-OUTS: TYPE AND FRAMES)', FACES, s.face, v => send({ face: v }))); // #225
    b.append(sizeRow(s)); // #210: each size with a picture of the screens at it

    b.append(pickRow('STAGE CLOCK', CLOCKS, s.clock, v => send({ clock: v })));
    // #218 what HUGE keeps besides the time left, ENDS and NEXT (only the STAGE CLOCK; any size but HUGE shows them anyway)
    const hr = pickRow('STAGE CLOCK AT HUGE ALSO SHOWS', HUGE_SHOWS, s.huge, v => send({ huge: v }));
    hr.classList.add('sl-huge');
    hr.append(el('small', 'sl-hint', s.scale === 'huge' ? 'Shown on the STAGE CLOCK now.' : 'For when SIZE is HUGE. NORMAL and BIG always show both.'));
    b.append(hr);
    // #219 WEATHER at HUGE: off, or where the line comes from. A source with nothing fresh shows nothing on the screen;
    // the one plain line about how to set it up is here, never on the screen.
    const wr = pickRow('STAGE CLOCK AT HUGE: WEATHER', HUGE_WX, s.wx, v => send({ wx: v }));
    wr.classList.add('sl-wx');
    wr.append(el('small', 'sl-hint', wxHint(s, wxState)));
    b.append(wr);
    if (s.wx !== 'none') b.append(...wxLineRows(s)); // #220
    const tv = el('div', 'sl-row');
    tv.append(el('span', null, 'TV MODE SHOWS'));
    for (const [id, name] of PARTS) {
      const on = !s.hide.includes(id), x = el('button', on ? 'on' : '', name);
      x.type = 'button'; x.setAttribute('aria-pressed', String(on));
      x.addEventListener('click', () => send({ show: { [id]: !on } }));
      tv.append(x);
    }
    b.append(tv);
    const nr = el('form', 'sl-row');
    nr.append(el('span', null, 'NAME UP TOP (EMPTY: GHOST LINK)'));
    const inp = el('input'); inp.value = s.name; inp.maxLength = NAME_MAX; inp.placeholder = 'GHOST LINK'; inp.autocapitalize = 'characters';
    inp.setAttribute('aria-label', 'Name up top on the screens');
    const sv = el('button', null, 'SAVE'); sv.type = 'submit';
    nr.append(inp, sv);
    nr.addEventListener('submit', e => { e.preventDefault(); send({ name: inp.value }); });
    b.append(nr);
    b.append(el('div', 'note', 'For every house screen: TV MODE, STAGE CLOCK, NEXT UP, CREW SCREEN. One screen can differ: add ?paint=warm, ?scale=big, ?huge=tod or ?wx=auto to its link.'));
    const sy = el('div', 'sl-say' + (sayWarn ? ' warn' : ''), sayText); sy.setAttribute('role', 'status');
    b.append(sy);
    d.append(b);
    host.append(d);
  }
  if (host) { try { render(); ask(true); } catch (e) { /* the SCREENS buttons stay as they were */ } }

  return Object.assign({}, pure, { boost: () => boostFor(cur), current: () => cur, ask, mock });
})();
if (typeof module !== 'undefined') module.exports = ScreenLook;
