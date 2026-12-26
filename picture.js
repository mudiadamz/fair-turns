// The schedule as a picture and as a text, for the group chat. No reasons and no messages in here: those are private.
const Picture = (() => {
  const WIDTH = 1080, PAD = 36, GAP = 24, LETTER = 44, LINE = 58, MAX_PIXELS = 16e6;
  const PAPER = '#FFF4D6', INK = '#17324D', ACCENT = '#FFD25E', EMPTY = '(kosong)';
  const MANY_NUMBERED = 11; // from here on numbered turns are rows with only the number, as on the page
  const font = (weight, size) => `${weight} ${size}px "Segoe UI", Roboto, system-ui, sans-serif`;

  // "Budi Santoso (2)" -> its words, and the mark that tells two people apart, which is never shortened.
  function parts(name) {
    const [, body, mark = ''] = name.match(/^(.*?)( \(\d+\))?$/);
    return { words: body.split(' '), mark };
  }
  function cut(text, mark, fits) {
    if (fits(text + mark)) return text + mark;
    let letters = [...text];
    while (letters.length > 1 && !fits(letters.join('') + '…' + mark)) letters.pop();
    return letters.join('') + '…' + mark;
  }
  // "Muhammad Rizky Ramadhan" -> "Muhammad Rizky R." -> "Muhammad R. R." -> "Muhammad R."
  // The first real name stays whole: "Pak M. R. R. H." tells nobody who it is.
  const TITLE = /^(pak|bapak|bu|ibu|mas|mbak|bang|kak|h|hj|ust|ustadz|ustaz|dr|drs|ir)\.?$/i;
  function shorten(name, fits) {
    const { words, mark } = parts(name), least = TITLE.test(words[0]) && words.length > 1 ? 2 : 1;
    const initials = (count, whole) => words.slice(0, count).map((w, i) => (i < whole ? w : [...w][0] + '.')).join(' ') + mark;
    for (let whole = words.length; whole >= least; whole--) if (fits(initials(words.length, whole))) return initials(words.length, whole);
    for (let count = words.length - 1; count >= least; count--) if (fits(initials(count, least))) return initials(count, least);
    return cut(words.slice(0, least).join(' '), mark, fits);
  }
  function onTwoLines(name, fits) {
    const { words, mark } = parts(name);
    let first = 1;
    while (first < words.length - 1 && fits(words.slice(0, first + 1).join(' '))) first++;
    if (words.length === 1) return [cut(words[0], mark, fits)];
    return [cut(words.slice(0, first).join(' '), '', fits), cut('    ' + words.slice(first).join(' '), mark, fits)]; // set in, else it looks like another person
  }
  // name -> its lines. Two people who would look the same are written out on two lines.
  function linesOf(names, fits) {
    const short = new Map(names.map(n => [n, shorten(n, fits)])), seen = {};
    for (const s of short.values()) seen[s] = (seen[s] || 0) + 1;
    return new Map(names.map(n => [n, seen[short.get(n)] > 1 ? onTwoLines(n, fits) : [short.get(n)]]));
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
