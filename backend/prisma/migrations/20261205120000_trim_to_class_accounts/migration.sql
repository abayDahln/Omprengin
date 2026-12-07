-- Simplify the app around the MBG flow: one shared account per class,
-- no academic-year management, no teacher/staff personal distributions.

-- 1. Replace user roles: admins and class accounts only.
CREATE TYPE "user_role_new" AS ENUM ('admin', 'kelas');

ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "users"
  ALTER COLUMN "role" TYPE "user_role_new"
  USING (
    CASE "role"::text
      WHEN 'pengawas' THEN 'admin'
      WHEN 'admin_dapur' THEN 'admin'
      ELSE 'kelas'
    END
  )::"user_role_new";

DROP TYPE "user_role";
ALTER TYPE "user_role_new" RENAME TO "user_role";
ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'kelas';

-- 2. Carry each class's current representative over to users.class_id.
ALTER TABLE "users" ADD COLUMN "class_id" INTEGER;

UPDATE "users" AS u
SET "class_id" = picked."class_id"
FROM (
  SELECT DISTINCT ON ("class_id") "user_id", "class_id"
  FROM "class_enrollments"
  WHERE "status" = 'aktif'
  ORDER BY "class_id", "id"
) AS picked
WHERE u."id" = picked."user_id";

CREATE UNIQUE INDEX "users_class_id_key" ON "users"("class_id");
ALTER TABLE "users" ADD CONSTRAINT "users_class_id_fkey"
  FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3. Drop personal teacher/staff distributions; distributions are class-only.
DELETE FROM "distribution_logs"
WHERE "distribution_id" IN (SELECT "id" FROM "distributions" WHERE "user_id" IS NOT NULL);
DELETE FROM "distributions" WHERE "user_id" IS NOT NULL;

ALTER TABLE "distributions" DROP CONSTRAINT "distributions_single_owner";
ALTER TABLE "distributions" DROP CONSTRAINT "distributions_personal_max_one";
DROP INDEX "distributions_user_id_date_key";
ALTER TABLE "distributions" DROP CONSTRAINT "distributions_user_id_fkey";
ALTER TABLE "distributions" DROP COLUMN "user_id";
ALTER TABLE "distributions" ALTER COLUMN "class_id" SET NOT NULL;

-- 4. Remove enrollment history.
DROP TABLE "class_enrollments";
DROP TYPE "enrollment_status";

-- 5. Classes are just a name and a daily quota; academic years are gone.
DROP INDEX "classes_academic_year_grade_level_idx";
ALTER TABLE "classes" DROP CONSTRAINT "classes_grade_level_positive";
ALTER TABLE "classes" DROP COLUMN "academic_year";
ALTER TABLE "classes" DROP COLUMN "grade_level";

-- Keep historical rows usable if two academic years had the same class name.
WITH duplicates AS (
  SELECT "id", row_number() OVER (PARTITION BY "name" ORDER BY "id") AS rn
  FROM "classes"
)
UPDATE "classes" AS c
SET "name" = c."name" || ' #' || c."id"
FROM duplicates AS d
WHERE c."id" = d."id" AND d.rn > 1;

CREATE UNIQUE INDEX "classes_name_key" ON "classes"("name");
