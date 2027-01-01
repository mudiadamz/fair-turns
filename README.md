# Giliran Siapa

**Tempel daftar nama, jadwal piket atau ronda langsung jadi, dan semua kebagian rata.**

<p align="center">
  <a href="https://giliran.admuiux.com"><img src="docs/demo.gif" width="340" alt="Video: 15 nama ditempel, ditulis Budi ga bisa Senin, jadwal piket Senin sampai Jumat langsung jadi, lalu keluar sebagai gambar untuk grup"></a>
</p>

<h3 align="center"><a href="https://giliran.admuiux.com">Coba sekarang, gratis</a></h3>

<p align="center">Jalan di browser HP. Gratis, tanpa daftar, tanpa pasang aplikasi.</p>

<p align="center">Dipimpin <a href="https://mudiadamz.github.io/speaking/">Adam Mudianto</a>, developer lead.</p>

## Pernah begini?

Kamu yang kebagian bikin jadwal. Namanya diundi, dibagi per hari, diketik satu-satu ke template. Baru dikirim ke grup, ada yang bilang, "aku ga bisa Senin."

Di sini tinggal tulis `Budi ga bisa Senin`. Budi pindah, yang lain sebisa mungkin tetap di harinya.

## Yang kamu dapat

- **Giliran dibagi serata mungkin.** Tidak ada yang kebagian dua kali kalau yang lain masih bisa. Kalau memang tidak bisa rata, dikasih tahu kenapa.
- **Yang berhalangan tinggal diketuk.** Ketuk namanya di jadwal, pilih harinya. Yang pindah ditandai kuning.
- **Jadwal lama tidak hilang.** Coba ganti hari atau jenis jadwalnya, lalu balikkan: jadwal yang tadi muncul lagi. Ada nama yang ditambah, yang lain sebisa mungkin tetap di harinya.
- **Siap dikirim ke grup.** Jadwalnya keluar sebagai gambar dan teks.
- **Daftarnya boleh berantakan.** Nomor urut, judul, nomor HP, dan nomor induk siswa disisihkan. Yang kurang jelas ditanyakan.
- **Nama tetap di HP kamu.** Tidak dikirim ke mana pun.

## Bisa buat apa?

Piket kelas, ronda RT, takjil Ramadan, dan bersih-bersih kontrakan. Judulnya bisa diganti, jadi giliran lain juga bisa.

## Yang sering ditanya

**Kalau ada dua Budi?** Ditanya dulu, orangnya sama atau beda.

**Kalau jadwalnya kurang cocok?** Ketuk **Acak lagi**. Berubah pikiran, ketuk **Batalin**.

**Jadwalnya tersimpan?** Ya, di HP yang sama, sampai kamu hapus. Kalau data browser dihapus, jadwalnya ikut hilang.

**Bisa berapa nama?** Sampai 100 nama dan 30 hari.

**Ada pengingatnya?** Belum. Jadwalnya dikirim ke grup, mengingatkannya masih kamu.

---

## Buat developer

Halaman statis: HTML, CSS, dan JavaScript biasa. Tanpa framework, build step, atau dependency. `Content-Security-Policy` di `index.html` memblokir pengiriman data (`connect-src 'none'`).

| File | Isi |
|---|---|
| `sharing.js` | Membagi giliran dengan min-cost flow: isi tempat sebanyak mungkin, ratakan giliran, lalu ubah sesedikit mungkin |
| `reading.js` | Membaca daftar nama dan kalimat seperti "Sari cuma bisa Jumat" |
| `words.js` | Kalimat yang dibaca orang, dan contohnya |
| `planner.js` | Kapan dibagi ulang, kapan cukup dibetulkan sedikit, dan apa yang disimpan di HP |
| `picture.js` | Jadwal sebagai gambar (canvas) dan teks |
| `sending.js` | Web Share API, atau gambar besar dan WhatsApp kalau API itu tidak ada |
| `index.html`, `page.js` | Halamannya |
| `test/` | Test, termasuk 400 kasus kecil yang dibandingkan dengan semua jadwal yang mungkin |

Menjalankan: buka `index.html` di browser, tanpa server.

Menjalankan test (dicoba di Node.js 25):

```sh
node --test
```

## Pembuatnya

Dibuat oleh [Adam Mudianto](https://mudiadamz.github.io/speaking/), developer lead. Membuat software sejak 2015. Ada yang mau ditanyakan? Sapa saja di [Threads @adm.uiux](https://www.threads.com/@adm.uiux).
