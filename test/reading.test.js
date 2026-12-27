const test = require('node:test');
const assert = require('node:assert/strict');
const { weekdaySlots, numberedSlots } = require('../sharing.js');
const { readNames, readRules, readDays } = require('../reading.js');
const { say } = require('../words.js');

const WEEK = weekdaySlots([0, 1, 2, 3, 4]);
const PEOPLE = ['Budi Santoso', 'Sari Melati', 'Pak Joko', 'Muhammad Rizky Ramadhan', 'Dewi Anjani', 'Dewi Lestari'];
const names = text => readNames(text).names;
const weekRules = (text, people = PEOPLE, slots = WEEK) => readRules(text, people, slots, 'weekday');
const saidFor = (...args) => weekRules(...args).problems.map(p => say(p));
const days = text => readDays(text, 'weekday');
const free = (read, person, slots = WEEK) => slots.filter(s => !read.cannot(person, s.key)).map(s => s.label);

test('names: numbers, bullets, emoji, bold and spaces come off; Pak, Bu and initials stay', () => {
  assert.deepEqual(names('1. Budi\n2) Sari\n3.Pak  Joko\n- Bu Rina\n• Dewi A.\n* M. Rizky\n\n   \n'), ['Budi', 'Sari', 'Pak Joko', 'Bu Rina', 'Dewi A.', 'M. Rizky']);
  assert.deepEqual(names('1️⃣ Budi ✅\r\n🧹 *Sari* 🙏🏽\r\n\u200e10. Joko\u00a0Susilo\r\n4 Umi\r\n5.\r\n6.\r\n-----'), ['Budi', 'Sari', 'Joko Susilo', 'Umi']);
});

test('names: a heading is not a name, one line with commas is a list, a degree is not a second name', () => {
  assert.deepEqual(names('*Piket 7A:*\nBudi\nSari'), ['Budi', 'Sari']);
  assert.deepEqual(names('Budi, Sari,Joko,'), ['Budi', 'Sari', 'Joko']);
  assert.deepEqual(names('Yang ikut:\nBudi, Sari'), ['Budi', 'Sari']);
  assert.deepEqual(names('Rina Marlina, S.Pd\nJoko'), ['Rina Marlina, S.Pd', 'Joko']);
  assert.deepEqual(names(''), []);
});

test('names: one, or over a hundred', () => {
  assert.deepEqual(readNames('Budi').problems.map(p => say(p)), ['Baru satu nama. Tambah minimal satu lagi.']);
  const many = readNames(Array.from({ length: 104 }, (_, i) => 'Orang ' + (i + 1)).join('\n'));
  assert.equal(many.names.length, 100);
  assert.deepEqual(many.problems.map(p => say(p)), ['Maksimal 100 nama. Yang dipakai 100 pertama.']);
});

test('the same name twice: two people until answered', () => {
  const list = 'Budi\nSari\nbudi';
  const asked = readNames(list);
  assert.deepEqual(asked.names, ['Budi (1)', 'Sari', 'budi (2)']);
  assert.deepEqual(asked.problems.map(p => say(p)), ['Ada 2 Budi. Orangnya sama?']);
  assert.deepEqual(readNames(list, { budi: 'same' }), { names: ['Budi', 'Sari'], problems: [], notes: [] });
  assert.deepEqual(readNames(list, { budi: 'different' }), { names: ['Budi (1)', 'Sari', 'budi (2)'], problems: [], notes: [] });
  assert.equal(new Set(names('Budi\nBudi\nBudi (1)').map(n => n.toLowerCase())).size, 3);
});

test('rules: every way to write "ga bisa"', () => {
  for (const no of ['ga bisa', 'gak bisa', 'nggak bisa', 'enggak bisa', 'tidak bisa', 'tdk bisa', 'g bisa', 'gabisa', 'GA BISA', 'libur', 'berhalangan', 'ga bs', 'kecuali', 'bisa kecuali', 'bisa semua kecuali']) {
    const read = weekRules(`Budi ${no} Senin`);
    assert.deepEqual(read.problems, [], no);
    assert.deepEqual(free(read, 'Budi Santoso'), ['Selasa', 'Rabu', 'Kamis', 'Jumat'], no);
  }
  for (const only of ['cuma bisa', 'hanya bisa', 'cuman bisa', 'bisanya', 'bisanya cuma']) assert.deepEqual(free(weekRules(`Sari ${only} Jumat`), 'Sari Melati'), ['Jumat'], only);
});

test('rules: the day may come first, and a reason after it', () => {
  for (const line of ['Budi hari Senin ga bisa', 'Senin Budi ga bisa', '1. Budi: ga bisa hari Senin', 'Budi ga bisa Senin (kerja)', 'Budi ga bisa Senin, soalnya kerja', 'Budi ga bisa Senin malam']) {
    const read = weekRules(line);
    assert.deepEqual(read.problems, [], line);
    assert.deepEqual(free(read, 'Budi Santoso'), ['Selasa', 'Rabu', 'Kamis', 'Jumat'], line);
  }
});

