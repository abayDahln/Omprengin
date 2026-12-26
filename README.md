<p align="center">
  <img src="frontend/public/icons/icon-512.png" alt="Ikon aplikasi Omprengin" width="128" height="128" />
</p>

<h1 align="center">Omprengin</h1>

Omprengin adalah aplikasi web mobile-first (PWA) untuk mencatat pengambilan dan pengembalian wadah makanan MBG (*ompreng*) di **satu sekolah yang dilayani satu dapur**. Fokusnya adalah kondisi MBG harian: menu, foto, gizi, status logistik, pengambilan, pengembalian, dan rekap selisih. Administrasi sekolah seperti tahun ajaran dan kenaikan kelas tidak termasuk.

## Struktur repo

| Folder | Isi |
| --- | --- |
| [`backend/`](backend/) | REST API modular per fitur (`backend/src/modules/`): Node.js 24, Express 5, Prisma 7, PostgreSQL |
| [`frontend/`](frontend/) | Web app mobile-first + PWA: Vite + React + TypeScript + Tailwind (Fase 1–6 selesai) |
| [`e2e/`](e2e/) | Smoke test headless Chrome untuk alur Admin, Staff, dan Siswa (`node e2e/run.mjs`) |
| [`docs/`](docs/) | PRD ([`product_requirements_document_omprengin.md`](docs/product_requirements_document_omprengin.md)) dan diagram ([`use_case_diagram_omprengin.drawio`](docs/use_case_diagram_omprengin.drawio)) |

Setiap fitur backend punya folder sendiri di `backend/src/modules/`. Fitur dengan logika bisnis memisahkan `*.routes.js` (validasi HTTP) dan `*.service.js` (domain + akses Prisma); modul tipis cukup berisi `*.routes.js`.

## Peran pengguna

| Peran | Kemampuan |
| --- | --- |
| Admin Dapur | Mengisi menu harian beserta foto, gizi, batas jam aman, total MBG, dan status logistik. Melihat rekap distribusi (read-only). Tidak bisa meminta atau menerima MBG. |
| Staff Sekolah | Mengelola kelas dan siswa (tanpa hapus), membuat QR sendiri, mengirim request untuk diri sendiri atau siswa/staff lain, menyetujui/menolak request untuk QR miliknya, dan melihat ringkasan rekap di beranda. Badge request di navigasi diperbarui real-time. |
| Siswa | Memindai QR Staff untuk mengajukan pengambilan/pengembalian, melihat status distribusi kelas dan riwayat request, serta mengelola profil (nama, username, email, dan avatar). |

Semua endpoint selain health, registrasi siswa, login, daftar kelas, dan menu hari ini memerlukan JWT.

Untuk respons yang diterima siswa, data orang terkait (requester, pemindai, dan reviewer) hanya menampilkan **nama lengkap** tanpa email. Email tetap tersedia di tampilan internal Staff Sekolah dan Admin Dapur.

## Pengujian E2E

Dengan backend (`:5000`) dan frontend (`:5173`) berjalan, jalankan `node e2e/run.mjs` dari root repo. Skrip membuat kelas dan siswa sementara, menguji alur Admin Dapur, Staff Sekolah, dan Siswa lewat UI, lalu menghapus semua data yang dibuatnya. Menu hari ini hanya dibuat bila belum ada, dan hanya dihapus bila dibuat oleh skrip. Screenshot kegagalan ditulis ke `e2e/artifacts/failure.png`.

Registrasi publik hanya untuk **Siswa**, wajib memilih `class_id` yang sudah ada, dan wajib membuat `username`; email tidak diminta saat registrasi. Email opsional bisa ditambahkan atau diubah sendiri lewat `PATCH /api/auth/me`. Login bisa memakai username atau email. Tidak ada registrasi publik untuk staff/admin dan tidak ada API pengelolaan akun staff. Akun staff/admin dibuat lewat `npm run user:create`, `npm run db:seed`, atau `npm run db:seed:users`; password 8–128 karakter. Ganti password atau logout mencabut semua token lama akun tersebut.

## Alur harian

