-- A double tap, a retry, or a second tab must not queue the same recipient twice for one QR.
-- The API checks this first for a friendly error; this index makes it atomic under concurrency.
CREATE UNIQUE INDEX "distribution_requests_one_pending_per_qr_requester"
  ON "distribution_requests" ("qr_session_id", "requester_id")
  WHERE "status" = 'menunggu';
