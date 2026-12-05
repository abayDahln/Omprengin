# PRODUCT REQUIREMENT DOCUMENT (PRD)

**Omprengin** – Sistem Pencatatan & Pemantauan Distribusi Ompreng MBG

* **Kompetisi:** Traspac Competition 2027 (Kategori Web/Mobile Apps)

* **Penulis / Pengembang:** Abby Dahlan Havizh

* **Versi Dokumen:** 1.2

* **Tanggal Penyusunan:** 27 November 2026 (revisi 1.1 dan 1.2: 29 November 2026, lihat bagian 8)

* **Tenggat Pengumpulan Lomba:** 30 Desember 2026

## 1. Ringkasan dan Latar Belakang Masalah

### 1.1 Ringkasan Produk

**Omprengin** adalah aplikasi *Progressive Web App* (PWA) berbasis *mobile-first* yang dirancang untuk mencatat pengambilan dan pengembalian wadah makanan (*ompreng*) program Makan Bergizi Gratis (MBG) di satu sekolah yang dilayani satu dapur penyedia (*central kitchen*). Sistem ini mengombinasikan pencatatan mandiri oleh siswa dengan verifikasi pemindaian QR Code dinamis yang dihasilkan oleh Pengawas Sekolah, sekaligus menyajikan transparansi menu harian, kandungan nutrisi, informasi alergen, dan hitung mundur batas waktu kelayakan konsumsi makanan.

### 1.2 Latar Belakang Masalah

Di lingkungan sekolah penerima manfaat program MBG, proses distribusi ompreng di masing-masing kelas masih mengandalkan komunikasi lisan tanpa pencatatan terpusat. Berdasarkan kejadian nyata di lapangan, pernah terjadi miskomunikasi di mana seorang perwakilan kelas telah mengambil jatah ompreng untuk kelasnya, namun siswa lain dari kelas yang sama—karena tidak mengetahui bahwa jatah sudah diambil—kembali mengambil ompreng dari pos distribusi. Akibatnya, satu kelas mengambil jatah ganda dan menyebabkan kekurangan porsi bagi kelas lain.

Selain masalah distribusi, terdapat dua celah lain yang perlu diselesaikan:

1. **Kurangnya Transparansi Keamanan Pangan:** Siswa tidak memiliki akses informasi mengenai komposisi nutrisi, potensi alergen, maupun batas waktu maksimal makanan tersebut masih aman dan layak dikonsumsi sebelum basi.

2. **Kesulitan Pemantauan Dapur Penyedia:** Satu dapur penyedia (*central kitchen*) perlu memantau status penerimaan dan pengembalian ompreng secara *real-time* di sekolah.

### 1.3 Diferensiasi Utama & Pendekatan Solusi

* **Verifikasi Hibrida (Self-Report + QR Pengawas):** Siswa tidak perlu mengantre panjang untuk dipindai satu per satu oleh petugas; cukup memindai satu QR Code sesi harian yang ditampilkan Pengawas Sekolah di titik distribusi untuk membuka kunci formulir pencatatan kelasnya.

* **Siklus Tahun Ajaran Terpisah (`class_enrollments`):** Data akun siswa dipisahkan dari riwayat kelasnya, sehingga saat siswa naik kelas (misal dari kelas 10 ke 11), riwayat distribusi tahun ajaran sebelumnya tetap utuh dan akurat.

## 2. Target Pengguna (*User Personas*)

| Peran Pengguna | Cakupan Akses | Kebutuhan Utama & Tugas | 
| ----- | ----- | ----- | 
| **Siswa / Perwakilan Kelas** | 1 Sekolah & 1 Kelas Aktif | Mengecek menu harian, nutrisi, alergen, dan batas jam layak makan; memindai QR Code Pengawas untuk mencatat pengambilan (termasuk ambil bertahap, hingga kapasitas kelas) dan pengembalian ompreng kelasnya. | 
| **Guru / Staf (Penerima MBG)** | 1 Sekolah, tanpa kelas | Mengecek menu harian, nutrisi, alergen, dan batas jam layak makan; memindai QR Code Pengawas untuk mencatat pengambilan dan pengembalian **1 ompreng untuk dirinya sendiri**. Sama seperti siswa, hanya saja tidak terikat pada kelas. | 
| **Pengawas Sekolah** | 1 Sekolah | Menghasilkan (*generate*) QR Code harian terenkripsi untuk sesi **Pengambilan** dan sesi **Pengembalian** di lokasi distribusi sekolah; memantau status seluruh kelas di sekolahnya; serta mengelola perpindahan/kenaikan kelas siswa. | 
| **Admin Dapur / Petugas Gizi** | 1 Dapur & 1 Sekolah | Menginput menu harian, rincian nutrisi, peringatan alergen, dan batas jam layak makan; serta memantau rekapitulasi distribusi dan pengembalian ompreng di sekolah. | 

