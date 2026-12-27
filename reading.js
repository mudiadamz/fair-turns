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

  const withoutPhone = text => (text.includes('8') ? text.replace(PHONE, ' ') : text); // every number it finds has an 8; slow on long lines
  const clean = text => withoutPhone(text.normalize('NFC').replace(INVISIBLE, '').replace(EMOJI, ' ')).replace(/[*_~]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const tidy = text => clean(text).replace(LIST_MARK, '').replace(/[\s,;]+$/, '');
  const sameKey = name => name.toLowerCase();

  // ---- from a line of a chat or a sheet to the name in it
  const LINE_BREAK = /\r\n|\r|\n/;
  const NUMBERED = /^\(?\d{1,3}\s*[.):-]|^\d{1,3}\s/;

  // Numbers that belong to one person (school, staff, identity): like a phone number, never in the picture for the group.
  const OWN_NUMBER = /(?:^|[\s(,:–—-]+)(?:(?:nisn|nis|nip|nik|nrp|npm|nim|no\.? ?induk)[\s.:]*\d[\d .-]*\d|\d{8} \d{6} \d \d{3}|\d{5,})\)?(?=[\s,.:;–—-]|$)/giu;
  const FIRST_NUMBER = /^((?:\(?\d{1,3}[.):-]?\s+)?)\d{4}\s+(?=\p{L})/u; // "2145 Adit", "3 2145 Adit"
  const SEX = /\s[LP]$/;
  // A cell of a sheet that is no name: numbers and dates, and the L/P column.
  const NO_NAME_CELL = /^[\d\s.,/:+()-]*$|^(?:l|p|lk|pr|l\/p|laki[- ]?laki|perempuan|pria|wanita)$/i;

  function withoutNumbers(raw) {
    const line = raw.includes('\t') ? raw.split('\t').map(clean).filter(cell => !NO_NAME_CELL.test(cell)).join(' ') : clean(raw);
    const text = line.replace(OWN_NUMBER, ' ').replace(/\s+/g, ' ').trim().replace(FIRST_NUMBER, '$1');
    return text === line ? text : text.replace(SEX, '');
  }

  // Greetings, thanks and other words around a list.
  const THANKS = ['t(?:e?)rima ?kasih', 'makasih?', 'thanks?', 'thx', 'tks', 'tq', 'trims', 'matur (?:nuwun|suwun)', 'suwun', '(?:hatur )?nuhun'].join('|');
  // "Sekian", "Demikian pengumuman ini, terima kasih": only with these words up to the end or the thanks, so "Sekian, Budi" keeps Budi.
  const CLOSING_WORDS = ['dan', 'dulu', 'atas', 'dari', 'ini', 'ya', 'yang', 'dapat', 'bisa', 'kami', 'saya', 'bapak', 'ibu', 'semua', 'ucapkan', '(?:di)?sampaikan',
    '(?:info|pengumuman|pemberitahuan|perhatian|kerja ?sama|wa?s+ala+m)\\p{L}*'].join('|');
  const CLOSING = `(?:(?:cukup )?sekian|demikian|atas (?:perhatian|kerja ?sama|kehadiran|partisipasi|bantuan)\\p{L}*)(?:[\\s.,!/&-]+(?:${CLOSING_WORDS}))*`
    + `(?=[^\\p{L}\\p{N}]*$|[\\s.,!/&-]+(?:${THANKS})(?:[^\\p{L}]|$))`;
  const SIGNATURE = 'hormat (?:kami|saya)|ttd'; // under it stands who made the list
  const ENDING = `${THANKS}|${CLOSING}|itu (?:aja|saja)|${SIGNATURE}`;
  const SIGN_OFF = new RegExp(`^(?:${SIGNATURE})(?=[^\\p{L}]|$)`, 'iu');
  const NO_ONE = /^[^\p{L}\p{N}]*kosong[^\p{L}\p{N}]*$/iu; // "3. (kosong)"
  const ENDING_PIECE = new RegExp(`^(?:${ENDING})(?=[^\\p{L}]|$)`, 'iu');
  const TALK = new RegExp(`^(?:${[
    ENDING,
    'as+ala+m\\p{L}*', 'wa?s+ala+m\\p{L}*', 'wa ?.?alaikum\\p{L}*', 'salam (?:sejahtera|sehat|hormat)', 'bismillah\\p{L}*', 'alhamdulillah',
    '(?:selamat|met) (?:pagi|siang|sore|malam|malem|datang|hari)',
    '(?:pagi|siang|sore|malam|malem),? (?:bapak|bpk|pak|ibu|bu|semua|kak|guys|all|teman|temen|warga|min|mas|bang|gan)\\p{L}*\\d*',
    'hal+o', 'hai', 'permisi', 'punten', 'mohon', 'tolong', 'silah?kan', 'harap', 'ditunggu', 'jangan', 'kalau', 'kalo', 'nanti', 'besok',
    'mulai', 'catatan', 'keterangan', 'note', 'nb', 'siap', 'oke?',
    'yang (?:belum|sudah|udah|siap|ikut|mau|bisa|lain|tidak|ga|gak|nggak|ingin|berminat|hadir|kosong|berhalangan)',
    '(?:ga|gak|ngga|nggak|enggak|tidak|tdk|belum) (?:bisa|ikut|hadir)',
  ].join('|')})(?=[^\\p{L}]|$)`, 'iu');

  // Messages copied from a chat: "[19.04, 26/12/2026] Agus: hadir", "26/12/26 19.04 - Agus: hadir".
  const STAMP = /^\s*(?:\[[\d\s.,:/-]{4,}(?:[ap]\.?m\.?)?\s*\]|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}[.:]\d{2}(?:[.:]\d{2})?\s*(?:[ap]\.?m\.?)?\s+[-–])\s*(.*)$/i;
  const JOINS = new Set('hadir ikut ikutan siap ok oke okay bisa ya iya yes gas aku saya gue gw juga lapor insyaallah'.split(' '));
  const CALLS = new Set('pak bapak bu ibu bang mas mbak kak min om dong deh'.split(' '));
  // An answer of someone who won't be there. In brackets behind a name it is a note: "Slamet (izin Senin)" is a person.
  const REFUSAL = new RegExp(`(?:^|[^\\p{L}])(?:${[
    'n?gg?a', 'n?gg?ak', 'gk', 'engg?ak?', 'kagak?', 'tidak', 'tdk', '(?:g|tak|ndak|belum|blm) ?(?:bisa|bs|ikut)', '(?:n?gg?ak?|engg?ak?|gk|tidak|tdk)(?:bisa|bs)',
    'i[zj]in', 'absen', 'libur', 'cuti', '(?:ber)?halangan', 'sakit', 'maaf', 'sorry',
  ].join('|')})(?=[^\\p{L}]|$)`, 'iu');
  const withoutNote = said => said.replace(/(?!^)\([^)]*\)/g, ' ');
  const hasRefusal = said => REFUSAL.test(withoutNote(said));
  const refuses = said => !said.endsWith(':') && splitNumbers(said).length === 1 && hasRefusal(said);
  const LONGEST_NAME = 4; // words, in a chat: more is a sentence
  const bare = word => word.toLowerCase().replace(/[^\p{L}]/gu, '');

  // Words of an excuse, never a name. "Hari" is not among them: "Hari izin" is a person, "hari ini izin" is not.
  const EXCUSE = new Set(('aduh waduh wah yah duh mohon minta punten kayaknya kayanya sepertinya soalnya karena krn jadi ada acara urusan lagi masih mau di ke luar kota '
    + 'kerja lembur dinas shift mudik pulang kampung kondangan rapat anak istri suami keluarga orang tua rumah hujan capek kecapekan dulu dl nih sih kok ini itu '
    + 'malam malem besok nanti sekarang minggu senin selasa rabu kamis jumat sabtu saja aja semua semuanya kami kita telat lain kali depan').split(' '));
  const excuseWords = part => withoutNote(part).replace(/(^|\s)hari (?=ini|senin|selasa|rabu|kamis|jumat|sabtu|minggu)/gi, '$1').split(' ').map(bare).filter(Boolean);
  const isFiller = word => EXCUSE.has(word) || JOINS.has(word) || CALLS.has(word) || REFUSAL.test(word);
  const isCapital = part => withoutNote(part).split(' ').every(word => JOINS.has(bare(word)) || !/^\p{Ll}/u.test(word));

  // "Slamet, Agus, Dedi izin": each part by itself. null when it is all one answer: "maaf pak, saya izin".
  function splitRefusal(said) {
    if (!said.includes(',') || said.endsWith(':') || !hasRefusal(said)) return null;
    const parts = splitNumbers(said).flatMap(splitNames).map(tidy).filter(Boolean), out = parts.filter(hasRefusal);
    const names = parts.filter(part => !hasRefusal(part) && !TALK.test(part) && withoutNote(part).trim().split(/\s+/).length <= LONGEST_NAME
      && !excuseWords(part).some(word => EXCUSE.has(word)) && !excuseWords(part).every(isFiller));
    // Who writes "ga bisa" without a name means themselves: then one name beside it is who they talk to, "Pak Slamet, maaf ga bisa".
    const isOwn = out.some(part => excuseWords(part).every(isFiller));
    if (!out.length || !names.length || (isOwn && names.filter(isCapital).length < 2)) return null;
    return { names, others: parts.filter(part => !names.includes(part)) };
  }

  function withoutJoins(words) {
    while (words.length && JOINS.has(bare(words[0]))) words.shift();
    while (words.length && (JOINS.has(bare(words[words.length - 1])) || CALLS.has(bare(words[words.length - 1])))) words.pop();
    return words.join(' ');
  }

  // One row, or several when only a part of the message is left out.
  function fromChat(line) {
    const stamp = line.match(STAMP);
    if (!stamp) return null;
    const parts = stamp[1].match(/^([^:]{1,60}):\s*(.*)$/);
    if (!parts) return { text: clean(stamp[1]), talk: true };
    const said = clean(parts[2]), words = withoutNumbers(parts[2]).split(' ').filter(Boolean), numbered = NUMBERED.test(said);
    if (words.every(word => JOINS.has(bare(word)) || CALLS.has(bare(word)))) { // "hadir pak": the one who wrote it
      const sender = withoutNumbers(parts[1]);
      return /\p{L}/u.test(sender) ? { text: sender } : { text: said || '?', nameless: true };
    }
    const split = splitRefusal(said);
    if (split) {
      const text = split.names.map(name => withoutJoins(withoutNumbers(name).split(' '))).join(', ');
      return [{ text, numbered }, ...split.others.map(part => ({ text: part, talk: true }))];
    }
    if (refuses(said)) return { text: said, talk: true };
    if (!numbered && (TALK.test(said) || (words.length > LONGEST_NAME && !/[,;/]/.test(said)))) return { text: said, talk: true };
    return { text: withoutJoins(words), numbered };
  }

  // "Siap Budiman", "Nanti Lestari": a name with a capital, no "Siap Pak" or "Nanti Malam".
  const NO_SURNAME = new Set('pagi siang sore komandan ndan bos boss laksanakan ronda piket kabari dikabari'.split(' '));
  const isNamedSo = whole => /^(?:siap|nanti)(?: \p{Lu}[\p{L}.'’]*)+$/u.test(whole.replace(/^\p{Lu}+/u, letters => letters.toLowerCase()))
    && whole.split(' ').slice(1).map(bare).every(word => !isFiller(word) && !NO_SURNAME.has(word));

  // One line as { text, numbered, talk: no name but words around the list, nameless: someone joins, but who? }
  function readRow(raw) {
    const line = raw.replace(INVISIBLE, ''), sent = fromChat(line);
    if (sent) return sent;
    const whole = clean(line), numbered = NUMBERED.test(whole);
    if (NO_ONE.test(tidy(whole))) return { text: tidy(whole), numbered, talk: true };
    return { text: withoutNumbers(line), numbered, bullet: /^\s*[-–—•·◦‣>*]\s/.test(line), talk: !numbered && TALK.test(whole) && !isNamedSo(whole) };
  }

  // "Joko, terima kasih", "Budi, (kosong), Sari": what is no name between the commas becomes a row of its own.
  function partEndings(row) {
    if (row.talk || row.nameless || !row.text.includes(',')) return [row];
    const pieces = commaPieces(row.text), isNone = (piece, i) => NO_ONE.test(tidy(piece)) || (i > 0 && ENDING_PIECE.test(piece));
    const none = pieces.filter(isNone);
    if (!none.length) return [row];
    return [{ ...row, text: pieces.filter((piece, i) => !isNone(piece, i)).join(', ') }, ...none.map(text => ({ text: tidy(text), talk: true }))];
  }

  // ---- weekdays of an old schedule: "Senin" over its names, or "Senin: Budi, Sari"
  // Only whole names of days: "Min" and "Jum" are nicknames too. A date or an hour may stand behind the day.
  const PART_WORD = '(?:pagi|siang|sore|malam|malem)';
  const DAY = `(?:hari )?(?:${PART_WORD} )?(?:hari )?(?:sen[ie]n|selasa|rabu|rebo|k[ae]mis|jumaat|jum ?['’‘\`´]? ?at|sabtu|minggu|ahad)(?![\\p{L}\\p{N}])(?: ${PART_WORD}(?!\\p{L}))?`;
  const MONTH = '(?:jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun[ie]?|juli?|agustus|agt|agst|ags|sep(?:t(?:ember)?)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?)';
  const DATE = `(?:[\\s,.()/:–—-]+(?:(?:tgl|tanggal|jam|pukul)[. ]*)?\\d{1,4}(?!\\d)(?:[ ./-]*${MONTH}(?!\\p{L}))?)*`;
  const DAYS = `${DAY}${DATE}(?:(?: ?(?:[,&/+–—-]|s/d|s\\.d\\.?) ?| (?:dan|sama|atau|sampai|sampe|hingga|sd) | )${DAY}${DATE})*`;
  const ONLY_DAYS = new RegExp(`^[^\\p{L}\\p{N}]*(${DAYS})[^\\p{L}\\p{N}]*$`, 'iu');
  const DAY_COLON = new RegExp(`^[^\\p{L}\\p{N}]*(${DAYS})[ .)\\]]*:\\s*(?=.*\\p{L})(.+)$`, 'iu');
  const DAY_DASH = new RegExp(`^[^\\p{L}\\p{N}]*(${DAYS})[.)\\]]* [–—-] (?=.*\\p{L})(.+)$`, 'iu');
  const DAY_COMMA = new RegExp(`^[^\\p{L}\\p{N}]*(${DAYS})[.)\\]]* ?, ?(?=.*\\p{L})(.+)$`, 'iu');
  const NEXT_DAY = new RegExp(`[\\s,;|/–—-]+(${DAYS}[ .)\\]]*:)`, 'giu'); // "Senin: Budi, Sari / Selasa: Joko" on one line
  const onlyDays = text => (tidy(text).match(ONLY_DAYS) || [])[1];

  // Days become rows of their own. day: 'line' was a whole line or the first of a list with commas, 'label' stood before names or beside one.
  function partDays(rows) {
    // One line alone with a dash or a comma can be a list of names: "Jumat, Budi, Sari".
    const isUsual = pattern => rows.filter(row => !row.talk && !onlyDays(row.text) && pattern.test(tidy(row.text))).length > 1;
    const hasDashes = isUsual(DAY_DASH), hasCommas = isUsual(DAY_COMMA);
    const part = row => {
      if (row.nameless || row.day) return [row];
      const text = tidy(row.text), whole = onlyDays(text);
      if (whole) return [{ ...row, text: whole, talk: false, day: row.cell ? 'label' : 'line' }];
      // "Malam Minggu: Budi" looks like a greeting ("malam min"), other talk stays talk.
      const label = (!row.talk || TALK.test(text)) && (text.match(DAY_COLON) || (hasDashes && text.match(DAY_DASH)));
      const listed = !label && !row.talk && hasCommas && text.match(DAY_COMMA); // the day stood like a name: it can be brought back as one
      if (listed) return [{ text: listed[1], day: 'line' }, { ...row, text: listed[2] }];
      if (!label) return [row];
      const [first, ...others] = label[2].replace(NEXT_DAY, '\n$1').split('\n'), numbered = row.numbered || NUMBERED.test(first);
      const talk = TALK.test(first) || (hasRefusal(first) && excuseWords(first).every(isFiller)); // "Minggu: libur"
      return [{ text: label[1], day: 'label' }, { ...row, text: first, numbered, talk }, ...others.flatMap(next => part({ ...row, text: next }))];
    };
    return rows.flatMap(part);
  }

  // ---- a table out of a sheet: one column has the names, the others (class, town) are no part of them
  const NAME_HEAD = /^nama(?=[^\p{L}]|$)(?!.*(?:ayah|ibu|ortu|orang ?tua|wali|sekolah|kelas))/iu;
  const OTHER_HEAD = /^(?:no|nomor|nisn?|nip|nik|npm|nim|kelas|l\/p|jk|jenis kelamin|alamat|kota|nama .*)[.:]?$/i;
  // "7A", "VII A", "XI IPA 2". One letter or a known word behind the numeral: "I Made" and "V. Sari" are people.
  const CLASS = /^(?:kelas )?(?:\d{1,2}|i{1,3}|iv|vi{0,3}|ix|xi{0,2})(?:[ .\/-]*(?:[a-z]|mipa|ipa|ips|bahasa|agama|tkj|rpl|akl|otkp|bdp|dkv|tkr|tsm)(?![a-z]))?(?:[ .\/-]*\d{1,2})?$/i;
  const isWordy = cell => cell && !NO_NAME_CELL.test(cell);
  const hasLetters = cell => /\p{L}.*\p{L}/u.test(cell) && isWordy(cell) && !CLASS.test(cell);
  const isNameCell = cell => hasLetters(cell) && !/\d/.test(cell.replace(/\([^)]*\)/g, ''));

  // "Budi", "izin Senin" side by side, or "Senin" under the head "Ga bisa": the same as "Budi (izin Senin)".
  const isNote = cell => HAS_NOTE.test(cell);
  const withNotes = (name, cells) => name + cells.filter(isNote).map(cell => ` (${cell.replace(/[()[\]]/g, ' ').trim()})`).join('');

  // All lines as rows. cell: what stood beside a name.
  function readRows(lines) {
    const table = lines.map(line => (line.includes('\t') && !STAMP.test(line) ? line.split('\t').map(withoutNumbers) : []));
    const isFull = cells => cells.filter(Boolean).length > 1;
    const head = table.findIndex(cells => isFull(cells) && cells.some(cell => NAME_HEAD.test(cell)));
    const column = head < 0 ? -1 : table[head].findIndex(cell => NAME_HEAD.test(cell));
    const isTable = head >= 0 || table.filter(isFull).length > 1; // one line with tabs can be names side by side
    return lines.flatMap((line, at) => {
      const cells = table[at], words = cells.filter(isWordy), row = readRow(line);
      if (!words.length || row.talk || !(isTable || words.length < cells.filter(Boolean).length || words.some(cell => CLASS.test(cell)))) return row;
      const noName = { text: words.join(' '), talk: true };
      if (head >= 0) {
        if (at === head) return [];
        if (at < head) return [isFull(cells) ? noName : row];
        if (cells[column]) return [{ ...row, text: withNotes(cells[column], cells.map((cell, i) => (i === column ? '' : cell && isNote(table[head][i] || '') ? `${table[head][i]} ${cell}` : cell))) }];
        return words.some(hasLetters) ? [noName] : [];
      }
      if (isFull(words) && onlyDays(words[0])) { // "Senin", "Budi", "Sari" side by side
        if (words.every(onlyDays)) return [{ ...row, text: words.join(', ') }];
        const others = words.slice(1), isName = cell => isNameCell(tidy(cell)) && !onlyDays(cell), found = others.filter(isName);
        return [{ text: words[0], cell: true }, ...(found.length ? [{ ...row, text: found.map(tidy).join(', ') }] : []),
          ...others.filter(cell => !isName(cell) && hasLetters(cell)).map(text => ({ text, cell: true }))];
      }
      if (isFull(cells) && cells.some(cell => OTHER_HEAD.test(cell))) return [noName];
      const name = cells.find(isNameCell) || cells.find(hasLetters);
      if (!name && !words.every(cell => CLASS.test(cell))) return [row];
      const beside = words.filter(cell => cell !== name && !isNote(cell) && /\p{L}.*[\p{L}\d]|\d.*\p{L}/u.test(cell)).map(text => ({ text, cell: true }));
      return name ? [{ ...row, text: withNotes(name, words.filter(cell => cell !== name)) }, ...beside] : beside;
    });
  }

  // ---- lines around the names that are no person: "DAFTAR WARGA RT 05" above, a line without a number under a numbered list
  const TITLE_WORD = /(^|[^\p{L}])(daftar|nama|jadwal|list|absen|absensi|peserta|anggota|warga|siswa|murid|kelas|piket|ronda|takjil|panitia|penghuni)(?=[^\p{L}]|$)/iu;
  const MAX_TITLES = 3, MAX_AFTER = 3;
  function rowsAfter(all, isSigned) {
    const rows = all.filter(row => !row.day || row.numbered || row.bullet);
    const isListed = row => row.numbered || row.bullet, from = rows.findIndex(row => row.numbered);
    const after = rows.length - [...rows].reverse().findIndex(isListed);
    if (from < 0 || after - from < 2 || (rows.length - after > MAX_AFTER && !isSigned(rows[after]))) return [];
    const listed = rows.slice(from, after), found = rows.slice(after);
    if (!found.length || !listed.every(isListed) || listed.every(row => row.day)) return [];
    // Under one more day of the schedule stand its names, numbered or not. A day under a list without days is the date of a letter.
    const at = all.indexOf(found[0]) - 1;
    return all[at].day && all.slice(0, at).some(row => row.day) ? [] : found;
  }
  function titlesOf(rows) {
    if (!rows.length) return [];
    const [first] = rows, from = rows.findIndex(row => row.numbered);
    if (from >= 1 && from <= MAX_TITLES && rows.length - from >= 2 && rows.slice(from).every(row => row.numbered)) return rows.slice(0, from);
    if (first.text.endsWith(':')) return [first];
    return rows.length > 1 && from !== 0 && !first.text.includes(',') && TITLE_WORD.test(first.text) ? [first] : [];
  }

  // ---- commas part names, but not a name from its degree or its house: "Suparno, M.Pd", "Pak Slamet, blok C no 5"
  const DEGREES = new Set(('se sh st sp ss mm mt mh ma msi mba phd amd amdkeb amdkep spd spdi mpd mpdi skom mkom ssi ssos sag mag shum mhum '
    + 'skm mkes skep skeb ssn msn sip map spsi mpsi sfarm apt ak sak ske sthi shi lc ners dr').split(' '));
  const HOUSE = /^(?:\d+ ?[a-z]?$|(?:blok|blk|no|nomor|rt|rw|gang|gg|jl|jln|jalan|rumah|lantai|kamar|kelas|unit)(?=[\s.\d]|$))/i;
  const belongsBefore = piece => DEGREES.has(piece.replace(MARKS, '').toLowerCase().replace(/[.\s]/g, '')) || HOUSE.test(piece);
  const commaPieces = line => (line.match(/(?:\([^)]*\)|[^,])+/g) || []).map(p => p.trim()).filter(Boolean);
  function splitNames(line) {
    if (!line.includes(',')) return [line];
    const out = [];
    for (const piece of commaPieces(line)) {
      if (out.length && belongsBefore(piece)) out[out.length - 1] += `, ${piece}`;
      else out.push(...` ${piece}`.split(/\s+(?:dan|&)\s+/i).map(tidy).filter(Boolean));
    }
    return out;
  }

  // "1. Budi 2. Ani 3. Citra": only when the numbers count on.
  function splitNumbers(line) {
    const parts = line.split(/\s+(?=\(?\d{1,3}(?:\s*[.)]\s*|\s+)\p{L})/u);
    const numbers = parts.map(part => Number((part.match(/^\(?(\d{1,3})(?!\d)/) || [])[1]));
    return numbers.every((n, i) => n === numbers[0] + i) ? parts : [line];
  }

  // With all names on one line "/", " - " and "dan" part them too. In a longer list "Pak Slamet / Bu Slamet" is one house, one turn.
  const PARTS_ONE_LINE = /\s*[/|]\s*|\s+(?:[-–—•·+&]|dan|sama)\s+/gi;
  function splitRows(texts, notes) {
    const rows = texts.flatMap(splitNumbers), lines = rows.map(line => markNotes(line, notes, rows.length === 1).replace(/;/g, ','));
    const parted = lines.length === 1 ? [tidy(lines[0]).replace(PARTS_ONE_LINE, ', ')] : lines;
    return parted.map(tidy).flatMap(splitNames);
  }

  // answers: { 'budi': 'same' | 'different' } for names that are in the list more than once,
  // and { 'title: ...': 'name' } when a line that was left out is a person after all, 'no' when it is none and that was asked.
  // Gives names (each one unique), the problems to tell, and notes: what was written beside a name about its days, { person, text, key }.
  function readNames(text, answers = {}) {
    const rows = partDays(readRows(text.replace(MARKS, '').split(LINE_BREAK)).flatMap(partEndings)).filter(row => row.nameless || /[\p{L}\p{N}]/u.test(tidy(row.text)));
    const problems = [], left = new Set();
    // Left out and told once; one that ends in ":" is a title for sure, so nothing is said about it.
    const leaveOut = (type, out) => {
      const texts = [...new Set(out.map(row => row.text))], key = `${type}: ${sameKey(texts.join(' / '))}`;
      if (answers[key] === 'name') return;
      for (const row of out) left.add(row);
      const isSure = answers[key] === 'no' || (texts.length === 1 && texts[0].endsWith(':')) || problems.some(p => p.key === key);
      if (!isSure) problems.push({ type, texts, key });
    };
    // All days in one message. Its answer brings back the whole lines; a label before names is never a person, so alone it has no key.
    const leaveOutDays = () => {
      const found = rows.filter(row => row.day), lines = found.filter(row => row.day === 'line');
      const key = lines.length ? `days: ${[...new Set(lines.map(row => sameKey(row.text)))].join(' / ')}` : undefined;
      const out = key && answers[key] === 'name' ? found.filter(row => row.day === 'label') : found;
      for (const row of out) left.add(row);
      const texts = out.map(row => row.text).filter((day, i, all) => all.findIndex(other => sameKey(other) === sameKey(day)) === i);
      if (texts.length) problems.push({ type: 'days', texts, ...(key && out === found ? { key } : {}) });
    };
    const list = rows.filter(row => !row.talk && !row.nameless && !row.cell);
    const signedAt = rows.findIndex(row => row.talk && SIGN_OFF.test(row.text));
    const after = rowsAfter(list, row => signedAt >= 0 && rows.indexOf(row) > signedAt);
    const titles = titlesOf(list.filter(row => !after.includes(row) && (!row.day || row.numbered))).filter(row => !row.day);
    if (titles.length) leaveOut('title', titles);
    leaveOutDays();
    const beside = rows.filter(row => row.cell && !row.day);
    if (beside.length) leaveOut('talk', beside);
    for (const row of rows) {
      if (row.nameless) { left.add(row); problems.push({ type: 'nameless', text: row.text }); }
      else if (row.talk) leaveOut('talk', [row]);
      else if (after.includes(row)) leaveOut('unnumbered', [row]);
    }
    const texts = rows.filter(row => !left.has(row)).map(row => (row.day ? row.text.replace(/,(?= ?(?:tgl|tanggal|jam|pukul|\d))/gi, '') : row.text)); // "Senin, 28 Desember" is one
    const hasSexes = texts.length >= 3 && texts.every(line => SEX.test(line)); // the L/P column of a sheet, copied without its tabs
    const marked = [], lines = splitRows(hasSexes ? texts.map(line => line.replace(SEX, '')) : texts, marked);

    const seen = new Set(), notesOf = [];
    const all = lines.map(line => ({ name: tidy(line.replace(MARKS, '')), own: (line.match(MARKS) || []).map(mark => marked[mark.charCodeAt(0) - FIRST_MARK]) })).filter(({ name, own }) => {
      const key = sameKey(name), again = seen.has(key);
      seen.add(key);
      if (again && answers[key] === 'same') notesOf.find(one => one.key === key).own.push(...own); // the same person: all their notes count
      else notesOf.push({ key, own });
      return !(again && (answers[key] === 'same' || onlyDays(name))); // a day is never two people
    });
    const kept = all.slice(0, MAX_NAMES).map(one => one.name);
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
    if (names.length === 1) problems.push({ type: 'oneName', isLong: /[^\p{L}]/u.test(names[0]) });
    const notes = names.flatMap((person, i) => all[i].own.map(note => ({ person, text: note, key: `note: ${sameKey(all[i].name)}: ${sameKey(note)}` })))
      .filter(note => answers[note.key] !== 'no');
    return { names, problems, notes };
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

  const BECAUSE = 'soalnya|karena|karna|krn|sebab|gara-gara';

  // The keys of the days in the text, in the order written; null as soon as one word is not understood.
  function readDays(text, unit) {
    const words = text.toLowerCase()
      .replace(/jum ?['’‘`´]? ?at(?=[^\p{L}]|$)/gu, 'jumat').replace(/\([^)]*\)/g, ' ').replace(/[–—]/g, '-')
      .replace(/(^|\s)s ?[/.] ?d\.?(?=\s|$)/g, '$1sd').replace(/(^|\s)ke ?-? ?(?=\d)/g, '$1')
      .replace(new RegExp(`(^|[\\s,])(?:${BECAUSE})(?=\\s|$).*$`), '').replace(/(^|[^\p{L}])weekend(?=[^\p{L}]|$)/gu, unit === 'weekday' ? '$1sabtu minggu' : '$&')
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
  const NOT = '(?:ga|gak|gk|g|ngga|nggak|engga|enggak|tidak|tdk|ndak|tak)';
  const CANNOT = `(?:i[zj]in )?(?:${NOT} ?(?:bisa|bs)|libur|berhalangan)|i[zj]in|jangan`;
  const ONLY = 'bisanya(?: (?:cuma|cuman|hanya))?|(?:cuma|cuman|hanya) (?:bisa|bs)';
  // "Budi bisa semua kecuali Senin" is "Budi ga bisa Senin". "Ga bisa kecuali Senin" has two rule words, so it is not read.
  const EXCEPT = '(?:(?:bisa|bs) (?:(?:semua|(?:se)?tiap)(?: (?:hari|pekan|minggu))? )?)?kecuali';
  const RULE_WORD = new RegExp(`(^|\\s)(?:(${CANNOT}|${EXCEPT})|(${ONLY}))(?=[\\s,:]|$)`, 'g');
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

  // ---- a rule written beside a name: "Budi (ga bisa Senin)", "Joko ga bisa Jumat, Sabtu". Here it is only found and taken off
  // the name; readRules reads it. In its place stays one character that nobody types, so that the names can be parted at their commas.
  const FIRST_MARK = 0xE000, MARKS = /[\uE000-\uF8FF]/g, MOST_MARKS = 0x1900;
  const NUMBERED_DAY = '(?:(?:hari|tanggal|tgl|puasa|pekan)[ .]*)?(?:ke ?-? ?)?\\d{1,3}(?!\\d)';
  const SHORT_DAY = '(?:hari )?(?:sen|sel|slasa|rab|kam|jum|sab|min)(?!\\p{L})';
  const LONG_DAY = `(?:${DAY}|weekend(?!\\p{L})|${NUMBERED_DAY})`;
  const NEXT = '(?: ?(?:,(?: ?(?:dan(?= )|&))?|[&/+–—-]|s/d|s\\.d\\.?) ?| (?:dan|sama|atau|sampai|sampe|hingga|sd) | )';
  // Every text has one way to be such a list, and it has an end: else a long line takes for ever.
  // "Min" behind a comma is a day only when the first day was short too: "Sari ga bisa Senin, Min" can be two people.
  const DAY_LIST = `(?:${SHORT_DAY}(?:${NEXT}(?:${SHORT_DAY}|${LONG_DAY})){0,30}|${LONG_DAY}(?:${NEXT}${LONG_DAY}){0,30})`;
  const TO_THE_DAYS = `[ :,-]*(?:(?:pas|tiap|setiap) )?${DAY_LIST}`;
  const noteWords = except => `(?:${CANNOT}|${except}|${ONLY}|${NOT} (?:ikut|hadir|mau)|absen|cuti|sakit|halangan|bisa(?= ${DAY_LIST}))(?=[^\\p{L}]|$)`;
  const HAS_NOTE = new RegExp(`(?:^|[^\\p{L}])${noteWords(EXCEPT)}`, 'iu');
  // Without brackets "kecuali" needs a day behind it: "Yang piket kecuali Budi" is no note.
  const NOTE_WORDS = noteWords(`${EXCEPT}(?=${TO_THE_DAYS})`);
  const isForAll = before => /(?:^|[^\p{L}])(?:semua(?:nya)?|(?:se)?tiap)(?!\p{L})/iu.test(before.split(/[,;/|]/).pop()); // "Semua ikut kecuali ..."
  const hasExcept = text => /(?:^|[^\p{L}])kecuali(?!\p{L})/iu.test(text);
  const GAP = '[\\s,:=(–—-]{1,5}';
  const noteBeside = tail => new RegExp(`(${GAP}${DAY_LIST})?${GAP}(${NOTE_WORDS})(${TO_THE_DAYS}`
    + `(?= ?(?:$|[,;/|)&+•·–—-]| (?:dan|sama|ya|aja|saja|doang|juga|${BECAUSE})(?!\\p{L}))))?(${tail}(?:, ?(?:${BECAUSE}) [^,;/|]*)?)`, 'giu');
  const NOTE_TO_THE_END = noteBeside('.*'), NOTE_IN_A_LIST = noteBeside('(?:(?! (?:dan|sama|[–—•·+&-]) |[,;/|]).)*');

  // "Senin kerja", "Senin": about a day, but can they or can't they? "Minggu Santoso", "Pak Kamis" are people.
  const ANY_DAY = new RegExp(`(^|[^\\p{L}\\p{N}])(?:${DAY}|weekend(?!\\p{L})|(?:hari|tanggal|tgl|puasa|pekan)[ .]*(?:ke ?-? ?)?\\d{1,3}(?!\\d))`, 'giu');
  const CALLED_DAY = new RegExp(`(?:^|[^\\p{L}])(?:pak|bu|bapak|ibu|bpk|mas|mbak|bang|kak) ${DAY}`, 'iu');
  function isAboutDay(text) {
    const others = text.replace(ANY_DAY, '$1 ');
    if (others === text || CALLED_DAY.test(text)) return false;
    const words = others.match(/\p{L}+/gu) || [];
    return !words.length || words.some(word => /^\p{Ll}/u.test(word) || EXCUSE.has(word.toLowerCase()));
  }

  function markNotes(line, notes, isOneLine) {
    const mark = text => {
      if (notes.length === MOST_MARKS) return ` ${text}`;
      notes.push(text.replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,:=–—-]+|[\s,;:=–—-]+$/g, ''));
      return String.fromCharCode(FIRST_MARK + notes.length - 1);
    };
    const named = text => /[\p{L}\p{N}]/u.test(tidy(text));
    const text = line.replace(/\s*[([]([^()[\]]*)[)\]]/g, (all, inside, at) => {
      const before = line.slice(0, at), isNoted = HAS_NOTE.test(inside);
      if (!(isNoted || isAboutDay(inside)) || !named(before) || (hasExcept(inside) && isForAll(before))) return all;
      const pieces = inside.split(/[,;]/), from = Math.max(0, pieces.findIndex(piece => (isNoted ? HAS_NOTE.test(piece) : isAboutDay(piece))));
      const ahead = pieces.slice(0, from).join(',');
      if (!named(ahead) || onlyDays(ahead)) return mark(inside);
      return (isAboutDay(ahead) ? mark(ahead) : ` (${ahead.trim()})`) + mark(pieces.slice(from).join(',')); // "(RT 05, ga bisa Senin)"
    });
    return text.replace(isOneLine || /[,;]/.test(text) ? NOTE_IN_A_LIST : NOTE_TO_THE_END, (all, ahead = '', word, days = '', rest, at) => {
      if (!named(text.slice(0, at)) || (hasExcept(word) && isForAll(text.slice(0, at)))) return all;
      // "Budi Senin ga bisa" has its day ahead. "Sri Rabu ga bisa Senin" and "Pak Kamis izin" are names.
      const isName = ahead && (days || /(?:^|[\s,;/|.])(?:pak|bu|bapak|ibu|bpk|mas|mbak|bang|kak)$/i.test(text.slice(0, at)));
      return isName ? ahead + mark(word + days + rest) : mark(`${ahead} ${word}${days}${rest}`);
    });
  }

  // One note as readRules reads it, whatever the name beside it looks like. null when it is not understood.
  function readNote(text, slots, unit) {
    const { rules: [rule] } = readRules(`Budi ${text}`, ['Budi'], slots, unit);
    return rule || null;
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
  // notes: from readNames. Their rules count like the lines of the text, without a lineAt; what they give is told as noteProblems.
  function readRules(text, people, slots, unit, notes = []) {
    const rules = [], problems = [], outside = new Set(), inside = new Set(slots.map(s => s.key));
    text.split(LINE_BREAK).forEach((raw, lineAt) => {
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
    const written = new Set(rules.map(rule => rule.person)), used = [], unused = [];
    for (const { person, text: note } of notes) {
      const read = readNote(note, slots, unit);
      if (!read) { if (!written.has(person)) unused.push({ person, text: note }); continue; } // written in the box since: nothing to tell
      const rule = { person, only: read.only, days: read.days };
      for (const key of rule.days) if (!inside.has(key)) outside.add(key);
      if (rule.only || rule.days.some(key => inside.has(key))) used.push(writeRule(person, rule.only, rule.days, unit));
      rules.push(rule);
    }
    const noteProblems = [...(used.length ? [{ type: 'noteUsed', rules: used }] : []), ...(unused.length ? [{ type: 'noteUnused', notes: unused, unit }] : [])];
    if (slots.length && outside.size) problems.push({ type: 'notInSchedule', labels: [...outside].sort((a, b) => a - b).map(key => slotLabel(unit, key)) });

    // Two "cuma bisa" lines of one person add up: either day is fine.
    const never = new Map(), onlyOn = new Map();
    for (const { person, only, days } of rules) {
      const into = only ? onlyOn : never;
      into.set(person, new Set([...(into.get(person) || []), ...days]));
    }
    const cannot = (person, key) => Boolean((never.has(person) && never.get(person).has(key)) || (onlyOn.has(person) && !onlyOn.get(person).has(key)));
    return { rules, problems, noteProblems, cannot };
  }

  // ---- writing lines, for what is answered by a tap: the text stays the only place where rules are kept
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
  // Their notes beside the name are taken over into the line.
  function setBlocked(text, person, blocked, people, slots, unit, notes = []) {
    const { rules, cannot } = readRules(text, people, slots, unit, notes), keys = slots.map(s => s.key);
    if (keys.every(key => cannot(person, key) === blocked.includes(key))) return text;
    const mine = rules.filter(rule => rule.person === person), free = keys.filter(key => !blocked.includes(key));
    const only = mine.some(rule => rule.only) && blocked.length > 0 && free.length > 0;
    const outside = mine.filter(rule => rule.only === only).flatMap(rule => rule.days).filter(key => !keys.includes(key));
    const days = [...new Set([...(only ? free : blocked), ...outside])];

    const lines = text.split(LINE_BREAK), places = mine.map(rule => rule.lineAt).filter(at => at !== undefined);
    const line = days.length ? [writeRule(person, only, days, unit)] : [];
    const out = lines.flatMap((raw, at) => (at === places[0] ? line : places.includes(at) ? [] : [raw]));
    while (out.length && !out[out.length - 1].trim()) out.pop();
    return (places.length ? out : [...out, ...line]).join('\n');
  }

  return { WEEKDAYS, MAX_NAMES, readNames, readRules, readDays, findPeople, sayDays: sayKeys, chooseWho, setBlocked };
})();
if (typeof module !== 'undefined') module.exports = Reading;