1. Admin Dapur mengisi menu hari itu (daftar lauk, gizi, foto, total MBG) dan memperbarui status logistik.
2. Staff Sekolah membuat **satu QR MBG**. Jenis pengambilan atau pengembalian dipilih saat request dikirim. QR berlaku sampai waktu kedaluwarsanya (default 3 menit); membuat QR baru mengakhiri QR aktif staff yang sama pada hari itu.
3. Siswa memindai QR dan mengirim request (jenis dan jumlah ompreng). Staff juga bisa mengirim request untuk dirinya sendiri atau mewakili siswa/staff lain.
4. Request masuk ke antrean **staff pembuat QR**. Hanya staff itu yang boleh menyetujui atau menolak. Satu penerima hanya boleh punya satu request menunggu per QR; satu QR boleh dipakai beberapa penerima selama belum kedaluwarsa. Request otomatis **kedaluwarsa** bila QR-nya lewat waktu atau status MBG sudah bukan `sudah sampai`.
5. Setelah makan, pengembalian memakai alur yang sama (request jenis `RETURN`); staff membuat QR baru jika QR sebelumnya sudah kedaluwarsa.

Transaksi pengambilan dan pengembalian hanya bisa dilakukan saat status MBG **sudah sampai**. Di luar status itu, QR tidak bisa dibuat/dipakai dan request yang masih menunggu otomatis ditutup.

Aturan penting:

- Staff boleh memakai QR miliknya sendiri dan mengirim request untuk dirinya sendiri.
- Porsi staff tidak dibatasi 1 porsi per orang; batasnya adalah total produksi harian.
- Pengambilan siswa dibatasi kapasitas kelas; total MBG adalah hard cap untuk semua pengambilan pada tanggal itu.
- Token QR disimpan sebagai hash unik; kolom `used_at` dipertahankan untuk data lama dan tidak dipakai lagi.

## Memulai (development)

Prasyarat: Node.js ≥ 24.12 dan PostgreSQL.

```bash
cd backend
cp .env.example .env      # isi DATABASE_URL dan JWT_SECRET (min. 32 karakter)
npm install
npm run db:deploy         # terapkan migration ke database
npm run db:seed:users     # 21 kelas + 1 admin dapur + 8 staff + 45 siswa demo
npm run db:seed:menu      # 12 menu bergizi + foto dari backend/seed-assets/menus
npm run db:seed:distributions  # opsional: riwayat distribusi 16-23 Des 2026
npm run dev               # http://localhost:5000
```

- Health check: `GET http://localhost:5000/api/health` (liveness) dan `GET http://localhost:5000/api/health/ready` (termasuk cek database)
- Dokumentasi API (Swagger): `http://localhost:5000/swagger`
- Akun demo hasil `db:seed:users` (username atau email bisa dipakai untuk login):
  - Admin Dapur: `admin` / `admin@omprengin.local`
  - Staff Sekolah: `wawan`, `dedi`, `dika`, `haikal`, `fajri`, `rina`, `siti`, `bayu` (email `<username>@omprengin.local`)
  - Siswa: `eka` (10 RPL), `andi` (10 AKL 1), dan 43 siswa lain; daftar lengkap ada di `backend/src/scripts/data/user-data.mjs`
  - Password semua akun demo: `12345678`

Catatan: `npm run db:seed` adalah seed minimal terpisah (5 staff `staff-1` sampai `staff-5`, 1 siswa per kelas dengan username `kelas-<nama-kelas>`, password `Omprengin123!`). Untuk akun yang sesuai daftar di atas, cukup jalankan `npm run db:seed:users`.

### Frontend

Backend harus berjalan lebih dulu di `http://localhost:5000`.

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Vite mem-proxy `/api` dan `/uploads` ke backend. Untuk build produksi, set `VITE_API_URL` (termasuk `/api`, misalnya `https://api.sekolah.id/api`). Detail ada di [`frontend/README.md`](frontend/README.md).

Detail endpoint, aturan distribusi, keamanan, dan upload gambar ada di [`backend/README.md`](backend/README.md).

## Catatan deploy

- Set `NODE_ENV=production`, `CORS_ORIGIN` (alamat frontend), dan `TRUST_PROXY=1` jika API berada di belakang Nginx atau Cloudflare.
- Sesuaikan `DATABASE_POOL_MAX` (default 10) dengan kapasitas PostgreSQL; pastikan `jumlah instance × DATABASE_POOL_MAX` di bawah `max_connections`.
- Atur `QR_SESSION_TTL_MINUTES` (default 3 menit) sesuai kebutuhan durasi QR di lapangan.
- Jalankan `npm run db:deploy` setiap kali ada migration baru.
- Ganti atau hapus akun demo sebelum dipakai sungguhan.
- Foto menu disimpan di `UPLOAD_DIR` (default `backend/uploads/`). Gunakan disk atau volume yang permanen, karena folder ini tidak ikut ke Git.
- File `.env` tidak boleh di-commit. Ikuti `backend/.env.example` untuk membuatnya.
- Ikon aplikasi PWA tersedia di `frontend/public/icons/` (`icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png`, dan `icon.svg`).
