-- CreateEnum
CREATE TYPE "ContactMessageStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ContactEmailStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- AlterTable: additive columns + safe in-place status enum conversion (no drop/rename, preserves existing data)
ALTER TABLE "contact_messages"
ADD COLUMN "email_error" TEXT,
ADD COLUMN "email_sent_at" TIMESTAMP(3),
ADD COLUMN "email_status" "ContactEmailStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "handled_at" TIMESTAMP(3),
ADD COLUMN "handled_by" TEXT,
ADD COLUMN "internal_note" TEXT;

ALTER TABLE "contact_messages" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "contact_messages"
ALTER COLUMN "status" TYPE "ContactMessageStatus"
USING (
  CASE UPPER(TRIM("status"))
    WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'::"ContactMessageStatus"
    WHEN 'RESOLVED' THEN 'RESOLVED'::"ContactMessageStatus"
    ELSE 'NEW'::"ContactMessageStatus"
  END
);
ALTER TABLE "contact_messages" ALTER COLUMN "status" SET DEFAULT 'NEW';

-- CreateIndex
CREATE INDEX "contact_messages_status_idx" ON "contact_messages"("status");

-- CreateIndex
CREATE INDEX "contact_messages_created_at_idx" ON "contact_messages"("created_at");
