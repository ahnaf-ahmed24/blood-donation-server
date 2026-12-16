import { Router } from "express";
import { getOverview, getFundingTotal } from "../controllers/stats.controller";
import { requireAuth, requireAdminOrVolunteer } from "../middlewares/auth";

const router = Router();

router.get("/overview", requireAuth, requireAdminOrVolunteer, getOverview);
router.get("/funding", requireAuth, requireAdminOrVolunteer, getFundingTotal);

export default router;
