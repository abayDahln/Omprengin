# PRODUCT REQUIREMENT DOCUMENT (PRD)

**Omprengin** – Sistem Pencatatan & Pemantauan Distribusi Ompreng MBG

* **Kompetisi:** Traspac Competition 2027 (Kategori Web/Mobile Apps)
* **Penulis / Pengembang:** Abby Dahlan Havizh
* **Versi Dokumen:** 2.1
* **Tanggal Penyusunan:** 27 November 2026 (revisi 1.1–2.1: 29 November–24 Desember 2026)
* **Tenggat Pengumpulan Lomba:** 30 Desember 2026

## 1. Ringkasan dan Latar Belakang Masalah

### 1.1 Ringkasan Produk

**Omprengin** adalah aplikasi *Progressive Web App* (PWA) *mobile-first* untuk mencatat pengambilan dan pengembalian wadah makanan (*ompreng*) program Makan Bergizi Gratis (MBG) di satu sekolah yang dilayani satu dapur penyedia. Aplikasi juga menampilkan menu harian, foto menu, kandungan gizi (energi, protein, karbohidrat, lemak, serat), status logistik, dan hitung mundur batas waktu layak konsumsi.

Fokus produk adalah **alur MBG harian**, bukan administrasi sekolah. Tidak ada pengelolaan tahun ajaran atau kenaikan kelas.

### 1.2 Latar Belakang Masalah

Distribusi ompreng di sekolah masih mengandalkan komunikasi lisan tanpa pencatatan terpusat. Akibatnya satu kelas dapat mengambil jatah ganda dan membuat kelas lain kekurangan porsi. Dapur juga perlu memastikan total porsi yang keluar tidak melebihi total yang diproduksi. Selain itu, siswa tidak memiliki akses informasi gizi dan batas waktu layak konsumsi, sementara dapur sulit memantau status pengambilan dan pengembalian ompreng.

### 1.3 Pendekatan Solusi

* **Akun siswa individual:** setiap siswa punya akun sendiri, tetapi distribusi tetap dicatat per kelas. Siapa pun siswa di kelas dapat menjadi perwakilan kelas.
* **Request dan approval:** siswa memindai QR staff, mengirim request jumlah, lalu staff pembuat QR menyetujui atau menolak.
* **QR per staff:** setiap Staff Sekolah punya QR sendiri; request masuk ke antrean staff yang membuat QR tersebut.
* **Jendela transaksi:** pengambilan dan pengembalian hanya terbuka saat status logistik MBG `sudah_sampai`; request yang tidak selesai otomatis kedaluwarsa.
* **Hard cap total MBG:** total porsi yang disetujui tidak boleh melebihi `total_produced` harian.
* **Fokus pada kondisi MBG:** menu, foto, gizi, batas jam aman, dan status logistik selalu terlihat.

## 2. Target Pengguna (*User Personas*)

| Peran Pengguna | Cakupan Akses | Kebutuhan Utama & Tugas |
| --- | --- | --- |
| **Admin Dapur** | 1 sekolah & 1 dapur | Mengisi menu, foto, gizi, batas jam aman, total MBG, dan status logistik. Tidak bisa meminta atau menerima MBG. |
| **Staff Sekolah** | Banyak akun staff | Mengelola kelas dan siswa (tanpa hapus), membuat QR sendiri, memindai QR (miliknya sendiri maupun staff lain) untuk dirinya, siswa, atau staff lain, menyetujui request untuk QR miliknya, dan melihat ringkasan rekap di beranda. Porsi staff tidak dibatasi per orang; batasnya adalah total produksi harian. Badge antrean request tampil real-time. |
| **Siswa** | 1 siswa, terhubung ke 1 kelas | Mengecek menu dan status MBG, meminta pengambilan/pengembalian untuk kelasnya, melihat status distribusi kelas, dan mengganti password sendiri. |

Siswa dalam satu kelas dapat bergantian menjadi perwakilan; tidak ada akun kelas bersama.

## 3. Ruang Lingkup MVP (*In-Scope & Out-of-Scope*)

