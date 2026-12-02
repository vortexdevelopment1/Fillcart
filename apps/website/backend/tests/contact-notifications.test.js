import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import request from "supertest";

const { sendMailMock, createTransportMock, resendSendMock, ResendMock } = vi.hoisted(() => {
  const sendMail = vi.fn().mockResolvedValue({ messageId: "mock-msg-id" });
  const createTransport = vi.fn(() => ({
    sendMail,
    close: vi.fn(),
  }));
  const resendSend = vi.fn().mockResolvedValue({ data: { id: "resend-msg-123" }, error: null });
  const ResendCtor = vi.fn(() => ({
    emails: { send: resendSend },
  }));
  return {
    sendMailMock: sendMail,
    createTransportMock: createTransport,
    resendSendMock: resendSend,
    ResendMock: ResendCtor,
  };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: createTransportMock,
  },
}));

vi.mock("resend", () => ({
  Resend: ResendMock,
}));

import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { env } from "../src/config/env.js";
import { logger } from "../src/utils/logger.js";
import {
  buildContactEmailContent,
  createEmailContactNotifier,
} from "../src/services/notifications/emailContactNotifier.js";
import { createResendContactNotifier } from "../src/services/notifications/resendContactNotifier.js";
import { ContactService } from "../src/services/contact.service.js";
import { resendContactEmails } from "../scripts/resend-contact-emails.js";

async function waitForContactEmailStatus(id, expectedStatus, timeoutMs = 2000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const row = await prisma.contactMessage.findUnique({ where: { id } });
    if (row && row.emailStatus === expectedStatus) {
      return row;
    }
    await new Promise((r) => setTimeout(r, 25));
  }
  return prisma.contactMessage.findUnique({ where: { id } });
}

