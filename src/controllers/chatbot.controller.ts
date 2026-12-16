import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ok } from "../utils/respond";
import ApiError from "../utils/ApiError";
import { chat, ChatTurn } from "../services/chatbot.service";
import { DISCLAIMER } from "../data/bloodDonationKnowledge";

/**
 * POST /api/chatbot/chat
 * AI powered blood-donation assistant. Uses an LLM when an API key is present
 * and a curated knowledge base otherwise – either way it must carry the
 * "consult a healthcare professional" disclaimer.
 */
export const handleChat = asyncHandler(async (req: Request, res: Response) => {
  const message = typeof req.body?.message === "string" ? req.body.message : "";
  const history: ChatTurn[] = Array.isArray(req.body?.history)
    ? req.body.history
        .filter(
          (t: unknown): t is ChatTurn =>
            !!t &&
            typeof t === "object" &&
            ["user", "assistant"].includes((t as ChatTurn).role) &&
            typeof (t as ChatTurn).content === "string"
        )
        .slice(-6)
        .map((t: ChatTurn) => ({ role: t.role, content: t.content.slice(0, 500) }))
    : [];

  if (!message.trim()) throw ApiError.badRequest("Please type a question first");
  if (message.length > 600) throw ApiError.badRequest("Please keep the question under 600 characters");

  const result = await chat(message, history);

  ok(res, {
    reply: result.reply,
    source: result.source,
    disclaimer: DISCLAIMER,
  });
});

export default handleChat;