| Wajib Dikerjakan (In-Scope MVP) | Tidak Dikerjakan (Out-of-Scope) & Alasannya |
| --- | --- |
| • Autentikasi JWT dengan peran `admin_dapur`, `staff_sekolah`, dan `siswa` • Registrasi publik khusus siswa dengan username dan memilih kelas yang sudah ada • Email opsional ditambahkan atau diubah lewat profil • Login dengan username atau email • Manajemen kelas (nama + kapasitas harian, tanpa hapus) • Manajemen siswa (buat/lihat/ubah, tanpa hapus) • Input menu harian, foto, gizi, total MBG, dan batas jam layak makan • Status logistik menu • Generate QR per staff • QR dapat dipakai beberapa penerima sampai kedaluwarsa • Jendela transaksi: pengambilan/pengembalian hanya saat status MBG `sudah_sampai` • Request pengambilan/pengembalian dengan persetujuan staff pembuat QR • Request otomatis kedaluwarsa bila QR lewat waktu atau MBG tidak lagi `sudah_sampai` • Badge antrean request real-time di navigasi • Hard cap total MBG harian • Porsi staff tidak dibatasi per orang (hanya oleh total produksi) • Pencatatan pengembalian • Rekap distribusi (Admin Dapur penuh; ringkasan di beranda Staff Sekolah) | • **Tahun ajaran, kenaikan kelas, dan riwayat enrollment:** bukan bagian alur MBG harian. • **Registrasi publik staff/admin:** akun staff/admin dibuat lewat seed/perintah lokal. • **API pengelolaan akun staff:** akun staff dibuat lewat seed/`user:create`. • **Hapus siswa/kelas:** tidak diperlukan pada MVP. • **Integrasi RFID/NFC:** membutuhkan perangkat tambahan; QR kamera browser lebih murah. • **Aplikasi native:** PWA responsif cukup. • **Chat/notifikasi push:** status langsung terlihat di dasbor. • **Multi-sekolah/multi-dapur:** MVP satu sekolah, satu dapur. |

## 4. Kebutuhan Fungsional (*Functional Requirements*)

### 4.1 Autentikasi & Akun

| ID | Fitur | Prioritas | Kriteria Penerimaan (*Acceptance Criteria*) |
| --- | --- | --- | --- |
| **FR-01** | Registrasi, Login & RBAC | P0 | Registrasi publik hanya membuat akun **Siswa**, wajib membuat `username` unik, wajib memilih `class_id` yang sudah ada, dan tidak meminta email; tidak ada registrasi publik untuk staff/admin. Staff/admin dibuat lewat `npm run db:seed` atau `npm run user:create`. Email opsional hanya dapat ditambahkan, diubah, atau dihapus sendiri lewat `PATCH /api/auth/me`. Admin Dapur, Staff Sekolah, dan Siswa login dengan `identifier` yang berisi username **atau** email + password, lalu menerima JWT. Endpoint menu hanya untuk Admin Dapur; endpoint kelas/siswa/QR/rekap hanya untuk Staff Sekolah; endpoint request tersedia untuk Siswa dan Staff. |
| **FR-02** | Manajemen Kelas | P0 | Staff Sekolah dapat membuat dan mengubah kelas (`name` unik, `student_capacity`). Tidak ada endpoint hapus kelas. Kapasitas tidak boleh diturunkan di bawah jumlah yang sudah diambil hari itu. |
| **FR-03** | Manajemen Siswa | P0 | Staff Sekolah dapat membuat, melihat, mencari, dan mengubah akun siswa (nama, username, password, kelas); email tidak diedit oleh staff karena hanya siswa sendiri yang dapat menambah atau mengubahnya lewat profil. Banyak siswa boleh berada di satu kelas. Tidak ada endpoint hapus siswa. Reset password mencabut token lama siswa. |

### 4.2 Menu, Nutrisi, Foto & Keamanan Pangan

| ID | Fitur | Prioritas | Kriteria Penerimaan (*Acceptance Criteria*) |
| --- | --- | --- | --- |
| **FR-04** | Input Menu & Batas Jam Aman | P0 | Admin Dapur mengisi tanggal, daftar menu, gizi (energi, protein, karbohidrat, lemak, serat), total MBG, batas jam layak makan, serta foto menu (JPEG/PNG/WebP maks. 5 MB; server mengompres ke WebP dan menghapus metadata). Total MBG tidak boleh diturunkan di bawah jumlah yang sudah diambil. |
| **FR-05** | Status Kelayakan Konsumsi | P0 | Aplikasi menampilkan hitung mundur menuju batas jam layak makan. Setelah lewat, indikator berubah merah menjadi **"Tidak Layak Dikonsumsi"**. |
| **FR-06** | Status Logistik MBG | P0 | Admin Dapur memperbarui status logistik: `belum_ada_aktivitas`, `sedang_dimasak`, `dalam_perjalanan`, `sudah_sampai`, `sudah_dikembalikan`. Status tampil bersama menu. |

