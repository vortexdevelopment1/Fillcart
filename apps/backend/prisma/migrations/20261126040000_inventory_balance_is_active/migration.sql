-- AlterTable: Add isActive column to InventoryBalance
ALTER TABLE "InventoryBalance" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Grant permissions to fillcart_app_user
GRANT SELECT, INSERT, UPDATE ON "InventoryBalance" TO fillcart_app_user;
