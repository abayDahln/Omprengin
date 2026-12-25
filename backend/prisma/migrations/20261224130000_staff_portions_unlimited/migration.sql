-- Porsi staff tidak lagi dibatasi 1. Aturan lama di aplikasi sudah dihapus, tetapi
-- constraint database ini masih menahannya: setiap pengambilan staff > 1 porsi
-- ditolak di tingkat database (menyebabkan error 500, bukan pesan yang ramah).
--
-- Batas pengambilan staff sekarang dijaga di lapisan aplikasi saja:
--   - tidak melebihi total produksi harian, dan
--   - pengembalian tidak melebihi yang diambil.
ALTER TABLE "distributions" DROP CONSTRAINT IF EXISTS "distributions_staff_max_one";
