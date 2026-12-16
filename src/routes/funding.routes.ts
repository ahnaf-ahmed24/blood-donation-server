import { Router } from "express";
import {
  getFundings,
  createCheckout,
  createFunding,
  getFundingSummary,
} from "../controllers/funding.controller";
import { requireAuth, requireAdminOrVolunteer } from "../middlewares/auth";

const router = Router();

router.get("/", requireAuth, getFundings);
router.get("/summary", requireAuth, requireAdminOrVolunteer, getFundingSummary);
router.post("/checkout", requireAuth, createCheckout);
router.post("/", requireAuth, createFunding);

export default router;
