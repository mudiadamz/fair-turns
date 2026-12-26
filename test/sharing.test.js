const test = require('node:test');
const assert = require('node:assert/strict');
const { KINDS, weekdaySlots, numberedSlots, isOnceEach, share, mend, movesBetween, countTurns, findings } = require('../sharing.js');
const { readNames, readRules } = require('../reading.js');
const { EXAMPLE, say, sayMoves } = require('../words.js');

function seeded(seed) { // the same draw each time
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
const crowd = n => Array.from({ length: n }, (_, i) => 'N' + (i + 1));
const sizes = plan => plan.map(names => names.length);
const turnsOf = (people, plan) => [...countTurns(people, plan).values()];
const told = (setup, plan, cannot) => findings(setup, plan, cannot).map(f => say(f));
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

test('30 names, 6 days: 5 a day, each exactly once', () => {
  const setup = { people: crowd(30), slots: weekdaySlots([0, 1, 2, 3, 4, 5]), perTurn: 0 };
  for (const seed of SEEDS) {
    const plan = share(setup, undefined, seeded(seed));
    assert.deepEqual(sizes(plan), [5, 5, 5, 5, 5, 5]);
    assert.deepEqual(plan.flat().sort(), [...setup.people].sort());
    assert.deepEqual(findings(setup, plan), []);
  }
});

test('32 names, 5 days: 7 7 6 6 6', () => {
  const setup = { people: crowd(32), slots: weekdaySlots([0, 1, 2, 3, 4]), perTurn: 0 };
  assert.deepEqual(sizes(share(setup, undefined, seeded(1))), [7, 7, 6, 6, 6]);
});

test('7 names, 5 days, 2 each: turns are 1 or 2, nobody twice on a day', () => {
  const setup = { people: crowd(7), slots: weekdaySlots([0, 1, 2, 3, 4]), perTurn: 2 };
  for (const seed of SEEDS) {
    const plan = share(setup, undefined, seeded(seed));
    assert.deepEqual(sizes(plan), [2, 2, 2, 2, 2]);
    assert.ok(plan.every(names => new Set(names).size === names.length));
    assert.deepEqual([...new Set(turnsOf(setup.people, plan))].sort(), [1, 2]);
  }
});

test('30 names, 5 days, 5 each: the 5 left out are named', () => {
  const setup = { people: crowd(30), slots: weekdaySlots([0, 1, 2, 3, 4]), perTurn: 5 };
  const plan = share(setup, undefined, seeded(2)), found = findings(setup, plan);
  assert.equal(found.length, 1);
  assert.equal(found[0].people.length, 5);
  assert.ok(found[0].people.every(p => !plan.flat().includes(p)));
  assert.equal(say(found[0]), `5 orang belum kebagian: ${found[0].people.join(', ')}.`);
});

test('nobody can on Senin: it is empty, and said', () => {
  const setup = { people: crowd(10), slots: weekdaySlots([0, 1, 2, 3, 4]), perTurn: 0 }, cannot = (_, key) => key === 0;
  const plan = share(setup, cannot, seeded(3));
  assert.deepEqual(sizes(plan).sort(), [0, 2, 2, 3, 3]);
  assert.deepEqual(plan[0], []);
  assert.deepEqual(told(setup, plan, cannot), ['Senin kosong: semua ga bisa.']);
});

test('4 names, 5 days, 2 each, three cannot Senin-Rabu: 7 of 10 places, the fourth has 3, said why', () => {
  const people = ['Ani', 'Budi', 'Citra', 'Dimas'], slots = weekdaySlots([0, 1, 2, 3, 4]), setup = { people, slots, perTurn: 2 };
  const { cannot } = readRules('Ani ga bisa Senin-Rabu\nBudi ga bisa Senin, Selasa dan Rabu\nCitra cuma bisa Kamis sama Jumat', people, slots, 'weekday');
  for (const seed of SEEDS) {
    const plan = share(setup, cannot, seeded(seed));
    assert.equal(plan.flat().length, 7);
    assert.equal(countTurns(people, plan).get('Dimas'), 3);
    assert.deepEqual(told(setup, plan, cannot), [
      'Senin kurang 1 orang.', 'Selasa kurang 1 orang.', 'Rabu kurang 1 orang.',
      'Dimas kebagian 3 kali, yang lain ada yang 1 kali, soalnya banyak yang ga bisa Senin, Selasa, Rabu.',
    ]);
  }
});

test('the example: 5 a day, each once, Budi not on Senin, Sari on Jumat', () => {
  const { names, problems } = readNames(EXAMPLE.names), slots = weekdaySlots(EXAMPLE.days);
  assert.equal(names.length, 30);
  const rules = readRules(EXAMPLE.rules, names, slots, KINDS[EXAMPLE.kind].unit);
  assert.deepEqual([...problems, ...rules.problems], []);
  const setup = { people: names, slots, perTurn: EXAMPLE.perTurn };
  for (const seed of SEEDS) {
    const plan = share(setup, rules.cannot, seeded(seed));
    assert.deepEqual(sizes(plan), [5, 5, 5, 5, 5, 5]);
    assert.equal(new Set(plan.flat()).size, 30);
    assert.ok(!plan[0].includes('Budi Santoso'));
    assert.ok(plan[4].includes('Sari Melati'));
    assert.deepEqual(findings(setup, plan, rules.cannot), []);
  }
});

test('Otomatis with fewer names than turns: one person each, turns lie apart', () => {
  const setup = { people: crowd(4), slots: numberedSlots('day', 30), perTurn: 0 };
  const plan = share(setup, undefined, seeded(4));
  assert.ok(plan.every(names => names.length === 1));
  assert.ok(plan.every((names, d) => !d || names[0] !== plan[d - 1][0]));
  assert.ok(turnsOf(setup.people, plan).every(n => n === 7 || n === 8));
});

test('more people a turn than there are names: everyone, once a day', () => {
  const setup = { people: crowd(3), slots: weekdaySlots([0, 1]), perTurn: 9 };
  assert.deepEqual(sizes(share(setup, undefined, seeded(5))), [3, 3]);
});

test('a new "ga bisa" moves as few names as can be, and says who', () => {
  const setup = { people: crowd(30), slots: weekdaySlots([0, 1, 2, 3, 4, 5]), perTurn: 0 };
  const before = share(setup, undefined, seeded(6)), person = before[0][2], cannot = (p, key) => p === person && key === 0;
  const after = mend(setup, before, cannot), moves = movesBetween(setup, before, after);
  assert.equal(moves.length, 2); // that one, and one who changes places
  assert.deepEqual(sizes(after), [5, 5, 5, 5, 5, 5]);
  const other = moves.find(m => m.person !== person), own = moves.find(m => m.person === person);
  assert.equal(other.to[0].label, 'Senin');
  assert.match(sayMoves([own, other]), new RegExp(`^${person} pindah ke \\S+, ${other.person} ke Senin\\.$`));
});

test('a day that was short fills up again when the rule goes', () => {
  const setup = { people: crowd(4), slots: weekdaySlots([0, 1, 2]), perTurn: 2 };
  const short = share(setup, (_, key) => key === 0, seeded(7));
  assert.deepEqual(sizes(short), [0, 2, 2]);
  const full = mend(setup, short);
  assert.deepEqual(sizes(full), [2, 2, 2]);
  assert.ok(turnsOf(setup.people, full).every(n => n === 1 || n === 2));
});

test('nothing changed in the rules: nothing moves', () => {
  const setup = { people: crowd(23), slots: weekdaySlots([0, 1, 2, 3, 4]), perTurn: 3 }, cannot = (p, key) => p === 'N3' && key < 4;
  const plan = share(setup, cannot, seeded(8));
  assert.deepEqual(mend(setup, plan, cannot), plan);
});

test('who cannot on any day is said, and an empty day is not blamed on everyone', () => {
  const setup = { people: ['Ani', 'Budi', 'Citra'], slots: weekdaySlots([0, 1, 2]), perTurn: 0 };
  const never = p => p === 'Budi';
  assert.deepEqual(told(setup, share(setup, never, seeded(9)), never)[0], 'Budi ga kebagian, soalnya ga bisa di semua hari.');
  const crowded = (p, key) => p !== 'Ani' && key !== 0; // Budi and Citra only on Senin, Ani on any
  const plan = share(setup, crowded, seeded(9));
  assert.equal(plan.flat().length, 3);
  assert.match(told(setup, plan, crowded).join(), /^(Selasa|Rabu) kosong, yang bisa udah kebagian hari lain\.$/);
});

test('no names or no days: an empty plan and nothing to say', () => {
  assert.deepEqual(share({ people: [], slots: weekdaySlots([0]), perTurn: 0 }), [[]]);
  assert.deepEqual(share({ people: crowd(3), slots: [], perTurn: 0 }), []);
  assert.deepEqual(findings({ people: crowd(3), slots: [], perTurn: 0 }, []), []);
});

test('small cases, compared with every possible schedule: never a better one', () => {
  const squares = list => list.reduce((sum, x) => sum + x * x, 0);
  const value = (setup, plan, now) => [
    -plan.flat().length, squares(turnsOf(setup.people, plan)), isOnceEach(setup) ? squares(sizes(plan)) : 0,
    plan.reduce((n, names, d) => n + names.filter(p => !now[d].includes(p)).length, 0),
  ];
  const less = (a, b) => { const i = a.findIndex((x, k) => x !== b[k]); return i >= 0 && a[i] < b[i]; };
  for (let i = 0; i < 400; i++) {
    const n = 2 + i % 4, d = 2 + (i >> 2) % 2, perTurn = (i >> 3) % 3, random = seeded(i + 1);
    const people = [...'ABCDE'].slice(0, n), setup = { people, slots: weekdaySlots([0, 1, 2].slice(0, d)), perTurn };
    const rules = () => { const no = new Set(); for (const p of people) for (const s of setup.slots) if (random() < 0.3) no.add(p + s.key); return (p, key) => no.has(p + key); };
    // From a schedule made under other rules, as on the screen: some of its days are short.
    const now = share(setup, rules(), random), cannot = rules(), found = value(setup, mend(setup, now, cannot), now);
    let best = null;
    for (let bits = 0; bits < 2 ** (n * d); bits++) {
      const plan = setup.slots.map((_, q) => people.filter((_, a) => bits >> (q * n + a) & 1));
      if (plan.some((names, q) => names.some(p => cannot(p, q)) || (!isOnceEach(setup) && names.length > Math.min(perTurn || 1, n)))) continue;
      if (isOnceEach(setup) && turnsOf(people, plan).some(t => t > 1)) continue;
      const v = value(setup, plan, now);
      if (!best || less(v, best)) best = v;
    }
    assert.deepEqual(found, best, `case ${i}: ${n} names, ${d} days, ${perTurn} a turn`);
  }
});

test('the biggest list with many rules stays quick', () => {
  const people = crowd(100), slots = numberedSlots('day', 30), cannot = (p, key) => (Number(p.slice(1)) * 13 + key) % 6 === 0;
  for (const perTurn of [0, 1, 5, 20]) {
    const start = performance.now(), plan = share({ people, slots, perTurn }, cannot, seeded(10)), ms = performance.now() - start;
    const turns = turnsOf(people, plan);
    assert.ok(Math.max(...turns) - Math.min(...turns) <= 1);
    assert.ok(ms < 1500, `${perTurn} a turn took ${Math.round(ms)} ms`);
    console.log(`100 names, 30 days, ${perTurn || 'auto'} a turn: ${Math.round(ms)} ms`);
  }
});
