// What is answered by a tap, and what is kept on the phone.
const test = require('node:test');
const assert = require('node:assert/strict');
const { weekdaySlots, numberedSlots } = require('../sharing.js');
const { readNames, readRules, readDays, sayDays, chooseWho, setBlocked } = require('../reading.js');
const Planner = require('../planner.js');
const Words = require('../words.js');

const WEEK = weekdaySlots([0, 1, 2, 3, 4]), MONTH = numberedSlots('day', 30), WEEKS = numberedSlots('week', 4);
const PEOPLE = ['Budi Santoso', 'Budi Hartono', 'Sari Melati', 'Pak Joko'];
const blockedIn = (text, person, slots = WEEK, unit = 'weekday', people = PEOPLE) => {
  const { cannot, problems } = readRules(text, people, slots, unit);
  assert.deepEqual(problems.filter(p => p.type !== 'notInSchedule'), []);
  return slots.map(s => s.key).filter(key => cannot(person, key));
};
const input = (names, rules = '', more = {}) => ({ ...Planner.freshInput(), names, rules, ...more });

test('days are written so that they are read back the same', () => {
  assert.equal(sayDays([2, 0], 'weekday'), 'Senin, Rabu');
  assert.equal(sayDays([20, 1, 2, 3, 7, 8], 'day'), 'hari 1-3, 7, 8, 20');
  assert.equal(sayDays([2], 'week'), 'pekan 2');
  for (let i = 1; i < 128; i++) {
    const keys = [0, 1, 2, 3, 4, 5, 6].filter(k => i >> k & 1);
    assert.deepEqual(readDays(sayDays(keys, 'weekday'), 'weekday'), keys);
    assert.deepEqual(readDays(sayDays(keys.map(k => k + 9), 'day'), 'day'), keys.map(k => k + 9));
    assert.deepEqual(readDays(sayDays(keys.map(k => k + 1), 'week'), 'week'), keys.map(k => k + 1));
  }
});

test('"Budi yang mana?": the line gets the whole name, the rest stays as typed', () => {
  const text = 'Sari ga bisa Rabu\n- budi gak bisa senin soalnya kerja';
  assert.equal(chooseWho(text, 1, 'Budi Hartono', PEOPLE, 'weekday'), 'Sari ga bisa Rabu\n- Budi Hartono gak bisa senin soalnya kerja');
  const twins = readNames('Budi\nSari\nBudi').names;
  const answered = chooseWho('Budi ga bisa Senin', 0, 'Budi (2)', twins, 'weekday');
  assert.deepEqual(blockedIn(answered, 'Budi (2)', WEEK, 'weekday', twins), [0]);
  assert.deepEqual(blockedIn(answered, 'Budi (1)', WEEK, 'weekday', twins), []);
});

test('two names that differ by a full stop can still be told apart', () => {
  const people = ['Budi S.', 'Budi S'];
  for (const person of people) assert.deepEqual(blockedIn(chooseWho('Budi ga bisa Senin', 0, person, people, 'weekday'), person, WEEK, 'weekday', people), [0]);
});

test('days tapped for a person: one line, in the place of the old ones', () => {
  const set = (text, person, keys, slots = WEEK, unit = 'weekday') => setBlocked(text, person, keys, PEOPLE, slots, unit);
  assert.equal(set('', 'Sari Melati', [0, 2]), 'Sari Melati ga bisa Senin, Rabu');
  assert.equal(set('Joko ga bisa Senin\n\n', 'Sari Melati', [4]), 'Joko ga bisa Senin\nSari Melati ga bisa Jumat');
  assert.equal(set('Sari ga bisa Senin\nJoko ga bisa Senin\nSari ga bisa Rabu', 'Sari Melati', [1]), 'Sari Melati ga bisa Selasa\nJoko ga bisa Senin');
  assert.equal(set('Joko ga bisa Senin\nSari ga bisa Senin', 'Sari Melati', []), 'Joko ga bisa Senin');
  assert.equal(set('Sari ga bisa senin, soalnya les', 'Sari Melati', [0]), 'Sari ga bisa senin, soalnya les');
  assert.equal(set('', 'Pak Joko', [1, 2, 3, 9], MONTH, 'day'), 'Pak Joko ga bisa hari 1-3, 9');
  assert.equal(set('', 'Pak Joko', [2], WEEKS, 'week'), 'Pak Joko ga bisa pekan 2');
});

test('"cuma bisa" stays "cuma bisa", and days outside the schedule are not lost', () => {
  const set = (text, keys) => setBlocked(text, 'Sari Melati', keys, PEOPLE, WEEK, 'weekday');
  assert.equal(set('Sari cuma bisa Jumat', [0, 1, 2]), 'Sari Melati cuma bisa Kamis, Jumat');
  assert.equal(set('Sari cuma bisa Jumat', [0, 1, 2, 3, 4]), 'Sari Melati ga bisa Senin, Selasa, Rabu, Kamis, Jumat');
  assert.equal(set('Sari cuma bisa Jumat', []), '');
  assert.equal(set('Sari ga bisa Senin, Minggu', [1]), 'Sari Melati ga bisa Selasa, Minggu');
});

