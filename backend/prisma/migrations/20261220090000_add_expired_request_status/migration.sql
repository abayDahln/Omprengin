-- Requests that are not reviewed before their QR session expires become kedaluwarsa.
ALTER TYPE "distribution_request_status" ADD VALUE IF NOT EXISTS 'kedaluwarsa';
