# Omprengin

Omprengin adalah aplikasi untuk mencatat pengambilan dan pengembalian wadah makanan MBG (*ompreng*) di **satu sekolah yang dilayani satu dapur**. Fokusnya adalah kondisi MBG harian: menu, foto, gizi, status logistik, pengambilan, pengembalian, dan rekap selisih. Administrasi sekolah seperti tahun ajaran dan kenaikan kelas tidak termasuk.

## Struktur repo

| Folder | Isi |
| --- | --- |
| [`backend/`](backend/) | REST API modular per fitur (`backend/src/modules/`): Node.js 24, Express 5, Prisma 7, PostgreSQL |
| [`frontend/`](frontend/) | Web app mobile-first + PWA: Vite + React + TypeScript + Tailwind (Fase 1–6 selesai) |
| [`e2e/`](e2e/) | Smoke test headless Chrome untuk alur Admin, Staff, dan Siswa (`node e2e/run.mjs`) |
| [`docs/`](docs/) | PRD ([`product_requirements_document_omprengin.md`](docs/product_requirements_document_omprengin.md)) dan diagram ([`diagrams/Omprengin_Diagram.drawio`](diagrams/Omprengin_Diagram.drawio)) |

Setiap fitur backend punya folder sendiri di `backend/src/modules/`. Fitur dengan logika bisnis memisahkan `*.routes.js` (validasi HTTP) dan `*.service.js` (domain + akses Prisma); modul tipis cukup berisi `*.routes.js`.

## Peran pengguna

| Peran | Kemampuan |
| --- | --- |
| Admin Dapur | Mengisi menu harian beserta foto, gizi, batas jam aman, total MBG, dan status logistik. Melihat rekap distribusi (read-only). Tidak bisa meminta atau menerima MBG. |
| Staff Sekolah | Mengelola kelas dan siswa (tanpa hapus), membuat QR sendiri, memindai untuk siswa/staff lain, menyetujui request untuk QR miliknya, dan melihat ringkasan rekap di beranda. Badge request di navigasi diperbarui real-time. |
| Siswa | Memindai QR Staff untuk mengajukan pengambilan/pengembalian, melihat status distribusi kelas dan riwayat request, serta mengubah email sendiri. |

Semua endpoint selain health, registrasi siswa, login, daftar kelas, dan menu hari ini memerlukan JWT.

## Pengujian E2E

Dengan backend (`:5000`) dan frontend (`:5173`) berjalan, jalankan `node e2e/run.mjs` dari root repo. Skrip membuat kelas dan siswa sementara, menguji alur Admin Dapur, Staff Sekolah, dan Siswa lewat UI, lalu menghapus semua data yang dibuatnya. Menu hari ini hanya dibuat bila belum ada, dan hanya dihapus bila dibuat oleh skrip. Screenshot kegagalan ditulis ke `e2e/artifacts/failure.png`.

Registrasi publik hanya untuk **Siswa**, wajib memilih `class_id` yang sudah ada, dan wajib membuat `username`; email tidak diminta saat registrasi. Email opsional bisa ditambahkan atau diubah sendiri lewat `PATCH /api/auth/me`. Login bisa memakai username atau email. Tidak ada registrasi publik untuk staff/admin dan tidak ada API pengelolaan akun staff. Akun staff/admin dibuat lewat `npm run user:create` atau `npm run db:seed`; password 8–128 karakter. Ganti password atau logout mencabut semua token lama akun tersebut.

## Alur harian

1. Admin Dapur mengisi menu hari itu (daftar lauk, gizi, foto, total MBG) dan memperbarui status logistik.
2. Staff Sekolah membuat **QR Pengambilan**. Setiap staff punya QR sendiri; QR staff lain tidak ikut kedaluwarsa.
3. Siswa memindai QR dan mengirim request jumlah ompreng. Staff juga bisa memindai untuk siswa atau staff lain.
4. Request masuk ke antrean **staff pembuat QR**. Hanya staff itu yang boleh menyetujui atau menolak. Request otomatis **kedaluwarsa** bila QR-nya lewat waktu atau status MBG sudah bukan `sudah sampai`.
5. Setelah makan, staff membuat **QR Pengembalian** dan alurnya sama.

Transaksi pengambilan dan pengembalian hanya bisa dilakukan saat status MBG **sudah sampai**. Di luar status itu, QR tidak bisa dibuat/dipakai dan request yang masih menunggu otomatis ditutup.

Aturan penting:

- Staff tidak boleh memindai dirinya sendiri.
- Staff tidak boleh memakai QR miliknya sendiri untuk makan; Staff A harus memakai QR Staff B.
- Makan staff berjumlah 1 porsi dan ikut dihitung dalam total MBG harian.
- Total MBG adalah hard cap untuk semua pengambilan pada tanggal itu.

## Memulai (development)

Prasyarat: Node.js ≥ 24.12 dan PostgreSQL.

```bash
cd backend
cp .env.example .env      # isi DATABASE_URL dan JWT_SECRET (min. 32 karakter)
npm install
npm run db:deploy         # terapkan migration ke database
npm run db:seed           # 21 kelas + 1 admin dapur + 5 staff + 21 siswa demo
npm run dev               # http://localhost:5000
```

- Health check: `GET http://localhost:5000/api/health` (liveness) dan `GET http://localhost:5000/api/health/ready` (termasuk cek database)
- Dokumentasi API (Swagger): `http://localhost:5000/swagger`
- Akun demo (username atau email bisa dipakai untuk login):
  - Admin Dapur: `admin` / `admin@omprengin.local`
  - Staff Sekolah: `staff-1` sampai `staff-5` / `staff-1@omprengin.local` sampai `staff-5@omprengin.local`
  - Siswa: `kelas-10-rpl` / `kelas-10-rpl@omprengin.local` (pola `kelas-<nama-kelas>`)
  - Password semua akun demo: `Omprengin123!`

### Frontend

Backend harus berjalan lebih dulu di `http://localhost:5000`.

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Vite mem-proxy `/api` dan `/uploads` ke backend. Untuk build produksi, set `VITE_API_URL` (termasuk `/api`). Detail ada di [`frontend/README.md`](frontend/README.md).

Detail endpoint, aturan distribusi, keamanan, dan upload gambar ada di [`backend/README.md`](backend/README.md).

## Catatan deploy

- Set `NODE_ENV=production`, `CORS_ORIGIN` (alamat frontend), dan `TRUST_PROXY=1` jika API berada di belakang Nginx atau Cloudflare.
- Sesuaikan `DATABASE_POOL_MAX` (default 10) dengan kapasitas PostgreSQL; pastikan `jumlah instance × DATABASE_POOL_MAX` di bawah `max_connections`.
- Jalankan `npm run db:deploy` setiap kali ada migration baru.
- Ganti atau hapus akun demo sebelum dipakai sungguhan.
- Foto menu disimpan di `UPLOAD_DIR` (default `backend/uploads/`). Gunakan disk atau volume yang permanen, karena folder ini tidak ikut ke Git.
- File `.env` tidak boleh di-commit. Ikuti `backend/.env.example` untuk membuatnya.
