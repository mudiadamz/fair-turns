// A schedule that was sent stays, and lists as they come out of chats and sheets.
const test = require('node:test');
const assert = require('node:assert/strict');
const { numberedSlots, weekdaySlots, share, carry, countTurns } = require('../sharing.js');
const { readNames } = require('../reading.js');
const { say } = require('../words.js');
const Planner = require('../planner.js');

const TEN = ['Adit Pratama', 'Bella Utami', 'Cahya Wijaya', 'Dinda Lestari', 'Farel Pratama', 'Gilang Utami', 'Hana', 'Iqbal', 'Joko', 'Kiki'];
const input = (names, more = {}) => ({ ...Planner.freshInput(), names: names.join('\n'), ...more });
const choose = (from, change) => ({ ...from, choices: { ...from.choices, [from.kind]: { ...from.choices[from.kind], ...change } } });
const dayOf = (plan, person) => plan.findIndex(names => names.includes(person));
const names = text => readNames(text).names;
const said = text => readNames(text).problems.map(p => say(p));

test('another kind, a day or the number and back: the same schedule', () => {
  const start = input(TEN), first = Planner.schedule(start);
  for (const look of [{ ...start, kind: 'watch' }, choose(start, { days: [0, 1, 2, 3, 4, 5] }), choose(start, { perTurn: 3 }), { ...start, names: '' }]) {
    const away = Planner.schedule(look, first);
    assert.notEqual(away.plan, first.plan);
    assert.equal(Planner.schedule(start, away).plan, first.plan);
  }
});

test('back after many other looks, and after closing the page', () => {
  const start = input(TEN), first = Planner.schedule(start);
  let shown = first;
  for (let i = 0; i < 40; i++) shown = Planner.schedule(choose({ ...start, kind: 'takjil' }, { count: 1 + i % 30, perTurn: 1 + i % 2 }), shown);
  assert.ok(shown.past.length <= 15);
  assert.equal(Planner.schedule(start, shown).plan, first.plan);
  const later = Planner.restore(Planner.keep({ ...start, kind: 'takjil' }, shown));
  assert.deepEqual(Planner.schedule(start, later.shown).plan, first.plan);
});

test('a rule written meanwhile only mends the schedule that comes back, and says who moved', () => {
  const start = input(TEN), first = Planner.schedule(start), person = first.plan[0][0];
  const away = Planner.schedule({ ...start, kind: 'watch', rules: `${person} ga bisa Senin` }, first);
  const back = Planner.schedule({ ...start, rules: `${person} ga bisa Senin` }, away);
  assert.ok(back.moves.length >= 1 && back.moves.length <= 2);
});

test('"Acak lagi" is a new draw, and that one stays from then on', () => {
  const start = input(TEN), first = Planner.schedule(start), again = Planner.schedule(start, first, { again: true });
  const back = Planner.schedule(start, Planner.schedule({ ...start, kind: 'watch' }, again));
  assert.equal(back.plan, again.plan);
  assert.equal(Planner.schedule(start, first).plan, first.plan); // Batalin
});

test('a name written better takes its own place, nobody else moves', () => {
  for (const kind of ['class', 'watch', 'takjil']) {
    const first = Planner.schedule(input(TEN, { kind })), next = Planner.schedule(input([...TEN.slice(0, 9), 'Kiky'], { kind }), first);
    assert.deepEqual(next.plan, first.plan.map(day => day.map(p => (p === 'Kiki' ? 'Kiky' : p))));
    assert.deepEqual(next.moves, []);
  }
});

test('a name more or less: the others stay, and it is as fair as a new draw', () => {
  for (let i = 0; i < 30; i++) {
    const first = Planner.schedule(input(TEN)), more = Planner.schedule(input([...TEN, 'Lia']), first);
    assert.ok(TEN.every(p => dayOf(first.plan, p) === dayOf(more.plan, p)));
    assert.equal(more.plan.flat().length, 11);
    const less = Planner.schedule(input(TEN.slice(1)), first);
    assert.ok(less.moves.length <= 1);
    assert.deepEqual(less.plan.map(p => p.length).sort(), [1, 2, 2, 2, 2]);
  }
  const people = TEN.concat('Lia', 'Mira'), slots = numberedSlots('day', 30);
  for (let i = 0; i < 20; i++) {
    const setup = { people, slots, perTurn: 1 }, plan = share(setup), next = carry({ ...setup, people: [...people, 'Nia'] }, { people, plan }).plan;
    assert.equal(next.filter((day, d) => day[0] !== plan[d][0]).length, 2);
    const turns = [...countTurns([...people, 'Nia'], next).values()];
    assert.ok(Math.max(...turns) - Math.min(...turns) <= 1);
    assert.ok(next.every((day, d) => !d || day[0] !== next[d - 1][0]), 'nobody two days in a row');
  }
});

