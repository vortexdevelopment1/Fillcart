-- AlterTable: Add isActive column to InventoryBalance
ALTER TABLE "InventoryBalance" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Ensure legacy Rider.phone column (if present in local DB prior to User SSOT refactor) does not block inserts
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'Rider' AND column_name = 'phone'
    ) THEN
        ALTER TABLE "Rider" ALTER COLUMN "phone" DROP NOT NULL;
        ALTER TABLE "Rider" ALTER COLUMN "phone" SET DEFAULT '';
    END IF;
END $$;

-- Grant permissions to fillcart_app_user
GRANT SELECT, INSERT, UPDATE ON "InventoryBalance" TO fillcart_app_user;
