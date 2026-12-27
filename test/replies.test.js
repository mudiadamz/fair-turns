// Replies of who can't, copied from a chat, and sheets with more columns than the names.
const test = require('node:test');
const assert = require('node:assert/strict');
const { weekdaySlots } = require('../sharing.js');
const { readNames, readRules } = require('../reading.js');
const { say } = require('../words.js');
const Planner = require('../planner.js');
const Picture = require('../picture.js');

const names = text => readNames(text).names;
const said = text => readNames(text).problems.map(p => say(p));
const noName = (...texts) => [`${texts.map(text => `"${text}"`).join(', ')} kayaknya bukan nama, jadi ga ikut giliran.`];
const sheet = (...rows) => rows.map(cells => cells.join('\t')).join('\n');
const chat = reply => `[19.04, 26/12/2026] Agus: Agus hadir\n[19.05, 26/12/2026] Dedi: ${reply}\n[19.06, 26/12/2026] Rudi: ikut`;

test('who answers that they cannot gets no turn, and it is told', () => {
  for (const reply of ['maaf ga bisa', 'Maaf, gak bisa', 'nggak bisa', 'ngga bisa pak', 'maaf enggak bisa', 'engga dulu', 'saya tidak bisa', 'tdk bisa', 'gabisa pak',
    'maaf g bisa', 'pak gk bisa', 'izin pak', 'Izin dulu ya', 'ijin', 'absen', 'saya absen', 'libur dulu', 'saya berhalangan', 'Dedi izin', 'Budi ga bisa Senin', '3. ga bisa', '(izin)']) {
    assert.deepEqual(names(chat(reply)), ['Agus', 'Rudi'], reply);
    assert.deepEqual(said(chat(reply)), noName(reply), reply);
  }
  for (const line of ['26/12/26 19.05 - Dedi: maaf ga bisa', '[26/12/26 19.05.10] ~ Dedi: maaf ga bisa', '[26/12 19.05] Dedi Blok C: maaf ga bisa']) {
    assert.deepEqual([names(`Agus\n${line}\nRudi`), said(`Agus\n${line}\nRudi`)], [['Agus', 'Rudi'], noName('maaf ga bisa')], line);
  }
});

test('a real name after a sender is read as before', () => {
  for (const name of ['Slamet', 'Izinudin', 'Gani', 'Pak Liburanto', 'Tidar', 'Absalom', 'Maafi Rahma']) {
    assert.deepEqual([names(chat(name)), said(chat(name))], [['Agus', name, 'Rudi'], []], name);
  }
  assert.deepEqual(names(chat('1. Slamet 2. Joko (izin) 3. Budi')), ['Agus', 'Slamet', 'Joko', 'Budi', 'Rudi']);
  assert.deepEqual(readNames(chat('Slamet (izin Senin)')).notes.map(n => [n.person, n.text]), [['Slamet', 'izin Senin']]);
  assert.deepEqual([names('[19.04, 26/12/2026] Pak RT: Absen ronda:\n1. Slamet\n2. Agus'), said('[19.04, 26/12/2026] Pak RT: Absen ronda:\n1. Slamet\n2. Agus')], [['Slamet', 'Agus'], []]);
});

test('several parts with commas: only the part of who cannot is left out', () => {
  const lists = [
    ['Slamet, Agus, Dedi izin', ['Slamet', 'Agus'], ['Dedi izin']],
    ['Dedi izin, Slamet, Agus', ['Slamet', 'Agus'], ['Dedi izin']],
    ['slamet, dedi ga bisa, agus', ['slamet', 'agus'], ['dedi ga bisa']],
    ['Slamet, Agus dan Dedi absen', ['Slamet', 'Agus'], ['Dedi absen']],
    ['Slamet, Dedi izin, Joko tidak bisa', ['Slamet'], ['Dedi izin', 'Joko tidak bisa']],
    ['1. Slamet, 2. Agus, 3. Dedi izin', ['Slamet', 'Agus'], ['Dedi izin']],
    ['Siti Aminah, S.Pd, Agus hadir, Hari libur', ['Siti Aminah, S.Pd', 'Agus'], ['Hari libur']],
    ['Slamet, Agus, saya izin', ['Slamet', 'Agus'], ['saya izin']],
    ['Slamet (izin Senin), Agus, Dedi izin', ['Slamet', 'Agus'], ['Dedi izin']],
  ];
  for (const [reply, people, out] of lists) {
    const list = `[19.05, 26/12/2026] Pak RT: ${reply}\n[19.06, 26/12/2026] Rudi: ikut`;
    assert.deepEqual([names(list), said(list)], [[...people, 'Rudi'], out.flatMap(part => noName(part))], reply);
  }
});

test('a plain answer with a comma gives nobody a turn', () => {
  for (const reply of ['maaf, ga bisa', 'maaf pak, saya izin', 'Maaf, saya ga bisa, ada acara', 'Waduh, ga bisa pak', 'Pak, izin ya', 'Pak Slamet, maaf ga bisa', 'maaf Pak Slamet, ga bisa',
    'izin, anak sakit', 'maaf, malam ini lembur, ga bisa', 'hari ini libur dulu, mau mudik', 'ga bisa, lagi di luar kota', 'iya, tapi ga bisa']) {
    assert.deepEqual([names(chat(reply)), said(chat(reply))], [['Agus', 'Rudi'], noName(reply)], reply);
  }
});

