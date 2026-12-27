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

  // Schedules made before, newest first, so that a look at another kind, or a day tapped on and off, brings the same one back.
  // Of each kind the newest always stays.
  const MAX_PAST = 12;
  const remember = (past, made) => [made, ...past.filter(p => p.setupKey !== made.setupKey && !(p.typing && p.turnsKey === made.turnsKey))]
    .filter((p, i, all) => i < MAX_PAST || all.findIndex(q => q.kind === p.kind) === i);

  // A list that grows by a name or two at a time is still being typed: drawn anew, or the turns would follow the order of typing.
  const FEW_NAMES = 3, TYPED_AT_ONCE = 2;

  // The schedule for this input. `current` is the one on screen, with the ones before it in `past`. In this order:
  // made before for the same names, days and number: that one, mended when the rules changed;
  // other names: the last one of this kind, with the fewest moves; else, or when `again` is set, a new draw.
  function schedule(input, current = null, { again = false, random = Math.random } = {}) {
    const { kind } = input, { unit } = S.KINDS[kind], choice = input.choices[kind];
    const slots = choice.days ? S.weekdaySlots(choice.days) : S.numberedSlots(unit, choice.count);
    const { names: people, problems: listProblems, notes } = R.readNames(input.names, input.answers);
    const { rules, problems: ruleProblems, noteProblems, cannot } = R.readRules(input.rules, people, slots, unit, notes);
    const nameProblems = [...listProblems, ...noteProblems];
    const setup = { people, slots, perTurn: perTurnNow(choice.perTurn, people.length) };
    const turnsKey = JSON.stringify([kind, slots.map(s => s.key), setup.perTurn]), setupKey = JSON.stringify([turnsKey, people]);
    const rulesKey = JSON.stringify(rules.map(({ person, only, days }) => [person, only, days]));

    const past = (current && current.past) || [];
    const base = { unit, setup, setupKey, rulesKey, nameProblems, ruleProblems, plan: null, moves: [], findings: [], past };
    if (people.length < 2 || !slots.length) return base;

    const onScreen = current && current.plan && current.setupKey === setupKey ? current : null;
    const same = again ? null : onScreen || past.find(p => p.setupKey === setupKey);
    const kin = same || again ? null : past.find(p => p.turnsKey === turnsKey);
    let plan, moves = [], typing = false;
    if (same && same.rulesKey === rulesKey) {
      // What moved is told until the next change, not only until the next look at the same schedule.
      ({ plan, typing = false } = same);
      if (same === onScreen) ({ moves } = same);
    } else if (same) {
      plan = S.mend(setup, same.plan, cannot);
      moves = S.movesBetween(setup, same.plan, plan);
    } else {
      typing = !again && (kin ? Boolean(kin.typing) && Math.abs(people.length - kin.people.length) <= TYPED_AT_ONCE : people.length <= FEW_NAMES);
      const carried = kin && (!kin.typing || S.isOnlyRenamed(kin.people, people)) ? S.carry(setup, kin, cannot, random) : null;
      if (carried) ({ plan, moves } = carried);
      else plan = S.share(setup, cannot, random);
    }
    return {
      ...base, plan, moves, typing, findings: S.findings(setup, plan, cannot),
      past: remember(past, { kind, turnsKey, setupKey, rulesKey, people, plan, typing }),
    };
  }

  // Sent or copied: the list was finished, so from now on names that come or go move as few others as can be.
  const settle = shown => ({ ...shown, typing: false, past: shown.past.map(p => (p.setupKey === shown.setupKey ? { ...p, typing: false } : p)) });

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

  // A line that was left out: 'name' when it is a person after all, 'no' when it is not.
  const answerLine = (input, key, answer) => ({ ...input, answers: { ...input.answers, [key]: answer } });

  // An answer goes when its name is no longer there twice, or its title is gone, so that it never decides about another list later.
  function dropOldAnswers(input) {
    const { problems, notes } = R.readNames(input.names), there = new Set([...problems, ...notes].map(p => p.key));
    const kept = Object.entries(input.answers).filter(([key]) => there.has(key));
    return kept.length === Object.keys(input.answers).length ? input : { ...input, answers: Object.fromEntries(kept) };
  }

  // ---- "ga bisa" lines written by a tap
  const notesNow = input => R.readNames(input.names, input.answers).notes;
  function readNow(input, { setup, unit }) { return R.readRules(input.rules, setup.people, setup.slots, unit, notesNow(input)); }
  function blockedDays(input, shown, person) {
    const { cannot } = readNow(input, shown);
    return shown.setup.slots.map(s => s.key).filter(key => cannot(person, key));
  }
  // The names stay as they were typed: a note beside the name is answered 'no' once the box of rules has the days that were tapped.
  function blockDays(input, shown, person, keys) {
    const { setup, unit } = shown;
    if (String(blockedDays(input, shown, person)) === String(setup.slots.map(s => s.key).filter(key => keys.includes(key)))) return input;
    const notes = notesNow(input), own = notes.filter(note => note.person === person);
    const rules = R.setBlocked(input.rules, person, keys, setup.people, setup.slots, unit, notes);
    return { ...input, rules, answers: { ...input.answers, ...Object.fromEntries(own.map(note => [note.key, 'no'])) } };
  }
  const chooseWho = (input, { setup, unit }, lineAt, person) => ({ ...input, rules: R.chooseWho(input.rules, lineAt, person, setup.people, unit) });

  // ---- kept on the phone
  const isUntouched = input => JSON.stringify({ ...input, kind: '' }) === JSON.stringify({ ...freshInput(), kind: '' });
  // An emptied page keeps no names, though the last schedules are still there until it is closed.
  const keep = (input, { plan, setupKey, rulesKey, past }) => JSON.stringify({ input, plan, setupKey, rulesKey, past: isUntouched(input) ? [] : past });
  const isPlan = plan => Array.isArray(plan) && plan.every(Array.isArray);

  // What was kept, or an empty page when there is nothing or it cannot be read.
  function restore(text, options) {
    try {
      const { input: saved, plan, setupKey, rulesKey, past } = JSON.parse(text), input = freshInput();
      if (!input.choices[saved.kind] || typeof saved.names !== 'string' || typeof saved.rules !== 'string') throw new Error('not ours');
      Object.assign(input, { kind: saved.kind, names: saved.names, rules: saved.rules, answers: { ...saved.answers } });
      for (const [kind, choice] of Object.entries(input.choices)) {
        const was = saved.choices[kind];
        choice.title = String(was.title).slice(0, MAX_TITLE);
        choice.perTurn = Math.max(0, Math.min(R.MAX_NAMES, Math.trunc(was.perTurn) || 0));
        if (choice.days) choice.days = S.WEEKDAYS.map((_, key) => key).filter(key => was.days.includes(key));
        else choice.count = stepCount(Math.trunc(was.count) || 1, 0);
      }
      const before = (Array.isArray(past) ? past : []).filter(p => p && isPlan(p.plan) && Array.isArray(p.people)).map(p => ({ ...p, typing: false }));
      return { input, shown: schedule(input, { plan: isPlan(plan) ? plan : null, setupKey, rulesKey, moves: [], past: before }, options) };
    } catch {
      const input = freshInput();
      return { input, shown: schedule(input) };
    }
  }

  return {
    MAX_TITLE, MAX_COUNT, freshInput, withExample, isExample, titleOf, mostPerTurn, perTurnNow, stepPerTurn, stepCount, toggleDay, schedule, settle,
    groupSame, answerSame, answerLine, dropOldAnswers, blockedDays, blockDays, chooseWho, isUntouched, keep, restore,
  };
})();
if (typeof module !== 'undefined') module.exports = Planner;
