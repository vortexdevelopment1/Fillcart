import { CategoryRepository } from "../repositories/category.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { serialize } from "../utils/serialize.js";

export class CategoryService {
  constructor() {
    this.categoryRepo = new CategoryRepository();
  }

  async getCategories({ featured } = {}) {
    const categories = await this.categoryRepo.findAll({
      isFeatured: featured,
    });
    return categories.map((c) => {
      const s = serialize(c);
      return {
        ...s,
        heroImage: s.heroImage || s.imageUrl || null,
        banner: s.heroImage || s.imageUrl || null,
      };
    });
  }

  async getCategoryBySlug(slug) {
    const detail = await this.categoryRepo.getCategoryDetail(slug);
    if (!detail) {
      throw new ApiError(404, `Category with slug '${slug}' not found`, "NOT_FOUND");
    }

    const c = serialize(detail.category);
    return {
      ...c,
      heroImage: c.heroImage || c.imageUrl || null,
      banner: c.heroImage || c.imageUrl || null,
      hero: {
        title: c.heroTitle || c.name,
        subtitle: c.heroSubtitle || c.subtitle || null,
        image: c.heroImage || c.imageUrl || null,
      },
      subcategories: detail.subcategories,
      brands: detail.brands,
      priceRange: detail.priceRange,
    };
  }
}
