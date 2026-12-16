import env from "../config/env";
import logger from "../utils/logger";
import { KNOWLEDGE_BASE, DISCLAIMER, KnowledgeEntry } from "../data/bloodDonationKnowledge";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResult {
  reply: string;
  source: "ai" | "knowledge";
}

const SYSTEM_PROMPT = `You are "LifeLink Assistant", the friendly in-app guide for LifeLink, a blood donation platform.

Your job is to answer short, plain-language questions about blood donation, including:
- donor eligibility and deferral rules
- how to prepare for a donation
- what happens during the donation process
- aftercare and recovery
- blood types and compatibility
- why and how often people can donate

Rules:
1. Keep answers under 120 words, use short paragraphs or a couple of bullet points.
2. Use the supplied reference notes as ground truth. If you do not know, say so honestly.
3. ALWAYS end with: "${DISCLAIMER}"
4. Never diagnose, never prescribe, never claim to be a doctor.
5. Encourage the user to register as a donor when it is relevant.`;

function tokenise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

/** Offline (no API key) retrieval: score the knowledge base by keyword overlap. */
export function answerFromKnowledgeBase(question: string): ChatResult {
  const tokens = new Set(tokenise(question));
  if (tokens.size === 0) {
    return {
      source: "knowledge",
      reply: `I can help with anything about blood donation – eligibility, preparation, the donation process, aftercare and blood types.\n\n${DISCLAIMER}`,
    };
  }

  let best: { entry: KnowledgeEntry; score: number } | null = null;

  for (const entry of KNOWLEDGE_BASE) {
    let score = 0;
    for (const keyword of entry.keywords) {
      const kw = keyword.toLowerCase();
      if (tokens.has(kw)) score += 3;
      else if (kw.includes(" ") && question.toLowerCase().includes(kw)) score += 4;
      else if ([...tokens].some((t) => kw.includes(t) && t.length > 3)) score += 1;
    }
    if (score > 0 && (!best || score > best.score)) best = { entry, score };
  }

  if (best && best.score >= 2) {
    return { source: "knowledge", reply: `${best.entry.answer}` };
  }

  return {
    source: "knowledge",
    reply:
      `I'm not fully sure about that one! I can help with donor eligibility, preparing for a donation, ` +
      `what happens during the donation, aftercare, blood types and how often you can donate.\n\n${DISCLAIMER}`,
  };
}

/** Calls any OpenAI-compatible chat-completions endpoint. */
async function callLanguageModel(messages: ChatTurn[]): Promise<string | null> {
  if (!env.ai.apiKey) return null;

  const knowledge = KNOWLEDGE_BASE.map((e) => `• ${e.title}: ${e.answer}`).join("\n");

  try {
    const response = await fetch(`${env.ai.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.ai.apiKey}`,
      },
      body: JSON.stringify({
        model: env.ai.model,
        temperature: 0.4,
        max_tokens: 400,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "system", content: `Reference notes:\n${knowledge}` },
          ...messages.slice(-8),
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      logger.warn(`AI provider responded ${response.status} – using knowledge base fallback`);
      return null;
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    return content || null;
  } catch (error) {
    logger.warn(`AI request failed – using knowledge base fallback (${(error as Error).message})`);
    return null;
  }
}

export async function chat(userMessage: string, history: ChatTurn[] = []): Promise<ChatResult> {
  const question = userMessage.trim();
  if (!question) {
    return { source: "knowledge", reply: `Ask me anything about blood donation!\n\n${DISCLAIMER}` };
  }

  const aiReply = await callLanguageModel([
    ...history,
    { role: "user", content: question },
  ]);
  if (aiReply) return { source: "ai", reply: aiReply };

  return answerFromKnowledgeBase(question);
}

export default { chat, answerFromKnowledgeBase };
