// Reading what people paste: the list of names, and the lines about who can't on which day.
// What is not surely understood is told, never guessed. (No lookbehind in the patterns: iPhones before iOS 16.4 fail on it.)
const Reading = (() => {
  const { WEEKDAYS, slotLabel, sayKeys } = typeof require === 'function' ? require('./sharing.js') : Sharing;
  const MAX_NAMES = 100;

  const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\uFE0E\uFE0F\u20E3]/g;
  const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]/gu;
  const LIST_MARK = /^(?:\(?\d{1,3}\s*[.):-]\s*|\d{1,3}(?:\s+|$)|[-–—•·◦‣>]\s*)+/;

  // A phone number, with "HP" or "WA" before it: it must never reach the picture for the group.
  const PHONE = /(?:(?:^|[\s:=(,/–—-]+)(?:no\.? ?)?(?:hp|wa|telp?|tlp)[\s.:]*|[\s:=(,/–—-]*)\(?\+?(?:62|0)[\s.-]?8\d(?:[\s.‐‑-]*(?:\d|x(?![a-wyz]))){6,}\)?/giu;

  const clean = text => text.normalize('NFC').replace(INVISIBLE, '').replace(EMOJI, ' ').replace(PHONE, ' ').replace(/[*_~]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const tidy = text => clean(text).replace(LIST_MARK, '').replace(/[\s,;]+$/, '');
  const sameKey = name => name.toLowerCase();

  // ---- lines above the names that are no person: "DAFTAR WARGA RT 05"
  const NUMBERED = /^\(?\d{1,3}\s*[.):-]|^\d{1,3}\s/;
  const TITLE_WORD = /(^|[^\p{L}])(daftar|nama|jadwal|list|absen|absensi|peserta|anggota|warga|siswa|murid|kelas|piket|ronda|takjil|panitia|penghuni)(?=[^\p{L}]|$)/iu;
  const MAX_TITLES = 3;
  const titleKey = titles => `title: ${sameKey(titles.join(' / '))}`;
  function titlesOf(lines) {
    if (!lines.length) return [];
    const first = lines[0], from = lines.findIndex(line => NUMBERED.test(line));
    if (from >= 1 && from <= MAX_TITLES && lines.length - from >= 2 && lines.slice(from).every(line => NUMBERED.test(line))) return lines.slice(0, from);
    if (first.endsWith(':')) return [first];
    return lines.length > 1 && from !== 0 && !first.includes(',') && TITLE_WORD.test(first) ? [first] : [];
  }

  // ---- commas part names, but not a name from its degree or its house: "Suparno, M.Pd", "Pak Slamet, blok C no 5"
  const DEGREES = new Set(('se sh st sp ss mm mt mh ma msi mba phd amd amdkeb amdkep spd spdi mpd mpdi skom mkom ssi ssos sag mag shum mhum '
    + 'skm mkes skep skeb ssn msn sip map spsi mpsi sfarm apt ak sak ske sthi shi lc ners dr').split(' '));
  const HOUSE = /^(?:\d+ ?[a-z]?$|(?:blok|blk|no|nomor|rt|rw|gang|gg|jl|jln|jalan|rumah|lantai|kamar|kelas|unit)(?=[\s.\d]|$))/i;
  const belongsBefore = piece => DEGREES.has(piece.toLowerCase().replace(/[.\s]/g, '')) || HOUSE.test(piece);
  function splitNames(line) {
    if (!line.includes(',')) return [line];
    const out = [];
    for (const piece of line.match(/(?:\([^)]*\)|[^,])+/g).map(p => p.trim()).filter(Boolean)) {
      if (out.length && belongsBefore(piece)) out[out.length - 1] += `, ${piece}`;
      else out.push(...` ${piece}`.split(/\s+(?:dan|&)\s+/i).map(tidy).filter(Boolean));
    }
    return out;
  }

  // answers: { 'budi': 'same' | 'different' } for names that are in the list more than once,
  // and { 'title: ...': 'name' } when what looks like a title is a person after all.
  // Gives names (each one unique), and the problems to tell.
  function readNames(text, answers = {}) {
    const written = text.split(/\r\n|\r|\n/).filter(line => /[\p{L}\p{N}]/u.test(tidy(line)));
    const titles = titlesOf(written.map(clean)), key = titleKey(titles), left = titles.length && answers[key] !== 'name' ? titles.length : 0;
    const lines = written.slice(left).map(tidy).flatMap(splitNames);

    const seen = new Set();
    const all = lines.filter(name => {
      const key = sameKey(name), again = seen.has(key);
      seen.add(key);
      return !(again && answers[key] === 'same');
    });
    const kept = all.slice(0, MAX_NAMES), problems = [];
    // One that ends in ":" is a title for sure, so nothing is said about it.
    if (left && !(left === 1 && titles[0].endsWith(':'))) problems.push({ type: 'title', titles, key });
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

  // Two people on one line, each of them in the list.
  function areTwo(name, people) {
    const parts = name.split(/\s*[,&/+]\s*|\s+(?:dan|sama)\s+/i).filter(Boolean);
    return parts.length > 1 && parts.every(part => findPeople(part, people).length);
  }

  // "malam Jumat" is Thursday night: said, with the line to write if that is what is meant.
  function readEve(line, people) {
    let night = null;
    const swapped = line.replace(/(^|[^\p{L}])mal[ae]m\s+(jum ?['’‘`´]? ?at|\p{L}+)/giu, (all, before, word) => {
      const day = DAY_WORDS.get(word.toLowerCase().replace(/[^a-z]/g, ''));
      if (day === undefined) return all;
      if (night === null) night = day;
      return before + WEEKDAYS[(day + 6) % 7];
    });
    const read = night === null ? null : readLine(swapped, people, 'weekday');
    if (!read) return null;
    const who = findPeople(read.name, people);
    return { night: WEEKDAYS[night], eve: WEEKDAYS[(night + 6) % 7], instead: writeRule(who.length === 1 ? who[0] : read.name, read.only, read.days, 'weekday') };
  }

  // Gives cannot(person, slotKey) for the sharing out, the rules that count, and the problems to tell.
  // lineAt in a problem is the line's place in the text, so that a tap on an answer can rewrite that line.
  function readRules(text, people, slots, unit) {
    const rules = [], problems = [], outside = new Set(), inside = new Set(slots.map(s => s.key));
    text.split(/\r\n|\r|\n/).forEach((raw, lineAt) => {
      const line = tidy(raw);
      if (!line) return;
      const read = readLine(line, people, unit);
      if (!read) {
        const eve = unit === 'weekday' && readEve(line, people);
        return problems.push(eve ? { type: 'eve', ...eve, lineAt } : { type: 'unread', line, lineAt, unit });
      }
      const who = findPeople(read.name, people);
      if (!who.length) { // "Pak Agus malam Jumat ga bisa": "malam" stuck to the name
        const eve = unit === 'weekday' && readEve(line, people);
        if (eve) return problems.push({ type: 'eve', ...eve, lineAt });
      }
      if (!who.length && areTwo(read.name, people)) return problems.push({ type: 'twoPeople', name: read.name, lineAt });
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

  const writeRule = (person, only, days, unit) => `${person} ${only ? 'cuma bisa' : 'ga bisa'} ${sayKeys(days, unit)}`;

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

  return { WEEKDAYS, MAX_NAMES, readNames, readRules, readDays, findPeople, sayDays: sayKeys, chooseWho, setBlocked };
})();
if (typeof module !== 'undefined') module.exports = Reading;
