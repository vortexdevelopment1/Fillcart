import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ContactRepository } from "../src/repositories/contact.repository.js";
import { ContactService } from "../src/services/contact.service.js";
import { createContactNotifier } from "../src/services/notifications/contactNotifier.js";
import { sanitizeErrorMessage } from "../src/services/notifications/emailContactNotifier.js";
import { prisma } from "../src/db/prisma.js";
import { logger } from "../src/utils/logger.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Finds SKIPPED, FAILED, and >1-day-old PENDING contact messages (oldest first)
 * and attempts to send email notifications for each.
 */
export async function resendContactEmails({
  dryRun = false,
  limit = 100,
  now = new Date(),
  contactRepo = new ContactRepository(),
  notifier = createContactNotifier(),
} = {}) {
  const stalePendingBefore = new Date(now.getTime() - ONE_DAY_MS);
  const messages = await contactRepo.findMessagesForEmailResend({
    stalePendingBefore,
    limit,
  });

  const summary = {
    dryRun,
    total: messages.length,
    sent: 0,
    failed: 0,
    skipped: 0,
    messageIds: messages.map((m) => m.id),
  };

  if (dryRun) {
    logger.info("Contact resend dry-run", {
      total: messages.length,
      ids: summary.messageIds,
    });
    return summary;
  }

  const contactService = new ContactService({ contactRepo, notifier });

  for (const msg of messages) {
    const outcome = await contactService.dispatchNotification(msg);
    if (outcome?.status === "SENT") summary.sent += 1;
    else if (outcome?.status === "FAILED") summary.failed += 1;
    else summary.skipped += 1;
  }

  logger.info("Contact resend completed", {
    total: summary.total,
    sent: summary.sent,
    failed: summary.failed,
    skipped: summary.skipped,
  });

  return summary;
}

const isCliEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  const dryRun = process.argv.includes("--dry-run");
  resendContactEmails({ dryRun })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
    })
    .catch((err) => {
      logger.error("Contact resend script failed", {
        error: sanitizeErrorMessage(err),
      });
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