test('every name and every choice of days comes back as tapped', () => {
  const people = [...Words.EXAMPLE.names.split('\n'), 'Bu Ani', 'Ani', 'Budi (1)', 'Budi (2)', 'Minggu', "Nur'aini", 'M. Rizky', 'Siti-Aminah'];
  for (const before of ['', people.map(p => `${p} ga bisa Rabu`).join('\n'), people.map(p => `${p} cuma bisa Senin, Rabu`).join('\n')]) {
    for (const person of people) for (let i = 0; i < 32; i++) {
      const keys = [0, 1, 2, 3, 4].filter(k => i >> k & 1);
      const { cannot, problems } = readRules(setBlocked(before, person, keys, people, WEEK, 'weekday'), people, WEEK, 'weekday');
      assert.deepEqual(problems, []);
      assert.deepEqual([0, 1, 2, 3, 4].filter(k => cannot(person, k)), keys, `${person} ${keys} after "${before.slice(0, 40)}"`);
    }
  }
});

test('the same name twice: asked, answered, and the answer goes with the name', () => {
  const twice = input('Budi\nSari\nBudi');
  const ask = Planner.groupSame(Planner.schedule(twice).nameProblems);
  assert.deepEqual(ask.map(p => [p.type, p.keys]), [['sameName', ['budi']]]);
  const same = Planner.answerSame(twice, ask[0].keys, 'same');
  assert.deepEqual(Planner.schedule(same).setup.people, ['Budi', 'Sari']);
  assert.deepEqual(Planner.schedule(same).nameProblems, []);
  assert.deepEqual(Planner.schedule(Planner.answerSame(twice, ['budi'], 'different')).setup.people, ['Budi (1)', 'Sari', 'Budi (2)']);
  assert.equal(Planner.dropOldAnswers(same), same);
  assert.deepEqual(Planner.dropOldAnswers({ ...same, names: 'Budi\nSari' }).answers, {});
});

test('a list pasted twice is one question', () => {
  const list = input(`${Words.EXAMPLE.names}\n${Words.EXAMPLE.names}`), ask = Planner.groupSame(Planner.schedule(list).nameProblems);
  assert.equal(ask.length, 1);
  assert.equal(Words.say(ask[0]), '30 nama ditulis lebih dari sekali: Aisyah Putri, Bagus Prasetyo, Budi Santoso, dan 27 lagi. Orangnya sama?');
  assert.equal(Planner.schedule(Planner.answerSame(list, ask[0].keys, 'same')).setup.people.length, 30);
});

test('what moved is told until the next change', () => {
  const start = input(Words.EXAMPLE.names), first = Planner.schedule(start), person = first.plan[0][0];
  const blocked = Planner.blockDays(start, first, person, [0]), second = Planner.schedule(blocked, first);
  assert.deepEqual(Planner.blockedDays(blocked, second, person), [0]);
  assert.match(Words.sayMoves(second.moves), new RegExp(`${person} (pindah )?ke `));
  assert.deepEqual(Planner.schedule(blocked, second).moves, second.moves);
  assert.deepEqual(Planner.schedule(blocked, second, { again: true }).moves, []);
});

test('kept on the phone: the same page and the same schedule come back', () => {
  const start = { ...Planner.withExample(Planner.freshInput()), kind: 'watch' };
  start.choices.watch = { title: 'Ronda RT 05', days: [5, 6], perTurn: 3 };
  const shown = Planner.schedule(start), back = Planner.restore(Planner.keep(start, shown));
  assert.deepEqual(back.input, start);
  assert.deepEqual(back.shown.plan, shown.plan);
  assert.deepEqual(back.shown.moves, []);
});

test('nothing kept, or something broken: an empty page, never an error', () => {
  const good = JSON.parse(Planner.keep(input('Ani\nBudi'), Planner.schedule(input('Ani\nBudi'))));
  const broken = [null, '', '{', '5', 'null', '{}', JSON.stringify({ input: { kind: 'x', names: '', rules: '' } }), JSON.stringify({ input: { ...good.input, choices: {} } })];
  for (const text of broken) assert.deepEqual(Planner.restore(text).input, Planner.freshInput());
  assert.equal(Planner.restore(JSON.stringify({ ...good, plan: 'x' })).shown.plan.length, 5);
});

test('untouched means nothing to delete, whichever kind is chosen', () => {
  assert.ok(Planner.isUntouched({ ...Planner.freshInput(), kind: 'takjil' }));
  assert.ok(!Planner.isUntouched(input('Ani')));
});
