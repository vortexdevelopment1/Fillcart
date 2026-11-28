import { prisma } from "../db/prisma.js";

export class PaymentRepository {
  async createPayment(data, tx = null) {
    const client = tx || prisma;
    return client.payment.create({
      data,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            total: true,
            status: true,
            paymentStatus: true,
          },
        },
      },
    });
  }

  async findPaymentById(id, tx = null) {
    const client = tx || prisma;
    return client.payment.findUnique({
      where: { id },
      include: {
        order: true,
      },
    });
  }

  async findPaymentByIdAndUser(id, userId, tx = null) {
    const client = tx || prisma;
    return client.payment.findFirst({
      where: { id, userId },
      include: {
        order: true,
      },
    });
  }

  async countFailedPaymentsByOrderId(orderId, tx = null) {
    const client = tx || prisma;
    return client.payment.count({
      where: {
        orderId,
        status: "FAILED",
      },
    });
  }

  async updatePayment(id, data, tx = null) {
    const client = tx || prisma;
    return client.payment.update({
      where: { id },
      data,
      include: {
        order: true,
      },
    });
  }

  async cancelActivePendingPayments(orderId, tx = null) {
    const client = tx || prisma;
    return client.payment.updateMany({
      where: {
        orderId,
        status: "OTP_PENDING",
      },
      data: {
        status: "CANCELLED",
      },
    });
  }
}
