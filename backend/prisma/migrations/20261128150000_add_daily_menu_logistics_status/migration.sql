CREATE TYPE "logistics_status" AS ENUM (
    'belum_ada_aktivitas',
    'sedang_dimasak',
    'dalam_perjalanan',
    'sudah_sampai',
    'sudah_dikembalikan'
);

ALTER TABLE "daily_menus"
ADD COLUMN "logistics_status" "logistics_status" NOT NULL DEFAULT 'belum_ada_aktivitas';
