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
