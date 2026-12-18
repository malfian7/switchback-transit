# Switchback — Transit Operations Dashboard

Dashboard manajemen lalu lintas & armada di atas **peta relief satelit Teluk Kotor (Montenegro)**: teluk mirip fjord yang dikelilingi pegunungan batu, dibuat dengan **React 18 + Vite + MapLibre GL + Framer Motion**. Tata letak terinspirasi dua shot Dribbble (RonDesignLab), dengan identitas sendiri: **Switchback**, diambil dari jalan serpentin berkelok di atas Kotor. Logonya jalan berliku berbentuk huruf S dengan kendaraan di ujungnya.

## Menjalankan secara lokal

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # build produksi → dist/
npm run preview    # cek hasil build
```

Butuh Node.js 18.18 atau lebih baru (`.nvmrc` memakai Node 20).

## Deploy ke GitHub + Vercel

1. **Buat repo di GitHub** (kosong, tanpa README), lalu dari folder proyek:

   ```bash
   git init
   git add .
   git commit -m "Initial commit: Switchback transit dashboard"
   git branch -M main
   git remote add origin https://github.com/<username>/switchback-transit.git
   git push -u origin main
   ```

2. **Import ke Vercel**: buka vercel.com → *Add New… → Project* → pilih repo tadi. Vercel otomatis membaca `vercel.json`:
   - Framework: **Vite**
   - Build command: `npm run build`
   - Output directory: `dist`

   Klik **Deploy**. Setiap `git push` ke `main` akan otomatis deploy ulang, dan setiap pull request mendapat URL preview sendiri.

3. **Environment variable** (opsional): tidak ada yang wajib. Lihat `.env.example` bila ingin memakai server OSRM sendiri (`VITE_OSRM_URL`).

## Peta & rute

- **Basemap**: citra satelit Esri World Imagery + **hillshade** dari data elevasi AWS Terrain Tiles (keduanya tanpa API key). Ada empat gaya di chip peta: *Relief* (default, satelit yang digelapkan + bayangan gunung), *Satellite*, *Hybrid* (satelit + nama jalan) dan *Dark* (CARTO + bayangan gunung).
- **Rute**: empat jalur dari Kotor — ke Budva (lewat terowongan Vrmac), Risan (jalan pesisir teluk lewat Perast), Tivat (bandara) dan Njeguši (jalan serpentin mendaki gunung Lovćen). Garisnya mengikuti jalan sungguhan dan diambil dari mesin routing **OSRM** (data OpenStreetMap).
- Mau pindah kota? Ganti `MAP_VIEW` dan `ROUTES` di `src/data/network.js`, lalu jalankan `npm run routes`.
- Geometri rute sudah **di-bake** ke `src/map/routes.generated.json`, jadi aplikasi yang sudah di-deploy tidak memanggil server routing.
- Kalau Anda mengubah halte di `src/data/network.js`, jalankan:

  ```bash
  npm run routes
  ```

  lalu commit file JSON-nya. Bila belum di-bake, aplikasi mengambil rute dari OSRM saat dibuka (dan menyimpannya di localStorage). Kalau OSRM tidak bisa dihubungi, garis lurus antar-halte dipakai sebagai cadangan.
- Router secara default hanya melewati halte pertama dan terakhir. Tambahkan nama halte ke `via: ['Nama Halte']` pada rute untuk memaksa garis lewat jalan tertentu.

**Catatan lisensi untuk produksi komersial**: layanan basemap Esri, AWS Terrain Tiles dan server demo OSRM publik ditujukan untuk pemakaian ringan/non-komersial. Untuk produksi, gunakan akun ArcGIS Location Platform (ada kuota gratis) atau penyedia tile lain (MapTiler, Mapbox), dan server OSRM sendiri via `VITE_OSRM_URL`. Atribusi peta tetap ditampilkan di pojok kanan bawah peta.

## Struktur

```
├── index.html
├── public/favicon.svg
├── scripts/fetch-routes.mjs      bake geometri rute dari OSRM
├── src/
│   ├── main.jsx · App.jsx · App.css
│   ├── styles/global.css         token warna, radius, easing
│   ├── app/
│   │   ├── router.js             navigasi hash antar halaman
│   │   └── store.jsx             state operasional (insiden, work order, crew, toast)
│   ├── sim/
│   │   ├── engine.js             simulasi kendaraan real-time
│   │   ├── lines.js              geometri jalur, posisi halte, jari-jari tikungan
│   │   └── useSim.js             hook snapshot live (1 Hz)
│   ├── pages/                    Fleet, Routes, Analytics, Maintenance, Incidents, Crew
│   ├── data/
│   │   ├── fleet.js              armada, profil kecepatan per jenis kendaraan
│   │   ├── ops.js                insiden, work order, crew (contoh)
│   │   ├── analytics.js          data riwayat untuk Analytics (contoh)
│   │   ├── metrics.js            efisiensi, schedule offset, volume penumpang
│   │   └── network.js            jalur, halte, posisi awal peta
│   ├── hooks/                    useClock, useSize
│   ├── lib/geo.js                jarak, interpolasi sepanjang rute, bearing
│   ├── map/
│   │   ├── MapView.jsx           MapLibre, rute, halte, kendaraan bergerak
│   │   ├── MapMarker.jsx         marker HTML yang dirender React
│   │   ├── mapStyle.js           basemap relief / satelit / hybrid / dark + hillshade
│   │   ├── routing.js            ambil geometri rute (baked → cache → OSRM → lurus)
│   │   └── routes.generated.json
│   └── components/               TopBar, Rail, kartu kendaraan, grafik, panel Warning, Dock, ui/ (komponen dasar)
├── vercel.json · vite.config.js · .env.example · .gitignore · .nvmrc
```

## Desain

Gaya "ruang kontrol pelabuhan di malam hari": kaca gelap slate kebiruan, aksen **batu kapur** (`--stone`, warna tembok kota tua Kotor) untuk yang sedang dipilih dan tombol utama, dan warna sinyal hanya untuk status. Setiap jalur punya warna sendiri yang sama di peta dan di semua halaman (L1 batu kapur, L12 hijau laut, L14 biru periwinkle, L24 amber).

Halaman **Incident overview** sengaja dibuat paling dekat dengan shot referensinya: peta satelit 3D miring (terrain DEM) memenuhi layar sampai di bawah top bar, kartu kaca grafit dengan sudut besar, judul besar langsung di atas peta, kamera jalan yang menempel di samping zona insiden, dan timeline berbentuk pil dengan area masa depan berarsir. Tombol gunung di kontrol peta mengganti 3D/datar.

**Brand.** Logo ada di `src/components/TopBar.jsx` (`Logo`) dan `public/favicon.svg`: kotak batu kapur, jalan berliku berbentuk S (satu garis), titik kendaraan di ujungnya. Saat halaman dibuka jalannya tergambar sekali, dan saat logo di-hover kendaraannya "melaju" lagi.

- Font: **Plus Jakarta Sans** (teks) + **Space Grotesk** (angka dan judul).
- Live Map tiga kolom: daftar armada (kiri), peta (tengah), inspektur kendaraan terpilih + peringatan (kanan). Di layar < 1180 px inspektur melayang di atas peta; di ponsel semuanya bertumpuk.
- Semua token ada di `src/styles/global.css`; ubah di sana untuk mengganti warna, radius, atau font di seluruh aplikasi.

## Halaman

Navigasi memakai hash (`#fleet`, `#routes`, …), jadi bisa di-bookmark dan jalan di Vercel tanpa konfigurasi tambahan. `Alt+1`–`Alt+7` berpindah halaman.

