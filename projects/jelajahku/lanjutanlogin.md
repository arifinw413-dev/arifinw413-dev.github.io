Saya sedang melanjutkan project website travel bernama "JelajahKu".

Project ini sudah memiliki UI utama yang sudah selesai dan saya SUDAH PUAS dengan hasil desainnya.

Sekarang saya ingin menambahkan fitur LOGIN.

PENTING:
Jangan redesign atau mengubah UI yang sudah ada.
Jangan mengubah layout homepage, navbar, search widget, promo card, flight, hotel, tour, activity, booking, atau halaman lain yang sudah selesai.

Fokus hanya menambahkan fitur Login dengan perubahan seminimal mungkin.

==================================================
TECHNOLOGY
==================================================

Project menggunakan:

- React
- JavaScript
- React Router
- CSS
- Functional Components
- useState jika diperlukan

Untuk tahap ini:

TIDAK perlu:
- Backend
- Express
- Node API
- Database
- MySQL
- Firebase
- Supabase
- JWT
- OAuth
- Google Login
- Authentication service eksternal

Login untuk tahap ini hanya berupa frontend simulation/mock login.

==================================================
TUJUAN
==================================================

Saat ini tombol:

"Masuk / Login"

di Navbar belum memiliki fungsi.

Saya ingin tombol tersebut dapat diklik dan mengarahkan user ke:

/login

Kemudian user dapat mengisi:

- Email
- Password

dan menekan tombol:

"Masuk"

==================================================
LOGIN PAGE
==================================================

Buat halaman:

/login

Desain harus tetap mengikuti design system JelajahKu yang sudah ada.

Gunakan style yang konsisten dengan:

- Navbar
- typography
- border radius
- button
- spacing
- warna
- card
- shadow

Jangan membuat desain yang terlihat seperti aplikasi berbeda.

Login page harus sederhana, modern, clean, dan travel website friendly.

Struktur kira-kira:

--------------------------------------------------

              Masuk ke JelajahKu

       Login untuk melanjutkan perjalananmu

Email
[ Masukkan email ]

Password
[ Masukkan password ]

[ Masuk ]

Belum punya akun?
Daftar

--------------------------------------------------

Tidak perlu membuat halaman Register yang sebenarnya dulu.

Untuk tulisan "Daftar", boleh dibuat sebagai link/button nonaktif atau placeholder.

==================================================
FORM
==================================================

Buat state:

email
password

Contoh:

const [email, setEmail] = useState("");
const [password, setPassword] = useState("");

Input email:

- type="email"
- required
- placeholder yang sesuai
- controlled input

Input password:

- type="password"
- required
- controlled input

==================================================
VALIDATION
==================================================

Tambahkan validasi frontend sederhana.

Jika email kosong:

"Tolong masukkan email."

Jika format email tidak valid:

"Format email tidak valid."

Jika password kosong:

"Tolong masukkan password."

Jika password kurang dari 6 karakter:

"Password minimal 6 karakter."

Error harus tampil dekat dengan field terkait.

Jangan menggunakan library validation tambahan.

==================================================
MOCK LOGIN
==================================================

Karena belum ada backend/database, gunakan mock login.

Gunakan akun demo:

Email:
demo@jelajahku.com

Password:
123456

Jika email dan password benar:

anggap login berhasil.

Jika salah:

tampilkan:

"Email atau password salah."

Jangan menyimpan password secara permanen atau membuat sistem authentication sungguhan.

==================================================
SETELAH LOGIN
==================================================

Jika login berhasil:

- simpan status login sementara menggunakan localStorage
- contoh key:

jelajahku_is_logged_in

value:

true

Kemudian redirect user kembali ke homepage:

/

Gunakan React Router.

==================================================
NAVBAR SETELAH LOGIN
==================================================

Ini penting.

Sebelum login:

Navbar menampilkan:

"Masuk / Login"

Setelah login:

Navbar tidak lagi menampilkan:

"Masuk / Login"

Tetapi ubah menjadi misalnya:

"👤 Akun"

atau:

"Hi, User"

dan tombol:

"Logout"

Gunakan desain yang konsisten dengan Navbar saat ini.

Ketika Logout diklik:

- hapus localStorage login state
- kembali ke kondisi sebelum login
- tombol Navbar kembali menjadi "Masuk / Login"

==================================================
PROTECTED BEHAVIOR
==================================================

Untuk tahap ini jangan membuat protected route yang kompleks.

Namun jika user sudah login dan membuka:

/login

redirect kembali ke:

/

Jika belum login:

/login

tetap bisa dibuka.

==================================================
FILE STRUCTURE
==================================================

Sebelum membuat kode:

