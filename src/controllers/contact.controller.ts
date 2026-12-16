import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ok } from "../utils/respond";
import ApiError from "../utils/ApiError";
import ContactMessage from "../models/ContactMessage";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** POST /api/contact – public "Contact Us" form on the landing page. */
export const submitContact = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, subject, message } = req.body ?? {};

  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    throw ApiError.badRequest("Name, email and message are required");
  }
  if (!EMAIL_RE.test(String(email))) throw ApiError.badRequest("Please enter a valid email address");
  if (String(message).trim().length < 10) {
    throw ApiError.badRequest("Please write at least 10 characters");
  }

  await ContactMessage.create({
    name: String(name).trim(),
    email: String(email).trim(),
    subject: subject?.trim() || "General enquiry",
    message: String(message).trim(),
  });

  ok(res, null, "Thanks for reaching out – we will get back to you shortly", undefined, 201);
});

/** GET /api/contact – admin only: messages people sent. */
export const listContacts = asyncHandler(async (req: Request, res: Response) => {
  const messages = await ContactMessage.find().sort({ createdAt: -1 }).limit(100).lean().exec();
  ok(res, messages, "Contact messages");
});

export default { submitContact, listContacts };
