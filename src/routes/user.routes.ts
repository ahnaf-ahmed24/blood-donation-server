import { Router } from "express";
import {
  getMe,
  updateMe,
  getAllUsers,
  updateUserByAdmin,
  searchDonorDirectory,
} from "../controllers/user.controller";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

// ---- profile (any signed-in role) ----
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, updateMe);

// ---- public donor search (challenge requirement) ----
router.get("/search", searchDonorDirectory);

// ---- admin directory ----
router.get("/", requireAuth, requireAdmin, getAllUsers);
router.patch("/:id", requireAuth, requireAdmin, updateUserByAdmin);

export default router;
