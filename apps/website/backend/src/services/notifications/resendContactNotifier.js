import { Resend } from "resend";
import { env } from "../../config/env.js";
import {
  buildContactEmailContent,
  sanitizeErrorMessage,
  sanitizeHeaderValue,
} from "./emailContactNotifier.js";

const EMAIL_TIMEOUT_MS = 10000;

function normalizeEnvString(value) {
  const trimmed = String(value ?? "").trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Resolves Resend credentials and sender/recipient config strictly from env or explicit overrides.
 * Never invents missing email addresses, never falls back to unverified Gmail senders, and never exposes credentials.
 */
export function resolveResendConfig(overrides = {}) {
  const apiKey = normalizeEnvString(overrides.apiKey ?? env.RESEND_API_KEY);
  const contactEmail = normalizeEnvString(overrides.contactEmail ?? env.CONTACT_EMAIL);
  const fromEmail = normalizeEnvString(overrides.fromEmail ?? env.RESEND_FROM_EMAIL);

  return {
    apiKey,
    contactEmail,
    fromEmail,
  };
}

/**
 * Creates a Resend SDK-backed ContactNotifier implementation.
 */
export function createResendContactNotifier({
  resendConfig,
  ResendClient = Resend,
  timeoutMs = EMAIL_TIMEOUT_MS,
} = {}) {
  return {
    async notifyNewContactMessage(message) {
      const cfg = resolveResendConfig(resendConfig);

      if (!cfg.apiKey) {
        return {
          status: "SKIPPED",
          error: "RESEND_API_KEY_NOT_CONFIGURED",
        };
      }

      if (!cfg.contactEmail || !cfg.fromEmail) {
        const missing = [];
        if (!cfg.contactEmail) missing.push("CONTACT_EMAIL");
        if (!cfg.fromEmail) missing.push("RESEND_FROM_EMAIL");
        return {
          status: "SKIPPED",
          error: `RESEND_CONFIG_INCOMPLETE: missing ${missing.join(", ")}`,
        };
      }

      const client = new ResendClient(cfg.apiKey);
      const { subject, replyTo, text, html } = buildContactEmailContent(message);

      let timeoutHandle;
      try {
        const result = await Promise.race([
          client.emails.send({
            from: sanitizeHeaderValue(cfg.fromEmail),
            to: [sanitizeHeaderValue(cfg.contactEmail)],
            replyTo,
            subject,
            text,
            html,
          }),
          new Promise((_, reject) => {
            timeoutHandle = setTimeout(() => {
              const timeoutErr = new Error("Resend notification timed out");
              timeoutErr.code = "ETIMEDOUT";
              reject(timeoutErr);
            }, timeoutMs);
          }),
        ]);

        if (result?.error) {
          return {
            status: "FAILED",
            error: sanitizeErrorMessage(result.error),
          };
        }

        if (!result?.data?.id) {
          return {
            status: "FAILED",
            error: "RESEND_NO_MESSAGE_ID_RETURNED",
          };
        }

        return {
          status: "SENT",
          sentAt: new Date(),
          providerId: result.data.id,
          error: null,
        };
      } catch (err) {
        return {
          status: "FAILED",
          error: sanitizeErrorMessage(err),
        };
      } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      }
    },
  };
}