## 3. Ruang Lingkup MVP (*In-Scope & Out-of-Scope*)

| Wajib Dikerjakan (In-Scope MVP) | Tidak Dikerjakan (Out-of-Scope) & Alasannya | 
| ----- | ----- | 
| • Autentikasi JWT & RBAC (Siswa, Pengawas, Admin Dapur)  • Manajemen Tahun Ajaran (`class_enrollments`)  • Input menu harian, nutrisi, alergen, & batas jam layak makan  • Tampilan menu & hitung mundur (*countdown*) batas jam aman  • Generate QR sesi harian (Ambil & Kembali) oleh Pengawas  • Scan QR via kamera browser & pencatatan bertahap oleh Siswa  • Penguncian pengambilan otomatis saat kapasitas kelas terpenuhi  • Pencatatan pengembalian & deteksi selisih ompreng hilang  • Dasbor rekapitulasi Admin Dapur | • **Integrasi RFID/NFC Hardware:** Membutuhkan alat pembaca khusus yang mahal dan tidak merata di sekolah; diganti dengan QR Code lewat kamera browser HP.  • **Aplikasi Mobile Native (APK/iOS):** Web responsif (Vite + Tailwind) jauh lebih cepat diakses langsung lewat browser tanpa instalasi.  • **Sistem Chat Internal / Notifikasi Push:** Tidak esensial untuk skala distribusi harian; cukup mengandalkan pembaruan status langsung di dasbor.  • **Dukungan Multi-Sekolah dan Multi-Dapur:** MVP dibatasi pada 1 dapur penyedia dan 1 sekolah. | 

## 4. Kebutuhan Fungsional (*Functional Requirements*)

### 4.1 Autentikasi & Manajemen Akademik

| ID | Fitur | Prioritas | Kriteria Penerimaan (*Acceptance Criteria*) | 
| ----- | ----- | ----- | ----- | 
| **FR-01** | Registrasi & Login Multi-Role | P0 | Siswa, guru, dan staf dapat mendaftar sendiri (siswa wajib memilih kelas aktif; guru dan staf tidak memilih kelas) dan login. Akun `pengawas` dan `admin_dapur` hanya dibuat oleh pengelola sistem. Backend menerbitkan JWT Token; rute frontend dan endpoint API dilindungi sesuai peran (`siswa`, `guru`, `staff`, `pengawas`, `admin_dapur`). | 
| **FR-02** | Manajemen Kenaikan Kelas | P1 | Data kelas siswa tersimpan di tabel `class_enrollments` berdasarkan tahun ajaran. Pengawas sekolah dapat memperbarui kelas siswa saat pergantian tahun ajaran tanpa merusak riwayat distribusi lama. | 

### 4.2 Menu, Nutrisi & Keamanan Pangan

| ID | Fitur | Prioritas | Kriteria Penerimaan (*Acceptance Criteria*) | 
| ----- | ----- | ----- | ----- | 
| **FR-03** | Input Menu & Batas Jam Aman | P0 | Admin Dapur mengisi tanggal, nama menu, rincian gizi (kalori, protein, karbohidrat), info alergen, jam batas layak makan, serta **foto menu** (upload JPEG/PNG/WebP maks. 5 MB; server mengompresnya ke WebP dan menghapus metadata lokasi). Data langsung tampil di dasbor siswa pada tanggal terkait. | 
| **FR-04** | Status Kelayakan Konsumsi | P0 | Dasbor siswa menampilkan hitung mundur menuju batas jam layak makan. Jika waktu saat ini melewati batas jam tersebut, indikator otomatis berubah merah menjadi **"Tidak Layak Dikonsumsi"**. | 

### 4.3 Distribusi & Verifikasi QR Code

