import { Router } from "express";
import {
  getWishlist,
  addWishlistItem,
  removeWishlistItem,
  mergeWishlist,
} from "../controllers/wishlist.controller.js";
import { requireAuth } from "../middlewares/requireAuth.js";
import { validate } from "../middlewares/validate.js";
import {
  addWishlistItemSchema,
  deleteWishlistItemSchema,
  mergeWishlistSchema,
} from "../validators/wishlist.validator.js";

export const wishlistRouter = Router();

// All wishlist endpoints require customer authentication
wishlistRouter.use(requireAuth);

wishlistRouter.get("/", getWishlist);
wishlistRouter.post("/items", validate(addWishlistItemSchema), addWishlistItem);
wishlistRouter.delete("/items/:productId", validate(deleteWishlistItemSchema), removeWishlistItem);
wishlistRouter.post("/merge", validate(mergeWishlistSchema), mergeWishlist);
