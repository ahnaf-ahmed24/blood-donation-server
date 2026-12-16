import { Router } from "express";
import rateLimit from "express-rate-limit";
import handleChat from "../controllers/chatbot.controller";

const router = Router();

// Keep the (potentially billable) AI endpoint from being spammed.
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "You are asking questions too quickly – please wait a moment.",
  },
});

router.post("/chat", chatLimiter, handleChat);

export default router;
