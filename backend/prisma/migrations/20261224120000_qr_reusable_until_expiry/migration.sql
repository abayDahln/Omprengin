-- QR tidak lagi "sekali pakai": selama belum kadaluwarsa, satu QR boleh dipakai
-- beberapa kali. Pembatas penyalahgunaan sekarang adalah:
--   1. kadaluwarsa token (5 menit), dan
--   2. unique index distribution_requests_one_pending_per_qr_requester
--      (satu penerima hanya boleh punya satu request menunggu per QR).
--
-- Karena token tidak lagi ditandai "terpakai", index unik lama yang hanya berlaku
-- saat used_at IS NULL harus diganti. Kalau dibiarkan, setiap QR yang pernah dibuat
-- akan dianggap "aktif" selamanya dan pembuatan token baru bisa selalu bentrok.
DROP INDEX IF EXISTS "qr_sessions_active_token_key";
CREATE UNIQUE INDEX "qr_sessions_qr_token_key" ON "qr_sessions" ("qr_token");

-- Kolom used_at dibiarkan ada agar data lama tetap utuh, tetapi tidak lagi dipakai
-- aplikasi. (Tidak ada perubahan data pada migrasi ini.)
