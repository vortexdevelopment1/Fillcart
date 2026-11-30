-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "hero_image" TEXT,
ADD COLUMN     "hero_subtitle" TEXT,
ADD COLUMN     "hero_title" TEXT;

-- AlterTable
ALTER TABLE "offers" ADD COLUMN     "details" JSONB;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "bought_this_week_text" TEXT,
ADD COLUMN     "highlights" JSONB,
ADD COLUMN     "info" JSONB,
ADD COLUMN     "pack_sizes" JSONB,
ADD COLUMN     "subcategory" TEXT,
ADD COLUMN     "tagline" TEXT;

-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "is_verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tags" JSONB;

-- CreateIndex
CREATE INDEX "products_subcategory_idx" ON "products"("subcategory");
