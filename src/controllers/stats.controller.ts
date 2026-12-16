import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ok } from "../utils/respond";
import { getAdminStats } from "../services/stats.service";
import { totalFunding } from "../services/funding.service";

/** GET /api/stats/overview – admin & volunteer dashboard home (cards + charts). */
export const getOverview = asyncHandler(async (req: Request, res: Response) => {
  const stats = await getAdminStats();
  ok(res, stats, "Dashboard statistics");
});

/** GET /api/stats/funding – total funds raised (volunteer/admin stat card). */
export const getFundingTotal = asyncHandler(async (req: Request, res: Response) => {
  const totalAmount = await totalFunding();
  ok(res, { totalAmount });
});

export default { getOverview, getFundingTotal };
