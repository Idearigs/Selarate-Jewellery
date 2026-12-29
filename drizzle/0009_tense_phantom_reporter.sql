ALTER TABLE "settings" ALTER COLUMN "studio_name" SET DEFAULT 'Sélarté';--> statement-breakpoint
-- Correct rows still holding the old default. Scoped to that exact value so a
-- name the studio typed for itself in the admin is never overwritten.
UPDATE "settings" SET "studio_name" = 'Sélarté' WHERE "studio_name" = 'Selarate';