test('another list altogether, or one still being typed, is drawn anew', () => {
  const first = Planner.schedule(input(TEN));
  assert.equal(carry({ people: ['Xena', 'Yuda', 'Zaki'], slots: weekdaySlots([0, 1]), perTurn: 0 }, { people: TEN, plan: first.plan }), null);
  let shown = null;
  for (let n = 2; n <= 10; n++) shown = Planner.schedule(input(TEN.slice(0, n)), shown);
  assert.ok(shown.typing);
  assert.equal(shown.past.length, 1);
  const settled = Planner.settle(shown), next = Planner.schedule(input([...TEN, 'Lia']), settled);
  assert.ok(TEN.every(p => dayOf(shown.plan, p) === dayOf(next.plan, p)));
});

test('an emptied page keeps no names on the phone', () => {
  const empty = Planner.freshInput(), shown = Planner.schedule(empty, Planner.schedule(input(TEN)));
  assert.ok(!Planner.keep(empty, shown).includes('Kiki'));
});

test('thanks, greetings and lines without a number get no turn, and it is told', () => {
  const ronda = '1. Pak Slamet\n2. Pak Agus\n3. Dedi (blok B)\n4. Rudi\n5.\n6.\n';
  const four = ['Pak Slamet', 'Pak Agus', 'Dedi (blok B)', 'Rudi'];
  assert.deepEqual(names(`${ronda}Terima kasih 🙏`), four);
  assert.deepEqual(said(`${ronda}Terima kasih 🙏`), ['"Terima kasih" kayaknya bukan nama, jadi ga ikut giliran.']);
  assert.deepEqual(names(`LIST RONDA\n${ronda}\nYang belum isi segera ya bapak2`), four);
  assert.deepEqual(names(`Assalamualaikum bapak2, yang siap ronda isi ya:\n${ronda}Terima kasih`), four);
  for (const around of ['Makasih', 'Selamat malam bapak2', 'makasih ya', 'Malam pak', 'Wassalamualaikum', "Assalamu'alaikum wr wb", 'Mohon diisi', 'Trims']) {
    assert.deepEqual(names(`Slamet\nAgus\nDedi\n\n${around}`), ['Slamet', 'Agus', 'Dedi'], around);
    assert.deepEqual(names(`${around}\nSlamet\nAgus\nDedi`), ['Slamet', 'Agus', 'Dedi'], around);
  }
});

test('closing lines get no turn, and it is told', () => {
  const three = ['Slamet', 'Agus', 'Dedi'];
  for (const closing of ['Sekian terima kasih', 'Demikian terima kasih', 'Demikian, terima kasih', 'Demikian, terima kasih.', 'Sekian, terima kasih', 'Sekian dan terima kasih',
    'Atas perhatiannya terima kasih', 'Atas perhatiannya, terima kasih', 'Sekian', 'Demikian', 'SEKIAN.', '*Sekian* 🙏', 'Sekian dan terimakasih 🙏', 'Sekian, makasih ya',
    'Cukup sekian dan terima kasih', 'Demikian pengumuman ini, terima kasih', 'Demikian yang dapat kami sampaikan', 'Atas perhatian Bapak/Ibu, kami ucapkan terima kasih',
    'Atas perhatian dan kerja samanya, terima kasih', 'Atas kehadirannya, terima kasih', 'Sekian, wassalam', 'Sekian! Terima kasih!']) {
    assert.deepEqual(names(`${three.join('\n')}\n${closing}`), three, closing);
    assert.deepEqual(names(`1. Slamet\n2. Agus\n3. Dedi\n${closing}`), three, closing);
    assert.deepEqual(readNames(`${three.join('\n')}\n${closing}`).problems.map(p => p.type), ['talk'], closing);
    assert.deepEqual(names(`Slamet\n${closing}\nAgus\nDedi`), three, closing);
  }
  const [problem] = readNames('Slamet\nAgus\nSekian, terima kasih').problems;
  assert.equal(say(problem), '"Sekian, terima kasih" kayaknya bukan nama, jadi ga ikut giliran.');
  const [alone] = readNames('Slamet\nAgus\nSekian').problems;
  assert.deepEqual(readNames('Slamet\nAgus\nSekian', { [alone.key]: 'name' }).names, ['Slamet', 'Agus', 'Sekian']);
});