describe("Contact Notifications & Resend Flow", () => {
  const createdIds = [];
  const originalSmtp = {
    SMTP_HOST: env.SMTP_HOST,
    SMTP_PORT: env.SMTP_PORT,
    SMTP_SECURE: env.SMTP_SECURE,
    SMTP_USER: env.SMTP_USER,
    SMTP_PASS: env.SMTP_PASS,
    SMTP_FROM: env.SMTP_FROM,
    CONTACT_RECEIVER_EMAIL: env.CONTACT_RECEIVER_EMAIL,
    RESEND_API_KEY: env.RESEND_API_KEY,
    CONTACT_EMAIL: env.CONTACT_EMAIL,
    RESEND_FROM_EMAIL: env.RESEND_FROM_EMAIL,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sendMailMock.mockResolvedValue({ messageId: "mock-msg-id" });
    resendSendMock.mockResolvedValue({ data: { id: "resend-msg-123" }, error: null });
    Object.assign(env, originalSmtp);
  });

  afterAll(async () => {
    Object.assign(env, originalSmtp);
    if (createdIds.length > 0) {
      await prisma.contactMessage.deleteMany({
        where: { id: { in: createdIds } },
      });
    }
  });

  describe("Email formatting & HTML escaping", () => {
    it("escapes user HTML in HTML body, strips CR/LF in headers, and sets replyTo & plain text", () => {
      const createdAt = new Date("2026-12-02T10:00:00.000Z");
      const content = buildContactEmailContent({
        id: "msg-123",
        fullName: 'Alice <script>alert("xss")</script>',
        email: "alice@example.com\r\nBcc:evil@example.com",
        phone: "+91 9876543210",
        subject: "Help & Support\r\nInjected: header",
        message: "Hello <b>team</b>\nLine 2 & 'quote'",
        createdAt,
      });

      expect(content.subject).toBe("[FillCarts Contact] Help & Support Injected: header");
      expect(content.subject).not.toMatch(/[\r\n]/);
      expect(content.replyTo).toBe("alice@example.com Bcc:evil@example.com");
      expect(content.replyTo).not.toMatch(/[\r\n]/);

      expect(content.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
      expect(content.html).toContain("&lt;b&gt;team&lt;/b&gt;<br />Line 2 &amp; &#39;quote&#39;");
      expect(content.html).toContain("msg-123");
      expect(content.html).toContain("2026-12-02T10:00:00.000Z");

      expect(content.text).toContain("Message ID: msg-123");
      expect(content.text).toContain("2026-12-02T10:00:00.000Z");
      expect(content.text).toContain("Hello <b>team</b>");
    });

    it("does not log message body or SMTP secrets on email failure", async () => {
      const errSpy = vi.spyOn(logger, "error").mockImplementation(() => {});
      const secretBody = "TOP_SECRET_USER_MESSAGE_DO_NOT_LOG";
      const notifier = {
        notifyNewContactMessage: vi.fn().mockRejectedValue(new Error("ECONNREFUSED 127.0.0.1:587")),
      };
      const fakeRepo = {
        create: vi.fn().mockResolvedValue({
          id: "msg-secret-test",
          fullName: "Secret Tester",
          email: "secret@example.com",
          message: secretBody,
        }),
        updateEmailDelivery: vi.fn().mockResolvedValue({}),
      };

      const service = new ContactService({ contactRepo: fakeRepo, notifier });
      await service.createMessage({
        fullName: "Secret Tester",
        email: "secret@example.com",
        message: secretBody,
      });
      await service.lastNotificationPromise;

      expect(fakeRepo.updateEmailDelivery).toHaveBeenCalledWith(
        "msg-secret-test",
        expect.objectContaining({ emailStatus: "FAILED" })
      );
      const loggedStr = JSON.stringify(errSpy.mock.calls);
      expect(loggedStr).not.toContain(secretBody);
      errSpy.mockRestore();
    });
  });

  describe("Notifier SMTP configuration behavior", () => {
    it("returns SKIPPED when SMTP config is absent without invoking nodemailer", async () => {
      const notifier = createEmailContactNotifier({
        smtpConfig: { host: "", receiverEmail: "" },
      });
      const res = await notifier.notifyNewContactMessage({
        id: "m1",
        fullName: "Tester",
        email: "t@example.com",
        message: "Please check this message.",
      });

      expect(res.status).toBe("SKIPPED");
      expect(createTransportMock).not.toHaveBeenCalled();
    });

    it("returns SENT when SMTP configured and sendMail resolves", async () => {
      const notifier = createEmailContactNotifier({
        smtpConfig: {
          host: "smtp.example.test",
          port: 587,
          secure: false,
          from: "noreply@fillcarts.test",
          receiverEmail: "support@fillcarts.test",
        },
      });
      const res = await notifier.notifyNewContactMessage({
        id: "m2",
        fullName: "Tester",
        email: "user@example.com",
        subject: "Delivery question",
        message: "Order status inquiry message.",
      });

      expect(res.status).toBe("SENT");
      expect(sendMailMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("Notifier Resend configuration behavior", () => {
    it("returns SKIPPED when RESEND_API_KEY is absent", async () => {
      const notifier = createResendContactNotifier({
        resendConfig: { apiKey: "", contactEmail: "ops@fillcarts.test", fromEmail: "FillCarts <contact@fillcarts.test>" },
      });
      const res = await notifier.notifyNewContactMessage({
        id: "r1",
        fullName: "Tester",
        email: "t@example.com",
        message: "Test contact message.",
      });

      expect(res.status).toBe("SKIPPED");
      expect(res.error).toBe("RESEND_API_KEY_NOT_CONFIGURED");
      expect(resendSendMock).not.toHaveBeenCalled();
    });

    it("returns SKIPPED without inventing values when CONTACT_EMAIL or RESEND_FROM_EMAIL is missing", async () => {
      const notifier = createResendContactNotifier({
        resendConfig: { apiKey: "re_test_key_placeholder", contactEmail: "", fromEmail: "" },
      });
      const res = await notifier.notifyNewContactMessage({
        id: "r2",
        fullName: "Tester",
        email: "t@example.com",
        message: "Missing recipient and sender email.",
      });

      expect(res.status).toBe("SKIPPED");
      expect(res.error).toContain("CONTACT_EMAIL");
      expect(res.error).toContain("RESEND_FROM_EMAIL");
      expect(resendSendMock).not.toHaveBeenCalled();
    });

    it("sends email via Resend SDK using exact RESEND_FROM_EMAIL sender and CONTACT_EMAIL recipient (never visitor Gmail)", async () => {
      const notifier = createResendContactNotifier({
        resendConfig: {
          apiKey: "re_test_key_placeholder",
          contactEmail: "team@fillcarts.test",
          fromEmail: "Fillcart <onboarding@resend.dev>",
        },
      });
      const res = await notifier.notifyNewContactMessage({
        id: "r3",
        fullName: "Kashish",
        email: "kishuraghuwanshi@gmail.com",
        phone: "9876543210",
        subject: "Support Request",
        message: "Checking order delivery slot.",
      });

      expect(res.status).toBe("SENT");
      expect(res.providerId).toBe("resend-msg-123");
      expect(ResendMock).toHaveBeenCalledWith("re_test_key_placeholder");
      expect(resendSendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          from: "Fillcart <onboarding@resend.dev>",
          to: ["team@fillcarts.test"],
          replyTo: "kishuraghuwanshi@gmail.com",
          subject: "[FillCarts Contact] Support Request",
        })
      );
    });

    it("handles Resend SDK error objects safely and redacts any re_* tokens", async () => {
      resendSendMock.mockResolvedValueOnce({
        data: null,
        error: { name: "validation_error", message: "Invalid key re_secret12345" },
      });
      const notifier = createResendContactNotifier({
        resendConfig: {
          apiKey: "re_secret12345",
          contactEmail: "team@fillcarts.test",
          fromEmail: "FillCarts <contact@fillcarts.test>",
        },
      });
      const res = await notifier.notifyNewContactMessage({
        id: "r4",
        fullName: "Tester",
        email: "t@example.com",
        message: "Trigger resend error response.",
      });

      expect(res.status).toBe("FAILED");
      expect(res.error).toContain("validation_error");
      expect(res.error).not.toContain("re_secret12345");
    });
  });

  describe("Resend script logic (resendContactEmails)", () => {
    it("queries SKIPPED, FAILED, and >1d PENDING oldest-first, supports --dry-run and updates statuses", async () => {
      const baseTime = new Date("2026-12-02T12:00:00.000Z");
      const twoDaysAgo = new Date(baseTime.getTime() - 48 * 60 * 60 * 1000);
      const oneHourAgo = new Date(baseTime.getTime() - 60 * 60 * 1000);

      const skippedRow = await prisma.contactMessage.create({
        data: {
          fullName: "Oldest Skipped",
          email: "skipped@example.com",
          subject: "Skipped Msg",
          message: "This message was skipped earlier.",
          emailStatus: "SKIPPED",
          createdAt: twoDaysAgo,
        },
      });
      const failedRow = await prisma.contactMessage.create({
        data: {
          fullName: "Failed Row",
          email: "failed@example.com",
          subject: "Failed Msg",
          message: "This message failed earlier.",
          emailStatus: "FAILED",
          emailError: "ETIMEDOUT",
          createdAt: new Date(twoDaysAgo.getTime() + 1000),
        },
      });
      const stalePendingRow = await prisma.contactMessage.create({
        data: {
          fullName: "Stale Pending",
          email: "stale@example.com",
          subject: "Stale Pending Msg",
          message: "Pending for more than a day.",
          emailStatus: "PENDING",
          createdAt: twoDaysAgo,
        },
      });
      const freshPendingRow = await prisma.contactMessage.create({
        data: {
          fullName: "Fresh Pending",
          email: "fresh@example.com",
          subject: "Fresh Pending Msg",
          message: "Created recently, should not be resent yet.",
          emailStatus: "PENDING",
          createdAt: oneHourAgo,
        },
      });

      createdIds.push(skippedRow.id, failedRow.id, stalePendingRow.id, freshPendingRow.id);

      const notifier = {
        notifyNewContactMessage: vi.fn().mockResolvedValue({
          status: "SENT",
          sentAt: new Date(),
        }),
      };

      // 1. Dry-run should not send emails or mutate DB
      const drySummary = await resendContactEmails({
        dryRun: true,
        now: baseTime,
        notifier,
      });

      expect(drySummary.dryRun).toBe(true);
      expect(drySummary.messageIds).toContain(skippedRow.id);
      expect(drySummary.messageIds).toContain(failedRow.id);
      expect(drySummary.messageIds).toContain(stalePendingRow.id);
      expect(drySummary.messageIds).not.toContain(freshPendingRow.id);
      expect(notifier.notifyNewContactMessage).not.toHaveBeenCalled();

      // Verify oldest-first order among our eligible rows
      const eligibleSlice = drySummary.messageIds.filter((id) =>
        [skippedRow.id, failedRow.id, stalePendingRow.id].includes(id)
      );
      expect(eligibleSlice.indexOf(skippedRow.id)).toBeLessThan(
        eligibleSlice.indexOf(failedRow.id)
      );

      // 2. Real run should send eligible rows and update DB to SENT
      const realSummary = await resendContactEmails({
        dryRun: false,
        now: baseTime,
        notifier,
      });

      expect(realSummary.sent).toBeGreaterThanOrEqual(3);
      expect(notifier.notifyNewContactMessage).toHaveBeenCalled();

      const updatedSkipped = await prisma.contactMessage.findUnique({ where: { id: skippedRow.id } });
      const updatedFailed = await prisma.contactMessage.findUnique({ where: { id: failedRow.id } });
      const updatedStale = await prisma.contactMessage.findUnique({ where: { id: stalePendingRow.id } });
      const untouchedFresh = await prisma.contactMessage.findUnique({ where: { id: freshPendingRow.id } });

      expect(updatedSkipped.emailStatus).toBe("SENT");
      expect(updatedFailed.emailStatus).toBe("SENT");
      expect(updatedStale.emailStatus).toBe("SENT");
      expect(untouchedFresh.emailStatus).toBe("PENDING");
    });
  });

  describe("POST /api/v1/contact API integration & rate limiting", () => {
    it("1) saves message, sends email via Resend in background using RESEND_FROM_EMAIL & CONTACT_EMAIL, updates status to SENT", async () => {
      env.RESEND_API_KEY = "re_test_key_placeholder";
      env.CONTACT_EMAIL = "vortexcubesdevelopment@gmail.com";
      env.RESEND_FROM_EMAIL = "Fillcart <onboarding@resend.dev>";
      env.SMTP_FROM = "kishuraghuwanshi@gmail.com";

      const res = await request(app).post("/api/v1/contact").send({
        fullName: "Ravi Kumar",
        email: "kishuraghuwanshi@gmail.com",
        phone: "+91 9876543210",
        subject: "Order Issue",
        message: "Please help me check my delivery address status.",
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const id = res.body.data.id;
      createdIds.push(id);

      const saved = await waitForContactEmailStatus(id, "SENT");
      expect(saved.status).toBe("NEW");
      expect(saved.emailStatus).toBe("SENT");
      expect(saved.emailSentAt).not.toBeNull();
      expect(saved.emailError).toBeNull();
      expect(resendSendMock).toHaveBeenCalledTimes(1);
      expect(resendSendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          from: "Fillcart <onboarding@resend.dev>",
          to: ["vortexcubesdevelopment@gmail.com"],
          replyTo: "kishuraghuwanshi@gmail.com",
        })
      );
    });

    it("2) returns 201 and marks FAILED in DB when Resend delivery fails", async () => {
      const errSpy = vi.spyOn(logger, "error").mockImplementation(() => {});
      env.RESEND_API_KEY = "re_test_key_placeholder";
      env.CONTACT_EMAIL = "ops@fillcarts.test";
      env.RESEND_FROM_EMAIL = "FillCarts <contact@fillcarts.test>";
      resendSendMock.mockResolvedValueOnce({
        data: null,
        error: { name: "application_error", message: "Upstream delivery rejected" },
      });

      const res = await request(app).post("/api/v1/contact").send({
        fullName: "Meena Verma",
        email: "meena@example.com",
        subject: "Refund Inquiry",
        message: "Checking refund timeline for cancelled order.",
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const id = res.body.data.id;
      createdIds.push(id);

      const saved = await waitForContactEmailStatus(id, "FAILED");
      expect(saved.status).toBe("NEW");
      expect(saved.emailStatus).toBe("FAILED");
      expect(saved.emailError).toContain("application_error");
      errSpy.mockRestore();
    });

    it("3) returns 201 and marks SKIPPED in DB when neither Resend nor SMTP is fully configured", async () => {
      env.RESEND_API_KEY = undefined;
      env.CONTACT_EMAIL = undefined;
      env.RESEND_FROM_EMAIL = undefined;
      env.SMTP_HOST = undefined;
      env.CONTACT_RECEIVER_EMAIL = undefined;

      const res = await request(app).post("/api/v1/contact").send({
        fullName: "Anil Gupta",
        email: "anil@example.com",
        subject: "Partnership",
        message: "Interested in partnering with FillCarts.",
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const id = res.body.data.id;
      createdIds.push(id);

      const saved = await waitForContactEmailStatus(id, "SKIPPED");
      expect(saved.status).toBe("NEW");
      expect(saved.emailStatus).toBe("SKIPPED");
      expect(sendMailMock).not.toHaveBeenCalled();
      expect(resendSendMock).not.toHaveBeenCalled();
    });

    it("4) enforces per-IP rate limit (429 RATE_LIMITED after 5 requests)", async () => {
      env.RESEND_API_KEY = undefined;
      env.SMTP_HOST = undefined;
      env.CONTACT_RECEIVER_EMAIL = undefined;

      // Requests 1-3 already ran above; 4th & 5th succeed, 6th triggers 429
      for (let i = 0; i < 2; i++) {
        const okRes = await request(app).post("/api/v1/contact").send({
          fullName: `Rate User ${i}`,
          email: `rate${i}@example.com`,
          subject: "General",
          message: "Testing contact endpoint rate limit budget.",
        });
        expect(okRes.status).toBe(201);
        createdIds.push(okRes.body.data.id);
      }

      const limitedRes = await request(app).post("/api/v1/contact").send({
        fullName: "Rate Blocked",
        email: "blocked@example.com",
        subject: "General",
        message: "This 6th request should be rate limited.",
      });

      expect(limitedRes.status).toBe(429);
      expect(limitedRes.body.success).toBe(false);
      expect(limitedRes.body.error.code).toBe("RATE_LIMITED");
    });
  });
});
