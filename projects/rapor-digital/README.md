# Rapor Digital SD

Aplikasi web pribadi untuk rapor SD (pengganti Excel Macro). Tahap 4: modul siswa. Tahap 5: input nilai manual. Tahap 6: pengolahan nilai dan deskripsi. Tahap 7: **foto daftar nilai (OCR / AI Vision)**.

## Status pengujian (jujur)

| Bagian | Status |
|---|---|
| Logika siswa, nilai, dan hasil (`src/lib/students`, `scores`, `results`): normalisasi, impor, rata-rata, pembulatan, deskripsi, peringkat | **Teruji**: `npm test` (150 tes, dibandingkan dengan nilai dan kalimat hasil Excel asli) dan `tsc` strict bersih |
| Halaman, formulir, server actions, login, middleware | Ditulis, **belum pernah dibangun atau dijalankan** (paket belum terpasang saat penulisan). Tidak ada kesalahan sintaks. |
| Skema database `supabase/migrations/0001_init.sql` | **Belum dijalankan** di PostgreSQL |

Jalankan langkah 1 sampai 6 di bawah dan laporkan error pertama yang muncul.

## Pemasangan

1. Buat proyek di Supabase. Di **Authentication → Providers → Email**, matikan **Allow new users to sign up**.
2. Jalankan berurutan di SQL Editor (atau `supabase db push`): `0001_init.sql`, `0002_results_manual.sql`, `0003_ocr_review.sql`, lalu **`0004_grants.sql`**. Yang terakhir wajib: sejak 2026 Supabase tidak lagi membuka tabel baru ke API secara otomatis, sehingga tanpa `0004` semua halaman gagal dengan galat `permission denied for table`.
3. Di **Authentication → Users**, buat satu pengguna (email + kata sandi). Kata sandi hanya Anda yang tahu; tidak pernah ditulis di kode.
4. Daftarkan pengguna itu sebagai admin (ganti email):
   ```sql
   insert into app_admins (user_id) select id from auth.users where email = 'email-anda@contoh.id';
   ```
5. Buat berkas `.env.local` (diawali titik) **di folder yang sama dengan `package.json`**: salin `.env.example`, ganti isinya dengan nilai asli dari **Project Settings → API** (Project URL, dan kunci *anon* atau *publishable*), tanpa tanda kutip. Lalu **hentikan server (Ctrl+C) dan jalankan ulang `npm run dev`**; Next.js hanya membaca berkas ini saat mulai. Di Windows, pastikan namanya bukan `.env.local.txt`.
6. `npm install` lalu `npm run dev`, buka `http://localhost:3000`.
7. Untuk mencoba memasukkan siswa ke kelas, buat dulu satu tahun pelajaran dan satu kelas (modul kelas menyusul):
   ```sql
   with y as (insert into academic_years (label) values ('2025-2026') returning id)
   insert into classes (academic_year_id, tingkat, rombel, nama_tampil, fase)
   select id, 2, 'A', '2 (dua)', 'A' from y;
   ```

## Impor siswa dari Excel

```
pip install openpyxl
python3 scripts/excel_to_students_csv.py "RAPORT PM SD kelas 2.xlsm" siswa.csv
```
Lalu buka **Siswa → Impor**, pilih `siswa.csv`, periksa pratinjau, dan konfirmasi. Tidak ada yang tersimpan sebelum konfirmasi.

Catatan data contoh Excel: 40 dari 41 siswa memakai NISN yang sama, sehingga hanya 2 yang lolos impor. Itu perilaku yang benar (NISN harus unik); data asli tidak akan bermasalah ini.

## Perintah

- `npm test` menjalankan uji logika (Node 22+, tanpa paket tambahan)
- `npm run typecheck` memeriksa tipe seluruh proyek (butuh `npm install`)

## Tahap 5: input nilai manual

Halaman **Nilai** (`/nilai`): pilih kelas, mata pelajaran, semester, lalu TP; isi nilai semua siswa untuk satu TP. Nilai tersimpan otomatis saat kolom ditinggalkan atau Enter ditekan. Kolom kanan menampilkan nilai akhir mapel (rata-rata semua TP yang terisi, dibulatkan 0,5 ke atas; keputusan K1 dan K5). Mengosongkan kolom menghapus nilai. Angka 0 dihitung sebagai nilai.

Aturan isian: angka 0 sampai 100, boleh koma atau titik, maksimal 2 desimal. Isian lain (huruf, 101, "8?") ditolak dengan pesan dan tidak disimpan.