| ID | Fitur | Prioritas | Kriteria Penerimaan (*Acceptance Criteria*) | 
| ----- | ----- | ----- | ----- | 
| **FR-05** | Generate QR Sesi oleh Pengawas | P0 | Pengawas Sekolah dapat menampilkan 2 jenis QR Code harian unik untuk sekolah: **QR Pengambilan** dan **QR Pengembalian** (berisi token tanggal dan jenis sesi). | 
| **FR-06** | Batas Kapasitas Kelas | P0 | Sistem menggunakan `student_capacity` pada kelas sebagai batas maksimum ompreng yang dapat diambil untuk distribusi hari itu. Kehadiran siswa tidak dicatat. | 
| **FR-07** | Scan QR & Catat Pengambilan | P0 | Siswa memindai QR Pengambilan milik Pengawas sekolahnya. Jika valid, siswa menginput jumlah ompreng yang diambil (tidak boleh membuat total pengambilan kelas hari itu melebihi `student_capacity`). Mendukung pengambilan bertahap (dicicil oleh lebih dari satu siswa). Guru dan staf memindai QR yang sama dan mencatat **1 ompreng untuk dirinya sendiri** per hari, terpisah dari kuota kelas. | 
| **FR-08** | Penguncian Pengambilan Otomatis | P0 | Begitu total ompreng yang diambil mencapai `student_capacity` kelas, status distribusi menjadi **"Terpenuhi"** dan tombol ambil dinonaktifkan untuk seluruh anggota kelas. | 
| **FR-09** | Scan QR & Catat Pengembalian | P0 | Setelah jam makan selesai, siswa memindai QR Pengembalian dari Pengawas dan menginput jumlah wadah yang dikembalikan. Jumlah kembali tidak boleh melebihi jumlah ambil. Selama belum lengkap, status distribusi menjadi **"Sebagian Dikembalikan"**; jika sudah sama dengan jumlah ambil, status menjadi **"Dikembalikan"**. Pengawas menutup hari (*close day*) untuk menandai kelas yang masih kurang sebagai **"Selisih"**; pengembalian susulan yang melunasi tetap mengubah status menjadi "Dikembalikan". | 
| **FR-10** | Dasbor Monitoring Distribusi | P1 | Admin Dapur dan Pengawas Sekolah dapat melihat ringkasan progres pengambilan, pengembalian, dan jumlah ompreng yang belum kembali di sekolah berdasarkan tanggal. | 

## 5. Arsitektur Teknis & Struktur Database

### 5.1 Tech Stack & Lingkungan Pengembangan

* **Arsitektur Repositori:** Monorepo (1 repositori GitHub berisi folder `/frontend` dan `/backend` agar mudah diinstal dan diuji oleh juri).

* **Frontend (`/frontend`):** React.js + Vite, Tailwind CSS, React Router DOM, `qrcode.react` (generator QR), `html5-qrcode` (pemindai kamera).

* **Backend (`/backend`):** Node.js 24 + Express.js 5, Prisma ORM 7 (adapter `pg`), Zod (validasi input), JSON Web Token (JWT, HS256), `crypto.scrypt` bawaan Node (hashing password tanpa memblokir server), `helmet` (security headers), `express-rate-limit` (pembatasan percobaan login/registrasi), Swagger UI (dokumentasi API di `/api-docs`).

* **Database:** PostgreSQL (dijalankan secara lokal pada `127.0.0.1:5432`).

### 5.2 Skema Database Inti

1. **`classes`**: `id` (PK), `name`, `grade_level`, `academic_year` (misal: `"2026/2027"`), `student_capacity`

2. **`users`**: `id` (PK), `name`, `email` (unik), `password_hash`, `role` (`siswa`, `guru`, `staff`, `pengawas`, `admin_dapur`). Guru dan staf tidak memiliki baris `class_enrollments`., `created_at` (`timestamptz`)

3. **`class_enrollments`**: `id` (PK), `class_id` (FK), `user_id` (FK), `status` (`aktif`, `lulus`, `pindah`). Satu siswa hanya boleh memiliki satu enrollment `aktif` (dijamin *partial unique index* di database).

4. **`daily_menus`**: `id` (PK), `created_by` (FK, pembuat awal), `date` (unik), `menu_name`, `total_produced`, `calories`, `protein`, `carbohydrates`, `allergens` *(null)*, `safe_until` (`timestamptz`), `image_url` *(null; path foto hasil upload `/uploads/menus/...` atau URL eksternal)*, `logistics_status` (`belum_ada_aktivitas`, `sedang_dimasak`, `dalam_perjalanan`, `sudah_sampai`, `sudah_dikembalikan`)

