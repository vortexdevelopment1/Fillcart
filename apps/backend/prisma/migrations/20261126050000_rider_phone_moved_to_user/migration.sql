-- Migration: Align legacy Rider table with User SSOT architecture
-- Context: In commit a7acace, Rider phone identity was normalized to the Central Auth User model (User.phone).
-- For any database migrated prior to that refactor where the Rider table retains a phone column,
-- this migration safely drops the NOT NULL constraint to ensure inserts via Prisma succeed without violating constraints.
-- Note: Does NOT set an empty string default.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'Rider' AND column_name = 'phone'
    ) THEN
        ALTER TABLE "Rider" ALTER COLUMN "phone" DROP NOT NULL;
    END IF;
END $$;