### 4.3 Distribusi, QR, dan Persetujuan

| ID | Fitur | Prioritas | Kriteria Penerimaan (*Acceptance Criteria*) |
| --- | --- | --- | --- |
| **FR-07** | Generate QR per Staff | P0 | Staff Sekolah membuat QR harian. Setiap staff punya satu QR aktif per tanggal; membuat QR baru mengganti QR lama milik staff itu. QR staff lain tidak ikut kedaluwarsa. Token acak hanya ditampilkan sekali; database menyimpan hash SHA-256. Token bersifat agnostik jenis: pengirim memilih pengambilan atau pengembalian saat mengirim request. Satu QR dapat dipakai beberapa penerima selama belum kedaluwarsa; pembatasnya adalah satu penerima hanya boleh punya satu request `PENDING` per QR (unique index) dan masa berlaku token. Masa berlaku QR default 3 menit (`QR_SESSION_TTL_MINUTES`). |
| **FR-08** | Request Pengambilan/Pengembalian | P0 | Siswa memindai QR dan mengirim `quantity`. Staff dapat memindai QR (termasuk QR miliknya sendiri) dan mengirim request untuk dirinya, siswa, atau staff lain dengan `requester_id`. Request berstatus `PENDING` dan masuk ke antrean staff pembuat QR. Satu penerima hanya boleh punya satu request `PENDING` per QR. Request otomatis berubah menjadi `EXPIRED` (kedaluwarsa) bila QR session-nya lewat waktu atau status MBG tidak lagi `sudah_sampai`. |
| **FR-09** | Persetujuan oleh Pembuat QR | P0 | Hanya staff yang membuat QR yang dapat menyetujui/menolak request. Persetujuan hanya bisa dilakukan saat status logistik MBG `sudah_sampai`; di luar itu request ditolak sistem sebagai kedaluwarsa/ditutup. Penolakan menyimpan alasan. Persetujuan mencatat distribusi dan log audit. |
| **FR-10** | Batas Kapasitas Kelas & Staff | P0 | `student_capacity` menjadi batas maksimum ompreng kelas pada hari itu. Distribusi staff tidak dibatasi per orang; batasnya adalah `total_produced` harian (lihat FR-11). Pengambilan ditutup setelah pengembalian dimulai. |
| **FR-11** | Hard Cap Total MBG | P0 | Total pengambilan semua kelas + staff pada tanggal tersebut tidak boleh melebihi `total_produced`. Pengecekan dan penulisan berjalan dalam satu transaksi dengan lock pada baris menu dan distribusi sehingga persetujuan bersamaan tidak bisa melewati cap. |
| **FR-12** | Pengembalian | P0 | Request pengembalian tidak boleh melebihi jumlah yang sudah diambil. Status `sebagian_dikembalikan` sampai jumlahnya sama, lalu `dikembalikan`. Pengembalian hanya bisa saat status MBG `sudah_sampai`. |
| **FR-13** | Rekap Distribusi | P1 | Admin Dapur melihat rekap penuh total diambil, dikembalikan, dan belum kembali per kelas dan per staff, difilter per tanggal. Staff Sekolah melihat ringkasan rekap di beranda; halaman rekap penuh khusus staff tidak lagi menjadi bagian navigasi. |
| **FR-14** | Jendela Transaksi & Kedaluwarsa Request | P0 | Transaksi pengambilan/pengembalian hanya dibuka saat status logistik menu `sudah_sampai`. Generate QR, validasi QR, pembuatan request, dan persetujuan ditolak saat status lain. Saat status meninggalkan `sudah_sampai`, QR aktif dihentikan dan request `PENDING` pada tanggal itu menjadi `EXPIRED`. |
| **FR-15** | Badge Antrean Request Real-time | P1 | Navigasi Staff Sekolah (desktop dan mobile) menampilkan jumlah request `PENDING` hari ini. Angka diperbarui real-time lewat server-sent event ketika request dibuat, disetujui, ditolak, QR diganti/kedaluwarsa, atau status MBG berubah. Hanya badge yang diperbarui; daftar request tidak ikut dimuat ulang. |

## 5. Arsitektur Teknis & Struktur Database

### 5.1 Tech Stack & Lingkungan Pengembangan

