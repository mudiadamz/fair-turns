// Reading what people paste: the list of names, and the lines about who can't on which day.
// What is not surely understood is told, never guessed. (No lookbehind in the patterns: iPhones before iOS 16.4 fail on it.)
const Reading = (() => {
  const { WEEKDAYS, slotLabel } = typeof require === 'function' ? require('./sharing.js') : Sharing;
  const MAX_NAMES = 100;

  const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\uFE0E\uFE0F\u20E3]/g;
  const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]/gu;
  const LIST_MARK = /^(?:\(?\d{1,3}\s*[.):-]\s*|\d{1,3}(?:\s+|$)|[-–—•·◦‣>]\s*)+/;

  const tidy = text => text.normalize('NFC').replace(INVISIBLE, '').replace(EMOJI, ' ').replace(/[*_~]/g, ' ')
    .replace(/\s+/g, ' ').trim().replace(LIST_MARK, '').replace(/[\s,;]+$/, '');
  const sameKey = name => name.toLowerCase();

  // answers: { 'budi': 'same' | 'different' } for names that are in the list more than once.
  // Gives names (each one unique), and the problems to tell.
  function readNames(text, answers = {}) {
    let lines = text.split(/\r\n|\r|\n/).map(tidy).filter(line => /[\p{L}\p{N}]/u.test(line));
    if (lines.length && lines[0].endsWith(':')) lines = lines.slice(1);
    if (lines.length === 1 && lines[0].includes(',')) lines = lines[0].split(',').map(tidy).filter(Boolean);

    const seen = new Set();
    const all = lines.filter(name => {
      const key = sameKey(name), again = seen.has(key);
      seen.add(key);
      return !(again && answers[key] === 'same');
    });
    const kept = all.slice(0, MAX_NAMES), problems = [];
    if (all.length > MAX_NAMES) problems.push({ type: 'tooManyNames', max: MAX_NAMES });

    const count = new Map();
    for (const name of kept) count.set(sameKey(name), (count.get(sameKey(name)) || 0) + 1);
    const taken = new Set(kept.map(sameKey)), number = new Map();
    const names = kept.map(name => {
      const key = sameKey(name);
      if (count.get(key) === 1) return name;
      let n = number.get(key) || 0, label;
      do label = `${name} (${++n})`; while (taken.has(sameKey(label)));
      number.set(key, n);
      return label;
    });
    for (const [key, times] of count) {
      if (times > 1 && answers[key] !== 'different') problems.push({ type: 'sameName', key, name: kept.find(n => sameKey(n) === key), count: times });
    }
    if (names.length === 1) problems.push({ type: 'oneName' });
    return { names, problems };
  }

  // ---- who is meant
  const TITLES = /^(?:pak|bu|bapak|ibu|bpk) (?=.)/;
  const plain = name => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const untitled = name => plain(name).replace(TITLES, '');

  // Everyone the written name can mean, the surest way of reading first: the name as it stands, without Pak/Bu,
  // its first words, then any words in it ("Rizky" for Muhammad Rizky Ramadhan).
  function findPeople(written, people) {
    const full = plain(written), bare = untitled(written);
    if (!bare) return [];
    const ways = [
      p => sameKey(p) === sameKey(written), // "Budi S." and "Budi S" in one list are two people
      p => plain(p) === full,
      p => untitled(p) === bare,
      p => (untitled(p) + ' ').startsWith(bare + ' '),
      p => (' ' + untitled(p) + ' ').includes(' ' + bare + ' '),
    ];
    for (const fits of ways) {
      const found = people.filter(fits);
      if (found.length) return found;
    }
    return [];
  }

  // ---- which days
  const DAY_WORDS = new Map(Object.entries({
    senin: 0, senen: 0, sen: 0, selasa: 1, slasa: 1, sel: 1, rabu: 2, rebo: 2, rab: 2, kamis: 3, kemis: 3, kam: 3,
    jumat: 4, jumaat: 4, jum: 4, sabtu: 5, sab: 5, minggu: 6, ahad: 6, min: 6,
  }));
  const JOINING = new Set(['dan', 'sama', 'atau', 'juga', 'pas', 'tiap', 'setiap', 'hari', 'ya', 'aja', 'saja', 'doang', ',', '&', '/', '+', '.', ';', ':', '!']);
  const UNIT_WORDS = { weekday: [], day: ['ke', 'tanggal', 'tgl', 'puasa', 'ramadan', 'ramadhan'], week: ['ke', 'pekan', 'minggu'] };
  const UNTIL = new Set(['-', 'sampai', 'sampe', 'hingga', 'sd']);
  const PART_OF_DAY = new Set(['pagi', 'siang', 'sore', 'malam', 'malem']);

  // The keys of the days in the text, in the order written; null as soon as one word is not understood.
  function readDays(text, unit) {
    const words = text.toLowerCase()
      .replace(/jum ?['’‘`´]? ?at(?=[^\p{L}]|$)/gu, 'jumat').replace(/\([^)]*\)/g, ' ').replace(/[–—]/g, '-')
      .replace(/(^|\s)s ?[/.] ?d\.?(?=\s|$)/g, '$1sd').replace(/(^|\s)ke ?-? ?(?=\d)/g, '$1')
      .replace(/(^|[\s,])(?:soalnya|karena|karna|krn|sebab|gara-gara)(?=\s|$).*$/, '')
      .match(/\p{L}+|\d+|\S/gu) || [];
    const keys = [];
    let last = null, range = false, before = null;
    for (const word of words) {
      let key = null;
      if (unit === 'weekday') key = DAY_WORDS.has(word) ? DAY_WORDS.get(word) : null;
      else if (/^\d{1,3}$/.test(word)) key = Number(word);

      if (key !== null) {
        if (range) {
          if (unit !== 'weekday' && key < last) return null;
          for (let k = last; k !== key;) { k = unit === 'weekday' ? (k + 1) % 7 : k + 1; keys.push(k); }
        } else keys.push(key);
        last = key; range = false;
      } else if (UNTIL.has(word)) {
        if (last === null || range) return null;
        range = true;
      } else if (PART_OF_DAY.has(word)) {
        // "Jumat malam" is Friday; "malam Jumat" is the night before it, so that one is not read.
        if (unit !== 'weekday' || !DAY_WORDS.has(before)) return null;
      } else if (!JOINING.has(word) && !UNIT_WORDS[unit].includes(word)) return null;
      before = word;
    }
    return range ? null : [...new Set(keys)];
  }

  // ---- one line: a name, can't or only can, days
  const RULE_WORD = /(^|\s)(?:((?:ga|gak|gk|g|ngga|nggak|engga|enggak|tidak|tdk) ?(?:bisa|bs)|libur|berhalangan)|(bisanya(?: (?:cuma|cuman|hanya))?|(?:cuma|cuman|hanya) (?:bisa|bs)))(?=[\s,:]|$)/g;
  const trimEnds = text => text.replace(/^[\s,:=-]+|[\s,:=-]+$/g, '');

  function readLine(line, people, unit) {
    const found = [...line.toLowerCase().matchAll(RULE_WORD)];
    if (found.length !== 1) return null;
    const [match] = found, only = Boolean(match[3]);
    let name = trimEnds(line.slice(0, match.index)), days = readDays(line.slice(match.index + match[0].length), unit);
    if (!name || !days) return null;
    if (!days.length) { // "Budi hari Senin ga bisa", "Senin Budi ga bisa"
      const words = name.split(' ');
      if (people.some(p => plain(p) === plain(name))) return null;
      for (let i = 1; i < words.length && !days.length; i++) {
        const after = readDays(words.slice(i).join(' '), unit), ahead = readDays(words.slice(0, -i).join(' '), unit);
        if (after && after.length) { days = after; name = trimEnds(words.slice(0, i).join(' ')); }
        else if (ahead && ahead.length) { days = ahead; name = trimEnds(words.slice(-i).join(' ')); }
      }
      if (!days.length || !name) return null;
    }
    return { name, only, days };
  }

  // Gives cannot(person, slotKey) for the sharing out, the rules that count, and the problems to tell.
  // lineAt in a problem is the line's place in the text, so that a tap on an answer can rewrite that line.
  function readRules(text, people, slots, unit) {
    const rules = [], problems = [], outside = new Set(), inside = new Set(slots.map(s => s.key));
    text.split(/\r\n|\r|\n/).forEach((raw, lineAt) => {
      const line = tidy(raw);
      if (!line) return;
      const read = readLine(line, people, unit);
      if (!read) return problems.push({ type: 'unread', line, lineAt, unit });
      const who = findPeople(read.name, people);
      if (!who.length) return problems.push({ type: 'unknownName', name: read.name, lineAt });
      if (who.length > 1) return problems.push({ type: 'whichOne', name: read.name, people: who, lineAt });
      for (const key of read.days) if (!inside.has(key)) outside.add(key);
      rules.push({ person: who[0], only: read.only, days: read.days, lineAt });
    });
    if (slots.length && outside.size) problems.push({ type: 'notInSchedule', labels: [...outside].sort((a, b) => a - b).map(key => slotLabel(unit, key)) });

    // Two "cuma bisa" lines of one person add up: either day is fine.
    const never = new Map(), onlyOn = new Map();
    for (const { person, only, days } of rules) {
      const into = only ? onlyOn : never;
      into.set(person, new Set([...(into.get(person) || []), ...days]));
    }
    const cannot = (person, key) => Boolean((never.has(person) && never.get(person).has(key)) || (onlyOn.has(person) && !onlyOn.get(person).has(key)));
    return { rules, problems, cannot };
  }

  // ---- writing lines, for what is answered by a tap: the text stays the only place where rules are kept
  const LINE_BREAK = /\r\n|\r|\n/;

  // "Senin, Rabu", "hari 1-14, 20", "pekan 2": as readDays reads it back.
  function sayDays(keys, unit) {
    const sorted = [...keys].sort((a, b) => a - b);
    if (unit === 'weekday') return sorted.map(key => WEEKDAYS[key]).join(', ');
    const runs = [];
    for (const key of sorted) {
      const run = runs[runs.length - 1];
      if (run && key === run[1] + 1) run[1] = key;
      else runs.push([key, key]);
    }
    const parts = runs.map(([from, to]) => (from === to ? `${from}` : to === from + 1 ? `${from}, ${to}` : `${from}-${to}`));
    return `${unit === 'week' ? 'pekan' : 'hari'} ${parts.join(', ')}`;
  }
  const writeRule = (person, only, days, unit) => `${person} ${only ? 'cuma bisa' : 'ga bisa'} ${sayDays(days, unit)}`;

  // "Budi yang mana?" is answered: that line gets the whole name, the rest stays as it was typed.
  function chooseWho(text, lineAt, person, people, unit) {
    const lines = text.split(LINE_BREAK), raw = lines[lineAt] || '', read = readLine(tidy(raw), people, unit);
    if (!read) return text;
    const kept = raw.replace(read.name, () => person), again = readLine(tidy(kept), people, unit);
    const holds = again && again.only === read.only && String(again.days) === String(read.days)
      && String(findPeople(again.name, people)) === person;
    lines[lineAt] = holds ? kept : writeRule(person, read.only, read.days, unit);
    return lines.join('\n');
  }

  // One person's days are chosen by tapping: their lines become one line, where the first of them stood.
  // Who had a "cuma bisa" line keeps one, and days that are not in this schedule are not lost.
  function setBlocked(text, person, blocked, people, slots, unit) {
    const { rules, cannot } = readRules(text, people, slots, unit), keys = slots.map(s => s.key);
    if (keys.every(key => cannot(person, key) === blocked.includes(key))) return text;
    const mine = rules.filter(rule => rule.person === person), free = keys.filter(key => !blocked.includes(key));
    const only = mine.some(rule => rule.only) && blocked.length > 0 && free.length > 0;
    const outside = mine.filter(rule => rule.only === only).flatMap(rule => rule.days).filter(key => !keys.includes(key));
    const days = [...new Set([...(only ? free : blocked), ...outside])];

    const lines = text.split(LINE_BREAK), places = mine.map(rule => rule.lineAt);
    const line = days.length ? [writeRule(person, only, days, unit)] : [];
    const out = lines.flatMap((raw, at) => (at === places[0] ? line : places.includes(at) ? [] : [raw]));
    while (out.length && !out[out.length - 1].trim()) out.pop();
    return (places.length ? out : [...out, ...line]).join('\n');
  }

  return { WEEKDAYS, MAX_NAMES, readNames, readRules, readDays, findPeople, sayDays, chooseWho, setBlocked };
})();
if (typeof module !== 'undefined') module.exports = Reading;
