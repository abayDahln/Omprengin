-- New roles and approval-based distribution requests.

-- 1. Roles: admin dapur, staff sekolah, siswa.
CREATE TYPE "user_role_new" AS ENUM ('admin_dapur', 'staff_sekolah', 'siswa');

ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "users"
  ALTER COLUMN "role" TYPE "user_role_new"
  USING (
    CASE "role"::text
      WHEN 'admin' THEN 'admin_dapur'
      WHEN 'staff' THEN 'staff_sekolah'
      WHEN 'guru' THEN 'staff_sekolah'
      ELSE 'siswa'
    END
  )::"user_role_new";

DROP TYPE "user_role";
ALTER TYPE "user_role_new" RENAME TO "user_role";
ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'siswa';

-- Many students can belong to the same class.
DROP INDEX "users_class_id_key";
CREATE INDEX "users_class_id_idx" ON "users"("class_id");

-- Students must have a class; staff and admin dapur must not.
ALTER TABLE "users" ADD CONSTRAINT "users_role_class_valid" CHECK (
  ("role" = 'siswa' AND "class_id" IS NOT NULL)
  OR ("role" IN ('admin_dapur', 'staff_sekolah') AND "class_id" IS NULL)
);

-- 2. Distributions can belong to a class or to one staff member.
ALTER TABLE "distributions" ADD COLUMN "user_id" INTEGER,
ALTER COLUMN "class_id" DROP NOT NULL;

CREATE UNIQUE INDEX "distributions_user_id_date_key" ON "distributions"("user_id", "date");

ALTER TABLE "distributions" ADD CONSTRAINT "distributions_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "distributions" ADD CONSTRAINT "distributions_single_owner"
  CHECK (("class_id" IS NULL) <> ("user_id" IS NULL));

-- A staff member receives exactly one portion per day.
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_staff_max_one"
  CHECK ("user_id" IS NULL OR "total_picked_up" <= 1);

-- 3. Pending requests reviewed by the staff member who generated the QR.
CREATE TYPE "distribution_request_status" AS ENUM ('menunggu', 'disetujui', 'ditolak');

CREATE TABLE "distribution_requests" (
  "id" SERIAL NOT NULL,
  "qr_session_id" INTEGER NOT NULL,
  "requester_id" INTEGER NOT NULL,
  "class_id" INTEGER,
  "scanned_by_id" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "status" "distribution_request_status" NOT NULL DEFAULT 'menunggu',
  "reviewed_by_id" INTEGER,
  "reviewed_at" TIMESTAMPTZ(6),
  "rejection_reason" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "distribution_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "distribution_requests_quantity_positive" CHECK ("quantity" > 0)
);

CREATE INDEX "distribution_requests_status_created_at_idx"
  ON "distribution_requests"("status", "created_at");
CREATE INDEX "distribution_requests_qr_session_id_idx" ON "distribution_requests"("qr_session_id");
CREATE INDEX "distribution_requests_requester_id_idx" ON "distribution_requests"("requester_id");
CREATE INDEX "distribution_requests_class_id_idx" ON "distribution_requests"("class_id");

ALTER TABLE "distribution_requests" ADD CONSTRAINT "distribution_requests_qr_session_id_fkey"
  FOREIGN KEY ("qr_session_id") REFERENCES "qr_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "distribution_requests" ADD CONSTRAINT "distribution_requests_requester_id_fkey"
  FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "distribution_requests" ADD CONSTRAINT "distribution_requests_class_id_fkey"
  FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "distribution_requests" ADD CONSTRAINT "distribution_requests_scanned_by_id_fkey"
  FOREIGN KEY ("scanned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "distribution_requests" ADD CONSTRAINT "distribution_requests_reviewed_by_id_fkey"
  FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Audit link from the approved request to its distribution log.
ALTER TABLE "distribution_logs" ADD COLUMN "request_id" INTEGER;
CREATE UNIQUE INDEX "distribution_logs_request_id_key" ON "distribution_logs"("request_id");
ALTER TABLE "distribution_logs" ADD CONSTRAINT "distribution_logs_request_id_fkey"
  FOREIGN KEY ("request_id") REFERENCES "distribution_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. QR sessions are per staff, not global per date/type.
DROP INDEX "qr_sessions_date_type_expires_at_idx";
CREATE INDEX "qr_sessions_generated_by_date_type_expires_at_idx"
  ON "qr_sessions"("generated_by", "date", "type", "expires_at");

-- Old sessions were created by accounts that are now admin dapur and cannot review requests.
UPDATE "qr_sessions" SET "expires_at" = CURRENT_TIMESTAMP WHERE "expires_at" > CURRENT_TIMESTAMP;
