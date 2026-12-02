# Uji Aturan Firestore (Sprint 4)

Folder ini berisi pengujian aturan keamanan `firestore.rules` memakai Firebase
Emulator Suite. Tidak ada dependensi baru di `package.json` root aplikasi.

## Menjalankan

```bash
cd rules-test
npm install
npm test
```

`npm test` menjalankan emulator Firestore saja (project demo
`demo-praktikum-rules`, port 8080), mengeksekusi `rules.test.mjs`, lalu
mematikan emulator. Konfigurasi emulator berada di `firebase.json` root repo.

Prasyarat: Node.js 20+ dan Java 17+ (emulator Firestore).

## Cakupan

| Kelompok | Skenario utama |
| --- | --- |
| `users` | baca pemilik/Aslab/Asprak; registrasi praktikan; whitelist Aslab/Asprak; update profil vs `labIds` |
| `roleWhitelist` | `get` tanpa login; `list`/`write` ditolak |
| `laboratorium` | hanya Aslab; validasi radius, grace, nominal |
| `kelas` | hanya Asprak anggota lab; cek lab lama dan baru |
| `sesi` | CRUD per lab; transisi status; baca lintas lab untuk Peta |
| `sesi/*/rahasia/kode` | hanya Asprak anggota lab |
| `presensi` | jam server, radius, kode, presensi ganda, proteksi izin, update/delete ditolak |
| `izin` | create praktikan; keputusan Asprak; proteksi silang dengan presensi |
| `tagihan` | dibuat atomik dengan presensi; nominal dari lab; update/delete ditolak |
| `pembayaran` | baca pemilik/Aslab; tulis ditolak |
| `notifikasi` | baca target; create sesuai peran/tipe; update/delete ditolak |
| Batch penuh | presensi terlambat + tagihan + notifikasi dalam satu `writeBatch` |

## Catatan

- Uji dijalankan pada emulator lokal, bukan project Firebase produksi.
- Beberapa skenario negatif sengaja menghasilkan log `PERMISSION_DENIED` di
  output; itu adalah hasil yang diharapkan.
- Perbedaan perilaku klien terhadap spesifikasi (mis. Asprak membaca
  `pembayaran`, Aslab memutuskan izin) dilaporkan terpisah dan tidak diubah di
  folder ini.
