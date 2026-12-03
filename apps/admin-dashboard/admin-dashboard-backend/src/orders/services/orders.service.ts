import type { PrismaClient, OrderStatus } from "../../database/generated/client/client.js";
import { NotFoundError, ConflictError, handlePrismaTableErrors } from "../../errors/app-error.js";
import type {
  GetOrdersQuery,
  CancelOrderRequest,
  AssignRiderRequest,
} from "../../shared/validations/index.js";

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY_FOR_PICKUP", "CANCELLED"],
  READY_FOR_PICKUP: ["OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export class OrdersService {
  constructor(private prisma: PrismaClient) {}

  private async resolveAdminUserId(tx: any, candidateId?: string): Promise<string | null> {
    if (!tx?.user) return candidateId || null;
    if (candidateId && candidateId !== "system") {
      const exists = await tx.user.findUnique({
        where: { id: candidateId },
        select: { id: true },
      });
      if (exists) return exists.id;
    }
    const fallback = await tx.user.findFirst({
      where: { accountType: "ADMIN" },
      select: { id: true },
    });
    return fallback?.id || null;
  }

  public async getOrders(query: GetOrdersQuery) {
    try {
      const page = query.page || 1;
      const limit = query.limit || 20;
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { isDeleted: false };
      if (query.status && query.status !== "ALL") {
        where.status = query.status;
      }
      if (query.search) {
        where.OR = [
          { orderNumber: { contains: query.search, mode: "insensitive" } },
          { customerProfile: { user: { fullName: { contains: query.search, mode: "insensitive" } } } },
        ];
      }

      const [items, total] = await Promise.all([
        this.prisma.order.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            customerProfile: {
              include: {
                user: { select: { fullName: true, phone: true, displayEmail: true } },
              },
            },
            store: true,
            deliveryAddress: true,
            cancellationRecord: true,
            refundRecord: true,
            items: {
              select: { productName: true, variantName: true, quantity: true, unitPricePaisa: true, totalPaisa: true },
            },
            deliveryAssignments: {
              take: 1,
              orderBy: { assignedAt: "desc" },
              include: {
                rider: {
                  include: {
                    user: { select: { fullName: true, phone: true } },
                    vehicles: true,
                  },
                },
              },
            },
          },
        }),
        this.prisma.order.count({ where }),
      ]);

      const formatted = items.map((o) => {
        const isCancelled = o.status === "CANCELLED";
        const activeAssignment = !isCancelled ? o.deliveryAssignments[0] : null;

        const customerAddr = o.deliveryAddress
          ? `${o.deliveryAddress.flatHouseNumber ? `${o.deliveryAddress.flatHouseNumber}, ` : ''}${o.deliveryAddress.streetAddress || ''}, ${o.deliveryAddress.city || ''}${o.deliveryAddress.postalCode ? ` - ${o.deliveryAddress.postalCode}` : ''}`
          : "";

        const storeAddr = o.store
          ? `${o.store.addressLine1 || ''}${o.store.addressLine2 ? `, ${o.store.addressLine2}` : ''}, ${o.store.city || ''}${o.store.postalCode ? ` - ${o.store.postalCode}` : ''}`
          : "";

        const itemTotal = Number(o.itemTotalPaisa) / 100;
        const deliveryFee = Number(o.deliveryFeePaisa) / 100;
        const tax = Number(o.taxPaisa) / 100;
        const discount = Number(o.discountPaisa) / 100;
        const calculatedTotal = Math.max(0, itemTotal + deliveryFee + tax - discount);
        const finalTotal = calculatedTotal > 0 ? calculatedTotal : Number(o.totalAmountPaisa) / 100;

        return {
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.customerProfile?.user?.fullName || "Customer",
          customerPhone: o.customerProfile?.user?.phone || "",
          customerEmail: o.customerProfile?.user?.displayEmail || "",
          deliveryAddress: customerAddr,
          storeName: o.store?.storeName || "Merchant Store",
          storePhone: o.store?.phone || "",
          storeAddress: storeAddr,
          itemCount: (o.items || (o as any).orderItems || []).length,
          itemTotal,
          deliveryFee,
          tax,
          discount,
          totalAmount: finalTotal,
          status: o.status,
          paymentStatus: o.paymentStatus,
          paymentMethod: o.paymentMethod,
          isRefunded: o.paymentMethod !== "COD" && (o.isRefunded || o.paymentStatus === "REFUNDED" || Boolean(o.refundRecord)),
          cancelReason: o.cancelReason || o.cancellationRecord?.customReason || null,
          cancelRemarks: o.cancelRemarks || null,
          cancelledBy: o.cancellationRecord?.cancelledByActorType || (isCancelled ? "ADMIN" : null),
          riderName: activeAssignment?.rider?.fullName || activeAssignment?.rider?.user?.fullName || null,
          riderPhone: activeAssignment?.rider?.user?.phone || null,
          riderVehicleType: activeAssignment?.rider?.vehicles?.[0]?.vehicleType || null,
          createdAt: o.createdAt.toISOString(),
        };
      });

      return {
        items: formatted,
        orders: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getOrderDetails(id: string) {
    try {
      const order = await this.prisma.order.findUnique({
        where: { id },
        include: {
          customerProfile: {
            include: {
              user: { select: { id: true, fullName: true, displayEmail: true, phone: true } },
            },
          },
          deliveryAddress: true,
          store: true,
          items: {
            include: {
              variant: {
                include: {
                  product: {
                    include: {
                      category: {
                        include: {
                          taxSlabs: {
                            where: { isActive: true },
                            take: 1,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          deliveryAssignments: {
            include: {
              rider: {
                include: {
                  user: { select: { fullName: true, phone: true } },
                  vehicles: true,
                },
              },
            },
          },
          payment: true,
          cancellationRecord: true,
          refundRecord: true,
          statusHistory: {
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (!order) {
        throw new NotFoundError("Order not found");
      }

      const isCancelled = order.status === "CANCELLED";
      const activeAssignment = !isCancelled ? order.deliveryAssignments[0] : null;

      const customerAddr = order.deliveryAddress
        ? `${order.deliveryAddress.flatHouseNumber ? `${order.deliveryAddress.flatHouseNumber}, ` : ''}${order.deliveryAddress.streetAddress || ''}, ${order.deliveryAddress.city || ''}${order.deliveryAddress.postalCode ? ` - ${order.deliveryAddress.postalCode}` : ''}`
        : "";

      const storeAddr = order.store
        ? `${order.store.addressLine1 || ''}${order.store.addressLine2 ? `, ${order.store.addressLine2}` : ''}, ${order.store.city || ''}${order.store.postalCode ? ` - ${order.store.postalCode}` : ''}`
        : "";

      const formattedItems = (order.items || []).map((it) => {
        const prod = (it as any).variant?.product;
        const taxSlab = prod?.category?.taxSlabs?.[0];

        let gstPercentage = taxSlab ? Number(taxSlab.slabPercentage) : 5;
        if (!taxSlab && prod) {
          const hsn = prod.hsnCode || "";
          const cName = prod.category?.name?.toLowerCase() || "";
          if (cName.includes("fresh") || cName.includes("fruit") || cName.includes("vegetable") || cName.includes("produce") || hsn.startsWith("07") || hsn.startsWith("08")) {
            gstPercentage = 0;
          } else if (cName.includes("instant") || cName.includes("processed") || cName.includes("juice") || cName.includes("pharmacy") || cName.includes("wellness") || hsn.startsWith("21") || hsn.startsWith("20") || hsn.startsWith("30")) {
            gstPercentage = 12;
          } else if (cName.includes("clean") || cName.includes("detergent") || cName.includes("personal") || cName.includes("cosmetic") || cName.includes("snack") || hsn.startsWith("33") || hsn.startsWith("34") || hsn.startsWith("19")) {
            gstPercentage = 18;
          } else if (cName.includes("aerated") || cName.includes("carbonated") || hsn.startsWith("2202")) {
            gstPercentage = 28;
          } else {
            gstPercentage = 5;
          }
        }

        const unitPrice = Number(it.unitPricePaisa) / 100;
        const subtotal = Number(it.subtotalPaisa) / 100;
        const itemTax = it.taxPaisa && Number(it.taxPaisa) > 0
          ? Number(it.taxPaisa) / 100
          : Math.round(subtotal * (gstPercentage / 100) * 100) / 100;

        return {
          id: it.id,
          productName: it.productName,
          variantName: it.variantName,
          unitPrice,
          quantity: it.quantity,
          subtotal,
          tax: itemTax,
          total: subtotal + itemTax,
          hsnCode: prod?.hsnCode || taxSlab?.hsnCode || "1006",
          gstPercentage,
          categoryName: prod?.category?.name || "General",
        };
      });

      const itemTotal = Number(order.itemTotalPaisa) / 100;
      const deliveryFee = Number(order.deliveryFeePaisa) / 100;

      let tax = Number(order.taxPaisa) / 100;
      if (tax === 0 && formattedItems.length > 0) {
        tax = Math.round(formattedItems.reduce((acc, it) => acc + it.tax, 0) * 100) / 100;
      }

      const discount = Number(order.discountPaisa) / 100;
      const calculatedTotal = Math.max(0, itemTotal + deliveryFee + tax - discount);
      const finalTotal = calculatedTotal > 0 ? calculatedTotal : Number(order.totalAmountPaisa) / 100;

      return {
        ...order,
        items: formattedItems.length > 0 ? formattedItems : order.items,
        deliveryAddressFormatted: customerAddr,
        storeAddressFormatted: storeAddr,
        itemTotal,
        deliveryFee,
        tax,
        discount,
        totalAmount: finalTotal,
        isRefunded: order.paymentMethod !== "COD" && (order.isRefunded || order.paymentStatus === "REFUNDED" || Boolean(order.refundRecord)),
        cancelReason: order.cancelReason || order.cancellationRecord?.customReason || null,
        cancelRemarks: order.cancelRemarks || null,
        cancelledBy: order.cancellationRecord?.cancelledByActorType || (isCancelled ? "ADMIN" : null),
        activeRider: activeAssignment?.rider ? {
          id: activeAssignment.rider.id,
          name: activeAssignment.rider.fullName || activeAssignment.rider.user?.fullName || "Assigned Rider",
          phone: activeAssignment.rider.user?.phone || "",
          vehicleType: activeAssignment.rider.vehicles?.[0]?.vehicleType || "Motorcycle",
        } : null,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async cancelOrder(
    id: string,
    adminUserId: string,
    payload: CancelOrderRequest
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // 1. Concurrency read & state validation
        const currentOrder = await tx.order.findUnique({ where: { id } });
        if (!currentOrder) {
          throw new NotFoundError("Order not found");
        }

        // Reject illegal transitions with 409
        if (currentOrder.status === "DELIVERED") {
          throw new ConflictError("Cannot cancel an order that has already been delivered");
        }
        if (currentOrder.status === "CANCELLED") {
          throw new ConflictError("Order is already cancelled");
        }

        if (!payload.reason || payload.reason.trim().length < 3) {
          throw new ConflictError("Cancellation reason is required (minimum 3 characters)");
        }

        const actorUserId = await this.resolveAdminUserId(tx, adminUserId);

        // 2. Unassign and cancel active delivery assignments so rider is freed
        await tx.deliveryAssignment.updateMany({
          where: {
            orderId: id,
            status: { in: ["PENDING_ACCEPTANCE", "ACCEPTED", "ARRIVED_AT_STORE", "PICKED_UP"] },
          },
          data: {
            status: "CANCELLED",
          },
        });

        // 3. Row lock / concurrency check against double submits
        const isCod = currentOrder.paymentMethod === "COD";
        const isPaid = (currentOrder.paymentStatus as string) === "PAID" || currentOrder.paymentStatus === "CAPTURED" || currentOrder.paymentStatus === "AUTHORIZED";
        const willRefund = Boolean(payload.triggerRefund && isPaid && !isCod);

        const updated = await tx.order.update({
          where: {
            id,
            updatedAt: currentOrder.updatedAt,
          },
          data: {
            status: "CANCELLED",
            cancelReason: payload.reason,
            cancelRemarks: payload.remarks || null,
            cancelledAt: new Date(),
            isRefunded: willRefund,
            paymentStatus: willRefund ? "REFUNDED" : currentOrder.paymentStatus,
          },
        });

        // 4. OrderCancellation audit record with actor type
        await tx.orderCancellation.upsert({
          where: { orderId: id },
          update: {
            customReason: payload.reason,
          },
          create: {
            orderId: id,
            cancelledByActorType: actorUserId ? "USER" : "SYSTEM_CLI",
            cancelledByUserId: actorUserId,
            reasonCode: "ADMIN_OVERRIDE",
            customReason: payload.reason,
          },
        });

        // 5. OrderStatusHistory entry
        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            fromStatus: currentOrder.status,
            toStatus: "CANCELLED",
            triggeredByActorType: actorUserId ? "USER" : "SYSTEM_CLI",
            triggeredByUserId: actorUserId,
            reason: payload.reason,
            metadata: { remarks: payload.remarks, riderUnassigned: true },
          },
        });

        // 6. Refund trigger: Creates a RefundRecord
        let refundRecordId: string | null = null;
        if (willRefund) {
          const refund = await tx.refundRecord.upsert({
            where: { orderId: id },
            update: {
              status: "SUCCESS",
              processedByUserId: actorUserId,
              processedAt: new Date(),
            },
            create: {
              orderId: id,
              customerProfileId: currentOrder.customerProfileId,
              amountPaisa: currentOrder.totalAmountPaisa,
              status: "SUCCESS",
              reason: "ORDER_CANCELLED",
              processedByUserId: actorUserId,
              processedAt: new Date(),
            },
          });
          refundRecordId = refund.id;
        }

        // 7. AdminAuditLog entry with before and after in the same transaction
        if (actorUserId) {
          await tx.adminAuditLog.create({
            data: {
              adminUserId: actorUserId,
              targetType: "ORDER",
              targetId: id,
              action: "UPDATE",
              changesSummary: {
                before: {
                  status: currentOrder.status,
                  cancelledAt: currentOrder.cancelledAt,
                  cancelReason: currentOrder.cancelReason,
                },
                after: {
                  status: "CANCELLED",
                  cancelledAt: updated.cancelledAt,
                  cancelReason: payload.reason,
                  refundRecordId,
                  riderUnassigned: true,
                },
              },
            },
          });
        }

        return {
          success: true,
          orderId: updated.id,
          status: updated.status,
          refundInitiated: willRefund,
        };
      });
    } catch (err: unknown) {
      const error = err as { code?: string; message?: string };
      if (error.code === "P2025" || error.message?.includes("P2025")) {
        throw new ConflictError("Order was modified concurrently. Please refresh.");
      }
      throw err;
    }
  }

  public async refundOrder(
    id: string,
    adminUserId: string,
    payload?: { reason?: string }
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const currentOrder = await tx.order.findUnique({
          where: { id },
          include: { refundRecord: true, payment: true },
        });
        if (!currentOrder) {
          throw new NotFoundError("Order not found");
        }
        if (currentOrder.status !== "CANCELLED") {
          throw new ConflictError("Only cancelled orders are eligible for refund");
        }
        if (currentOrder.isRefunded || (currentOrder.refundRecord?.status as string) === "SUCCESS") {
          throw new ConflictError("Order has already been refunded");
        }
        const isPaid =
          (currentOrder.paymentStatus as string) === "PAID" ||
          currentOrder.paymentStatus === "CAPTURED" ||
          currentOrder.paymentStatus === "AUTHORIZED" ||
          currentOrder.payment?.status === "CAPTURED";
        if (!isPaid) {
          throw new ConflictError("Cannot refund an order that was not paid");
        }

        const actorUserId = await this.resolveAdminUserId(tx, adminUserId);

        const refundReason = payload?.reason?.trim() || "Admin issued full refund for cancelled order";

        const calcPaisa = (currentOrder.itemTotalPaisa || 0n) + (currentOrder.deliveryFeePaisa || 0n) + (currentOrder.taxPaisa || 0n) - (currentOrder.discountPaisa || 0n);
        const refundAmountPaisa = calcPaisa > 0n ? calcPaisa : currentOrder.totalAmountPaisa;

        const refund = await tx.refundRecord.upsert({
          where: { orderId: id },
          update: {
            status: "SUCCESS",
            amountPaisa: refundAmountPaisa,
            processedByUserId: actorUserId,
            processedAt: new Date(),
          },
          create: {
            orderId: id,
            customerProfileId: currentOrder.customerProfileId,
            amountPaisa: refundAmountPaisa,
            status: "SUCCESS",
            reason: "ORDER_CANCELLED",
            processedByUserId: actorUserId,
            processedAt: new Date(),
          },
        });

        const updated = await tx.order.update({
          where: { id },
          data: {
            isRefunded: true,
            paymentStatus: "REFUNDED",
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            fromStatus: currentOrder.status,
            toStatus: currentOrder.status,
            triggeredByActorType: actorUserId ? "USER" : "SYSTEM_CLI",
            triggeredByUserId: actorUserId,
            reason: `Full refund of â‚¹${Number(refundAmountPaisa) / 100} issued (${refundReason})`,
            metadata: {
              action: "REFUND_ORDER",
              refundId: refund.id,
              amount: Number(refundAmountPaisa) / 100,
            },
          },
        });

        if (actorUserId) {
          await tx.adminAuditLog.create({
            data: {
              adminUserId: actorUserId,
              targetType: "ORDER",
              targetId: id,
              action: "UPDATE",
              changesSummary: {
                action: "REFUND_ORDER",
                amountPaisa: refundAmountPaisa.toString(),
                refundId: refund.id,
                orderNumber: currentOrder.orderNumber,
              },
            },
          });
        }

        return {
          success: true,
          orderId: updated.id,
          refundId: refund.id,
          amount: Number(refundAmountPaisa) / 100,
          refundAmount: Number(refundAmountPaisa) / 100,
          status: "REFUNDED",
        };
      });
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  public async updateOrderStatus(
    id: string,
    adminUserId: string,
    payload: { status: OrderStatus; reason?: string }
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const currentOrder = await tx.order.findUnique({ where: { id } });
      if (!currentOrder) {
        throw new NotFoundError("Order not found");
      }

      if (currentOrder.status === "DELIVERED") {
        throw new ConflictError("Cannot change status of a delivered order");
      }
      if (currentOrder.status === "CANCELLED") {
        throw new ConflictError("Cannot change status of a cancelled order");
      }

      const allowedTransitions = ORDER_STATUS_TRANSITIONS[currentOrder.status] || [];
      if (!allowedTransitions.includes(payload.status)) {
        throw new ConflictError(
          `Invalid status transition from ${currentOrder.status} to ${payload.status}`
        );
      }

      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);

      const updated = await tx.order.update({
        where: { id },
        data: { status: payload.status },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: currentOrder.status,
          toStatus: payload.status,
          triggeredByActorType: actorUserId ? "USER" : "SYSTEM_CLI",
          triggeredByUserId: actorUserId,
          reason: payload.reason || `Status updated to ${payload.status}`,
        },
      });

      if (actorUserId) {
        await tx.adminAuditLog.create({
          data: {
            adminUserId: actorUserId,
            targetType: "ORDER",
            targetId: id,
            action: "UPDATE",
            changesSummary: {
              before: { status: currentOrder.status },
              after: { status: payload.status },
            },
          },
        });
      }

      return {
        success: true,
        orderId: updated.id,
        status: updated.status,
      };
    });
  }

  public async assignRider(
    id: string,
    adminUserId: string,
    payload: AssignRiderRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      // 1. Fetch current order
      const currentOrder = await tx.order.findUnique({ where: { id } });
      if (!currentOrder) {
        throw new NotFoundError("Order not found");
      }

      // Reject illegal transitions with 409
      if (currentOrder.status === "DELIVERED") {
        throw new ConflictError("Cannot assign a rider to a delivered order");
      }
      if (currentOrder.status === "CANCELLED") {
        throw new ConflictError("Cannot assign a rider to a cancelled order");
      }

      // 2. Validate rider exists and is active
      const rider = await tx.rider.findUnique({
        where: { id: payload.riderId },
      });
      if (!rider) {
        throw new NotFoundError("Rider not found");
      }
      if (rider.status === "SUSPENDED" || rider.status === "INACTIVE") {
        throw new ConflictError(`Rider is not available (status: ${rider.status})`);
      }

      // 3. Concurrency check: Ensure no duplicate assignment to same rider
      const activeAssignment = await tx.deliveryAssignment.findFirst({
        where: {
          orderId: id,
          status: { in: ["PENDING_ACCEPTANCE", "ACCEPTED", "ARRIVED_AT_STORE", "PICKED_UP"] },
        },
      });
      if (activeAssignment && activeAssignment.riderId === payload.riderId) {
        throw new ConflictError("Order is already assigned to this rider");
      }

      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);

      // 4. Create new DeliveryAssignment
      const assignment = await tx.deliveryAssignment.create({
        data: {
          orderId: id,
          riderId: payload.riderId,
          status: "PENDING_ACCEPTANCE",
          assignedByMode: "MANUAL",
          assignedByUserId: actorUserId,
        },
      });

      // 5. Assigning a rider does not arbitrarily advance merchant order status.
      // Order status remains currentOrder.status unless state machine permits a transition.
      const newOrderStatus = currentOrder.status;

      // 6. OrderStatusHistory entry
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: currentOrder.status,
          toStatus: newOrderStatus,
          triggeredByActorType: actorUserId ? "USER" : "SYSTEM_CLI",
          triggeredByUserId: actorUserId,
          reason: `Rider assigned manually: ${rider.fullName} (${payload.riderId})`,
          metadata: {
            action: "ASSIGN_RIDER",
            riderId: payload.riderId,
            assignmentId: assignment.id,
            assignmentStatus: assignment.status,
            notes: payload.notes || null,
          },
        },
      });

      // 7. AdminAuditLog entry with before and after in the same transaction
      if (actorUserId) {
        await tx.adminAuditLog.create({
          data: {
            adminUserId: actorUserId,
            targetType: "ORDER",
            targetId: id,
            action: "UPDATE",
            changesSummary: {
              before: {
                assignedRiderId: activeAssignment?.riderId || null,
                orderStatus: currentOrder.status,
              },
              after: {
                assignedRiderId: payload.riderId,
                orderStatus: newOrderStatus,
                assignmentId: assignment.id,
                assignmentStatus: assignment.status,
              },
            },
          },
        });
      }

      return {
        success: true,
        orderId: id,
        riderId: assignment.riderId,
        orderStatus: newOrderStatus,
        status: assignment.status,
        assignment: {
          id: assignment.id,
          riderId: assignment.riderId,
          status: assignment.status,
        },
      };
    });
  }

  public async getOrderStats() {
    try {
      const [totalOrders, deliveredCount, cancelledCount, inProgressCount, refundCount] = await Promise.all([
        this.prisma.order.count(),
        this.prisma.order.count({ where: { status: "DELIVERED" } }),
        this.prisma.order.count({ where: { status: "CANCELLED" } }),
        this.prisma.order.count({
          where: {
            status: { in: ["PLACED", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"] },
          },
        }),
        this.prisma.order.count({
          where: {
            OR: [{ isRefunded: true }, { paymentStatus: "REFUNDED" }],
          },
        }),
      ]);

      return {
        success: true,
        stats: {
          totalOrders,
          delivered: deliveredCount,
          cancelled: cancelledCount,
          inProgress: inProgressCount,
          refundIssued: refundCount,
        },
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }
}