test('people near a closing line, or with a name like one, stay', () => {
  const people = ['Kasih', 'Bu Kasih', 'Asih', 'Siti Kasih', 'Kasih Sekian', 'Sekian Putra', 'Sekiana', 'Demikianto', 'Sekian Trimsono', 'Atas', 'Atas Pratama', 'Dani', 'Yanto', 'Ibu Perhatian'];
  assert.deepEqual(names(people.join('\n')), people);
  for (const person of people) assert.deepEqual(names(`Slamet\n${person}\nSekian, terima kasih\nAgus`), ['Slamet', person, 'Agus'], person);
  assert.ok(names('Slamet\nAgus\nSekian, Budi').includes('Budi'));
  assert.ok(names('Slamet\nAgus\nDemikian, Budi, terima kasih').includes('Budi'));
  const day = 'Slamet\nBudi, ga bisa Senin\nAgus';
  assert.deepEqual(names(`${day}\nSekian, terima kasih`), names(day));
  assert.ok(names(day).includes('Budi'));
});

test('a person among them comes back by a tap', () => {
  const list = '1. Andi\n2. Budi\nCitra', [problem] = readNames(list).problems;
  assert.equal(say(problem), '"Citra" ga pakai nomor kayak yang lain, jadi belum ikut giliran.');
  const start = { ...Planner.freshInput(), names: list };
  const yes = Planner.dropOldAnswers(Planner.answerLine(start, problem.key, 'name')), no = Planner.dropOldAnswers(Planner.answerLine(start, problem.key, 'no'));
  assert.deepEqual([Planner.schedule(yes).setup.people, Planner.schedule(yes).nameProblems], [['Andi', 'Budi', 'Citra'], []]);
  assert.deepEqual([Planner.schedule(no).setup.people, Planner.schedule(no).nameProblems], [['Andi', 'Budi'], []]);
});

test('people whose names look like words around a list stay', () => {
  const people = ['Selamat Riyadi', 'Slamet', 'Salam', 'Yang Ming', 'Siti Salamah', 'Haikal', 'Nota Bene', 'Pagih', 'Terima Sitorus', 'Harapan Siregar', 'Okta', 'Siapudin'];
  assert.deepEqual(names(people.join('\n')), people);
});

test('school and staff numbers and the L/P column never stay', () => {
  const two = ['Adit Pratama', 'Bella Utami'];
  assert.deepEqual(names('1\t0098765431\tAdit Pratama\tL\n2\t0098765432\tBella Utami\tP'), two);
  assert.deepEqual(names('No\tNISN\tNama Siswa\tL/P\n1\t0098765431\tAdit Pratama\tL\n2\t0098765432\tBella Utami\tP'), two);
  assert.deepEqual(names('1\tAdit Pratama\t21451\t12/05/2012\tLaki-laki\n2\tBella Utami\t21452\t01/02/2012\tPerempuan'), two);
  assert.deepEqual(names('21451 Adit Pratama\n21452 Bella Utami'), two);
  assert.deepEqual(names('2145 Adit Pratama\n2146 Bella Utami'), two);
  assert.deepEqual(names('1. 2145 Adit Pratama\n2. 2146 Bella Utami'), two);
  assert.deepEqual(names('1 0098765431 Adit Pratama L\n2 0098765432 Bella Utami P'), two);
  assert.deepEqual(names('Adit Pratama (NISN 0098765431)\nBella Utami - NIS: 2146'), two);
  assert.deepEqual(names('Adit Pratama NIP 19800101 200501 1 001\nBella Utami 19800101 200501 2 002'), two);
  assert.deepEqual(names('1. Adit L\n2. Bella P\n3. Cahya L'), ['Adit', 'Bella', 'Cahya']);
  assert.deepEqual(names('1. Adit L\n2. Bella\n3. Cahya'), ['Adit L', 'Bella', 'Cahya']);
  assert.deepEqual(names('Adit 2010\nWarga Nomor 130\nNisa 12'), ['Adit 2010', 'Warga Nomor 130', 'Nisa 12']);
});

