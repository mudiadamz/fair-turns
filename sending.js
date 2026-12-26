// Sending the schedule: the phone's share sheet with picture and text, or the picture large with a way to WhatsApp.
const Sending = (() => {
  const SAID_TIME = 2000;
  const el = id => document.getElementById(id);

  // Made at once and not in a promise: some phones open the share sheet only straight from the tap.
  function fileOf(image, title) {
    try {
      const bytes = Uint8Array.from(atob(image.split(',')[1]), letter => letter.charCodeAt(0));
      const name = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'jadwal';
      return new File([bytes], `${name}.png`, { type: 'image/png' });
    } catch { return null; }
  }

  function drawn(data) {
    try { return Picture.draw(data).toDataURL('image/png'); } catch { return ''; } // no memory left: the text still goes
  }

  function showLarge(data, image, text, open) {
    el('largeSays').hidden = el('largeImage').hidden = !image;
    el('largeSave').hidden = !image;
    el('largeImage').src = el('largeSave').href = image;
    el('largeImage').alt = data.title;
    el('largeSave').download = `${data.title}.png`;
    el('largeText').href = `https://wa.me/?text=${encodeURIComponent(text)}`;
    open(el('large'));
    el('large').scrollTop = 0;
  }

  async function send(data, open) {
    const image = drawn(data), text = Picture.text(data), file = image && fileOf(image, data.title);
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { return await navigator.share({ files: [file], text }); } catch (error) {
        if (error.name === 'AbortError') return; // closed the sheet: nothing to say
      }
    }
    showLarge(data, image, text, open);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way, below */ }
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    box.className = 'offscreen';
    document.body.append(box);
    box.select();
    box.setSelectionRange(0, text.length);
    let done = false;
    try { done = document.execCommand('copy'); } catch { /* said on the button */ }
    box.remove();
    return done;
  }

  // ready() gives what is on screen now, or null when there is no schedule (any more).
  function setUp({ ready, open, close }) {
    const button = el('copy'), says = button.textContent;
    let timer = 0;
    el('send').addEventListener('click', () => { const data = ready(); if (data) send(data, open); });
    button.addEventListener('click', async () => {
      const data = ready();
      if (!data) return;
      button.textContent = await copy(Picture.text(data)) ? 'Tersalin' : 'Ga bisa disalin';
      clearTimeout(timer);
      timer = setTimeout(() => { button.textContent = says; }, SAID_TIME);
    });
    el('largeClose').addEventListener('click', () => close(el('large')));
  }

  return { setUp };
})();
