// The schedule as a picture and as a text, for the group chat. No reasons and no messages in here: those are private.
const Picture = (() => {
  const WIDTH = 1080, PAD = 36, GAP = 24, LETTER = 44, LINE = 58, MAX_PIXELS = 16e6;
  const PAPER = '#FFF4D6', INK = '#17324D', ACCENT = '#FFD25E', EMPTY = '(kosong)';
  const MANY_NUMBERED = 11; // from here on numbered turns are rows with only the number, as on the page
  const font = (weight, size) => `${weight} ${size}px "Segoe UI", Roboto, system-ui, sans-serif`;

  // "Pak Budi Santoso (2)" -> its words, the mark that tells two people apart, which is never shortened,
  // and how many words always stay: all up to the real name. "Kel. Pak B." tells nobody who it is.
  // The real name is the word after the LAST title: whatever stands before "Pak" in "Keluarga Besar Pak Sastro", it is Sastro.
  const wordSet = text => new Set(text.split(/\s+/));
  // How a person is called: the real name comes after it, also in the middle of a line.
  const CALLED = wordSet(`pak bapak bpk bp bu ibu mas mbak mba bang abang kak kakak om tante mbah eyang pakde pakdhe bude budhe paklik paklek bulik bulek
    kakek nenek opa oma paman bibi kang teh teteh cak ning bli koh cik uda uni ustadz ustaz ustad ust ustadzah ustazah kyai kiai nyai habib gus tn ny tuan nyonya sdr sdri`);
  // Only titles in front of the name; after it they are a part of it, as in "Budi H. Santoso" or "Pak Slamet RT 05".
  const RANK = wordSet(`keluarga kel besar alm almh almarhum almarhumah mendiang rt rw ketua wakil sekretaris bendahara kepala lurah camat kades kadus dukuh guru
    bidan dokter suster ustadzah imam haji hajjah h hj kh dr drs dra drg ir prof raden rd
    muhammad muhamad mohammad mohamad mochammad mochamad muh moh moch m`); // so many are Muhammad that the next name is the one people know
  const FAMILY = /^(keluarga|kel\.?)$/i;
  const every = (word, test) => { const bits = word.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); return bits.length > 0 && (test(bits.join('')) || bits.every(test)); };
  const isCalled = word => every(word, bit => CALLED.has(bit)); // also "Bpk/Ibu" and "(Pak"
  const isTitle = word => every(word, bit => CALLED.has(bit) || RANK.has(bit) || /^(rt|rw)?\d+$/.test(bit)); // also "RT 05"
  function parts(name) {
    const [, body, mark = ''] = name.match(/^(.*?)( \(\d+\))?$/), words = body.split(' ');
    let real = -1, before = true; // before: only titles since the start or since the last "Pak"
    words.forEach((word, i) => {
      if (isCalled(word)) before = true;
      else if (before && !isTitle(word)) { before = false; if (!word.startsWith('(')) real = i; }
    });
    if (real > 0 && FAMILY.test(words[real - 1]) && words[real + 1]) real++; // "Keluarga Buyut Slamet": a title that is not in the lists
    const whole = real < 0 || words.slice(real).some(word => /\d/.test(word)); // "Pak Haji (blok C2)", "Pak Slamet no 12": a house number has no initial
    return { words, mark, least: whole ? words.length : real + 1 };
  }
  // The words as written, and with "Kel." for the title "Keluarga".
  function spellings(words, least) {
    const brief = words.map((w, i) => (i < least - 1 && /^keluarga$/i.test(w) ? 'Kel.' : w));
    return brief.join(' ') === words.join(' ') ? [words] : [words, brief];
  }
  function cut(text, mark, fits) {
    if (fits(text + mark)) return text + mark;
    let letters = [...text];
    while (letters.length > 1 && !fits(letters.join('') + '…' + mark)) letters.pop();
    return letters.join('') + '…' + mark;
  }
  // "Muhammad Rizky Ramadhan" -> "Muhammad Rizky R." -> "Muhammad R. R." -> "Muhammad R."; null when even the first `least` words do not fit
  function toInitials(words, least, mark, fits) {
    const initials = (from, count, whole) => from.slice(0, count).map((w, i) => (i < whole ? w : [...w][0] + '.')).join(' ') + mark;
    const ways = spellings(words, least), tries = [];
    for (const way of ways) for (let whole = words.length; whole >= least; whole--) tries.push(initials(way, words.length, whole));
    for (const way of ways) for (let count = words.length - 1; count >= least; count--) tries.push(initials(way, count, least));
    return tries.find(fits) || null;
  }
  // The name on one line, or null when its titles and first real name need two.
  function shorten(name, fits) {
    const { words, mark, least } = parts(name), short = toInitials(words, least, mark, fits);
    return short || (least === 1 && !fits(words[0]) ? cut(words[0], mark, fits) : null);
  }
  const INDENTS = ['    ', '  ', '']; // a second line is set in, else it looks like another person; less only when a name needs the room
  // `apart`: somebody else looks the same with initials, so show as many letters as there is room for.
  function onTwoLines(name, fits, apart) {
    const { words, mark, least } = parts(name);
    for (const indent of INDENTS) for (const way of spellings(words, least)) {
      const all = way.join(' '), inside = text => fits(indent + text);
      let first = 1;
      while (first < way.length - 1 && fits(way.slice(0, first + 1).join(' '))) first++;
      const upper = way.slice(0, first).join(' '), rest = way.slice(first);
      if (rest.length && fits(upper)) {
        const lower = lowerLine(rest, least - first, mark, inside, apart);
        if (lower) return [upper, indent + lower];
      }
      if (mark && fits(all)) return [all, indent + mark.trim()];
      if (mark && rest.length && fits(upper + mark)) {
        const lower = lowerLine(rest, least - first, '', inside, apart);
        if (lower) return [upper + mark, indent + lower];
      }
    }
    return onManyLines(name, fits);
  }
  // `kept`: how many of these words must stay whole, for the first real name; null when they do not fit
  function lowerLine(words, kept, mark, fits, apart) {
    const all = words.join(' '), must = words.slice(0, Math.max(kept, 0)).join(' ');
    if (fits(all + mark)) return all + mark;
    if (must && !fits(must + mark)) return null;
    const short = !apart && toInitials(words, Math.max(kept, 1), mark, fits);
    if (short) return short;
    const letters = cut(all, mark, fits);
    return letters.startsWith(must) ? letters : must + mark;
  }
  // The last way out: every word written out, on as many lines as that takes. Only a word wider than a line is cut.
  function onManyLines(name, fits) {
    const { words, mark } = parts(name), lines = [];
    for (const word of mark ? [...words, mark.trim()] : words) {
      const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : '';
      if (longer && fits(longer)) lines[lines.length - 1] = longer;
      else lines.push(cut((lines.length ? INDENTS.find(indent => fits(indent + word)) || '' : '') + word, '', fits));
    }
    return lines;
  }
  // name -> its lines. People who would look the same get two lines, and more only when two do not tell them apart.
  function linesOf(names, fits) {
    const lines = new Map(names.map(n => { const short = shorten(n, fits); return [n, short ? [short] : onTwoLines(n, fits, false)]; }));
    for (const longer of [n => onTwoLines(n, fits, true), n => onManyLines(n, fits)]) {
      const seen = {}, look = n => lines.get(n).join('\n');
      for (const n of lines.keys()) seen[look(n)] = (seen[look(n)] || 0) + 1;
      for (const n of [...lines.keys()].filter(n => seen[look(n)] > 1)) lines.set(n, longer(n));
    }
    return lines;
  }

  // data: { title, slots, plan, unit, address }; the address is empty when the page was opened from a folder.
  function draw({ title, slots, plan, unit, address }) {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const columnWidth = (WIDTH - 2 * PAD - GAP) / 2, asRows = unit !== 'weekday' && slots.length >= MANY_NUMBERED;
    const numberWidth = asRows ? 84 : 0, head = asRows ? 0 : 80;
    ctx.font = font(600, LETTER);
    const room = columnWidth - numberWidth - 40;
    const lines = linesOf([...new Set(plan.flat())], text => ctx.measureText(text).width <= room);
    const blocks = plan.map(people => (people.length ? people.flatMap(p => lines.get(p)) : [EMPTY]));
    const boxHeight = i => head + blocks[i].length * LINE + (asRows ? 10 : 28);

    // where each box stands: days read across, numbers read down
    const top = 150, boxes = [], gap = asRows ? 10 : GAP, half = Math.ceil(slots.length / 2);
    let bottom = top;
    if (asRows) {
      [[0, half], [half, slots.length]].forEach(([from, to], column) => {
        let y = top;
        for (let i = from; i < to; i++) { boxes.push({ i, x: PAD + column * (columnWidth + GAP), y, h: boxHeight(i) }); y += boxHeight(i) + gap; }
        bottom = Math.max(bottom, y);
      });
    } else for (let i = 0; i < slots.length; i += 2) {
      const pair = [i, i + 1].filter(k => k < slots.length), h = Math.max(...pair.map(boxHeight));
      pair.forEach((k, column) => boxes.push({ i: k, x: PAD + column * (columnWidth + GAP), y: bottom, h }));
      bottom += h + gap;
    }

    const height = bottom + (address ? 132 : 80), scale = Math.min(1, Math.sqrt(MAX_PIXELS / (WIDTH * height)));
    canvas.width = Math.floor(WIDTH * scale); canvas.height = Math.floor(height * scale);
    ctx.scale(scale, scale);
    ctx.textBaseline = 'middle';
    const write = (text, x, y, weight, size, colour) => { ctx.font = font(weight, size); ctx.fillStyle = colour; ctx.fillText(text, x, y); };
    const box = (x, y, w, h, radii, colour) => { ctx.fillStyle = colour; ctx.beginPath(); rounded(ctx, x, y, w, h, radii); ctx.fill(); };
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, WIDTH, height);
    write(title, PAD, 78, 800, sizeToFit(ctx, title, 800, 72, WIDTH - 2 * PAD), INK);

    for (const { i, x, y, h } of boxes) {
      box(x, y, columnWidth, h, [20, 20, 20, 20], '#fff');
      if (asRows) {
        box(x, y, numberWidth, h, [20, 0, 0, 20], INK);
        ctx.textAlign = 'center'; write(String(slots[i].key), x + numberWidth / 2, y + 5 + LINE / 2, 800, LETTER, ACCENT); ctx.textAlign = 'left';
      } else {
        box(x, y, columnWidth, head, [20, 20, 0, 0], INK);
        write(slots[i].label, x + 20, y + head / 2 + 2, 800, LETTER, ACCENT);
      }
      const start = y + head + (asRows ? 5 : 14);
      blocks[i].forEach((text, k) => write(text, x + numberWidth + 20, start + LINE * (k + .5), 600, LETTER, INK));
    }
    if (address) write(address, PAD, height - 92, 800, sizeToFit(ctx, address, 800, LETTER, WIDTH - 2 * PAD), INK);
    write('Dibuat oleh Adam Mudianto', PAD, height - 40, 600, 40, INK);
    return canvas;
  }
  function sizeToFit(ctx, text, weight, size, width) {
    for (ctx.font = font(weight, size); size > 24 && ctx.measureText(text).width > width; ctx.font = font(weight, size)) size -= 2;
    return size;
  }
  // roundRect is missing before iOS 16 and Chrome 99
  function rounded(ctx, x, y, w, h, [a, b, c, d]) {
    ctx.moveTo(x + a, y);
    ctx.arcTo(x + w, y, x + w, y + h, b); ctx.arcTo(x + w, y + h, x, y + h, c);
    ctx.arcTo(x, y + h, x, y, d); ctx.arcTo(x, y, x + w, y, a); ctx.closePath();
  }

  const text = ({ title, slots, plan, address }) => [
    `*${title.replace(/[*_~`]/g, ' ').replace(/\s+/g, ' ').trim()}*`, '', ...slots.map((s, i) => `*${s.label}*: ${plan[i].join(', ') || EMPTY}`), ...(address ? ['', `Bikin jadwal giliran: https://${address}`] : []),
  ].join('\n');

  return { draw, text, shorten, linesOf };
})();
if (typeof module !== 'undefined') module.exports = Picture;
