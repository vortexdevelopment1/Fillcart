import { StoreRepository } from "../repositories/store.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { formatStore, formatProduct } from "../utils/serialize.js";

export class StoreService {
  constructor() {
    this.storeRepo = new StoreRepository();
    this.productRepo = new ProductRepository();
  }

  async getStores({ q, lat, lng, sort } = {}) {
    const stores = await this.storeRepo.findAll({ q });
    const userCoords =
      lat !== undefined && lng !== undefined && !isNaN(Number(lat)) && !isNaN(Number(lng))
        ? { lat: Number(lat), lng: Number(lng) }
        : null;

    let formatted = stores.map((s) => formatStore(s, userCoords));

    if (sort === "distance") {
      formatted.sort((a, b) => {
        if (a.distanceKm == null && b.distanceKm == null) return 0;
        if (a.distanceKm == null) return 1;
        if (b.distanceKm == null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    } else if (sort === "rating") {
      formatted.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    } else if (sort === "name") {
      formatted.sort((a, b) => a.name.localeCompare(b.name));
    }

    return formatted;
  }

  async getStoreBySlug(slug, coords = {}) {
    const store = await this.storeRepo.findBySlug(slug);
    if (!store) {
      throw new ApiError(404, `Store with slug '${slug}' not found`, "NOT_FOUND");
    }

    const userCoords =
      coords.lat !== undefined && coords.lng !== undefined && !isNaN(Number(coords.lat)) && !isNaN(Number(coords.lng))
        ? { lat: Number(coords.lat), lng: Number(coords.lng) }
        : null;

    const products = await this.storeRepo.findProductsByStoreId(store.id, 24);

    return {
      ...formatStore(store, userCoords),
      products: products.map(formatProduct),
    };
  }
}