5. **`qr_sessions`**: `id` (PK), `generated_by` (FK), `date`, `type` (`pengambilan`, `pengembalian`), `qr_token` (hanya hash SHA-256 yang disimpan), `expires_at` (`timestamptz`)

6. **`distributions`**: `id` (PK), `class_id` (FK, *null* untuk guru/staf), `user_id` (FK, *null* untuk distribusi kelas), `menu_id` (FK), `date`, `total_picked_up`, `total_returned`, `status` (`belum_diambil`, `sebagian`, `terpenuhi`, `sebagian_dikembalikan`, `dikembalikan`, `selisih`). Satu distribusi per kelas per hari (unik `class_id` + `date`) dan satu distribusi pribadi per guru/staf per hari (unik `user_id` + `date`, maksimal 1 ompreng). Constraint `CHECK` menjamin tepat satu pemilik (kelas *atau* pengguna) dan `0 <= total_returned <= total_picked_up`.

7. **`distribution_logs`**: `id` (PK), `qr_session_id` (FK), `distribution_id` (FK), `user_id` (FK, siswa pencatat), `action_type` (`ambil`, `kembali`), `quantity` (> 0), `recorded_at` (`timestamptz`)

### 5.3 API Contract Awal (REST API)

| Method | Endpoint | Fungsi | Akses Role | 
| ----- | ----- | ----- | ----- | 
| `POST` | `/api/auth/register` | Registrasi siswa (+ enrollment kelas aktif), guru, atau staf | Public | 
| `POST` | `/api/auth/login` | Autentikasi pengguna & penerbitan JWT Token | Public | 
| `GET` | `/api/menus/today` | Mengambil menu hari ini, nutrisi, & batas jam aman | Authenticated | 
| `POST` | `/api/menus` | Membuat/memperbarui menu harian | `admin_dapur` | 
| `POST` | `/api/qr/generate` | Membuat token QR sesi pengambilan/pengembalian | `pengawas` | 
| `GET` | `/api/distributions/my-class` | Melihat status kapasitas & log kelas siswa saat ini | `siswa` | 
| `GET` | `/api/distributions/mine` | Melihat status ompreng pribadi hari ini | `guru`, `staff` | 
| `POST` | `/api/distributions/claim` | Validasi token QR & mencatat pengambilan ompreng | `siswa`, `guru`, `staff` | 
| `POST` | `/api/distributions/return` | Validasi token QR & mencatat pengembalian ompreng | `siswa`, `guru`, `staff` | 
| `POST` | `/api/distributions/close-day` | Menutup hari & menandai kelas yang ompreng-nya belum kembali sebagai selisih | `pengawas` | 
| `GET` | `/api/admin/recap` | Rekapitulasi distribusi sekolah | `admin_dapur`, `pengawas` | 
| `GET` | `/api/auth/me` | Profil akun yang sedang login | Authenticated | 
| `GET` | `/api/classes` | Daftar kelas (untuk registrasi) | Public | 
| `POST` | `/api/classes` | Membuat kelas & kapasitasnya | `pengawas` | 
| `GET` | `/api/enrollments?class_id=` | Daftar siswa aktif di kelas | `pengawas` | 
| `POST` | `/api/enrollments/promote` | Memindahkan/menaikkan kelas siswa | `pengawas` | 
| `POST` | `/api/menus/:id/image` | Upload/ganti foto menu (`multipart/form-data`, field `image`) | `admin_dapur` | 
| `DELETE` | `/api/menus/:id/image` | Menghapus foto menu | `admin_dapur` | 
| `PATCH` | `/api/menus/:id/logistics` | Memperbarui status logistik menu | `admin_dapur`, `pengawas` | 

Kontrak lengkap (skema request/response) tersedia di Swagger UI `/api-docs` dan berkas `backend/src/docs/openapi.yaml`.

## 6. Alur Pengguna (*User Flow*) Utama

1. **Persiapan Pagi (Admin Dapur):** Admin Dapur login, menginput menu hari ini, informasi nutrisi, alergen, dan menetapkan batas jam layak makan (misal pukul `13.00 WIB`).

2. **Pembukaan Sesi (Pengawas Sekolah):** Menjelang jam istirahat, Pengawas Sekolah membuka aplikasi dan menekan tombol **Generate QR Pengambilan** di layar perangkatnya.