1. Periksa struktur project yang sekarang.
2. Cari file Navbar yang sudah digunakan.
3. Cari konfigurasi React Router.
4. Cari global CSS/design tokens.
5. Cari pattern component yang sudah digunakan.

Gunakan struktur project yang SUDAH ADA.

Jangan membuat struktur folder baru jika tidak diperlukan.

Kemungkinan struktur yang boleh digunakan jika sesuai dengan project:

src/
├── components/
│   └── Navbar.jsx
│
├── pages/
│   └── Login.jsx
│
├── App.jsx
├── main.jsx
└── ...

Sesuaikan dengan struktur project aktual.

==================================================
IMPORTANT: JANGAN MERUSAK UI
==================================================

Ini adalah aturan paling penting.

Jangan:

- redesign Navbar
- mengganti warna utama website
- mengubah ukuran Navbar
- mengubah spacing Navbar
- mengubah search widget
- mengubah promo card
- mengubah homepage
- mengubah flight page
- mengubah hotel page
- mengubah tour page
- mengubah activity page
- mengubah booking page
- menghapus component yang sudah ada
- mengganti library yang sudah digunakan
- menambahkan dependency yang tidak diperlukan

Jika harus mengubah Navbar untuk membuat tombol Login berfungsi, lakukan perubahan MINIMAL.

==================================================
RESPONSIVE
==================================================

Login page harus responsive:

Desktop:
- login card berada di tengah
- ukuran card nyaman
- tidak terlalu lebar

Mobile:
- card mengikuti lebar layar
- padding menyesuaikan
- input dan button full width

Pastikan tidak menyebabkan horizontal scrolling.

==================================================
ACCESSIBILITY
==================================================

Gunakan:

<label htmlFor="email">
<label htmlFor="password">

Pastikan input memiliki:

- id
- name
- type
- placeholder

Button harus menggunakan:

<button type="submit">

Jangan menggunakan div sebagai button.

==================================================
ERROR / LOADING STATE
==================================================

Untuk saat ini tidak perlu API loading sungguhan.

Tetapi setelah tombol "Masuk" diklik, jangan membuat UX yang membingungkan.

Boleh menggunakan state sederhana:

isSubmitting

Jika diperlukan:

"Memproses..."

Namun jangan membuat artificial delay yang tidak perlu.

==================================================
IMPLEMENTATION STYLE
==================================================

Saya masih belajar React.

Karena itu:

- gunakan kode sederhana
- jangan overengineering
- jangan membuat abstraction yang tidak diperlukan
- jangan membuat custom hook hanya untuk login sederhana
- jangan menggunakan Redux/Zustand
- jangan menggunakan library authentication
- jangan membuat context authentication dulu kecuali memang sudah ada pattern tersebut di project

Gunakan React Router yang sudah ada.

==================================================
LEARNING MODE
==================================================

Saya ingin belajar dari implementasi ini.

Setelah selesai, jelaskan secara singkat:

1. File apa saja yang dibuat/diubah
2. Bagaimana Navbar mengarahkan ke /login
3. Bagaimana React menangani form email/password
4. Bagaimana validation bekerja
5. Bagaimana mock login bekerja
6. Bagaimana localStorage digunakan
7. Bagaimana Logout bekerja
8. Bagaimana React Router melakukan redirect

Jelaskan bagian penting dengan contoh kode kecil.

==================================================
WORKFLOW
==================================================

Jangan langsung mengubah seluruh project.

Lakukan dalam tahap:

STEP 1
Inspect project dan jelaskan:

- struktur folder
- file Navbar
- file routing
- file CSS/design system
- tempat terbaik untuk menambahkan Login

STEP 2
Implementasikan:

- /login
- Login UI
- form
- validation
- mock login

STEP 3
Integrasikan dengan Navbar:

- Login button
- logged-in state
- Logout

STEP 4
Test:

- buka /login
- email kosong
- email invalid
- password kosong
- password < 6
- credential salah
- credential benar
- redirect homepage
- refresh browser
- logout
- buka /login ketika sudah login

Setelah setiap tahap, jelaskan apa yang dilakukan.

Jangan langsung mengerjakan fitur lain.

==================================================
FINAL REQUIREMENT
==================================================

Sebelum menulis kode, INSPEKSI PROJECT YANG ADA TERLEBIH DAHULU.

Saya tidak ingin kamu membuat asumsi mengenai nama file.

Gunakan file dan struktur yang benar-benar ada di project.

Pertahankan UI JelajahKu yang sekarang.

Tujuan utama:

MENAMBAHKAN LOGIN TANPA MERUSAK UI YANG SUDAH SELESAI.

Mulai dari STEP 1 terlebih dahulu.
Jangan langsung implementasi seluruh fitur.