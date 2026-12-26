// The page: what is typed and tapped goes to planner.js, and what comes back is shown.
(() => {
  const TYPING_PAUSE = 800, UNDO_TIME = 10000, MANY_ROWS = 10;
  const DAY_CHIPS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  // What the page asks for each kind of turn.
  const ASKS = {
    weekday: { days: 'Hari apa aja?', rule: 'Budi ga bisa Senin', also: 'Sari cuma bisa Jumat' },
    day: { days: 'Berapa hari?', rule: 'Budi ga bisa hari 3', also: 'Sari cuma bisa hari 15' },
    week: { days: 'Berapa pekan?', rule: 'Budi ga bisa pekan 2', also: 'Sari cuma bisa pekan 4' },
  };

  const el = id => document.getElementById(id);
  const make = (tag, text = '', className = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  };

  let input = Planner.freshInput();
  let shown = Planner.schedule(input);
  let beforeDraw = null, undoTimer = 0, typingTimer = 0;

  const choice = () => input.choices[input.kind];
  const choose = change => { input = { ...input, choices: { ...input.choices, [input.kind]: { ...choice(), ...change } } }; };

  // ---- showing
  function showCards(box, { setup, plan, unit }) {
    const rows = unit !== 'weekday', many = rows && setup.slots.length > MANY_ROWS;
    box.className = `cards${rows ? ' rows' : ''}${many ? ' many' : ''}`;
    box.replaceChildren(...setup.slots.map((slot, d) => {
      const card = make('div', '', 'card'), head = make('h3', many ? String(slot.key) : slot.label), list = make('ul');
      if (many) head.setAttribute('aria-label', slot.label);
      if (plan[d].length) list.append(...plan[d].map(name => make('li', name)));
      else list.append(make('li', '(kosong)', 'none'));
      card.append(head, list);
      return card;
    }));
  }

  const showNotes = (id, problems) => el(id).replaceChildren(...problems.map(p => make('li', Words.say(p, shown.unit))));

  function showStepper(id, text, atLeast, atMost) {
    const [less, more] = el(id).querySelectorAll('button');
    el(id).querySelector('output').textContent = text;
    less.disabled = atLeast;
    more.disabled = atMost;
  }

  function showChoices() {
    const { unit } = Sharing.KINDS[input.kind], ask = ASKS[unit], { days, count, perTurn } = choice(), people = shown.setup.people.length;
    for (const button of el('kinds').children) button.setAttribute('aria-pressed', button.dataset.kind === input.kind);
    el('daysAsk').textContent = ask.days;
    el('days').hidden = !days;
    el('count').hidden = Boolean(days);
    if (days) for (const chip of el('days').children) chip.setAttribute('aria-pressed', days.includes(Number(chip.dataset.day)));
    else showStepper('count', String(count), count <= 1, count >= Planner.MAX_COUNT);
    const now = Planner.perTurnNow(perTurn, people);
    showStepper('perTurn', now ? `${now} orang` : 'Otomatis', now === 0, now >= Planner.mostPerTurn(people));
    el('rules').placeholder = ask.rule;
    el('rulesHint').textContent = `Satu orang satu baris. Boleh juga: ${ask.also}`;
    if (document.activeElement !== el('title')) el('title').value = Planner.titleOf(input);
  }

  function showCount(people) { el('nameCount').textContent = people ? `${people} nama` : ''; }

  function show(changed) {
    const { setup, plan } = shown;
    showChoices();
    showCount(setup.people.length);
    showNotes('nameNotes', shown.nameProblems);
    showNotes('dayNotes', setup.slots.length ? [] : [{ type: 'noDays' }]);
    // Without a list of names every rule would read as "not in the list".
    showNotes('ruleNotes', setup.people.length ? shown.ruleProblems : []);
    showNotes('planNotes', shown.findings);
    el('result').hidden = !plan;
    el('sampleBox').hidden = setup.people.length > 1;
    if (!plan || !changed) return;
    showCards(el('cards'), shown);
    el('cards').classList.remove('fresh');
    void el('cards').offsetWidth; // so that the same animation starts again
    el('cards').classList.add('fresh');
  }

  function forgetUndo() {
    clearTimeout(undoTimer);
    beforeDraw = null;
    el('undo').hidden = true;
  }

  // Everything that changes the input ends here.
  function update(options) {
    clearTimeout(typingTimer);
    const before = shown;
    shown = Planner.schedule(input, before, options);
    const changed = shown.plan !== before.plan;
    if (changed) forgetUndo();
    show(changed);
  }

  // ---- tapping and typing
  el('kinds').append(...Object.entries(Sharing.KINDS).map(([kind, { label }]) => {
    const button = make('button', label);
    button.type = 'button';
    button.dataset.kind = kind;
    button.addEventListener('click', () => {
      input = { ...input, kind };
      update();
      button.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    });
    return button;
  }));

  el('days').append(...DAY_CHIPS.map((label, day) => {
    const chip = make('button', label);
    chip.type = 'button';
    chip.dataset.day = day;
    chip.setAttribute('aria-label', Sharing.WEEKDAYS[day]);
    chip.addEventListener('click', () => { choose({ days: Planner.toggleDay(choice().days, day) }); update(); });
    return chip;
  }));

  const onStep = (id, step) => {
    for (const button of el(id).querySelectorAll('button')) button.addEventListener('click', () => { step(Number(button.dataset.by)); update(); });
  };
  onStep('count', by => choose({ count: Planner.stepCount(choice().count, by) }));
  onStep('perTurn', by => choose({ perTurn: Planner.stepPerTurn(choice().perTurn, by, shown.setup.people.length) }));

  for (const id of ['names', 'rules']) {
    el(id).addEventListener('input', () => {
      input = { ...input, [id]: el(id).value };
      if (id === 'names') {
        showCount(Reading.readNames(input.names, input.answers).names.length);
        el('replaceQuestion').hidden = true;
      }
      clearTimeout(typingTimer);
      typingTimer = setTimeout(update, TYPING_PAUSE);
    });
    // Left the box: no need to wait out the pause. Not at once, or the page moves under the finger that tapped elsewhere.
    el(id).addEventListener('change', () => { clearTimeout(typingTimer); typingTimer = setTimeout(update, 150); });
  }

  el('title').maxLength = Planner.MAX_TITLE;
  el('title').addEventListener('input', () => choose({ title: el('title').value }));
  el('title').addEventListener('keydown', event => { if (event.key === 'Enter') el('title').blur(); });
  el('title').addEventListener('blur', () => { el('title').value = Planner.titleOf(input); });

  function takeExample() {
    el('replaceQuestion').hidden = true;
    input = Planner.withExample(input);
    el('names').value = input.names;
    el('rules').value = input.rules;
    update();
    el('kinds').scrollTo({ left: 0 });
    el('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  el('useExample').addEventListener('click', () => {
    if ((input.names.trim() || input.rules.trim()) && !Planner.isExample(input)) el('replaceQuestion').hidden = false;
    else takeExample();
  });
  el('replaceYes').addEventListener('click', takeExample);
  el('replaceNo').addEventListener('click', () => { el('replaceQuestion').hidden = true; });

  el('again').addEventListener('click', () => {
    update(); // what was typed just before the tap belongs to the old draw too
    const old = shown;
    if (!old.plan) return;
    update({ again: true });
    beforeDraw = old;
    el('undo').hidden = false;
    undoTimer = setTimeout(forgetUndo, UNDO_TIME);
  });
  el('undo').addEventListener('click', () => {
    shown = beforeDraw;
    forgetUndo();
    show(true);
  });

  // The small example under the empty page: always the same draw.
  let seed = 7;
  const sample = Planner.withExample(input);
  el('sampleTitle').textContent = Planner.titleOf(sample);
  showCards(el('sampleCards'), Planner.schedule(sample, null, { random: () => (seed = (seed * 16807) % 2147483647) / 2147483647 }));
  show(false);
})();
