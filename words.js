// What people read when something is missing or wrong, and the example. The facts come from reading.js and sharing.js.
const Words = (() => {
  const { sayKeys } = typeof require === 'function' ? require('./sharing.js') : Sharing;
  const EXAMPLE = {
    kind: 'class',
    days: [0, 1, 2, 3, 4, 5],
    perTurn: 0,
    rules: 'Budi ga bisa Senin\nSari cuma bisa Jumat',
    names: [
      'Aisyah Putri', 'Bagus Prasetyo', 'Budi Santoso', 'Citra Lestari', 'Dewi Anjani', 'Dimas Saputra', 'Eka Wulandari',
      'Fajar Nugroho', 'Gita Permata', 'Hendra Wijaya', 'Intan Maharani', 'Joko Susilo', 'Kartika Dewanti', 'Lukman Hakim',
      'Maya Anggraini', 'Muhammad Rizky Ramadhan', 'Nabila Zahra', 'Oki Firmansyah', 'Putri Ayu Ningtyas', 'Rafi Ahmad',
      'Rina Marlina', 'Sandi Kurniawan', 'Sari Melati', 'Siti Nurhaliza Rahmawati', 'Taufik Hidayat', 'Umi Kalsum',
      'Vina Oktaviani', 'Wahyu Setiawan', 'Yoga Pratama', 'Zaki Mubarak',
    ].join('\n'),
  };

  const TRY_THIS = { weekday: 'Budi ga bisa Senin', day: 'Budi ga bisa hari 3', week: 'Budi ga bisa pekan 2' };
  const turns = (slots, unit) => sayKeys(slots.map(s => s.key), unit);
  const Turns = (slots, unit) => turns(slots, unit).replace(/^./, letter => letter.toUpperCase());
  // Ten names, or cells of a sheet, are read, seventy are not.
  const some = people => (people.length <= 10 ? people.join(', ') : `${people.slice(0, 5).join(', ')}, dan ${people.length - 5} lagi`);

  const quoted = texts => some(texts.map(text => `"${text}"`));

  const SAY = {
    oneName: p => (p.isLong ? 'Baru kebaca satu nama. Tulis satu nama satu baris.' : 'Baru satu nama. Tambah minimal satu lagi.'),
    noDays: () => 'Pilih harinya dulu.',
    tooManyNames: p => `Maksimal ${p.max} nama. Yang dipakai ${p.max} pertama.`,
    sameName: p => `Ada ${p.count} ${p.name}. Orangnya sama?`,
    sameNames: p => `${p.names.length} nama ditulis lebih dari sekali: ${p.names.slice(0, 3).join(', ')}, dan ${p.names.length - 3} lagi. Orangnya sama?`,
    title: p => `${quoted(p.texts)} kayaknya judul, jadi ga ikut giliran.`,
    talk: p => `${quoted(p.texts)} kayaknya bukan nama, jadi ga ikut giliran.`,
    days: p => `${quoted(p.texts)} itu nama hari, jadi ga ikut giliran.`,
    noteUsed: p => `Dari daftar nama, ini ikut dipakai: ${p.rules.slice(0, 5).join('; ')}${p.rules.length > 5 ? `; dan ${p.rules.length - 5} lagi` : ''}.`,
    noteUnused: p => `Belum dipakai: ${some(p.notes.map(({ person, text }) => `${person} "${text}"`))}. Tulis di kotak "Ada yang ga bisa?" ya, misalnya: ${TRY_THIS[p.unit]}`,
    unnumbered: p => `${quoted(p.texts)} ga pakai nomor kayak yang lain, jadi belum ikut giliran.`,
    nameless: p => `Ada yang jawab "${p.text}", tapi namanya ga kebaca. Tulis namanya ya.`,
    twoPeople: p => `Satu baris satu orang ya. "${p.name}" tulis di baris sendiri-sendiri.`,
    eve: p => `Malam ${p.night} itu ${p.eve} malam. Kalau maksudnya itu, tulis: ${p.instead}`,
    whichOne: p => `${p.name} yang mana?`,
    unknownName: p => `"${p.name}" ga ada di daftar nama.`,
    unread: p => `Belum kebaca: "${p.line}". Coba tulis: ${TRY_THIS[p.unit]}`,
    notInSchedule: p => `${p.labels.join(', ')} ga ada di jadwal, jadi dilewat.`,
    neverCan: (p, unit) => `${p.person} ga kebagian, soalnya ga bisa di semua ${unit === 'week' ? 'pekan' : 'hari'}.`,
    emptyNobodyCan: (p, unit) => `${Turns(p.slots, unit)} kosong: semua ga bisa.`,
    emptyAllUsed: (p, unit) => `${Turns(p.slots, unit)} kosong, yang bisa udah kebagian hari lain.`,
    short: (p, unit) => `${Turns(p.slots, unit)} kurang ${p.missing} orang.`,
    leftOut: p => `${p.people.length} orang belum kebagian: ${some(p.people)}.`,
    uneven: (p, unit) => `${some(p.people)} kebagian ${p.most} kali, yang lain ada yang ${p.least ? p.least + ' kali' : 'belum kebagian'}, soalnya banyak yang ga bisa ${turns(p.slots, unit)}.`,
    fewDays: (p, unit) => `${some(p.people)} cuma kebagian ${p.count} kali, soalnya cuma bisa ${turns(p.slots, unit)}.`,
  };
  const say = (problem, unit = 'weekday') => SAY[problem.type](problem, unit);

  // "Budi pindah ke Rabu, Sari ke Senin."
  function sayMoves(moves, unit = 'weekday') {
    const parts = moves.filter(m => m.to.length).map((m, i) => `${m.person} ${i ? '' : 'pindah '}ke ${turns(m.to, unit)}`);
    return parts.length ? parts.join(', ') + '.' : '';
  }

  return { EXAMPLE, say, sayMoves };
})();
if (typeof module !== 'undefined') module.exports = Words;