* **Arsitektur Repositori:** Monorepo (`/frontend` dan `/backend`).
* **Frontend (`/frontend`):** React 19 + Vite 8, TypeScript, Tailwind CSS v4, React Router 7, `qrcode` (render QR) dan `@zxing/browser` (scan kamera), shadcn/ui + Radix. Badge antrean memakai EventSource/stream fetch (SSE).
* **Backend (`/backend`):** Node.js 24 + Express.js 5, Prisma ORM 7 (adapter `pg`), Zod, JWT HS256, `crypto.scrypt`, `helmet`, `express-rate-limit`, `sharp` + `multer` untuk foto menu, Swagger UI.
* **Database:** PostgreSQL.

### 5.2 Skema Database Inti

1. **`classes`**: `id` (PK), `name` (unik), `student_capacity`
2. **`users`**: `id` (PK), `name`, `username` (unik, login utama), `email` (unik, opsional, bisa dipakai login), `password_hash`, `token_version`, `role` (`admin_dapur`, `staff_sekolah`, `siswa`), `class_id` (FK, tidak unik; wajib untuk siswa, *null* untuk staff/admin), `created_at`
3. **`daily_menus`**: `id` (PK), `created_by` (FK), `date` (unik), `menu_items` (array teks), `total_produced`, `calories`, `protein`, `carbohydrates`, `fat`, `fiber`, `safe_until`, `image_url`, `logistics_status`, `deleted_at` (soft delete)
4. **`qr_sessions`**: `id` (PK), `generated_by` (FK staff), `date`, `qr_token` (hash SHA-256, unik), `used_at` (warisan data lama, tidak lagi dipakai), `expires_at`. Token bersifat agnostik jenis dan dapat dipakai beberapa penerima selama belum kedaluwarsa; pengambilan/pengembalian dipilih saat request dibuat.
5. **`distribution_requests`**: `id` (PK), `qr_session_id` (FK), `requester_id` (FK siswa/staff), `class_id` (FK, *null* untuk staff), `scanned_by_id` (FK), `quantity`, `status` (`menunggu`/`disetujui`/`ditolak`/`kedaluwarsa`), `reviewed_by_id` (FK), `reviewed_at`, `rejection_reason`, `created_at`, `updated_at`
6. **`distributions`**: `id` (PK), `class_id` (FK, *null* untuk staff), `user_id` (FK staff, *null* untuk kelas), `menu_id` (FK), `date`, `total_picked_up`, `total_returned`, `status` (`belum_diambil`, `sebagian`, `terpenuhi`, `sebagian_dikembalikan`, `dikembalikan`). Unik per `class_id` + `date` atau `user_id` + `date`; tepat satu pemilik.
7. **`distribution_logs`**: `id` (PK), `qr_session_id` (FK), `distribution_id` (FK), `user_id` (FK penerima), `request_id` (FK unik, *null* untuk data lama), `action_type` (`ambil`/`kembali`), `quantity` (> 0), `recorded_at`

### 5.3 API Contract Awal (REST API)

