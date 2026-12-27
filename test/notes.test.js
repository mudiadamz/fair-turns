// A rule written beside a name, a day and a comma before names, and lines that end a list.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readNames, readRules } = require('../reading.js');
const { numberedSlots, weekdaySlots } = require('../sharing.js');
const { say } = require('../words.js');
const Planner = require('../planner.js');
const Picture = require('../picture.js');

const names = text => readNames(text).names;
const said = text => readNames(text).problems.map(p => say(p));
const notes = text => readNames(text).notes.map(({ person, text: note }) => `${person}: ${note}`);
const WEEK = weekdaySlots([0, 1, 2, 3, 4, 5, 6]);
const rulesOf = (text, slots = WEEK, unit = 'weekday') => {
  const read = readNames(text), { rules, noteProblems } = readRules('', read.names, slots, unit, read.notes);
  return [read.names, rules.map(r => [r.person, r.only ? 'only' : 'not', ...r.days]), noteProblems.map(p => p.type)];
};
const LIST = '1. Budi (ga bisa Senin)\n2. Sari\n3. Joko ga bisa Rabu\n4. Dewi\n5. Agus';
const FIVE = ['Budi', 'Sari', 'Joko', 'Dewi', 'Agus'];
const inputOf = (text, more = {}) => ({ ...Planner.freshInput(), names: text, ...more });
const turnsOf = (shown, person) => shown.setup.slots.filter((_, i) => shown.plan[i].includes(person)).map(s => s.label);

test('a rule beside a name is taken off the name and used in every draw', () => {
  const input = inputOf(LIST, { rules: 'Dewi ga bisa Kamis' });
  let shown = Planner.schedule(input);
  assert.deepEqual(shown.setup.people, FIVE);
  assert.deepEqual(shown.nameProblems.map(p => say(p)), ['Dari daftar nama, ini ikut dipakai: Budi ga bisa Senin; Joko ga bisa Rabu.']);
  for (let i = 0; i < 50; i++) {
    shown = Planner.schedule(input, shown, { again: true });
    assert.ok(!turnsOf(shown, 'Budi').includes('Senin') && !turnsOf(shown, 'Joko').includes('Rabu') && !turnsOf(shown, 'Dewi').includes('Kamis'));
  }
  const back = Planner.restore(Planner.keep(input, shown));
  assert.deepEqual([back.input.names, back.shown.plan, back.shown.nameProblems], [LIST, shown.plan, shown.nameProblems]);
  assert.doesNotMatch(Picture.text({ title: 'Piket', slots: shown.setup.slots, plan: shown.plan, address: '' }), /bisa/);
});

test('every wording the box knows', () => {
  for (const [note, ...rule] of [['ga bisa Senin', 'not', 0], ['gabisa senin', 'not', 0], ['ga bs Senin', 'not', 0], ['ndak bisa Kamis', 'not', 3], ['izin Senin', 'not', 0],
    ['izin ga bisa Senin', 'not', 0], ['jangan Selasa', 'not', 1], ['bisanya Rabu', 'only', 2], ['cuma bisa Jumat', 'only', 4], ['ga bisa weekend', 'not', 5, 6], ['libur Senin', 'not', 0],
    ['Senin ga bisa', 'not', 0], ['ga bisa Jumat, Sabtu', 'not', 4, 5], ['ga bisa Senin - Rabu', 'not', 0, 1, 2], ['ga bisa Sen, Sel & Rab', 'not', 0, 1, 2],
    ['ga bisa Senin dan Kamis karena kerja', 'not', 0, 3], ['ga bisa hari Senin ya', 'not', 0]]) {
    for (const beside of [`Budi ${note}`, `Budi (${note})`, `1. Budi [${note}]`, `Budi: ${note}`, `Budi - ${note}`, `Budi, ${note}`]) {
      assert.deepEqual(rulesOf(`${beside}\nSari`), [['Budi', 'Sari'], [['Budi', ...rule]], ['noteUsed']], beside);
    }
  }
});

