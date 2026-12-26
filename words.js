// What people read when something is missing or wrong, and the example. The facts come from reading.js and sharing.js.
const Words = (() => {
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
  const labels = slots => slots.map(s => s.label).join(', ');

  const SAY = {
    oneName: () => 'Baru satu nama. Tambah minimal satu lagi.',
    noDays: () => 'Pilih harinya dulu.',
    tooManyNames: p => `Maksimal ${p.max} nama. Yang dipakai ${p.max} pertama.`,
    sameName: p => `Ada ${p.count} ${p.name}. Orangnya sama?`,
    sameNames: p => `${p.names.length} nama ditulis lebih dari sekali: ${p.names.slice(0, 3).join(', ')}, dan ${p.names.length - 3} lagi. Orangnya sama?`,
    whichOne: p => `${p.name} yang mana?`,
    unknownName: p => `"${p.name}" ga ada di daftar nama.`,
    unread: p => `Belum kebaca: "${p.line}". Coba tulis: ${TRY_THIS[p.unit]}`,
    notInSchedule: p => `${p.labels.join(', ')} ga ada di jadwal, jadi dilewat.`,
    neverCan: (p, unit) => `${p.person} ga kebagian, soalnya ga bisa di semua ${unit === 'week' ? 'pekan' : 'hari'}.`,
    emptyNobodyCan: p => `${p.slot.label} kosong: semua ga bisa.`,
    emptyAllUsed: p => `${p.slot.label} kosong, yang bisa udah kebagian hari lain.`,
    short: p => `${p.slot.label} kurang ${p.missing} orang.`,
    leftOut: p => `${p.people.length} orang belum kebagian: ${p.people.join(', ')}.`,
    uneven: p => `${p.people.join(', ')} kebagian ${p.most} kali, yang lain ada yang ${p.least ? p.least + ' kali' : 'belum'}, soalnya banyak yang ga bisa ${labels(p.slots)}.`,
  };
  const say = (problem, unit = 'weekday') => SAY[problem.type](problem, unit);

  // "Budi pindah ke Rabu, Sari ke Senin."
  function sayMoves(moves) {
    const parts = moves.filter(m => m.to.length).map((m, i) => `${m.person} ${i ? '' : 'pindah '}ke ${labels(m.to)}`);
    return parts.length ? parts.join(', ') + '.' : '';
  }

  return { EXAMPLE, say, sayMoves };
})();
if (typeof module !== 'undefined') module.exports = Words;