3. **Pengambilan Ompreng (Siswa):**

   * Perwakilan kelas membuka aplikasi dan mengecek menu serta batas jam aman. Sistem memakai kapasitas kelas sebagai batas maksimum pengambilan; aplikasi tidak mencatat kehadiran.

   * Perwakilan kelas menuju pos distribusi, menekan tombol **Scan QR Pengambilan**, dan memindai QR milik Pengawas.

   * Guru dan staf memindai QR yang sama dan langsung tercatat mengambil 1 ompreng untuk dirinya sendiri.

   * Siswa menginput jumlah ompreng yang dibawa. Sistem menolak pengambilan yang membuat total hari itu melebihi `student_capacity`; saat kapasitas tercapai, status menjadi **Terpenuhi** dan pengambilan berikutnya dikunci.

4. **Pengembalian Ompreng (Siswa & Pengawas):** Setelah jam makan selesai, Pengawas menampilkan **QR Pengembalian**. Perwakilan kelas memindai QR tersebut dan menginput jumlah ompreng yang dikembalikan ke pos (boleh bertahap).

5. **Penutupan Hari (Pengawas):** Setelah sesi pengembalian selesai, Pengawas menekan **Tutup Hari**. Kelas yang jumlah kembalinya masih kurang dari jumlah ambil ditandai **Selisih** dan tampil di dasbor rekap Admin Dapur.

## 7. Keamanan & Keandalan (Kebutuhan Non-Fungsional)

* **Autentikasi:** JWT HS256 berlaku 8 jam; issuer, audience, dan algoritma diverifikasi. Data pengguna dibaca ulang dari database pada setiap request, sehingga akun yang dihapus langsung kehilangan akses.
* **Password:** di-hash dengan `scrypt` bawaan Node.js yang berjalan di *thread pool*, sehingga lonjakan login pagi hari tidak memperlambat request lain. Panjang password 8–200 karakter.
* **Anti brute-force:** login dibatasi 10 percobaan gagal per 15 menit per kombinasi IP + email (agar satu jaringan Wi-Fi sekolah tidak terkunci bersama), registrasi dibatasi per IP, dan seluruh API memiliki batas umum per IP.
* **Peran:** registrasi publik hanya dapat membuat akun penerima MBG (`siswa`, `guru`, `staff`); akun `pengawas` dan `admin_dapur` hanya dibuat lewat perintah lokal `npm run user:create`.
* **Token QR:** token acak 256-bit yang hanya ditampilkan sekali; database menyimpan hash SHA-256. Masa berlaku default 20 menit, dan membuat sesi baru otomatis mengakhiri sesi lama dengan jenis yang sama.
* **Konsistensi data:** pencatatan ambil/kembali berjalan dalam satu transaksi yang mengunci baris distribusi kelas (`SELECT ... FOR UPDATE`), sehingga pencatatan serentak tidak dapat melebihi kapasitas kelas. Aturan penting juga dijaga di level database (unique index dan `CHECK` constraint).
* **Validasi:** seluruh input divalidasi dengan Zod; konfigurasi environment divalidasi saat server dinyalakan.
* **Batasan yang disadari (MVP):** siswa dapat memilih kelas sendiri saat registrasi, dan QR yang difoto dapat digunakan selama masa berlakunya. Keduanya dimitigasi oleh masa berlaku singkat dan log audit (`distribution_logs` mencatat siswa dan sesi QR yang dipakai).

## 8. Riwayat Revisi

| Versi | Tanggal | Perubahan |
| ----- | ----- | ----- |
| 1.0 | 27 November 2026 | Dokumen awal. |
| 1.1 | 29 November 2026 | Menyelaraskan dokumen dengan implementasi backend: status `sebagian_dikembalikan` dan penutupan hari (FR-09), akses rekap untuk Pengawas (FR-10), peran pengguna `siswa`/`guru`/`staff`/`pengawas`/`admin_dapur` (guru dan staf tanpa kelas, mencatat 1 ompreng pribadi), status enrollment `aktif`/`lulus`/`pindah`, hashing `scrypt` menggantikan `bcrypt`, endpoint API tambahan, dan bagian 7 (Keamanan & Keandalan). |
| 1.2 | 29 November 2026 | Upload foto menu harian (FR-03): endpoint `POST`/`DELETE /api/menus/:id/image`, file disimpan di disk server dan hanya path-nya di `image_url`. |
