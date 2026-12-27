const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const attribute = (pattern) => (html.match(pattern) || [])[1];
const meta = name => attribute(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`));
const canonical = attribute(/<link rel="canonical" href="([^"]*)"/);

test('every file the page asks for is there', () => {
  const files = [...html.matchAll(/<(?:script src|link rel="(?:icon|apple-touch-icon)"[^>]* href)="([^"]+)"/g)].map(m => m[1]);
  assert.equal(files.length, 9);
  for (const file of files) assert.ok(fs.existsSync(path.join(root, file)), file);
});

test('a shared link has its title, words and picture', () => {
  assert.ok(html.includes('<title>') && meta('description') && meta('og:title') && meta('og:description'));
  const image = fs.readFileSync(path.join(root, meta('og:image').replace(/^https:\/\/[^/]+\//, '')));
  assert.equal(image.readUInt32BE(16), Number(meta('og:image:width')));
  assert.equal(image.readUInt32BE(20), Number(meta('og:image:height')));
  assert.ok(image.length < 300000); // WhatsApp leaves out a heavy one
});

test('the browser itself refuses to send anything away', () => {
  const policy = attribute(/http-equiv="Content-Security-Policy" content="([^"]*)"/);
  for (const rule of ["default-src 'none'", "script-src 'self'", "connect-src 'none'", "form-action 'none'"]) assert.ok(policy.includes(rule), rule);
});

// Chats show a link's picture only by its whole address.
test('once the page has an address, the link picture has it too', { skip: !canonical && 'no address yet' }, () => {
  assert.match(canonical, /^https:\/\/[^/]+\/$/);
  assert.equal(meta('og:url'), canonical);
  assert.equal(meta('og:image'), `${canonical}docs/og.png`);
});

// Runs page.js on a stand-in for the page: only what the script touches before the first tap.
const Planner = require('../planner.js');
function openPage(typed, kept = null) {
  const node = (hidden = false) => ({
    hidden, value: '', textContent: '', dataset: {}, children: [], classList: { add() {}, remove() {}, toggle() {} },
    append(...nodes) { this.children.push(...nodes); }, replaceChildren(...nodes) { this.children = nodes; },
    setAttribute() {}, addEventListener() {}, querySelector: () => node(), querySelectorAll: () => [node(), node()],
  });
  const boxes = Object.fromEntries([...html.matchAll(/<[^>]* id="(\w+)"[^>]*>/g)].map(([tag, id]) => [id, node(/ hidden[ >]/.test(tag))]));
  boxes.names.value = typed;
  const hiddenBefore = boxes.useExample.hidden, store = { text: kept };
  const given = {
    Planner, Sharing: require('../sharing.js'), Reading: require('../reading.js'), Words: require('../words.js'), Sending: { setUp() {} },
    document: { getElementById: id => boxes[id], createElement: () => node(), querySelectorAll: () => [], body: node() },
    localStorage: { getItem: () => store.text, setItem: (_, text) => { store.text = text; } },
    location: { host: '', pathname: '/' }, setTimeout: () => 1, clearTimeout() {},
  };
  new Function(...Object.keys(given), fs.readFileSync(path.join(root, 'page.js'), 'utf8'))(...Object.values(given));
  return { boxes, hiddenBefore, kept: () => Planner.restore(store.text).input.names };
}
const keptWith = names => {
  const input = { ...Planner.freshInput(), names };
  return Planner.keep(input, Planner.schedule(input));
};

test('names typed before the script runs are kept', () => {
  const page = openPage('Budi\nSari');
  assert.equal(page.boxes.names.value, 'Budi\nSari');
  assert.equal(page.boxes.nameCount.textContent, '2 nama');
  assert.equal(page.kept(), 'Budi\nSari');
});

test('names typed early go under those of last time, the same list only once', () => {
  assert.equal(openPage('Joko', keptWith('Budi\nSari\n')).boxes.names.value, 'Budi\nSari\nJoko');
  for (const same of ['Budi\nSari', 'Budi\nSari\n']) {
    assert.equal(openPage(same, keptWith('Budi\nSari')).boxes.names.value.trim(), 'Budi\nSari');
    assert.equal(openPage(same, keptWith('Budi\nSari\n')).boxes.names.value.trim(), 'Budi\nSari');
  }
  assert.equal(openPage('', keptWith('Budi\nSari')).boxes.names.value, 'Budi\nSari');
});

test('the example button waits for the script', () => {
  const page = openPage('');
  assert.equal(page.hiddenBefore, true);
  assert.equal(page.boxes.useExample.hidden, false);
});
