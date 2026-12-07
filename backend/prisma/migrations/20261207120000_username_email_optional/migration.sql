-- Username is now the primary login identifier; email becomes optional.
ALTER TABLE "users" ADD COLUMN "username" VARCHAR(30);
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;

-- Backfill existing accounts from the email local part, falling back to the id
-- for very short or missing local parts and resolving collisions.
WITH raw AS (
  SELECT
    "id",
    trim(both '._-' from lower(regexp_replace(split_part("email", '@', 1), '[^a-z0-9._-]', '', 'g'))) AS "local"
  FROM "users"
),
normalized AS (
  SELECT
    "id",
    CASE
      WHEN "local" IS NULL OR "local" = '' OR length("local") < 3 THEN 'user-' || "id"::text
      ELSE LEFT("local", 30)
    END AS "candidate"
  FROM raw
),
deduplicated AS (
  SELECT
    "id",
    "candidate",
    row_number() OVER (PARTITION BY "candidate" ORDER BY "id") AS "position"
  FROM normalized
)
UPDATE "users" AS u
SET "username" = CASE
  WHEN d."position" = 1 THEN d."candidate"
  ELSE LEFT(d."candidate", 19) || '-' || u."id"::text
END
FROM deduplicated AS d
WHERE u."id" = d."id";

ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
