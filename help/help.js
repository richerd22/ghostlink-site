// GHOST LINK help center: search over every help page (read in the browser, no outside services) and COPY buttons.
// Add a line to PAGES when you add a page: [path from help/, title, group].
(function () {
  'use strict';

  var PAGES = [
    ["../start-here/index.html", "GETTING STARTED", "START"],
    ["../manual/index.html", "OWNER'S MANUAL", "MANUAL"],
    ["quick-start.html", "QUICK START", "START"],
    ["guide.html", "USER'S GUIDE", "GUIDE"],
    ["new-unit.html", "NEW UNIT", "START"],
    ["desktop.html", "GHOST LINK FOR MAC", "START"],
    ["desktop.html#screen-out", "GHOST LINK FOR MAC: SCREEN OUT", "START"],
    ["desktop.html#send-a-playlist", "GHOST LINK FOR MAC: SEND A PLAYLIST", "START"],
    ["../download/index.html", "DOWNLOAD GHOST LINK FOR MAC", "START"],
    ["../apps/index.html", "APPS: BROWSER, MAC, HARD STOP", "START"],
    ["../solved/index.html", "WHAT DO YOU RUN? YOUR PROBLEM, SOLVED", "SOLVED"],
    ["../solved/studio/index.html", "YOU RUN A STUDIO", "SOLVED"],
    ["../solved/nightclub/index.html", "YOU RUN A NIGHTCLUB", "SOLVED"],
    ["../solved/bar/index.html", "YOU RUN A BAR OR A LOUNGE", "SOLVED"],
    ["../solved/karaoke/index.html", "YOU RUN KARAOKE NIGHTS", "SOLVED"],
    ["../solved/festival/index.html", "YOU RUN A FESTIVAL OR A MULTI-STAGE DAY", "SOLVED"],
    ["../solved/private-events/index.html", "YOU DJ WEDDINGS AND PRIVATE EVENTS", "SOLVED"],
    ["../solved/radio/index.html", "YOU RUN A RADIO STATION OR A STREAM", "SOLVED"],
    ["../solved/content/index.html", "YOU MAKE CONTENT FROM YOUR SETS", "SOLVED"],
    ["../solved/dj-school/index.html", "YOU TEACH DJING", "SOLVED"],
    ["../solved/fitness/index.html", "YOU TEACH A FITNESS CLASS", "SOLVED"],
    ["../solved/open-mic/index.html", "YOU HOST AN OPEN MIC", "SOLVED"],
    ["../solved/listening-party/index.html", "YOU HOST LISTENING PARTIES", "SOLVED"],
    ["../solved/jam/index.html", "YOU WANT TO JAM OVER THE DECKS", "SOLVED"],
    ["../solved/lights-visuals/index.html", "YOU RUN LIGHTS OR VISUALS", "SOLVED"],
    ["../solved/laptop-dj/index.html", "YOU PLAY FROM A LAPTOP, OR ON TOUR", "SOLVED"],
    ["../solved/crew/index.html", "YOU LEAD THE CREW OR SECURITY", "SOLVED"],
    ["../solved/no-box/index.html", "NO BOX, JUST A MAC", "SOLVED"],
    ["../solved/mobile-dj/index.html", "YOU'RE A MOBILE DJ", "SOLVED"],
    ["../solved/one-night/index.html", "ONE NIGHT, START TO FINISH", "SOLVED"],
    ["how-to/new-venue.html", "FIRST NIGHT AT A NEW VENUE: WHAT HAPPENS, WHAT TO CHECK", "HOW TO"],
    ["how-to/venue-wifi.html", "ADD A VENUE'S WI-FI", "HOW TO"],
    ["how-to/wifi-mode.html", "PICK THE WI-FI MODE", "HOW TO"],
    ["how-to/plan-a-night.html", "PLAN A NIGHT", "HOW TO"],
    ["how-to/name-a-set.html", "NAME A SET OR SAY WHOSE USB", "HOW TO"],
    ["how-to/share-the-tracklist.html", "SHARE THE TRACKLIST", "HOW TO"],
    ["how-to/get-the-tracklist.html", "GET THE TRACKLIST OR PLAYLIST", "HOW TO"],
    ["how-to/back-up-the-box.html", "BACK UP THE BOX", "HOW TO"],
    ["how-to/black-box.html", "DOWNLOAD THE BLACK BOX", "HOW TO"],
    ["how-to/night-presets.html", "NIGHT PRESETS AND ALL SETTINGS", "HOW TO"],
    ["how-to/ask-the-dj.html", "ASK THE DJ: SONG REQUESTS", "HOW TO"],
    ["how-to/karaoke.html", "KARAOKE AND A REQUEST LINE", "HOW TO"],
    ["how-to/update-the-box.html", "UPDATE THE BOX: UPDATES, AUTO-UPDATE, GO BACK", "HOW TO"],
    ["how-to/sell-or-hand-on.html", "HAND OVER: SELLING IT, GIVING IT AWAY, STARTING OVER", "HOW TO"],
    ["how-to/crew-code.html", "GIVE THE CREW CODE", "HOW TO"],
    ["how-to/restart-reading.html", "RESTART READING A DECK", "HOW TO"],
    ["how-to/turn-it-off.html", "TURN IT OFF", "HOW TO"],
    ["how-to/share-the-dashboard.html", "SHARE THE DASHBOARD", "HOW TO"],
    ["how-to/watch-from-home.html", "WATCH FROM HOME", "HOW TO"],
    ["how-to/share-links.html", "SHARE LINKS", "HOW TO"],
    ["how-to/buttons-and-tools.html", "BUTTONS AND TOOLS (API KEYS, COMPANION)", "HOW TO"],
    ["how-to/listen-only.html", "MAKE IT GO QUIET", "HOW TO"],
    ["how-to/drop-in.html", "DROP IN AND CHORUS IN: THE DROP COUNTDOWN", "HOW TO"],
    ["how-to/record-a-set.html", "RECORD A SET", "HOW TO"],
    ["how-to/studio.html", "RECORD YOUR OWN SET (STUDIO)", "HOW TO"],
    ["how-to/take-your-set.html", "TAKE YOUR SET HOME", "HOW TO"],
    ["how-to/stems.html", "STEMS: EACH MIXER CHANNEL AS ITS OWN FILE, MULTITRACK, MIC, USB DRIVE", "HOW TO"],
    ["how-to/files.html", "FILES: EVERY RECORDING BY NIGHT, DOWNLOAD, COPY TO A USB DRIVE, DELETE", "HOW TO"],
    ["how-to/studio.html#takes", "STUDIO TAKES: COMPARE TWO TAKES (A / B), STAR THE BEST, NOTES", "HOW TO"],
    ["how-to/radio.html", "RADIO: SHOWS, ON AIR AND A PLAY LOG", "HOW TO"],
    ["how-to/open-mic.html", "OPEN MIC: A TIMER FOR EACH ACT", "HOW TO"],
    ["how-to/b2b-battle.html", "B2B AND BATTLES: ROUNDS AND A CROWD VOTE", "HOW TO"],
    ["how-to/fitness-class.html", "FITNESS CLASSES: A BPM ZONE AND AN INTERVAL TIMER", "HOW TO"],
    ["how-to/listening-party.html", "LISTENING PARTIES: EACH TRACK ON THE TV", "HOW TO"],
    ["how-to/all-my-boxes.html", "ALL MY BOXES: EVERY BOX ON ONE PAGE", "HOW TO"],
    ["how-to/mobile-dj.html", "MOBILE DJ: THE GEAR LIST AND THE ROOM CARD", "HOW TO"],
    ["how-to/share-card.html", "SHARE CARD: A PICTURE OF THE NIGHT", "HOW TO"],
    ["how-to/soundcheck-day.html", "SOUNDCHECK DAY: THE LOAD-IN CHECKLIST", "HOW TO"],
    ["how-to/laptop-djs.html", "LAPTOP DJS: BPM BY EAR", "HOW TO"],
    ["how-to/tempo-sources.html", "TEMPO SOURCES: A BETTER BPM (NOT SURE, FIX THE BPM, LINK LISTEN, MIDI CLOCK IN)", "HOW TO"],
    ["how-to/lights-and-visuals.html", "HOOK UP LIGHTS AND VISUALS", "HOW TO"],
    ["how-to/lights.html", "LIGHTS: A LED STRIP OR DMX LIGHTS FROM THE MUSIC", "HOW TO"],
    ["how-to/lights-listen.html", "LIGHTS LISTEN: READ THE LIGHTING DESK'S COLOURS", "HOW TO"],
    ["how-to/lights-feed.html", "LIGHTS FEED: VISUALS, LIGHTING DESKS, TIMECODE, MIDI", "HOW TO"],
    ["how-to/timecode.html", "TIMECODE FOR A LIGHTING DESK", "HOW TO"],
    ["how-to/midi-out.html", "MIDI OUT: CLOCK, NOTES AND CC", "HOW TO"],
    ["how-to/usb-panel.html", "USB PANEL: A HARD STOP PANEL ON THE BOX'S USB", "HOW TO"],
    ["how-to/record-with-a-sound-card.html", "RECORD THE MIX WITH A USB SOUND CARD", "HOW TO"],
    ["how-to/announcements.html", "PLAY ANNOUNCEMENTS FROM THE BOX", "HOW TO"],
    ["how-to/player.html", "THE PLAYER: THE BOX PLAYS YOUR MUSIC", "HOW TO"],
    ["how-to/dead-air-safety-net.html", "DEAD AIR SAFETY NET", "HOW TO"],
    ["how-to/planned-silence.html", "PLANNED SILENCE: A COUNTDOWN WITHOUT DEAD AIR", "HOW TO"],
    ["how-to/cues-and-carts.html", "CUE LIST AND CART WALL", "HOW TO"],
    ["how-to/karaoke-lyrics.html", "KARAOKE WITH LYRICS", "HOW TO"],
    ["how-to/any-screen.html", "SEND TO A SCREEN: ANY TV, LED WALL, PROJECTOR, OBS, RESOLUME", "HOW TO"],
    ["how-to/mix-view.html", "MIX VIEW AND YOUR OWN DISPLAY", "HOW TO"],
    ["how-to/overview.html", "OVERVIEW: EVERY DECK'S WHOLE TRACK (ZOOMED OUT)", "HOW TO"],
    ["how-to/which-network.html", "WHICH NETWORK: THE STAFF NETWORK, NOT GUEST WI-FI", "HOW TO"],
    ["how-to/crossovers.html", "THE PLAYER IN YOUR OTHER MODES: BAR, EVENTS, OPEN MIC, STUDIO, RADIO", "HOW TO"],
    ["how-to/with-resolume.html", "USING GHOST LINK WITH RESOLUME", "APPS"],
    ["how-to/with-magicq.html", "USING GHOST LINK WITH CHAMSYS MAGICQ", "APPS"],
    ["how-to/with-grandma3.html", "USING GHOST LINK WITH GRANDMA3", "APPS"],
    ["how-to/with-qlab.html", "USING GHOST LINK WITH QLAB", "APPS"],
    ["how-to/luma.html", "USING GHOST LINK WITH LUMA", "APPS"],
    ["how-to/with-obs.html", "USING GHOST LINK WITH OBS", "APPS"],
    ["how-to/works-beside.html", "WORKS BESIDE: TITAN, MADRIX, QUICKSHOW, ANY APP WITH A WINDOW", "APPS"],
    ["how-to/with-titan.html", "AVOLITES TITAN: WORKS BESIDE", "APPS"],
    ["how-to/with-madrix.html", "MADRIX: WORKS BESIDE", "APPS"],
    ["how-to/with-quickshow.html", "QUICKSHOW: WORKS BESIDE", "APPS"],
    ["how-to/stop-at-curfew.html", "STOP THE MUSIC AT CURFEW", "HOW TO"],
    ["how-to/music-at-this-venue.html", "SET A VENUE'S MUSIC NOTES", "HOW TO"],
    ["how-to/all-nights.html", "LOOK BACK AT EVERY NIGHT", "HOW TO"],
    ["how-to/arcade.html", "PLAY BOO'S ARCADE", "HOW TO"],
    ["how-to/send-a-crew-call.html", "SEND A CREW CALL", "HOW TO"],
    ["how-to/stage-clock.html", "STAGE CLOCK, NEXT UP, SET NOTES", "HOW TO"],
    ["how-to/themes.html", "THEMES AND VENUE LOOK", "HOW TO"],
    ["how-to/night-safety.html", "NIGHT SAFETY: SHOW STOP, HOLD, CURFEW LADDER, DOOR COUNT", "HOW TO"],
    ["how-to/weather.html", "WEATHER: WIND, GUSTS, THUNDER, HOLD?", "HOW TO"],
    ["how-to/what-kind-of-night.html", "WHAT KIND OF NIGHT? EVERY USE CASE", "HOW TO"],
    ["how-to/end-of-night.html", "THE END OF NIGHT CARD", "HOW TO"],
    ["how-to/the-night-in-order.html", "WHAT HAPPENED TONIGHT, IN ORDER: THE NIGHT SO FAR, MUSIC IN THE ROOM, EARLY MUSIC, NEEDS YOU", "HOW TO"],
    ["how-to/spare.html", "A SPARE BOX", "HOW TO"],
    ["how-to/private-event.html", "A PRIVATE EVENT: RUN OF SHOW, MUST PLAY, DO NOT PLAY", "HOW TO"],
    ["how-to/noise-log.html", "A NOISE LOG: THE LEVEL EVERY MINUTE", "HOW TO"],
    ["how-to/bar.html", "BAR / BACKGROUND MUSIC: A CEILING, QUIET HOURS", "HOW TO"],
    ["how-to/holiday-looks.html", "HOLIDAY LOOKS: A SMALL TOUCH ON THE GHOST", "HOW TO"],
    ["how-to/room-posters.html", "ROOM POSTERS: SIGNS ON THE TVS", "HOW TO"],
    ["how-to/jam-on-your-phone.html", "JAM ON YOUR PHONE: PADS IN KEY, SOUND PRESETS, DRUM MACHINE, THE BAND, TAKE OVER, TAP 4 TIMES ON THE KICK, I KNOW THIS", "HOW TO"],
    ["how-to/play-along.html", "PLAY ALONG: THE GHOST BAND, BASS CHORDS ARP DRUMS, IN KEY, TAKE OVER A PART", "HOW TO"],
    ["how-to/the-box-plays.html", "THE BOX PLAYS: ITS OWN SOUND ON THE PA, USB SOUND CARD, LEVEL CAP, STOP", "HOW TO"],
    ["how-to/jam-sound.html", "SOUND: SHAPE THE SYNTH, ROOM MOVES, PRESETS, RANDOMIZE, LEVEL CAP", "HOW TO"],
    ["how-to/jam-pads.html", "PADS: PASS THE PHONE, NOTES IN KEY, PADS LINK", "HOW TO"],
    ["how-to/ghost-drummer.html", "GHOST DRUMMER: DRUMS FROM THE TRACK, FILLS, ROLL, GROOVES", "HOW TO"],
    ["how-to/ghost-takes.html", "GHOST TAKES: KEEP WHAT YOU PLAYED, HOLD ON, .MID", "HOW TO"],
    ["how-to/fm-1-setup.html", "FM-1 SETUP: THE BUTTON TO PRESS, LIT; KEY, KNOBS AND BASS CHECKS", "HOW TO"],
    ["how-to/jam-games.html", "GAMES ON THE BEAT: HIT THE ONE, CALL AND RESPONSE, SCENES, ANY MIDI CONTROLLER", "HOW TO"],
    ["how-to/jam-with-the-decks.html", "JAM WITH THE DECKS: A SYNTH OR DRUM MACHINE THAT FOLLOWS THE DJ, THE KEY, MIDI CLOCK", "HOW TO"],
    ["how-to/your-way.html", "MAKE IT YOUR WAY: CALMER SCREENS, NEEDS YOU, TIPS, TV BPM WORDS, TILES", "HOW TO"],
    ["how-to/your-year.html", "YOUR YEAR: THE BOX'S OWN YEAR, YEAR IN REVIEW, RECAP, PICTURE TO POST", "HOW TO"],
    ["how-to/midnight-countdown.html", "MIDNIGHT COUNTDOWN: NEW YEAR'S EVE ON EVERY SCREEN", "HOW TO"],
    ["how-to/midnight-countdown.html#first-track", "FIRST TRACK OF THE YEAR: THE FIRST SONG OF 2027, REMEMBERED", "HOW TO"],
    ["how-to/midnight-countdown.html#year-on-the-tv", "THE YEAR ON THE TV: THE BOX'S YEAR AFTER HAPPY NEW YEAR", "HOW TO"],
    ["how-to/my-screen.html", "MY SCREEN: THE TILES THAT MATTER TONIGHT, WHOLE NAMES, SAVED IDS", "HOW TO"],
    ["how-to/house-screen.html", "HOUSE SCREEN: YOUR SLIDES, SPECIALS, WI-FI ON THE TVS, TONIGHT, COUNTER CARD", "HOW TO"],
    ["how-to/cameras.html", "CAMERAS: RECORD VIDEO WITH THE SET, WEBCAM, HDMI CAPTURE, NETWORK CAMERA, PHONE, CAMERAS ON SIGN, CAMERA WALL, FRAMING CHECK, BOOTH CAM ON THE TV, CAMERA HUB, OBS, RESOLUME, VLC, PHONE CAMS, ROLES", "HOW TO"],
    ["how-to/replay-buffer.html", "REPLAY BUFFER: SAVE THE LAST 2 MINUTES ON EVERY CAMERA", "HOW TO"],
    ["how-to/crowd-moving.html", "CROWD MOVING: HOW MUCH THE DANCE FLOOR MOVES", "HOW TO"],
    ["how-to/time-lapse.html", "TIME-LAPSE OF THE NIGHT, LOAD-IN / LOAD-OUT PHOTOS", "HOW TO"],
    ["how-to/go-live-camera.html", "GO LIVE WITH A CAMERA: YOUTUBE, TWITCH, RTMP, STREAM KEY, LIVESTREAM THE SET", "HOW TO"],
    ["how-to/multicam.html", "MULTICAM DIRECTOR: CAMERA ROLES, MULTI CAMERA CUT, ANGLES, PICTURE IN PICTURE, SPLIT SCREEN, GRID, LOGO, LOWER THIRD, INTRO, OUTRO, EDIT THE CUT, LIVE DIRECTOR, AUTO SYNC, HIGHLIGHTS, NIGHT IN 60 SECONDS, DJ PACK, SINGER PACK, ACT PACK", "HOW TO"],
    ["how-to/events-out.html", "EVENTS OUT: WEBHOOKS AND OBS", "HOW TO"],
    ["how-to/practice.html", "PRACTICE", "HOW TO"],
    ["how-to/whats-tonight.html", "WHAT'S TONIGHT? PICK A MODE, QR POSTERS", "HOW TO"],
    ["how-to/hide-what-i-dont-use.html", "HIDE WHAT I DON'T USE", "HOW TO"],
    ["how-to/after-the-night.html", "AFTER THE NIGHT", "HOW TO"],
    ["how-to/after-the-night.html#videos", "SET VIDEOS, DROP CLIPS, MULTICAM AFTER THE NIGHT", "HOW TO"],
    ["how-to/after-the-night.html#pack", "CONTENT PACK: YOUTUBE, SHORTS / REELS, PODCAST / MIXCLOUD, SQUARE", "HOW TO"],
    ["new-venue.html", "FIRST NIGHT AT A NEW VENUE", "START"],
    ["troubleshooting.html", "SOMETHING'S WRONG", "FIXES"],
    ["gear.html", "GEAR TO BUY", "START"],
    ["plays-well-with.html", "PLAYS WELL WITH: GEAR TRIED WITH GHOST LINK, SYNTHS, DRUM MACHINES, MIDI, LINK APPS", "START"],
    ["mixers/index.html", "MIXERS AND GEAR: EVERY MODEL", "START"],
    ["roles/dj.html", "FOR THE DJ", "BY ROLE"],
    ["roles/photo.html", "FOR PHOTO AND VIDEO", "BY ROLE"],
    ["roles/vj.html", "FOR VISUALS", "BY ROLE"],
    ["roles/lights.html", "FOR LIGHTS", "BY ROLE"],
    ["roles/tech.html", "FOR THE TECH", "BY ROLE"],
    ["roles/manager.html", "FOR THE MANAGER", "BY ROLE"],
    ["roles/sound.html", "FOR SOUND", "BY ROLE"],
    ["roles/host.html", "FOR THE HOST", "BY ROLE"],
    ["roles/fx.html", "FOR FX", "BY ROLE"],
    ["how-to/index.html", "HOW TO", "HOW TO"],
    ["faq.html", "FAQ", "FAQ"],
    ["known-issues.html", "KNOWN ISSUES", "ISSUES"],
    ["hard-stop.html", "USING IT WITH HARD STOP", "HARD STOP"],
    ["advance/for-djs.html", "FOR DJS", "ADVANCE KIT"],
    ["advance/for-photo.html", "FOR PHOTO AND VIDEO", "ADVANCE KIT"],
    ["advance/for-crew.html", "FOR LIGHTS, VISUALS AND SOUND", "ADVANCE KIT"],
    ["advance/for-bar.html", "FOR BAR AND SECURITY", "ADVANCE KIT"],
    ["advance/for-venues.html", "FOR VENUES", "ADVANCE KIT"],
    ["advance/for-first-time.html", "FIRST TIME SEEING THIS BOX?", "ADVANCE KIT"],
    ["advance/index.html", "ADVANCE KIT", "ADVANCE KIT"],
    ["advance/venue-to-headliner.html", "VENUE → HEADLINER", "ADVANCE KIT"],
    ["advance/venue-to-opener.html", "VENUE → OPENER", "ADVANCE KIT"],
    ["advance/venue-to-local-dj.html", "VENUE → LOCAL DJ", "ADVANCE KIT"],
    ["advance/venue-to-photographer.html", "VENUE → PHOTOGRAPHER", "ADVANCE KIT"],
    ["advance/venue-to-crew.html", "VENUE → LD / VJ / FOH", "ADVANCE KIT"],
    ["advance/venue-to-bar-security.html", "VENUE → BAR / SECURITY", "ADVANCE KIT"],
    ["advance/tour-to-venue.html", "TOUR → VENUE", "ADVANCE KIT"],
    ["advance/tour-to-opener.html", "TOUR → OPENER", "ADVANCE KIT"],
    ["advance/tour-to-local-crew.html", "TOUR → LOCAL CREW", "ADVANCE KIT"],
    ["advance/dj-to-venue.html", "DJ → VENUE", "ADVANCE KIT"],
    ["advance/anyone-to-first-time.html", "ANYONE → FIRST TIME SEEING THIS BOX", "ADVANCE KIT"]
  ];

  var me = document.currentScript && document.currentScript.src;
  var ROOT = me ? me.replace(/help\.js(\?.*)?$/, '') : '';

  // ---------- COPY buttons ----------
  function copyText(text, btn) {
    function done() { var t = btn.textContent; btn.textContent = 'COPIED'; setTimeout(function () { btn.textContent = t; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', '');
      t.style.position = 'absolute'; t.style.left = '-9999px';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      t.remove();
    }
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (b) {
    b.addEventListener('click', function () {
      var el = document.getElementById(b.getAttribute('data-copy'));
      if (el) copyText(el.textContent, b);
    });
  });

  // ---------- search ----------
  var q = document.getElementById('q');
  if (!q) return;
  var out = document.getElementById('results'), msg = document.getElementById('qmsg');
  var docs = null, loading = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clean(s) { return (s || '').replace(/\s+/g, ' ').trim(); }
  function norm(s) { return s.toLowerCase().replace(/[-\u2010\u2011]/g, ''); } // "wifi" finds Wi-Fi

  // #317: bin/site writes search.json (every help, FAQ question, case page and manual chapter, one small file). One
  // fetch instead of one per page. An old build without it falls back to reading the pages (pages()).
  function load() {
    if (loading) return loading;
    loading = fetch(ROOT + 'search.json').then(function (r) { if (!r.ok) throw new Error('no index'); return r.json(); }).then(function (list) {
      if (!list || !list.length) throw new Error('empty index');
      docs = list.map(function (e) { return { url: e.u, title: e.t, head: e.h, group: e.g, text: e.x }; });
      return docs;
    }).catch(pages);
    return loading;
  }

  // Read each page once and split it into its sections (one per h2), so a result jumps to the right place.
  function pages() {
    return Promise.all(PAGES.map(function (p) {
      return fetch(ROOT + p[0]).then(function (r) { return r.ok ? r.text() : ''; }).then(function (text) {
        var d = new DOMParser().parseFromString(text, 'text/html');
        var art = d.querySelector('article');
        var list = [];
        if (!art) return list;
        var cur = { url: p[0], title: p[1], head: '', text: '' };
        list.push(cur);
        Array.prototype.forEach.call(art.children, function (el) {
          if (el.tagName === 'H1') return;
          if (el.tagName === 'H2') {
            cur = { url: p[0] + (el.id ? '#' + el.id : ''), title: p[1], head: clean(el.textContent), text: '' };
            list.push(cur);
          } else if (el.tagName === 'SECTION' && el.id && el.querySelector('h2')) { // the manual: one section per chapter
            var h = el.querySelector('h2');
            cur = { url: p[0] + '#' + el.id, title: p[1], head: clean(h.textContent).replace(/^\d+\s*/, ''), text: clean(el.textContent.replace(h.textContent, '')) };
            list.push(cur);
          } else cur.text += ' ' + clean(el.textContent);
        });
        return list;
      }).catch(function () { return []; });
    })).then(function (all) {
      docs = [].concat.apply([], all);
      if (!docs.length) msg.textContent = 'Search works on the website. The sections are listed below.';
      return docs;
    });
  }

  function search(text) {
    var terms = norm(text).split(/\s+/).filter(function (t) { return t.length > 1; });
    if (!terms.length) { out.innerHTML = ''; msg.textContent = ''; return; }
    var hits = [];
    docs.forEach(function (d) {
      var title = norm(d.title + ' ' + d.head), body = norm(d.text), score = 0;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], inT = title.indexOf(t) >= 0, n = body.split(t).length - 1;
        if (!inT && !n) return;
        score += (inT ? 6 : 0) + Math.min(n, 5);
      }
      if (!d.head && !d.text.trim()) return;
      hits.push({ d: d, score: score });
    });
    hits.sort(function (a, b) { return b.score - a.score; });
    hits = hits.slice(0, 12);
    msg.textContent = hits.length ? '' : 'Nothing for "' + text + '". Try one word, like wi-fi or played.';
    out.innerHTML = hits.map(function (h) {
      var d = h.d, body = d.text, at = -1;
      var pats = terms.map(function (t) { return t.split('').map(function (c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('-?'); });
      pats.some(function (p) { var m = new RegExp(p, 'i').exec(body); at = m ? m.index : -1; return at >= 0; });
      var start = Math.max(0, at - 50), snip = (start ? '...' : '') + body.slice(start, start + 150) + (body.length > start + 150 ? '...' : '');
      var safe = esc(snip);
      pats.forEach(function (p) { safe = safe.replace(new RegExp('(' + p + ')', 'ig'), '<mark>$1</mark>'); });
      return '<li><a href="' + esc(d.url) + '"><b>' + (d.group ? '<small class="qg">' + esc(d.group) + '</small> ' : '') + esc((d.head && d.group && d.title.toUpperCase() === d.group ? '' : d.title + (d.head ? ' · ' : '')) + (d.head || '')) + '</b><span>' + safe + '</span></a></li>';
    }).join('');
  }

  var timer = null;
  function run() {
    var v = q.value.trim();
    if (!v) { out.innerHTML = ''; msg.textContent = ''; return; }
    if (docs) return search(v);
    msg.textContent = 'Reading the help pages...';
    load().then(function () { if (docs.length) { msg.textContent = ''; search(q.value.trim()); } });
  }
  q.addEventListener('focus', load, { once: true });
  q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 120); });
  var pre = new URLSearchParams(location.search).get('q');
  if (pre) { q.value = pre; run(); }
})();
