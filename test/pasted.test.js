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
  assert.equal(Picture.shorten('Muhammad Rizky Ramadhan', text => text.length <= 15), 'Muhammad Rizky');
  assert.equal(Picture.shorten('Pak Muhammad Rizky Rahmat Hidayat', fits), 'Pak Muhammad Rizky');
  const twins = Picture.linesOf(['Muhammad Rizky Ramadhan', 'Muhammad Rizky Rahmat'], fits);
  assert.notDeepEqual(...twins.values());
  assert.match(Picture.linesOf(['Muhammad Rizky Ramadhan (2)'], fits).get('Muhammad Rizky Ramadhan (2)').join(' '), /\(2\)$/);
});

const TESTERS = ['Keluarga Pak Sutrisno', 'Keluarga Pak Bambang', 'Keluarga Pak Slamet', 'Keluarga Bapak Hendra', 'Keluarga Bu Endang', 'Ibu Hj. Siti Aminah',
  'Ibu Endang Sulastri', 'Kel. Bpk. Suryanto', 'Pak Haji Abdurrahman', 'Bapak Agus Setiawan', 'Keluarga Slamet Endang'];
const REAL = ['Sutrisno', 'Bambang', 'Slamet', 'Hendra', 'Endang', 'Siti', 'Endang', 'Suryanto', 'Abdurrahman', 'Agus', 'Slamet'];
const upTo = room => text => text.length <= room;

test('titles in front of a name are skipped: the first real name is whole at every width it fits in', () => {
  for (let room = 11; room <= 24; room++) for (const mark of ['', ' (2)']) {
    const lines = Picture.linesOf(TESTERS.map(n => n + mark), upTo(room));
    TESTERS.forEach((name, i) => {
      const shown = lines.get(name + mark), where = `${name + mark} in ${room}: ${JSON.stringify(shown)}`;
      assert.ok(shown.some(line => line.trim().split(' ').includes(REAL[i])), where);
      assert.ok(shown.every(upTo(room)), where);
      assert.ok(shown.join(' ').includes(mark), where);
    });
    assert.equal(new Set([...lines.values()].map(l => l.join('\n'))).size, TESTERS.length);
  }
  for (const title of 'Keluarga Kel. Pak Bapak Bpk. bpk Bu Ibu Haji Hajjah H. HJ. Mas Mbak Bang Kak Ust. Ustadz Ustaz Ustadzah Dr. Drs. Ir.'.split(' '))
    assert.match(Picture.linesOf([`Pak ${title} Bambang Sutrisno`], upTo(15)).get(`Pak ${title} Bambang Sutrisno`).join(' '), /Bambang/, title);
});

test('the word after the last title is the real name, whatever stands before it', () => {
  const real = {
    Darmawan: ['Keluarga Alm. Pak Darmawan', 'Keluarga Almarhum Pak Darmawan', 'Keluarga (Alm) Darmawan', 'Keluarga Alm. H. Darmawan Putra'],
    Suminah: ['Keluarga Almh. Bu Suminah', 'Keluarga Almarhumah Ibu Hj. Suminah'],
    Sastro: ['Keluarga Besar Pak Sastro', 'Keluarga Mbah Sastro', 'Keluarga Besar Sastro Wijoyo', 'Trah Kusuma Eyang Sastro'],
    Hendra: ['Keluarga Besar Bapak Hendra', 'Keluarga Bpk/Ibu Hendra Wijaya'],
    Bambang: ['Keluarga Pak RT Bambang', 'Keluarga Om Bambang', 'Pak RT 05 Bambang Sutrisno', 'Pak Lurah Bambang Sutrisno', 'Bapak Sekretaris RW Bambang'],
    Slamet: ['Bapak Ketua RT Slamet', 'Keluarga Pakde Slamet', 'Keluarga Buyut Slamet', 'Pak Slamet RT 05 RW 02', 'Warung Sebelah Bu Slamet'],
    Ani: ['Pak Bambang dan Bu Ani'],
  };
  for (let room = 9; room <= 26; room++) for (const [word, names] of Object.entries(real)) for (const name of names) for (const mark of ['', ' (2)']) {
    const shown = Picture.linesOf([name + mark], upTo(room)).get(name + mark), where = `${name + mark} in ${room}: ${JSON.stringify(shown)}`;
    assert.ok(shown.some(line => line.trim().split(' ').includes(word)), where);
    assert.ok(shown.every(upTo(room)) && shown.join(' ').includes(mark), where);
  }
  const shown = (name, room) => Picture.linesOf([name], upTo(room)).get(name);
  assert.deepEqual(shown('Muhammad Rizky Ramadhan', 18), ['Muhammad Rizky R.']);
  assert.deepEqual(shown('Bapak Agus Setiawan', 15), ['Bapak Agus S.']);
  assert.deepEqual(shown('Budi H. Santoso', 12), ['Budi H. S.']);
  assert.deepEqual(shown('Pak Slamet no 12', 12), ['Pak Slamet', '    no 12']);
});

test('a long name: initials after the real name, then "Kel.", then two lines', () => {
  const shown = (name, room) => Picture.linesOf([name], upTo(room)).get(name);
  assert.deepEqual(shown('Ibu Hj. Siti Aminah', 17), ['Ibu Hj. Siti A.']);
  assert.deepEqual(shown('Keluarga Slamet Endang', 18), ['Kel. Slamet Endang']);
  assert.deepEqual(shown('Keluarga Pak Bambang', 18), ['Kel. Pak Bambang']);
  assert.deepEqual(shown('Keluarga Pak Bambang', 15), ['Keluarga Pak', '    Bambang']);
  assert.deepEqual(shown('Pak Haji Abdurrahman', 18), ['Pak Haji', '    Abdurrahman']);
  assert.deepEqual(shown('Pak Haji Abdurrahman Sulaiman', 18), ['Pak Haji', '    Abdurrahman S.']);
  assert.deepEqual(shown('Pak Haji Abdurrahman (2)', 16), ['Pak Haji (2)', '    Abdurrahman']);
  assert.deepEqual(shown('Abdurrahman (2)', 12), ['Abdurrahman', '    (2)']);
  assert.deepEqual(shown('Pak Haji', 7), ['Pak', '  Haji']);
  assert.match(shown('Pak Haji (blok C2)', 12)[0], /^Pak Haji/);
  assert.deepEqual(shown('Abdurrahmanullah', 12), ['Abdurrahman…']);
  assert.deepEqual(shown('Pak Abdurrahmanullah', 12), ['Pak', 'Abdurrahman…']);
});

test('two people who look the same are told apart without cutting the real name', () => {
  const look = (names, room) => [...Picture.linesOf(names, upTo(room)).values()];
  assert.deepEqual(look(['Keluarga Pak Bambang', 'Kel. Pak Bambang'], 18), [['Keluarga Pak', '    Bambang'], ['Kel. Pak', '    Bambang']]);
  assert.deepEqual(look(['Pak Agus Setiawan', 'Pak Agus Sulaiman'], 15), [['Pak Agus', '    Setiawan'], ['Pak Agus', '    Sulaiman']]);
  assert.deepEqual(look(['Pak Haji Abdurrahman Sulaiman', 'Pak Haji Abdurrahman Suryanto'], 18),
    [['Pak Haji', '    Abdurrahman', '    Sulaiman'], ['Pak Haji', '    Abdurrahman', '    Suryanto']]);
});
