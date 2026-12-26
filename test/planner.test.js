const test = require('node:test');
const assert = require('node:assert/strict');
const Planner = require('../planner.js');

const names = n => Array.from({ length: n }, (_, i) => `Orang ${String.fromCharCode(65 + i % 26)}${i}`).join('\n');
const withNames = (text, change = {}) => {
  const input = Planner.freshInput();
  return { ...input, names: text, choices: { ...input.choices, class: { ...input.choices.class, ...change } } };
};
const sizes = s => s.plan.map(p => p.length);

test('the example: 5 a day, everyone once, Budi not on Senin, Sari on Jumat', () => {
  for (let i = 0; i < 50; i++) {
    const { plan, findings } = Planner.schedule(Planner.withExample(Planner.freshInput()));
    assert.deepEqual(plan.map(p => p.length), [5, 5, 5, 5, 5, 5]);
    assert.equal(new Set(plan.flat()).size, 30);
    assert.ok(!plan[0].includes('Budi Santoso'));
    assert.ok(plan[4].includes('Sari Melati'));
    assert.deepEqual(findings, []);
  }
});

test('no schedule before there are two names and a day', () => {
  assert.equal(Planner.schedule(withNames('')).plan, null);
  assert.equal(Planner.schedule(withNames('Budi')).plan, null);
  assert.equal(Planner.schedule(withNames('Budi\nSari', { days: [] })).plan, null);
  assert.ok(Planner.schedule(withNames('Budi\nSari')).plan);
});

test('the schedule on screen stays while nothing it hangs on changes', () => {
  const input = withNames(names(30)), first = Planner.schedule(input);
  assert.equal(Planner.schedule(input, first).plan, first.plan);
  assert.equal(Planner.schedule({ ...input, names: input.names + '\n\n' }, first).plan, first.plan);
  const titled = withNames(names(30), { title: 'Piket 7B' });
  assert.equal(Planner.schedule(titled, first).plan, first.plan);
});

test('only a rule changed: few move, and taking the rule away brings no full new draw', () => {
  const input = withNames(names(30)), first = Planner.schedule(input);
  const person = first.plan[0][0];
  const second = Planner.schedule({ ...input, rules: `${person} ga bisa Senin` }, first);
  assert.ok(!second.plan[0].includes(person));
  assert.ok(second.moves.length >= 1 && second.moves.length <= 2);
  assert.ok(second.moves.some(m => m.person === person));
  assert.deepEqual(Planner.schedule(input, second).moves, []);
});

test('other names, days or number, or "again": a new draw', () => {
  const input = withNames(names(30)), first = Planner.schedule(input);
  assert.deepEqual(sizes(Planner.schedule(withNames(names(32)), first)), [7, 7, 6, 6, 6]);
  assert.equal(Planner.schedule(withNames(names(30), { days: [0, 1] }), first).plan.length, 2);
  assert.deepEqual(sizes(Planner.schedule(withNames(names(30), { perTurn: 2 }), first)), [2, 2, 2, 2, 2]);
  const again = Planner.schedule(input, first, { again: true });
  assert.notDeepEqual(again.plan, first.plan);
  assert.deepEqual(again.moves, []);
});

test('the number a turn: Otomatis below 1, never more than the names', () => {
  assert.equal(Planner.stepPerTurn(0, 1, 30), 1);
  assert.equal(Planner.stepPerTurn(1, -1, 30), 0);
  assert.equal(Planner.stepPerTurn(0, -1, 30), 0);
  assert.equal(Planner.stepPerTurn(3, 1, 3), 3);
  assert.equal(Planner.stepPerTurn(8, -1, 5), 4);
  assert.equal(Planner.stepPerTurn(0, 1, 0), 1);
  assert.deepEqual(sizes(Planner.schedule(withNames('Ani\nBudi\nCitra', { perTurn: 9 }))), [3, 3, 3, 3, 3]);
});

test('how many days or weeks: 1 to 30; days stay in order', () => {
  assert.equal(Planner.stepCount(30, 1), 30);
  assert.equal(Planner.stepCount(1, -1), 1);
  assert.deepEqual(Planner.toggleDay([0, 4], 2), [0, 2, 4]);
  assert.deepEqual(Planner.toggleDay([0, 2, 4], 2), [0, 4]);
});

test('takjil: 30 days of one person, and each kind keeps its own choices', () => {
  const input = { ...withNames('Ani\nBudi\nCitra', { title: 'Piket 7B' }), kind: 'takjil', rules: 'Budi ga bisa hari 3' };
  const { plan, unit } = Planner.schedule(input);
  assert.equal(unit, 'day');
  assert.equal(plan.length, 30);
  assert.ok(plan.every(p => p.length === 1) && !plan[2].includes('Budi'));
  assert.equal(Planner.titleOf(input), 'Jadwal Takjil Ramadan');
  assert.equal(Planner.titleOf({ ...input, kind: 'class' }), 'Piket 7B');
});

test('an emptied title falls back to the usual one', () => {
  assert.equal(Planner.titleOf(withNames('', { title: '  ' })), 'Jadwal Piket Kelas');
});
