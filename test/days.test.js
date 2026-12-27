// Weekdays in an old schedule are no people: over the names, or as a label before them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readNames } = require('../reading.js');
const { say } = require('../words.js');
const Planner = require('../planner.js');

const names = text => readNames(text).names;
const said = text => readNames(text).problems.map(p => say(p));
const daysSaid = (...days) => `${days.map(day => `"${day}"`).join(', ')} itu nama hari, jadi ga ikut giliran.`;
const answered = (text, how = 'name') => {
  const input = { ...Planner.freshInput(), names: text };
  return Planner.dropOldAnswers(Planner.answerLine(input, readNames(text).problems.find(p => p.type === 'days').key, how));
};

const RONDA = 'JADWAL RONDA RT 05\nSenin\n1. Pak Budi\n2. Pak Joko\nSelasa\n1. Pak Agus\n2. Pak Slamet\nRabu\n1. Pak Dedi\n2. Pak Tono';
const SIX = ['Pak Budi', 'Pak Joko', 'Pak Agus', 'Pak Slamet', 'Pak Dedi', 'Pak Tono'];

test('a day over each group gets no turn, told in one line', () => {
  assert.deepEqual(names(RONDA), SIX);
  assert.deepEqual(said(RONDA), ['"JADWAL RONDA RT 05" kayaknya judul, jadi ga ikut giliran.', daysSaid('Senin', 'Selasa', 'Rabu')]);
});

test('a line that is only a day, however it is written', () => {
  for (const day of ['Senin', 'SENIN', 'senin', 'Senen', 'Selasa', 'Rabu', 'Rebo', 'Kamis', 'Kemis', 'Jumat', "Jum'at", 'Jum’at', 'Jumaat', 'Sabtu', 'Minggu', 'Ahad',
    'Hari Senin', 'HARI JUMAT', 'Senin malam', 'Malam Senin', 'Malam Minggu', 'Hari Senin malam', 'Senin, 28 Desember 2026', 'Senin 28/12', 'Senin 28-12-2026',
    'Senin (28 Des)', 'Senin tgl 28', 'Senin 22:00', 'Senin 22.00 - 04.00', 'Senin & Kamis', 'Senin - Rabu', 'Senin-Rabu', 'Senin, Rabu dan Jumat', 'Senin s/d Rabu',
    'Senin 28/12 - Rabu 30/12']) {
    for (const line of [day, `${day}:`, `*${day}*`, `*${day}:*`, `1. ${day}`, `- ${day}`, `• ${day}`, `📅 ${day}`]) {
      const { names: read, problems } = readNames(`${line}\nBudi\nSari`);
      assert.deepEqual(read, ['Budi', 'Sari'], line);
      assert.deepEqual(problems.map(p => p.type), ['days'], line);
    }
  }
  assert.deepEqual(said('*Senin:*\nBudi\nSari'), [daysSaid('Senin')]);
  assert.deepEqual(said('1. Senin, 28 Desember 2026\nBudi\nSari'), [daysSaid('Senin, 28 Desember 2026')]);
});

test('people with a day in their name, and Hari, keep their turn with no note', () => {
  const people = ['Minggu Santoso', 'Sabtu Wijaya', 'Pak Kamis', 'Pak Rebo', 'Bu Senin', 'Hari', 'Hari Santoso', 'Sri Rabu', 'Min', 'Jum', 'Seno', 'Rabukti', 'Jumati', 'Pak Hari'];
  for (const text of [people.join('\n'), people.join(', '), people.map((name, i) => `${i + 1}. ${name}`).join('\n')]) {
    assert.deepEqual(names(text), people);
    assert.deepEqual(said(text), []);
  }
  assert.deepEqual(names('Hari, Budi, Sari'), ['Hari', 'Budi', 'Sari']);
  assert.deepEqual(names('Senin: Hari, Pak Kamis\nSelasa: Minggu Santoso'), ['Hari', 'Pak Kamis', 'Minggu Santoso']);
  assert.deepEqual(names('Minggu - Santoso\nBudi'), ['Minggu - Santoso', 'Budi']);
});

