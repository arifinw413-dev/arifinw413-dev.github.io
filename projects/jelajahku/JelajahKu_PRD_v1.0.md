# PRD — JelajahKu Travel Website v1.0

## 1. Project Overview

**Nama:** JelajahKu  
**Jenis:** Travel & Booking Website  
**Platform:** Web Responsive  
**Target:** Desktop & Mobile  
**Status:** MVP / Learning Project

### Tujuan

Membangun website travel sederhana yang memungkinkan pengguna:
- mencari penerbangan
- mencari hotel
- melihat paket tour
- melihat aktivitas wisata
- melihat detail produk
- melakukan simulasi booking

Versi MVP menggunakan **dummy data** dan belum membutuhkan database maupun API eksternal.

---

## 2. Referensi

Referensi pola dan pengalaman pengguna:
- Traveloka
- tiket.com
- Golden Rama

Website tidak menyalin desain, aset, logo, atau konten dari referensi. Referensi hanya digunakan untuk mempelajari pola navigasi, pencarian, card produk, detail produk, dan alur booking.

---

## 3. Target User

### Primary User

Wisatawan yang ingin:
- mencari destinasi
- membandingkan pilihan perjalanan
- melihat harga
- melihat paket tour
- melakukan simulasi pemesanan

### User Profile

Pengguna berusia sekitar 20–45 tahun yang ingin merencanakan perjalanan domestik maupun internasional melalui satu website dengan alur yang sederhana.

---

## 4. Scope MVP

Versi pertama hanya memiliki 4 kategori utama:

1. Pesawat
2. Hotel
3. Tour
4. Aktivitas

### Tidak termasuk dalam MVP

- Kereta
- Bus
- Rental mobil
- Airport transfer
- Visa
- Travel insurance
- Payment gateway
- Login/Register
- Loyalty program
- Live chat
- Real-time flight API
- Real-time hotel API
- Database
- Backend

Tujuannya adalah menjaga project tetap ringan untuk proses vibe coding dan pembelajaran.

---

# 5. Navigation

## Desktop Header

- Logo / nama: JelajahKu
- Pesawat
- Hotel
- Tour
- Aktivitas
- Login

## Mobile Header

Navigation berubah menjadi menu/hamburger.

---

# 6. Homepage

Route:

`/`

### Hero Section

Headline:

> Jelajahi Dunia, Ciptakan Cerita

Subheadline:

> Temukan penerbangan, hotel, tour, dan aktivitas untuk perjalananmu.

### Search Tabs

- Pesawat
- Hotel
- Tour
- Aktivitas

Tab aktif menentukan form pencarian yang ditampilkan.

---

# 7. Flight Search

### Form

Field:
- Tipe perjalanan: Sekali Jalan / Pulang Pergi
- Dari
- Ke
- Tanggal
- Jumlah penumpang

CTA:

`Cari Penerbangan`

### Validation

- Kota asal wajib diisi
- Kota tujuan wajib diisi
- Tanggal wajib diisi
- Jumlah penumpang minimal 1

Jika valid, user diarahkan ke:

`/flights`

---

# 8. Flight Result

Route:

`/flights`

Header:

`Penerbangan Jakarta → Bali`

### Flight Card

Setiap card menampilkan:
- Maskapai
- Logo/image sederhana
- Waktu keberangkatan
- Waktu kedatangan
- Kode bandara
- Durasi
- Harga
- Tombol Pesan

### Dummy Data

Gunakan sekitar 3–6 penerbangan.

Contoh:

```javascript
[
  {
    id: 1,
    airline: "Garuda Indonesia",
    from: "CGK",
    to: "DPS",
    departure: "08:00",
    arrival: "10:50",
    duration: "2j 50m",
    price: 1250000
  }
]
```

### Filter

- Harga
- Maskapai
- Waktu keberangkatan

### Sorting

- Harga terendah
- Harga tertinggi
- Keberangkatan terawal

---

# 9. Hotel Search

### Form

