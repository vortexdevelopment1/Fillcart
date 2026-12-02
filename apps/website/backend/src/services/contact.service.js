import { ContactRepository } from "../repositories/contact.repository.js";
import { createContactNotifier } from "./notifications/contactNotifier.js";
import { sanitizeErrorMessage } from "./notifications/emailContactNotifier.js";
import { logger } from "../utils/logger.js";

export class ContactService {
  constructor({ contactRepo, notifier } = {}) {
    this.contactRepo = contactRepo || new ContactRepository();
    this.notifier = notifier || createContactNotifier();
    this.lastNotificationPromise = null;
  }

  async createMessage(payload) {
    const record = await this.contactRepo.create(payload);

    // Dispatch notification asynchronously without blocking the HTTP response
    this.lastNotificationPromise = this.dispatchNotification(record);

    return { id: record.id };
  }

  async dispatchNotification(record) {
    try {
      const outcome = await this.notifier.notifyNewContactMessage(record);
      const status = outcome?.status || "SKIPPED";

      if (status === "SENT") {
        await this.contactRepo.updateEmailDelivery(record.id, {
          emailStatus: "SENT",
          emailSentAt: outcome.sentAt || new Date(),
          emailError: null,
        });
        return outcome;
      }

      if (status === "FAILED") {
        const safeError = outcome?.error || "EMAIL_SEND_FAILED";
        logger.error("Contact notification email failed", {
          contactMessageId: record.id,
          error: safeError,
        });
        await this.contactRepo.updateEmailDelivery(record.id, {
          emailStatus: "FAILED",
          emailError: safeError,
          emailSentAt: null,
        });
        return outcome;
      }

      await this.contactRepo.updateEmailDelivery(record.id, {
        emailStatus: "SKIPPED",
        emailError: outcome?.error || "SMTP_NOT_CONFIGURED",
        emailSentAt: null,
      });
      return outcome;
    } catch (err) {
      const safeError = sanitizeErrorMessage(err);
      logger.error("Contact notification unexpected error", {
        contactMessageId: record.id,
        error: safeError,
      });
      try {
        await this.contactRepo.updateEmailDelivery(record.id, {
          emailStatus: "FAILED",
          emailError: safeError,
          emailSentAt: null,
        });
      } catch (dbErr) {
        logger.error("Failed to update contact email status", {
          contactMessageId: record.id,
          error: sanitizeErrorMessage(dbErr),
        });
      }
      return { status: "FAILED", error: safeError };
    }
  }
}