test('in a list on one line the note stays with its name', () => {
  const three = ['Budi', 'Sari', 'Joko'];
  for (const [text, ...days] of [['Budi, Sari ga bisa Senin, Joko', 0], ['Budi, Sari (ga bisa Senin), Joko', 0], ['Budi, Sari ga bisa Senin dan Joko', 0], ['Budi, Sari ga bisa Senin, Selasa, Joko', 0, 1],
    ['Budi, Sari ga bisa Senin - Rabu, Joko', 0, 1, 2], ['Budi / Sari ga bisa Senin / Joko', 0], ['1. Budi 2. Sari ga bisa Senin 3. Joko', 0], ['Budi; Sari ga bisa Senin; Joko', 0]]) {
    assert.deepEqual(rulesOf(text), [three, [['Sari', 'not', ...days]], ['noteUsed']], text);
  }
  assert.deepEqual(rulesOf('Joko ga bisa Jumat, Sabtu')[1], [['Joko', 'not', 4, 5]]);
  assert.deepEqual(names('Budi, Sari ga bisa Senin, Sabtu Wijaya, Min'), ['Budi', 'Sari', 'Sabtu Wijaya', 'Min']);
  assert.deepEqual(rulesOf('Budi ga bisa hari 3, 5, Sari', numberedSlots('day', 9), 'day').slice(0, 2), [['Budi', 'Sari'], [['Budi', 'not', 3, 5]]]);
  assert.deepEqual(rulesOf('Senin: Budi ga bisa Rabu, Sari\nSelasa: Joko').slice(0, 2), [three, [['Budi', 'not', 2]]]);
});

test('a note in its own column of a sheet counts too', () => {
  const both = [['Budi', 'Sari', 'Joko'], [['Budi', 'not', 0], ['Sari', 'not', 2]], ['noteUsed']];
  for (const text of ['Budi\tga bisa Senin\nSari\tga bisa Rabu\nJoko\t', 'No\tNama\tKet\n1\tBudi\tizin Senin\n2\tSari\tizin Rabu\n3\tJoko\t', 'Nama\tGa bisa\nBudi\tSenin\nSari\tRabu\nJoko\t']) {
    assert.deepEqual(rulesOf(text), both, text);
    assert.deepEqual(said(text), [], text);
  }
  assert.deepEqual(rulesOf('Suparno, M.Pd ga bisa Senin\nSari').slice(0, 2), [['Suparno, M.Pd', 'Sari'], [['Suparno, M.Pd', 'not', 0]]]);
});

test('a note that cannot be used is told, and the name stays clean', () => {
  const unused = (text, slots, unit) => { const [people, rules, types] = rulesOf(`${text}\nSari`, slots, unit); return [people[0], rules.length, ...types]; };
  for (const note of ['ga bisa karena kerja', '(izin)', 'sakit', 'ga bisa Snin', 'bisa Rabu', 'ga bisa Senin dan Snin', 'ga bisa hari 3']) assert.deepEqual(unused(`Budi ${note}`), ['Budi', 0, 'noteUnused'], note);
  assert.deepEqual(unused('Budi (ga bisa Senin)', numberedSlots('day', 30), 'day'), ['Budi', 0, 'noteUnused']);
  assert.deepEqual(unused('Budi (ga bisa Minggu)', numberedSlots('week', 4), 'week'), ['Budi', 0, 'noteUnused']);
  const takjil = Planner.schedule(inputOf(LIST, { kind: 'takjil' }));
  assert.deepEqual([takjil.setup.people, takjil.nameProblems.map(p => say(p))], [FIVE,
    ['Belum dipakai: Budi "ga bisa Senin", Joko "ga bisa Rabu". Tulis di kotak "Ada yang ga bisa?" ya, misalnya: Budi ga bisa hari 3']]);
  assert.deepEqual(Planner.schedule(inputOf(LIST, { kind: 'takjil', rules: 'Budi ga bisa hari 1\nJoko ga bisa hari 2' })).nameProblems, []); // written since
  assert.deepEqual(Planner.schedule(inputOf('Budi (ga bisa Sabtu)\nSari')).ruleProblems.map(p => say(p)), ['Sabtu ga ada di jadwal, jadi dilewat.']);
});

