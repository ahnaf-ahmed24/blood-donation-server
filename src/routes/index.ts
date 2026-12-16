import { Router } from "express";
import userRoutes from "./user.routes";
import donationRequestRoutes from "./donationRequest.routes";
import fundingRoutes from "./funding.routes";
import contactRoutes from "./contact.routes";
import statsRoutes from "./stats.routes";
import chatbotRoutes from "./chatbot.routes";

const router = Router();

router.use("/users", userRoutes);
router.use("/donation-requests", donationRequestRoutes);
router.use("/fundings", fundingRoutes);
router.use("/contact", contactRoutes);
router.use("/stats", statsRoutes);
router.use("/chatbot", chatbotRoutes);

export default router;