| Method | Endpoint | Fungsi | Akses |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Registrasi siswa dengan username dan `class_id` yang sudah ada | Public |
| `POST` | `/api/auth/login` | Login dengan username atau email & penerbitan JWT | Public |
| `GET` | `/api/auth/me` | Profil akun | Authenticated |
| `PATCH` | `/api/auth/me` | Tambah, ubah, atau hapus email sendiri | Authenticated |
| `POST` | `/api/auth/change-password` | Ganti password & cabut token lama | Authenticated |
| `POST` | `/api/auth/logout` | Cabut semua token akun | Authenticated |
| `GET` | `/api/classes` | Daftar kelas untuk form registrasi | Public |
| `POST` | `/api/classes` | Membuat kelas & kapasitas | Staff Sekolah |
| `PATCH` | `/api/classes/:id` | Mengubah nama/kapasitas kelas | Staff Sekolah |
| `GET` | `/api/students` | Daftar/cari siswa | Staff Sekolah |
| `GET` | `/api/students/:id` | Detail siswa | Staff Sekolah |
| `POST` | `/api/students` | Membuat akun siswa | Staff Sekolah |
| `PATCH` | `/api/students/:id` | Mengubah siswa/reset password | Staff Sekolah |
| `GET` | `/api/staff` | Daftar/cari akun Staff Sekolah (untuk scan staff lain) | Staff Sekolah |
| `GET` | `/api/menus/today` | Menu, foto, gizi, batas aman, status logistik | Public |
| `GET` | `/api/menus?date=YYYY-MM-DD` | Menu satu tanggal untuk editor | Admin Dapur |
| `POST` | `/api/menus` | Membuat/memperbarui menu | Admin Dapur |
| `POST` | `/api/menus/:id/image` | Upload/ganti foto menu | Admin Dapur |
| `DELETE` | `/api/menus/:id/image` | Menghapus foto menu | Admin Dapur |
| `DELETE` | `/api/menus/:id` | Soft delete menu (disembunyikan, tetap tersimpan untuk riwayat) | Admin Dapur |
| `PATCH` | `/api/menus/:id/logistics` | Memperbarui status logistik | Admin Dapur |
| `POST` | `/api/qr/generate` | Membuat token QR milik staff | Staff Sekolah |
| `POST` | `/api/qr/validate` | Validasi token QR sebelum request | Siswa/Staff |
| `POST` | `/api/distribution-requests` | Membuat request pengambilan/pengembalian | Siswa/Staff |
| `GET` | `/api/distribution-requests` | Antrean request untuk QR milik staff | Staff Sekolah |
| `GET` | `/api/distribution-requests/mine` | Request milik akun saat ini | Siswa/Staff |
| `GET` | `/api/distribution-requests/pending-count` | Jumlah request menunggu hari ini untuk badge | Staff Sekolah |
| `GET` | `/api/distribution-requests/pending-count/stream` | Stream SSE jumlah request menunggu (real-time) | Staff Sekolah |
| `POST` | `/api/distribution-requests/:id/approve` | Menyetujui request | Pembuat QR |
| `POST` | `/api/distribution-requests/:id/reject` | Menolak request + alasan | Pembuat QR |
| `GET` | `/api/distributions/my-class` | Status kapasitas & log kelas hari ini | Siswa |
| `GET` | `/api/distributions/recap` | Rekapitulasi distribusi | Staff Sekolah, Admin Dapur |

Kontrak lengkap tersedia di Swagger UI `/swagger` dan `backend/src/docs/openapi.yaml`.

## 6. Alur Pengguna (*User Flow*) Utama

1. **Persiapan Pagi (Admin Dapur):** login, mengisi menu, foto, gizi, total MBG, batas jam layak makan, dan status logistik.
2. **Pembukaan Sesi (Staff Sekolah):** setelah status MBG `sudah_sampai`, staff membuat **QR**. Setiap staff punya QR sendiri, dan satu QR dapat dipakai beberapa penerima sampai kedaluwarsa.
3. **Request (Siswa/Staff):** siswa memindai QR staff dan menginput jumlah. Staff juga dapat memindai QR (termasuk miliknya sendiri) untuk dirinya, siswa, atau staff lain.
4. **Persetujuan (Staff Pembuat QR):** request masuk ke antrean staff pembuat QR. Staff menyetujui atau menolak. Persetujuan mengecek jendela transaksi, kapasitas kelas (dan total produksi untuk porsi staff), dan hard cap total MBG. Request yang tidak ditinjau sebelum QR kedaluwarsa otomatis menjadi `EXPIRED`.
5. **Pengembalian:** setelah makan, staff membuat **QR** baru; alur request dan persetujuan sama, dan tetap hanya saat MBG `sudah_sampai`.
6. **Rekap:** Admin Dapur membuka rekap penuh per tanggal; Staff Sekolah melihat ringkasan rekap di beranda. Badge navigasi menampilkan request menunggu secara real-time.

## 7. Keamanan & Keandalan (Kebutuhan Non-Fungsional)

