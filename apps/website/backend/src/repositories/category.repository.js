import { prisma } from "../db/prisma.js";

export class CategoryRepository {
  async findAll({ isFeatured, take } = {}) {
    const where = { isActive: true };
    if (isFeatured !== undefined) {
      where.isFeatured = isFeatured;
    }

    return prisma.category.findMany({
      where,
      orderBy: { position: "asc" },
      take: take || undefined,
    });
  }

  async findBySlug(slug) {
    return prisma.category.findUnique({
      where: { slug },
    });
  }

  async getCategoryDetail(slug) {
    const category = await prisma.category.findUnique({
      where: { slug },
    });
    if (!category || !category.isActive) {
      return null;
    }

    // Aggregate subcategories, brands, and priceRange from products belonging to this category
    const products = await prisma.product.findMany({
      where: {
        categoryId: category.id,
        isActive: true,
      },
      select: {
        id: true,
        subcategory: true,
        brand: true,
        price: true,
      },
    });

    // 1. Subcategories with count
    const subcategoryMap = new Map();
    for (const p of products) {
      if (p.subcategory && p.subcategory.trim()) {
        const subName = p.subcategory.trim();
        const subSlug = subName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        if (!subcategoryMap.has(subSlug)) {
          subcategoryMap.set(subSlug, { slug: subSlug, name: subName, count: 0 });
        }
        subcategoryMap.get(subSlug).count++;
      }
    }
    const subcategories = Array.from(subcategoryMap.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    );

    // 2. Brands with count
    const brandMap = new Map();
    for (const p of products) {
      if (p.brand && p.brand.trim() && p.brand.trim() !== "Local") {
        const bName = p.brand.trim();
        brandMap.set(bName, (brandMap.get(bName) || 0) + 1);
      }
    }
    const brands = Array.from(brandMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    // 3. Price range
    let minPrice = 0;
    let maxPrice = 0;
    if (products.length > 0) {
      const prices = products.map((p) => Number(p.price) || 0);
      minPrice = Math.min(...prices);
      maxPrice = Math.max(...prices);
    }

    return {
      category,
      subcategories,
      brands,
      priceRange: { min: minPrice, max: maxPrice },
    };
  }
}