### Data uji dari Excel
`supabase/seed_dev.sql` membuat tahun 2025-2026, semester 2 aktif, kelas 2A, 11 mata pelajaran aktif, dan 71 TP yang diambil dari sheet TP Excel Anda. Jalankan sekali setelah `0001_init.sql`.

### Cara uji manual (bandingkan dengan Excel)
1. Jalankan `seed_dev.sql`, impor siswa (lihat di atas), lalu masukkan beberapa siswa ke kelas 2A (menu Siswa, buka siswa, pilih kelas).
2. Buka Nilai, pilih Matematika. Isi TP 1 = 90 dan TP 2 = 80 untuk satu siswa. Nilai akhir harus **85**, sama dengan sheet MAT di Excel.
3. Pilih PJOK, isi dua TP bernilai 85 dan 80. Nilai akhir harus **83** (rata-rata 82,5, dibulatkan naik).
4. Ketik "8?" atau 101: harus ditolak. Kosongkan kolom: nilai terhapus dan nilai akhir kembali dihitung.
5. Muat ulang halaman: nilai harus tetap ada.

## Tahap 6: pengolahan nilai dan deskripsi

Hasil per mapel disimpan di `subject_results` dan dihitung ulang otomatis setiap nilai disimpan di halaman Nilai. Halaman **Rekap** menampilkan nilai akhir semua mapel per siswa, jumlah, dan peringkat; tombol **Hitung ulang semua** memperbaiki bila ada yang tertinggal. Mengetuk nama siswa membuka kalimat deskripsi tiap mapel.

Aturan (keputusan K1, K5, K6, K9):
- nilai akhir = rata-rata nilai TP yang terisi, dibulatkan 0,5 ke atas
- kalimat tinggi dari TP berurutan pertama bernilai tertinggi, kalimat rendah dari TP berurutan pertama bernilai terendah; keduanya selalu dibuat meski nilainya seragam
- frasa per mapel sama seperti Excel ("sangat menguasai dalam" atau "menunjukkan penguasaan dalam", dst.)
- Pendidikan Agama: nama mapel mengikuti agama siswa. Bila agama siswa berbeda dari agama guru, guru mengetik **topik** (mis. "Gereja", "Salib") di halaman detail siswa, dan kalimat dibangun dengan pola yang sama seperti Excel
- peringkat: nilai sama = peringkat sama (gaya RANK Excel); jumlah hanya dari mapel aktif

### Perbedaan yang disengaja dari Excel
Pada data contoh, 5 siswa PJOK punya nilai di kolom TP 5 dan 6 padahal PJOK hanya punya 4 TP. Excel tetap memasukkannya ke rata-rata dan, bila nilai itu tertinggi/terendah, mencetak "...dalam 0". Aplikasi hanya menyimpan nilai untuk TP yang ada, jadi nilai akhir siswa itu bisa berbeda dari Excel dan kalimatnya selalu utuh. Bila kelak mengimpor nilai lama dari Excel, nilai seperti ini perlu ditinjau manual.

### Cara uji manual
1. Isi nilai di halaman Nilai (lihat Tahap 5), lalu buka Rekap. Nilai akhir mapel dan jumlah harus muncul tanpa menekan tombol.
2. Buka detail siswa: kalimat harus berbunyi "Ananda NAMA sangat menguasai dalam <teks TP>" dengan TP bernilai tertinggi.
3. Ubah agama seorang siswa menjadi selain agama guru: di mapel Pendidikan Agama muncul kolom topik; isi, simpan, kalimat terbentuk.

## Tahap 7: foto daftar nilai (Qwen lokal melalui Ollama)

Di halaman **Nilai**, pilih mapel dan TP, tekan **Foto nilai**, ambil/pilih foto daftar (nama siswa dan **satu kolom nilai** untuk TP itu), lalu **Baca foto**. Hasilnya muncul sebagai tabel pemeriksaan. **Tidak ada nilai yang tersimpan sampai Anda memeriksa, mencentang pernyataan pemeriksaan, dan menekan Konfirmasi.**

Penyedia OCR: model **Qwen lokal melalui Ollama**. Foto dikirim dari server aplikasi ke layanan Ollama yang berjalan di komputer yang sama (default `http://127.0.0.1:11434`). Fitur ini tidak menggunakan API Key layanan AI cloud.