test('people and other words in brackets stay as they are', () => {
  const people = ['Pak Budi (No. 12)', 'Pak Kamis', 'Sri Rabu', 'Izinudin', 'Bisawarna', 'Budi (blok A)', 'Pak RT', 'Jangkung', 'Absalom', 'Hari'];
  assert.deepEqual([names(people.join('\n')), notes(people.join('\n'))], [people, []]);
  assert.deepEqual([names('Pak Slamet (RT 05, ga bisa Senin)\nSari')[0], notes('Pak Slamet (RT 05, ga bisa Senin)\nSari')], ['Pak Slamet (RT 05)', ['Pak Slamet (RT 05): ga bisa Senin']]);
  assert.deepEqual([names('Sri Rabu ga bisa Senin\nPak Kamis izin Selasa'), notes('Sri Rabu ga bisa Senin\nPak Kamis izin Selasa')], [['Sri Rabu', 'Pak Kamis'], ['Sri Rabu: ga bisa Senin', 'Pak Kamis: izin Selasa']]);
});

test('the same name twice: each keeps its own note, one person has both', () => {
  const text = 'Budi (ga bisa Senin)\nSari\nBudi ga bisa Rabu';
  assert.deepEqual(notes(text), ['Budi (1): ga bisa Senin', 'Budi (2): ga bisa Rabu']);
  const same = Planner.schedule(Planner.dropOldAnswers(Planner.answerSame(inputOf(text), ['budi'], 'same')));
  assert.deepEqual([same.setup.people, same.nameProblems[0].rules], [['Budi', 'Sari'], ['Budi ga bisa Senin', 'Budi ga bisa Rabu']]);
});

test('the days of a name are changed by a tap: the note is taken over into the box, the names stay as typed', () => {
  const input = inputOf(LIST), shown = Planner.schedule(input);
  assert.deepEqual(Planner.blockedDays(input, shown, 'Budi'), [0]);
  assert.equal(Planner.blockDays(input, shown, 'Budi', [0]), input);
  const more = Planner.dropOldAnswers(Planner.blockDays(input, shown, 'Budi', [0, 1])), free = Planner.dropOldAnswers(Planner.blockDays(input, shown, 'Budi', []));
  assert.deepEqual([more.names, more.rules, Planner.blockedDays(more, Planner.schedule(more), 'Budi')], [LIST, 'Budi ga bisa Senin, Selasa', [0, 1]]);
  assert.deepEqual([free.names, free.rules, Planner.blockedDays(free, Planner.schedule(free), 'Budi')], [LIST, '', []]);
  assert.deepEqual(Planner.blockedDays(free, Planner.schedule(free), 'Joko'), [2]);
  const only = inputOf('Budi cuma bisa Jumat\nSari');
  assert.equal(Planner.blockDays(only, Planner.schedule(only), 'Budi', [0, 1, 2]).rules, 'Budi cuma bisa Kamis, Jumat');
});

test('a day and a comma before names, on several lines', () => {
  const text = 'Senin, Budi, Sari\nSelasa, Joko, Dewi\nRabu, Agus, Rina', { names: read, problems } = readNames(text);
  assert.deepEqual(read, ['Budi', 'Sari', 'Joko', 'Dewi', 'Agus', 'Rina']);
  assert.deepEqual(problems.map(p => say(p)), ['"Senin", "Selasa", "Rabu" itu nama hari, jadi ga ikut giliran.']);
  assert.equal(readNames(text, { [problems[0].key]: 'name' }).names.length, 9);
  assert.deepEqual(names('1. Senin, 28 Desember, Budi\n2. Selasa, Minggu Santoso, Dewi'), ['Budi', 'Minggu Santoso', 'Dewi']);
  assert.deepEqual(names('Hari, Budi, Sari\nHari Santoso, Joko'), ['Hari', 'Budi', 'Sari', 'Hari Santoso', 'Joko']);
  assert.deepEqual([names('Jumat, Budi, Sari'), said('Jumat, Budi, Sari')], [['Jumat', 'Budi', 'Sari'], []]);
});