test('messages copied from a chat: stamp and sender off, "hadir" is the one who wrote it', () => {
  const chat = '[19.03, 26/12/2026] Pak RT: Yang ikut ronda ya\n[19.04, 26/12/2026] Agus: Agus hadir\n[19.05, 26/12/2026] Dedi: Dedi\n[19.10, 26/12/2026] Rudi: ikut';
  assert.deepEqual(names(chat), ['Agus', 'Dedi', 'Rudi']);
  assert.deepEqual(said(chat), ['"Yang ikut ronda ya" kayaknya bukan nama, jadi ga ikut giliran.']);
  assert.deepEqual(names('[26/12 19.04] Pak RT: Slamet\n[26/12 19.05] Dedi: Agus\n[26/12 19.06] Rudi: Rudi'), ['Slamet', 'Agus', 'Rudi']);
  assert.deepEqual(names('[26/12/26 19.04.05] ~ Agus: hadir pak\n26/12/26 19.05 - Bu Rina: siap\n26/12/2026, 7:06 PM - Dedi: Saya Joko ikut ya'), ['Agus', 'Bu Rina', 'Joko']);
  assert.deepEqual(names('[19.04, 26/12/2026] Pak RT: LIST RONDA\n1. Slamet\n2. Agus'), ['Slamet', 'Agus']);
  assert.deepEqual(names('[19.04, 26/12/2026] Agus: ga bisa ikut pak\n[19.04, 26/12/2026] Dedi: ikut'), ['Dedi']);
  const unknown = '[19.04, 26/12/2026] +62 812-3456-7890: ikut\n[19.05, 26/12/2026] Dedi: ikut\n[19.05, 26/12/2026] Rudi: ikut';
  assert.deepEqual(names(unknown), ['Dedi', 'Rudi']);
  assert.deepEqual(said(unknown), ['Ada yang jawab "ikut", tapi namanya ga kebaca. Tulis namanya ya.']);
});

test('all names on one line', () => {
  const three = ['Budi', 'Ani', 'Citra'];
  for (const line of ['Budi / Ani / Citra', 'Budi/Ani/Citra', 'Budi; Ani; Citra', 'Budi - Ani - Citra', '1. Budi 2. Ani 3. Citra', '1) Budi 2) Ani 3) Citra', '1 Budi 2 Ani 3 Citra', 'Budi, Ani & Citra', 'Budi | Ani | Citra']) {
    assert.deepEqual(names(line), three, line);
    assert.deepEqual(said(line), [], line);
  }
  assert.deepEqual(names('Budi dan Ani'), ['Budi', 'Ani']);
  assert.deepEqual(said('Budi Ani Citra Dewi Eka'), ['Baru kebaca satu nama. Tulis satu nama satu baris.']);
  assert.deepEqual(said('Budi'), ['Baru satu nama. Tambah minimal satu lagi.']);
  assert.deepEqual(names('Pak Slamet / Bu Slamet\nPak Agus - blok C\nSiti-Aminah'), ['Pak Slamet / Bu Slamet', 'Pak Agus - blok C', 'Siti-Aminah']);
});

test('who has few turns because of their own line is told so, not the others', () => {
  const women = 'Siti Ani Rina Yuli Wati Sri Tuti Endang Lastri Nur Dewi Ida'.split(' ').map(n => `Bu ${n}`);
  const told = (people, rules, kind) => { const s = Planner.schedule(input(people, { kind, rules })); return s.findings.map(f => say(f, s.unit)); };
  assert.deepEqual(told(women, 'Bu Siti ga bisa tanggal 1-3\nBu Ani cuma bisa hari 15', 'takjil'), ['Bu Ani cuma kebagian 1 kali, soalnya cuma bisa hari 15.']);
  assert.deepEqual(told(women, 'Bu Ani cuma bisa hari 15\nBu Rina cuma bisa hari 15', 'takjil').length, 2); // one of them is left out: that has its own message
  assert.deepEqual(told(['Ani', 'Budi'], 'Ani ga bisa Senin-Kamis', 'class'), ['Ani cuma kebagian 1 kali, soalnya cuma bisa Jumat.']);
});