### Aturan pemeriksaan
- Baris yang ditandai **Cek** (nama kurang cocok, nilai tidak terbaca, ada tanda "?") tidak ikut tersimpan sebelum Anda mengubahnya atau menekan **Sudah benar**.
- Konfirmasi hanya aktif setelah semua baris beres dan pernyataan "Saya sudah memeriksa semua baris" dicentang.
- Satu siswa hanya boleh dipakai satu baris. Baris bisa **diabaikan**.
- Nilai lama yang akan ditimpa ditampilkan sebelum konfirmasi.
- Setelah konfirmasi atau dibuang, foto dihapus dari penyimpanan aplikasi. Hasil mapel dihitung ulang otomatis.

### Pemasangan Ollama
1. Pastikan Ollama berjalan di komputer server Next.js.
2. Pastikan model vision tersedia:
   ```
   ollama list
   ollama show qwen3.5:4b
   ```
   Kemampuan model harus mencakup `vision`.
3. Isi `.env.local`:
   ```
   OLLAMA_BASE_URL=http://127.0.0.1:11434
   OLLAMA_OCR_MODEL=qwen3.5:4b
   ```
4. Mulai ulang server Next.js (`Ctrl+C`, lalu `npm run dev`).

### Coba dulu tanpa aplikasi
```
node --env-file=.env.local --experimental-strip-types scripts/try_ocr.ts foto.jpg siswa.csv
```
Perintah ini membaca foto lewat Ollama lokal dan tidak menyimpan hasil ke database. Gunakan foto JPG/PNG/WEBP yang jelas dan lurus. Hasil tulisan tangan tetap perlu diperiksa manusia.

### Privasi dan batasan
- Foto diproses oleh Ollama di komputer yang dituju oleh `OLLAMA_BASE_URL`. Jika memakai `127.0.0.1`, foto tetap di komputer yang menjalankan aplikasi dan Ollama.
- Jika Next.js dan Ollama berada di komputer berbeda, alamat `OLLAMA_BASE_URL` harus menunjuk ke komputer Ollama dan jaringan harus mengizinkan koneksi.
- Jika aplikasi diakses dari HP, Next.js dan Ollama tetap harus dapat menjangkau Ollama dari sisi server. Jangan membuka port Ollama ke internet publik.
- Ollama lokal tidak memerlukan API Key cloud, tetapi membutuhkan RAM/VRAM dan waktu pemrosesan dari komputer.
- Satu foto = satu kolom nilai = satu TP. HEIC tidak didukung; gunakan JPG/PNG/WEBP.
- Tes otomatis tidak membuktikan mutu OCR tulisan tangan. Lakukan tes nyata dengan satu foto sebelum digunakan untuk data siswa sebenarnya.

## Pemecahan masalah

### Halaman kosong atau galat "permission denied for table ..." (kode 42501)
Penyebab paling umum pada proyek Supabase baru: **izin tabel belum diberikan.** Sejak 30 Mei 2026 (proyek baru) dan 30 Oktober 2026 (proyek lama), tabel baru di schema `public` tidak otomatis dapat diakses API. Jalankan **`supabase/migrations/0004_grants.sql`** di SQL Editor proyek yang sama, lalu muat ulang halaman. Berkas itu hanya memberi izin kepada pengguna yang login (`authenticated`), tidak kepada `anon`, dan aturan keamanan per baris (RLS) tetap berlaku. Tabel baru di migrasi masa depan harus diberi `GRANT` juga.

### "Belum ada kelas"
Buka **`/diagnosa`** (setelah login). Halaman itu menampilkan alamat proyek Supabase yang dipakai aplikasi, apakah akun Anda admin, jumlah data tiap tabel, dan penyebab yang paling mungkin. Lalu jalankan `supabase/cek_data.sql` di SQL Editor pada proyek yang **sama** dengan alamat itu dan bandingkan angkanya.

Penyebab yang umum: izin tabel belum diberikan (lihat di atas); seed dijalankan di proyek Supabase yang berbeda dari `NEXT_PUBLIC_SUPABASE_URL`; akun belum terdaftar di `app_admins` (data tampak kosong karena aturan keamanan); migrasi `0001` belum selesai saat seed dijalankan; atau cache skema belum dimuat ulang (`notify pgrst, 'reload schema';`).


## AI Assistant (chatbot untuk nilai)

Tombol bulat di pojok kanan bawah membuka panel percakapan. Contoh: *"Ubah nilai Aditya menjadi 85 pada TP 1"*, *"Tampilkan siswa yang nilainya di bawah 75"*, *"Berapa rata-rata nilai kelas?"*, *"Naikkan nilai semua siswa sebesar 5 poin pada TP 2"*. Asisten membaca halaman yang sedang dibuka (kelas, semester, mapel, TP dari alamat halaman).

