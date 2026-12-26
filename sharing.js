// The sharing out: who has a turn on which day. No page and no words in here.
// A plain script, so that index.html also opens straight from a folder; node takes it with require.
const Sharing = (() => {
  const WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  // What a turn is called: a day of the week, a numbered day, a numbered week.
  const KINDS = {
    class: { label: 'Piket kelas', title: 'Jadwal Piket Kelas', unit: 'weekday', days: [0, 1, 2, 3, 4], perTurn: 0 },
    watch: { label: 'Ronda', title: 'Jadwal Ronda', unit: 'weekday', days: [0, 1, 2, 3, 4, 5, 6], perTurn: 0 },
    takjil: { label: 'Takjil', title: 'Jadwal Takjil Ramadan', unit: 'day', count: 30, perTurn: 1 },
    cleaning: { label: 'Bersih-bersih', title: 'Jadwal Bersih-bersih', unit: 'week', count: 4, perTurn: 1 },
  };

  // A slot's key is 0-6 from Senin for weekdays, and the number itself for days and weeks.
  function slotLabel(unit, key) {
    if (unit === 'weekday') return WEEKDAYS[key];
    return (unit === 'week' ? 'Pekan ' : 'Hari ') + key;
  }
  const weekdaySlots = days => [...days].sort((a, b) => a - b).map(key => ({ key, label: WEEKDAYS[key] }));
  const numberedSlots = (unit, count) => Array.from({ length: count }, (_, i) => ({ key: i + 1, label: slotLabel(unit, i + 1) }));

  // "Senin, Rabu", "hari 1-14, 20", "pekan 2": turns inside a sentence, short, and as reading.js reads them back.
  function sayKeys(keys, unit) {
    const sorted = [...keys].sort((a, b) => a - b);
    if (unit === 'weekday') return sorted.map(key => WEEKDAYS[key]).join(', ');
    const runs = [];
    for (const key of sorted) {
      const run = runs[runs.length - 1];
      if (run && key === run[1] + 1) run[1] = key;
      else runs.push([key, key]);
    }
    const parts = runs.map(([from, to]) => (from === to ? `${from}` : to === from + 1 ? `${from}, ${to}` : `${from}-${to}`));
    return `${unit === 'week' ? 'pekan' : 'hari'} ${parts.join(', ')}`;
  }

  function shuffled(list, random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // perTurn 0 is "Otomatis": everyone exactly once, or one person a turn when there are fewer names than turns.
  const isOnceEach = ({ people, slots, perTurn }) => perTurn === 0 && people.length >= slots.length;
  const placesPerSlot = ({ people, perTurn }) => Math.min(perTurn || 1, people.length);

  // Pour the people round the days in order: fair as it is while everybody can on every day.
  function pour(order, setup) {
    const { slots } = setup, once = isOnceEach(setup);
    const base = Math.floor(order.length / slots.length), extra = order.length % slots.length;
    let at = 0;
    return slots.map((_, d) => {
      const size = once ? base + (d < extra ? 1 : 0) : placesPerSlot(setup);
      return Array.from({ length: size }, () => order[at++ % order.length]);
    });
  }

  // The best schedule under the rules, by the cheapest flow from people to days. In this order:
  // the most places filled, turns as equal as can be, days as equal as can be (once each), fewest changes from `now`.
  // The steps are far enough apart that all changes together (3000 at most) never outweigh one step above them.
  const TURN_STEP = 10000, DAY_STEP = 1000;
  function repair(setup, now, cannot) {
    const { people, slots } = setup, once = isOnceEach(setup);
    const P = people.length, D = slots.length, source = 0, sink = 1 + P + D;
    const edges = [], from = Array.from({ length: sink + 1 }, () => []);
    const add = (a, b, cost) => { // an edge and, next to it, its way back
      from[a].push(edges.length); edges.push({ to: b, free: 1, cost });
      from[b].push(edges.length); edges.push({ to: a, free: 0, cost: -cost });
    };
    const had = now.map(names => new Set(names));
    people.forEach((person, i) => {
      for (let k = 0; k < (once ? 1 : D); k++) add(source, 1 + i, k * TURN_STEP);
      slots.forEach((slot, d) => { if (!cannot(person, slot.key)) add(1 + i, 1 + P + d, had[d].has(person) ? 0 : 1); });
    });
    // The places come from the setup, not from `now`: a day that was short must fill up again when a rule goes.
    const places = once ? P : placesPerSlot(setup);
    slots.forEach((_, d) => { for (let k = 0; k < places; k++) add(1 + P + d, sink, once ? k * DAY_STEP : 0); });

    // One search prices every node; then all turns that fit go along paths of that same lowest price, before the next search.
    for (;;) {
      const cost = Array(sink + 1).fill(Infinity), waiting = Array(sink + 1).fill(false);
      const queue = [source];
      cost[source] = 0;
      for (let q = 0; q < queue.length; q++) {
        const a = queue[q];
        waiting[a] = false;
        for (const e of from[a]) {
          const edge = edges[e];
          if (!edge.free || cost[a] + edge.cost >= cost[edge.to]) continue;
          cost[edge.to] = cost[a] + edge.cost;
          if (!waiting[edge.to]) { waiting[edge.to] = true; queue.push(edge.to); }
        }
      }
      if (cost[sink] === Infinity) break;
      const tried = Array(sink + 1).fill(false);
      const sendOne = a => {
        if (a === sink) return true;
        tried[a] = true;
        for (const e of from[a]) {
          const edge = edges[e];
          if (!edge.free || tried[edge.to] || cost[a] + edge.cost !== cost[edge.to] || !sendOne(edge.to)) continue;
          edge.free = 0; edges[e ^ 1].free = 1;
          tried[a] = false; // more may go through here; a dead end stays tried until the next search
          return true;
        }
        return false;
      };
      while (sendOne(source)) tried[source] = false;
    }

    const got = slots.map(() => []);
    people.forEach((person, i) => {
      for (const e of from[1 + i]) if (e % 2 === 0 && !edges[e].free) got[edges[e].to - 1 - P].push(person);
    });
    // Who stays keeps their line; who is new comes after.
    return got.map((names, d) => [...now[d].filter(p => names.includes(p)), ...names.filter(p => !had[d].has(p))]);
  }

  const nobodyBlocked = () => false;

  // setup: { people: [unique names], slots: [{ key, label }], perTurn }. cannot(person, slotKey) -> true when they can't.
  // Gives plan: for each slot, the names. A new draw each time.
  function share(setup, cannot = nobodyBlocked, random = Math.random) {
    if (!setup.people.length || !setup.slots.length) return setup.slots.map(() => []);
    const order = shuffled(setup.people, random), first = pour(order, setup);
    const fits = first.every((names, d) => names.every(p => !cannot(p, setup.slots[d].key)));
    return fits ? first : repair({ ...setup, people: order }, first, cannot);
  }

  // Same people, days and number, other rules: the schedule on screen stays, with the fewest changes.
  const mend = (setup, plan, cannot = nobodyBlocked) => (setup.people.length && setup.slots.length ? repair(setup, plan, cannot) : plan);

  // ---- the list of names changed: the same people stay where they were
  // Who is who in two lists: { old name -> new name }. A name that is gone and one that came in the same place are one person,
  // written better, or someone who takes over.
  function pairNames(old, now) {
    const inOld = new Set(old), inNow = new Set(now), to = new Map();
    const strangers = (list, known) => { // by the known name they stand after
      const found = new Map();
      let after = null;
      for (const name of list) {
        if (known.has(name)) after = name;
        else found.set(after, [...(found.get(after) || []), name]);
      }
      return found;
    };
    for (const name of old) if (inNow.has(name)) to.set(name, name);
    const came = strangers(now, inOld);
    for (const [after, names] of strangers(old, inNow)) names.forEach((name, i) => { if ((came.get(after) || [])[i]) to.set(name, came.get(after)[i]); });
    return to;
  }

  // How often someone's turns lie one or two apart: lower is better.
  const closeness = plan => plan.reduce((sum, names, d) => sum + names.reduce((n, p) => (
    n + (d > 0 && plan[d - 1].includes(p) ? 3 : 0) + (d > 1 && plan[d - 2].includes(p) ? 1 : 0)), 0), 0);

  // was: { people, plan } of the same days and number. Gives { plan, moves }, or null when it is another list altogether.
  const TRIES = 12, SMALL = 3000;
  function carry(setup, was, cannot = nobodyBlocked, random = Math.random) {
    const { slots } = setup, to = pairNames(was.people, setup.people), stayed = was.people.filter(p => to.get(p) === p).length;
    if (stayed * 2 < Math.min(was.people.length, setup.people.length)) return null;
    const now = was.plan.map(names => names.filter(p => to.has(p)).map(p => to.get(p))), people = shuffled(setup.people, random);
    // Several schedules change equally little. With more than one turn each, take one that keeps a person's turns apart.
    const once = isOnceEach(setup), tries = once || people.length * slots.length * placesPerSlot(setup) > SMALL ? 1 : TRIES;
    let best = null;
    for (let i = 0; i < tries; i++) {
      const order = once ? slots.map((_, d) => d) : shuffled(slots.map((_, d) => d), random), plan = [];
      repair({ ...setup, people, slots: order.map(d => slots[d]) }, order.map(d => now[d]), cannot).forEach((names, k) => { plan[order[k]] = names; });
      const close = closeness(plan);
      if (!best || close < best.close) best = { plan, close };
    }
    const known = new Set(to.values());
    return { plan: best.plan, moves: movesBetween({ slots, people: setup.people.filter(p => known.has(p)) }, now, best.plan) };
  }
  const isOnlyRenamed = (old, now) => old.length === now.length && pairNames(old, now).size === old.length;

  // Who changed place between two plans: [{ person, from: [slots], to: [slots] }]
  function movesBetween({ people, slots }, before, after) {
    return people.map(person => ({
      person,
      from: slots.filter((_, d) => before[d].includes(person) && !after[d].includes(person)),
      to: slots.filter((_, d) => !before[d].includes(person) && after[d].includes(person)),
    })).filter(move => move.from.length || move.to.length);
  }

  function countTurns(people, plan) {
    const turns = new Map(people.map(p => [p, 0]));
    for (const names of plan) for (const p of names) turns.set(p, turns.get(p) + 1);
    return turns;
  }

  const MAX_REASONS = 3;
  // What has to be told about a plan, as facts; words.js says them.
  function findings(setup, plan, cannot = nobodyBlocked) {
    const { people, slots } = setup, once = isOnceEach(setup), found = [];
    if (!people.length || !slots.length) return found;
    const turns = countTurns(people, plan);
    const able = people.filter(p => slots.some(s => !cannot(p, s.key)));

    for (const person of people) if (!able.includes(person)) found.push({ type: 'neverCan', person });
    // Turns that lack the same are told together: twelve short days are one message.
    const tell = (type, slot, missing) => {
      const told = found.find(f => f.type === type && f.missing === missing);
      if (told) told.slots.push(slot);
      else found.push({ type, slots: [slot], missing });
    };
    slots.forEach((slot, d) => {
      const missing = once ? 0 : placesPerSlot(setup) - plan[d].length;
      if (!plan[d].length) tell(people.every(p => cannot(p, slot.key)) ? 'emptyNobodyCan' : 'emptyAllUsed', slot);
      else if (missing > 0) tell('short', slot, missing);
    });

    const leftOut = able.filter(p => !turns.get(p));
    if (leftOut.length) found.push({ type: 'leftOut', people: leftOut });

    const most = Math.max(0, ...able.map(p => turns.get(p))), least = Math.min(...able.map(p => turns.get(p)));
    if (able.length && most - least >= 2) {
      // Someone with far fewer turns cannot take over any of these days, or the plan would be fairer.
      const top = able.filter(p => turns.get(p) === most), few = able.filter(p => turns.get(p) <= most - 2);
      const canOn = p => slots.filter(s => !cannot(p, s.key));
      const own = new Map(); // people who have a turn on every day they can: that is the reason, not the others
      for (const p of few) if (turns.get(p) === canOn(p).length) own.set(String(canOn(p).map(s => s.key)), [...(own.get(String(canOn(p).map(s => s.key))) || []), p]);
      const isOwn = [...own.values()].flat().length === few.length && own.size <= MAX_REASONS;
      if (isOwn) for (const names of own.values()) found.push({ type: 'fewDays', people: names, count: turns.get(names[0]), slots: canOn(names[0]) });
      else {
        const days = slots.filter((s, d) => plan[d].some(p => top.includes(p)) && few.some(p => cannot(p, s.key)));
        found.push({ type: 'uneven', people: top, most, least, slots: days });
      }
    }
    return found;
  }

  return { WEEKDAYS, KINDS, slotLabel, sayKeys, weekdaySlots, numberedSlots, isOnceEach, share, mend, carry, isOnlyRenamed, movesBetween, countTurns, findings };
})();
if (typeof module !== 'undefined') module.exports = Sharing;
