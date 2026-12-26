# Giliran Siapa

Tempel daftar nama, jadwal piket, ronda, takjil, atau bersih-bersih langsung jadi dan adil.

- Semua orang kebagian giliran yang sama banyak, atau selisih satu.
- Ada yang berhalangan? Tulis saja "Budi ga bisa Senin". Kalau tidak mungkin adil, dibilang terus terang.
- Bisa juga ketuk namanya di jadwal, lalu pilih harinya. Yang pindah ditandai kuning, yang lain tetap.
- Ketuk "Kirim ke grup", lalu pilih grup WhatsApp-nya: jadwalnya jadi gambar dan teks.
- Tempel apa adanya: judul daftar tidak ikut giliran, nomor HP tidak ikut ke gambar.
- Halaman ditutup? Jadwalnya masih ada waktu dibuka lagi di HP yang sama.
- Nama yang ditempel tidak dikirim ke mana-mana.

**Masih dibuat.** Halamannya sudah bisa dipakai: buka `index.html`, ketuk "Coba pakai contoh". Yang belum ada: alamat online, ikon, dan gambar untuk link.

## Untuk developer

JavaScript biasa: tanpa framework, tanpa build, tanpa package yang dipasang.

| File | Isi |
|---|---|
| `sharing.js` | Membagi giliran (min-cost flow): tempat terisi sebanyak mungkin, giliran serata mungkin, lalu perubahan sesedikit mungkin |
| `reading.js` | Membaca daftar nama dan kalimat seperti "Sari cuma bisa Jumat" |
| `words.js` | Kalimat yang dibaca orang, dan contohnya |
| `planner.js` | Dari isian halaman ke jadwal: kapan dibagi ulang, kapan cukup dibetulkan sedikit, dan apa yang disimpan di HP |
| `picture.js` | Jadwal sebagai gambar (canvas) dan sebagai teks |
| `sending.js` | Mengirimnya: menu bagikan di HP, atau gambar besar dan WhatsApp kalau menu itu tidak ada |
| `index.html`, `page.js` | Halamannya |
| `test/` | Test, termasuk 400 kasus kecil yang dibandingkan dengan semua jadwal yang mungkin |

Menjalankan: buka `index.html` di browser, tanpa server.

Menjalankan test (dicoba di Node.js 25):

```
node --test
```

Dibuat oleh [Adam Mudianto](https://mudiadamz.github.io/).