Field:
- Destinasi
- Check-in
- Check-out
- Jumlah tamu

CTA:

`Cari Hotel`

---

# 10. Hotel Result

Route:

`/hotels`

### Hotel Card

Menampilkan:
- Foto
- Nama hotel
- Rating
- Lokasi
- Harga per malam
- Tombol Lihat Detail

### Dummy Data

Gunakan sekitar 4–6 hotel.

### Filter

- Harga
- Rating
- Lokasi

### Sorting

- Harga terendah
- Rating tertinggi

---

# 11. Hotel Detail

Route:

`/hotels/:id`

### Isi Halaman

- Foto utama
- Nama hotel
- Rating
- Lokasi
- Harga per malam
- Fasilitas
- Deskripsi
- Tombol Pesan Sekarang

### Contoh Fasilitas

- WiFi
- Kolam Renang
- Sarapan
- Parkir

---

# 12. Tour

Route:

`/tours`

Tour menjadi salah satu fitur utama JelajahKu.

### Filter Kategori

- Semua
- Indonesia
- Asia

### Dummy Tour

Batasi sekitar 4 paket:

1. Explore Bali
2. Explore Yogyakarta
3. Tokyo Adventure
4. Bangkok Experience

### Tour Card

Menampilkan:
- Foto
- Nama tour
- Durasi
- Destinasi
- Harga per orang
- Tombol Lihat Detail

---

# 13. Tour Detail

Route:

`/tours/:id`

### Isi

- Foto utama
- Nama tour
- Rating
- Durasi
- Harga per orang
- Destinasi
- Itinerary
- Termasuk
- Tidak termasuk
- Tombol Pesan Sekarang

### Contoh

**Explore Bali**

Durasi:
`3 Hari 2 Malam`

Destinasi:
- Kuta
- Ubud
- Uluwatu

Itinerary:

**Hari 1**  
Arrival → Kuta → Sunset

**Hari 2**  
Ubud → Tegallalang → Monkey Forest

**Hari 3**  
Uluwatu → Airport

Termasuk:
- Transportasi
- Hotel
- Tour Guide

Tidak termasuk:
- Tiket pesawat
- Pengeluaran pribadi

---

# 14. Aktivitas

Route:

`/activities`

### Dummy Data

Batasi sekitar 4 aktivitas:

1. Waterbom Bali
2. Bali Zoo
3. ATV Bali
4. Borobudur

### Activity Card

Menampilkan:
- Foto
- Nama aktivitas
- Lokasi
- Rating
- Harga
- Tombol Lihat Detail

---

# 15. Activity Detail

Route:

`/activities/:id`

### Isi

- Foto utama
- Nama aktivitas
- Rating
- Lokasi
- Harga
- Deskripsi
- Jam operasional
- Tombol Pesan Sekarang

Contoh:

**Waterbom Bali**

Lokasi:
`Bali`

Jam operasional:
`09:00 – 18:00`

---

# 16. Booking Flow

Semua jenis produk menggunakan konsep booking yang sederhana.

Flow:

```text
Product Detail
      ↓
Pesan Sekarang
      ↓
Booking Form
      ↓
Review Booking
      ↓
Booking Success
```

---

# 17. Booking Form

Route:

`/booking`

### Data Pemesan

- Nama lengkap
- Email
- Nomor HP
- Jumlah orang

### Booking Summary

Menampilkan:
- Nama produk
- Harga satuan
- Jumlah
- Total harga

Contoh:

```text
Explore Bali
Rp2.499.000 x 2 orang

Total:
Rp4.998.000
```

CTA:

`Lanjutkan`

---

# 18. Booking Validation

Form tidak dapat dilanjutkan apabila:

- Nama kosong
- Email kosong
- Email tidak valid
- Nomor HP kosong
- Jumlah orang kurang dari 1

Contoh error:

```text
⚠️ Nama lengkap wajib diisi
```

---

# 19. Booking Success

Route:

`/success`

### Tampilan

