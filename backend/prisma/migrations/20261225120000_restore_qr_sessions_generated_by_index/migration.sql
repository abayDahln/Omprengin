-- schema.prisma declares @@index([generatedBy, date, expiresAt]) on qr_sessions.
-- Migration 20261214120000_unify_qr_token dropped the "type" column; PostgreSQL
-- dropped qr_sessions_generated_by_date_type_expires_at_idx along with it and no
-- replacement index was created. Restore the index so the database matches the schema.
CREATE INDEX IF NOT EXISTS "qr_sessions_generated_by_date_expires_at_idx"
  ON "qr_sessions"("generated_by", "date", "expires_at");
