-- Migration: 20261126020000_batch1_utilities
-- Additive migration for Admin Notification Read Persistence and Support Tickets

-- 1. Create AdminNotificationRead Table
CREATE TABLE IF NOT EXISTS "AdminNotificationRead" (
    "id" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminNotificationRead_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AdminNotificationRead_adminUserId_notificationId_key" 
ON "AdminNotificationRead"("adminUserId", "notificationId");

CREATE INDEX IF NOT EXISTS "AdminNotificationRead_adminUserId_idx" 
ON "AdminNotificationRead"("adminUserId");

ALTER TABLE "AdminNotificationRead" 
DROP CONSTRAINT IF EXISTS "AdminNotificationRead_adminUserId_fkey",
ADD CONSTRAINT "AdminNotificationRead_adminUserId_fkey" 
FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. Create Enums for SupportTicket
DO $$ BEGIN
    CREATE TYPE "SupportTicketCategory" AS ENUM (
        'BUG_REPORT', 
        'PAYMENT_GATEWAY', 
        'DISPATCH_SYSTEM', 
        'DATABASE_SYNC', 
        'ACCESS_PERMISSION', 
        'FEATURE_REQUEST', 
        'OTHER'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "SupportTicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. Create SupportTicket Table
CREATE TABLE IF NOT EXISTS "SupportTicket" (
    "id" TEXT NOT NULL,
    "ticketNumber" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "category" "SupportTicketCategory" NOT NULL,
    "priority" "SupportTicketPriority" NOT NULL DEFAULT 'MEDIUM',
    "description" TEXT NOT NULL,
    "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedAt" TIMESTAMP(3),
    "resolvedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SupportTicket_ticketNumber_key" 
ON "SupportTicket"("ticketNumber");

CREATE INDEX IF NOT EXISTS "SupportTicket_adminUserId_idx" 
ON "SupportTicket"("adminUserId");

CREATE INDEX IF NOT EXISTS "SupportTicket_status_priority_idx" 
ON "SupportTicket"("status", "priority");

ALTER TABLE "SupportTicket" 
DROP CONSTRAINT IF EXISTS "SupportTicket_adminUserId_fkey",
ADD CONSTRAINT "SupportTicket_adminUserId_fkey" 
FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SupportTicket" 
DROP CONSTRAINT IF EXISTS "SupportTicket_resolvedByUserId_fkey",
ADD CONSTRAINT "SupportTicket_resolvedByUserId_fkey" 
FOREIGN KEY ("resolvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. Grant runtime permissions to fillcart_app_user (SELECT, INSERT, UPDATE only, NEVER DELETE)
GRANT SELECT, INSERT, UPDATE ON "AdminNotificationRead" TO fillcart_app_user;
GRANT SELECT, INSERT, UPDATE ON "SupportTicket" TO fillcart_app_user;
