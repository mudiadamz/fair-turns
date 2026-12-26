// Lists and lines as people really paste them, and what goes to the group.
const test = require('node:test');
const assert = require('node:assert/strict');
const { numberedSlots, weekdaySlots } = require('../sharing.js');
const { readNames, readRules } = require('../reading.js');
const { say, sayMoves } = require('../words.js');
const Planner = require('../planner.js');
const Picture = require('../picture.js');

const names = text => readNames(text).names;
const said = text => readNames(text).problems.map(p => say(p));
const TITLE = 'DAFTAR WARGA RT 05';

test('a title gets no turn, says so, and one tap makes it a person', () => {
  const pasted = '*DAFTAR WARGA RT 05*\n\n1. Pak Slamet\n2. Pak Agus (blok B)\n3. Pak RT\n6. ';
  assert.deepEqual(names(pasted), ['Pak Slamet', 'Pak Agus (blok B)', 'Pak RT']);
  assert.deepEqual(said(pasted), ['"DAFTAR WARGA RT 05" kayaknya judul, jadi ga ikut giliran.']);
  let input = { ...Planner.freshInput(), names: pasted };
  input = Planner.dropOldAnswers(Planner.answerLine(input, readNames(pasted).problems[0].key, 'name'));
  const { setup, nameProblems } = Planner.schedule(input);
  assert.deepEqual([setup.people.length, setup.people[0], nameProblems], [4, TITLE, []]);
  assert.deepEqual(Planner.dropOldAnswers({ ...input, names: 'Andi\nBudi' }).answers, {});
});

test('titles: odd ones above numbers, two lines of them, without numbers, with a colon', () => {
  assert.deepEqual(names('Bismillah ronda minggu ini\n1. Andi\n2. Budi'), ['Andi', 'Budi']);
  assert.deepEqual(names('Kontrakan Bu Haji\n1. Andi\n2. Budi'), ['Andi', 'Budi']);
  assert.deepEqual(names('Nama siswa kelas 7B\nAndi\nBudi'), ['Andi', 'Budi']);
  assert.deepEqual(names('DAFTAR RONDA\nRT 05 RW 02\n\n1. Andi\n2. Budi'), ['Andi', 'Budi']);
  assert.deepEqual(said('DAFTAR RONDA\nRT 05 RW 02\n\n1. Andi\n2. Budi'), ['"DAFTAR RONDA", "RT 05 RW 02" kayaknya judul, jadi ga ikut giliran.']);
  assert.deepEqual(said('Yang ikut:\nAndi\nBudi'), []);
});

test('people are no title', () => {
  for (const list of ['Andi\nBudi\nCitra', 'Listya\nWargani\nNamara\nKelasih']) assert.deepEqual(names(list), list.split('\n'));
  assert.deepEqual(names('Andi\n2. Budi'), ['Andi', 'Budi']);
  assert.deepEqual(names('1. Andi (kelas 7)\n2. Budi'), ['Andi (kelas 7)', 'Budi']);
});

test('commas part names, on any line, but not from a degree or a house', () => {
  assert.deepEqual(names('Andi, Budi, Citra\nDewi, Eka'), ['Andi', 'Budi', 'Citra', 'Dewi', 'Eka']);
  assert.deepEqual(names('Andi, Budi dan Citra'), ['Andi', 'Budi', 'Citra']);
  assert.deepEqual(names('Andi, Budi, dan Citra'), ['Andi', 'Budi', 'Citra']);
  assert.deepEqual(names('1. Andi, 2. Budi'), ['Andi', 'Budi']);
  assert.deepEqual(names('Suparno, M.Pd'), ['Suparno, M.Pd']);
  assert.deepEqual(names('Siti Aminah, S.Pd., M.Pd.\nAhmad Fauzi, SE, MM'), ['Siti Aminah, S.Pd., M.Pd.', 'Ahmad Fauzi, SE, MM']);
  assert.deepEqual(names('Suparno, S.Pd, M. Rizky, M.Ali'), ['Suparno, S.Pd', 'M. Rizky', 'M.Ali']);
  assert.deepEqual(names('Pak Slamet, blok C no 5\nPak Agus (blok B, no 2)\nBu Rini, 12B'), ['Pak Slamet, blok C no 5', 'Pak Agus (blok B, no 2)', 'Bu Rini, 12B']);
});

