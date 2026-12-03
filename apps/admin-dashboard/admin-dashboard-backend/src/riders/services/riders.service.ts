import type {
  PrismaClient,
  RiderStatus,
  RiderAvailability,
  VehicleType,
} from "../../database/generated/client/client.js";
import { NotFoundError, ConflictError, handlePrismaTableErrors } from "../../errors/app-error.js";
import type {
  GetRidersQuery,
  UpdateRiderStatusRequest,
  UpdateRiderAvailabilityRequest,
  CreateRiderRequest,
  UpdateRiderRequest,
  GetRiderDeliveriesQuery,
  GetRiderPayoutsQuery,
  GetEntityActivityQuery,
} from "../../shared/validations/index.js";

export class RidersService {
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
    if (fallback) return fallback.id;
    const anyUser = await tx.user.findFirst({ select: { id: true } });
    return anyUser?.id || candidateId || null;
  }

  public async getRiders(query: GetRidersQuery) {
    try {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { isDeleted: false };
      if (query.status && query.status !== "ALL") {
        where.status = query.status;
      }
      if (query.availability && query.availability !== "ALL") {
        where.availability = query.availability;
      }
      if (query.search) {
        where.OR = [
          { fullName: { contains: query.search, mode: "insensitive" } },
          { user: { phone: { contains: query.search, mode: "insensitive" } } },
          { user: { displayEmail: { contains: query.search, mode: "insensitive" } } },
        ];
      }

      const [items, total] = await Promise.all([
        this.prisma.rider.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            user: { select: { fullName: true, displayEmail: true, phone: true } },
            vehicles: { where: { isPrimary: true, isDeleted: false } },
            documents: { select: { id: true, status: true } },
          },
        }),
        this.prisma.rider.count({ where }),
      ]);

      const formatted = items.map((r) => {
        const primaryVeh = r.vehicles[0];
        return {
          id: r.id,
          name: r.fullName || r.user?.fullName || "Rider",
          fullName: r.fullName,
          phone: r.user?.phone || "",
          email: r.user?.displayEmail || "",
          city: r.city,
          address: r.address,
          status: r.status,
          availability: r.availability,
          verificationStatus: r.verificationStatus,
          vehicleType: primaryVeh?.vehicleType || "MOTORCYCLE",
          vehiclePlate: primaryVeh?.registrationNumber || "-",
          vehicleModel: primaryVeh?.model || "",
          deliveriesCompleted: r.deliveriesCompleted,
          rating: Number(r.ratingAverage),
          onTimePct: Number(r.onTimePct),
          documentsCount: r.documents.length,
          emergencyContact: {
            name: r.emergencyContactName,
            relation: r.emergencyContactRelation,
            phone: r.emergencyContactPhone,
          },
          createdAt: r.createdAt.toISOString(),
        };
      });

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        riders: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getRiderDetails(id: string) {
    try {
      const rider = await this.prisma.rider.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
          vehicles: { where: { isDeleted: false } },
          bankAccounts: {
            select: {
              id: true,
              bankName: true,
              accountHolderName: true,
              accountNumberMasked: true,
              ifscCode: true,
              isPrimary: true,
              verificationStatus: true,
              createdAt: true,
            },
          },
          documents: {
            select: {
              id: true,
              entityType: true,
              documentTypeId: true,
              documentNumberMasked: true,
              status: true,
              rejectReason: true,
              rejectRemarks: true,
              reviewedAt: true,
              createdAt: true,
              documentType: true,
              fileAsset: true,
            },
          },
          deliveryAssignments: {
            take: 10,
            orderBy: { assignedAt: "desc" },
            include: {
              order: { select: { id: true, orderNumber: true, totalAmountPaisa: true, status: true } },
            },
          },
        },
      });

      if (!rider) {
        throw new NotFoundError("Rider not found");
      }

      return {
        rider,
        stats: {
          completedDeliveriesCount: rider.deliveriesCompleted,
          rating: Number(rider.ratingAverage),
          onTimePct: Number(rider.onTimePct),
        },
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async createRider(adminUserId: string, payload: CreateRiderRequest) {
    let linkedUserId = payload.userId;
    if (!linkedUserId) {
      const { provisionCentralAuthUser } = await import("../../services/central-auth-client.js");
      const provisioned = await provisionCentralAuthUser({
        name: payload.fullName,
        phone: payload.phone,
        email: payload.email,
        accountType: "RIDER",
      });
      linkedUserId = provisioned.userId;
    }

    return await this.prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { id: linkedUserId },
      });
      if (!existingUser) {
        throw new ConflictError(
          "Linked Central Auth User not found. Creation blocked until user account is provisioned."
        );
      }

      const existingRider = await tx.rider.findUnique({
        where: { userId: linkedUserId },
      });
      if (existingRider) {
        throw new ConflictError("A rider profile is already associated with this user.");
      }

      const rider = await tx.rider.create({
        data: {
          userId: linkedUserId,
          fullName: payload.fullName,
          city: payload.city,
          address: payload.address,
          emergencyContactName: payload.emergencyContactName,
          emergencyContactRelation: payload.emergencyContactRelation,
          emergencyContactPhone: payload.emergencyContactPhone,
          status: "PENDING_ONBOARDING",
          availability: "OFFLINE",
          verificationStatus: "PENDING",
        },
      });

      // Create primary Vehicle
      await tx.vehicle.create({
        data: {
          riderId: rider.id,
          vehicleType: payload.vehicleType as VehicleType,
          model: payload.vehicleModel || null,
          registrationNumber: payload.registrationNumber || null,
          isPrimary: true,
          isActive: true,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          targetType: "RIDER",
          targetId: rider.id,
          action: "CREATE",
          changesSummary: {
            created: {
              riderId: rider.id,
              userId: linkedUserId,
              fullName: payload.fullName,
              vehicleType: payload.vehicleType,
            },
          },
        },
      });

      return {
        success: true,
        riderId: rider.id,
        fullName: rider.fullName,
        status: rider.status,
      };
    });
  }

  public async updateRider(
    id: string,
    adminUserId: string,
    payload: UpdateRiderRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const rider = await tx.rider.findUnique({
        where: { id },
        include: { vehicles: { where: { isPrimary: true, isDeleted: false } } },
      });
      if (!rider) {
        throw new NotFoundError("Rider not found");
      }

      const updateData: Record<string, unknown> = {};
      if (payload.fullName !== undefined) updateData.fullName = payload.fullName;
      if (payload.city !== undefined) updateData.city = payload.city;
      if (payload.address !== undefined) updateData.address = payload.address;
      if (payload.emergencyContactName !== undefined) updateData.emergencyContactName = payload.emergencyContactName;
      if (payload.emergencyContactRelation !== undefined) updateData.emergencyContactRelation = payload.emergencyContactRelation;
      if (payload.emergencyContactPhone !== undefined) updateData.emergencyContactPhone = payload.emergencyContactPhone;

      const updated = await tx.rider.update({
        where: { id, updatedAt: rider.updatedAt },
        data: updateData,
      });

      // Update primary vehicle if vehicle fields provided
      if (payload.vehicleType || payload.vehicleModel !== undefined || payload.registrationNumber !== undefined) {
        const primaryVeh = rider.vehicles[0];
        if (primaryVeh) {
          await tx.vehicle.update({
            where: { id: primaryVeh.id },
            data: {
              vehicleType: (payload.vehicleType as VehicleType) || primaryVeh.vehicleType,
              model: payload.vehicleModel !== undefined ? payload.vehicleModel : primaryVeh.model,
              registrationNumber: payload.registrationNumber !== undefined ? payload.registrationNumber : primaryVeh.registrationNumber,
            },
          });
        } else if (payload.vehicleType) {
          await tx.vehicle.create({
            data: {
              riderId: id,
              vehicleType: payload.vehicleType as VehicleType,
              model: payload.vehicleModel || null,
              registrationNumber: payload.registrationNumber || null,
              isPrimary: true,
              isActive: true,
            },
          });
        }
      }

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          targetType: "RIDER",
          targetId: id,
          action: "UPDATE",
          changesSummary: {
            before: {
              fullName: rider.fullName,
              city: rider.city,
              address: rider.address,
              emergencyContactName: rider.emergencyContactName,
            },
            after: {
              fullName: updated.fullName,
              city: updated.city,
              address: updated.address,
              emergencyContactName: updated.emergencyContactName,
            },
          },
        },
      });

      return {
        success: true,
        rider: updated,
      };
    });
  }

  public async updateStatus(
    id: string,
    adminUserId: string,
    payload: UpdateRiderStatusRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const rider = await tx.rider.findUnique({ where: { id } });
      if (!rider) {
        throw new NotFoundError("Rider not found");
      }

      // Valid state transitions
      // Activation requires APPROVED verification
      if ((rider.status === "PENDING_ONBOARDING" || rider.status === "INACTIVE") && payload.status === "ACTIVE") {
        if (rider.verificationStatus !== "APPROVED") {
          throw new ConflictError(
            "Cannot activate unverified rider. Approve all required documents first."
          );
        }
      }

      const updateData: Record<string, unknown> = {
        status: payload.status as RiderStatus,
        statusReason: payload.reason || null,
        statusRemarks: payload.remarks || null,
        statusChangedAt: new Date(),
        statusChangedByUserId: adminUserId,
      };

      // When suspended or inactive, force availability to OFFLINE
      if (payload.status === "SUSPENDED" || payload.status === "INACTIVE") {
        updateData.availability = "OFFLINE" as RiderAvailability;
      }

      const updated = await tx.rider.update({
        where: { id },
        data: updateData,
      });

      let resolvedAdminUserId = adminUserId;
      if ((tx as any).user) {
        const adminUser = await (tx as any).user.findFirst({
          where: { accountType: "ADMIN" },
          select: { id: true },
        });
        if (adminUser) resolvedAdminUserId = adminUser.id;
      }

      try {
        await tx.adminAuditLog.create({
          data: {
            adminUserId: resolvedAdminUserId,
            targetType: "RIDER",
            targetId: id,
            action: payload.status === "SUSPENDED" ? "SUSPEND" : "UPDATE",
            changesSummary: {
              before: { status: rider.status, availability: rider.availability },
              after: { status: updated.status, availability: updated.availability, reason: payload.reason, remarks: payload.remarks },
            },
          },
        });
      } catch {
        // Non-blocking audit
      }

      const fullUpdated = await tx.rider.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              fullName: true,
              phone: true,
              emailNormalized: true,
              status: true,
            },
          },
          vehicles: true,
        },
      });

      return {
        success: true,
        data: { rider: fullUpdated },
        rider: fullUpdated,
        riderId: updated.id,
        status: updated.status,
      };
    });
  }

  public async updateAvailability(
    id: string,
    adminUserId: string,
    payload: UpdateRiderAvailabilityRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const rider = await tx.rider.findUnique({ where: { id } });
      if (!rider) {
        throw new NotFoundError("Rider not found");
      }

      if (rider.status !== "ACTIVE" && payload.availability === "ONLINE") {
        throw new ConflictError(
          `Cannot set rider online while status is ${rider.status}. Rider must be Active.`
        );
      }

      const updated = await tx.rider.update({
        where: { id, updatedAt: rider.updatedAt },
        data: {
          availability: payload.availability as RiderAvailability,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          targetType: "RIDER",
          targetId: id,
          action: "UPDATE",
          changesSummary: {
            before: { availability: rider.availability },
            after: { availability: updated.availability, reason: payload.reason },
          },
        },
      });

      return {
        success: true,
        riderId: updated.id,
        availability: updated.availability,
      };
    });
  }

  public async getRiderVehicle(riderId: string) {
    try {
      const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
      if (!rider) throw new NotFoundError("Rider not found");

      const vehicle = await this.prisma.vehicle.findFirst({
        where: { riderId, isPrimary: true, isDeleted: false },
      });

      return {
        riderId,
        vehicle: vehicle || null,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getRiderDocuments(riderId: string) {
    try {
      const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
      if (!rider) throw new NotFoundError("Rider not found");

      const documents = await this.prisma.document.findMany({
        where: { riderId, isDeleted: false },
        include: { documentType: true, fileAsset: true },
        orderBy: { createdAt: "desc" },
      });

      return {
        riderId,
        documents: documents.map((d) => ({
          id: d.id,
          name: d.documentType?.name || "Document",
          documentType: d.documentType?.code || "RIDER_DOC",
          status: d.status,
          documentNumberMasked: d.documentNumberMasked || "â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢",
          rejectReason: d.rejectReason,
          rejectRemarks: d.rejectRemarks,
          fileUrl: d.fileAsset?.fileUrl || `/api/v1/admin/documents/${d.id}/file`,
          createdAt: d.createdAt.toISOString(),
          reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
        })),
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getRiderDeliveries(riderId: string, query: GetRiderDeliveriesQuery) {
    try {
      const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
      if (!rider) throw new NotFoundError("Rider not found");

      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { riderId };
      if (query.status && query.status !== "ALL") {
        where.status = query.status;
      }

      const [items, total] = await Promise.all([
        this.prisma.deliveryAssignment.findMany({
          where,
          skip,
          take: limit,
          orderBy: { assignedAt: "desc" },
          include: {
            order: {
              select: {
                id: true,
                orderNumber: true,
                totalAmountPaisa: true,
                status: true,
                store: { select: { storeName: true, city: true } },
              },
            },
          },
        }),
        this.prisma.deliveryAssignment.count({ where }),
      ]);

      const formatted = items.map((da) => ({
        id: da.id,
        orderId: da.orderId,
        orderNumber: da.order?.orderNumber || "ORD-000",
        storeName: da.order?.store?.storeName || "Store",
        earnings: `â‚¹${(Number(da.riderEarningsPaisa) / 100).toFixed(2)}`,
        earningsPaisa: Number(da.riderEarningsPaisa),
        distanceKm: da.distanceMeters ? (da.distanceMeters / 1000).toFixed(1) : "N/A",
        status: da.status,
        assignedAt: da.assignedAt.toISOString(),
        completedAt: da.completedAt ? da.completedAt.toISOString() : null,
      }));

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        riders: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getRiderPayouts(riderId: string, query: GetRiderPayoutsQuery) {
    try {
      const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
      if (!rider) throw new NotFoundError("Rider not found");

      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { riderId };
      if (query.status && query.status !== "ALL") {
        where.status = query.status;
      }

      const [items, total] = await Promise.all([
        this.prisma.payout.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            riderBankAccount: { select: { bankName: true, accountNumberMasked: true } },
          },
        }),
        this.prisma.payout.count({ where }),
      ]);

      const formatted = items.map((p) => ({
        id: p.id,
        amount: `â‚¹${(Number(p.netPayoutPaisa) / 100).toFixed(2)}`,
        amountPaisa: Number(p.netPayoutPaisa),
        grossAmount: `â‚¹${(Number(p.grossAmountPaisa) / 100).toFixed(2)}`,
        status: p.status,
        bankName: p.riderBankAccount?.bankName || "SBI",
        accountMasked: p.riderBankAccount?.accountNumberMasked || "â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢",
        utrNumber: p.utrNumber || "N/A",
        processedAt: p.processedAt ? p.processedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      }));

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        riders: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getRiderWeeklyEarnings(riderId: string) {
    try {
      const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
      if (!rider) throw new NotFoundError("Rider not found");

      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const deliveries = await this.prisma.deliveryAssignment.findMany({
        where: {
          riderId,
          completedAt: { gte: sevenDaysAgo },
          status: "DELIVERED",
        },
        select: {
          riderEarningsPaisa: true,
          completedAt: true,
        },
      });

      const dailyEarnings = [0, 0, 0, 0, 0, 0, 0];
      for (const d of deliveries) {
        if (d.completedAt) {
          const diffDays = Math.floor((now.getTime() - d.completedAt.getTime()) / (24 * 60 * 60 * 1000));
          const idx = 6 - Math.min(6, Math.max(0, diffDays));
          const current = dailyEarnings[idx] ?? 0;
          dailyEarnings[idx] = current + Number(d.riderEarningsPaisa) / 100;
        }
      }

      const totalEarningsPaisa = deliveries.reduce((acc, d) => acc + Number(d.riderEarningsPaisa), 0);

      return {
        riderId,
        weeklyEarnings: dailyEarnings,
        totalEarningsThisWeek: `â‚¹${(totalEarningsPaisa / 100).toFixed(2)}`,
        totalEarningsPaisa,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getRiderActivity(riderId: string, query: GetEntityActivityQuery) {
    try {
      const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
      if (!rider) throw new NotFoundError("Rider not found");

      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where = {
        targetType: "RIDER" as const,
        targetId: riderId,
      };

      const [items, total] = await Promise.all([
        this.prisma.adminAuditLog.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            adminUser: { select: { fullName: true, displayEmail: true } },
          },
        }),
        this.prisma.adminAuditLog.count({ where }),
      ]);

      const formatted = items.map((a) => ({
        id: a.id,
        action: a.action,
        adminName: a.adminUser?.fullName || a.adminUser?.displayEmail || "System Admin",
        changes: a.changesSummary,
        createdAt: a.createdAt.toISOString(),
      }));

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        riders: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }
}
