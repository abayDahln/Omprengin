-- Teachers and staff: accounts without a class that pick up and return their own container.
ALTER TYPE "user_role" ADD VALUE 'guru';
ALTER TYPE "user_role" ADD VALUE 'staff';

-- A distribution belongs to either a class or a single teacher/staff user.
ALTER TABLE "distributions" ADD COLUMN "user_id" INTEGER,
ALTER COLUMN "class_id" DROP NOT NULL;

CREATE UNIQUE INDEX "distributions_user_id_date_key" ON "distributions"("user_id", "date");

ALTER TABLE "distributions" ADD CONSTRAINT "distributions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "distributions" ADD CONSTRAINT "distributions_single_owner"
  CHECK (("class_id" IS NULL) <> ("user_id" IS NULL));

-- A personal distribution covers exactly one container.
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_personal_max_one"
  CHECK ("user_id" IS NULL OR "total_picked_up" <= 1);
