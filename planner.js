// From what stands in the page to the schedule: what is asked for, and when it is shared out again. No page in here.
const Planner = (() => {
  const inNode = typeof require === 'function';
  const S = inNode ? require('./sharing.js') : Sharing;
  const R = inNode ? require('./reading.js') : Reading;
  const W = inNode ? require('./words.js') : Words;
  const MAX_TITLE = 40, MAX_COUNT = 30;

  // input: { kind, names, rules, answers, choices }. Each kind keeps its own title, days and number,
  // so that a look at "Ronda" and back loses nothing.
  function freshInput() {
    const choices = {};
    for (const [kind, { title, days, count, perTurn }] of Object.entries(S.KINDS)) {
      choices[kind] = days ? { title, days: [...days], perTurn } : { title, count, perTurn };
    }
    return { kind: 'class', names: '', rules: '', answers: {}, choices };
  }

  function withExample(input) {
    const { kind, days, perTurn, names, rules } = W.EXAMPLE;
    const choice = { title: S.KINDS[kind].title, days: [...days], perTurn };
    return { ...input, kind, names, rules, answers: {}, choices: { ...input.choices, [kind]: choice } };
  }

  const isExample = ({ names, rules }) => names === W.EXAMPLE.names && rules === W.EXAMPLE.rules;
  const titleOf = input => input.choices[input.kind].title.trim() || S.KINDS[input.kind].title;

  // The number of people a turn: 0 is "Otomatis", one step below 1. Before there are names any number may be chosen.
  const mostPerTurn = people => people || R.MAX_NAMES;
  const perTurnNow = (perTurn, people) => Math.min(perTurn, mostPerTurn(people));
  const stepPerTurn = (perTurn, by, people) => Math.max(0, Math.min(mostPerTurn(people), perTurnNow(perTurn, people) + by));
  const stepCount = (count, by) => Math.max(1, Math.min(MAX_COUNT, count + by));
  const toggleDay = (days, key) => (days.includes(key) ? days.filter(d => d !== key) : [...days, key].sort((a, b) => a - b));

  // The schedule for this input. `current` is the one on screen: it stays as long as nothing it hangs on has changed,
  // it is mended when only the rules did, and it is drawn anew for other names, days or numbers, or when `again` is set.
  function schedule(input, current = null, { again = false, random = Math.random } = {}) {
    const { unit } = S.KINDS[input.kind], choice = input.choices[input.kind];
    const slots = choice.days ? S.weekdaySlots(choice.days) : S.numberedSlots(unit, choice.count);
    const { names: people, problems: nameProblems } = R.readNames(input.names, input.answers);
    const { rules, problems: ruleProblems, cannot } = R.readRules(input.rules, people, slots, unit);
    const setup = { people, slots, perTurn: perTurnNow(choice.perTurn, people.length) };
    const setupKey = JSON.stringify([unit, slots.map(s => s.key), setup.perTurn, people]);
    const rulesKey = JSON.stringify(rules.map(({ person, only, days }) => [person, only, days]));

    const base = { unit, setup, setupKey, rulesKey, nameProblems, ruleProblems, plan: null, moves: [], findings: [] };
    if (people.length < 2 || !slots.length) return base;

    const same = current && current.plan && current.setupKey === setupKey && !again;
    let plan;
    if (!same) plan = S.share(setup, cannot, random);
    else if (current.rulesKey === rulesKey) plan = current.plan;
    else plan = S.mend(setup, current.plan, cannot);
    const moves = same && plan !== current.plan ? S.movesBetween(setup, current.plan, plan) : [];
    return { ...base, plan, moves, findings: S.findings(setup, plan, cannot) };
  }

  return { MAX_TITLE, MAX_COUNT, freshInput, withExample, isExample, titleOf, mostPerTurn, perTurnNow, stepPerTurn, stepCount, toggleDay, schedule };
})();
if (typeof module !== 'undefined') module.exports = Planner;
