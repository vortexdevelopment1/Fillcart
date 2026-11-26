import type { Response, NextFunction } from "express";
import type { AdminAuthRequest } from "../../middleware/admin-auth.middleware.js";
import type { DashboardService } from "../services/dashboard.service.js";

export class DashboardController {
  constructor(private dashboardService: DashboardService) {}

  public getSummary = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const period = (req.query.period as string) || "30d";
      const summary = await this.dashboardService.getSummary(period);
      res.status(200).json({ success: true, data: summary });
    } catch (err) {
      next(err);
    }
  };

  public globalSearch = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = (req.query.q as string) || "";
      const limit = req.query.limit ? Number(req.query.limit) : 5;
      const results = await this.dashboardService.globalSearch(q, limit);
      res.status(200).json({ success: true, count: results.length, results });
    } catch (err) {
      next(err);
    }
  };
}
