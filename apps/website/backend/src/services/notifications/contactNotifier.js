import { createEmailContactNotifier, resolveSmtpConfig } from "./emailContactNotifier.js";
import { createResendContactNotifier, resolveResendConfig } from "./resendContactNotifier.js";

/**
 * Contact notification abstraction.
 * Selects Resend SDK when RESEND_API_KEY is configured, otherwise falls back to SMTP if configured.
 */
export function createContactNotifier(options = {}) {
  if (options.smtpConfig) {
    return createEmailContactNotifier(options);
  }
  if (options.resendConfig) {
    return createResendContactNotifier(options);
  }

  return {
    async notifyNewContactMessage(message) {
      const resendCfg = resolveResendConfig();
      if (resendCfg.apiKey) {
        return createResendContactNotifier(options).notifyNewContactMessage(message);
      }

      const smtpCfg = resolveSmtpConfig();
      if (smtpCfg.host && smtpCfg.receiverEmail) {
        return createEmailContactNotifier(options).notifyNewContactMessage(message);
      }

      return {
        status: "SKIPPED",
        error: "EMAIL_PROVIDER_NOT_CONFIGURED",
      };
    },
  };
}

const defaultContactNotifier = createContactNotifier();

export async function notifyNewContactMessage(message) {
  return defaultContactNotifier.notifyNewContactMessage(message);
}