```text
🎉

Booking Berhasil!

Booking ID:
JLK-20260919-001

Explore Bali
2 Orang

Total:
Rp4.998.000

Status:
Menunggu Pembayaran

[Kembali ke Beranda]
```

Booking hanya simulasi.

Belum ada transaksi atau pembayaran sungguhan.

---

# 20. Promo Section

Homepage memiliki section:

`Promo & Penawaran`

Batasi 3 promo.

Contoh:

1. Liburan ke Bali — Diskon hingga 20%
2. Explore Yogyakarta — Mulai Rp1.899.000
3. Thailand Getaway — Mulai Rp4.999.000

Promo bersifat dummy dan belum memiliki sistem voucher.

---

# 21. Popular Destination

Homepage menampilkan sekitar 6 destinasi:

- Bali
- Yogyakarta
- Lombok
- Bandung
- Jakarta
- Tokyo

Destinasi dapat diklik untuk membantu menemukan produk yang relevan.

Tidak perlu membuat halaman destination khusus pada MVP.

---

# 22. Dummy Data Limit

Untuk menjaga project ringan:

| Data | Jumlah |
|---|---:|
| Destinasi | 6 |
| Flight | 6 |
| Hotel | 6 |
| Tour | 4 |
| Activity | 4 |
| Promo | 3 |

Total sekitar 29 data dummy.

Semua data disimpan terpisah dari komponen UI.

---

# 23. Data Structure

Struktur awal:

```text
src/
├── components/
├── pages/
├── data/
│   ├── flights.js
│   ├── hotels.js
│   ├── tours.js
│   ├── activities.js
│   ├── destinations.js
│   └── promos.js
├── App.jsx
└── main.jsx
```

---

# 24. Design Direction

## Style

Website harus terasa:
- modern
- clean
- profesional
- ringan
- mudah digunakan
- travel-oriented
- responsive

### UI Pattern

- Banyak whitespace
- Card dengan border-radius
- Foto produk yang menonjol
- CTA yang jelas
- Typography mudah dibaca
- Search widget sebagai elemen utama homepage

### Warna

Gunakan palet sederhana:
- Primary: Blue
- Background: White / Light Gray
- Text: Dark Navy / Dark Gray
- Accent: Orange / Yellow

Jangan menggunakan terlalu banyak warna.

---

# 25. Responsive Design

## Desktop

- Header horizontal
- Hero besar
- Search widget horizontal jika memungkinkan
- Product grid hingga 4 card per row

## Tablet

- Product grid 2 card per row
- Search form dapat dibuat 2 kolom

## Mobile

- Navigation hamburger
- Product 1 card per row
- Form ditumpuk secara vertikal
- CTA mudah ditekan
- Image tetap proporsional

---

# 26. Technical Requirements

Tahap MVP menggunakan:

- React
- JavaScript
- CSS
- React Router

Axios hanya digunakan jika nantinya memang diperlukan.

### Belum menggunakan

- Express
- MySQL
- PostgreSQL
- MongoDB
- Cloudflare R2
- Payment API
- Flight API
- Hotel API
- Backend
- Authentication

---

# 27. Component Structure

Gunakan reusable components.

```text
src/
├── components/
│   ├── Navbar
│   ├── Footer
│   ├── SearchBox
│   ├── SearchTabs
│   ├── ProductCard
│   ├── FlightCard
│   ├── HotelCard
│   ├── TourCard
│   ├── ActivityCard
│   ├── PromoCard
│   ├── DestinationCard
│   └── BookingSummary
```

Pages:

```text
src/
└── pages/
    ├── Home
    ├── Flights
    ├── Hotels
    ├── HotelDetail
    ├── Tours
    ├── TourDetail
    ├── Activities
    ├── ActivityDetail
    ├── Booking
    └── BookingSuccess
```

---

# 28. Routing

Minimum route:

```text
/
 /flights
 /hotels
 /hotels/:id
 /tours
 /tours/:id
 /activities
 /activities/:id
 /booking
 /success
```

---

# 29. State Management

MVP tidak menggunakan Redux atau Zustand.

