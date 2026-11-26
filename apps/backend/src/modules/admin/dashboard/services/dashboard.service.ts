import type { PrismaClient } from "../../../../database/generated/client/client.js";
import { handlePrismaTableErrors } from "../../../../errors/app-error.js";

export class DashboardService {
  constructor(private prisma: PrismaClient) {}

  public async getSummary(_period: string = "30d") {
    try {
      const [
        totalOrders,
        activeVendors,
        activeRiders,
        pendingVerifications,
        pendingProducts,
        recentOrders,
        categories,
      ] = await Promise.all([
        this.prisma.order.count(),
        this.prisma.vendor.count({ where: { status: "ACTIVE", isDeleted: false } }),
        this.prisma.rider.count({ where: { status: "ACTIVE", isDeleted: false } }),
        this.prisma.document.count({ where: { status: "PENDING", isDeleted: false } }),
        this.prisma.product.count({ where: { moderationStatus: "PENDING_APPROVAL", isDeleted: false } }),
        this.prisma.order.findMany({
          take: 5,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            orderNumber: true,
            totalAmountPaisa: true,
            status: true,
            createdAt: true,
          },
        }),
        this.prisma.category.findMany({
          take: 6,
          select: {
            id: true,
            name: true,
            _count: { select: { products: true } },
          },
        }),
      ]);

      // Calculate approximate GMV from totalAmountPaisa
      let totalGMV = 0;
      const agg = await this.prisma.order.aggregate({
        _sum: { totalAmountPaisa: true },
      });
      if (agg._sum.totalAmountPaisa) {
        totalGMV = Number(agg._sum.totalAmountPaisa / 100n);
      }

      return {
        metrics: {
          totalRevenue: totalGMV,
          totalOrders,
          activeVendors,
          activeRiders,
          pendingVerifications,
          pendingProducts,
        },
        recentOrders: recentOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          total: Number(o.totalAmountPaisa) / 100,
          status: o.status,
          createdAt: o.createdAt.toISOString(),
        })),
        categoryBreakdown: categories.map((c) => ({
          name: c.name,
          productCount: c._count.products,
        })),
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async globalSearch(
    query: string,
    limit: number = 5,
    allowedEntities?: {
      orders?: boolean;
      vendors?: boolean;
      riders?: boolean;
      products?: boolean;
      staff?: boolean;
    }
  ): Promise<Array<{
    id: string;
    title: string;
    subtitle: string;
    category: "Order" | "Vendor" | "Rider" | "Product" | "Staff";
    path: string;
  }>> {
    const q = query.trim();
    if (!q) return [];

    const canOrders = allowedEntities ? Boolean(allowedEntities.orders) : true;
    const canVendors = allowedEntities ? Boolean(allowedEntities.vendors) : true;
    const canRiders = allowedEntities ? Boolean(allowedEntities.riders) : true;
    const canProducts = allowedEntities ? Boolean(allowedEntities.products) : true;
    const canStaff = allowedEntities ? Boolean(allowedEntities.staff) : true;

    try {
      const isOrderQuery = q.toUpperCase().startsWith("ORD-");

      const [orders, vendors, riders, products, staff] = await Promise.all([
        canOrders
          ? this.prisma.order.findMany({
              where: {
                orderNumber: { contains: q, mode: "insensitive" },
              },
              take: limit,
              select: { id: true, orderNumber: true, status: true, totalAmountPaisa: true },
            })
          : Promise.resolve([]),
        canVendors && !isOrderQuery
          ? this.prisma.vendor.findMany({
              where: {
                OR: [
                  { businessName: { contains: q, mode: "insensitive" } },
                  { ownerName: { contains: q, mode: "insensitive" } },
                ],
              },
              take: limit,
              select: { id: true, businessName: true, status: true, ownerName: true },
            })
          : Promise.resolve([]),
        canRiders && !isOrderQuery
          ? this.prisma.rider.findMany({
              where: {
                OR: [
                  { fullName: { contains: q, mode: "insensitive" } },
                  { emergencyContactPhone: { contains: q } },
                ],
              },
              take: limit,
              select: { id: true, fullName: true, emergencyContactPhone: true, status: true },
            })
          : Promise.resolve([]),
        canProducts && !isOrderQuery
          ? this.prisma.product.findMany({
              where: {
                name: { contains: q, mode: "insensitive" },
              },
              take: limit,
              select: { id: true, name: true, status: true },
            })
          : Promise.resolve([]),
        canStaff && !isOrderQuery
          ? this.prisma.user.findMany({
              where: {
                accountType: "ADMIN",
                OR: [
                  { fullName: { contains: q, mode: "insensitive" } },
                  { emailNormalized: { contains: q.toLowerCase() } },
                ],
              },
              take: limit,
              select: { id: true, fullName: true, emailNormalized: true, displayEmail: true },
            })
          : Promise.resolve([]),
      ]);

      const results: Array<{
        id: string;
        title: string;
        subtitle: string;
        category: "Order" | "Vendor" | "Rider" | "Product" | "Staff";
        path: string;
      }> = [];

      for (const o of orders) {
        results.push({
          id: o.id,
          title: o.orderNumber,
          subtitle: `Order • Status: ${o.status}`,
          category: "Order",
          path: `/orders`,
        });
      }

      for (const v of vendors) {
        results.push({
          id: v.id,
          title: v.businessName,
          subtitle: `Vendor • Owner: ${v.ownerName} • Status: ${v.status}`,
          category: "Vendor",
          path: `/vendors/${v.id}`,
        });
      }

      for (const r of riders) {
        results.push({
          id: r.id,
          title: r.fullName,
          subtitle: `Rider • Contact: ${r.emergencyContactPhone} • Status: ${r.status}`,
          category: "Rider",
          path: `/riders/${r.id}`,
        });
      }

      for (const p of products) {
        results.push({
          id: p.id,
          title: p.name,
          subtitle: `Product • Status: ${p.status}`,
          category: "Product",
          path: `/products`,
        });
      }

      for (const s of staff) {
        results.push({
          id: s.id,
          title: s.fullName,
          subtitle: `Staff Admin • ${s.displayEmail || s.emailNormalized}`,
          category: "Staff",
          path: `/staff`,
        });
      }

      return results;
    } catch (err) {
      handlePrismaTableErrors(err);
      return [];
    }
  }
}