### Cara kerjanya (dan mengapa aman)
AI (model Ollama lokal) hanya **menerjemahkan kalimat menjadi JSON**. AI tidak melihat data siswa dan tidak punya akses database. Semua yang menentukan dikerjakan kode server yang deterministik:

1. Keluaran AI divalidasi terhadap kalimat asli Anda: angka, nomor TP, dan nama siswa yang diklaim AI harus benar-benar ada di kalimat; "naikkan 5 poin" tidak bisa dibaca sebagai "ubah menjadi 5".
2. Siswa dicari dari daftar kelas aktif. Nama ganda atau mirip (mis. "Siti") dijawab dengan pertanyaan pilihan, tidak ditebak. Nama tidak ada = ditolak.
3. TP tidak disebut = ditanya (TP yang sedang dipilih jadi saran pertama).
4. Sistem menampilkan **pratinjau** (nama, nilai lama, nilai baru). **Tidak ada yang berubah** sampai Anda menekan *Terapkan Perubahan*.
5. Penerapan dilakukan fungsi database `apply_assistant_plan` secara atomik: memeriksa ulang admin, rentang 0 sampai 100, siswa sekelas, TP sesuai mapel/semester, dan bahwa nilai lama **masih sama** seperti di pratinjau. Gagal sebagian = tidak ada yang berubah. Berhasil = hasil mapel dihitung ulang seperti pada input manual.
6. Setiap perubahan dicatat di tabel audit yang **tidak bisa ditulis, diubah, atau dihapus** lewat aplikasi, termasuk oleh AI (lihat halaman *Audit* di header panel, `/audit-ai`).

Jawaban pertanyaan dihitung dari data (aturan nilai akhir sama dengan halaman Nilai), bukan ditulis AI, jadi tidak bisa mengarang data.

### Yang sengaja tidak didukung
Menghapus nilai, menambah siswa, dan mengubah **nilai akhir** mapel. Nilai akhir dihitung dari rata-rata semua TP, jadi asisten menjelaskan hal itu dan menawarkan mengubah nilai TP atau melihat nilai akhir saja.

### Pemasangan
1. Jalankan `supabase/migrations/0005_assistant.sql` di SQL Editor (setelah 0001 sampai 0004; berisi izin `GRANT` sendiri).
2. `ollama pull qwen3.5:4b` (atau model lain), lalu di `.env.local`:
   ```
   OLLAMA_ASSISTANT_MODEL=qwen3.5:4b
   OLLAMA_ASSISTANT_THINK=false
   OLLAMA_ASSISTANT_TIMEOUT_MS=120000
   ```
   (`OLLAMA_BASE_URL` dipakai bersama OCR; `OLLAMA_OCR_MODEL` tidak berubah.) Mulai ulang `npm run dev`.

### Keterbatasan yang jujur
- **Model 4B kecil.** Ia bisa salah menafsirkan kalimat. Pagar di atas membuat kesalahan itu berujung penolakan atau pertanyaan, bukan perubahan nilai yang salah, dan setiap perubahan tetap Anda lihat dulu. Kalimat yang berbelit sebaiknya dipecah.
- **Lambat pada komputer tanpa GPU**, terutama saat model pertama dimuat. Naikkan `OLLAMA_ASSISTANT_TIMEOUT_MS` bila perlu. Biarkan `OLLAMA_ASSISTANT_THINK=false` agar cepat; pada beberapa versi Ollama keluaran JSON model "berpikir" tidak konsisten, jadi keluaran selalu divalidasi dan diulang sekali bila rusak.
- Tiap pertanyaan berdiri sendiri (AI tidak mengingat percakapan sebelumnya); pertanyaan lanjutan ditangani lewat tombol pilihan atau dengan mengetik "TP 3" saat ditanya.

### Menguji
- `npm test`: logika AI Assistant (validasi, pencarian siswa, pratinjau, alur lengkap dengan AI dan database palsu, jembatan Ollama, aturan SQL, pemisahan dari OCR).
- **Uji pada database sungguhan** (membuktikan nilai benar-benar tersimpan, audit tercatat, dan pengaman database bekerja):
  ```
  TEST_EMAIL=email-anda TEST_PASSWORD=kata-sandi node --env-file=.env.local --experimental-strip-types scripts/test_assistant_db.ts --yes
  ```
  Skrip mengubah satu nilai sementara lalu mengembalikannya; catatan audit ujinya tetap ada (sengaja permanen).
