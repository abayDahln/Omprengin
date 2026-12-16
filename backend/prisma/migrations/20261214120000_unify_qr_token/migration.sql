-- Unify pickup and return QR codes: one token per staff, the requester chooses the type,
-- and each token is single-use. Tokens only need to be unique while unused.
ALTER TABLE "qr_sessions" ADD COLUMN "used_at" TIMESTAMPTZ(6);

ALTER TABLE "distribution_requests" ADD COLUMN "type" "qr_session_type";
UPDATE "distribution_requests" r
SET "type" = qs."type"
FROM "qr_sessions" qs
WHERE qs."id" = r."qr_session_id";
ALTER TABLE "distribution_requests" ALTER COLUMN "type" SET NOT NULL;

ALTER TABLE "qr_sessions" DROP COLUMN "type";

DROP INDEX IF EXISTS "qr_sessions_qr_token_key";
CREATE UNIQUE INDEX "qr_sessions_active_token_key" ON "qr_sessions" ("qr_token") WHERE "used_at" IS NULL;
