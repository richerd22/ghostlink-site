'use strict';
// WHO IS A PERSON (DECISIONS #184): the dashboard's twin of core/DjNames.java. One definition of "this set label is not
// a DJ's name" ("SET 2", SOUNDCHECK, "NEXT DJ", a recording's "set", "(no DJ set)", PRACTICE, DJ 2, TBA, blank ...), of
// when two spellings are one DJ, and of the label an unnamed set shows ("SET 2 · NO NAME YET"). Pure; the same
// answers as the box for every case in src/test/resources/djnames/cases.json (DjNamesTest runs both).
const DjNames = (() => {
  const NO_NAME = 'NO NAME YET';
  const MADE_UP = new RegExp('^(SOUND ?CHECK|LINE ?CHECK|PRACTICE|PRACTISE|REHEARSAL|TEST|TESTING|NEXT DJ|SET|SETS?|DJ|DJS|THE DJ|A DJ|UNKNOWN|UNKNOWN DJ|UNNAMED|NO NAME|NO NAME YET|SET NO NAME YET|NONE|N A|NA'
    + '|NOT SET|NO DJ|NO DJ SET|TBA|TBD|TBC|OPEN DECKS|B2B|VS|EVERYONE|EVERYONE ON THE DECKS'
    + '|(SET|DJ|DECK|PLAYER|USB|ACT|SLOT) ?#? ?\\d+( NO NAME YET)?|\\d+ (SET|DJ)|[\\d :.]+( ?[AP]M)?'
    // #186: a role or a stand-in on its own is a slot, not one person (the same list as DjNames.java)
    + '|(VERY )?(SPECIAL |SECRET |MYSTERY |SURPRISE )?GUESTS?( DJS?| ?\\d+)?|(SECRET|MYSTERY|SURPRISE) (DJ|SET|ACT)|RESIDENTS?( DJS?)?|(([+&]|AND) ?)?FRIENDS?|NOBODY|NO ONE|NOONE|ANON|ANONYMOUS|SOMEONE|SOMEBODY|WHOEVER|ANYONE|VARIOUS( ARTISTS| DJS)?|TO BE (ANNOUNCED|CONFIRMED)|MORE TBA)$');
  const NOT_SHOW = /^(SOUND ?CHECK|LINE ?CHECK|PRACTICE|PRACTISE|REHEARSAL|TEST|TESTING)$/;
  const flat = s => s == null ? '' : String(s).toUpperCase().replace(/[\s_\-·|/\\.,:;!?*'"`]+/g, ' ').replace(/^[\s(\[]+|[\s)\]]+$/g, '').trim().replace(/\s+/g, ' ');
  function isPlaceholder(dj) {
    if (dj == null || !String(dj).trim()) return true;
    const t = String(dj).trim();
    if (t.charAt(0) === '(') return true;
    const f = flat(t);
    return !f || MADE_UP.test(f);
  }
  const notTheShow = dj => dj != null && NOT_SHOW.test(flat(dj));
  function setNumber(dj) {
    const m = /^(?:SET|DJ) ?#? ?(\d{1,3})(?: NO NAME YET)?$/.exec(flat(dj));
    return m ? +m[1] : 0;
  }
  function key(dj) {
    if (isPlaceholder(dj)) return '';
    let k = String(dj).trim().toLowerCase().replace(/[^\p{L}\p{N}&+]+/gu, ' ').trim();
    if (k.startsWith('dj ') && k.length > 3) k = k.slice(3);
    return k.replace(/ /g, '');
  }
  function people(dj) {
    const out = [];
    if (dj == null) return out;
    for (const p of String(dj).trim().split(/\s+(?:[bB]2[bB]|[bB]3[bB]|[vV][sS]\.?|[xX])\s+/)) {
      const t = p.trim();
      if (!isPlaceholder(t) && !out.some(o => key(o) === key(t))) out.push(t);
    }
    return out;
  }
  const isPerson = dj => people(dj).length > 0;
  /** The label a set shows: a real name as typed; SOUNDCHECK / PRACTICE as they are; else "SET 2 · NO NAME YET". */
  function label(dj, setNo) {
    if (isPerson(dj)) return String(dj).trim();
    if (notTheShow(dj)) return flat(dj);
    const n = setNumber(dj) || setNo || 0;
    return (n > 0 ? 'SET ' + n : 'SET') + ' · ' + NO_NAME;
  }
  /** Each track's set number in the night (1, 2, 3 ... ; 0 inside SOUNDCHECK / PRACTICE). list = oldest first. */
  function setNumbers(list) {
    const out = [], k = d => (d || '').trim().toLowerCase();
    let n = 0, prev;
    for (const t of list || []) {
      if (prev === undefined || k(t.dj) !== prev) { prev = k(t.dj); if (!notTheShow(t.dj)) n++; }
      out.push(notTheShow(t.dj) ? 0 : n);
    }
    return out;
  }
  /**
   * A label for a line of text: a name as typed, SOUNDCHECK, "SET 2 · NO NAME YET", or NO NAME YET where the set's
   * number isn't known (#186: one wording everywhere; it used to say NO DJ SET here and NO NAME YET on PLAYED).
   */
  const show = dj => dj == null || !String(dj).trim() || String(dj).trim().charAt(0) === '(' ? NO_NAME
    : isPerson(dj) || notTheShow(dj) ? String(dj).trim() : label(dj, 0);
  /** The same after a "SET 3 · " the line already wrote: the name, SOUNDCHECK, or just NO NAME YET (never "SET 3 · SET 3"). */
  const bare = dj => isPerson(dj) || notTheShow(dj) ? String(dj).trim() : NO_NAME;
  return { show, bare, NO_NAME, isPlaceholder, isPerson, notTheShow, setNumber, key, people, label, setNumbers, flat };
})();
if (typeof module !== 'undefined') module.exports = DjNames;