test('lines that end a list, and empty places, get no turn', () => {
  const three = ['Budi', 'Sari', 'Joko'], notName = text => `"${text}" kayaknya bukan nama, jadi ga ikut giliran.`;
  for (const end of ['Itu saja ya', 'Itu aja', 'Hormat kami', 'Hormat kami,', 'Ttd', 'TTD', 'ttd.', 'kosong', '(kosong)', 'Kosong']) {
    for (const list of ['Budi\nSari\nJoko\n', '1. Budi\n2. Sari\n3. Joko\n']) assert.deepEqual([names(list + end), said(list + end)], [three, [notName(end)]], list + end);
  }
  assert.deepEqual([names('1. Budi\n2. (kosong)\n3. Sari\n4. kosong\n5. Joko'), said('1. Budi\n2. (kosong)\n3. Sari\n4. (kosong)\n5. Joko')], [three, [notName('(kosong)')]]);
  assert.deepEqual([names('1. Budi\n2. Sari\n3. Joko, terima kasih'), said('1. Budi\n2. Sari\n3. Joko, terima kasih')], [three, [notName('terima kasih')]]);
  assert.deepEqual(names('Budi, Sari, Joko, makasih ya'), three);
  assert.deepEqual(names('Budi, (kosong), Sari, Joko'), three);
});

test('names under "Hormat kami" are the signature only when the list has numbers', () => {
  const signed = 'Hormat kami,\nKetua RT 05\nPak Slamet';
  assert.deepEqual(names(`1. Budi\n2. Sari\n\n${signed}`), ['Budi', 'Sari']);
  assert.deepEqual(readNames(`1. Budi\n2. Sari\n${signed}`).problems.map(p => p.type), ['talk', 'unnumbered', 'unnumbered']);
  assert.deepEqual(names(`1. Budi\n2. Sari\n${signed}\nSekretaris\nBu Rina`), ['Budi', 'Sari']);
  assert.deepEqual(names(`Budi\nSari\n${signed}`), ['Budi', 'Sari', 'Ketua RT 05', 'Pak Slamet']);
});

test('names that begin like an answer stay people', () => {
  const people = ['Siap Budiman', 'Nanti Lestari', 'Sri', 'Hari', 'Hormat Siregar', 'Kosongan'];
  assert.deepEqual([names(people.join('\n')), said(people.join('\n'))], [people, []]);
  for (const talk of ['Siap pak', 'Siap Pak', 'siap laksanakan', 'Nanti malam ya', 'Nanti Malam', 'Siap']) assert.deepEqual(names(`Budi\nSari\n${talk}`), ['Budi', 'Sari'], talk);
});

test('"kecuali" beside a name is a "ga bisa"', () => {
  const others = ['Sari', 'Dewi', 'Agus', 'Rina'];
  for (const [line, ...days] of [['Budi (kecuali Senin)', 0], ['Budi kecuali Senin', 0], ['Budi (kecuali Senin & Rabu)', 0, 2], ['Budi - kecuali hari Senin', 0],
    ['Budi (bisa kecuali Senin)', 0], ['Budi (bisa semua kecuali Senin)', 0], ['Budi bisa semua hari kecuali Senin', 0], ['1. Budi [Kecuali Senin, Rabu]', 0, 2]]) {
    assert.deepEqual(rulesOf([line, ...others].join('\n')), [['Budi', ...others], [['Budi', 'not', ...days]], ['noteUsed']], line);
  }
  assert.deepEqual(rulesOf('Budi, Sari kecuali Senin, Joko'), [['Budi', 'Sari', 'Joko'], [['Sari', 'not', 0]], ['noteUsed']]);
  for (const line of ['Budi (kecuali hari 3)', 'Budi kecuali hari 3']) assert.deepEqual(rulesOf(`${line}\nSari`, numberedSlots('day', 9), 'day'), [['Budi', 'Sari'], [['Budi', 'not', 3]], ['noteUsed']], line);
  for (const line of ['Budi (kecuali pekan 2)', 'Budi kecuali pekan 2']) assert.deepEqual(rulesOf(`${line}\nSari`, numberedSlots('week', 4), 'week'), [['Budi', 'Sari'], [['Budi', 'not', 2]], ['noteUsed']], line);

  const input = inputOf(['Budi (kecuali Senin)', ...others].join('\n'));
  let shown = Planner.schedule(input);
  assert.deepEqual(shown.nameProblems.map(p => say(p)), ['Dari daftar nama, ini ikut dipakai: Budi ga bisa Senin.']);
  for (let i = 0; i < 50; i++) {
    shown = Planner.schedule(input, shown, { again: true });
    assert.ok(!turnsOf(shown, 'Budi').includes('Senin'));
  }
  const back = Planner.restore(Planner.keep(input, shown));
  assert.deepEqual([back.input.names, back.shown.plan, back.shown.nameProblems], [input.names, shown.plan, shown.nameProblems]);
});