test('a day before names goes, the names stay', () => {
  const six = ['Budi', 'Sari', 'Joko', 'Dewi', 'Agus', 'Rina'], told = [daysSaid('Senin', 'Selasa', 'Rabu')];
  for (const text of [
    'Senin: Budi, Sari\nSelasa: Joko, Dewi\nRabu: Agus, Rina',
    'Senin : Budi, Sari\n*Selasa*: Joko, Dewi\n- Rabu: Agus, Rina',
    '1. Senin: Budi, Sari\n2. Selasa: Joko, Dewi\n3. Rabu: Agus, Rina',
    'Senin: Budi, Sari / Selasa: Joko, Dewi / Rabu: Agus, Rina',
    'Senin - Budi, Sari\nSelasa - Joko, Dewi\nRabu – Agus, Rina',
    'Senin: 1. Budi 2. Sari\nSelasa: 1. Joko 2. Dewi\nRabu: 1. Agus 2. Rina',
    'Senin\tBudi\tSari\nSelasa\tJoko\tDewi\nRabu\tAgus\tRina',
    '1\tSenin\tBudi, Sari\n2\tSelasa\tJoko, Dewi\n3\tRabu\tAgus, Rina',
  ]) {
    assert.deepEqual(names(text), six, text);
    assert.deepEqual(said(text), told, text);
  }
  assert.deepEqual(names("Senin & Kamis: Budi\nMalam Minggu: Joko, Dewi\nJum'at, 1 Januari 2027: Agus"), ['Budi', 'Joko', 'Dewi', 'Agus']);
  assert.deepEqual(names('Senin: Budi\nSelasa: Joko\nMinggu: libur'), ['Budi', 'Joko']);
});

test('one tap brings the days back, and they stay', () => {
  const input = answered(RONDA), { setup, nameProblems } = Planner.schedule(input);
  assert.deepEqual(setup.people, ['Senin', 'Pak Budi', 'Pak Joko', 'Selasa', 'Pak Agus', 'Pak Slamet', 'Rabu', 'Pak Dedi', 'Pak Tono']);
  assert.deepEqual(nameProblems.map(p => p.type), ['title']);
  assert.deepEqual(Planner.restore(Planner.keep(input, Planner.schedule(input))).shown.setup.people, setup.people);
  assert.deepEqual(readNames('Senin, 28 Desember 2026\nBudi', answered('Senin, 28 Desember 2026\nBudi').answers).names, ['Senin 28 Desember 2026', 'Budi']);
});

test('a label before names has nothing to bring back', () => {
  assert.equal(readNames('Senin: Budi\nSelasa: Joko').problems[0].key, undefined);
  const mixed = 'Senin: Budi\nJumat\nJoko', { names: read, problems } = readNames(mixed, answered(mixed).answers);
  assert.deepEqual(read, ['Budi', 'Jumat', 'Joko']);
  assert.deepEqual(problems, [{ type: 'days', texts: ['Senin'] }]);
});

test('the question about the same name is for people, never for a day', () => {
  const twice = 'Senin\nBudi\nSari\nRabu\nBudi\nSENIN\nJoko', { names: read, problems } = readNames(twice);
  assert.deepEqual(read, ['Budi (1)', 'Sari', 'Budi (2)', 'Joko']);
  assert.deepEqual(problems.map(p => say(p)), [daysSaid('Senin', 'Rabu'), 'Ada 2 Budi. Orangnya sama?']);
  const back = readNames(twice, answered(twice).answers);
  assert.deepEqual(back.names, ['Senin', 'Budi (1)', 'Sari', 'Rabu', 'Budi (2)', 'Joko']);
  assert.deepEqual(back.problems.map(p => p.type), ['sameName']);
});

test('the numbers still tell what is under the list', () => {
  const unnumbered = text => readNames(text).problems.filter(p => p.type === 'unnumbered').flatMap(p => p.texts);
  assert.deepEqual(names(`${RONDA}\nKetua RT 05\nPak Hasan`), SIX);
  assert.deepEqual(unnumbered(`${RONDA}\nKetua RT 05\nPak Hasan`), ['Ketua RT 05', 'Pak Hasan']);
  assert.deepEqual(unnumbered('1. Senin\n- Budi\n- Sari\n2. Selasa\n- Joko\nKetua RT'), ['Ketua RT']);
  assert.deepEqual(unnumbered('1. Senin: Budi\n2. Selasa: Joko\nKetua RT'), ['Ketua RT']);
  assert.deepEqual(unnumbered('1. Budi\n2. Sari\nSenin, 28 Desember 2026\nKetua RT'), ['Ketua RT']);
  assert.deepEqual(names('Senin\n1. Budi\n2. Sari\nSelasa\nJoko\nDewi'), ['Budi', 'Sari', 'Joko', 'Dewi']);
  assert.deepEqual(names('1. Senin\nBudi\nSari\n2. Selasa\nJoko'), ['Budi', 'Sari', 'Joko']);
  assert.deepEqual(names('1. Budi\nSelasa\nJoko'), ['Budi', 'Joko']);
});

test('a very long line of days is read at once', () => {
  const start = Date.now();
  for (const piece of ['Senin ', 'Senin, 28 ', 'Senin - ', '1 ', '- ']) readNames(`Senin ${piece.repeat(3000)}x\nBudi`);
  assert.ok(Date.now() - start < 2000);
});
