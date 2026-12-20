-- Soft delete for daily menus: keep the row as an audit record instead of hard deleting.
ALTER TABLE "daily_menus" ADD COLUMN "deleted_at" TIMESTAMPTZ(6);

-- Remove the 'selisih' (DISCREPANCY) distribution status. It supported a "close the
-- day" action that does not exist, so it could never be written and is dropped.
ALTER TYPE "distribution_status" RENAME TO "distribution_status_old";
CREATE TYPE "distribution_status" AS ENUM ('belum_diambil', 'sebagian', 'terpenuhi', 'sebagian_dikembalikan', 'dikembalikan');
ALTER TABLE "distributions" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "distributions" ALTER COLUMN "status" TYPE "distribution_status" USING ("status"::text::"distribution_status");
ALTER TABLE "distributions" ALTER COLUMN "status" SET DEFAULT 'belum_diambil';
DROP TYPE "distribution_status_old";