test('typed rules work as before', () => {
  const { rules, problems } = readRules('Budi ga bisa Senin\nSari libur Selasa', ['Budi', 'Sari'], weekdaySlots([0, 1, 2]), 'weekday');
  assert.deepEqual([rules.map(rule => [rule.person, rule.days]), problems], [[['Budi', [0]], ['Sari', [1]]], []]);
});

const TWO = ['Adit Pratama', 'Siti Aminah'];
test('a sheet without a head: only the first cell that can be a name', () => {
  assert.deepEqual(names('1\t7A\tAdit Pratama\tBandung'), ['Adit Pratama']);
  const towns = sheet([1, '7A', TWO[0], 'Bandung'], [2, '7A', TWO[1], 'Garut']);
  assert.deepEqual([names(towns), said(towns)], [TWO, noName('7A', 'Bandung', 'Garut')]);
  for (const grade of ['VII A', 'VII-A', 'XI IPA', 'XI IPA 2', 'X', 'xii ips 1', 'Kelas 7A', '7 A', 'IX.B']) {
    assert.deepEqual(names(sheet([1, grade, TWO[0], 'L'], [2, grade, TWO[1], 'P'])), TWO, grade);
  }
  assert.deepEqual(names(sheet(['L', '0098765431', TWO[0], '7A'], ['P', '0098765432', TWO[1], '7A'])), TWO);
  assert.deepEqual(names(sheet([TWO[0], 'Bandung'], [TWO[1], 'Garut'])), TWO);
  assert.deepEqual(names(sheet([1, '7A', 'I Made Arya', 'Denpasar'], [2, '7A', 'V. Sari', 'Ubud'])), ['I Made Arya', 'V. Sari']);
  assert.deepEqual(names(sheet(['1.', 'Dedi (blok B no 2)', 'hadir'], ['2.', 'Adit 2010', ''])), ['Dedi (blok B no 2)', 'Adit 2010']);
  assert.deepEqual(names(sheet([1, '7A', TWO[0]], [2, '7A', TWO[1]], [3, '7A', ''])), TWO);
});

test('a sheet with a head: the column of the names, wherever it stands', () => {
  for (const head of ['Nama', 'NAMA', 'Nama Siswa', 'Nama Lengkap', 'Nama Siswa/i', 'nama lengkap siswa', 'Nama:']) {
    const list = sheet(['No', 'Kota', head, 'Kelas'], [1, 'Bandung', TWO[0], '7A'], [2, 'Garut', TWO[1], '7A']);
    assert.deepEqual([names(list), said(list)], [TWO, []], head);
  }
  assert.deepEqual(names(sheet(['Nama Ayah', 'Nama Sekolah', 'Nama Siswa'], ['Joko', 'SMP Satu', TWO[0]], ['Tono', 'SMP Satu', TWO[1]])), TWO);
  assert.deepEqual(names(sheet(['DAFTAR SISWA', '', ''], ['Wali Kelas', 'Bu Rina', ''], ['No', 'Nama', 'Kota'], [1, TWO[0], 'Bandung'], [2, TWO[1], 'Garut'])), TWO);
  const gap = sheet(['No', 'Nama', 'Kota'], [1, TWO[0], 'Bandung'], [2, '', 'Garut'], [3, TWO[1], ''], [4, '', '']);
  assert.deepEqual([names(gap), said(gap)], [TWO, noName('Garut')]);
  const other = sheet(['No', 'Siswa', 'Kota'], [1, TWO[0], 'Bandung'], [2, TWO[1], 'Bandung']);
  assert.deepEqual([names(other), said(other)], [TWO, [...noName('Bandung'), ...noName('No Siswa Kota')]]);
});

test('names side by side: one tap takes the others in; many cells are told short', () => {
  const pairs = sheet(['Budi', 'Ani'], ['Citra', 'Dewi']), start = { ...Planner.freshInput(), names: pairs };
  const [problem] = readNames(pairs).problems, yes = Planner.dropOldAnswers(Planner.answerLine(start, problem.key, 'name'));
  assert.deepEqual([names(pairs), Planner.schedule(yes).setup.people, Planner.schedule(yes).nameProblems], [['Budi', 'Citra'], ['Budi', 'Ani', 'Citra', 'Dewi'], []]);
  assert.deepEqual(names('Budi\tAni\tCitra'), ['Budi Ani Citra']);
  const letters = [...'abcdefghijklmnopqrst'], many = sheet(...letters.map((a, i) => [i + 1, `Orang ${a}`, `Kota ${a}`]));
  assert.deepEqual(said(many), ['"Kota a", "Kota b", "Kota c", "Kota d", "Kota e", dan 15 lagi kayaknya bukan nama, jadi ga ikut giliran.']);
});

test('nothing of it goes to the group', () => {
  for (const list of [chat('maaf ga bisa'), sheet([1, '7A', TWO[0], 'Bandung'], [2, '7A', TWO[1], 'Garut'])]) {
    const { setup, plan, unit } = Planner.schedule({ ...Planner.freshInput(), names: list });
    assert.doesNotMatch(Picture.text({ title: 'Piket', slots: setup.slots, plan, unit, address: '' }), /maaf|bisa|Dedi|7A|Bandung|Garut/);
  }
});