* **Autentikasi:** login menerima satu `identifier` berisi username atau email. Email opsional dikelola sendiri oleh pengguna lewat `PATCH /api/auth/me`, bukan saat registrasi dan bukan oleh staff. JWT HS256 berlaku sesuai `JWT_EXPIRES_IN` (default 30 hari); issuer, audience, dan algoritma diverifikasi. Data pengguna dan `token_version` dibaca ulang dari database pada setiap request. Ganti password atau logout menaikkan versi tersebut sehingga semua token lama langsung ditolak. Reset password siswa oleh staff juga mencabut token lama siswa.
* **Password:** di-hash dengan `scrypt` bawaan Node.js (thread pool), panjang 8–128 karakter, dan hash lama di-upgrade otomatis saat login berhasil.
* **Anti brute-force:** registrasi siswa dibatasi 300 akun per jam per IP; login dibatasi 10 percobaan gagal per 15 menit per kombinasi IP + username/email dan 50 percobaan gagal per 15 menit per IP; seluruh API memiliki batas umum 600 request per menit per bearer token (atau per IP untuk request anonim).
* **Peran:** hanya `admin_dapur`, `staff_sekolah`, dan `siswa`; registrasi publik hanya membuat akun `siswa` dengan kelas yang sudah ada, sedangkan akun staff/admin dibuat lewat seed/perintah lokal.
* **Token QR:** token acak, hanya ditampilkan sekali (hash SHA-256 disimpan), dan dapat dipakai beberapa penerima selama belum kedaluwarsa. Masa berlaku default 3 menit (`QR_SESSION_TTL_MINUTES`). Token agnostik jenis; pengambilan/pengembalian dipilih saat request. Pembuatan sesi memakai advisory lock PostgreSQL per staff + tanggal agar request bersamaan tidak meninggalkan dua sesi aktif untuk staff yang sama. Request yang tidak ditinjau sebelum QR kedaluwarsa menjadi `EXPIRED`.
* **Konsistensi data:** persetujuan berjalan dalam satu transaksi yang mengunci baris request, menu harian, dan distribusi (`SELECT ... FOR UPDATE`). Ini mencegah satu request disetujui dua kali, kapasitas terlampaui, atau total MBG harian terlewati saat persetujuan bersamaan.
* **Validasi:** seluruh input divalidasi dengan Zod; konfigurasi environment divalidasi saat server menyala.
* **Batasan MVP:** QR yang difoto dapat digunakan selama masa berlakunya. Dimitigasi oleh masa berlaku singkat dan log audit.

## 8. Riwayat Revisi

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 1.0 | 27 November 2026 | Dokumen awal. |
| 1.1 | 29 November 2026 | Status `sebagian_dikembalikan`, penutupan hari, akses rekap pengawas, peran guru/staf, status enrollment, hashing `scrypt`. |
| 1.2 | 29 November 2026 | Upload foto menu harian. |
| 1.3 | 5 Desember 2026 | Fokus ulang ke alur MBG: hapus tahun ajaran, enrollment, kenaikan kelas, registrasi publik, akun per siswa, dan distribusi pribadi guru/staf. Satu akun bersama per kelas; peran menjadi `admin`/`class`; pertahankan status logistik dan foto menu. |
| 1.4 | 5 Desember 2026 | Batas password 8–128, rehash otomatis, pencabutan token lewat `token_version` (ganti password/logout), rate limit login per IP, dan advisory lock untuk pembuatan QR. |
| 1.5 | 7 Desember 2026 | Peran `admin_dapur`/`staff_sekolah`/`siswa`, akun siswa individual, CRUD kelas/siswa tanpa hapus, QR per staff, request + persetujuan oleh pembuat QR, hard cap total MBG, makan staff 1 porsi, rekap/tutup hari untuk Staff Sekolah. |
| 1.6 | 7 Desember 2026 | Registrasi publik khusus siswa dengan memilih kelas yang sudah ada; rate limit registrasi per IP. |
| 1.7 | 7 Desember 2026 | Username menjadi identitas login utama; email opsional dan tetap bisa dipakai login; registrasi dan manajemen siswa diperbarui. |
| 1.8 | 7 Desember 2026 | Registrasi tidak lagi meminta email; email hanya ditambahkan atau diubah lewat endpoint profil sendiri. |
| 1.9 | 18 Desember 2026 | Hapus fitur tutup hari dan status selisih; hapus menu menjadi *soft delete* (data tetap tersimpan). |
| 2.0 | 20 Desember 2026 | Jendela transaksi MBG `sudah_sampai`, request otomatis `kedaluwarsa`, badge antrean real-time via SSE, QR agnostik jenis dengan TTL default 3 menit, rekap penuh Admin Dapur + ringkasan di beranda Staff, pembaruan kontrak API dan rate limit. |
| 2.1 | 24 Desember 2026 | QR tidak lagi sekali pakai: satu QR dapat dipakai beberapa penerima selama belum kedaluwarsa (pembatas: unique index satu request `PENDING` per QR + penerima). Kolom `used_at` tidak lagi dipakai. Batas porsi staff 1 dihapus: porsi staff sekarang dibatasi `total_produced` harian. Staff boleh memakai QR miliknya sendiri dan mengajukan porsi untuk dirinya. Penyelarasan FR-07, FR-08, FR-10, skema `qr_sessions`/`distributions`, dan alur pengguna. |
