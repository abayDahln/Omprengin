# Omprengin

Omprengin adalah aplikasi untuk mencatat pengambilan dan pengembalian wadah makanan MBG (*ompreng*) di **satu sekolah yang dilayani satu dapur**. Pengawas sekolah menampilkan QR harian. Siswa, guru, dan staf memindai QR tersebut untuk mencatat jumlah ompreng yang diambil dan dikembalikan. Admin dapur dan pengawas memantau rekap serta selisih wadah setiap hari.

## Struktur repo

| Folder | Isi |
| --- | --- |
| [`backend/`](backend/) | REST API: Node.js 24, Express 5, Prisma 7, PostgreSQL |
| `frontend/` | *(belum dibuat)*: PWA mobile-first dengan Vite + Tailwind |
| [`docs/`](docs/) | PRD ([`product_requirements_document_omprengin.md`](docs/product_requirements_document_omprengin.md)) dan diagram ([`diagrams/Omprengin_Diagram.drawio`](docs/diagrams/Omprengin_Diagram.drawio)) |

## Peran pengguna

| Peran | Kemampuan |
| --- | --- |
| Siswa | Mendaftar ke sebuah kelas, lalu scan QR untuk mengambil atau mengembalikan ompreng kelas (berbagi kuota `student_capacity`) |
| Guru / Staf | Mendaftar tanpa kelas, lalu scan QR untuk mengambil atau mengembalikan 1 ompreng pribadi per hari |
| Pengawas | Mengelola kelas dan kenaikan kelas, membuat QR pengambilan/pengembalian, menutup hari (menandai selisih), melihat rekap |
| Admin Dapur | Mengisi menu harian beserta foto, gizi, dan batas jam aman; memperbarui status logistik; melihat rekap |

Akun pengawas dan admin dapur tidak bisa didaftarkan lewat aplikasi; akun ini dibuat dengan `npm run user:create` di folder `backend/`.

## Alur harian

1. Admin dapur mengisi menu hari itu, termasuk upload fotonya.
2. Pengawas menampilkan **QR Pengambilan**. Penerima memindainya dan mencatat jumlah ompreng yang diambil, maksimal sebesar kapasitas kelas.
3. Setelah makan, pengawas menampilkan **QR Pengembalian**. Penerima mencatat jumlah ompreng yang dikembalikan.
4. Pengawas menutup hari. Distribusi yang ompreng-nya belum kembali semua ditandai **Selisih**.

## Memulai (development)

Prasyarat: Node.js ≥ 24.12 dan PostgreSQL.

```bash
cd backend
cp .env.example .env      # isi DATABASE_URL dan JWT_SECRET (min. 32 karakter)
npm install
npm run db:deploy         # terapkan migration ke database
npm run dev               # http://localhost:5000
```

- Health check: `GET http://localhost:5000/api/health`
- Dokumentasi API (Swagger): `http://localhost:5000/api-docs`
- Membuat akun operasional (contoh di Git Bash):

  ```bash
  NEW_USER_NAME="Admin Dapur" NEW_USER_EMAIL="dapur@sekolah.id" \
  NEW_USER_PASSWORD="password-kuat" NEW_USER_ROLE=kitchen_admin npm run user:create
  ```

Detail endpoint, aturan distribusi, keamanan, dan upload gambar ada di [`backend/README.md`](backend/README.md).

## Catatan deploy

- Set `NODE_ENV=production`, `CORS_ORIGIN` (alamat frontend), dan `TRUST_PROXY=1` jika API berada di belakang Nginx atau Cloudflare.
- Jalankan `npm run db:deploy` setiap kali ada migration baru.
- Foto menu disimpan di `UPLOAD_DIR` (default `backend/uploads/`). Gunakan disk atau volume yang permanen, karena folder ini tidak ikut ke Git.
- File `.env` tidak boleh di-commit. Ikuti `backend/.env.example` untuk membuatnya.
