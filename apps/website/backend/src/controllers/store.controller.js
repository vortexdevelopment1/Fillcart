import { StoreService } from "../services/store.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const storeService = new StoreService();

export const getStores = asyncHandler(async (req, res) => {
  const { q, lat, lng, sort } = req.validated?.query || {};
  const stores = await storeService.getStores({ q, lat, lng, sort });

  res.json({
    success: true,
    data: stores,
  });
});

export const getStoreBySlug = asyncHandler(async (req, res) => {
  const { lat, lng } = req.query || {};
  const store = await storeService.getStoreBySlug(req.validated.params.slug, { lat, lng });

  res.json({
    success: true,
    data: store,
  });
});