| Halaman | Isi |
|---|---|
| **Live Map** | Peta relief, kendaraan bergerak, panel Warning (Dispatch), Schedule Offset, Live Passenger Volume, kontrol kecepatan simulasi (Live 1× / 4× / 16×) |
| **Fleet** | Semua 149 kendaraan: filter jenis & status, pencarian, kecepatan / halte berikutnya / ETA / muatan live, drawer detail (Show on map, Message, Service) |
| **Routes** | Empat jalur: diagram garis dengan posisi kendaraan live, kedatangan berikutnya per halte, headway, schedule offset |
| **Analytics** | Penumpang, ketepatan waktu, rata-rata keterlambatan, utilisasi; grafik per jam/hari, per jalur, distribusi delay, halte tersibuk, Copy CSV |
| **Maintenance** | Papan work order (Scheduled → In progress → Done), buat/ubah/hapus, kesehatan servis per kendaraan |
| **Incidents** | Dua mode. **Overview** (default): peta lokasi insiden dengan zona berdenyut, kartu kendaraan terlibat (wireframe bodi dengan area rusak, plat, GPS/LTE, potongan peta lokasi), dampak & jejak deselerasi, kamera jalan (simulasi), laporan insiden (penilaian kerusakan, telemetri, dashcam + arsip), tombol Acknowledge/Assign/Kirim derek/Resolve, dan timeline swim-lane yang bisa difilter & diklik. **Log**: daftar insiden, catatan timeline, Resolve/Reopen, laporkan insiden baru. Terhubung ke lonceng notifikasi dan panel peringatan |
| **Crew** | Jadwal shift (gantt dengan garis "sekarang"), status on duty/break/off, ganti kendaraan, kirim pesan |

Tombol di top bar juga aktif: status data feed (Wi-Fi), kanal suara dispatcher (headset), daftar alert (lonceng), dan menu akun (catatan serah-terima shift, daftar shortcut).

## Simulasi kendaraan

`src/sim/engine.js` menjalankan semua 115 kendaraan yang sedang beroperasi secara **real time (1×)**:

- Tiap jenis punya profil sendiri di `SPECS` (`src/data/fleet.js`): kecepatan jelajah (bus 42, e-bus 38, taksi 52, kereta 48, trem 30 km/j), akselerasi, pengereman, lama berhenti di halte, dan waktu istirahat di terminal.
- Kendaraan melambat di tikungan (kecepatan ≤ √(cengkeraman lateral × jari-jari tikungan)), jadi di jalan serpentin Kotor–Njeguši bus turun ke ±15–20 km/j.
- Bus, trem, dan kereta mengerem halus lalu berhenti di setiap halte; taksi hanya berhenti di ujung jalur. Di terminal kendaraan istirahat lalu berbalik arah.
- Muatan penumpang berubah setiap kali naik-turun di halte. Bus 4120 sengaja lebih lambat (sedang terlambat).
- Kontrol **Live 1× / 4× / 16×** di peta hanya mempercepat tayangan untuk demo.

## Menghubungkan data asli

Semua angka di `src/data/` adalah data contoh (orang dan kejadian fiktif). Posisi kendaraan berasal dari `sim` (`src/sim/engine.js`). Untuk GPS asli, ganti `sim.position(id)` dan snapshot `useSim()` dengan data dari feed Anda — halaman lain tidak perlu diubah karena semuanya membaca dari dua fungsi itu. Insiden, work order, dan crew disimpan di `src/app/store.jsx` (React context); ganti aksi di sana dengan panggilan API.
