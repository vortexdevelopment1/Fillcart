-- AlterTable: Add vendorId and product attributes to Product
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "vendorId" TEXT REFERENCES "Vendor"("id") ON DELETE CASCADE;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "mrpPaisa" BIGINT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "salePricePaisa" BIGINT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "unit" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "stock" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isApproved" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "createdBy" TEXT NOT NULL DEFAULT 'ADMIN';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isDisabledByAdmin" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "disabledReason" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Product_vendorId_status_idx" ON "Product"("vendorId", "status");

-- Grant permissions to fillcart_app_user
GRANT SELECT, INSERT, UPDATE, DELETE ON "Product" TO fillcart_app_user;
