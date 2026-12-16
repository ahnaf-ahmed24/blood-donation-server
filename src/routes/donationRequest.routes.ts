import { Router } from "express";
import {
  getPublicRequests,
  getMyRequests,
  getAllRequests,
  getRecentMine,
  getRequestDetails,
  createDonationRequest,
  editDonationRequest,
  removeDonationRequest,
  changeDonationStatus,
  donateToRequest,
} from "../controllers/donationRequest.controller";
import { requireAuth, requireAdminOrVolunteer, requireStatus } from "../middlewares/auth";

const router = Router();

// ---- public directory of open (pending) requests ----
router.get("/public", getPublicRequests);

// ---- static paths must be registered before "/:id" ----
router.get("/recent", requireAuth, getRecentMine);
router.get("/mine", requireAuth, getMyRequests);
router.get("/all", requireAuth, requireAdminOrVolunteer, getAllRequests);

// ---- create / read / update / delete ----
router.post("/", requireAuth, requireStatus("active"), createDonationRequest);
router.get("/:id", requireAuth, getRequestDetails);
router.patch("/:id", requireAuth, editDonationRequest);
router.delete("/:id", requireAuth, removeDonationRequest);

// ---- status transitions (role aware) ----
router.patch("/:id/status", requireAuth, changeDonationStatus);

// ---- donor confirms the donation: pending → inprogress ----
router.post("/:id/donate", requireAuth, requireStatus("active"), donateToRequest);

export default router;