Gunakan React:

```javascript
useState()
```

dan jika diperlukan:

```javascript
useContext()
```

Tujuannya agar konsep state React dapat dipelajari terlebih dahulu.

---

# 30. Loading, Empty & Error State

Walaupun data masih dummy, aplikasi harus memiliki state dasar:

```text
loading
success
empty
error
```

Contoh empty state:

```text
😔

Penerbangan tidak ditemukan.

Coba ubah tanggal atau tujuan perjalanan.
```

Contoh loading:

```text
Mencari penerbangan...
```

---

# 31. User Flow

## Flight

```text
Home
 ↓
Pilih Pesawat
 ↓
Isi Search
 ↓
Cari Penerbangan
 ↓
Flight Result
 ↓
Pilih Flight
 ↓
Booking
 ↓
Booking Success
```

## Hotel

```text
Home
 ↓
Pilih Hotel
 ↓
Search
 ↓
Hotel Result
 ↓
Hotel Detail
 ↓
Booking
 ↓
Booking Success
```

## Tour

```text
Home
 ↓
Pilih Tour
 ↓
Tour List
 ↓
Tour Detail
 ↓
Booking
 ↓
Booking Success
```

## Activity

```text
Home
 ↓
Pilih Aktivitas
 ↓
Activity List
 ↓
Activity Detail
 ↓
Booking
 ↓
Booking Success
```

---

# 32. Future Development

Setelah MVP selesai dan stabil:

```text
MVP
 ↓
Backend
 ↓
Database
 ↓
Admin Dashboard
 ↓
Authentication
 ↓
Booking Management
 ↓
Payment
 ↓
External API
```

### Admin Dashboard Future

Admin dapat:
- tambah tour
- edit tour
- hapus tour
- tambah hotel
- edit hotel
- hapus hotel
- tambah flight
- edit flight
- hapus flight
- tambah activity
- edit activity
- kelola promo
- melihat booking

Arsitektur target:

```text
CUSTOMER WEBSITE
       │
       ↓
      API
       │
 ┌─────┴─────┐
 ↓           ↓
DATABASE   ADMIN WEBSITE
             │
             ↓
        MANAGE DATA
```

---

# 33. MVP Success Criteria

MVP dianggap berhasil apabila user dapat menyelesaikan alur:

```text
Homepage
   ↓
Pilih kategori
   ↓
Search / pilih produk
   ↓
Lihat hasil
   ↓
Buka detail
   ↓
Pesan
   ↓
Isi data
   ↓
Review
   ↓
Booking Success
```

Tidak perlu menambahkan fitur baru sebelum alur utama tersebut berjalan dengan baik.

---

# 34. Development Strategy

Project dikerjakan bertahap:

```text
STEP 1
PRD
 ↓
STEP 2
Review PRD dengan Claude
 ↓
STEP 3
Revisi PRD
 ↓
STEP 4
Generate UI/UX di Google Stitch
 ↓
STEP 5
Review UI
 ↓
STEP 6
Coding dengan Antigravity
 ↓
STEP 7
Testing
 ↓
STEP 8
Review kode & pembelajaran
```

### Prinsip Vibe Coding

Jangan meminta AI membuat seluruh project sekaligus.

Coding dilakukan per bagian:

1. Setup project
2. Navbar
3. Homepage
4. Search component
5. Flight
6. Hotel
7. Tour
8. Activity
9. Detail page
10. Booking
11. Validation
12. Responsive
13. Testing

Setiap bagian harus diuji sebelum melanjutkan ke bagian berikutnya.

---

# 35. Out of Scope Reminder

Untuk menjaga MVP tetap ringan, jangan menambahkan fitur berikut tanpa revisi PRD:

- Login
- Register
- Payment
- Chat
- Notification
- Database
- Backend
- Admin
- Real-time API
- Map
- Review system
- Wishlist
- Coupon system
- Multi-language
- Multi-currency

Fitur-fitur tersebut dapat masuk ke versi berikutnya setelah MVP selesai.
