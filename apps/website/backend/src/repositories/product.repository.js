import { prisma } from "../db/prisma.js";

export class ProductRepository {
  async findBySection(flagKey, limit = 12) {
    return prisma.product.findMany({
      where: {
        [flagKey]: true,
        isActive: true,
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        store: {
          select: { id: true, name: true, slug: true },
        },
      },
      take: limit,
      orderBy: { id: "asc" },
    });
  }

  async findMany({
    categorySlug,
    storeSlug,
    brand,
    subcategory,
    inStock,
    minPrice,
    maxPrice,
    q,
    sort = "popular",
    page = 1,
    limit = 20,
  } = {}) {
    const where = { isActive: true };

    if (categorySlug) {
      where.category = { slug: categorySlug };
    }

    if (storeSlug) {
      where.OR = [
        { store: { slug: storeSlug } },
        { storeProducts: { some: { store: { slug: storeSlug } } } },
      ];
    }

    if (brand) {
      const brandList = brand
        .split(",")
        .map((b) => b.trim())
        .filter(Boolean);
      if (brandList.length === 1) {
        where.brand = { equals: brandList[0], mode: "insensitive" };
      } else if (brandList.length > 1) {
        where.brand = { in: brandList };
      }
    }

    if (subcategory) {
      where.subcategory = { equals: subcategory, mode: "insensitive" };
    }

    if (inStock !== undefined && inStock !== null) {
      where.inStock = Boolean(inStock);
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }

    if (q) {
      const qFilter = [
        { name: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: qFilter }];
        delete where.OR;
      } else {
        where.OR = qFilter;
      }
    }

    const skip = (page - 1) * limit;

    if (sort === "discount") {
      // Sort in-memory by percentage discount (mrp - price) / mrp DESC
      const allMatching = await prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          store: { select: { id: true, name: true, slug: true } },
        },
      });

      allMatching.sort((a, b) => {
        const mrpA = Number(a.mrp) || Number(a.price) || 0;
        const priceA = Number(a.price) || 0;
        const discA = mrpA > priceA && mrpA > 0 ? (mrpA - priceA) / mrpA : 0;

        const mrpB = Number(b.mrp) || Number(b.price) || 0;
        const priceB = Number(b.price) || 0;
        const discB = mrpB > priceB && mrpB > 0 ? (mrpB - priceB) / mrpB : 0;

        if (discB !== discA) return discB - discA;
        return a.id.localeCompare(b.id);
      });

      const total = allMatching.length;
      const items = allMatching.slice(skip, skip + limit);
      return { items, total };
    }

    let orderBy = [{ isPopular: "desc" }, { id: "asc" }];
    if (sort === "price_asc") {
      orderBy = [{ price: "asc" }, { id: "asc" }];
    } else if (sort === "price_desc") {
      orderBy = [{ price: "desc" }, { id: "asc" }];
    } else if (sort === "rating") {
      orderBy = [{ rating: "desc" }, { reviewCount: "desc" }, { id: "asc" }];
    }

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
          store: {
            select: { id: true, name: true, slug: true },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    return { items, total };
  }

  async findByStoreId(storeId, limit = 24) {
    const storeProducts = await prisma.storeProduct.findMany({
      where: {
        storeId,
        product: { isActive: true },
      },
      include: {
        product: {
          include: {
            category: {
              select: { id: true, name: true, slug: true },
            },
            store: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
      },
      take: limit,
      orderBy: { createdAt: "asc" },
    });

    return storeProducts.map((sp) => sp.product);
  }

  async findBySlug(slug) {
    return prisma.product.findUnique({
      where: { slug },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        store: {
          select: { id: true, name: true, slug: true },
        },
      },
    });
  }

  async findRelated(categoryId, excludeSlug, limit = 8) {
    if (!categoryId) return [];

    return prisma.product.findMany({
      where: {
        categoryId,
        slug: { not: excludeSlug },
        isActive: true,
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        store: {
          select: { id: true, name: true, slug: true },
        },
      },
      take: limit,
      orderBy: { id: "asc" },
    });
  }
}
