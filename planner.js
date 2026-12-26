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
    // What moved is told until the next change, not only until the next look at the same schedule.
    const moves = !same ? [] : plan === current.plan ? current.moves : S.movesBetween(setup, current.plan, plan);
    return { ...base, plan, moves, findings: S.findings(setup, plan, cannot) };
  }

  // ---- names that are in the list more than once
  const MANY_SAME = 3;
  const sameNames = problems => problems.filter(p => p.type === 'sameName');

  // A list pasted twice would ask about every name in it: from four on, one question for all.
  function groupSame(problems) {
    const same = sameNames(problems);
    if (same.length <= MANY_SAME) return problems.map(p => (p.type === 'sameName' ? { ...p, keys: [p.key] } : p));
    return [{ type: 'sameNames', names: same.map(p => p.name), keys: same.map(p => p.key) }, ...problems.filter(p => p.type !== 'sameName')];
  }

  const answerSame = (input, keys, answer) => ({ ...input, answers: { ...input.answers, ...Object.fromEntries(keys.map(key => [key, answer])) } });

  const titleIsName = (input, key) => ({ ...input, answers: { ...input.answers, [key]: 'name' } });

  // An answer goes when its name is no longer there twice, or its title is gone, so that it never decides about another list later.
  function dropOldAnswers(input) {
    const twice = new Set(R.readNames(input.names).problems.map(p => p.key));
    const kept = Object.entries(input.answers).filter(([key]) => twice.has(key));
    return kept.length === Object.keys(input.answers).length ? input : { ...input, answers: Object.fromEntries(kept) };
  }

  // ---- "ga bisa" lines written by a tap
  function readNow(input, { setup, unit }) { return R.readRules(input.rules, setup.people, setup.slots, unit); }
  function blockedDays(input, shown, person) {
    const { cannot } = readNow(input, shown);
    return shown.setup.slots.map(s => s.key).filter(key => cannot(person, key));
  }
  const blockDays = (input, { setup, unit }, person, keys) => ({ ...input, rules: R.setBlocked(input.rules, person, keys, setup.people, setup.slots, unit) });
  const chooseWho = (input, { setup, unit }, lineAt, person) => ({ ...input, rules: R.chooseWho(input.rules, lineAt, person, setup.people, unit) });

  // ---- kept on the phone
  const isUntouched = input => JSON.stringify({ ...input, kind: '' }) === JSON.stringify({ ...freshInput(), kind: '' });
  const keep = (input, { plan, setupKey, rulesKey }) => JSON.stringify({ input, plan, setupKey, rulesKey });

  // What was kept, or an empty page when there is nothing or it cannot be read.
  function restore(text, options) {
    try {
      const { input: saved, plan, setupKey, rulesKey } = JSON.parse(text), input = freshInput();
      if (!input.choices[saved.kind] || typeof saved.names !== 'string' || typeof saved.rules !== 'string') throw new Error('not ours');
      Object.assign(input, { kind: saved.kind, names: saved.names, rules: saved.rules, answers: { ...saved.answers } });
      for (const [kind, choice] of Object.entries(input.choices)) {
        const was = saved.choices[kind];
        choice.title = String(was.title).slice(0, MAX_TITLE);
        choice.perTurn = Math.max(0, Math.min(R.MAX_NAMES, Math.trunc(was.perTurn) || 0));
        if (choice.days) choice.days = S.WEEKDAYS.map((_, key) => key).filter(key => was.days.includes(key));
        else choice.count = stepCount(Math.trunc(was.count) || 1, 0);
      }
      const whole = Array.isArray(plan) && plan.every(Array.isArray);
      return { input, shown: schedule(input, whole ? { plan, setupKey, rulesKey, moves: [] } : null, options) };
    } catch {
      const input = freshInput();
      return { input, shown: schedule(input) };
    }
  }

  return {
    MAX_TITLE, MAX_COUNT, freshInput, withExample, isExample, titleOf, mostPerTurn, perTurnNow, stepPerTurn, stepCount, toggleDay, schedule,
    groupSame, answerSame, titleIsName, dropOldAnswers, blockedDays, blockDays, chooseWho, isUntouched, keep, restore,
  };
})();
if (typeof module !== 'undefined') module.exports = Planner;
