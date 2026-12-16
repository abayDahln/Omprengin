-- Add an optional profile photo for every user account.
ALTER TABLE "users" ADD COLUMN "avatar_url" VARCHAR(500);