test('days: short, spelled otherwise, joined, from-to', () => {
  assert.deepEqual(days("Sen, sel & Jum'at"), [0, 1, 4]);
  assert.deepEqual(days('Senen dan Jum’at sama Ahad'), [0, 4, 6]);
  assert.deepEqual(days('Jum at, Jumaat, jumat!'), [4]);
  assert.deepEqual(days('Senin-Rabu'), [0, 1, 2]);
  assert.deepEqual(days('Kamis s/d Sabtu'), [3, 4, 5]);
  assert.deepEqual(days('Sabtu sampai Senin'), [5, 6, 0]);
  assert.deepEqual(days('Senin/Kamis'), [0, 3]);
});

test('days: what could mean something else is not guessed', () => {
  assert.equal(days('malam Jumat'), null); // that is Thursday night
  assert.equal(days('Minggu depan'), null);
  assert.equal(days('Senin sampai'), null);
  assert.equal(days('Senin Sari'), null);
});

test('rules: days and weeks by number', () => {
  const thirty = numberedSlots('day', 30), four = numberedSlots('week', 4), people = ['Budi', 'Sari'];
  const blocked = (read, slots) => slots.filter(s => read.cannot('Budi', s.key)).map(s => s.key);
  assert.deepEqual(blocked(readRules('Budi ga bisa hari 3 dan 15', people, thirty, 'day'), thirty), [3, 15]);
  assert.deepEqual(blocked(readRules('Budi ga bisa hari ke-3 sampai 5', people, thirty, 'day'), thirty), [3, 4, 5]);
  assert.deepEqual(blocked(readRules('Budi ga bisa pekan 2', people, four, 'week'), four), [2]);
  assert.deepEqual(blocked(readRules('Budi ga bisa minggu ke 2 & 4', people, four, 'week'), four), [2, 4]);
  assert.deepEqual(blocked(readRules('Budi kecuali hari 3', people, thirty, 'day'), thirty), [3]);
  assert.deepEqual(blocked(readRules('Budi kecuali pekan 2', people, four, 'week'), four), [2]);
  const wrong = readRules('Budi ga bisa Senin', people, thirty, 'day');
  assert.deepEqual(wrong.problems.map(p => say(p)), ['Belum kebaca: "Budi ga bisa Senin". Coba tulis: Budi ga bisa hari 3']);
  assert.deepEqual(readRules('Budi ga bisa hari 31', people, thirty, 'day').problems.map(p => say(p)), ['Hari 31 ga ada di jadwal, jadi dilewat.']);
});

test('who is meant: first word, capitals and Pak/Bu do not matter; the full name wins', () => {
  assert.equal(weekRules('joko ga bisa Senin').rules[0].person, 'Pak Joko');
  assert.equal(weekRules('Pak Budi ga bisa Senin').rules[0].person, 'Budi Santoso');
  assert.equal(weekRules('Rizky ga bisa Senin').rules[0].person, 'Muhammad Rizky Ramadhan');
  assert.equal(weekRules('Dewi Lestari ga bisa Senin').rules[0].person, 'Dewi Lestari');
  assert.equal(weekRules('Budi ga bisa Senin', ['Budi', 'Budi Santoso']).rules[0].person, 'Budi');
  assert.equal(weekRules('Budi (2) ga bisa Senin', ['Budi (1)', 'Budi (2)']).rules[0].person, 'Budi (2)');
});

test('a rule that fits two people is not used until answered', () => {
  const read = weekRules('\nDewi ga bisa Senin');
  assert.deepEqual(read.rules, []);
  assert.deepEqual(read.problems, [{ type: 'whichOne', name: 'Dewi', people: ['Dewi Anjani', 'Dewi Lestari'], lineAt: 1 }]);
  assert.equal(say(read.problems[0]), 'Dewi yang mana?');
});

test('what is wrong is said in the words of the design', () => {
  assert.deepEqual(saidFor('Agus ga bisa Senin'), ['"Agus" ga ada di daftar nama.']);
  assert.deepEqual(saidFor('Budi izin'), ['Belum kebaca: "Budi izin". Coba tulis: Budi ga bisa Senin']);
  assert.deepEqual(saidFor('Budi ga bisa'), ['Belum kebaca: "Budi ga bisa". Coba tulis: Budi ga bisa Senin']);
  assert.deepEqual(saidFor('Budi ga bisa Senin, Sari ga bisa Selasa').length, 1);
  assert.deepEqual(saidFor('Budi ga bisa Sabtu\nSari ga bisa Sabtu dan Senin'), ['Sabtu ga ada di jadwal, jadi dilewat.']);
  assert.deepEqual(saidFor('semua kecuali Budi'), ['Belum kebaca: "semua kecuali Budi". Coba tulis: Budi ga bisa Senin']);
  assert.deepEqual(saidFor('\n  \n'), []);
});

test('two lines about one person add up', () => {
  assert.deepEqual(free(weekRules('Budi ga bisa Senin\nBudi ga bisa Rabu'), 'Budi Santoso'), ['Selasa', 'Kamis', 'Jumat']);
  assert.deepEqual(free(weekRules('Sari cuma bisa Senin\nSari cuma bisa Jumat'), 'Sari Melati'), ['Senin', 'Jumat']);
  assert.deepEqual(free(weekRules('Sari cuma bisa Sabtu'), 'Sari Melati'), []);
});