test('a phone number never stays, a house number does', () => {
  assert.deepEqual(names('Bu Ningsih - 0812-3456-7890\nPak Doni +62 812 3456 7890\nBu Tuti (081234567890)'), ['Bu Ningsih', 'Pak Doni', 'Bu Tuti']);
  assert.deepEqual(names('Bu Ani HP: 0812.3456.7890\n081234567890 Pak Eko\n\u202a+62\u00a0812\u20113456\u20117890\u202c\nAsih WA 0812-xxxx-7890\n0812345678 Xavier'), ['Bu Ani', 'Pak Eko', 'Asih', 'Xavier']);
  assert.deepEqual(names('Pak Slamet no 12\nBu Rini B08'), ['Pak Slamet no 12', 'Bu Rini B08']);
});

const PEOPLE = ['Budi', 'Sari', 'Pak Agus'], WEEK = weekdaySlots([0, 1, 2, 3, 4, 5, 6]);
const rulesSaid = text => readRules(text, PEOPLE, WEEK, 'weekday').problems.map(p => say(p));

test('two people on one line, and the night before a day, are told as what they are', () => {
  assert.deepEqual(rulesSaid('Budi, Sari ga bisa Senin'), ['Satu baris satu orang ya. "Budi, Sari" tulis di baris sendiri-sendiri.']);
  assert.deepEqual(rulesSaid('Budi dan Tono ga bisa Senin'), ['"Budi dan Tono" ga ada di daftar nama.']);
  const thursday = 'Malam Jumat itu Kamis malam. Kalau maksudnya itu, tulis: Pak Agus ga bisa Kamis';
  for (const line of ['Agus ga bisa malam Jumat', "Pak Agus ga bisa malem jum'at", 'Pak Agus malam Jumat ga bisa']) assert.deepEqual(rulesSaid(line), [thursday]);
  assert.deepEqual(rulesSaid('Budi cuma bisa malam Senin'), ['Malam Senin itu Minggu malam. Kalau maksudnya itu, tulis: Budi cuma bisa Minggu']);
  assert.deepEqual(rulesSaid(thursday.split('tulis: ')[1]), []);
});

test('messages stay short: twelve short days are one, seventy names are five', () => {
  const input = Planner.freshInput();
  Object.assign(input, { kind: 'takjil', names: 'Ani\nBudi\nCitra', rules: 'Ani ga bisa hari 1-12\nBudi ga bisa hari 1-12' });
  input.choices.takjil.perTurn = 2;
  const { findings, unit } = Planner.schedule(input);
  assert.equal(say(findings[0], unit), 'Hari 1-12 kurang 1 orang.');
  assert.equal(findings.filter(f => f.type === 'short').length, 1);
  const people = Array.from({ length: 70 }, (_, i) => `N${i + 1}`);
  assert.equal(say({ type: 'leftOut', people }), '70 orang belum kebagian: N1, N2, N3, N4, N5, dan 65 lagi.');
  const [first, , , , , , , , ninth] = numberedSlots('day', 9);
  assert.equal(sayMoves([{ person: 'Ani', to: [first] }, { person: 'Budi', to: [ninth] }], 'day'), 'Ani pindah ke hari 1, Budi ke hari 9.');
});

test('the text for the group: turns and names, no reasons, the address only when there is one', () => {
  const data = { title: '*Ronda* RT 5', slots: weekdaySlots([0, 1]), plan: [['Budi', 'Sari'], []], unit: 'weekday', address: 'example.com' };
  assert.equal(Picture.text(data), '*Ronda RT 5*\n\n*Senin*: Budi, Sari\n*Selasa*: (kosong)\n\nBikin jadwal giliran: https://example.com');
  assert.ok(Picture.text({ ...data, address: '' }).endsWith('*Selasa*: (kosong)'));
  assert.match(Picture.text({ ...data, unit: 'day', slots: numberedSlots('day', 2) }), /^\*Hari 1\*: Budi, Sari$/m);
});

test('long names in the picture: the first real name stays, two people never look the same', () => {
  const fits = text => text.length <= 18;
  assert.equal(Picture.shorten('Muhammad Rizky Ramadhan', fits), 'Muhammad Rizky R.');
  assert.match(Picture.shorten('Pak Muhammad Rizky Rahmat Hidayat', fits), /^Pak Muhammad/);
  const twins = Picture.linesOf(['Muhammad Rizky Ramadhan', 'Muhammad Rizky Rahmat'], fits);
  assert.notDeepEqual(...twins.values());
  assert.match(Picture.linesOf(['Muhammad Rizky Ramadhan (2)'], fits).get('Muhammad Rizky Ramadhan (2)').join(' '), /\(2\)$/);
});
