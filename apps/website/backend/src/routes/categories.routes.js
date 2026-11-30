import { Router } from "express";
import {
  getCategories,
  getCategoryBySlug,
} from "../controllers/category.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  getCategoriesSchema,
  getCategoryBySlugSchema,
} from "../validators/category.validator.js";

export const categoryRouter = Router();

categoryRouter.get("/", validate(getCategoriesSchema), getCategories);
categoryRouter.get("/:slug", validate(getCategoryBySlugSchema), getCategoryBySlug);
