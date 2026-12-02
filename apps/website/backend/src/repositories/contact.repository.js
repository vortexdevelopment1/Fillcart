import { prisma } from "../db/prisma.js";

export class ContactRepository {
  async create({ fullName, email, phone, subject, message }) {
    return prisma.contactMessage.create({
      data: {
        fullName,
        email,
        phone: phone || null,
        subject: subject || null,
        message,
        status: "NEW",
        emailStatus: "PENDING",
      },
    });
  }

  async updateEmailDelivery(id, { emailStatus, emailError = null, emailSentAt = null }) {
    return prisma.contactMessage.update({
      where: { id },
      data: {
        emailStatus,
        emailError: emailError || null,
        emailSentAt: emailSentAt || null,
      },
    });
  }

  async findMessagesForEmailResend({ stalePendingBefore, limit = 100 } = {}) {
    const cutoff = stalePendingBefore || new Date(Date.now() - 24 * 60 * 60 * 1000);
    return prisma.contactMessage.findMany({
      where: {
        OR: [
          { emailStatus: "SKIPPED" },
          { emailStatus: "FAILED" },
          {
            emailStatus: "PENDING",
            createdAt: { lt: cutoff },
          },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
  }
}
