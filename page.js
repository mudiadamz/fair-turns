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

  // Kept on this phone only. A browser that keeps nothing (blocked, private) works without.
  const STORE = 'fair-turns';
  const readKept = () => { try { return localStorage.getItem(STORE); } catch { return null; } };
  const keep = () => { try { localStorage.setItem(STORE, Planner.keep(input, shown)); } catch { /* works without */ } };

  let { input, shown } = Planner.restore(readKept());
  let beforeDraw = null, undoTimer = 0, typingTimer = 0;

  const choice = () => input.choices[input.kind];
  const choose = change => { input = { ...input, choices: { ...input.choices, [input.kind]: { ...choice(), ...change } } }; };

  // ---- showing
  const isMany = ({ setup, unit }) => unit !== 'weekday' && setup.slots.length > MANY_ROWS;

  function nameToTap(name, slot, moves) {
    const line = make('li', '', 'tap'), button = make('button', name);
    button.type = 'button';
    if (moves.some(m => m.person === name && m.to.some(s => s.key === slot.key))) button.className = 'moved';
    button.addEventListener('click', () => openSheet(name));
    line.append(button);
    return line;
  }

  function showCards(box, now, toTap) {
    const { setup, plan, moves, unit } = now, many = isMany(now);
    box.className = `cards${unit !== 'weekday' ? ' rows' : ''}${many ? ' many' : ''}`;
    box.replaceChildren(...setup.slots.map((slot, d) => {
      const card = make('div', '', 'card'), head = make('h3', many ? String(slot.key) : slot.label), list = make('ul');
      if (many) head.setAttribute('aria-label', slot.label);
      if (plan[d].length) list.append(...plan[d].map(name => (toTap ? nameToTap(name, slot, moves) : make('li', name))));
      else list.append(make('li', '(kosong)', 'none'));
      card.append(head, list);
      return card;
    }));
  }

  // Lines that got no turn. All but the last are only told: nothing there waits for an answer.
  const LEFT_OUT = ['title', 'days', 'talk', 'unnumbered'];
  // The taps that answer a message: [what the button says, what it does].
  function answersTo(problem) {
    if (problem.type === 'days' && !problem.key) return []; // only labels before names: nobody to bring back
    if (LEFT_OUT.includes(problem.type)) {
      const answer = how => () => { input = Planner.answerLine(input, problem.key, how); update(); };
      return [['Itu nama orang', answer('name')], ...(problem.type === 'unnumbered' ? [['Bukan nama', answer('no')]] : [])];
    }
    if (problem.keys) {
      const answer = how => () => { input = Planner.answerSame(input, problem.keys, how); update(); };
      return [['Sama, hitung sekali', answer('same')], ['Beda orang', answer('different')]];
    }
    if (problem.type === 'whichOne') return problem.people.map(person => [person, () => {
      update(); // the box may have changed since: then the question has too
      if (shown.ruleProblems.some(p => p.type === 'whichOne' && p.lineAt === problem.lineAt && p.name === problem.name)) {
        writeRules(Planner.chooseWho(input, shown, problem.lineAt, person));
      }
    }]);
    if (problem.type === 'leftOut' && choice().perTurn) return [['Bikin semua kebagian', () => { choose({ perTurn: 0 }); update(); }]];
    return [];
  }

  function showNotes(id, problems) {
    // The same messages stay as they are: a button is not taken away under the finger.
    const box = el(id), now = JSON.stringify([shown.unit, choice().perTurn, problems]);
    if (box.dataset.shows === now) return;
    box.dataset.shows = now;
    box.replaceChildren(...problems.map(problem => {
      const note = make('li', Words.say(problem, shown.unit)), answers = answersTo(problem);
      if (['title', 'days', 'talk', 'noteUsed'].includes(problem.type)) note.className = 'info';
      if (!answers.length) return note;
      const row = make('div', '', 'answers');
      row.append(...answers.map(([label, act]) => {
        const button = make('button', label, 'plain');
        button.type = 'button';
        button.addEventListener('click', act);
        return button;
      }));
      note.append(row);
      return note;
    }));
  }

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
    showNotes('nameNotes', Planner.groupSame(shown.nameProblems));
    showNotes('dayNotes', setup.slots.length ? [] : [{ type: 'noDays' }]);
    // Without a list of names every rule would read as "not in the list".
    showNotes('ruleNotes', setup.people.length ? shown.ruleProblems : []);
    showNotes('planNotes', shown.findings);
    showBar(Boolean(plan));
    el('result').hidden = !plan;
    el('sampleBox').hidden = setup.people.length > 1;
    showWipe();
    const moved = Words.sayMoves(shown.moves, shown.unit);
    el('moves').textContent = moved;
    el('moves').hidden = !moved;
    if (!plan || !changed) return;
    showCards(el('cards'), shown, true);
    el('cards').classList.remove('fresh');
    void el('cards').offsetWidth; // so that the same animation starts again
    el('cards').classList.add('fresh');
  }

  // The bar is always in view, the messages are not: it says how many are open.
  const openNotes = () => document.querySelectorAll('.notes li:not(.info)');
  function showBar(isThere) {
    const open = openNotes().length;
    el('bar').hidden = !isThere;
    document.body.classList.toggle('has-bar', isThere);
    el('check').hidden = !open;
    el('checkSays').textContent = `Ada ${open} yang perlu dicek.`;
  }

  function showWipe() {
    el('wipeQuestion').hidden = true;
    el('wipe').hidden = Planner.isUntouched(input);
  }

  // The boxes, when something else than typing filled them. The box of rules grows with its lines.
  function fillBoxes() {
    for (const id of ['names', 'rules']) if (el(id).value !== input[id]) el(id).value = input[id];
    fitRules();
  }
  const fitRules = () => { el('rules').rows = Math.max(2, Math.min(8, input.rules.split('\n').length)); };

  function forgetUndo() {
    clearTimeout(undoTimer);
    beforeDraw = null;
    el('undo').hidden = true;
  }

  // Everything that changes the input ends here.
  function update(options) {
    clearTimeout(typingTimer);
    const before = shown;
    input = Planner.dropOldAnswers(input);
    shown = Planner.schedule(input, before, options);
    const changed = shown.plan !== before.plan;
    if (changed) forgetUndo();
    show(changed);
    keep();
  }

  function writeRules(next) {
    input = next;
    fillBoxes();
    update();
  }

  // ---- the sheet of one name: which days can't they?
  let asked = null;
  function openSheet(person) {
    update(); // what was typed just before the tap counts too
    if (!shown.plan || !shown.setup.people.includes(person)) return;
    asked = person;
    const blocked = Planner.blockedDays(input, shown, person), many = isMany(shown);
    el('sheetAsk').textContent = `${person} ga bisa kapan?`;
    el('sheetDays').className = `choices${many ? ' many' : ''}`;
    el('sheetDays').replaceChildren(...shown.setup.slots.map(({ key, label }) => {
      const chip = make('button', many ? String(key) : label);
      chip.type = 'button';
      chip.dataset.key = key;
      chip.setAttribute('aria-label', label);
      chip.setAttribute('aria-pressed', blocked.includes(key));
      chip.addEventListener('click', () => chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') !== 'true'));
      return chip;
    }));
    openDialog(el('sheet'));
  }
  function openDialog(dialog) {
    if (dialog.showModal) dialog.showModal();
    else { dialog.className = 'simple'; dialog.setAttribute('open', ''); }
  }
  function closeDialog(dialog) {
    if (dialog.close) dialog.close();
    else { dialog.className = ''; dialog.removeAttribute('open'); }
  }
  const closeSheet = () => closeDialog(el('sheet'));
  el('sheetClose').addEventListener('click', closeSheet);
  el('sheet').addEventListener('click', event => { if (event.target === el('sheet')) closeSheet(); });
  el('sheetForm').addEventListener('submit', event => {
    event.preventDefault();
    const keys = [...el('sheetDays').children].filter(chip => chip.getAttribute('aria-pressed') === 'true').map(chip => Number(chip.dataset.key));
    closeSheet();
    writeRules(Planner.blockDays(input, shown, asked, keys));
    // The cards are new: back to the same name, and to the line that says who moved.
    const button = [...el('cards').querySelectorAll('button')].find(b => b.textContent === asked);
    if (button) button.focus({ preventScroll: true });
    if (!el('moves').hidden) el('moves').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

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
      } else fitRules();
      showWipe();
      keep();
      clearTimeout(typingTimer);
      typingTimer = setTimeout(update, TYPING_PAUSE);
    });
    // Left the box: no need to wait out the pause. Not at once, or the page moves under the finger that tapped elsewhere.
    el(id).addEventListener('change', () => { clearTimeout(typingTimer); typingTimer = setTimeout(update, 150); });
  }

  el('title').maxLength = Planner.MAX_TITLE;
  el('title').addEventListener('input', () => { choose({ title: el('title').value }); showWipe(); keep(); });
  el('title').addEventListener('keydown', event => { if (event.key === 'Enter') el('title').blur(); });
  el('title').addEventListener('blur', () => { el('title').value = Planner.titleOf(input); });

  function takeExample() {
    el('replaceQuestion').hidden = true;
    input = Planner.withExample(input);
    fillBoxes();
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
    shown = Planner.schedule(input, beforeDraw); // a question may have been answered since
    forgetUndo();
    show(true);
    keep();
  });

  el('wipe').addEventListener('click', () => { el('wipe').hidden = true; el('wipeQuestion').hidden = false; });
  el('wipeNo').addEventListener('click', showWipe);
  el('wipeYes').addEventListener('click', () => {
    input = { ...Planner.freshInput(), kind: input.kind };
    shown = { ...shown, past: [] };
    fillBoxes();
    el('replaceQuestion').hidden = true;
    update();
    window.scrollTo({ top: 0 });
  });

  // ---- sending
  const address = location.host && (location.host + location.pathname).replace(/(?:index\.html)?$/, '').replace(/\/$/, '');
  Sending.setUp({
    open: openDialog,
    close: closeDialog,
    ready() {
      update(); // what was typed just before the tap counts too
      shown = Planner.settle(shown);
      keep();
      const { setup, plan, unit } = shown;
      return plan && { title: Planner.titleOf(input), slots: setup.slots, plan, unit, address };
    },
  });
  el('check').addEventListener('click', () => {
    const [first] = openNotes();
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // The small example under the empty page: always the same draw.
  let seed = 7;
  const sample = Planner.withExample(Planner.freshInput());
  el('sampleTitle').textContent = Planner.titleOf(sample);
  showCards(el('sampleCards'), Planner.schedule(sample, null, { random: () => (seed = (seed * 16807) % 2147483647) / 2147483647 }));
  // Typed or pasted before this script ran: kept, under the names of last time if there are any.
  const early = ['names', 'rules'].filter(id => el(id).value.trim() && el(id).value.trim() !== input[id].trim());
  for (const id of early) input = { ...input, [id]: input[id].trim() ? `${input[id].trimEnd()}\n${el(id).value}` : el(id).value };
  fillBoxes();
  el('useExample').hidden = false;
  show(true);
  if (early.length) {
    keep();
    showCount(Reading.readNames(input.names, input.answers).names.length);
    typingTimer = setTimeout(update, TYPING_PAUSE);
  }
})();