test('"kecuali" that is not surely a "ga bisa" is not used', () => {
  for (const note of ['ga bisa kecuali Senin', '(ga bisa kecuali Senin)', '(kecuali Snin)']) assert.deepEqual(rulesOf(`Budi ${note}\nSari`), [['Budi', 'Sari'], [], ['noteUnused']], note);
  for (const line of ['semua kecuali Budi', 'Semua ikut kecuali Budi', 'Semua ikut (kecuali Budi)', 'Semua ikut kecuali Senin', 'Setiap hari kecuali Minggu', 'Satu tim kecuali Budi']) {
    assert.deepEqual(rulesOf(`${line}\nSari\nDewi`), [[line, 'Sari', 'Dewi'], [], []], line);
  }
});

test('a note in brackets about a day that is not clear is told, not used', () => {
  for (const note of ['Senin kerja', 'Senin ada acara', 'Senin', 'Senin & Rabu', 'kerja hari Senin', 'SENIN KERJA', 'weekend kerja', 'hari 3 kerja']) {
    const shown = Planner.schedule(inputOf(`Budi (${note})\nSari\nDewi\nAgus\nRina`));
    assert.deepEqual([shown.setup.people, Planner.blockedDays(inputOf(`Budi (${note})\nSari`), shown, 'Budi')], [['Budi', 'Sari', 'Dewi', 'Agus', 'Rina'], []], note);
    assert.deepEqual(shown.nameProblems.map(p => say(p)), [`Belum dipakai: Budi "${note}". Tulis di kotak "Ada yang ga bisa?" ya, misalnya: Budi ga bisa Senin`], note);
  }
  assert.deepEqual([names('Budi (RT 05, Senin kerja)\nSari')[0], notes('Budi (RT 05, Senin kerja)\nSari')], ['Budi (RT 05)', ['Budi (RT 05): Senin kerja']]);
  assert.deepEqual(rulesOf('Budi (Senin kerja, ga bisa Rabu)\nSari'), [['Budi', 'Sari'], [['Budi', 'not', 2]], ['noteUsed', 'noteUnused']]);
});

test('brackets without a day, and people named after a day, give no notice', () => {
  const people = ['Budi (RT 05)', 'Budi (Pak RT)', 'Bu Ani (bendahara)', 'Sari (blok C no 12)', 'Minggu Santoso', 'Sri Rabu', 'Pak Kamis', 'Budi (Minggu Santoso)', 'Slamet (suami Bu Kamis)'];
  const read = readNames(people.join('\n'));
  assert.deepEqual([read.names, read.problems, read.notes], [people, [], []]);
});

test('a very long line is read at once', () => {
  const start = Date.now();
  for (const piece of ['Senin, 28 ', 'Senin, ', 'min senin ', 'minggu 2 ', 'hari 3, ', 'ga bisa ', 'bisa Senin ', '(', 'izin, ', 'kecuali ', 'kecuali Senin ', '(Senin ', '(Senin kerja) ']) readNames(`Budi ga bisa ${piece.repeat(1000)}x\nSari`);
  assert.ok(Date.now() - start < 3000);
});
